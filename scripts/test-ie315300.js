#!/usr/bin/env node
/* bitGen Studio 3.153.0 - CONSTRAINTS WITHOUT A SKETCH MODE: a DRIVING DIMENSION between two parallel faces (body3d "dimface"
 * {a, b, value, move b | a | sym} -> body3docc dimFaces: both faces found again where the feature sits in the history, the gap
 * measured, the face(s) pushed to keep it) and ≡ Flush (0) - built here on the vendored OpenCascade; + the 3D bar (↔ Dimension /
 * ≡ Flush for two picked faces, its arrow = the Distance, the dimension line). The real run: scripts/test-ie315300-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), B3 = require(path.join(ROOT, "static", "body3d.js"));
const BS = fs.readFileSync(path.join(ROOT, "ext/imageeditdock/pcbodyshape.js"), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const done = () => { console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0); };
(async () => {
  const d0 = B3.normFeature({ type: "dimface", a: { p: [1, 2, "3"], n: [0, 0, 1] } });
  check("normFeature dimface: value 10, move the 2nd face by default; the faces' points / normals kept (numbers)", B3.FEATURES.includes("dimface") && d0.value === "10" && d0.move === "b" && JSON.stringify(d0.a) === '{"p":[1,2,3],"n":[0,0,1]}' && JSON.stringify(d0.b.n) === "[0,0,1]", d0);
  const sq = (x0, y0, x1, y1) => [{ k: "L", a: [x0, y0], b: [x1, y0] }, { k: "L", a: [x1, y0], b: [x1, y1] }, { k: "L", a: [x1, y1], b: [x0, y1] }, { k: "L", a: [x0, y1], b: [x0, y0] }];
  const sk = { from: "shape", shapeProfiles: [{ outer: sq(0, 0, 100, 60), holes: [], area: 6000 }], shapeAxes: {}, box: { x: 0, y: 0, w: 100, h: 60 } };
  const body = (feats) => B3.newBody({ features: feats.map((x, i) => B3.normFeature(Object.assign({ id: "f" + i }, x))) });
  const pe = B3.plan(body([{ type: "extrude", sketch: "s", dist: "40" }, { type: "dimface", value: "-1" }]), () => sk).errors.map((e) => e.msg);
  check("plan: a minus distance = an error", pe.length === 1 && /0 or more/.test(pe[0]), pe);
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (!fs.existsSync(path.join(VEND, "replicad_single.wasm"))) { check("static/vendor/replicad/ is there", false); return done(); }
  const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
  R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R;
  const O = require(path.join(ROOT, "static", "body3docc.js"));
  const run = (feats) => { const p = B3.plan(body(feats), () => sk), r = O.buildWith(R, p.job); const bb = r.body ? r.body.boundingBox.bounds : null; return { vol: r.body ? Math.round(R.measureVolume(r.body)) : null, z: bb ? [+bb[0][2].toFixed(3), +bb[1][2].toFixed(3)] : null, x: bb ? [+bb[0][0].toFixed(3), +bb[1][0].toFixed(3)] : null, warn: r.warnings.map((w) => w.msg), err: p.errors.map((e) => e.msg) }; };
  const ex = (d) => ({ type: "extrude", sketch: "s", dist: d, mode: "new" }), top = { p: [50, 30, 40], n: [0, 0, 1] }, bot = { p: [50, 30, 0], n: [0, 0, -1] };
  let r = run([ex("40"), { type: "dimface", a: top, b: bot, value: "50" }]);
  check("↔ top / bottom = 50 (the plate is 40): the 2nd face (the bottom) goes down 10 - z −10 … 40, 300000", r.vol === 300000 && JSON.stringify(r.z) === "[-10,40]" && !r.warn.length, r);
  r = run([ex("60"), { type: "dimface", a: top, b: bot, value: "50" }]);
  check("the extrude made 60 deep EARLIER in the history: the dimension still holds 50 (the bottom comes UP 10 - a cut)", r.vol === 300000 && JSON.stringify(r.z) === "[10,60]" && !r.warn.length, r);
  r = run([ex("40"), { type: "dimface", a: top, b: bot, value: "50", move: "a" }]);
  check("Move: the 1st face - the top goes up 10 (z 0 … 50)", r.vol === 300000 && JSON.stringify(r.z) === "[0,50]", r);
  r = run([ex("40"), { type: "dimface", a: top, b: bot, value: "30", move: "sym" }]);
  check("Move: both, half each - 30: each face in 5 (z 5 … 35)", r.vol === 180000 && JSON.stringify(r.z) === "[5,35]", r);
  r = run([ex("40"), { type: "dimface", a: { p: [100, 30, 20], n: [1, 0, 0] }, b: { p: [0, 30, 20], n: [-1, 0, 0] }, value: "120" }]);
  check("left / right = 120: the left side goes out 20 (x −20 … 100)", r.vol === 288000 && JSON.stringify(r.x) === "[-20,100]", r);
  r = run([ex("40"), { type: "offsetface", ref: top, inset: "25", depth: "10" }, { type: "dimface", a: { p: [10, 10, 40], n: [0, 0, 1] }, b: { p: [50, 30, 50], n: [0, 0, 1] }, value: "0" }]);
  check("≡ Flush: a boss (50 × 10 × 10 on the top) made flush with the top around it = the plain plate again", r.vol === 240000 && JSON.stringify(r.z) === "[0,40]" && !r.warn.length, r);
  r = run([ex("40"), { type: "dimface", a: top, b: { p: [100, 30, 20], n: [1, 0, 0] }, value: "10" }]);
  check("faces not parallel = a warning, the body as it was", r.vol === 240000 && /not parallel/.test(r.warn[0] || ""), r);
  check("3D bar: two parallel faces picked ▸ ↔ Dimension (#pc3dDim; the 1st face = clicked first) / ≡ Flush (#pc3dFlush, same-facing only); Distance + Move fields; its arrow (k value) on the 2nd face; the dimension line",
    /"pc3dDim"/.test(BS) && /"pc3dFlush"/.test(BS) && /function addDim\(L, flush\)/.test(BS) && /dimface: \[\["value", "Distance", "t"\]/.test(BS) && /dim \? "value" : "dist"/.test(BS) && /fn\.f\.type !== "dimface"/.test(BS));
  done();
})().catch((e) => { fail++; console.log("FAIL: threw " + (e.stack || e.message)); done(); });
