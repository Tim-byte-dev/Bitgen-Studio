// bitGen Studio — lib/chatFilm.js (3.509.0): 🎬 A CHAT BECOMES A FILM - THE UNCONTROLLED STORY.
// Tim (22 Dec): "the uncontrolled story is more chatting with the llm, getting selfies and videos and compiling into a movie. because the llm
// can say anything and give prompts on their own". Nobody writes it: the character's own words (its day in history/, lib/historyStore.js)
// and the selfies / videos it made on the way (its album, lib/characterAlbum.js) are put together in the order they happened.
//   a MOMENT = one picture / video + the lines that led to it. The last thing you said and its answer are ticked; the rest can be.
//   a picture   moves slowly (in, then out) while the character says its lines in its OWN voice (lib/characterVoice.js); yours are read as captions
//   a video     plays with its own sound (it says its line itself); the lines before it stand over its first frame
// The result is an ordinary timeline of the project ("<name> chat <day>"): V1 = the pictures and videos, an audio layer = the voices, the
// captions - to change, or to compile into its own file (routes/index.js /api/export {film}).
//   days(name) -> [{date, media}]      read(name, date) -> {date, moments}      build(name, spec) (one at a time) + state() + stop()
// Pure (scripts/test-chatfilm509.js): momentsOf(turns, items) · shorten(text) · cuesOf(text, start, len) · readSecs(text) · stillArgs(…).
"use strict";
const fs = require("fs");
const path = require("path");
const cp = require("child_process");

