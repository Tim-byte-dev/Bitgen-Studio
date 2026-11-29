#!/usr/bin/env node
// bitGen Studio 3.33.0 - EDITOR-GAP Round 2 item 2: 🗣 WHO SPEAKS WHEN -> captions per speaker.
// scripts/speaker_cluster.py (the grouping, numpy), scripts/speakers_local.py run with stand-in torch / torchaudio /
// SpeechBrain modules (the real model is not here - the stand-in's "fingerprint" is the loudness pattern of the window),
// lib/speakers.js (cache, not installed), lib/captions.js build per speaker (a new cue when the speaker changes, files
// numbered on), the speakers' look kept clean, and the canvas (static/capanim.js speakerOf) = the compile
// (scripts/captions_ass.py _spk / events): the speaker's colour, the name in front, karaoke and highlight kept.
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, "..");
const C = require(path.join(ROOT, "lib", "captions.js"));
const SP = require(path.join(ROOT, "lib", "speakers.js"));
const CA = require(path.join(ROOT, "static", "capanim.js"));
let P = 0, F = 0;
const check = (n, ok, got) => { if (ok) { P++; console.log("PASS:", n); } else { F++; console.log("FAIL:", n + (got === undefined ? "" : " " + JSON.stringify(got).slice(0, 700))); } };
const T = fs.mkdtempSync(path.join(os.tmpdir(), "spk333_"));
const py = (code, env) => execFileSync("python3", ["-I", "-c", "import sys,json; sys.path.insert(0, " + JSON.stringify(path.join(ROOT, "scripts")) + ")\n" + code], { encoding: "utf8", env: Object.assign({}, process.env, env || {}) });

