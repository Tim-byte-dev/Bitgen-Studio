// bitGen Studio — lib/dub.js (3.31.0, EDITOR-GAP Round 2 item 1): 🌐 AI DUBBING of a clip, all on this computer.
// Tim: "go with next". The pipeline, each step the app already has:
//   1. listen      the clip's speech with its word times (lib/captions.transcript - faster-whisper, cached per file)
//   2. lines       the words between the clip's in / out cut into sentences (captions.cut, up to 12 s / 200 characters)
//   3. translate   the lines by the app's own language model (lib/capTranslate - numbered, a dropped line asked again)
//   4. separate    the clip's sound into the VOICE and the MUSIC & EFFECTS (lib/stems.separate - demucs) when it is installed
//   5. voice       the speaker's own voice CLONED from 3-10 s of this clip (the separated voice when there is one -
//                  lib/tts.saveVoice), or a saved voice you pick
//   6. speak       each translated line in that voice (lib/tts.speak - OmniVoice / Ming); cached by its words + voice
//   7. fit         a line longer than its gap (until the next line starts) is sped up to fit, at most 1.3x; still longer
//                  = it runs on and is marked
//   8. mix         the lines at their own times over the music & effects (or the original sound ducked under them, or
//                  nothing) -> one sound file as long as the clip's in..out: dub_<clip>_<lang>.wav in the project's Sound
// The page (ext/timelinedock/dub.js) puts it on a new DUB track under the clip and turns the clip's own sound off.
// Lip sync of the picture is NOT done here (a later step).
//   PURE: lines(segments, a, b), refRegion(lines, a, b), fitPlan(lines, durs, b, o), atempo(x), mixArgs(o), voiceName(name, a, b)
//   start(o, deps) -> {id}    job(id) -> {state, step, log, result, error}    cancel(id)
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { spawn } = require("child_process");

const MAX_TEMPO = 1.3;
const BEDS = ["music", "duck", "mute"];
const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });
const num = (v, d) => (Number.isFinite(+v) ? +v : d);
const r3 = (x) => Math.round(x * 1000) / 1000;
const sha = (s) => crypto.createHash("sha1").update(String(s)).digest("hex");

