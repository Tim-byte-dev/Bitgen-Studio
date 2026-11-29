#!/usr/bin/env node
// bitGen Studio 3.31.0 - EDITOR-GAP Round 2 item 1: 🌐 AI DUBBING (lib/dub.js, routes/dub.js, ext/timelinedock/dub.js).
// The pure parts (the lines, where the voice is cloned from, the fit, the mix command), then the whole pipeline with
// stand-ins for the models (the transcript, the translation, song separation, the voice clone, the speech - each a real
// sound file made by ffmpeg) and REAL ffmpeg for the cutting and the mix: the lines land at their times, a long one is
// sped up, the music & effects stay under it, ducking, nothing behind, the cache, edited lines, errors, stopping; and
// the page's applyResult / undo on a timeline.
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");
const { execFileSync, spawnSync } = require("child_process");
const ROOT = path.join(__dirname, "..");
const D = require(path.join(ROOT, "lib", "dub.js"));
let P = 0, F = 0;
const check = (n, ok, got) => { if (ok) { P++; console.log("PASS:", n); } else { F++; console.log("FAIL:", n + (got === undefined ? "" : " " + JSON.stringify(got).slice(0, 700))); } };
const T = fs.mkdtempSync(path.join(os.tmpdir(), "dub331_"));
const ff = (a) => execFileSync("ffmpeg", ["-y", "-v", "error"].concat(a));
const dur = (f) => +execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], { encoding: "utf8" }).trim();
// the loudness of a stretch, and of one frequency in it (a band-pass)
const vol = (f, a, s, hz) => { const r = spawnSync("ffmpeg", ["-v", "info", "-ss", String(a), "-t", String(s), "-i", f, "-af", (hz ? `bandpass=f=${hz}:width_type=q:w=8,` : "") + "volumedetect", "-f", "null", "-"], { encoding: "utf8" }); const m = /mean_volume: (-?[\d.]+) dB/.exec(r.stderr || ""); return m ? +m[1] : -99; };
const wait = async (id) => { for (let i = 0; i < 600; i++) { const j = D.job(id); if (j.state !== "running") return j; await new Promise((r) => setTimeout(r, 50)); } return D.job(id); };

