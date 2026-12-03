#!/usr/bin/env node
/* bitGen Studio 3.151.0 - ⊙ HOLE (Fusion's): body3d "hole" {pts [{p, n}], kind simple | cbore | csink, dia, depth | thru, cbDia,
 * cbDepth, csDia, csAngle, tip flat | drill} -> body3docc holeTool (one revolved profile a point, ONE cut; its tool kept so
 * ⊞ Pattern / ⇋ Mirror of a hole work) - built here on the vendored OpenCascade; + the 3D bar (⊙ Hole at the picked spot - the
 * click point carried onto the face / plane, its fields, its depth arrow). The real run: scripts/test-ie315100-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), B3 = require(path.join(ROOT, "static", "body3d.js"));
const BS = fs.readFileSync(path.join(ROOT, "ext/imageeditdock/pcbodyshape.js"), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const done = () => { console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0); };
(async () => {
  const h0 = B3.normFeature({ type: "hole", pts: [{ p: [1, "2", 3], n: [0, 0, 1] }, null] });
  check("normFeature hole: Simple ⌀6, 10 deep, not through, flat bottom; bore ⌀11 × 4, sink ⌀12 at 90°; the points kept (numbers; junk dropped)",
    B3.FEATURES.includes("hole") && h0.kind === "simple" && h0.dia === "6" && h0.depth === "10" && h0.thru === false && h0.tip === "flat" && h0.cbDia === "11" && h0.cbDepth === "4" && h0.csDia === "12" && h0.csAngle === "90" && JSON.stringify(h0.pts) === '[{"p":[1,2,3],"n":[0,0,1]}]', h0);
  const sq = (x0, y0, x1, y1) => [{ k: "L", a: [x0, y0], b: [x1, y0] }, { k: "L", a: [x1, y0], b: [x1, y1] }, { k: "L", a: [x1, y1], b: [x0, y1] }, { k: "L", a: [x0, y1], b: [x0, y0] }];
  const sk = { from: "shape", shapeProfiles: [{ outer: sq(0, 0, 100, 60), holes: [], area: 6000 }], shapeAxes: {}, box: { x: 0, y: 0, w: 100, h: 60 } };
  const body = (feats) => B3.newBody({ features: feats.map((x, i) => B3.normFeature(Object.assign({ id: "f" + i }, x))) });
  const ex = { type: "extrude", sketch: "s", dist: "40", mode: "new" }, top = { p: [50, 30, 40], n: [0, 0, 1] };
  const errs = (f) => B3.plan(body([ex, f]), () => sk).errors.map((e) => e.msg);
  const e = [errs({ type: "hole" }), errs({ type: "hole", pts: [top], dia: "0" }), errs({ type: "hole", pts: [top], depth: "0" }), errs({ type: "hole", pts: [top], kind: "cbore", cbDia: "5" }), errs({ type: "hole", pts: [top], kind: "cbore", cbDepth: "20" }), errs({ type: "hole", pts: [top], kind: "csink", csAngle: "180" })];
  check("plan errors: no point / ⌀ 0 / depth 0 / a bore narrower than the hole / a bore deeper than it / a sink angle of 180", e.every((x) => x.length === 1) && /no point/.test(e[0]) && /diameter/.test(e[1]) && /depth/.test(e[2]) && /bore must be wider/.test(e[3]) && /bore depth/.test(e[4]) && /angle/.test(e[5]), e);
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (!fs.existsSync(path.join(VEND, "replicad_single.wasm"))) { check("static/vendor/replicad/ is there", false); return done(); }
  const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
  R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R;
  const O = require(path.join(ROOT, "static", "body3docc.js"));
  const run = (feats) => { const p = B3.plan(body(feats), () => sk), r = O.buildWith(R, p.job); return { gone: r.body ? +(240000 - R.measureVolume(r.body)).toFixed(1) : null, warn: r.warnings.map((w) => w.msg), err: p.errors.map((x) => x.msg) }; };
  const PI = Math.PI, near = (r, v) => Math.abs(r.gone - v) < 0.5 && !r.warn.length && !r.err.length;
  let r = run([ex, { type: "hole", pts: [top], dia: "10", depth: "15" }]);
  check("Simple ⌀10 × 15 in the top = π·25·15 (" + (PI * 375).toFixed(1) + ") gone", near(r, PI * 375), r);
  r = run([ex, { type: "hole", pts: [top], dia: "10", thru: true }]);
  check("Through all = right through the 40 plate: π·25·40", near(r, PI * 1000), r);
  r = run([ex, { type: "hole", pts: [top], dia: "10", depth: "15", tip: "drill" }]);
  check("a 118° drill point: + the cone (h = 5 / tan 59°)", near(r, PI * 375 + (PI * 25 * (5 / Math.tan((59 * PI) / 180))) / 3), r);
  r = run([ex, { type: "hole", pts: [top], kind: "cbore", dia: "10", depth: "15", cbDia: "18", cbDepth: "5" }]);
  check("Counterbore ⌀18 × 5 over ⌀10 × 15: π·81·5 + π·25·10", near(r, PI * 405 + PI * 250), r);
  r = run([ex, { type: "hole", pts: [top], kind: "csink", dia: "10", depth: "15", csDia: "20", csAngle: "90" }]);
  check("Countersink ⌀20 at 90°: a cone 10 -> 5 over 5, then ⌀10 to 15", near(r, (PI * 5 * (100 + 50 + 25)) / 3 + PI * 250), r);
  r = run([ex, { type: "hole", pts: [top, { p: [100, 30, 20], n: [1, 0, 0] }], dia: "10", depth: "15" }]);
  check("two points (the top + the right side, its own normal): two holes in ONE feature", near(r, 2 * PI * 375), r);
  r = run([ex, { type: "hole", pts: [top, { p: [53, 30, 40], n: [0, 0, 1] }], dia: "10", depth: "15" }]);
  check("two holes that overlap (3 apart) are fused first - the cut is right (two discs' union × 15)", Math.abs(r.gone - 15 * (2 * PI * 25 - (2 * 25 * Math.acos(0.3) - 1.5 * Math.sqrt(100 - 9)))) < 0.5 && !r.warn.length, r);
  r = run([ex, { type: "hole", pts: [{ p: [20, 30, 40], n: [0, 0, 1] }], dia: "10", depth: "15" }, { type: "pattern", of: "f1", kind: "rect", dir: "x", count: "3", spacing: "25" }]);
  check("⊞ Pattern OF a hole: 3 holes", near(r, 3 * PI * 375), r);
  r = run([ex, { type: "hole", pts: [{ p: [20, 30, 40], n: [0, 0, 1] }], dia: "10", depth: "15" }, { type: "mirror", of: "f1", axis: "x", o: [50, 30, 20] }]);
  check("⇋ Mirror OF a hole across the middle: 2 holes", near(r, 2 * PI * 375), r);
  check("3D bar: ⊙ Hole (#pc3dHole) at each picked face / plane spot - the click point (pick.at) carried onto the face's plane (canvasToFace); the fields; its depth arrow",
    /"pc3dHole"/.test(BS) && /function addHole\(L\)/.test(BS) && /canvasToFace\(L, b0, pk\.at/.test(BS) && /hole: \[\["kind", ""/.test(BS) && /one\.type === "hole"/.test(BS));
  done();
})().catch((e) => { fail++; console.log("FAIL: threw " + (e.stack || e.message)); done(); });
