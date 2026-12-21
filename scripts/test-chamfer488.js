#!/usr/bin/env node
/* 3.488.0 - Tim (21 Dec): "when user selects an edge and presses f, go into fillet mode, if use presses c go in chamfer mode, shift+c will be
 * equal distance chamfer". C = a chamfer with TWO distances (static/body3d.js dist2 / flip -> static/body3docc.js twoDistChamfer -
 * OpenCascade's two-distance chamfer, each edge measured from one face); Shift+C = one distance (as before). Real OpenCascade
 * (static/vendor/replicad/, as test-body372 does): a 100 x 60 x 40 box, its top front edge. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), B3 = require(path.join(ROOT, "static", "body3d.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const done = () => { console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); };
(async () => {
  try {
    const VEND = path.join(ROOT, "static", "vendor", "replicad");
    if (!fs.existsSync(path.join(VEND, "replicad_single.wasm"))) { check("static/vendor/replicad/ is there", false); return done(); }
    const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
    R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R;
    const O = require(path.join(ROOT, "static", "body3docc.js"));
    const sq = (x0, y0, x1, y1) => [{ k: "L", a: [x0, y0], b: [x1, y0] }, { k: "L", a: [x1, y0], b: [x1, y1] }, { k: "L", a: [x1, y1], b: [x0, y1] }, { k: "L", a: [x0, y1], b: [x0, y0] }];
    const sk = { from: "shape", shapeProfiles: [{ outer: sq(0, 0, 100, 60), holes: [], area: 6000 }], shapeAxes: {}, box: { x: 0, y: 0, w: 100, h: 60 } };
    const topArea = (b) => { const f = b.faces.find((x) => { const n = x.normalAt(); return (Array.isArray(n) ? n[2] : n.z) > 0.99; }); return f ? Math.round(R.measureArea(f)) : null; };
    const run = (feats) => { const body = B3.newBody({ features: feats.map((x, i) => B3.normFeature(Object.assign({ id: "f" + i }, x))) }); const pl = B3.plan(body, () => sk);
      if (pl.errors && pl.errors.length) return { err: pl.errors };
      const r = O.buildWith(R, pl.job); return { vol: r.body ? Math.round(R.measureVolume(r.body)) : null, top: r.body ? topArea(r.body) : null, warn: (r.warn || []).concat(r.warnings || []).map((w) => w.msg || w) }; };
    const ex = { type: "extrude", sketch: "s", dist: "40", mode: "new" }, edge = { edges: "picked", refs: [{ p: [50, 0, 40] }] };
    let r = run([ex, Object.assign({ type: "chamfer", dist: "6" }, edge)]);
    check("Shift+C (one distance 6): 240000 - ½·6·6·100 = 238200 mm³; the top face loses 6 mm (5400 mm²)", r.vol === 238200 && r.top === 5400, r);
    r = run([ex, Object.assign({ type: "chamfer", dist: "6", dist2: "12" }, edge)]);
    check("C (two distances 6 / 12): 240000 - ½·6·12·100 = 236400 mm³; 6 along the top face (5400 mm² left), 12 down the side", r.vol === 236400 && r.top === 5400, r);
    r = run([ex, Object.assign({ type: "chamfer", dist: "6", dist2: "12", flip: true }, edge)]);
    check("⇄ the sides swapped: the same volume, 12 along the top face now (4800 mm²)", r.vol === 236400 && r.top === 4800, r);
    r = run([ex, Object.assign({ type: "chamfer", dist: "6", dist2: "6" }, edge)]);
    check("two equal distances = the plain chamfer (238200)", r.vol === 238200, r);
    const f = B3.normFeature({ id: "x", type: "chamfer", dist: "6", dist2: "12", flip: 1, edges: "picked", refs: [{ p: [1, 2, 3] }] }), g = B3.normFeature({ id: "y", type: "chamfer", dist: "6" });
    check("the feature keeps dist2 + flip (one distance: neither)", f.dist2 === "12" && f.flip === true && !("dist2" in g) && !("flip" in g), { f, g });
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  done();
})();