(async () => {
  try {
    /* ---- the grouping */
    const g = JSON.parse(py(`import numpy as np, speaker_cluster as C
rng = np.random.default_rng(7); A = rng.normal(size=192); B = rng.normal(size=192); D = rng.normal(size=192)
n = lambda v: v + rng.normal(scale=0.6, size=192)
E = [n(A) for _ in range(5)] + [n(B) for _ in range(4)] + [n(A) for _ in range(3)] + [n(D) for _ in range(4)]
lone = [n(A) for _ in range(6)] + [n(B) for _ in range(6)] + [n(A) * 0.2 + n(B) * 0.8]
print(json.dumps({"auto": C.cluster(E), "two": C.cluster(E, n=2), "one": C.cluster(E[:5]), "lone": C.cluster(lone), "empty": C.cluster([])}))`));
    check("three voices told apart, numbered by who speaks first (A=0, B=1, A again 0, D=2)", JSON.stringify(g.auto) === JSON.stringify([0, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 2, 2, 2, 2]), g.auto);
    check("asked for 2: the closest groups joined", new Set(g.two).size === 2 && g.two.slice(0, 5).every((x) => x === 0), g.two);
    check("one voice: one speaker; none: nothing; a lone in-between window folded into the nearest", g.one.every((x) => x === 0) && g.empty.length === 0 && new Set(g.lone).size === 2, g);
    const w = JSON.parse(py(`import speaker_cluster as C
words = [{"start": 0.0, "end": 0.4}, {"start": 0.45, "end": 3.2}, {"start": 5.0, "end": 5.3}, {"start": 8.0, "end": 8.2}]
print(json.dumps({"reg": C.regions(words), "win": C.windows(words), "as": C.assign(words, [(0, 1.5), (1.5, 3.2), (5, 5.3)], [0, 1, 1])}))`));
    check("speech stretches (a pause over 0.5 s splits), windows of 1.5 s every 0.75 s, stretches under 0.4 s skipped",
      JSON.stringify(w.reg) === "[[0,3.2],[5,5.3],[8,8.2]]" && w.win[0][0] === 0 && w.win[0][1] === 1.5 && w.win[1][0] === 0.75 && w.win[w.win.length - 1][1] >= 2.95 && !w.win.some((x) => x[0] >= 5), w);
    check("each word gets the window it overlaps most (the nearest when none)", JSON.stringify(w.as) === "[0,1,1,1]", w.as);

    /* ---- scripts/speakers_local.py with stand-in torch / torchaudio / SpeechBrain */
    const fake = path.join(T, "fake"); fs.mkdirSync(path.join(fake, "speechbrain", "inference"), { recursive: true });
    fs.writeFileSync(path.join(fake, "torch.py"), "import contextlib, numpy as np\nclass _C:\n  @staticmethod\n  def is_available(): return False\ncuda = _C()\n"
      + "def no_grad(): return contextlib.nullcontext()\n"
      + "class Ten:\n  def __init__(s, a): s.a = np.asarray(a, dtype=float)\n  def mean(s, d, keepdim=False): return Ten(s.a.mean(axis=d, keepdims=keepdim))\n"
      + "  def __getitem__(s, k): return Ten(s.a[k])\n  def to(s, d): return s\n  def squeeze(s): return Ten(np.squeeze(s.a))\n  def detach(s): return s\n  def cpu(s): return s\n  def numpy(s): return s.a\n");
    fs.writeFileSync(path.join(fake, "torchaudio.py"), "import numpy as np, wave, torch\n"
      + "def load(p):\n  w = wave.open(p); n = w.getnframes(); a = np.frombuffer(w.readframes(n), dtype='<i2').astype(float) / 32768\n  return torch.Ten(a.reshape(1, -1)), w.getframerate()\n"
      + "class functional:\n  @staticmethod\n  def resample(x, a, b): return x\n");
    fs.writeFileSync(path.join(fake, "speechbrain", "__init__.py"), ""); fs.writeFileSync(path.join(fake, "speechbrain", "inference", "__init__.py"), "");
    // the stand-in "fingerprint": loud (0.8) or quiet (0.2) - a vector pointing one way or the other
    fs.writeFileSync(path.join(fake, "speechbrain", "inference", "speaker.py"), "import numpy as np, torch\nclass EncoderClassifier:\n"
      + "  @classmethod\n  def from_hparams(c, source, savedir, run_opts=None, **k): return c()\n"
      + "  def encode_batch(s, x):\n    r = float(np.sqrt((x.a ** 2).mean()))\n    v = np.zeros(192); v[0 if r > 0.35 else 1] = 1.0; v[2] = 0.05\n    return torch.Ten(v.reshape(1, 1, 192))\n");
    const wav = path.join(T, "two.wav");
    execFileSync("ffmpeg", ["-y", "-v", "error", "-f", "lavfi", "-i", "aevalsrc='(lt(t,4)*0.8+gte(t,4)*0.2)*sin(2*PI*220*t)*1.4':s=16000:d=8", "-ac", "1", "-c:a", "pcm_s16le", wav]);
    const words = []; for (let t = 0; t < 7.6; t += 0.4) words.push({ start: +t.toFixed(2), end: +(t + 0.35).toFixed(2) });
    const job = path.join(T, "job.json"), out = path.join(T, "out.json");
    fs.writeFileSync(job, JSON.stringify({ wav, words, n: null, thr: 0.45, model: T }));
    const log = execFileSync("python3", ["-s", path.join(ROOT, "scripts", "speakers_local.py"), job, out], { encoding: "utf8", env: Object.assign({}, process.env, { PYTHONPATH: fake }) });
    const r = JSON.parse(fs.readFileSync(out, "utf8"));
    const cut = r.labels.findIndex((x) => x === 1);
    check("speakers_local.py: a fingerprint per window, grouped - two speakers, the change found within a window (1.5 s) of 4 s", r.count === 2 && r.labels[0] === 0 && Math.abs(words[cut].start - 4) <= 1.3 && r.labels.slice(cut).every((x) => x === 1) && /2 speaker\(s\)/.test(log), { r, log });

    /* ---- lib/speakers.js */
    const stand = path.join(T, "standin.py");
    fs.writeFileSync(stand, "import json, sys\nj = json.load(open(sys.argv[1]))\nlab = [0 if w['start'] < 3 else 1 for w in j['words']]\njson.dump({'labels': lab, 'count': 2}, open(sys.argv[2], 'w'))\nopen(sys.argv[1] + '.ran', 'w').write('1')\n");
    const out2 = path.join(T, "tx"); fs.mkdirSync(out2);
    let runs = 0;
    const deps = { find: (n) => (n === "two.wav" ? wav : null), outDir: () => out2, present: () => true, paths: () => ({ python: "python3", model: T }), helper: () => stand,
      run: (cmd, args, o) => new Promise((res) => { if (cmd !== "ffmpeg") runs++; const c = require("child_process").spawn(cmd, cmd === "python3" ? ["-I"].concat(args) : args, { stdio: ["ignore", "pipe", "pipe"] }); c.stdout.on("data", (dd) => o && o.log && o.log(String(dd))); c.on("close", res); }) };
    const d1 = await SP.detect("two.wav", { words }, deps);
    check("detect: every word labelled (the file's sound read with ffmpeg, the helper run in the add-on's Python)", d1.labels.length === words.length && d1.count === 2 && !d1.cached && runs === 1, d1);
    const d2 = await SP.detect("two.wav", { words }, deps);
    check("...again: from its cache beside the transcript - not run again", d2.cached && runs === 1 && JSON.stringify(d2.labels) === JSON.stringify(d1.labels) && fs.existsSync(path.join(out2, "two.speakers.json")));
    let e1 = null; try { await SP.detect("two.wav", { words, n: 3 }, Object.assign({}, deps, { present: () => false })); } catch (e) { e1 = e; }
    check("not installed: 409, it downloads the first time", e1 && e1.status === 409 && /downloads the first time/.test(e1.message));

    /* ---- captions per speaker */
    const segs = { "a.mp4": [{ start: 0, end: 6, text: "x", words: [{ start: 0, end: 0.5, word: "Hello" }, { start: 0.5, end: 1, word: "Sam" }, { start: 1.2, end: 1.6, word: "Hi" }, { start: 1.6, end: 2, word: "Ann," }, { start: 2, end: 2.4, word: "how" }, { start: 2.4, end: 2.8, word: "are" }, { start: 2.8, end: 3.2, word: "you?" }] }],
                   "b.mp4": [{ start: 0, end: 2, text: "y", words: [{ start: 0, end: 0.5, word: "Fine" }, { start: 0.5, end: 1, word: "thanks." }] }] };
    const lab = { "a.mp4": [0, 0, 1, 1, 1, 1, 1], "b.mp4": [0, 0] };
    const tl = { video: [{ name: "a.mp4", start: 0, in: 0, out: 6 }, { name: "b.mp4", start: 6, in: 0, out: 2 }], v1: {} };
    const b1 = await C.build(tl, { transcribe: async (n) => ({ segments: segs[n] }), speakers: true, detect: async (n) => ({ labels: lab[n], count: new Set(lab[n]).size }) });
    check("a new caption where another person speaks (even with no full stop): \"Hello Sam\" = 0, \"Hi Ann, how are you?\" = 1",
      b1.cues.length === 3 && b1.cues[0].text === "Hello Sam" && b1.cues[0].spk === 0 && b1.cues[1].text === "Hi Ann, how are you?" && b1.cues[1].spk === 1, b1.cues);
    check("a second file's speakers are numbered on (2), the speakers listed with their colours", b1.cues[2].spk === 2 && b1.cues[2].start === 6 && b1.speakers.length === 3 && b1.speakers[1].color === "#ffe066" && b1.sources[1].first === 2, { c: b1.cues[2], s: b1.speakers });
    const b0 = await C.build(tl, { transcribe: async (n) => ({ segments: segs[n] }) });
    check("without 🗣: as before - the two people run into one caption, no speaker, no list", b0.cues.every((q) => q.spk === undefined) && b0.speakers === undefined && b0.cues.length === 2 && b0.cues[0].text === "Hello Sam Hi Ann, how are you?", b0.cues);
    const kept = C.cleanCues([{ start: 0, end: 1, text: "a", spk: 2 }, { start: 1, end: 2, text: "b", spk: "x" }, { start: 2, end: 3, text: "c", spk: 99 }]);
    check("cues keep who says them (0-15)", kept[0].spk === 2 && kept[1].spk === undefined && kept[2].spk === undefined);
    const st = C.style({ speakers: { names: true, list: [{ name: "Ann {\\b1}\nX", color: "#ff0000" }, { name: "", color: "nope" }] } });
    check("the speakers' look kept clean: names without ASS tags / line breaks, a bad colour replaced, on by default",
      st.speakers.on === true && st.speakers.names === true && st.speakers.list[0].name === "Ann  \\b1  X".replace(/\\/g, " ").replace(/\s+/g, " ").replace(/ +/g, " ") || /^Ann\s+\s*b1\s+X$/.test(st.speakers.list[0].name), st.speakers);
    check("...an empty name -> Speaker 2, the palette colour", st.speakers.list[1].name === "Speaker 2" && st.speakers.list[1].color === "#ffe066" && C.style({}).speakers === undefined, st.speakers.list[1]);

    /* ---- the canvas = the compile */
    const look = { color: "#ffffff", hi_color: "#ffe600", anim: "highlight", speakers: { on: true, names: true, list: [{ name: "Ann", color: "#ff0000" }, { name: "Sam", color: "#00ff00" }] } };
    const cue = { start: 0, end: 2, text: "hi there", words: [{ s: 0, e: 1, w: "hi" }, { s: 1, e: 2, w: "there" }], spk: 1 };
    const js = CA.speakerOf(cue, look);
    const pys = JSON.parse(py("import captions_ass as A\nprint(json.dumps(A._spk(json.loads(" + JSON.stringify(JSON.stringify(cue)) + "), json.loads(" + JSON.stringify(JSON.stringify(look)) + "))))"));
    check("the canvas and the compile agree on the speaker (Sam, green, names on)", js.name === "Sam" && js.color === "#00ff00" && js.names && JSON.stringify(pys) === '["Sam","#00ff00",true]', { js, pys });
    check("...off, or a cue nobody says: none", CA.speakerOf(cue, Object.assign({}, look, { speakers: Object.assign({}, look.speakers, { on: false }) })) === null && CA.speakerOf({ start: 0, end: 1, text: "x" }, look) === null);
    const ev = JSON.parse(py("import captions_ass as A\nprint(json.dumps(A.events(json.loads(" + JSON.stringify(JSON.stringify(cue)) + "), json.loads(" + JSON.stringify(JSON.stringify(look)) + "))))"));
    check("the compile: the speaker's colour, \"Sam: \" in front, the highlighted word back to the speaker's colour after it",
      ev.length === 2 && ev[0][3].startsWith("{\\1c&H00FF00&}Sam: ") && /\{\\r\\1c&H00FF00&\}/.test(ev[0][3]), ev);
    const evk = JSON.parse(py("import captions_ass as A\nprint(json.dumps(A.events(json.loads(" + JSON.stringify(JSON.stringify(cue)) + "), json.loads(" + JSON.stringify(JSON.stringify(Object.assign({}, look, { anim: "karaoke" }))) + "))))"));
    check("...karaoke: the name not filled, the words fill from the speaker's colour to the highlight", evk.length === 1 && /^\{\\k0\\1c&H00FF00&\}Sam: \{\\1c&H00E6FF&\\2c&H00FF00&\}\{\\kf100\}hi/.test(evk[0][3]), evk);
    const tr = CA.display({ start: 0, end: 1, text: "hola", tr: { en: "hello" }, spk: 1 }, "en");
    check("a translation shown keeps who says it", tr.cue.spk === 1 && tr.cue.text === "hello");
    const cj = fs.readFileSync(path.join(ROOT, "ext", "timelinedock", "captions.js"), "utf8");
    check("💬 Captions: 🗣 per speaker (+ how many), asks for speaker detection only when it is not here; the speakers' names / colours; who says each caption",
      /id="tcapSpk"/.test(cj) && /id="tcapSpkN"/.test(cj) && /H3NeedInstall\.ensure\("speakers"/.test(cj) && /data-skn=/.test(cj) && /select data-spk=/.test(cj) && /it\.i - off/.test(cj));
  } catch (e) { F++; console.log("FAIL: threw", e.stack); }
  try { fs.rmSync(T, { recursive: true, force: true }); } catch { /* fine */ }
  console.log(`\nRESULT: ${P} passed, ${F} failed`);
  process.exit(F ? 1 : 0);
})();
