#!/usr/bin/env node
/* bitGen Studio 3.325.0: ⌐ SHEET METAL I - FLANGES (FUSION-GAP 12): Body3D sheetOf / normFeature("flange") / plan (the rules on the body:
 * body.sheet {t, r, k}) and the OpenCascade op (static/body3docc.js flangeGeom / flangeSection / flangeOn) on a real 100 × 60 × 2 mm plate:
 * the volume (plate + the bend's quarter ring + the wall), the box (up / down / 45°), a flange on a flange, the wide face refused.
 * The real run: scripts/test-pp332500-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), B = require(path.join(ROOT, "static", "body3d.js")), O = require(path.join(ROOT, "static", "body3docc.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const near = (a, b, tol) => Math.abs(a - b) <= (tol == null ? 1e-6 : tol);
(async () => {
  check("sheetOf: thickness, the bend radius (blank = the thickness), K-factor (blank = 0.44); not sheet metal = null",
    JSON.stringify(B.sheetOf({ sheet: { t: 2, r: 3, k: 0.4 } })) === '{"t":2,"r":3,"k":0.4,"len":"wall"}' && JSON.stringify(B.sheetOf({ sheet: { t: 1.5 } })) === '{"t":1.5,"r":1.5,"k":0.44,"len":"wall"}' /* 3.355.0: + len */ && B.sheetOf({}) === null && B.sheetOf({ sheet: { t: 0 } }) === null);
  const f = B.normFeature({ type: "flange", refs: [{ p: [1, 2, 3], n: [1, 0, 0] }] });
  check("normFeature flange: 20 mm, 90°, the rule's radius (blank), bent up; its picked sides kept", f && f.length === "20" && f.angle === "90" && f.radius === "" && f.side === "up" && f.refs.length === 1 && B.FEATURES.includes("flange"));
  const sk = { outer: [{ k: "L", a: [0, 0], b: [100, 0] }, { k: "L", a: [100, 0], b: [100, 60] }, { k: "L", a: [100, 60], b: [0, 60] }, { k: "L", a: [0, 60], b: [0, 0] }], holes: [] };
  const base = { op: "extrude", id: "b", z: 0, dist: 2, dir: "one", mode: "new", profiles: [sk] };
  // plan: a body with its rules -> the op; without them -> an error
  const body = { params: [], sheet: { t: 2, r: 2, k: 0.44 }, features: [B.normFeature({ type: "flange", id: "fl", refs: [{ p: [100, 30, 1], n: [1, 0, 0] }], length: "20" })] };
  const pl = (() => { try { return B.plan(Object.assign({}, body, { features: [{ type: "extrude", id: "e", sketch: "s", profiles: "all", dist: "2", dir: "one", mode: "new", name: "E" }].concat(body.features) }), () => ({ shapeProfiles: [sk] })); } catch (e) { return { err: e.message }; } })();
  const fop = pl.job && pl.job.ops.find((o) => o.op === "flange");
  check("plan: the flange op takes the sheet's thickness / K and the rule's radius", fop && fop.thick === 2 && fop.radius === 2 && fop.length === 20 && fop.angle === 90 && fop.up === true && fop.k === 0.44, pl.errors || pl.err || fop);
  const pl2 = B.plan(Object.assign({}, body, { sheet: undefined, features: [{ type: "extrude", id: "e", sketch: "s", profiles: "all", dist: "2", dir: "one", mode: "new", name: "E" }].concat(body.features) }), () => ({ shapeProfiles: [sk] }));
  check("…not sheet metal: an error that says so", (pl2.errors || []).some((e) => /sheet metal/.test(e.msg)), pl2.errors);
  const S = O.flangeSection(2, 2, 90, 20);
  check("the section (t 2, r 2, 90°, 20): the outer arc (0,0) → (4,4), the inner (0,2) → (2,4), the wall up to y 24", S.A1.map((v) => Math.round(v * 1e6) / 1e6).join() === "4,4" && S.B1.map((v) => Math.round(v * 1e6) / 1e6).join() === "2,4" && near(S.A2[1], 24) && near(S.B2[0], 2) && near(S.A2[0], 4));

  const SH = require(path.join(ROOT, "ext", "pushpulldock", "ppsheet.js"));
  const so = (feats, sheet) => ({ name: "Plate", body: Object.assign({ features: feats }, sheet ? { sheet } : {}) });
  check("ppsheet: rulesOf (blank radius = the thickness), canBe (a one-way ⬆ Extrude first, else why not), firstRules (a thin base keeps its thickness, a thick one 1.5 mm)",
    JSON.stringify(SH.rulesOf(so([], { t: 2 }))) === '{"t":2,"r":2,"k":0.44}' && SH.rulesOf(so([])) === null && SH.canBe(so([{ type: "extrude", dir: "one", dist: "2" }])) === "" &&
    /starts from a flat face/.test(SH.canBe(so([{ type: "revolve" }]))) && /starts from a flat face/.test(SH.canBe(so([{ type: "extrude", dir: "sym" }]))) &&
    SH.firstRules(so([{ type: "extrude", dist: "3" }])).t === 3 && SH.firstRules(so([{ type: "extrude", dist: "40" }])).t === 1.5);
  check("ppsheet: a new flange's values (the picks' refs, 20 mm, 90°, the rule's radius, up) and its timeline label",
    JSON.stringify(SH.defaults(null, [{ ref: { p: [1, 2, 3], n: [1, 0, 0] } }])) === '{"refs":[{"p":[1,2,3],"n":[1,0,0]}],"length":"20","angle":"90","radius":"","side":"up"}' &&
    SH.label({ name: "Flange 1", length: "20", angle: "90", side: "down", radius: "3", refs: [{}, {}] }) === "⌐ Flange 1 - 20 mm at 90° down, r 3 mm (2 sides)");
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (!fs.existsSync(path.join(VEND, "replicad_single.wasm"))) { check("static/vendor/replicad/ is there", false); console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(1); }
  const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
  R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") }));
  const run = (ops) => { const r = O.buildWith(R, { ops }); const bb = r.body ? r.body.boundingBox.bounds : null; return { v: r.body ? R.measureVolume(r.body) : 0, bb, w: r.warnings, body: r.body }; };
  const fl = (o) => Object.assign({ op: "flange", id: "fl", refs: [{ p: [100, 30, 1], n: [1, 0, 0] }], length: 20, angle: 90, radius: 2, thick: 2, k: 0.44, up: true }, o);
  const ring = (deg) => (deg * Math.PI / 180) / 2 * (16 - 4) * 60, plate = 12000, wall = 20 * 2 * 60;
  const a = run([base, fl()]);
  check("⌐ 90° up on the +x side: volume = plate + the bend's quarter ring + the wall; the box: x to 104 (r + t past the side), z to 24 (t + r + 20)",
    near(a.v, plate + ring(90) + wall, 0.5) && near(a.bb[1][0], 104, 1e-3) && near(a.bb[1][2], 24, 1e-3) && near(a.bb[0][2], 0, 1e-3), { v: a.v, want: plate + ring(90) + wall, bb: a.bb, w: a.w });
  const d = run([base, fl({ up: false })]);
  check("…bent down: z down to -22 (−r − 20 below the bottom), the same volume", near(d.v, plate + ring(90) + wall, 0.5) && near(d.bb[0][2], -22, 1e-3) && near(d.bb[1][2], 2, 1e-3), { v: d.v, bb: d.bb });
  const h = run([base, fl({ angle: 45 })]), want45x = 100 + 4 * Math.sin(Math.PI / 4) + 20 * Math.cos(Math.PI / 4) + 2 * Math.sin(Math.PI / 4) * 0;
  check("…45°: the quarter ring's half, the wall leaning out", near(h.v, plate + ring(45) + wall, 0.5) && h.bb[1][0] > 100 + 14 && h.bb[1][2] > 15 && h.bb[1][2] < 22, { v: h.v, bb: h.bb });
  const two = run([base, fl(), fl({ id: "fl2", refs: [{ p: [102, 30, 24], n: [0, 0, 1] }], length: 10 })]);
  check("a flange on the flange's end (its thin top): bent again, the volume adds up", near(two.v, plate + ring(90) * 2 + wall + 10 * 2 * 60, 1) && two.bb[1][0] > 110, { v: two.v, bb: two.bb, w: two.w });
  const both = run([base, Object.assign(fl(), { refs: [{ p: [100, 30, 1], n: [1, 0, 0] }, { p: [0, 30, 1], n: [-1, 0, 0] }] })]);
  check("two sides in one flange: both bent (the box from -4 to 104)", near(both.v, plate + 2 * (ring(90) + wall), 1) && near(both.bb[0][0], -4, 1e-3) && near(both.bb[1][0], 104, 1e-3), { v: both.v, bb: both.bb });
  const wide = run([base, fl({ refs: [{ p: [50, 30, 2], n: [0, 0, 1] }] })]);
  check("the wide top face picked: refused - pick the sheet's thin side", (wide.w || []).some((w) => /thin side/.test(typeof w === "string" ? w : w.msg || JSON.stringify(w))), wide.w);
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL: threw " + (e.stack || e)); console.log("\nRESULT: " + pass + " passed, " + (fail + 1) + " failed"); process.exit(1); });
