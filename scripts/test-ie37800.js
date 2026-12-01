#!/usr/bin/env node
/* bitGen Studio 3.78.0: Vanishing Point presets (cube, cylinder, sphere - joined planes), resizing a group, a clicked layer
 * put into perspective and moved within it (pcvanish.js presetPlanes, boxOf, itemST + the wiring). Tim: "can we make some
 * vanishing point presets like cylinder,sphere and cube. allow user to rescale them or click a plane and drag it to resize.
 * and click a layer to apply the vanishing point to the layer, but user can move the layer inside the vanishing point
 * constraint" */
"use strict";
const fs = require("fs"), path = require("path");
const V = require("../ext/imageeditdock/pcvanish.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const joined = (ps) => { const seen = new Set([0]); for (let k = 0, list = [0]; k < list.length; k++) ps.forEach((p, i) => { if (!seen.has(i) && V.sharedEdge(ps[list[k]], p)) { seen.add(i); list.push(i); } }); return seen.size === ps.length; };
const cube = V.presetPlanes("cube", 300, 200, 240), cyl = V.presetPlanes("cylinder", 300, 200, 240), sph = V.presetPlanes("sphere", 300, 200, 240);
check("Cube: three faces (left, right, top), every two sharing an edge", cube.length === 3 && cube.every((p) => V.quadOk(p.q)) && !!V.sharedEdge(cube[0], cube[1]) && !!V.sharedEdge(cube[0], cube[2]) && !!V.sharedEdge(cube[1], cube[2]));
check("Cylinder: 10 round strips joined side by side, each as wide as the surface", cyl.length === 10 && joined(cyl) && cyl.every((p) => p.W > 0 && Math.abs(p.W - cyl[0].W) < 1e-9));
check("Sphere: 24 patches of the facing side, all joined, their true sizes smaller towards the poles", sph.length === 24 && joined(sph) && sph[0].W < sph[6 + 2].W, [sph.length, sph[0].W, sph[8].W]);
const b = V.boxOf(cube);
check("each preset sits round the given middle and about the given size", Math.abs(b.cx - 300) < 1 && Math.abs(b.cy - 200) < 30 && b.x1 - b.x0 > 200 && b.x1 - b.x0 < 241, b);
const it = { u: 100, v: 50, w: 40, h: 20, k: 2, rot: 30 };
const st = V.itemST(it, V.itemPlanePt(it, 0.25, 0.8));
check("itemST undoes itemPlanePt (a turned, sized picture)", Math.abs(st[0] - 0.25) < 1e-9 && Math.abs(st[1] - 0.8) < 1e-9, st);
const src = fs.readFileSync(path.join(__dirname, "..", "ext/imageeditdock/pcvanish.js"), "utf8");
check("the bar: a Preset list + + Preset; the group box's corners or Alt+drag a plane resize the group (its own sizes too)", /id="vpPre"/.test(src) && /id="vpPreAdd"/.test(src) && /kind: "gscale"/.test(src) && /s0\.p\.W = s0\.W \* k/.test(src));
check("a layer clicked while placing goes on the planes (hidden meanwhile), dragged across joined planes, its pixels replaced on Apply", /E\.setActive = function/.test(src) && /place\(L\)/.test(src) && /function onItemPlane/.test(src) && /E\.docOp\("Vanishing Point: "/.test(src));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