(async () => {
  try {
    /* ---- pure */
    const segs = [
      { start: 0.5, end: 2.0, text: "Hello there.", words: [{ start: 0.5, end: 1.0, word: "Hello" }, { start: 1.0, end: 2.0, word: "there." }] },
      { start: 3.0, end: 8.0, text: "This is a longer line about the weather today.", words: "This is a longer line about the weather today.".split(" ").map((w, i) => ({ start: 3 + i * 0.6, end: 3.5 + i * 0.6, word: w })) },
      { start: 9.0, end: 9.6, text: "Bye.", words: [{ start: 9.0, end: 9.6, word: "Bye." }] },
      { start: 15, end: 16, text: "After the clip.", words: [{ start: 15, end: 16, word: "After the clip." }] },
    ];
    const L = D.lines(segs, 0, 10);
    check("lines: the words between in and out, cut into sentences, kept to in / out", L.length === 3 && L[0].text === "Hello there." && L[1].start === 3 && /weather today\.$/.test(L[1].text) && L[2].text === "Bye." && !L.some((l) => /After/.test(l.text)), L);
    const L2 = D.lines(segs, 1.2, 10);
    check("...a clip trimmed in the middle of a sentence keeps its part (from the in point)", L2[0].start === 1.2 && /^there\./.test(L2[0].text), L2[0]);
    const ref = D.refRegion(L, 0, 10);
    check("the voice is cloned from one line of 3-10 s (the longest sentence here)", ref && ref.start === 3 && ref.end > 7.5 && /weather/.test(ref.text), ref);
    const short = [{ start: 0, end: 1.5, text: "a" }, { start: 1.6, end: 3, text: "b" }, { start: 3.1, end: 4.2, text: "c" }, { start: 20, end: 21, text: "far" }];
    const rs = D.refRegion(short, 0, 30);
    check("...short lines: neighbours joined (up to 10 s)", rs.start === 0 && rs.end === 4.2 && rs.text === "a b c", rs);
    const rl = D.refRegion([{ start: 2, end: 30, text: "long" }], 0, 40);
    check("...one long line: its first 10 s", rl.start === 2 && rl.end === 12, rl);
    check("...no speech: none", D.refRegion([], 0, 1) === null);
    const fp = D.fitPlan(L, [1.0, 9.0, 0.5], 10, { fit: true, a: 0 });
    check("the fit: a line longer than its gap sped up (at most 1.3x) and marked when it still runs over; the others as spoken",
      fp[0].tempo === 1 && fp[0].at === 0.5 && fp[1].tempo === 1.3 && fp[1].over === true && fp[2].tempo === 1 && fp[2].slot > 1, fp);
    const fp2 = D.fitPlan(L, [1.0, 6.5, 0.5], 10, { fit: true });
    check("...6.5 s into a 6 s gap: 1.083x, fits", Math.abs(fp2[1].tempo - 6.5 / 6) < 0.002 && !fp2[1].over, fp2[1]);
    check("...fit off: everything as spoken", D.fitPlan(L, [1.0, 9.0, 0.5], 10, { fit: false }).every((p) => p.tempo === 1));
    check("atempo filters stay within 0.5-2", JSON.stringify(D.atempo(1.3)) === '["atempo=1.3000"]' && D.atempo(1).length === 0 && D.atempo(3).length === 2);
    const ma = D.mixArgs({ files: ["/a.wav", "/b.wav"], plan: [{ at: 0.5, tempo: 1 }, { at: 3, tempo: 1.2 }], bed: "/bed.wav", mode: "duck", len: 10, out: "/o.wav" });
    const fc = ma[ma.indexOf("-filter_complex") + 1];
    check("the mix: each line delayed to its time (and sped up), ducking keyed by the dub, limited, as long as the clip",
      /\[1:a\][^;]*adelay=500\|500\[l0\]/.test(fc) && /\[2:a\][^;]*atempo=1\.2000,adelay=3000\|3000/.test(fc) && /sidechaincompress/.test(fc) && /atrim=end=10\.000,alimiter/.test(fc) && ma[ma.length - 1] === "/o.wav", fc);
    const mm = D.mixArgs({ files: ["/a.wav"], plan: [{ at: 0, tempo: 1 }], bed: "/bed.wav", mode: "mute", len: 2, out: "/o.wav" });
    check("...nothing behind: the bed is not even read", !mm.includes("/bed.wav") && /\[0:a\]/.test(mm[mm.indexOf("-filter_complex") + 1]));
    check("the cloned voice's name fits the voice store (1-48 of letters, digits, _)", /^dub_[A-Za-z0-9_]{1,40}$/.test(D.voiceName("My clip (final).mp4", 0, 10)) && D.voiceName("x".repeat(90) + ".mp4", 0, 1).length <= 48
      && D.voiceName("a.mp4", 0, 10) !== D.voiceName("a.mp4", 0, 11));

    /* ---- the whole pipeline with stand-ins */
    const snd = path.join(T, "sound"), cache = path.join(T, "cache"); fs.mkdirSync(snd);
    // the clip: a 300 Hz "voice" tone where the speech is, and a 2000 Hz "music" bed all along (12 s)
    const clip = path.join(T, "talk.mp4");
    ff(["-f", "lavfi", "-i", "color=c=gray:s=160x90:r=10:d=12", "-f", "lavfi", "-i", "aevalsrc='0.25*sin(2*PI*2000*t)+0.5*sin(2*PI*300*t)*(between(t,0.5,2)+between(t,3,8)+between(t,9,9.6))':s=48000:d=12", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", clip]);
    const calls = { transcript: 0, translate: [], speak: [], saveVoice: [], separate: 0 };
    let demucsOn = true, speakLen = (txt) => (/weather/.test(txt) ? 6.5 : 1.0);
    const deps = {
      find: (n) => (n === "talk.mp4" ? clip : null),
      asrStatus: async () => ({ installed: true }),
      transcript: async () => { calls.transcript++; return { segments: segs }; },
      translate: async (texts, o) => { calls.translate.push({ n: texts.length, to: o.to }); return { texts: texts.map((t) => "ES: " + t), missing: 0 }; },
      demucs: () => demucsOn,
      separate: async (o) => {   // the "voice" = 300 Hz, the "music & effects" = 2000 Hz, as long as the cut-out sound
        calls.separate++;
        ff(["-i", o.file, "-af", "lowpass=f=800", path.join(o.out_dir, "orig_vocals.wav")]);
        ff(["-i", o.file, "-af", "highpass=f=1200,highpass=f=1200,highpass=f=1200,highpass=f=1200", path.join(o.out_dir, "orig_instrumental.wav")]);
        return { vocals: "orig_vocals.wav", instrumental: "orig_instrumental.wav" };
      },
      saveVoice: (n, t, buf, o) => { calls.saveVoice.push({ n, t, bytes: buf.length, o }); voices.add(n); return { name: n, warn: null }; },
      hasVoice: (n) => voices.has(n),
      speak: async (text, v, out) => { calls.speak.push({ text, v }); const f = out + ".wav"; ff(["-f", "lavfi", "-i", `sine=f=${/weather/.test(text) ? 1100 : 700}:d=${speakLen(text)}`, "-ac", "1", "-ar", "24000", path.join(snd, f)]); return { name: f }; },
      probe: (f) => dur(f),
      soundDir: () => snd, cacheDir: () => cache,
    };
    const voices = new Set(["Narrator"]);
    const j1 = await wait(D.start({ name: "talk.mp4", in: 0, out: 10, to: "es", bed: "music" }, deps).id);
    const r = j1.result || {};
    check("dub: done - dub_talk_es.wav in the project's Sound, as long as the clip's in..out (10 s)", j1.state === "done" && r.name === "dub_talk_es.wav" && Math.abs(dur(path.join(snd, r.name)) - 10) < 0.05, j1);
    check("the speech heard once, the 3 lines translated into es in one batch", calls.transcript === 1 && calls.translate.length === 1 && calls.translate[0].n === 3 && calls.translate[0].to === "es" && r.lines.every((l) => /^ES: /.test(l.tr)), calls.translate);
    check("the speaker's voice cloned from the SEPARATED voice, at the longest sentence (3 s into the clip), with its words",
      calls.saveVoice.length === 1 && calls.saveVoice[0].o.start === 3 && calls.saveVoice[0].o.end > 7.5 && /weather/.test(calls.saveVoice[0].t) && calls.separate === 1 && r.voice === calls.saveVoice[0].n, calls.saveVoice);
    check("each translated line spoken in that voice; the line files kept in the cache, not left in Sound",
      calls.speak.length === 3 && calls.speak.every((s) => s.v === r.voice) && fs.readdirSync(snd).filter((f) => /^dubline_/.test(f)).length === 0 && fs.readdirSync(cache).filter((f) => /^line_/.test(f)).length === 3, fs.readdirSync(snd));
    const out = path.join(snd, r.name);
    check("the dub's voice is where the lines are: 700 Hz at 0.6-1.4 s and at 3.2 s, not at 2.3-2.9 s (a gap)",
      vol(out, 0.6, 0.8, 700) > -30 && vol(out, 3.2, 1, 1100) > -30 && vol(out, 2.3, 0.6, 700) < -40, [vol(out, 0.6, 0.8, 700), vol(out, 3.2, 1, 1100), vol(out, 2.3, 0.6, 700)]);
    check("the 6.5 s line sped up to its 6 s gap (1.08x): still speaking at 8.6 s, over by 9 s when the next line starts",
      Math.abs(r.lines[1].tempo - 1.083) < 0.002 && !r.lines[1].over && vol(out, 8.5, 0.3, 1100) > -30 && vol(out, 9.15, 0.4, 1100) < vol(out, 2.3, 0.6, 1100) + 3 && vol(out, 9.15, 0.4, 700) > -30, [r.lines[1], vol(out, 8.5, 0.3, 1100), vol(out, 9.15, 0.4, 1100), vol(out, 9.15, 0.4, 700)]);
    check("behind it: the music & effects (2000 Hz) all along, the original voice (300 Hz) gone", vol(out, 2.3, 0.6, 2000) > -30 && vol(out, 4, 2, 300) < -40, [vol(out, 2.3, 0.6, 2000), vol(out, 4, 2, 300)]);
    check("the lines kept beside the dub (to edit and dub again)", JSON.parse(fs.readFileSync(out + ".dub.json", "utf8")).lines.length === 3);

    /* again: the same words -> nothing spoken again; the voice not cloned again; a second file name */
    calls.speak = []; calls.saveVoice = [];
    const j2 = await wait(D.start({ name: "talk.mp4", in: 0, out: 10, to: "es", bed: "music" }, deps).id);
    check("dubbed again with the same words: no line spoken again (cache), the voice kept, dub_talk_es_2.wav", j2.state === "done" && calls.speak.length === 0 && calls.saveVoice.length === 0 && j2.result.name === "dub_talk_es_2.wav", j2);
    /* edited lines: only the changed one spoken, no listening / translating */
    const ed = j1.result.lines.map((l, i) => Object.assign({}, l, i === 2 ? { tr: "Adiós." } : {}));
    const t0 = calls.transcript, tr0 = calls.translate.length;
    const j3 = await wait(D.start({ name: "talk.mp4", in: 0, out: 10, to: "es", bed: "mute", lines: ed }, deps).id);
    check("🔁 dub again with an edited line: only that one spoken; not heard or translated again", j3.state === "done" && calls.speak.length === 1 && calls.speak[0].text === "Adiós." && calls.transcript === t0 && calls.translate.length === tr0, { s: calls.speak, st: j3.state });
    const o3 = path.join(snd, j3.result.name);
    check("...with nothing behind: silence between the lines (no music)", vol(o3, 2.3, 0.6) < -70 && vol(o3, 0.6, 0.8, 700) > -30, [vol(o3, 2.3, 0.6), vol(o3, 0.6, 0.8, 700)]);
    /* duck */
    const j4 = await wait(D.start({ name: "talk.mp4", in: 0, out: 10, to: "es", bed: "duck" }, deps).id);
    const o4 = path.join(snd, j4.result.name);
    const duckIn = vol(o4, 4, 2, 300), duckOut = vol(o4, 10, 0.01, 300), bedGap = vol(o4, 2.3, 0.5, 2000), bedUnder = vol(o4, 4.5, 1.5, 2000);
    check("ducked: the original sound stays (its music between the lines) and drops under the dub", j4.state === "done" && j4.result.bed === "duck" && bedGap > -30 && bedUnder < bedGap - 6, { bedGap, bedUnder, duckIn, duckOut });
    /* no demucs */
    demucsOn = false;
    const j5 = await wait(D.start({ name: "talk.mp4", in: 0, out: 10, to: "fr", bed: "music" }, deps).id);
    check("song separation not installed: the original ducked instead, said; the voice cloned from the clip's own sound",
      j5.state === "done" && j5.result.bed === "duck" && j5.result.notes.some((n) => /demucs\) is not installed/.test(n)) && j5.result.name === "dub_talk_fr.wav", j5.result);
    /* a saved voice */
    calls.saveVoice = [];
    const j6 = await wait(D.start({ name: "talk.mp4", in: 0, out: 10, to: "de", voice: "Narrator", bed: "mute" }, deps).id);
    check("a saved voice: spoken in it, nothing cloned", j6.state === "done" && j6.result.voice === "Narrator" && calls.saveVoice.length === 0 && calls.speak.slice(-3).every((s) => s.v === "Narrator"));
    /* errors */
    const err = async (o, dd, re) => { try { const j = await wait(D.start(o, Object.assign({}, deps, dd || {})).id); return re.test(j.error) && j.state === "error" ? true : j.error; } catch (e) { return re.test(e.message) ? true : e.message; } };
    check("not in the project: 404 in words", (await err({ name: "nope.mp4", in: 0, out: 5, to: "es" }, null, /not in this project: nope\.mp4/)) === true);
    check("no language: asked", (await err({ name: "talk.mp4", in: 0, out: 5 }, null, /which language/)) === true);
    check("an unknown saved voice: said", (await err({ name: "talk.mp4", in: 0, out: 10, to: "es", voice: "Ghost" }, null, /voice "Ghost" is not saved/)) === true);
    check("nothing said in the part used: said", (await err({ name: "talk.mp4", in: 10.5, out: 12, to: "es" }, null, /nothing is said between/)) === true);
    check("no speech to text: Settings ▸ Audio installs it", (await err({ name: "talk.mp4", in: 0, out: 10, to: "es" }, { asrStatus: async () => ({ installed: false }) }, /faster-whisper\) is not installed/)) === true);
    /* stop */
    const slow = Object.assign({}, deps, { speak: async (t, v, o) => { await new Promise((r2) => setTimeout(r2, 300)); return deps.speak(t + " slow", v, o); } });
    const js = D.start({ name: "talk.mp4", in: 0, out: 10, to: "it", bed: "mute" }, slow);
    let busyErr = null; try { D.start({ name: "talk.mp4", in: 0, out: 10, to: "it" }, deps); } catch (e) { busyErr = e; }
    check("one dub at a time (409)", busyErr && busyErr.status === 409);
    await new Promise((r2) => setTimeout(r2, 400)); D.cancel(js.id);
    const jc = await wait(js.id);
    check("■ Stop: cancelled, nothing made, the work folder gone", jc.state === "cancelled" && !fs.existsSync(path.join(snd, "dub_talk_it.wav")) && !fs.readdirSync(cache).some((f) => /^work_/.test(f)), jc);

    /* ---- the page: applyResult / undo */
    const src = fs.readFileSync(path.join(ROOT, "ext", "timelinedock", "dub.js"), "utf8");
    const win = {}; vm.runInNewContext(src, { window: win, document: {}, localStorage: { getItem: () => null, setItem() {} } });
    const W = win.TlDub, mk = (n) => ({ name: n, clips: [] });
    const tl = { video: [{ name: "talk.mp4", start: 4, in: 0, out: 10 }], audio: [mk("A1")] };
    const res = { name: "dub_talk_es.wav", dur: 10, to: "es" };
    const put = W.applyResult(tl, tl.video[0], "v1", res, mk);
    check("on the timeline: a new DUB es track with the dub at the clip's start; the clip's own sound off (soundOut)",
      put.track.name === "DUB es" && put.track.role === "voice" && put.clip.start === 4 && put.clip.out === 10 && tl.video[0].soundOut === true && tl.video[0].dub.name === "dub_talk_es.wav" && tl.audio.length === 2);
    W.applyResult(tl, tl.video[0], "v1", Object.assign({}, res, { name: "dub_talk_es_2.wav" }), mk);
    check("dubbed again: the old dub clip replaced on the same track (no second track)", tl.audio.length === 2 && tl.audio[1].clips.length === 1 && tl.audio[1].clips[0].name === "dub_talk_es_2.wav");
    check("↩ Original sound: the clip's sound back as it was, the dub and its empty track gone", W.undo(tl, tl.video[0]) && tl.video[0].soundOut === undefined && !tl.video[0].dub && tl.audio.length === 1);
    const ac = { name: "talk.wav", start: 1, in: 0, out: 10, volume: 0.8 }, tl2 = { audio: [{ name: "A1", clips: [ac] }] };
    W.applyResult(tl2, ac, "aud", res, mk);
    check("a sound clip: its volume to 0, then back to 0.8 on ↩", ac.volume === 0 && W.undo(tl2, ac) && ac.volume === 0.8);
    const cx = fs.readFileSync(path.join(ROOT, "ext", "timelinedock", "clipfx.js"), "utf8"), ej = JSON.parse(fs.readFileSync(path.join(ROOT, "ext", "timelinedock", "ext.json"), "utf8"));
    check("🎧 Sound ▸ 🌐 Dub… on a clip; dub.js loaded after stickers.js; the route mounted from routes/index.js",
      /id="tfxDub"/.test(cx) && /TlDub\.open\(c, sel\.Ly\.kind\)/.test(cx) && ej.scripts.indexOf("dub.js") === ej.scripts.indexOf("stickers.js") + 1
      && /require\("\.\/dub"\)\.mount\(app\)/.test(fs.readFileSync(path.join(ROOT, "routes", "index.js"), "utf8")));
  } catch (e) { F++; console.log("FAIL: threw", e.stack); }
  try { fs.rmSync(T, { recursive: true, force: true }); } catch { /* fine */ }
  console.log(`\nRESULT: ${P} passed, ${F} failed`);
  process.exit(F ? 1 : 0);
})();
