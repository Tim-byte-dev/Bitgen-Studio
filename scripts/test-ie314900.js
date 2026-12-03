#!/usr/bin/env node
/* bitGen Studio 3.149.0 - ◇ CONSTRUCTION PLANES (body3d "plane": offset from a face / at an angle hinged on an edge / midway
 * between two faces / through three points - planeOf(f) = {o, n}, nothing built; Mirror "across a plane" follows it - built
 * here on the vendored OpenCascade) + the 3D bar (◇ Plane from the picks, drawn / picked on the canvas, ✎ Sketch on plane,
 * an offset plane's arrow). The real run: scripts/test-ie314900-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), B3 = require(path.join(ROOT, "static", "body3d.js"));
const BS = fs.readFileSync(path.join(ROOT, "ext/imageeditdock/pcbodyshape.js"), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const done = () => { console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0); };
const near = (a, b) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < 1e-5);
(async () => {
  const P = (f, vals) => B3.planeOf(B3.normFeature(Object.assign({ type: "plane" }, f)), vals || {});
  check("FEATURES has plane; planeOf is exported", B3.FEATURES.includes("plane") && typeof B3.planeOf === "function");
  const n0 = B3.normFeature({ type: "plane" }), na = B3.normFeature({ type: "plane", how: "angle", ref: { p: [1, 2, 3], n: [0, 0, 1] } }), nm = B3.normFeature({ type: "plane", how: "mid", hinge: { p: [0, 0, 0] } });
  check("normFeature plane: offset by default (20); angle keeps a hinge (at the face point by default), 45°; mid has ref2 and no hinge",
    n0.how === "offset" && n0.dist === "20" && !n0.hinge && na.angle === "45" && JSON.stringify(na.hinge.p) === "[1,2,3]" && nm.ref2 && !nm.hinge && !nm.pts, { n0, na, nm });
  let q = P({ ref: { p: [50, 30, 40], n: [0, 0, 2] }, dist: "h / 4" }, { h: 40 });
  check("offset: the face point moved along its (unit) normal by the Offset - a parameter sum works (h / 4 = 10)", near(q.o, [50, 30, 50]) && near(q.n, [0, 0, 1]), q);
  q = P({ how: "angle", ref: { p: [50, 0, 40], n: [0, 0, 1] }, hinge: { p: [50, 0, 40], d: [1, 0, 0] }, angle: "90" });
  check("angle: the face's normal turned round the hinge (right hand) - top (0,0,1) round +X by 90° = (0,−1,0), through the hinge", near(q.o, [50, 0, 40]) && near(q.n, [0, -1, 0]), q);
  q = P({ how: "angle", ref: { p: [0, 0, 0], n: [0, 0, 1] }, hinge: { p: [0, 0, 0], d: [1, 0, 0] }, angle: "45" });
  check("angle 45°: half way", near(q.n, [0, -Math.SQRT1_2, Math.SQRT1_2]), q);
  q = P({ how: "mid", ref: { p: [0, 30, 20], n: [-1, 0, 0] }, ref2: { p: [100, 5, 5], n: [1, 0, 0] } });
  check("mid: half way between two parallel faces (opposite normals too), the first face's normal", near(q.o, [50, 30, 20]) && near(q.n, [-1, 0, 0]), q);
  q = P({ how: "three", pts: [[0, 0, 0], [100, 0, 0], [0, 60, 0]] });
  check("three: through a, the normal (b − a) × (c − a)", near(q.o, [0, 0, 0]) && near(q.n, [0, 0, 1]), q);
  let e1 = "", e2 = "";
  try { P({ how: "mid", ref: { p: [0, 0, 0], n: [1, 0, 0] }, ref2: { p: [0, 0, 0], n: [0, 1, 0] } }); } catch (e) { e1 = e.message; }
  try { P({ how: "three", pts: [[0, 0, 0], [1, 1, 1], [2, 2, 2]] }); } catch (e) { e2 = e.message; }
  check("mid of faces not parallel / three points in a line = a clear error", /not parallel/.test(e1) && /in a line/.test(e2), { e1, e2 });
  const body = (feats) => B3.newBody({ features: feats.map((x, i) => B3.normFeature(Object.assign({ id: "f" + i }, x))) });
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (!fs.existsSync(path.join(VEND, "replicad_single.wasm"))) { check("static/vendor/replicad/ is there", false); return done(); }
  const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
  R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R;
  const O = require(path.join(ROOT, "static", "body3docc.js"));
  const sq = (x0, y0, x1, y1) => [{ k: "L", a: [x0, y0], b: [x1, y0] }, { k: "L", a: [x1, y0], b: [x1, y1] }, { k: "L", a: [x1, y1], b: [x0, y1] }, { k: "L", a: [x0, y1], b: [x0, y0] }];
  const sk = { from: "shape", shapeProfiles: [{ outer: sq(0, 0, 100, 60), holes: [], area: 6000 }], shapeAxes: {}, box: { x: 0, y: 0, w: 100, h: 60 } };
  const run = (feats) => { const pl = B3.plan(body(feats), () => sk); const r = pl.errors.length ? { body: null, warnings: [] } : O.buildWith(R, pl.job); return { vol: r.body ? Math.round(R.measureVolume(r.body)) : null, err: pl.errors.map((x) => x.msg), warn: r.warnings.map((w) => w.msg), ops: pl.job.ops.map((o) => o.op), planes: pl.planes }; };
  const ex = { type: "extrude", sketch: "s", dist: "40", mode: "new" }, side = { type: "plane", ref: { p: [100, 30, 20], n: [1, 0, 0] }, dist: "10" };
  let r = run([ex, side]);
  check("a plane builds nothing: the plate alone (240000), no plane op; plan.planes has it ({o: (110,30,20), n: +X})", r.vol === 240000 && r.ops.join() === "extrude" && near(r.planes.f1.o, [110, 30, 20]), r);
  r = run([ex, side, { type: "mirror", axis: "plane", planeId: "f1" }]);
  check("Mirror the whole body across Plane (10 off the +X side): two plates with a 20 gap = 480000", r.vol === 480000 && !r.warn.length && !r.err.length, r);
  r = run([ex, Object.assign({}, side, { dist: "0" }), { type: "mirror", axis: "plane", planeId: "f1" }]);
  check("…its Offset 0 (on the side): the plates touch - one solid, still 480000", r.vol === 480000 && !r.err.length, r);
  r = run([ex, { type: "offsetface", ref: { p: [50, 30, 40], n: [0, 0, 1] }, inset: "10", depth: "-5" }, { type: "plane", how: "mid", ref: { p: [50, 30, 40], n: [0, 0, 1] }, ref2: { p: [50, 30, 0], n: [0, 0, -1] } }, { type: "mirror", of: "f1", axis: "plane", planeId: "f2" }]);
  check("Mirror OF a pocket across the midplane of top + bottom: the same pocket in the bottom (208000)", r.vol === 208000 && !r.err.length, r);
  r = run([ex, { type: "mirror", axis: "plane", planeId: "f1" }, side]);
  check("a mirror before its plane (or a plane gone / off) = an error naming it, nothing built for it", r.err.length === 1 && /plane is gone, off or after it/.test(r.err[0]), r);
  check("3D bar: ◇ Plane (#pc3dPlane) -> addPlane from the picks: 1 face = offset, 2 faces = mid, 1 edge = angle hinged on it (n1 × n2), 3 vertices = three",
    /"pc3dPlane"/.test(BS) && /function addPlane\(L\)/.test(BS) && /how: "three", pts:/.test(BS) && /how: "mid", ref:/.test(BS) && /how: "offset", ref:/.test(BS) && /hx = v3\.cross\(r\.n1, r\.n2\)/.test(BS));
  check("planes drawn (orange squares round the body's middle) and picked (a border wins over the body; inside it only off the body) as kind 'plane' - alone",
    /function planesOf\(L, b\)/.test(BS) && /function planeAt\(L, q\)/.test(BS) && /return \(pl && pl\.border\) \|\| pickMesh\(L, q, mode\) \|\| \(pl && pl\.inside\) \|\| null;/.test(BS) && /h\.kind === "plane" \|\| \(U3\.pick && U3\.pick\.kind === "plane"\)/.test(BS));
  check("a plane picked / in the bar: ✎ Sketch on plane, ⊥ Look at, ⇋ Mirror across it (axis plane + planeId); Mirror's Across 'a plane' + a Plane select",
    /"pc3dSketchPlane"/.test(BS) && /"pc3dMirrorPlane"/.test(BS) && /\{ axis: "plane", planeId: fc\.fid \}/.test(BS) && /\["plane", "a plane"\]/.test(BS) && /"pc3d_planeId"/.test(BS));
  check("an offset plane's arrow = its Offset (dist)", /fn\.one\.type === "plane" && fn\.one\.how !== "offset"\) return null;/.test(BS) && /one\.type === "plane" \? "Offset"/.test(BS));
  done();
})().catch((e) => { fail++; console.log("FAIL: threw " + (e.stack || e.message)); done(); });
