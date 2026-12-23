#!/usr/bin/env node
/* bitGen Studio 3.524.0: THE TIMELINE'S AUDIT, the compile and the maths (Tim, 23 Dec: "do an audit of timeline"). Real compiles (misc/worker.py with a
 * job file as the server writes it) of films whose frames say their own number, read back frame by frame and burst by burst (scripts/fixtures/tlMedia.js). */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os"), { spawnSync } = require("child_process");
const R = path.join(__dirname, ".."), M = require("./fixtures/tlMedia");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const KF = require(path.join(R, "static/keyframes")), TE = require(path.join(R, "lib/timelineEdit")), MK = require(path.join(R, "static/tlmarks")), ET = require(path.join(R, "static/edittools")), D = require(path.join(R, "static/tldrag")), J = require(path.join(R, "ext/timelinedock/tljoin"));
const f = (x) => x / 24, near = (a, b, e) => Math.abs(a - b) <= (e || 0.003);

/* ---- the ◆ keys go along */
{
  const kfs = [[{ at: 0, op: 0, x: 0, y: 0, ease: "in" }, { at: 1, op: 1, x: 100, y: 20, ease: "inout", to: [40, 0] }, { at: 2.5, op: 0.2, x: -50, y: 80, ti: [0, -30], ease: "bezier", bz: [0.2, 1.4, 0.7, -0.3] }, { at: 4, op: 0.9, x: 0, y: 0 }], [{ at: 1, op: 0, ease: "hold" }, { at: 2, op: 1 }]];
  let bad = 0; for (const kf of kfs) for (const c of [0.3, 1, 1.7, 2.2, 3, 4.5]) { const [l, r] = KF.cutAt(kf, c); for (const p of ["op", "x", "y"]) for (let t = 0; t < 5; t += 0.05) { const w = KF.value(kf, t, p); if (w != null && Math.abs(w - (t < c ? KF.value(l, t, p) : KF.value(r, t - c, p))) > (p === "op" ? 0.002 : 0.15)) bad++; } }
  check("a clip's keys cut in two: both parts move as the whole did - straight, eased, Bézier, held, on a curved path", bad === 0, bad);
  const K = [{ at: 0, op: 0 }, { at: 1, op: 1 }, { at: 2, op: 0.5 }], c0 = { name: "a", start: 0, in: 0, out: 3, dur: 4, kf: K }, ks = (c) => (c.kf || []).map((k) => k.at + ":" + k.op).join();
  check("⇤ Head at 1 s: the keys count from the new start", ks(TE.trimAt([c0], "video", "head", 1)[0]) === "0:1,1:0.5", TE.trimAt([c0], "video", "head", 1));
  check("✂ Cut 0.5 - 1.5: each part keeps its own", TE.cutRange([c0], "video", 0.5, 1.5, { ripple: true }).map(ks).join(" / ") === "0:0,0.5:0.5 / 0:0.75,0.5:0.5", TE.cutRange([c0], "video", 0.5, 1.5, { ripple: true }).map(ks));
  check("Ctrl+K: both halves have theirs", MK.splitClip(c0, 1.5, "vl").map(ks).join(" / ") === "0:0,1:1,1.5:0.75 / 0:0.75,0.5:0.5", MK.splitClip(c0, 1.5, "vl").map(ks));
  check("the two parts made one clip again: the second part's keys count on", ks(J.joinKeys({}, TE.cutRange([c0], "video", 0.5, 1.5, { ripple: true }), "video")) === "0:0,0.5:0.5,0.5:0.75,1:0.5", J.joinKeys({}, TE.cutRange([c0], "video", 0.5, 1.5, { ripple: true }), "video"));
  check("⇤ Ripple the left edge: the keys go along; out again: they keep their moments", ks(ET.ripple([c0], c0, "l", 1).clips[0]) === "0:1,1:0.5" && KF.slice([{ at: 0, op: 1 }], -0.5)[0].at === 0.5);
  const v = KF.sliceClip({ start: 0, fx: { vfx: { kf: [{ at: 0, blur: 0 }, { at: 2, blur: 10 }] } } }, 1, 1.5).fx.vfx.kf; check("the effects' own keys too", v.length === 2 && v[0].blur === 5 && v[0].at === 0 && v[1].blur === 7.5 && v[1].at === 0.5, v);
}
/* ---- clips in the hand */
{
  const tl = { video: [{ start: 0, in: 0, out: 2 }], vlayers: [{ clips: [{ start: 5, in: 0, out: 1 }] }, { clips: [] }], audio: [{ clips: [{ start: 3.3, in: 0, out: 1 }] }], images: [{ clips: [{ start: 9, len: 2 }] }], seqMarkers: [{ t: 7 }] };
  check("where clips can meet: every start and end, the ▼ markers", D.points(tl).join() === "0,2,3.3,4.3,5,6,7,9,11", D.points(tl));
  check("the nearest within reach; none out of reach", D.meet([1.95, 4.95], D.points(tl), 0.1).at === 2 && D.meet([1.5], D.points(tl), 0.1) === null);
  const c = tl.vlayers[0].clips[0];
  check("to another layer of its kind; not a video on a sound layer; not what needs a layer of its own on V1", D.place(tl, "vl:0", "a:0", c, 1) !== "" && D.place(tl, "vl:0", "v1", { ...c, m3d: {} }, 1) !== "" && D.place(tl, "vl:0", "vl:1", c, 1.5) === "" && tl.vlayers[1].clips[0] === c && c.start === 1.5 && !tl.vlayers[0].clips.length);
}
/* ---- the grid of V1 (scripts/v1track.py) */
const py = (code) => { const r = spawnSync("python3", ["-c", "import sys, json; sys.path.insert(0, 'scripts'); import v1track as V; from fractions import Fraction as F\n" + code], { cwd: R, encoding: "utf8" }); try { return JSON.parse(r.stdout); } catch { return r.stderr; } };
check("plan: a gap of one frame is one frame, an overlap is cut by the clip before, never shorter than a frame", JSON.stringify(py("p=V.plan([{'start':0,'len':1},{'start':25/24,'len':1},{'start':2,'len':0.001}],F(24)); print(json.dumps([[x['at'],x['n']] for x in p]))")) === "[[0,24],[25,24],[49,1]]", py("p=V.plan([{'start':0,'len':1},{'start':25/24,'len':1},{'start':2,'len':0.001}],F(24)); print(json.dumps([[x['at'],x['n']] for x in p]))"));
check("29.97 fps stays 30000/1001: a clip at 100 s begins at frame 2997", JSON.stringify(py("f=V.fps_of({'r_frame_rate':'30000/1001'}); print(json.dumps([str(f), V.plan([{'start':100,'len':1}],f)[0]['at']]))")) === '["30000/1001",2997]');
check("joints: a transition only where clips touch, at most half of either", JSON.stringify(py("p=V.plan([{'start':0,'len':1},{'start':1,'len':0.25},{'start':2,'len':1}],F(24)); print(json.dumps(V.joints(p,12)))")) === "[3,0,0]");