/* ---------- pure */
/** the clip's speech between a and b (source seconds) -> sentences [{start, end, text}] */
function lines(segments, a, b) {
  const C = require("./captions");
  const ws = C.wordsOf(segments).filter((w) => w.end > a + 0.02 && w.start < b - 0.02 && w.word);
  return C.cut(ws, { maxChars: 200, maxSecs: 12 }).map((c) => ({ start: r3(Math.max(a, c.start)), end: r3(Math.min(b, c.end)), text: c.text }));
}
/** where to clone the voice from: one line of 3-10 s (nearest 7 s), else neighbours joined, kept to 10 s -> {start, end, text} | null */
function refRegion(L, a, b) {
  if (!L || !L.length) return null;
  const one = L.filter((l) => l.end - l.start >= 3 && l.end - l.start <= 10).sort((x, y) => Math.abs(x.end - x.start - 7) - Math.abs(y.end - y.start - 7))[0];
  if (one) return { start: one.start, end: one.end, text: one.text };
  let best = null;
  for (let i = 0; i < L.length; i++) {
    let j = i, txt = [];
    while (j < L.length && L[j].end - L[i].start <= 10) { txt.push(L[j].text); j++; }
    if (j === i) { const e = Math.min(L[i].end, L[i].start + 10); return { start: L[i].start, end: e, text: L[i].text }; }   // one long line: its first 10 s
    const reg = { start: L[i].start, end: L[j - 1].end, text: txt.join(" ") };
    if (!best || reg.end - reg.start > best.end - best.start) best = reg;
  }
  return best ? { start: Math.max(a, best.start), end: Math.min(b, best.end), text: best.text } : null;
}
/** each spoken line's place: at (seconds from the clip's in), tempo (1 = as spoken), over (still longer than its gap) */
function fitPlan(L, durs, b, o) {
  const fit = !o || o.fit !== false, maxT = num(o && o.maxTempo, MAX_TEMPO);
  const a = num(o && o.a, 0);
  return L.map((l, i) => {
    const slot = Math.max(0.2, (i + 1 < L.length ? L[i + 1].start : b + 0.3) - l.start), d = Math.max(0.05, num(durs[i], 0.05));
    const tempo = fit && d > slot * 1.02 ? Math.min(maxT, d / slot) : 1;
    return { at: r3(l.start - a), tempo: r3(tempo), len: r3(d / tempo), slot: r3(slot), over: d / tempo > slot + 0.05 };
  });
}
/** atempo filters for x (each 0.5 .. 2) */
function atempo(x) {
  const out = []; let t = x;
  while (t > 2) { out.push("atempo=2"); t /= 2; }
  while (t < 0.5) { out.push("atempo=0.5"); t /= 0.5; }
  if (Math.abs(t - 1) > 1e-3) out.push("atempo=" + t.toFixed(4));
  return out;
}
/** the ffmpeg command that mixes the lines over the bed. o = {files, plan, bed (file | null), mode, len, out} */
function mixArgs(o) {
  const a = ["-y", "-hide_banner", "-loglevel", "error"], parts = [], keys = [];
  let k = 0;
  if (o.bed && o.mode !== "mute") { a.push("-i", o.bed); k = 1; }
  o.files.forEach((f) => a.push("-i", f));
  o.plan.forEach((p, i) => {
    const ms = Math.max(0, Math.round(p.at * 1000));
    parts.push(`[${i + k}:a]aformat=sample_rates=48000:channel_layouts=stereo` + atempo(p.tempo).map((f) => "," + f).join("") + `,adelay=${ms}|${ms}[l${i}]`);
    keys.push(`[l${i}]`);
  });
  parts.push(keys.join("") + `amix=inputs=${keys.length}:normalize=0:dropout_transition=0` + (o.bed && o.mode === "duck" ? ",asplit=2[dub][key]" : "[dub]"));
  if (o.bed && o.mode === "duck") {
    parts.push("[0:a]aformat=sample_rates=48000:channel_layouts=stereo[bed]");
    parts.push("[bed][key]sidechaincompress=threshold=0.015:ratio=12:attack=15:release=450:makeup=1[bd]");
    parts.push("[bd][dub]amix=inputs=2:normalize=0:duration=longest[mx]");
  } else if (o.bed && o.mode === "music") {
    parts.push("[0:a]aformat=sample_rates=48000:channel_layouts=stereo[bed]");
    parts.push("[bed][dub]amix=inputs=2:normalize=0:duration=longest[mx]");
  } else parts.push("[dub]anull[mx]");
  parts.push(`[mx]apad,atrim=end=${num(o.len, 1).toFixed(3)},alimiter=limit=0.95[out]`);
  a.push("-filter_complex", parts.join(";"), "-map", "[out]", "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", o.out);
  return a;
}
function slug(name) { return path.basename(String(name || "clip")).replace(/\.[^.]+$/, "").replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 28) || "clip"; }
/** the cloned voice's name (lib/tts VOICE_RE: 1-48 of letters, digits . _ - space) */
function voiceName(name, a, b) { return ("dub_" + slug(name) + "_" + sha(name + "|" + r3(a) + "|" + r3(b)).slice(0, 6)).slice(0, 48); }

/* ---------- running */
function ffmpeg(args, timeout) {
  return new Promise((resolve, reject) => {
    const p = spawn("ffmpeg", args, { stdio: ["ignore", "ignore", "pipe"], windowsHide: true });
    let err = ""; const t = setTimeout(() => p.kill("SIGKILL"), timeout || 600000);
    p.stderr.on("data", (d) => { err += d; if (err.length > 8000) err = err.slice(-4000); });
    p.on("error", (e) => { clearTimeout(t); reject(e); });
    p.on("close", (c) => { clearTimeout(t); c === 0 ? resolve() : reject(new Error("ffmpeg: " + (err.trim().split("\n").pop() || "exit " + c))); });
  });
}
function realDeps() {
  const core = require("./core");
  return {
    find: (n) => require("./asr").findAsset(n),
    transcript: (n, o) => require("./captions").transcript(n, o),
    asrStatus: () => require("./asr").status(),
    translate: (t, o) => require("./capTranslate").translate(t, o),
    separate: (o) => require("./stems").separate(null, o),
    demucs: () => { try { return !!require("./stems").runtime().installed; } catch { return false; } },
    saveVoice: (n, t, buf, o) => require("./tts").saveVoice(n, t, buf, o),
    hasVoice: (n) => !!require("./tts").readVoice(n),
    speak: (t, v, out) => require("./tts").speak(t, v, out),
    probe: (f) => core.probeDuration(f),
    soundDir: () => core.pDir("sound"),
    cacheDir: () => path.join(core.projDir(core.getProject()), "cache", "dub"),
    ffmpeg,
  };
}

