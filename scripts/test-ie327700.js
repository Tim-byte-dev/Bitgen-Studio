#!/usr/bin/env node
/* bitGen Studio 3.277.0 - 🛋 S3 of claude/PROPOSAL-LIGHT-SURFACES.md (ext/imageeditdock/pclightcam.js): furniture BLOCKS the light. A
 * room with a box (a sofa: 1 m wide, 0.8 m high, 0.8 m deep, 4 m away) seen by a known camera; its mask -> blockers (standing where it
 * meets the floor, its height from the top of its outline), seen (how much of a light gets past it), floorShade (the floor behind it
 * from a light is darkened, with its outline, not beside it or in front), the wall wash shaded by a box against the wall; the rug is
 * its own surface kind (flat - never a blocker). */
"use strict";
const fs = require("fs"), path = require("path");
const C = require("../ext/imageeditdock/pclightcam.js"), PL = require("../ext/imageeditdock/pclights.js");
const read = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const near = (a, b, t) => Math.abs(a - b) <= t;
const W = 320, H = 240, gw = 320, gh = 240, cf = { fov: 60, tilt: -4, hc: 1.5, hceil: 2.7 }, K = C.camOf(cf, W, H);
/** what each cell sees: 1 floor, 3 wall (z = zb), 4 a box [x0, x1] x [0, bh] x [z0, z1] */
function scene(box, zb) {
  const kind = new Uint8Array(gw * gh);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const R = C.ray(K, (i + 0.5) / gw, (j + 0.5) / gh), D = [R[0], R[1] * K.up[1] + R[2] * K.up[2], R[1] * K.fw[1] + R[2] * K.fw[2]];
    let best = Infinity, k = 0; const hit = (t, kk) => { if (t > 1e-6 && t < best) { best = t; k = kk; } };
    if (D[1] < 0) hit(-cf.hc / D[1], 1);
    if (D[2] > 0) hit(zb / D[2], 3);
    // the box (slab test, world: x, h, z; the camera at (0, hc, 0))
    let t0 = -Infinity, t1 = Infinity; const o = [0, cf.hc, 0], lo = [box[0], 0, box[2]], hi = [box[1], box[4], box[3]];
    for (let a = 0; a < 3; a++) { if (Math.abs(D[a]) < 1e-12) { if (o[a] < lo[a] || o[a] > hi[a]) { t0 = Infinity; break; } continue; } let ta = (lo[a] - o[a]) / D[a], tb = (hi[a] - o[a]) / D[a]; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); }
    if (t0 <= t1 && t0 > 0) hit(t0, 4);
    kind[j * gw + i] = k;
  }
  const mk = (k) => { const m = new Uint8Array(gw * gh); for (let j = 0; j < m.length; j++) m[j] = kind[j] === k ? 255 : 0; return m; };
  return { floor: mk(1), wall: mk(3), furn: mk(4) };
}
const sofa = [-0.5, 0.5, 4, 4.8, 0.8], S1 = scene(sofa, 7);
const B = C.blockers(cf, W, H, S1.furn, gw, gh, { thick: 0.8 });
const front = B && B.slabs.filter((q) => Math.abs(q.x) < 0.4);
check("blockers: the box's columns stand on the floor at its front (z 4), as tall as its outline says (0.8 - 1 m: the top seen from above reads a little high)", !!B && front.length > 10 && front.every((q) => near(q.z, 4, 0.08) && q.h > 0.75 && q.h < 1.05), B && front.slice(0, 3));
check("…a top-down height map over it (0 beside it)", B.grid[Math.floor((4.4 - B.z0) / B.cell) * B.nx + Math.floor((0 - B.x0) / B.cell)] > 0.75 && B.grid[Math.floor((4.4 - B.z0) / B.cell) * B.nx + Math.floor((-0.9 - B.x0) / B.cell)] === 0);
const L0 = [0, 2.7, 5.5];
check("seen: a floor spot behind the box from the light (0, 0, 3.5) - blocked; in front (0, 0, 2) and beside (1.5, 0, 3.5) - lit", C.seen(B, L0, [0, 0, 3.5], 0) === 0 && C.seen(B, L0, [0, 0, 2], 0) === 1 && C.seen(B, L0, [1.5, 0, 3.5], 0) === 1, [C.seen(B, L0, [0, 0, 3.5], 0), C.seen(B, L0, [0, 0, 2], 0), C.seen(B, L0, [1.5, 0, 3.5], 0)]);
check("…a soft edge: near the shadow's side some of the light's points get past", (() => { const v = C.seen(B, L0, [0.78, 0, 3.6], 0.15); return v > 0 && v < 1; })(), C.seen(B, L0, [0.78, 0, 3.6], 0.15));
// floorShade: a wide downlight at (0, 2.7, 5.5) - its light taken off the floor behind the box (toward the camera), nowhere else
const light = C.coneLight(L0, [0, -1, 0], 80 * Math.PI / 180, 1.2, 4, [1, 0.9, 0.8]);
const F = new Float32Array(gw * gh * 3).fill(1), cellOf = (Wp) => { const p = C.project(K, C.toCam(K, Wp, cf.hc)); return Math.floor(p[1] * gh) * gw + Math.floor(p[0] * gw); };
const n = C.floorShade(F, gw, gh, cf, W, H, [light], B, 0.4, S1.floor, 0);
const g = (Wp) => F[cellOf(Wp) * 3 + 1];
check("floorShade: the floor in the box's shadow (0, 0, 3.5) darker; in front (0, 0, 3.0) and beside (1.6, 0, 3.5) as it was", n > 0 && g([0, 0, 3.5]) < 0.85 && g([0, 0, 3.0]) === 1 && g([1.6, 0, 3.5]) === 1, { n, sh: g([0, 0, 3.5]), front: g([0, 0, 3.0]), side: g([1.6, 0, 3.5]) });
check("…the shadow has the box's width (lit 0.9 m to the side at 3.6 m, dark at 0.3 m)", g([0.3, 0, 3.6]) < 0.9 && g([0.95, 0, 3.6]) === 1, [g([0.3, 0, 3.6]), g([0.95, 0, 3.6])]);
const cc = cellOf([0, 0, 3.5]) * 3; check("…in the light's colour (more red taken than blue), never below 0.03", F[cellOf([0, 0, 3.5]) * 3] < F[cellOf([0, 0, 3.5]) * 3 + 2] && F.every((v) => v >= 0.03), [F[cc], F[cc + 1], F[cc + 2], F.reduce((a, b) => Math.min(a, b), 9)]);
check("no blockers / no lights / k 0 = nothing changed", C.floorShade(new Float32Array(9), 1, 1, cf, W, H, [light], null, 1) === 0 && C.floorShade(F, gw, gh, cf, W, H, [], B, 1) === 0 && C.floorShade(F, gw, gh, cf, W, H, [light], B, 0) === 0);
// the wall wash shaded by a box against the far wall: a downlight in front of the wall at 0.5 m, a cabinet (0.9 m high) right below it
const cab = [-0.6, 0.6, 5.7, 6, 0.9], S2 = scene(cab, 6), B2 = C.blockers(cf, W, H, S2.furn, gw, gh, { thick: 0.3 }), wall = { n: [0, 1], d: 6, s: [-3, 3] };
const dl = C.coneLight([0, 2.68, 5.5], [0, -1, 0], 40 * Math.PI / 180, 1, 3, [1, 1, 1]);
const Fa = new Float32Array(gw * gh * 3), Fb = new Float32Array(gw * gh * 3); C.wallWash(Fa, gw, gh, cf, W, H, [wall], [dl], 1, null); C.wallWash(Fb, gw, gh, cf, W, H, [wall], [dl], 1, null, B2);
const wc = (Wp) => cellOf(Wp) * 3 + 1;
check("the wall wash with the blockers: the wall just above the cabinet (1.2 m) lit as before, the part a light ray must cross the cabinet to reach (0.95 m, behind its top) darker", near(Fb[wc([0.3, 1.2, 6])], Fa[wc([0.3, 1.2, 6])], 1e-6) && Fa[wc([0.3, 1.2, 6])] > 0, [Fa[wc([0.3, 1.2, 6])], Fb[wc([0.3, 1.2, 6])]]);
// the rug: its own surface kind, never a blocker
const K2 = PL.SURF_KINDS;
check("the rug is its own surface kind (right after the floor, gloss 0); furniture's words no longer say rug", K2.rug && K2.rug.gloss === 0 && /rug/.test(K2.rug.words) && !/rug/.test(K2.furniture.words) && Object.keys(K2).indexOf("rug") === Object.keys(K2).indexOf("floor") + 1);
const Lt = read("ext", "imageeditdock", "pclights.js");
check("pclights: the blockers from the furniture surfaces (not the rug) + the camera, the floor's light blocked (🛋 Shadow on the top bar), the wall wash shaded by them", /CAM\(\)\.blockers\(/.test(Lt) && /CAM\(\)\.floorShade\(/.test(Lt) && /opts\.fshadow/.test(Lt) && /n\("fshadow"/.test(Lt) && /washMask\(P, gw, gh\), blk/.test(Lt));
check("…the rug counts as floor for the floor grid (it lies on it)", /mk\(\["floor", "rug"\]\)/.test(Lt));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
