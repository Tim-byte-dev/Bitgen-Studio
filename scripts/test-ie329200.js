#!/usr/bin/env node
/* bitGen Studio 3.292.0: 💡 L7 rest of claude/PROPOSAL-LIGHTS-TOOL.md - the sun's BEAM through a 🪟 window of the 📦 room box (a haze
 * + dust specks between the glass and its patch) and the patch BOUNCED back into the room (pcopenings beams / beamPt / slices / dust /
 * patchBounce; pclights beamIn + the bar's ✨ Beam / Particles / Feather / ↺ Patch).
 * Tim: "add radiosity under lights, let user create a perspective rectangle, for targeted radiosity like light coming into a room ...
 * allow the user to adjust the light strength and number of particles and feather". */
"use strict";
const path = require("path"), fs = require("fs");
const ROOT = path.join(__dirname, "..");
const O = require(path.join(ROOT, "ext", "imageeditdock", "pcopenings.js"));
const B = require(path.join(ROOT, "ext", "imageeditdock", "pcroombox.js"));
const C = require(path.join(ROOT, "ext", "imageeditdock", "pclightcam.js"));
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

const W = 800, H = 600, b0 = { turn: 0, x0: -2, z0: -1, L: 4, W: 6, H: 2.7 }, cam0 = { fov: 70, tilt: -10, hc: 1.5 }, Gw = 160, Gh = 120;
const win = O.tidy(b0, { id: "w1", face: "back", kind: "window", u0: 0.35, u1: 0.65, v0: 0.33, v1: 0.78 });
const S = C.sunDir(40, 180);   // the sun behind the back wall, 40° up: in through the window toward the camera
// ---- the beam's geometry
const BM = O.beams(b0, [win], S);
check("beams: one for the sunlit glass window; none with the sun in front (it lights the wall's outside), below the horizon, or a door",
  BM.length === 1 && O.beams(b0, [win], C.sunDir(40, 0)).length === 0 && O.beams(b0, [win], [0, -0.5, 0.8]).length === 0 && O.beams(b0, [Object.assign({}, win, { glass: false })], S).length === 0, BM.length);
const bm = BM[0], ends = [0, 1, 2, 3].map((c) => [0, 1, 2].map((k) => bm.P[c][k] + bm.D[k] * bm.T[c]));
check("… its corners sit on the back wall (z = 5) and each runs along the sun's light (-S) down to the FLOOR (y = 0)", bm.P.every((p) => Math.abs(p[2] - 5) < 1e-9) && ends.every((e) => Math.abs(e[1]) < 1e-6) && Math.abs(bm.D[1] + S[1]) < 1e-12, ends);
const mid = O.beamPt(bm, 0.5, 0.5, 1), foot = [0 - S[0] * 1.5 / S[1], 0, 5 - S[2] * 1.5 / S[1]];
check("beamPt(½, ½, 1) = where the window's middle line meets the floor (the patch's middle, as daylight puts it)", Math.hypot(mid[0] - foot[0], mid[1] - foot[1], mid[2] - foot[2]) < 0.02, { mid, foot });
const sun2 = C.sunDir(12, 150), lowB = O.beams(b0, [win], sun2)[0];
check("a low sun from the side: the beam runs longer and lands on a side wall or the floor - never past the box (≤ 8 m)", lowB && lowB.T.every((t) => t > 0.5 && t <= 8), lowB && lowB.T);
const SL = O.slices(cam0, W, H, bm, 28);
check("slices: 28 outlines along the beam, each 4 corners in the picture (0..1), moving from the window down toward the floor (lower in the picture, nearer the camera)",
  SL.length === 28 && SL.every((q) => q.pts.every((p) => p[0] > -0.2 && p[0] < 1.2 && p[1] > -0.2 && p[1] < 1.2)) && (() => { const my = (q) => q.pts.reduce((a, p) => a + p[1], 0) / 4, mz = (q) => q.pts.reduce((a, p) => a + p[2], 0) / 4; return my(SL[27]) > my(SL[0]) + 0.2 && mz(SL[27]) < mz(SL[0]); })(), SL.map((q) => q.pts.map((p) => p.map((v) => +v.toFixed(2)))).filter((_, i) => i === 0 || i === 27));
const D1 = O.dust(cam0, W, H, bm, 400, "w1"), D2 = O.dust(cam0, W, H, bm, 400, "w1"), D3 = O.dust(cam0, W, H, bm, 400, "w2");
check("dust: the asked number of specks, each [x, y, depth, brightness 0.35..1]; the SAME specks each time (seeded by the opening), others for another",
  D1.length === 400 && D1.every((d) => d[2] > 0 && d[3] >= 0.35 && d[3] <= 1) && JSON.stringify(D1) === JSON.stringify(D2) && JSON.stringify(D1) !== JSON.stringify(D3), D1.slice(0, 2));