const FPS = 24, GAP = 0.35, ALONE = 3.5, HOLD = 0.6, LONG = 260;
const norm = (s) => String(s || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const cleanLine = (t) => require("./characterVoice").spoken(String(t || "").replace(/\n\((?:sent|started|made|asked|shared|opened)\b[^\n]*\)/gi, " "));
const ymd = (ms) => { const d = new Date(ms), p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };

/** a long answer -> its first sentences, whole ones (pure) */
function shorten(text, max) {
  const t = String(text || "").replace(/\s+/g, " ").trim(), lim = max || LONG; if (t.length <= lim) return t;
  const s = t.match(/[^.!?…]+[.!?…]+["'”’)]*\s*|[^.!?…]+$/g) || [t]; let out = "";
  for (const x of s) { if ((out + x).trim().length > lim) break; out += x; }
  return out.trim() || t.slice(0, lim).replace(/\s+\S*$/, "") + "…";
}
const readSecs = (t) => Math.max(1.8, Math.round(String(t).length / 15 * 100) / 100);
/** a line's captions: pieces of at most two short lines, each as long as its share of the words (pure) */
function cuesOf(text, start, len) {
  const w = String(text || "").trim().split(/\s+/).filter(Boolean); if (!w.length || !(len > 0)) return [];
  const parts = []; let cur = "";
  for (const x of w) { if (cur && (cur + " " + x).length > 72) { parts.push(cur); cur = x; } else cur = cur ? cur + " " + x : x; if (/[.!?…]$/.test(cur) && cur.length > 34) { parts.push(cur); cur = ""; } }
  if (cur) parts.push(cur);
  const all = parts.reduce((n, p) => n + p.length, 0); let t = start;
  return parts.map((p, i) => { const e = i === parts.length - 1 ? start + len : t + len * p.length / all, c = { start: +t.toFixed(3), end: +e.toFixed(3), text: p }; t = e; return c; });
}
/** turns [{at, you, who, text}] + the album's items (any order) -> the moments, as they happened (pure) */
function momentsOf(turns, items) {
  const T = (turns || []).slice().sort((a, b) => a.at - b.at), I = (items || []).slice().sort((a, b) => a.at - b.at);
  const placed = I.map((it) => {
    const say = norm(it.say).slice(0, 60); let k = -1;
    // the line it was made for (a render can take many minutes: the talk may have gone on) - else what was said last before it
    if (say.length > 5) for (let i = T.length - 1; i >= 0; i--) if (!T[i].you && T[i].at <= it.at + 60000 && norm(T[i].text).includes(say)) { k = i; break; }
    if (k < 0) for (let i = T.length - 1; i >= 0; i--) if (T[i].at <= it.at) { k = i; break; }
    return { it, k };
  }).sort((a, b) => a.k - b.k || a.it.at - b.it.at);
  let from = 0;
  const out = placed.map(({ it, k }) => {
    const lines = T.slice(from, k + 1).map((t) => ({ you: !!t.you, who: t.who, text: shorten(cleanLine(t.text)), on: false })).filter((l) => l.text); from = Math.max(from, k + 1);
    const last = lines.length - 1;
    if (last >= 0) { lines[last].on = true; if (!lines[last].you && last > 0 && lines[last - 1].you) lines[last - 1].on = true; }
    return { file: it.file, kind: it.kind, url: it.url || "", say: String(it.say || ""), at: it.at, on: true, lines };
  });
  const rest = T.slice(from).map((t) => ({ you: !!t.you, who: t.who, text: shorten(cleanLine(t.text)), on: false })).filter((l) => l.text);
  if (out.length && rest.length) out[out.length - 1].after = rest.length;   // said after the last picture: nothing to show them over
  return out;
}

/* ---------------- live */
const C = () => require("./characters");
function profile(name) { const p = C().readProfile(name); if (!p) throw Object.assign(new Error("no character " + name), { status: 404 }); return p; }
function turnsOf(p, date) {
  const M = require("./characterMind"), day = M.historyDays(M.mindDir(p.name)).filter((d) => d.date === date), out = [];
  for (const d of day) {
    let txt = ""; try { txt = fs.readFileSync(d.file, "utf8"); } catch { continue; }
    for (const t of M.splitTurns(txt)) {
      const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap])m$/i.exec(t.time.trim()); if (!m) continue;
      const h = (+m[1] % 12) + (/p/i.test(m[4]) ? 12 : 0), [y, mo, dd] = date.split("-").map(Number);
      out.push({ at: new Date(y, mo - 1, dd, h, +m[2], +(m[3] || 0)).getTime(), who: t.who, you: /^you$/i.test(t.who), text: t.text });
    }
  }
  return out;
}
const items = (p) => require("./characterAlbum").list(p.name).items.filter((i) => i.shot !== "frame");
function days(name) { const n = {}; for (const i of items(profile(name))) { const d = ymd(i.at); n[d] = (n[d] || 0) + 1; } return Object.keys(n).sort().reverse().map((date) => ({ date, media: n[date] })); }
function read(name, date) {
  const p = profile(name), D = days(p.name), day = D.some((d) => d.date === date) ? date : (D[0] || {}).date || "";
  const speaks = (p.bitgen && p.bitgen.speaksAs) || p.name, v = require("./characterVoice").voiceOf(p.name);
  return { name: p.name, speaks, days: D, date: day, voice: v.how, moments: day ? momentsOf(turnsOf(p, day), items(p).filter((i) => ymd(i.at) === day)) : [] };
}

/** a still -> a clip that moves slowly over it, the frame filled (its own blurred self behind it) (pure) */
function stillArgs(src, dest, secs, W, H, out) {
  const n = Math.max(2, Math.round(secs * FPS)), z = out ? `1.10-0.10*on/${n}` : `1+0.10*on/${n}`;
  const fc = `[0:v]split[a][b];[a]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},boxblur=30:2,eq=brightness=-0.12[bg];`
    + `[b]scale=${W}:${H}:force_original_aspect_ratio=decrease[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,scale=${W * 2}:${H * 2},`
    + `zoompan=z='${z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${n}:s=${W}x${H}:fps=${FPS},format=yuv420p[v]`;
  // a silent track too: one clip without sound on V1 and the compile leaves the videos' own sound out
  return ["-v", "error", "-y", "-i", src, "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-filter_complex", fc, "-map", "[v]", "-map", "1:a", "-c:a", "aac", "-t", (n / FPS).toFixed(4), "-frames:v", String(n), "-c:v", "libx264", "-preset", "veryfast", "-crf", "17", "-movflags", "+faststart", dest];
}
const S = { busy: false, stop: false, done: 0, total: 0, note: "", error: "", notes: [], result: null, child: null };
const state = () => ({ busy: S.busy, stop: S.stop, done: S.done, total: S.total, note: S.note, error: S.error, notes: S.notes.slice(), result: S.result });
function stop() { S.stop = true; try { if (S.child) S.child.kill("SIGKILL"); } catch { /* gone */ } return state(); }
function ff(args) {
  return new Promise((ok, no) => {
    const c = S.child = cp.spawn("ffmpeg", args, { stdio: ["ignore", "ignore", "pipe"], windowsHide: true }); let e = "";
    c.stderr.on("data", (d) => { e = (e + d).slice(-600); }); c.on("error", (x) => { S.child = null; no(new Error("ffmpeg did not start: " + x.message)); });
    c.on("close", (code) => { S.child = null; code === 0 ? ok() : no(new Error(S.stop ? "stopped" : "ffmpeg: " + (e.trim().split("\n").pop() || "exit " + code))); });
  });
}
function sizeOf(f) { const r = cp.spawnSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0:s=x", f], { encoding: "utf8", windowsHide: true }); const m = /(\d+)x(\d+)/.exec(r.stdout || ""); return m ? [+m[1], +m[2]] : [0, 0]; }

/** spec = {date, voice, captions, mine, moments: [{file, kind, say, lines: [{you, text}]}]} -> the state (it goes on by itself) */
function build(name, spec, deps) {
  if (S.busy) throw Object.assign(new Error("a film is being put together already"), { status: 409 });
  const p = profile(name), x = spec || {}, M = (Array.isArray(x.moments) ? x.moments : []).slice(0, 200);
  if (!M.length) throw Object.assign(new Error("tick at least one picture or video"), { status: 400 });
  Object.assign(S, { busy: true, stop: false, done: 0, total: M.length, note: "starting…", error: "", notes: [], result: null });
  S.promise = make(p, x, M, deps || {}).then((r) => { S.result = r; S.note = "ready"; }, (e) => { S.error = S.stop ? "stopped" : e.message; }).then(() => { S.busy = false; });
  return state();
}
async function make(p, x, M, deps) {
  const core = require("./core"), A = require("./characterAlbum"), CV = require("./characterVoice"), TL = require("./timelines");
  const speak = deps.speak || ((t) => CV.speakAs(p.name, t)), vid = core.pDir("video"); fs.mkdirSync(vid, { recursive: true });
  const files = M.map((m) => A.filePath(p.name, m.kind === "video" ? "videos" : "pictures", path.basename(String(m.file || ""))));
  const ok = files.filter(Boolean); if (!ok.length) throw new Error("the pictures and videos are not in the album any more");
  let tall = 0; for (const f of ok) { const [w, h] = sizeOf(f); tall += h > w ? 1 : h < w ? -1 : 0; }
  const [W, H] = tall >= 0 ? [1080, 1920] : [1920, 1080], id = Date.now().toString(36), slug = p.name.replace(/[^A-Za-z0-9]+/g, "_");
  let canSpeak = x.voice !== false && (deps.speak || CV.voiceOf(p.name).how !== "none");
  if (x.voice !== false && !canSpeak) S.notes.push(`${p.name} has no voice yet - their lines are captions only`);
  const V = [], Au = [], cues = []; let t = 0, flip = false;
  const still = async (src, secs, i) => { const n = `film_${slug}_${id}_${i}.mp4`; await ff(stillArgs(src, path.join(vid, n), secs, W, H, flip = !flip)); const dur = Math.max(2, Math.round(secs * FPS)) / FPS; V.push({ name: n, src: "video", start: +t.toFixed(4), in: 0, out: dur, dur }); return dur; };
  for (let i = 0; i < M.length; i++) {
    if (S.stop) throw new Error("stopped");
    const m = M[i], f = files[i]; S.done = i; S.note = `${i + 1} of ${M.length}`;
    if (!f) { S.notes.push(`${m.file} is not in the album any more - left out`); continue; }
    const video = m.kind === "video", said = norm(m.say);
    // a video says its own line: the same words are not spoken a second time before it
    const L = (Array.isArray(m.lines) ? m.lines : []).map((l) => ({ you: !!l.you, text: String(l.text || "").trim().slice(0, 1200) })).filter((l) => l.text && !(l.you && x.mine === false) && !(video && !l.you && said && (norm(l.text).includes(said) || said.includes(norm(l.text)))));
    const parts = []; let len = 0;
    for (const l of L) {
      let d = readSecs(l.text), snd = null;
      if (!l.you && canSpeak) {
        S.note = `${i + 1} of ${M.length} - ${p.name} speaks`;
        try { const r = await speak(l.text); if (r && r.duration > 0) { snd = r.name; d = r.duration; } } catch (e) { canSpeak = false; S.notes.push(`the voice did not work (${e.message}) - the lines from here are captions only`); }
        if (S.stop) throw new Error("stopped");
      }
      parts.push({ l, at: len, d, snd }); len += d + GAP;
    }
    S.note = `${i + 1} of ${M.length} - the ${video ? "video" : "picture"}`;
    const put = () => parts.forEach((q) => { const s = t + 0.2 + q.at; if (q.snd) Au.push({ name: q.snd, start: +s.toFixed(4), in: 0, out: q.d, dur: q.d, volume: 1 }); cues.push(...cuesOf(q.l.you ? "– " + q.l.text : q.l.text, s, q.d)); });
    if (video) {
      if (parts.length) { const pic = path.join(vid, `film_${slug}_${id}_${i}_first.png`); await ff(["-v", "error", "-y", "-i", f, "-frames:v", "1", pic]); put(); try { t += await still(pic, len + 0.2, i + "a"); } finally { fs.rmSync(pic, { force: true }); } }
      const n = `film_${slug}_${id}_${i}${path.extname(f).toLowerCase()}`; fs.copyFileSync(f, path.join(vid, n));
      const dur = core.probeDuration(path.join(vid, n)) || 0; if (!(dur > 0)) { S.notes.push(`${m.file} has no length - left out`); continue; }
      V.push({ name: n, src: "video", start: +t.toFixed(4), in: 0, out: dur, dur }); if (m.say) cues.push(...cuesOf(m.say, t + 0.15, Math.max(0.5, dur - 0.3))); t += dur;
    } else { put(); t += await still(f, parts.length ? len + HOLD : ALONE, i); }
  }
  if (!V.length) throw new Error("nothing was left to put on the timeline");
  S.done = M.length;
  const day = /^\d{4}-\d\d-\d\d$/.test(x.date || "") ? x.date : ymd(Date.now()), pd = core.projDir(core.getProject()), had = new Set(TL.list(pd).map((q) => q.name));
  const base = `${p.name.replace(/[^A-Za-z0-9 ._-]+/g, " ").replace(/^[^A-Za-z0-9]+/, "").trim().slice(0, 34) || "Character"} chat ${day}`; let tn = base; for (let k = 2; had.has(tn); k++) tn = `${base} ${k}`;
  const lay = { opacity: 1, volume: 1, visible: true, solo: false, muted: false };
  const tl = Object.assign(TL.empty(), { video: V, frame: { w: W, h: H }, audio: Au.length ? [Object.assign({ name: "Voices", role: "voice", clips: Au }, lay)] : [],
    captions: x.captions === false || !cues.length ? undefined : { visible: true, burn: true, cues, style: { size: W < H ? 3.4 : 5, margin: W < H ? 12 : 6, position: "bottom", bold: true } } });
  TL.write(pd, tn, tl);
  return { timeline: tn, seconds: +t.toFixed(2), clips: V.length, voices: Au.length, film: `film_${slug}_${day}_${id}.mp4` };
}
module.exports = { shorten, readSecs, cuesOf, momentsOf, stillArgs, turnsOf, days, read, build, state, stop, _done: () => S.promise, _ff: ff };
