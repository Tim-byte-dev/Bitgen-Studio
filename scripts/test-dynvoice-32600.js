#!/usr/bin/env node
// bitGen Studio 3.26.0 - ⚡ a track's DYNAMICS (gate, de-esser, compressor, limiter) and 🎙 the VOICE ISOLATOR as a clip effect.
// Tim: "continue with the commercial stuff" (docs/EDITOR-GAP.md R1.4).
//   static/trackdyn.js (the mixer + /api/export) = scripts/mixfx.py dyn_chain (the compile), the track's own bus
//   (track_dyn) checked with real ffmpeg (the limiter holds the ceiling); scripts/voice_isolate.py with a stand-in isolator (a
//   delayed, halved copy - the delay is taken back out, the amount mixes); scripts/clipfx_render.py plays the isolated file in
//   the clip's place with the clip's in / out; static/clipfx.js keeps afx.isolate; lib/voiceIso.js keys.
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync, spawnSync } = require("child_process");
const ROOT = path.join(__dirname, "..");
const TD = require(path.join(ROOT, "static", "trackdyn.js"));
const FX = require(path.join(ROOT, "static", "clipfx.js"));
const V = require(path.join(ROOT, "lib", "voiceIso.js"));
let P = 0, F = 0;
const check = (n, ok, got) => { if (ok) { P++; console.log("PASS:", n); } else { F++; console.log("FAIL:", n + (got === undefined ? "" : " " + JSON.stringify(got).slice(0, 600))); } };
const py = (code, env) => execFileSync("python3", ["-c", "import sys,json; sys.path.insert(0, " + JSON.stringify(path.join(ROOT, "scripts")) + ")\n" + code], { encoding: "utf8", env: Object.assign({}, process.env, env || {}) });
const T = fs.mkdtempSync(path.join(os.tmpdir(), "dyn326_"));
const ff = (args) => execFileSync("ffmpeg", ["-y", "-v", "error"].concat(args));
const peakDb = (f) => { const r = spawnSync("ffmpeg", ["-i", f, "-af", "volumedetect", "-f", "null", "-"], { encoding: "utf8" }); const m = /max_volume: (-?[\d.]+) dB/.exec(r.stderr || ""); return m ? +m[1] : null; };
const rmsOf = (f, from, secs) => {   // mean volume dB of a stretch
  const r = spawnSync("ffmpeg", ["-ss", String(from), "-t", String(secs), "-i", f, "-af", "volumedetect", "-f", "null", "-"], { encoding: "utf8" });
  const m = /mean_volume: (-?[\d.]+) dB/.exec(r.stderr || ""); return m ? +m[1] : null;
};

