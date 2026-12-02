#!/usr/bin/env node
/* bitGen Studio 3.130.0: THE 3D LAYER = a group of bodies (pcbody.js, body3d.js) - Illustrator gap Round H, part 2.
 * Tim: "the 3d layer will be a group of bodies" + "don't put it in the cad solid tab, just make it part of image-editor on a
 * 3d layer with transparent background, layers can go under to be background".
 * Pure: picking the body under a point (the nearest wins), the screen <-> model and canvas <-> picture mappings, the scene's
 * box, a .glb of several bodies, STL of several bodies merged; + the wiring. */
"use strict";
const fs = require("fs"), path = require("path");
const PB = require("../ext/imageeditdock/pcbody.js"), B3 = require("../static/body3d.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const near = (a, b, e) => Math.abs(a - b) <= (e == null ? 1e-6 : e);
/** a box mesh 0..w x 0..h x 0..d */
function boxMesh(w, h, d) {
  const V = [], T = [];
  for (const z of [0, d]) for (const y of [0, h]) for (const x of [0, w]) V.push(x, y, z);
  const f = (a, b, c, e) => T.push(a, b, c, a, c, e);
  f(0, 1, 3, 2); f(4, 6, 7, 5); f(0, 4, 5, 1); f(2, 3, 7, 6); f(0, 2, 6, 4); f(1, 5, 7, 3);
  return { vertices: Float32Array.from(V), triangles: Uint32Array.from(T) };
}
const FRONT = PB.VIEWS.front, HOME = PB.VIEWS.home;
const A = boxMesh(100, 80, 40), Bm = boxMesh(60, 60, 20);

// the picking: front view, k = 2, the model origin at picture (10, 200)
const items = [{ mesh: A, pos: [0, 0, 0] }, { mesh: Bm, pos: [50, 20, 60] }];
const at = (x, y) => [10 + x * 2, 200 - y * 2];
check("pickAt (front view): a point only on the first box = 0, only on the second = 1, on neither = -1",
  PB.pickAt(items, FRONT, 2, [10, 200], ...at(20, 40)) === 0 && PB.pickAt(items, FRONT, 2, [10, 200], ...at(105, 50)) === 1 && PB.pickAt(items, FRONT, 2, [10, 200], ...at(200, 200)) === -1);
check("pickAt: where they overlap the NEARER body wins (the second sits in front, z 60..80 > 40) - and behind it (z -80) the first wins",
  PB.pickAt(items, FRONT, 2, [10, 200], ...at(70, 50)) === 1 && PB.pickAt([items[0], { mesh: Bm, pos: [50, 20, -80] }], FRONT, 2, [10, 200], ...at(70, 50)) === 0);
check("pickAt: a hidden body is not picked (the one behind it is)", PB.pickAt([items[0], Object.assign({ hidden: true }, items[1])], FRONT, 2, [10, 200], ...at(70, 50)) === 0);
check("pickAt (the home view, turned and tilted): the second box's middle is picked where it is drawn",
  (() => { const s = PB.toScreen(HOME, [50 + 30, 20 + 30, 60 + 10]); return PB.pickAt(items, HOME, 2, [300, 300], 300 + s[0] * 2, 300 - s[1] * 2) === 1; })());

// screen <-> model
const mv = PB.toModel(HOME, 25, -10), back = PB.toScreen(HOME, mv);
check("toModel: a move on the screen -> the model move flat to the screen (toScreen gives it back, depth 0)", near(back[0], 25, 1e-9) && near(back[1], -10, 1e-9) && near(back[2], 0, 1e-9), back);
check("toModel in the front view = the same move (x right, y up)", JSON.stringify(PB.toModel(FRONT, 7, 3).map((v) => Math.round(v * 1e9) / 1e9)) === "[7,3,0]");

// canvas <-> picture (a turned, scaled parallelogram)
const q = [[100, 50], [100 + 160 * Math.cos(0.3), 50 + 160 * Math.sin(0.3)], null, null];
q[3] = [100 - 90 * Math.sin(0.3), 50 + 90 * Math.cos(0.3)]; q[2] = [q[1][0] + q[3][0] - q[0][0], q[1][1] + q[3][1] - q[0][1]];
const pc = PB.quadFwd(q, 320, 180, [64, 50]), pp = PB.quadInv(q, 320, 180, pc);
check("quadFwd / quadInv: a picture point -> the canvas -> back again (a turned quad at half size)", near(pp[0], 64, 1e-9) && near(pp[1], 50, 1e-9) && near(Math.hypot(PB.quadFwd(q, 320, 180, [320, 0])[0] - 100, PB.quadFwd(q, 320, 180, [320, 0])[1] - 50), 160, 1e-9), { pc, pp });

// the scene's box
const b1 = PB.projBoxItems(items, FRONT, 2, 0), b0 = PB.projBox(A, FRONT, 2, 0);
check("projBoxItems: the picture holds every body at its place (x -> 110 units, y -> 80 units at 2 px each); projBox of one = as before",
  b1.w === 220 && b1.h === 160 && b1.ox === 0 && b1.oy === 160 && b0.w === 200 && b0.h === 160, { b1, b0 });

// scene helpers
const X = { view: HOME, k: 2, active: "b2", bodies: [{ id: "b1", name: "A" }, { id: "b2", name: "B" }] }, one = { view: HOME, features: [] };
check("sceneOf / membersOf / activeOf: a 3D layer's bodies and its picked one; an older one-body layer is its own only body",
  PB.sceneOf({ scene3d: X }) === X && PB.sceneOf({ body: one }) === one && PB.membersOf(X).length === 2 && PB.activeOf(X).name === "B" && PB.membersOf(one)[0] === one && PB.activeOf(one) === one
  && PB.activeOf({ bodies: [{ id: "x" }], active: "gone" }).id === "x");

// exports of several bodies
const glb = B3.toGLBParts([{ mesh: A, color: "#ff0000", name: "A" }, { mesh: Bm, pos: [500, 0, 0], color: "#00ff00", name: "B" }]);
const dv = new DataView(glb.buffer, glb.byteOffset), jl = dv.getUint32(12, true), J = JSON.parse(new TextDecoder().decode(glb.slice(20, 20 + jl)));
check("toGLBParts: one node / mesh / material per body, their colours; the second's place baked in (x from 5 m, at 1 unit = 1 cm)",
  dv.getUint32(0, true) === 0x46546c67 && J.nodes.length === 2 && J.meshes.length === 2 && J.materials[0].pbrMetallicRoughness.baseColorFactor[0] === 1 && J.materials[1].pbrMetallicRoughness.baseColorFactor[1] === 1
  && near(J.accessors[3].min[0], 5, 1e-6) && J.scenes[0].nodes.join() === "0,1" && J.buffers[0].byteLength === J.bufferViews.reduce((s, v) => s + v.byteLength, 0), { nodes: J.nodes, acc: J.accessors.map((a) => a.min) });
const one1 = B3.toGLB(A, { color: "#123456" }), J1 = JSON.parse(new TextDecoder().decode(one1.slice(20, 20 + new DataView(one1.buffer).getUint32(12, true))));
check("toGLB of one body = one node, as before", J1.nodes.length === 1 && J1.meshes[0].primitives[0].indices === 2);
const mm = B3.mergeMeshes([{ mesh: A }, { mesh: Bm, pos: [500, 0, 0] }]), info = B3.meshInfo(mm);
check("mergeMeshes: both bodies in one mesh (STL of the whole layer) - the volumes add up, the second moved", near(info.volume, 100 * 80 * 40 + 60 * 60 * 20, 1e-3) && near(info.bbox[1][0], 560, 1e-6) && mm.triangles.length === 72, info);

// the wiring
const rd = (...p) => fs.readFileSync(path.join(__dirname, "..", ...p), "utf8");
const pb = rd("ext", "imageeditdock", "pcbody.js"), bs = rd("ext", "imageeditdock", "pcbodyshape.js"), b3 = rd("static", "body3d.js"), tb = rd("ext", "timelinedock", "tlbody.js");
check("body3d.render draws o.items (a 3D layer) as ONE three.js scene, each body at its place; the 🧊 3D Bodies tab; Layer ▸ 🧊 Group into a 3D Layer (+ right-click)",
  /const items = o\.items \|\| \[/.test(b3) && /sub\.position\.set\(/.test(b3) && /b\.textContent = "🧊 3D Bodies"/.test(pb) && /"solid\.group3d", "🧊 Group into a 3D Layer"/.test(pb) && /layerCtxItems\)? ?\|\| \[\]\)\.concat\(\["solid\.group3d"\]\)/.test(pb));
check("a shape body goes into a NEW 3D layer or one there is (bsIn, the last one used by default); Join / Cut / Intersect into any body of any 3D layer; the timeline's body list sees 3D layers",
  /id="bsIn"/.test(bs) && /E\.body\.addBody\(inL, body, at/.test(bs) && /\{ scene: true, bodyName: shapeL\.name \}/.test(bs) && /L\.id \+ "\|" \+ b\.id/.test(bs) && /\(L\.smart\.body \|\| L\.smart\.scene3d\)\.tl/.test(tb));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