/* ---- real compiles */
(async () => {
  if (spawnSync("ffmpeg", ["-version"]).status !== 0) { console.log("SKIP: no ffmpeg here - the compiles did not run"); console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); }
  const T = fs.mkdtempSync(path.join(os.tmpdir(), "tla524-")), MED = M.make(path.join(T, "media"));
  spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "color=c=0xc8c828:s=320x180", "-frames:v", "1", path.join(MED, "tla_pic.png")]);
  let n = 0;
  const compile = (tl) => {
    const job = path.join(T, "j" + ++n), out = path.join(T, "o" + n); fs.mkdirSync(job); fs.mkdirSync(out);
    const P = (c) => { const { name, src, ...x } = c; if (x.fx) Object.assign(x, require(path.join(R, "lib/clipFx")).clipKeys(c)); return { ...x, path: path.join(MED, name), out: c.out != null && c.out < c.dur - 0.5 / 24 + 1e-6 ? c.out : c.len != null ? undefined : null }; };
    const body = { video: (tl.video || []).map(P), video_layers: (tl.vlayers || []).map((L) => ({ name: "V", opacity: 1, volume: 1, ...L, clips: L.clips.map(P) })), audio: (tl.audio || []).map((L) => ({ ...L, clips: L.clips.map((c) => ({ volume: 1, ...P(c) })) })), images: (tl.images || []).map((L) => ({ ...L, clips: L.clips.map((c) => ({ opacity: 1, lopacity: 1, ...P(c) })) })),
      keep_original_audio: tl.keep !== false, video_opacity: tl.op == null ? 1 : tl.op, video_volume: 1, video_transition_out: tl.tr, video_transition_in: tl.trIn };
    const jf = path.join(job, "job.json"); fs.writeFileSync(jf, JSON.stringify({ id: "t" + n, params: { mode: "export", project: "mov", timeline: body }, config: { sd_cli: "", models: {}, flags: {}, defaults: {} }, output_dir: out }));
    const r = spawnSync("python3", [path.join(R, "misc", "worker.py"), jf], { cwd: job, encoding: "utf8", maxBuffer: 1 << 28 }), file = path.join(out, "mov.mp4");
    if (!fs.existsSync(file)) return { log: (r.stdout + r.stderr).slice(-900), frames: [], bursts: [] };
    return { ...M.read(file), log: r.stdout };
  };
  const C = M.clip; let r;
  r = compile({ video: Array.from({ length: 12 }, (_, i) => C(i % 2 ? "green" : "red", i * 0.5, f(i), f(i) + 0.5)) });
  check("twelve cuts: every frame in its place (it was two frames late by the end)", r.n === 144 && M.runs(r) === Array.from({ length: 12 }, (_, i) => `${i % 2 ? "green" : "red"} ${i}-${i + 11}`).join(" | "), M.runs(r) + r.log.slice(-300));
  r = compile({ video: Array.from({ length: 12 }, (_, i) => C(i % 2 ? "green" : "red", i * 0.5, 0, 0.5)) });
  check("... and the sound: twelve bursts on their half seconds, to 3 ms (6 ms later at every cut: 78 ms at the end)", r.bursts.length === 12 && r.bursts.every((b, i) => near(b[0], i * 0.5)), r.bursts);
  r = compile({ video: [C("red", 0, 0, 1), C("green", f(25), 0, 1), C("red", f(50), 1, 2)] });
  check("gaps of one frame are in the movie (they were left out, all after them a frame early)", M.runs(r) === "red 0-23 | black x1 | green 0-23 | black x1 | red 24-47", M.runs(r));
  r = compile({ video: [C("red", 0, 0, f(95)), C("green", f(95), 0, 1)] });
  check("a clip one frame shorter than its file is one frame shorter", M.runs(r) === "red 0-94 | green 0-23", M.runs(r));
  r = compile({ video: [C("silent", 0, 0, 1), C("green", 1, 0, 2)] });
  check("a first clip without sound: the others keep theirs (the whole track was silent)", r.bursts.length === 4 && near(r.bursts[0][0], 1), r.bursts);
  r = compile({ video: [C("red", 0, 0, 4), C("green", 4, 0, 4)] });
  check("whole clips end to end: their picture is not encoded again, the sound of the second on its second (it was 32 ms late)", /lossless/.test(r.log) && M.runs(r) === "red 0-95 | green 0-95" && r.frames[0][0] === 0 && near(r.bursts[8][0], 4), [M.runs(r), r.bursts]);
  r = compile({ video: [C("red", 0, 0, 2), C("green", 2, 0, 2), C("red", 4, 2, 4)], tr: { type: "dissolve", dur: 0.5 }, audio: [{ clips: [C("clicks", 0, 0, 6)] }] });
  check("transitions on V1: the movie is as long as the timeline and nothing moved (each one made it half a second shorter)", r.n === 144 && r.frames[60][1] === "green" && r.frames[60][2] === 12 && r.frames[108][2] === 60, [r.n, M.runs(r)]);
  check("... half-way through one: both pictures", Math.abs(r.frames[54][3][0] - 120) < 25 && Math.abs(r.frames[54][3][1] - 105) < 25, r.frames[54]);
  r = compile({ video: [C("red", 0, 0, 3, { kf: [{ at: 0, op: 0, vol: 0 }, { at: 2, op: 1, vol: 1 }] })] });
  check("V1's ◆ opacity and volume are in the movie (they never were)", r.frames[0][3][0] < 8 && Math.abs(r.frames[24][3][0] - 99) < 12 && r.frames[60][3][0] > 180 && r.bursts[1] && r.bursts[1][1] < 0.45 && r.bursts[r.bursts.length - 2][1] > 0.7, [r.frames[0], r.frames[24], r.bursts]);
  r = compile({ video: [C("red", 0, 0, 1)], op: 0.5 });
  { const r2 = compile({ video: [C("red", 0, 0, 2)], audio: [{ clips: [C("clicks", 0.25, 0, 1)] }], vlayers: [{ clips: [C("green", 3, 0, 1)] }] }), at = (t) => (r2.bursts.find((b) => near(b[0], t, 0.01)) || [])[1];
    check("one-channel sounds are as loud in the movie as in the preview, on V1, a layer and a sound layer (3 dB quieter)", [0, 0.25, 3].every((t) => near(at(t), 0.78, 0.04)), r2.bursts); }
  check("V1's own opacity too", Math.abs(r.frames[5][3][0] - 99) < 12, r.frames[5]);
  r = compile({ video: [C("red", 0, 0, 1)], keep: false });
  check("\"keep clips' own audio\" off, V1 alone: no sound", r.n === 24 && r.bursts.length === 0, r.bursts);
  r = compile({ video: [C("red", 0, 0, 4)], vlayers: [{ clips: [C("green", f(10), 0, f(20)), C("silent", f(30), f(13), f(33))] }] });
  check("layer clips that touch: each exactly its frames (one late at the start, one of the other at the end)", M.runs(r) === "red 0-9 | green 0-19 | yellow 13-32 | red 50-95", M.runs(r));
  r = compile({ video: [C("red", 0, 0, 4)], vlayers: [{ clips: [C("green", f(25), f(13), f(37), { kf: [{ at: 0, op: 1, x: 0, y: 0, scale: 1, rot: 0 }, { at: 1, op: 1, x: 1, y: 0, scale: 1, rot: 0 }] })] }] });
  check("... with keyframes the same", M.runs(r) === "red 0-24 | green 13-36 | red 49-95", M.runs(r));
  r = compile({ video: [C("red", 0, 0, 4)], images: [{ clips: [{ name: "tla_pic.png", start: f(25), len: 1 }] }] });
  check("a picture layer the same", r.frames.filter((x) => x[1] === "yellow").length === 24 && r.frames[25][1] === "yellow" && r.frames[49][1] === "red", M.runs(r));
  r = compile({ video: [C("red", 0, 0, 1)], vlayers: [{ clips: [C("green", 1, 0, 4)] }] });
  check("a layer past V1's end plays to its last frame", M.runs(r) === "red 0-23 | green 0-95", M.runs(r));
  r = compile({ video: [C("red", 0, f(13), f(37), { fx: { speed: 2 }, tl_len: 0.5 }), C("green", 0.5, f(7), f(19), { fx: { grade: { exposure: 0.01 } } })] });
  check("a 🎬 / 🎨 clip begins on its own frame (13 of 24 was read as 14)", r.frames[0] && r.frames[0][2] === 13 && r.frames[1][2] === 15 && r.frames[12][2] === 7 && r.n === 24, r.frames.length ? [r.n, M.runs(r)] : r.log);
  r = compile({ video: [C("blue30", 0, 0, 1), C("red", 1, 0, 1)] });
  check("a 30 fps clip first: a 30 fps movie, the 24 fps one in time in it", r.fps === 30 && r.n === 60 && r.frames[30][1] === "red" && r.frames[59][2] === 23, [r.fps, r.n]);
  fs.rmSync(T, { recursive: true, force: true });
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
