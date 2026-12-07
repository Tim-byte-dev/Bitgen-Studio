#!/usr/bin/env node
/* bitGen Studio 3.245.0 - the 3D layer's transform gizmo (ext/imageeditdock/pcxf3d.js) + a body's uniform scale (pcbody itemXf /
 * combineSteps `scl`, body3d xfOf): the pure helpers, the maths against hand-made points, and the wiring. */
"use strict";
const fs = require("fs"), path = require("path");
const X = require("../ext/imageeditdock/pcxf3d.js"), B = require("../ext/imageeditdock/pcbody.js"), B3 = require("../static/body3d.js");
const read = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const near = (a, b, e) => a.every((v, i) => Math.abs(v - b[i]) < (e || 1e-6));

// itemXf with scl: scaled round the pivot, before the turn
const it = { pos: [10, 0, 0], rot: [0, 0, 90], piv: [1, 1, 1], scl: 2 };
check("itemXf: scl scales round the pivot BEFORE the turn (2 x, then 90° round Z, then moved)", near(B.itemXf(it)(2, 1, 1), [1 + 10, 1 + 2, 1]) && near(B.itemXf({ piv: [1, 1, 1], scl: 3 })(2, 1, 1), [4, 1, 1]), [B.itemXf(it)(2, 1, 1)]);
check("itemXf: no / bad scl = 1 (as before)", near(B.itemXf({ pos: [1, 2, 3] })(1, 1, 1), [2, 3, 4]) && B.sclOf({ scl: -2 }) === 1 && B.sclOf({ scl: "x" }) === 1 && B.sclOf({ scl: 0.5 }) === 0.5);
// combineSteps with scales on both: the tool's points land where they are in the world, in the target's own space
const T = { pos: [5, 1, 0], rot: [30, 0, 10], piv: [2, 0, 0], scl: 0.5 }, pts = [[3, 2, 1], [-4, 0, 7], [0, 0, 0]];
check("combineSteps: a scaled + turned tool into a scaled + turned target - every point the same in the world", pts.every((q) => near(B.itemXf(T)(...B.applySteps(B.combineSteps(T, it), q)), B.itemXf(it)(...q), 1e-9)));
// body3d's own transform (merge / export) agrees with pcbody's
const mesh = { vertices: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1]), triangles: new Uint32Array([0, 1, 2, 0, 2, 3, 0, 3, 1, 1, 3, 2]) };
const m1 = B3.mergeMeshes([{ mesh, pos: [0, 0, 0], piv: [0, 0, 0], scl: 2 }]), v1 = Math.abs(B3.meshInfo(m1).volume), v0 = Math.abs(B3.meshInfo(B3.mergeMeshes([{ mesh }])).volume);
check("body3d mergeMeshes reads scl (a 2 x tetrahedron = 8 x the volume)", Math.abs(v1 / v0 - 8) < 1e-6, { v0, v1 });
// the gizmo's pure helpers
check("axisTurn: a world turn added to the body's own (90° round Z from nothing = [0, 0, 90]; round X after a 90° yaw = [90, 90, 0])", near(X.axisTurn([0, 0, 0], 2, 90), [0, 0, 90], 1e-3) && near(X.axisTurn([0, 90, 0], 0, 90), [90, 90, 0], 1e-3));
check("scaleFromDrag: right 150 px = x 2, up 150 px = x 2, left = smaller, never under 1 %", X.scaleFromDrag(1, 150, 0) === 2 && X.scaleFromDrag(1, 0, -150) === 2 && X.scaleFromDrag(1, -150, 0) === 0.5 && X.scaleFromDrag(1, -5000, 0) === 0.01);
check("along: a pointer move along an axis' canvas direction -> world units (across it = 0)", X.along([10, 0], [2, 0]) === 5 && X.along([0, 10], [2, 0]) === 0 && X.along([3, 4], [0, 0]) === 0);
check("ringSign: Z towards the viewer in the front view = -1 (the canvas is y-down), away = +1", X.ringSign({ yaw: 0, pitch: 0, roll: 0 }, 2) === -1 && X.ringSign({ yaw: 180, pitch: 0, roll: 0 }, 2) === 1);
// wiring
const EX = JSON.parse(read("ext/imageeditdock/ext.json")).scripts, IE = read("ext/imageeditdock/imageedit.js"), H = read("ext/imageeditdock/pchandles.js"), XF = read("ext/imageeditdock/pcxf3d.js"), BS = read("ext/imageeditdock/pcbodyshape.js"), BD = read("ext/imageeditdock/pcbody.js");
check("wiring: pcxf3d.js after pcwww.js; installed right after PCShapeCons; pchandles steps aside for E.xf3d.owns; E.bar3d.wants asks the gizmo first; the top bar kept by a MutationObserver",
  EX.indexOf("pcxf3d.js") === EX.indexOf("pcwww.js") + 1 && IE.indexOf("PCXf3D.install(E)") > IE.indexOf("PCShapeCons.install(E)") && IE.indexOf("PCXf3D.install(E)") - IE.indexOf("PCShapeCons.install(E)") < 200
  && /if \(E\.xf3d && E\.xf3d\.owns\(L\)\) return null;/.test(H) && /E\.bar3d\.wants = \(e\) => !!wantsAt\(e\) \|\|/.test(XF) && /new root\.MutationObserver/.test(XF));
check("the scale is carried everywhere a body's place is: pcbody items / pick / export, the take-out (normalised turn + scl), pcbodyshape's face ray (/ scale) and cache key",
  (BD.match(/piv: b\.piv, scl: b\.scl/g) || []).length === 3 && /tb\.scl = ks/.test(BD) && /1 \/ PB\(\)\.sclOf\(b\)/.test(BS) && /b\.pos, b\.rot, b\.piv, b\.scl\]/.test(BS));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