const bb = (L) => [Math.min(...L.map((d) => d[0])), Math.max(...L.map((d) => d[0])), Math.min(...L.map((d) => d[1])), Math.max(...L.map((d) => d[1]))], dbx = bb(D1);
const allP = SL.flatMap((q) => q.pts), sbx = bb(allP);
check("… the specks lie inside the beam's outline in the picture", dbx[0] >= sbx[0] - 0.01 && dbx[1] <= sbx[1] + 0.01 && dbx[2] >= sbx[2] - 0.05 && dbx[3] <= sbx[3] + 0.05, { dbx, sbx });
// ---- the patch's bounce
const cellAt = (Pw) => { const K = C.camera({ fov: cam0.fov, tilt: cam0.tilt, W, H }), p = C.project(K, C.toCam(K, Pw, cam0.hc)); return Math.floor(p[1] * Gh) * Gw + Math.floor(p[0] * Gw); };
const run = (o) => { const F = new Float32Array(Gw * Gh * 3); const r = O.daylight(F, Gw, Gh, cam0, W, H, b0, [win], o); return { F, r }; };
const sun = { S, I: 1.5, rgb: [1, 0.9, 0.8] }, A0 = run({ sun, k: 1 }), A1 = run({ sun, k: 1, bounce: 1 });
const ceil = cellAt([0, 2.4, 5]), wallL = cellAt([-2, 0.8, 3.5]), patch = cellAt(foot);   // the back wall above the window (in sight; the ceiling is out of the picture), the left wall beside the patch
check("bounce: off (0) = as 3.284; on = the back wall above the window and the side wall beside the patch get light (the sun does not reach them), the patch itself no more",
  A0.F[ceil * 3] === 0 && A1.F[ceil * 3] > 0.005 && A1.F[wallL * 3] > A0.F[wallL * 3] && A1.r.bounce > 0 && Math.abs(A1.F[patch * 3] - A0.F[patch * 3]) < 1e-9, { c0: A0.F[ceil * 3], c1: A1.F[ceil * 3], w0: A0.F[wallL * 3], w1: A1.F[wallL * 3], tiles: A1.r.bounce });
const near = cellAt([-2, 0.8, 3.5]), far = cellAt([1.8, 2.4, 5]);
check("… stronger near the patch than far from it", A1.F[near * 3] - A0.F[near * 3] > (A1.F[far * 3] - A0.F[far * 3]) * 1.5, { near: A1.F[near * 3] - A0.F[near * 3], far: A1.F[far * 3] - A0.F[far * 3] });
const alb = new Uint8Array(Gw * Gh * 4); for (let i = 0; i < Gw * Gh; i++) { alb[i * 4] = 200; alb[i * 4 + 1] = 130; alb[i * 4 + 2] = 60; alb[i * 4 + 3] = 255; }   // a warm wooden floor
const A2 = run({ sun: { S, I: 1.5, rgb: [1, 1, 1] }, k: 1, bounce: 1, alb }), A3 = run({ sun: { S, I: 1.5, rgb: [1, 1, 1] }, k: 1 });
const dR = A2.F[ceil * 3] - A3.F[ceil * 3], dB = A2.F[ceil * 3 + 2] - A3.F[ceil * 3 + 2];
check("… in the colour of what it lands on: a warm (wooden) floor bounces warm onto the wall (red over blue)", dR > dB * 1.8, { dR, dB });
check("… twice the Bounce = twice the fill", Math.abs((run({ sun, k: 1, bounce: 2 }).F[ceil * 3]) - 2 * A1.F[ceil * 3]) < 1e-6);
// ---- the wiring
const LS = read("ext/imageeditdock/pclights.js");
check("pclights: beamIn draws each beam's haze (28 slices, Feather = a blur) + its dust, screen-blended; called after relightPixels", /function beamIn\(px, P, opts, W, H(, hide)?\)/.test(LS) && /OP\(\)\.slices\(room\.cam, W, H, bm, NS\)/.test(LS) && /OP\(\)\.dust\(room\.cam, W, H, bm, n, bm\.op\.id\)/.test(LS) && /g\.filter = "blur\("/.test(LS) && /C\.beams = beamIn\(px, P, opts, W, H(, HID)?\);/.test(LS));
check("… daylightIn passes the bounce (↺ Patch, 60 %) and the picture's colours (the albedo)", /daylightIn\(C\.map\.f, P, opts, W, H, gw, gh, blk, sSrc\)/.test(LS) && /bounce: clamp\(opts\.dayBounce == null \? 60 : \+opts\.dayBounce, 0, 200\) \/ 100, alb: alb \|\| null/.test(LS));
check("the bar (a room box with the sun on): ✨ Beam, Particles, Feather, ↺ Patch - each a live field, one undo step on change", /n\("beam", "✨ Beam"/.test(LS) && /n\("dust", "Particles"/.test(LS) && /n\("beamSoft", "Feather"/.test(LS) && /n\("dayBounce", "↺ Patch"/.test(LS) && /if \(k === "beam" \|\| k === "dust" \|\| k === "beamSoft" \|\| k === "dayBounce"\)/.test(LS));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
