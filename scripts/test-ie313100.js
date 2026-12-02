#!/usr/bin/env node
/* bitGen Studio 3.131.0: Tim - "fix this, turn a single body inside a 3D layer (only the whole layer's view turns), and Join only
 * works within one body, not across bodies in the layer ... remove the solidcraft docker for now".
 * Pure: a body's own turn (itemXf / body3d xfOf agree; picking, the box, exports follow it), eulerOf, turning on the screen,
 * Combine's steps (a tool body moved into the target's space), the combine feature + plan; the SolidCraft docker gone. */
"use strict";
const fs = require("fs"), path = require("path");
const PB = require("../ext/imageeditdock/pcbody.js"), B3 = require("../static/body3d.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const near = (a, b, e) => Math.abs(a - b) <= (e == null ? 1e-6 : e);
const nearV = (a, b, e) => a.every((v, i) => near(v, b[i], e));
function boxMesh(w, h, d) {
  const V = [], T = [];
  for (const z of [0, d]) for (const y of [0, h]) for (const x of [0, w]) V.push(x, y, z);
  const f = (a, b, c, e) => T.push(a, b, c, a, c, e);
  f(0, 1, 3, 2); f(4, 6, 7, 5); f(0, 4, 5, 1); f(2, 3, 7, 6); f(0, 2, 6, 4); f(1, 5, 7, 3);
  return { vertices: Float32Array.from(V), triangles: Uint32Array.from(T) };
}
const bar = { pos: [40, -30, -20], rot: [0, 0, 90], piv: [10, 60, 40] };
const w = PB.itemXf(bar)(0, 0, 0), w2 = PB.itemXf(bar)(20, 120, 80);
check("itemXf: a body turned 90° round Z about its middle, then moved (the bar's corners land where the turn puts them)", nearV(w, [110, 20, -20], 1e-9) && nearV(w2, [-10, 40, 60], 1e-9), { w, w2 });
const r3 = { pos: [3, -4, 5], rot: [17, -42, 73], piv: [1, 2, 3] }, u = [5, -6, 7];
check("body3d.xfOf (render / exports) = pcbody.itemXf (picking / the box / the outline)", nearV(B3.xfOf(r3)(...u), PB.itemXf(r3)(...u), 1e-9));
check("not turned = just moved (no pivot used)", nearV(PB.itemXf({ pos: [1, 2, 3], piv: [50, 50, 50] })(1, 1, 1), [2, 3, 4]));
check("eulerOf(rotM(r)) = r (incl. a big tilt) and the gimbal case keeps the matrix",
  [[20, -35, 50], [-80, 60, 170], [0, 0, 0], [33, 89, -12]].every((r) => nearV(PB.eulerOf(PB.rotM({ pitch: r[0], yaw: r[1], roll: r[2] })), r, 1e-3))
  && (() => { const e = PB.eulerOf(PB.rotM({ pitch: 30, yaw: 90, roll: 20 })), A = PB.rotM({ pitch: 30, yaw: 90, roll: 20 }), B = PB.rotM({ pitch: e[0], yaw: e[1], roll: e[2] }); return A.every((row, i) => nearV(row, B[i], 1e-6)); })());
const F = PB.VIEWS.front, t1 = PB.turnOnScreen(F, [0, 0, 0], 0, 90), t2 = PB.turnOnScreen(F, [0, 0, 0], 90, 0);
check("turnOnScreen (front view): a drag right turns round the screen's up axis (Y 90), a drag down round its side axis (X 90)", nearV(t1, [0, 90, 0], 1e-6) && nearV(t2, [90, 0, 0], 1e-6), { t1, t2 });
const H = PB.VIEWS.home, t3 = PB.turnOnScreen(H, [10, 20, 30], 0, 40), M3 = PB.rotM({ pitch: t3[0], yaw: t3[1], roll: t3[2] }), V = PB.rotM(H);
// in screen space, the body's turn changed only round the screen's up axis: V M3 = Ry(40) V M0
const Ry = [[Math.cos(0.698131700797732), 0, Math.sin(0.698131700797732)], [0, 1, 0], [-Math.sin(0.698131700797732), 0, Math.cos(0.698131700797732)]];
const mm = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
const L1 = mm(V, M3), R1 = mm(Ry, mm(V, PB.rotM({ pitch: 10, yaw: 20, roll: 30 })));
check("turnOnScreen (the home view, already turned): the turn is round the SCREEN's up axis, whatever the view (to 0.001°)", L1.every((row, i) => nearV(row, R1[i], 1e-4)));
// Combine's steps
const Tb = { pos: [10, 0, 5], rot: [20, -35, 50], piv: [3, 4, 5] }, Sb = { pos: [-7, 2, 1], rot: [-15, 60, 10], piv: [1, 1, 1] }, st = PB.combineSteps(Tb, Sb);
const ok = [[2, 7, -3], [0, 0, 0], [100, -50, 20]].every((p) => nearV(PB.itemXf(Tb)(...PB.applySteps(st, p)), PB.itemXf(Sb)(...p), 1e-9));
check("combineSteps: a tool body's point, moved into the target's own space, sits exactly where the tool was (both turned and moved)", ok, st);
check("...two plain bodies: one move only", JSON.stringify(PB.combineSteps({ pos: [0, 0, 0] }, { pos: [40, -30, -20] })) === '[["t",[40,-30,-20]]]');
// the feature + plan
const tool = B3.newBody({ name: "Bar" }); tool.features.push(B3.normFeature({ type: "extrude", sketch: "s9", dist: "80" }));
const tgt = B3.newBody(); tgt.features.push(B3.normFeature({ type: "extrude", sketch: "s1", dist: "40" }), B3.normFeature({ type: "combine", mode: "cut", tool: Object.assign({ snap: { s9: { shapeProfiles: [{ outer: [{ t: "L", a: [0, 0], b: [20, 0] }, { t: "L", a: [20, 0], b: [20, 120] }, { t: "L", a: [20, 120], b: [0, 120] }, { t: "L", a: [0, 120], b: [0, 0] }], holes: [] }] } } }, tool), steps: st }));
const sk = (id) => (id === "s1" ? { shapeProfiles: [{ outer: [{ t: "L", a: [0, 0], b: [100, 0] }, { t: "L", a: [100, 0], b: [100, 60] }, { t: "L", a: [100, 60], b: [0, 60] }, { t: "L", a: [0, 60], b: [0, 0] }], holes: [] }] } : null);
const pl = B3.plan(tgt, sk, null), cop = pl.job.ops[1];
check("plan: a ⊕ combine feature = an op with the tool's OWN job (its sketch from the copy kept with it) + the steps",
  pl.errors.length === 0 && cop && cop.op === "combine" && cop.mode === "cut" && cop.job.ops[0].op === "extrude" && cop.job.ops[0].dist === 80 && cop.steps === st, pl.errors);
const bad = B3.newBody(); bad.features.push(B3.normFeature({ type: "extrude", sketch: "s1", dist: "40" }), B3.normFeature({ type: "combine", tool: { params: [], features: [] } }));
check("...a tool with nothing to build = an error on that feature (the rest still builds)", B3.plan(bad, sk, null).errors.length === 1 && B3.plan(bad, sk, null).job.ops.length === 1);
check("normFeature: combine's mode only join / cut / intersect (join by default)", B3.normFeature({ type: "combine", mode: "new" }).mode === "join" && B3.normFeature({ type: "combine", mode: "intersect" }).mode === "intersect");
// exports follow the turn
const bm = boxMesh(20, 120, 80), mi = B3.meshInfo(B3.mergeMeshes([Object.assign({ mesh: bm }, bar)]));
check("mergeMeshes (STL of the layer): the turned bar lies where the turn puts it (x -10..110, y 20..40)", nearV(mi.bbox[0], [-10, 20, -20], 1e-4) && nearV(mi.bbox[1], [110, 40, 60], 1e-4) && near(mi.volume, 192000, 1e-2), mi);
const pb = PB.projBoxItems([Object.assign({ mesh: bm }, bar)], F, 1, 0), pick = PB.pickAt([Object.assign({ mesh: bm }, bar)], F, 1, [0, 100], 100, 70), miss = PB.pickAt([Object.assign({ mesh: bm }, bar)], F, 1, [0, 100], 30, 10);
check("projBoxItems / pickAt follow the turn (front view: 120 wide, 20 high; a point on the turned bar picked, one where it stood before not)", pb.w === 120 && pb.h === 20 && pick === 0 && miss === -1, { pb, pick, miss });
// the wiring
const rd = (...p) => fs.readFileSync(path.join(__dirname, "..", ...p), "utf8");
const pbs = rd("ext", "imageeditdock", "pcbody.js"), occ = rd("static", "body3docc.js"), b3 = rd("static", "body3d.js");
check("render turns each body round its pivot; OpenCascade does combine (translate / rotate the tool, then fuse / cut / intersect); Blender hands a combine to OpenCascade",
  /outer\.rotation\.set\(/.test(b3) && /op\.op === "combine"/.test(occ) && /t\.rotate\(\+st\[2\] \|\| 0, \[0, 0, 0\]/.test(occ) && /some\(\(o\) => (o\.op === "combine" \|\||\["combine", )/.test(b3));
check("the 🧊 3D Bodies tab: Turn X / Y / Z + ⟳ Turn + ⊕ Combine…; Layer ▸ ⊕ Combine Bodies…; a combine feature can be edited / taken out",
  /data-br="\$\{i\}"/.test(pbs) && /id="bdTuB"/.test(pbs) && /id="bdCmb"/.test(pbs) && /"solid\.combine", "⊕ Combine Bodies…"/.test(pbs) && /Take it out again/.test(pbs));
const ad = require("../lib/addons.js");
check("the SolidCraft docker is gone (ext/solidcraftdock, its 📐 strip button) and its two add-ons hide while it is (a.dock)",
  !fs.existsSync(path.join(__dirname, "..", "ext", "solidcraftdock")) && !/tX_solidcraftdock/.test(rd("static", "appstrip.js"))
  && ad.LIST.filter((a) => a.dock === "solidcraftdock").map((a) => a.id).join() === "solidcraft,cadgen" && !ad.list().some((a) => a.id === "solidcraft" || a.id === "cadgen"));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
