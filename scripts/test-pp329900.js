#!/usr/bin/env node
/* bitGen Studio 3.299.0: ▱ CONSTRUCTION PLANES FROM A SOLID in the 📏 Sketcher (ext/pushpulldock/ppplanes.js) - FUSION-GAP 3b, first
 * half: the drafts from the ◇ picks, the planes in the world, the timeline's words, the wiring (ppbrep / ppfeat / ppsolid / ppoutline). */
"use strict";
const path = require("path"), fs = require("fs");
const ROOT = path.join(__dirname, "..");
const PL = require(path.join(ROOT, "ext", "pushpulldock", "ppplanes.js"));
const B3 = require(path.join(ROOT, "static", "body3d.js"));
const FE = require(path.join(ROOT, "ext", "pushpulldock", "ppfeat.js"));
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 400))); } };
const near = (a, b, e) => a.every((x, i) => Math.abs(x - b[i]) < (e || 1e-6));
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
// drafts from the picks (the solid's own mm)
const top = { ref: { p: [50, 50, 100], n: [0, 0, 1] } }, bot = { ref: { p: [50, 50, 0], n: [0, 0, -1] } }, side = { ref: { p: [100, 50, 50], n: [1, 0, 0] } };
const d1 = PL.draft("face", [top], 100, (x) => Math.round(x));
check("one face: Offset from it, a quarter of the solid's size", d1.how === "offset" && d1.dist === "25" && near(d1.ref.p, [50, 50, 100]), d1);
const d2 = PL.draft("face", [top, bot], 100);
check("two parallel faces: Midway", d2.how === "mid" && near(d2.ref.n, [0, 0, 1]) && near(d2.ref2.n, [0, 0, -1]), d2);
check("two faces not parallel: Offset from the last one", PL.draft("face", [top, side], 100).how === "offset" && near(PL.draft("face", [top, side], 100).ref.n, [1, 0, 0]));
const d3 = PL.draft("vertex", [{ ref: { p: [0, 0, 100] } }, { ref: { p: [100, 0, 100] } }, { ref: { p: [0, 100, 100] } }]);
check("three corners: Through 3 points", d3.how === "three" && d3.pts.length === 3);
check("two corners / no faces: nothing", PL.draft("vertex", [top, bot]) === null && PL.draft("face", [], 100) === null);
// the engine builds them (planeOf)
const pOf = (d) => B3.planeOf(B3.normFeature(Object.assign({ type: "plane", id: "p1" }, d)), {});
const o1 = pOf(Object.assign({}, d1, { dist: "50" }));
check("offset 50 from the top (z 100): z 150, facing up", near(o1.o, [50, 50, 150]) && near(o1.n, [0, 0, 1]), o1);
const o2 = pOf(d2);
check("midway between top and bottom: z 50", Math.abs(o2.o[2] - 50) < 1e-6 && near(o2.n, [0, 0, 1]), o2);
const o3 = pOf(d3);
check("through (0,0,100) (100,0,100) (0,100,100): z 100, facing up", Math.abs(o3.o[2] - 100) < 1e-6 && near(o3.n, [0, 0, 1]), o3);
const o3f = pOf({ how: "three", pts: [d3.pts[0], d3.pts[2], d3.pts[1]] });
check("⇅ Flip (2nd and 3rd swapped): facing down", near(o3f.n, [0, 0, -1]), o3f);
const o4 = pOf({ how: "angle", ref: top.ref, angle: "90", hinge: { p: [50, 50, 100], d: [1, 0, 0] } });
check("at 90° round X from the top face: facing −Y, through the picked point", near(o4.n, [0, -1, 0]) && near(o4.o, [50, 50, 100]), o4);
// the hinge axes lie in the face
const fr0 = { o: [0, 0, 0], R: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], s: 0.001 };
const hk = PL.hingeOpts(fr0, [0, 0, 1], FE.axisOpts).map((x) => x[0]);
check("the top face turns round X or Y (not Z)", hk.length === 4 && hk.every((k) => /x|y/.test(k)) && !hk.some((k) => /z/.test(k)), hk);
// the world (a solid's frame: mm -> m, turned)
const so = { id: "s1", name: "Solid 1", fr: { o: [1, 2, 3], R: [[0, 1, 0], [-1, 0, 0], [0, 0, 1]], s: 0.001 }, body: { params: [{ name: "gap", expr: "40" }], features: [
  { type: "extrude", id: "e1", name: "Extrude 1" },
  B3.normFeature({ type: "plane", id: "p1", name: "Plane 1", how: "offset", ref: { p: [10, 0, 100], n: [1, 0, 0] }, dist: "gap" }),
  B3.normFeature({ type: "plane", id: "p2", name: "Plane 2", how: "offset", ref: top.ref, dist: "5", off: true })] } };
