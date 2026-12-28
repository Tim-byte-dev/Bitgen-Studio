#!/usr/bin/env node
/* 3.556.0 - Tim (26 Dec): "can you add an a310 as well but this time use only sketcher tools ... this will also prove that the sketcher
 * tools are working". Building it showed that ⊕ Combine ▸ Intersect left out 26 of 49 cabin windows: OpenCascade answers "nothing in
 * common" where an upright flat face meets a lofted surface along one of its own lines. static/body3docc.js sureBool holds such an answer
 * against points that lie in both and does it again a hair turned. Real OpenCascade (static/vendor/replicad/). */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const done = () => { console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); };
(async () => {
  try {
    const VEND = path.join(ROOT, "static", "vendor", "replicad");
    if (!fs.existsSync(path.join(VEND, "replicad_single.wasm"))) { check("static/vendor/replicad/ is there", false); return done(); }
    const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
    R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R;
    const O = require(path.join(ROOT, "static", "body3docc.js")), vol = (s) => (s ? Math.abs(R.measureVolume(s)) : 0);
    /* a fuselage as drawn: circles along Z (mm), lofted */
    const C = [[0, 4.45, .15], [.35, 4.43, .5], [1.11, 4.4, .95], [2.23, 4.625, 1.615], [3.34, 4.705, 2.035], [5.57, 4.705, 2.535], [7.8, 4.735, 2.745], [9.5, 4.73, 2.82], [13.2, 4.73, 2.82], [17, 4.73, 2.82], [20.8, 4.73, 2.82], [24.5, 4.73, 2.82], [27.8, 4.82, 2.73], [30.07, 4.955, 2.63], [34.5, 5.4, 2.13], [39, 6.07, 1.45], [43.4, 6.7, .72], [45.13, 6.95, .3]];
    const loft = { op: "loft", id: "l", sections: C.map(([x, z, r]) => ({ outer: [{ k: "C", c: [0, z * 1000], r: r * 1000 }], z: x * 1000 })) };
    const skin = O.buildWith(R, { v: 1, ops: [loft] }).body;
    check("the fuselage lofts (18 circles, 45 m)", vol(skin) > 7e11 && vol(skin) < 1.1e12, vol(skin));
    const mid = O.buildWith(R, { v: 1, ops: [loft] }).body.boundingBox.bounds;
    check("its straight part stays straight: 5.64 m across, not bulged (four circles in it)", mid[1][0] - mid[0][0] < 5720, mid);
    const bar = (x) => R.makeBox([-3500, 5450, x], [3500, 5790, x + 260]), xs = [7020, 17460, 24250, 27900, 31560];
    const plain = xs.map((x) => { try { return vol(bar(x).intersect(skin.clone())); } catch (e) { return 0; } });
    console.log("      OpenCascade alone (10^6 mm3): " + plain.map((v) => (v / 1e6).toFixed(0)).join(", "));
    const sure = xs.map((x) => vol(O.sureBool(R, bar(x), skin, "intersect")));
    const want = (x) => { let i = 0; while (C[i + 1][0] * 1000 < x + 130) i++; const t = (x + 130 - C[i][0] * 1000) / ((C[i + 1][0] - C[i][0]) * 1000), z = (C[i][1] + (C[i + 1][1] - C[i][1]) * t) * 1000, r = (C[i][2] + (C[i + 1][2] - C[i][2]) * t) * 1000; return 2 * Math.sqrt(r * r - (5620 - z) ** 2) * 340 * 260; };
    check("each window bar cut to the skin has its volume (within 3.5 % of a sum by hand)", sure.every((v, i) => Math.abs(v / want(xs[i]) - 1) < 0.035), sure.map((v, i) => [Math.round(v / 1e6), Math.round(want(xs[i]) / 1e6)]));
    const all = O.sureBool(R, R.makeCompound(xs.map(bar)), skin, "intersect");
    check("... and all of them in one Combine: five pieces, the sum of the five", all.solids.length === 5 && Math.abs(vol(all) / sure.reduce((a, b) => a + b, 0) - 1) < 1e-6, [all.solids.length, vol(all)]);
    const cut = xs.map((x) => vol(O.sureBool(R, bar(x), skin, "cut")));
    check("Cut: what is left is the two ends outside the skin", cut.every((v, i) => Math.abs((v + sure[i]) / (7000 * 340 * 260) - 1) < 0.01), cut.map((v) => Math.round(v / 1e6)));
    /* answers that really are "nothing" stay so */
    const box = R.makeBox([0, 0, 0], [100, 100, 100]);
    check("two boxes apart: Intersect = nothing, Cut = as it was", vol(O.sureBool(R, box.clone(), R.makeBox([200, 0, 0], [300, 100, 100]), "intersect")) === 0 && Math.abs(vol(O.sureBool(R, box.clone(), R.makeBox([200, 0, 0], [300, 100, 100]), "cut")) - 1e6) < 1);
    const ring = R.makeCylinder(100, 50).cut(R.makeCylinder(60, 50)), pin = R.makeCylinder(20, 50);
    check("a pin in a ring's hole (their boxes overlap, they do not touch): Intersect = nothing, Cut = as it was", vol(O.sureBool(R, ring.clone(), pin.clone(), "intersect")) < 1e-3 && Math.abs(vol(O.sureBool(R, ring.clone(), pin, "cut")) / vol(ring) - 1) < 1e-9);
    check("a plain cut is exact (a quarter off a cube)", Math.abs(vol(O.sureBool(R, box.clone(), R.makeBox([50, 50, -10], [200, 200, 200]), "cut")) - 750000) < 1e-3);
    /* the drawing's fineness */
    const wheel = R.makeCylinder(580, 400).fillet(116), eight = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => wheel.clone().translate([1400 * i, 0, 0])).reduce((a, b) => a.fuse(b));
    check("a tool that needs no help is not touched", !O.sureBool(R, box.clone(), R.makeBox([50, 50, -10], [200, 200, 200]), "cut").fixedBool);
    { // the triangles are given back
      require("v8").setFlagsFromString("--expose-gc"); const gc = require("vm").runInNewContext("gc"), n0 = () => { gc(); gc(); return process.memoryUsage().rss / 1e6; };   // Node's own litter swept up first: it failed once on GitHub for that
      let mid1 = 0; for (let i = 0; i < 34; i++) { const b = O.buildWith(R, { v: 1, ops: [loft] }).body; O.meshOf(b, 5, 0.1, 0); O.unmesh(R, b); if (i === 5) mid1 = n0(); }
      const T = R.getOC().BRepTools; check("a meshed solid gives its triangles back (it grew 4 MB a build)", !!T && typeof T.Clean === "function" && n0() - mid1 < 60, [mid1, n0()]);
    }
    check("(eight filleted tyres are eight solids)", eight.solids.length === 8, eight.solids.length);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  done();
})();