const JOBS = new Map();
let seq = 0;
function job(id) {
  const j = JOBS.get(String(id));
  if (!j) throw bad("no such dub job", 404);
  return { id: j.id, state: j.state, step: j.step, log: j.log.slice(-60), result: j.result, error: j.error, done: j.done, total: j.total };
}
function cancel(id) { const j = JOBS.get(String(id)); if (!j) throw bad("no such dub job", 404); if (j.state === "running") j.stop = true; return { ok: true }; }

/** o = {name, in, out, to, from, voice ("auto" | a saved voice), bed (music | duck | mute), fit, lines (edited [{start, end, text, tr}])} */
function start(o, depsIn) {
  const d = Object.assign(realDeps(), depsIn || {});
  const T = require("./capTranslate");
  const x = o || {};
  if ([...JOBS.values()].some((j) => j.state === "running")) throw bad("a dub is already being made - one at a time", 409);
  const name = path.basename(String(x.name || ""));
  const src = name && d.find(name);
  if (!src) throw bad("not in this project: " + (name || "(no clip)"), 404);
  const to = T.cleanCode(x.to) || (T.nameOf(x.to) && String(x.to).trim()) || "";
  if (!to) throw bad("which language to dub into?");
  const a = Math.max(0, num(x.in, 0)), b = num(x.out, 0);
  if (!(b > a + 0.3)) throw bad("the clip needs its in / out (it is shorter than 0.3 s)");
  if (b - a > 3600) throw bad("dub at most an hour at a time");
  const bed = BEDS.includes(x.bed) ? x.bed : "music";
  const id = String(++seq) + "_" + Date.now().toString(36);
  const J = { id, state: "running", step: "starting", log: [], result: null, error: "", stop: false, done: 0, total: 0 };
  JOBS.set(id, J);
  if (JOBS.size > 20) JOBS.delete(JOBS.keys().next().value);
  const say = (t) => { J.log.push(t); J.step = t; };
  const halt = () => { if (J.stop) throw Object.assign(new Error("stopped"), { stopped: true }); };
  (async () => {
    const notes = [];
    const cache = d.cacheDir(); fs.mkdirSync(cache, { recursive: true });
    const work = path.join(cache, "work_" + id); fs.mkdirSync(work, { recursive: true });
    try {
      /* 1-3: the lines (given = edited translations, kept) */
      let L;
      if (Array.isArray(x.lines) && x.lines.length) {
        L = x.lines.slice(0, 2000).map((l) => ({ start: r3(Math.max(a, num(l.start, a))), end: r3(Math.min(b, num(l.end, b))), text: String(l.text || "").slice(0, 400), tr: String(l.tr || "").trim().slice(0, 400) }))
          .filter((l) => l.tr && l.end > l.start).sort((p, q) => p.start - q.start);
        if (!L.length) throw bad("no lines to speak");
        say(`🌐 ${L.length} line(s) as you edited them`);
      } else {
        const st = await d.asrStatus().catch(() => null);
        if (st && !st.installed) throw bad("speech-to-text (faster-whisper) is not installed - Settings ▸ Audio installs it", 409);
        say("👂 listening to " + name + "…");
        const t = await d.transcript(name, { language: x.from || undefined });
        halt();
        L = lines(t.segments, a, b);
        if (!L.length) throw bad("nothing is said between the clip's in and out - there is nothing to dub", 422);
        say(`🌐 translating ${L.length} line(s) into ${T.nameOf(to) || to}…`);
        let missing = 0;
        for (let i = 0; i < L.length; i += T.MAX) {
          const r = await d.translate(L.slice(i, i + T.MAX).map((l) => l.text), { to, from: x.from || undefined });
          r.texts.forEach((tt, k) => { L[i + k].tr = String(tt || L[i + k].text); });
          missing += r.missing || 0; halt();
        }
        if (missing) notes.push(`${missing} line(s) the model did not translate kept their own words - edit them and dub again`);
      }
      /* 4: the clip's sound, and its music & effects */
      const orig = path.join(work, "orig.wav");
      await d.ffmpeg(["-y", "-hide_banner", "-loglevel", "error", "-ss", a.toFixed(3), "-t", (b - a).toFixed(3), "-i", src, "-vn", "-ac", "2", "-ar", "48000", "-c:a", "pcm_s16le", orig]);
      let bedFile = bed === "mute" ? null : orig, mode = bed, vocals = null;
      if (bed === "music") {
        if (!d.demucs()) { mode = "duck"; notes.push("song separation (demucs) is not installed - the original sound is ducked under the dub instead of only its music & effects kept"); }
        else {
          say("🎚 separating the voice from the music & effects…");
          try {
            const s = await d.separate({ file: orig, out_dir: work, stem: "orig" });
            vocals = path.join(work, s.vocals); bedFile = path.join(work, s.instrumental);
          } catch (e) { mode = "duck"; notes.push("separating failed (" + e.message + ") - the original sound is ducked instead"); }
        }
      }
      halt();
      /* 5: the voice */
      let voice = String(x.voice || "auto");
      if (voice === "auto") {
        const ref = refRegion(L, a, b);
        if (!ref) throw bad("no stretch of speech to clone the voice from - pick a saved voice", 422);
        voice = voiceName(name, a, b);
        if (!d.hasVoice(voice)) {
          say(`🗣 cloning the speaker's voice from ${(ref.end - ref.start).toFixed(1)} s of the clip…`);
          const v = d.saveVoice(voice, ref.text, fs.readFileSync(vocals || orig), { start: ref.start - a, end: ref.end - a });
          if (v && v.warn) notes.push("voice: " + v.warn);
        }
      } else if (!d.hasVoice(voice)) throw bad(`the voice "${voice}" is not saved`, 404);
      /* 6: speak */
      J.total = L.length;
      const files = [];
      for (let i = 0; i < L.length; i++) {
        halt();
        const k = sha(voice + "|" + to + "|" + L[i].tr).slice(0, 16);
        const hit = fs.readdirSync(cache).find((f) => f.startsWith("line_" + k + "."));
        if (hit) { files.push(path.join(cache, hit)); J.done = i + 1; continue; }
        say(`🗣 speaking line ${i + 1} / ${L.length}…`);
        const r = await d.speak(L[i].tr, voice, "dubline_" + k);
        const made = path.join(d.soundDir(), r.name), keep = path.join(cache, "line_" + k + path.extname(r.name));
        try { fs.renameSync(made, keep); } catch { fs.copyFileSync(made, keep); try { fs.unlinkSync(made); } catch { /* left */ } }
        files.push(keep); J.done = i + 1;
      }
      /* 7-8: fit and mix */
      const plan = fitPlan(L, files.map((f) => d.probe(f)), b, { fit: x.fit !== false, a });
      const over = plan.filter((p) => p.over).length, fast = plan.filter((p) => p.tempo > 1).length;
      if (fast) notes.push(`${fast} line(s) sped up to fit their gap (at most ${MAX_TEMPO}x)`);
      if (over) notes.push(`${over} line(s) still run past the next one - shorten their words and dub again`);
      say("🎛 mixing the dub…");
      const base = `dub_${slug(name)}_${to.replace(/[^A-Za-z0-9-]/g, "")}`;
      let out = path.join(d.soundDir(), base + ".wav"), n = 2;
      while (fs.existsSync(out)) out = path.join(d.soundDir(), `${base}_${n++}.wav`);
      await d.ffmpeg(mixArgs({ files, plan, bed: bedFile, mode, len: b - a, out }));
      const lineOut = L.map((l, i) => ({ start: l.start, end: l.end, text: l.text, tr: l.tr, tempo: plan[i].tempo, over: plan[i].over }));
      fs.writeFileSync(out + ".dub.json", JSON.stringify({ clip: name, in: a, out: b, to, voice, bed: mode, lines: lineOut }, null, 1));
      J.result = { name: path.basename(out), dur: r3(b - a), to, lang: T.nameOf(to) || to, voice, bed: mode, lines: lineOut, notes };
      J.state = "done"; say("✓ " + path.basename(out));
    } catch (e) {
      J.state = e.stopped ? "cancelled" : "error"; J.error = e.stopped ? "stopped" : String(e.message || e); J.status = e.status;
      say((e.stopped ? "■ stopped" : "⚠ ") + (e.stopped ? "" : J.error));
    } finally { try { fs.rmSync(work, { recursive: true, force: true }); } catch { /* left */ } }
  })();
  return { id };
}

module.exports = { MAX_TEMPO, BEDS, lines, refRegion, fitPlan, atempo, mixArgs, voiceName, slug, start, job, cancel, _jobs: JOBS };
