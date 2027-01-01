#!/usr/bin/env node
/* bitGen Studio 3.148.0 - ⊞ PATTERN and ⇋ MIRROR features (body3d normFeature / plan "pattern" + "mirror", body3docc keeps
 * each feature's own material - its tool - so a pattern / mirror can copy one feature or the whole body; built here on the
 * vendored OpenCascade) + the 3D bar (⊞ Pattern / ⇋ Mirror, the Of field, the Spacing arrow) and the press hook that lets a
 * 3D handle off the body win over the Move tool's "click on nothing" and the box handles. The real run: scripts/test-ie314800-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), B3 = require(path.join(ROOT, "static", "body3d.js"));
const rd = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const BS = rd("ext/imageeditdock/pcbodyshape.js"), OC = rd("static/body3docc.js"), SH = rd("ext/imageeditdock/pcselhl.js"), HD = rd("ext/imageeditdock/pchandles.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const done = () => { console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0); };
(async () => {
  check("FEATURES has pattern and mirror", B3.FEATURES.includes("pattern") && B3.FEATURES.includes("mirror"), B3.FEATURES);
  const p0 = B3.normFeature({ type: "pattern" }), p1 = B3.normFeature({ type: "pattern", of: "f1", kind: "circ", count: 6, center: [1, "2", 3], axis: "y" }), m0 = B3.normFeature({ type: "mirror" }), m1 = B3.normFeature({ type: "mirror", axis: "face", n: [1, 0, 0], o: [10, 0, 0] });
  check("normFeature pattern: defaults (the whole body, Rectangular along X, 3 × 20, rows 1, round Z 360°); its values kept (centre numbers)",
    p0.of === null && p0.kind === "rect" && p0.dir === "x" && p0.count === "3" && p0.spacing === "20" && p0.count2 === "1" && p0.axis === "z" && p0.angle === "360"
    && p1.of === "f1" && p1.kind === "circ" && p1.count === "6" && JSON.stringify(p1.center) === "[1,2,3]" && p1.axis === "y", { p0, p1 });
  check("normFeature mirror: default Across X; across a face keeps its normal + point", m0.of === null && m0.axis === "x" && m1.axis === "face" && JSON.stringify(m1.n) === "[1,0,0]" && JSON.stringify(m1.o) === "[10,0,0]", { m0, m1 });
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (!fs.existsSync(path.join(VEND, "replicad_single.wasm"))) { check("static/vendor/replicad/ is there", false); return done(); }
  const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
  R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R;
  const O = require(path.join(ROOT, "static", "body3docc.js"));
  const sq = (x0, y0, x1, y1) => [{ k: "L", a: [x0, y0], b: [x1, y0] }, { k: "L", a: [x1, y0], b: [x1, y1] }, { k: "L", a: [x1, y1], b: [x0, y1] }, { k: "L", a: [x0, y1], b: [x0, y0] }];
  const sk = { from: "shape", shapeProfiles: [{ outer: sq(0, 0, 100, 60), holes: [], area: 6000 }], shapeAxes: {}, box: { x: 0, y: 0, w: 100, h: 60 } };
  const run = (feats) => { const body = B3.newBody({ features: feats.map((x, i) => B3.normFeature(Object.assign({ id: "f" + i }, x))) }); const pl = B3.plan(body, () => sk); const r = O.buildWith(R, pl.job); return { vol: r.body ? Math.round(R.measureVolume(r.body)) : null, warn: r.warnings.map((w) => w.msg) }; };
  const ex = { type: "extrude", sketch: "s", dist: "40", mode: "new" }, pocket = { type: "offsetface", ref: { p: [50, 30, 40], n: [0, 0, 1] }, inset: "25", depth: "-10" };
  let r = run([ex, pocket]);
  check("the plate 100 × 60 × 40 with an Offset pocket (50 × 10, 10 deep) = 235000", r.vol === 235000 && !r.warn.length, r);
  r = run([ex, pocket, { type: "pattern", of: "f1", kind: "rect", dir: "y", count: "3", spacing: "12" }]);
  check("Pattern OF the pocket: 3 along Y, 12 apart = 3 pockets (225000) - the pocket's own material copied and cut", r.vol === 225000 && !r.warn.length, r);
  r = run([ex, pocket, { type: "pattern", of: "f1", kind: "rect", dir: "y", count: "2", spacing: "12", dir2: "x", count2: "2", spacing2: "-20" }]);
  check("a grid: 2 along Y × 2 rows along X −20 (the rows overlap: 70 × 10 × 10 a row) = 226000", r.vol === 226000 && !r.warn.length, r);
  r = run([ex, { type: "pattern", kind: "rect", dir: "x", count: "3", spacing: "150" }]);
  check("Pattern the whole body: 3 along X, 150 apart = 3 plates (720000)", r.vol === 720000 && !r.warn.length, r);
  r = run([ex, { type: "pattern", kind: "rect", dir: "x", count: "2", spacing: "150", dir2: "y", count2: "2", spacing2: "100" }]);
  check("the whole body 2 × 2 = 4 plates (960000)", r.vol === 960000 && !r.warn.length, r);
  r = run([ex, { type: "pattern", kind: "circ", axis: "z", count: "4", angle: "360", center: [200, 30, 0] }]);
  check("Circular: the whole body 4 round Z through (200, 30) - apart = 960000", r.vol === 960000 && !r.warn.length, r);
  r = run([ex, { type: "mirror", axis: "x", o: [150, 0, 0] }]);
  check("Mirror the whole body across X at 150 = 2 plates (480000)", r.vol === 480000 && !r.warn.length, r);
  r = run([ex, { type: "offsetface", ref: { p: [50, 30, 40], n: [0, 0, 1] }, inset: "10", depth: "-5" }, { type: "mirror", of: "f1", axis: "z", o: [0, 0, 20] }]);
  check("Mirror OF a pocket (80 × 40 × 5) across Z at 20 = the same pocket in the bottom (240000 − 2 · 16000 = 208000)", r.vol === 208000 && !r.warn.length, r);
  r = run([ex, { type: "fillet", radius: "4" }, { type: "pattern", of: "f1", kind: "rect", count: "2", spacing: "10" }]);
  check("Pattern OF a fillet = a warning (it has no material of its own), the body as it was", r.warn.length === 1 && /no material of its own/.test(r.warn[0]), r);
  check("body3docc: each feature's own material kept (tools) - extrude / revolve / loft / sweep, combine, push face, an offset with a depth; a pattern / mirror applies each copy the way its source did (join / cut)",
    /const applyTool = \(body, c, mode\) =>/.test(OC) && /const own = src\.t, lot = \{ mode: src\.mode \}/.test(OC) && /src\.t\.clone\(\)\.mirror\(op\.n, op\.o\)/.test(OC) && /src\.t\.clone\(\)\.rotate\(x\.deg, x\.c, x\.ax\)/.test(OC));
  check("the 3D bar: ⊞ Pattern / ⇋ Mirror (Of = the feature in the bar when it makes material, else the whole body; a picked face = Across that face), the fields, the Spacing arrow on the last copy",
    /"pc3dPattern"/.test(BS) && /"pc3dMirror"/.test(BS) && /function addPattern\(L, type\)/.test(BS) && /const MAKES = /.test(BS) && /function patternArrow\(/.test(BS) && /k: "spacing", word: "Spacing"/.test(BS));
  check("a press on a 3D handle (arrow, arc, size, grab ring) - E.bar3d.wants - is the bar's: the Move tool's 'click on nothing' (pcselhl) and the box handles (pchandles) leave it",
    /const wants = \(p, z\) =>/.test(BS) && /wants: \(e\) => \{ try \{ return wants\(E\.pos\(e\), S\.zoom \|\| 1\);/.test(BS) && /E\.bar3d && E\.bar3d\.wants && E\.bar3d\.wants\(e\)\) return;/.test(SH) && /E\.bar3d && E\.bar3d\.wants && E\.bar3d\.wants\(e\)\) return;/.test(HD));
  check("no debug left in the handle press", !/__dbg/.test(BS));
  done();
})().catch((e) => { fail++; console.log("FAIL: threw " + (e.stack || e.message)); done(); });