so.body.features[2].off = true;
const W = PL.solidPlanes({ solids: [so] }, B3, () => 100);
check("solidPlanes: the built ones only (a suppressed one left out)", W.length === 1 && W[0].fid === "p1" && W[0].name === "Plane 1" && W[0].solid === "Solid 1", W);
check("its place in the world: (10 + gap 40) mm along the solid's X = the world's Y, 100 mm up its Z", near(W[0].o, [1, 2.05, 3.1], 1e-9) && near(W[0].n, [0, 1, 0]), W[0]);
check("its size: 0.6 of the solid's span, in metres", Math.abs(W[0].size - 0.06) < 1e-9, W[0].size);
so.body.roll = 1;
check("past the timeline's marker: not built", PL.solidPlanes({ solids: [so] }, B3, () => 100).length === 0);
// words
const fmt = (x) => x + " mm";
check("timeline words", PL.label({ name: "Plane 1", how: "offset", dist: "25" }, fmt) === "▱ Plane 1 - 25 mm off" && PL.label({ name: "P", how: "angle", angle: "30" }) === "▱ P - at 30°" && PL.label({ name: "P", how: "mid" }) === "▱ P - midway" && PL.label({ name: "P", how: "three" }) === "▱ P - through 3 points");
// the wiring
const BR = read("ext/pushpulldock/ppbrep.js"), FS = read("ext/pushpulldock/ppfeat.js"), SO = read("ext/pushpulldock/ppsolid.js"), OU = read("ext/pushpulldock/ppoutline.js"), EX = JSON.parse(read("ext/pushpulldock/ext.json"));
check("loaded right after ppfeat.js", EX.scripts.indexOf("ppplanes.js") === EX.scripts.indexOf("ppfeat.js") + 1);
check("◇ Pick ▸ Faces and ▸ Corners (3 picked) offer ▱ Plane", /go\("▱ Plane", "A construction plane: offset from the picked face/.test(BR) && /go\("▱ Plane", "A construction plane through the 3 picked corners[^]*?n !== 3\);/.test(BR));
check("the panel's fields come from ppplanes; ⇋ Mirror offers the solid's planes", /if \(T === "plane"\) return !!\(root\.PPPlanes && root\.PPPlanes\.fields\(f\)\)/.test(FS) && /PPPlanes\.mirrorOpts\(so, f\.fid \|\| null\)/.test(FS) && /f\.set\("planeId", s\.value\.slice\(6\)\); set\("axis", "plane", true\)/.test(FS));
check("the timeline's words + ▱ icon + the offset arrow", /root\.PPPlanes \? root\.PPPlanes\.label\(f, fmt\)/.test(SO) && /plane: "▱"/.test(SO) && /root\.PPPlanes\.handles\(f, toW\)/.test(SO));
check("Construction ▸ Planes lists them; a click / ⊥ makes one the sketch plane", /root\.PPPlanes\.rows\(M, SP\)/.test(OU) && /if \(n\.splane\) \{ if \(root\.PPPlanes\) root\.PPPlanes\.use\(n\.splane, act === "look"\)/.test(OU));
// mirror options
const so2 = { body: { features: [{ id: "a", type: "extrude" }, { id: "p", type: "plane", name: "Plane 1" }, { id: "m", type: "mirror" }, { id: "q", type: "plane", name: "Plane 2", off: true }] } };
check("⇋ Mirror's planes: built before the mirror, not suppressed", JSON.stringify(PL.mirrorOpts(so2, "m")) === JSON.stringify([["plane", "p", "▱ Plane 1"]]) && PL.mirrorOpts(so2, null).length === 1, PL.mirrorOpts(so2, "m"));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
