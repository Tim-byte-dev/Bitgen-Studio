#!/usr/bin/env node
/* bitGen Studio 3.351.0: the 🌐 360 panorama's ↔ seam fix keeps only the strip over the join, 📷 photos stitched into a real scene, and 🥽 VR /
 * 360 for videos in the preview dialog (ext/imageeditdock/pcpano.js, static/lbpano.js). Tim: "flux klein 4b works for panorama, fix seam
 * work, can we add more pictures to panorama to stitch together a real scene, add a vr mode in video preview dialog (i can't test if
 * ltx2.3 3d from text works)". The real run: scripts/test-pano351-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const PP = require(path.join(ROOT, "ext", "imageeditdock", "pcpano.js")), LB = require(path.join(ROOT, "static", "lbpano.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const SRC = fs.readFileSync(path.join(ROOT, "ext", "imageeditdock", "pcpano.js"), "utf8"), LBS = fs.readFileSync(path.join(ROOT, "static", "lbpano.js"), "utf8");
const solid = (w, h, c) => { const o = PP.img(w, h); for (let i = 0; i < w * h; i++) o.data.set(c, i * 4); return o; };
const at = (p, x, y) => Array.from(p.data.subarray((y * p.w + x) * 4, (y * p.w + x) * 4 + 3));
// ↔ the seam: only the strip
const W = 240, H = 120, rolled = solid(W, H, [100, 120, 140, 255]), back = solid(W, H, [130, 150, 170, 255]);   // the model's answer re-imagined everything a little lighter
for (let y = 0; y < H; y++) for (let x = 110; x < 130; x++) back.data.set([10, 200, 10, 255], (y * W + x) * 4);     // and something else in the strip
const m = PP.seamMerge(rolled, back, 110, 20, 12);
check("↔ seamMerge: every pixel away from the join is the panorama's own (the model's re-imagined rest thrown away)", at(m, 5, 60).join() === "100,120,140" && at(m, 200, 30).join() === "100,120,140" && at(m, 97, 60).join() === "100,120,140");
check("…the strip is the model's fill, its colour matched to the panorama's (the answer came back 30 lighter: taken off)", at(m, 120, 60).join() === "0,170,0", at(m, 120, 60));
const back2 = PP.img(W, H, new Uint8ClampedArray(back.data)); for (let y = 0; y < H; y++) for (let x = 100; x < 140; x++) back2.data.set([10, 200, 10, 255], (y * W + x) * 4);   // the fill runs past the strip
const m2 = PP.seamMerge(rolled, back2, 110, 20, 12), f1 = at(m2, 104, 60), f2 = at(m2, 134, 60);
check("…a cross-fade on each side of it (between the panorama and the fill, not a hard edge)", f1[1] > 120 && f1[1] < 170 && f2[1] > 120 && f2[1] < 170 && at(m2, 97, 60)[1] < f1[1], [f1, f2]);
const jumpy = solid(W, H, [0, 0, 0, 255]); for (let y = 0; y < H; y++) jumpy.data.set([90, 90, 90, 255], (y * W + W - 1) * 4);
check("seamJump: how far the left and right edges differ (0 = a clean join)", PP.seamJump(solid(W, H, [9, 9, 9, 255])) === 0 && PP.seamJump(jumpy) === 90);
check("the dialog: ↔ Fix the seam keeps only the strip (seamMerge), says the jump before / after, and works on any 2:1 picture open in the editor",
  /const out = unroll\(seamMerge\(roll\(base, base\.w \/ 2\), back, prep\.x0, prep\.width\)\)/.test(SRC) && /const base = st\.result \|\| \(docPano\(\) \? grab\(E\.flatten\(\), 8192\)\.src : null\);/.test(SRC) && /the jump across the join/.test(SRC) && /id === "pnSeam" && !st\.result && !docPano\(\)/.test(SRC));
// 📷 stitching: views of a known scene
const EW = 1024, EH = 512, eq = PP.img(EW, EH); let sd = 7; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
for (let y = 0; y < EH; y++) for (let x = 0; x < EW; x++) { const v = 90 + 60 * Math.sin(x / 23) * Math.cos(y / 17); eq.data.set([v, v * 0.8, 255 - v, 255], (y * EW + x) * 4); }
for (let k = 0; k < 260; k++) { const cx = Math.floor(rnd() * EW), cy = 60 + Math.floor(rnd() * (EH - 120)), r = 4 + Math.floor(rnd() * 14), c = [rnd() * 255, rnd() * 255, rnd() * 255, 255]; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r) eq.data.set(c, (((cy + y + EH) % EH) * EW + ((cx + x + EW) % EW)) * 4); }
const truth = [-150, -100, -55, -10, 35, 80, 125, 170], fov = 70;
const shots = truth.map((y) => PP.view({ w: 360, h: 270, data: new Uint8ClampedArray(360 * 270 * 4) }, eq, y, 0, fov)), E2 = shots.map((s) => PP.edgesOf(s, 96, fov));
const pairs = []; for (let i = 0; i + 1 < E2.length; i++) pairs.push(PP.matchPair(E2[i], E2[i + 1]));
const wrap = PP.matchPair(E2[E2.length - 1], E2[0]), plan = PP.stitchPlan(E2, pairs, wrap, fov);
const steps = plan.yaws.slice(1).map((y, i) => ((y - plan.yaws[i] + 540) % 360) - 180), want = truth.slice(1).map((y, i) => y - truth[i]);
check("📷 matchPair on the photos' edges (on a cylinder): every next photo found to the right of the last one, well matched", pairs.every((p) => p.score > 0.4 && p.dx > 0) && E2[0].fov === 70, pairs.map((p) => [p.dx, p.score.toFixed(2)]));
check("…stitchPlan: the turns between the photos within 4° of the truth (45 - 50° each), the full circle closed (last -> first)", plan.closed && steps.every((s, i) => Math.abs(s - want[i]) < 4), { steps: steps.map((v) => v.toFixed(1)), want });
const part = PP.stitchPlan(E2.slice(0, 3), pairs.slice(0, 2), null, fov);
check("…three photos of a half turn: not closed, centred ahead, covering about 165°", !part.closed && Math.abs(part.yaws[1]) < 3 && Math.abs(part.total - 165) < 12 && part.fov === 70, part);
const left = PP.stitchPlan(E2.slice(0, 3), [{ dx: -50, dy: 0, score: 0.9 }, { dx: -50, dy: 0, score: 0.9 }], null, fov);
check("…turned LEFT (negative shifts): the photos go the other way round", left.yaws[0] > left.yaws[1] && left.yaws[1] > left.yaws[2], left.yaws);
const red = solid(40, 30, [255, 0, 0, 255]), blue = solid(40, 30, [0, 0, 255, 255]);
const hard = PP.build(360, 180, [{ src: red, yaw: -20, pitch: 0, fov: 80 }, { src: blue, yaw: 20, pitch: 0, fov: 80 }]), soft = PP.build(360, 180, [{ src: red, yaw: -20, pitch: 0, fov: 80, blend: true }, { src: blue, yaw: 20, pitch: 0, fov: 80, blend: true }]);
const hm = at(hard, 180, 90), sm = at(soft, 180, 90), sl = at(soft, 158, 90);
check("build: stitched photos (blend) are cross-faded where they overlap - half and half in the middle, more of the nearer photo off it; placed pictures stay on top as before",
  hm.join() === "0,0,255" && Math.abs(sm[0] - sm[2]) < 30 && sm[0] > 90 && sl[0] > sl[2] && at(soft, 2, 90).join() === "0,255,0", { hm, sm, sl });
check("the dialog: 📷 Stitch photos… (file-name order, the photo width remembered, turned left found, a photo that does not match placed beside the last and said), pictures marked blend",
  /id="pnStitch"/.test(SRC) && /id="pnLens"/.test(SRC) && /localeCompare\(b\.name, undefined, \{ numeric: true \}\)/.test(SRC) && /h3\.pano360\.lens/.test(SRC) && /l\.score > r\.score \+ 0\.05/.test(SRC) && /did not match the one before it/.test(SRC) && /fov: plan\.fov, blend: true/.test(SRC) && /H3Busy\.task\("📷 Lining up "/.test(SRC));
// 🥽 VR for videos
check("🥽 the preview's 🌐 button is for pictures AND videos (🥽 VR / 360 on a video); times shown m:ss", LB.kindOk("image") && LB.kindOk("video") && !LB.kindOk("audio") && LB.fmtT(75.4) === "1:15" && LB.fmtT(0) === "0:00");
check("…a video: its own <video> as a three.js VideoTexture (both eyes), drawn every frame while shown, ⏯ + a time bar, a click / Space plays, ⛰ Depth hidden",
  /new T\.VideoTexture\(vd\)/.test(LBS) && /function vloop\(\)/.test(LBS) && /id="lb_panoplay"/.test(LBS) && /id="lb_panotime"/.test(LBS) && /if \(S\.video\) playPause\(\); else spin\(!S\.spin\)/.test(LBS) && /d\.style\.display = S\.video \? "none" : ""/.test(LBS) && /"🥽 VR \/ 360"/.test(LBS));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
