#!/usr/bin/env node
/* bitGen Studio 3.287.0 - ⇧ push / pull a 3D layer's face with the Move tool (pcfacepush.js, part 4a of claude/PROPOSAL-IE-3D-TRIM.md):
 * faceHit (the nearest triangle under a picture point, its point + OUTWARD normal in the body's own space, a turned / moved body too),
 * faceTris (a box's top = its two triangles, not the sides), outline (the face's 4 boundary edges), distOf, and the wiring. */
"use strict";
const fs = require("fs"), path = require("path");
const F = require("../ext/imageeditdock/pcfacepush.js"), B = require("../ext/imageeditdock/pcbody.js");
const read = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const near = (a, b, t) => Math.abs(a - b) <= (t || 1e-6);
// a 100 x 60 x 40 box (x 0..100, y 0..60, z 0..40), 12 triangles, outward winding
const P = [[0, 0, 0], [100, 0, 0], [100, 60, 0], [0, 60, 0], [0, 0, 40], [100, 0, 40], [100, 60, 40], [0, 60, 40]];
const vertices = [].concat(...P), Q = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 4, 7, 3]], triangles = [];
for (const [a, b, c, d] of Q) triangles.push(a, b, c, a, c, d);
const mesh = { vertices, triangles };
const front = { view: { yaw: 0, pitch: 0, roll: 0 }, k: 2, anchor: [200, 200] };   // looking down -z: the z = 40 face (index 1) faces you
const h = F.faceHit({ mesh }, front.view, front.k, front.anchor, 200 + 50 * 2, 200 - 30 * 2);
check("faceHit, the front view: the z = 40 face under the box's middle - the point (50, 30, 40), the normal (0, 0, 1) toward you", h && near(h.p[0], 50) && near(h.p[1], 30) && near(h.p[2], 40) && near(h.n[2], 1) && Math.floor(h.t / 6) === 1, h);
check("…nothing off the box", F.faceHit({ mesh }, front.view, 2, [200, 200], 10, 10) === null);
const iso = { yaw: -35, pitch: 25, roll: 0 }, sI = B.toScreen(iso, [60, 30, 40]), h2 = F.faceHit({ mesh }, iso, 2, [200, 200], 200 + sI[0] * 2, 200 - sI[1] * 2);
check("…the iso view: the top-front face where (60, 30, 40) shows, its normal outward (toward you), its point on the box", h2 && near(h2.p[2], 40, 1e-3) && near(h2.p[0], 60, 1e-3) && near(h2.n[2], 1) && B.toScreen(iso, h2.n)[2] > 0, h2);
const flip = { mesh: { vertices, triangles: triangles.slice().map((v, i, a) => (i % 3 === 1 ? a[i + 1] : i % 3 === 2 ? a[i - 1] : v)) } }, h3 = F.faceHit(flip, front.view, 2, [200, 200], 300, 140);
check("…a mesh wound the other way: still the outward normal (toward you)", h3 && near(h3.n[2], 1), h3);
const it = { mesh, pos: [10, 0, 0], rot: [0, 90, 0], piv: [50, 30, 20] }, wq = B.itemXf(it)(0, 30, 25), moved = F.faceHit(it, front.view, 2, [200, 200], 200 + wq[0] * 2, 200 - wq[1] * 2);
check("…a turned + moved body: the point / normal in the body's OWN space (turned 90° round Y, its x = 0 face faces you: normal (-1, 0, 0), the point (0, 30, 25))", moved && near(moved.n[0], -1) && near(moved.p[0], 0, 1e-3) && near(moved.p[2], 25, 1e-3), moved);
const tri = F.faceTris(mesh, 6), side = F.faceTris(mesh, 12), out = F.outline(mesh, tri);
check("faceTris: the z = 40 face = its two triangles (not the sides); a side face = its own two; outline = its 4 edges", tri.length === 2 && tri.every((t) => t === 6 || t === 9) && side.length === 2 && out.length === 4 && out.every(([a, b]) => a[2] === 40 && b[2] === 40), { tri, side, out });
check("distOf: along the normal's canvas direction (2 px a unit: 60 px = 30); end-on = the drag UP is out; Shift = whole units", F.distOf([60, 0], [2, 0], 2) === 30 && F.distOf([0, -40], [0, 0], 2) === 20 && F.distOf([0, 40], [0, 0], 2) === -20 && F.distOf([7, 0], [2, 0], 2, true) === 4 && F.distOf([7, 0], [2, 0], 2) === 3.5);
const FP = read("ext", "imageeditdock", "pcfacepush.js"), IE = read("ext", "imageeditdock", "imageedit.js"), EX = JSON.parse(read("ext", "imageeditdock", "ext.json")).scripts;
check("wiring: the Move tool's press on a 3D layer's face (not the gizmo, not Alt) is ours; a drag = ONE pushface feature (Body3D.normFeature, ref {p, n}) through E.body.redraw; a click = the body picked; installed after PCXf3D, loaded after pcopenings.js",
  /if \(!L \|\| e\.button !== 0 \|\| e\.altKey\) return null; if \(E\.xf3d && E\.xf3d\.hit && E\.xf3d\.hit\(E\.pos\(e\)\)\) return null;/.test(FP) && /BD\.normFeature\(\{ type: "pushface", name: "Push\/Pull", ref: \{ p: hit\.p, n: hit\.n \}, dist: String\(dist\) \}\)/.test(FP) && /E\.body\.redraw\(L, X2,/.test(FP) && /E\.body\.pickBody\(o\.L, o\.id\)/.test(FP)
  && IE.indexOf("PCFacePush.install(E)") > IE.indexOf("PCXf3D.install(E)") && EX.indexOf("pcfacepush.js") === EX.indexOf("pcopenings.js") + 1);
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