try {
  /* ---- the settings */
  check("clean: nothing on -> null; a preset's settings kept and held in range",
    TD.clean({ comp: { on: false } }) === null && TD.clean(TD.preset("podcast").dyn).comp.ratio === 4 && TD.clean({ comp: { on: true, ratio: 99, thr: 5 } }).comp.ratio === 20 && TD.clean({ comp: { on: true, thr: 5 } }).comp.thr === 0);
  check("six presets (Off, Voice, Podcast, Music bed, Loud, Limiter only)", TD.PRESETS.length === 6 && TD.preset("off").dyn === null);
  check("the chain's order: gate -> de-esser -> compressor -> limiter", TD.ffmpeg(TD.preset("podcast").dyn).map((f) => f.split("=")[0]).join() === "agate,deesser,acompressor,alimiter");
  const all = TD.PRESETS.filter((p) => p.dyn).map((p) => p.dyn).concat([{ gate: { on: true, thr: -33, range: -12 }, comp: { on: true, thr: -7, ratio: 1.5, attack: 0.5, release: 900, makeup: 0 } }]);
  const pyc = JSON.parse(py("import mixfx\nprint(json.dumps([mixfx.dyn_chain(d) for d in json.loads(" + JSON.stringify(JSON.stringify(all)) + ")]))"));
  check("the compile builds exactly the filters the page shows (scripts/mixfx.py dyn_chain = static/trackdyn.js ffmpeg)", JSON.stringify(pyc) === JSON.stringify(all.map(TD.ffmpeg)), { pyc, js: all.map(TD.ffmpeg) });
  check("the live preview: the compressor and the limiter as WebAudio compressors (the makeup as a gain)",
    TD.webaudio(TD.preset("voice").dyn).length === 2 && Math.abs(TD.webaudio(TD.preset("voice").dyn)[0].makeup - Math.pow(10, 4 / 20)) < 1e-9 && TD.webaudio({ gate: { on: true } }).length === 0);

  /* ---- the track's own bus (mixfx.track_dyn) */
  const tdg = JSON.parse(py("import mixfx\nparts=[]\nd=json.loads(" + JSON.stringify(JSON.stringify(TD.preset("limit").dyn)) + ")\n"
    + "l,r,p=mixfx.track_dyn(parts,['[a0]','[a1]','[a2]','[a3]'],['voice','music','music','sfx'],[0,0.5,0.5,0],['v1','a0','a0','a1'],[None,d,d,None])\n"
    + "print(json.dumps({'l':l,'r':r,'p':p,'parts':parts}))"));
  check("track_dyn: a track with dynamics - its two clips mixed onto one bus through the chain, in the first one's place; the others untouched",
    JSON.stringify(tdg.l) === JSON.stringify(["[a0]", "[tda0]", "[a3]"]) && JSON.stringify(tdg.r) === JSON.stringify(["voice", "music", "sfx"]) && tdg.p[1] === 0.5
    && /amix=inputs=2/.test(tdg.parts[0]) && /^\[tba0\]alimiter=/.test(tdg.parts[1]), tdg);
  check("dyn_any: on when any track (V1, a layer, a sound track) has it", py("import mixfx\nprint(mixfx.dyn_any({'audio':[{'clips':[],'dyn':{'limit':{'on':True}}}]}), mixfx.dyn_any({'audio':[[{}]]}))").trim() === "True False");
  // real ffmpeg: two loud tones on one track, the limiter at -6 dB holds the bus
  const a = path.join(T, "a.wav"), b = path.join(T, "b.wav"), o = path.join(T, "bus.wav");
  ff(["-f", "lavfi", "-i", "aevalsrc=0.9*sin(2*PI*330*t):s=48000:d=2", "-ac", "2", a]);   // loud: 0.9 full scale each
  ff(["-f", "lavfi", "-i", "aevalsrc=0.9*sin(2*PI*550*t):s=48000:d=2", "-ac", "2", b]);
  const graph = JSON.parse(py("import mixfx\nparts=[]\nl,r,p=mixfx.track_dyn(parts,['[0:a]','[1:a]'],['music','music'],[0,0],['a0','a0'],[{'limit':{'on':True,'ceiling':-6}}]*2)\nprint(json.dumps({'g':';'.join(parts),'out':l[0]}))"));
  ff(["-i", a, "-i", b, "-filter_complex", graph.g, "-map", graph.out, o]);
  const pk = peakDb(o);
  const pkIn = (() => { const m = path.join(T, "raw.wav"); ff(["-i", a, "-i", b, "-filter_complex", "[0:a][1:a]amix=inputs=2:normalize=0[o]", "-map", "[o]", m]); return peakDb(m); })();
  check("ffmpeg runs the bus: two loud tones summed (over 0 dB) held under the -6 dB ceiling", pk != null && pk <= -5.5 && pkIn > -1, { pk, pkIn });

  /* ---- 🎙 the clip effect's setting */
  check("clipfx keeps afx.isolate (0..1), drops 0", FX.normalize({ afx: { isolate: 0.8 } }).afx.isolate === 0.8 && FX.normalize({ afx: { isolate: 0 } }) === null && FX.normalize({ afx: { isolate: 7 } }).afx.isolate === 1);
  fs.writeFileSync(path.join(T, "k.bin"), "x");
  check("voiceIso: a new amount is a new file; amount 0 is no file", V.keyOf(path.join(T, "k.bin"), 0.5) !== V.keyOf(path.join(T, "k.bin"), 1) && V.ready("x", 0) === null);

  /* ---- scripts/voice_isolate.py with a stand-in isolator (delays 960 samples, halves) */
  const stub = path.join(T, "stub", "inworld"); fs.mkdirSync(stub, { recursive: true });
  fs.writeFileSync(path.join(stub, "__init__.py"), "");
  fs.writeFileSync(path.join(stub, "voice_isolation.py"), [
    "import numpy as np",
    "class _S:",
    "    def __init__(self): self.buf = np.zeros(960, dtype=np.float32)",
    "    def push(self, x):",
    "        y = np.concatenate([self.buf, np.asarray(x, dtype=np.float32) * 0.5]); out, self.buf = y[:len(x)], y[len(x):]; return out",
    "    def flush(self, as_numpy=True): b = self.buf; self.buf = np.zeros(0, dtype=np.float32); return b",
    "class VoiceIsolator:",
    "    def __init__(self, repo, **kw): self.kw = kw",
    "    def stream(self): return _S()",
  ].join("\n"));
  const src = path.join(T, "speech.wav"), out1 = path.join(T, "iso1.wav"), out2 = path.join(T, "iso0.wav");
  ff(["-f", "lavfi", "-i", "aevalsrc=0.5*sin(2*PI*200*t):s=48000:d=1.5", "-ac", "2", src]);
  const run = (out, amount) => spawnSync("python3", [path.join(ROOT, "scripts", "voice_isolate.py"), src, out, String(amount), "cpu"], { encoding: "utf8", env: Object.assign({}, process.env, { PYTHONPATH: path.join(T, "stub") }) });
  const r1 = run(out1, 1), r0 = run(out2, 0);
  const last = (r) => JSON.parse(String(r.stdout).trim().split("\n").pop());
  check("voice_isolate.py: progress lines, then ok with the length", r1.status === 0 && last(r1).ok === true && Math.abs(last(r1).seconds - 1.5) < 0.01 && /progress/.test(r1.stdout), r1.stdout + r1.stderr);
  const samples = (f) => { const buf = fs.readFileSync(f), d = buf.indexOf("data"); const pcm = buf.slice(d + 8); const L = []; for (let i = 0; i + 3 < pcm.length; i += 4) L.push(pcm.readInt16LE(i) / 32768); return L; };
  const s0 = samples(src), s1 = samples(out1), s2 = samples(out2);
  let err = 0; for (let i = 2000; i < 2400; i++) err = Math.max(err, Math.abs(s1[i] - s0[i] * 0.5));
  check("…the isolator's delay is taken back out (its output lines up with the source), the length is the source's", s1.length === s0.length && err < 0.002, { err, n: [s0.length, s1.length] });
  let same = 0; for (let i = 2000; i < 2400; i++) same = Math.max(same, Math.abs(s2[i] - s0[i]));
  check("…amount 0 = the original; amount 1 = only the isolated voice", same < 0.001);
  const bad = spawnSync("python3", [path.join(ROOT, "scripts", "voice_isolate.py"), path.join(T, "none.wav"), path.join(T, "x.wav"), "1"], { encoding: "utf8", env: Object.assign({}, process.env, { PYTHONPATH: path.join(T, "stub") }) });
  check("…a file that is not there: an error line, exit 1", bad.status === 1 && /error/.test(bad.stdout));

  /* ---- scripts/clipfx_render.py: the isolated file plays in the clip's place, with its in / out */
  const clip = path.join(T, "clip.wav"), iso = path.join(T, "clip_iso.wav");
  ff(["-f", "lavfi", "-i", "aevalsrc=0.5*sin(2*PI*440*t):s=48000:d=4", "-ac", "2", clip]);
  ff(["-f", "lavfi", "-i", "aevalsrc='if(lt(t,2),0,0.5)*sin(2*PI*440*t)':s=48000:d=4", "-ac", "2", iso]);
  const rendered = JSON.parse(py("import clipfx_render as R\nmsgs=[]\nrun=lambda a, echo_cmd=False: __import__('subprocess').run(a).returncode\n"
    + "c={'path':" + JSON.stringify(clip) + ",'in':1.5,'out':3.5,'dur':4,'fx':{'afx':{'isolate':1},'iso_file':" + JSON.stringify(iso) + "}}\n"
    + "r=R.render(c," + JSON.stringify(T) + ",7,msgs.append,run,kind='sound')\nprint(json.dumps({'path':r['path'],'msgs':msgs}))"));
  const q1 = rmsOf(rendered.path, 0, 0.45), q2 = rmsOf(rendered.path, 0.6, 1.3);
  check("clipfx_render: the clip's sound is the isolated file, trimmed to the clip's in / out (silent 1.5..2 s, then the voice)", q1 != null && q1 < -60 && q2 > -20 && /voice isolated/.test(rendered.msgs.join()), { q1, q2, msgs: rendered.msgs });
  const miss = JSON.parse(py("import clipfx_render as R\nmsgs=[]\nrun=lambda a, echo_cmd=False: __import__('subprocess').run(a).returncode\n"
    + "c={'path':" + JSON.stringify(clip) + ",'in':0,'out':1,'dur':4,'fx':{'afx':{'isolate':1},'iso_missing':True}}\nr=R.render(c," + JSON.stringify(T) + ",8,msgs.append,run,kind='sound')\nprint(json.dumps(msgs))"));
  check("…not made yet: the clip's own sound plays, and the log says so", /not made yet/.test(miss.join()), miss);
  // the 🎧 preview: "after" from the isolated file
  const pv = path.join(T, "pv.wav");
  py("import clipfx_render as R\nR.preview(" + JSON.stringify(clip) + ", 1.5, 1, {'isolate': 1, '_iso': " + JSON.stringify(iso) + "}, " + JSON.stringify(pv) + ")");
  check("🎧 before / after: the after half from the isolated file (silent where it is)", rmsOf(pv, 0, 0.9) > -20 && rmsOf(pv, 1.45, 0.4) < -60, [rmsOf(pv, 0, 0.9), rmsOf(pv, 1.45, 0.4)]);
} catch (e) { F++; console.log("FAIL:", e.stack || e); }
fs.rmSync(T, { recursive: true, force: true });
console.log(`\n${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
