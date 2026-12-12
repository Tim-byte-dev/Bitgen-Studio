#!/usr/bin/env node
/* bitGen Studio 3.326.0: ⌐ FOLD ALONG A DRAWN SEAM (sheet metal, card, paper) - Tim: "can we put a cuts and seams on sheetmetal part using
 * our drawing tools to cut or perforate the metal. fold along a seam interactively or to a specified angle, fold the edges?" + "this can be
 * used for cardboard too to make boxes" + "and maybe even origami?". static/body3d.js (the surface sketch's use "fold": normFeature, plan
 * -> op.fold), static/body3docc.js foldFrame / foldOn on real OpenCascade sheets (the volume and box against hand-worked numbers; up /
 * down / 180° / the other side / 45°; a BOX folded from a cross-shaped card net; a diagonal origami crease), ppsheet.js presets. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), B = require(path.join(ROOT, "static", "body3d.js")), O = require(path.join(ROOT, "static", "body3docc.js")), SH = require(path.join(ROOT, "ext", "pushpulldock", "ppsheet.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const near = (a, b, tol) => Math.abs(a - b) <= (tol == null ? 1e-3 : tol);
(async () => {
  const f = B.normFeature({ type: "surfsketch", use: "fold", sketch: "s", at: { o: [0, 0, 2], x: [1, 0, 0], n: [0, 0, 1] } }), g = B.normFeature({ type: "surfsketch", use: "cut", sketch: "s" });
  check("normFeature: a surface sketch's use fold - 90°, the rule's radius (blank), up, this side; other uses as before", f.use === "fold" && f.angle === "90" && f.radius === "" && f.side === "up" && f.flip === false && g.use === "cut" && g.angle === undefined);
  const line = { shapePaths: [[[20, -40], [20, 40]]], shapeProfiles: [] }, ext = { type: "extrude", id: "e", sketch: "p", profiles: "all", dist: "2", dir: "one", mode: "new", name: "E" };
  const plate = { shapeProfiles: [{ outer: [{ k: "L", a: [0, 0], b: [100, 0] }, { k: "L", a: [100, 0], b: [100, 60] }, { k: "L", a: [100, 60], b: [0, 60] }, { k: "L", a: [0, 60], b: [0, 0] }], holes: [] }] };
  const fold = B.normFeature({ type: "surfsketch", id: "fd", use: "fold", sketch: "l", at: { o: [50, 30, 2], x: [1, 0, 0], n: [0, 0, 1] }, angle: "60", side: "down", flip: true });
  const P = B.plan({ params: [], sheet: { t: 2, r: 2, k: 0.44 }, features: [ext, fold] }, (id) => (id === "l" ? line : plate)), op = P.job && P.job.ops.find((o) => o.op === "surfsketch");
  check("plan: the fold takes the sheet's thickness / K / rule radius; its line in the plane", op && op.use === "fold" && op.fold.angle === 60 && op.fold.radius === 2 && op.fold.thick === 2 && op.fold.k === 0.44 && op.fold.up === false && op.fold.flip === true && op.paths[0].length === 2, P.errors || op);
  const P2 = B.plan({ params: [], features: [ext, fold] }, (id) => (id === "l" ? line : plate));
  check("…not sheet metal: says so (card and paper too)", (P2.errors || []).some((e) => /sheet metal/.test(e.msg)), P2.errors);
  check("the fold's timeline words", SH.foldLabel({ name: "Fold 1", angle: "90", side: "up" }) === "⌐ Fold 1 - 90° up (valley)" && SH.foldLabel({ name: "Fold 2", angle: "180", side: "down", flip: true, radius: "0.1" }) === "⌐ Fold 2 - 180° down (mountain), r 0.1 mm, the other side");
  check("presets: steel, aluminium, thin steel, corrugated cardboard 3 mm, card 0.5 mm, paper (origami) 0.2 mm - cardboard and paper fold tight", SH.PRESETS.map((x) => x[0]).join() === "steel,alu,thin,cardboard,card,paper" && SH.PRESETS.find((x) => x[0] === "paper")[2].t === 0.2 && SH.PRESETS.find((x) => x[0] === "cardboard")[2].r < 3);

  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (!fs.existsSync(path.join(VEND, "replicad_single.wasm"))) { check("static/vendor/replicad/ is there", false); console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(1); }
  const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
  R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") }));
  const rect = (x0, y0, x1, y1) => [{ k: "L", a: [x0, y0], b: [x1, y0] }, { k: "L", a: [x1, y0], b: [x1, y1] }, { k: "L", a: [x1, y1], b: [x0, y1] }, { k: "L", a: [x0, y1], b: [x0, y0] }];
  const base = { op: "extrude", id: "b", z: 0, dist: 2, dir: "one", mode: "new", profiles: [{ outer: rect(0, 0, 100, 60), holes: [] }] };
  const fo = (o, at, paths) => ({ op: "surfsketch", id: "f" + Math.random(), use: "fold", at: at || { o: [50, 30, 2], x: [1, 0, 0], n: [0, 0, 1] }, paths: paths || [[[20, -40], [20, 40]]], profiles: [], fold: Object.assign({ angle: 90, radius: 2, thick: 2, k: 0.44, up: true, flip: true }, o) });
  const run = (ops) => { const r = O.buildWith(R, { ops }); return { v: r.body ? R.measureVolume(r.body) : 0, bb: r.body ? r.body.boundingBox.bounds.map((p) => p.map((x) => +x.toFixed(3))) : null, w: r.warnings }; };
  const BA = Math.PI / 2 * (2 + 0.44 * 2), ring = (deg) => (deg * Math.PI / 180) / 2 * (16 - 4) * 60;
  const a = run([base, fo({})]);
  check("the seam at x 70, 90° up: the strip BA = 90° × (r + K t) bent - volume (100 − BA) × 120 + the quarter ring; the flap up to z 4 + (30 − BA/2), the bend out to x 70 − BA/2 + 4",
    near(a.v, (100 - BA) * 120 + ring(90), 0.05) && near(a.bb[1][2], 4 + 30 - BA / 2) && near(a.bb[1][0], 70 - BA / 2 + 4) && near(a.bb[0][0], 0), { v: a.v, want: (100 - BA) * 120 + ring(90), bb: a.bb, w: a.w });
  const d = run([base, fo({ up: false })]);
  check("…Down (mountain): the same below the sheet", near(d.v, a.v, 0.05) && near(d.bb[0][2], -(2 + 30 - BA / 2)) && near(d.bb[1][2], 2), d.bb);
  const fl = run([base, fo({ angle: 180 })]);
  check("…180°: folded flat back on top - 2 t + 2 r high", near(fl.bb[1][2], 8) && near(fl.bb[0][2], 0), fl.bb);
  const ot = run([base, fo({ flip: false })]);
  check("…the other side moves (the long side stands up, the short one stays)", near(ot.bb[0][0], 70 - (-BA / 2) - 4 + 0, 0.01) || near(ot.bb[0][0], 70 + BA / 2 - 4), ot.bb);
  // a BOX from a cross-shaped card net (1 mm, r 0.5, K 0.5): the base 40 × 40, a 30 mm flap each side - four creases, each folded up
  const card = { t: 1, r: 0.5, k: 0.5 }, net = { op: "extrude", id: "n", z: 0, dist: 1, dir: "one", mode: "new", profiles: [{ outer: [
    { k: "L", a: [30, 0], b: [70, 0] }, { k: "L", a: [70, 0], b: [70, 30] }, { k: "L", a: [70, 30], b: [100, 30] }, { k: "L", a: [100, 30], b: [100, 70] }, { k: "L", a: [100, 70], b: [70, 70] }, { k: "L", a: [70, 70], b: [70, 100] },
    { k: "L", a: [70, 100], b: [30, 100] }, { k: "L", a: [30, 100], b: [30, 70] }, { k: "L", a: [30, 70], b: [0, 70] }, { k: "L", a: [0, 70], b: [0, 30] }, { k: "L", a: [0, 30], b: [30, 30] }, { k: "L", a: [30, 30], b: [30, 0] }], holes: [] }] };
  const top = (x, y) => ({ o: [x, y, 1], x: [1, 0, 0], n: [0, 0, 1] }), crease = (p, q) => fo({ radius: card.r, thick: card.t, k: card.k, flip: false }, top(0, 0), [[p, q]]);
  const box = run([net, crease([30, 30], [30, 70]), crease([70, 70], [70, 30]), crease([70, 30], [30, 30]), crease([30, 70], [70, 70])]);
  const ba1 = Math.PI / 2 * (0.5 + 0.5), hBox = 1 + 0.5 + (30 - ba1 / 2);
  check("📦 a BOX from a cross-shaped card net: four creases folded up - four walls round the 40 mm base, each " + hBox.toFixed(2) + " mm tall (one solid's box)",
    box.bb && near(box.bb[1][2], hBox, 0.01) && near(box.bb[0][0], 30 + ba1 / 2 - 1.5, 0.01) && near(box.bb[1][0], 70 - ba1 / 2 + 1.5, 0.01) && near(box.bb[0][1], 30 + ba1 / 2 - 1.5, 0.01) && near(box.bb[1][1], 70 - ba1 / 2 + 1.5, 0.01) && !(box.w || []).length, box);
  // origami: a diagonal crease on a paper square, folded flat (180°)
  const paper = { op: "extrude", id: "p", z: 0, dist: 0.2, dir: "one", mode: "new", profiles: [{ outer: rect(0, 0, 100, 100), holes: [] }] };
  const diag = run([paper, fo({ angle: 180, radius: 0.1, thick: 0.2, k: 0.5, flip: false }, { o: [0, 0, 0.2], x: [1, 0, 0], n: [0, 0, 1] }, [[[0, 0], [100, 100]]])]);
  check("🦢 origami: a paper square folded flat along its diagonal - a triangle 2 layers thick (+ the tiny bend)", diag.bb && diag.bb[1][2] < 0.2 * 2 + 0.1 * 2 + 1e-3 && diag.bb[1][2] > 0.6 - 1e-3 && (diag.bb[1][0] - diag.bb[0][0]) <= 100.3 && !(diag.w || []).length, diag);
  const miss = run([base, fo({}, null, [[[200, -40], [200, 40]]])]);
  check("a seam off the sheet: says it does not cross it", (miss.w || []).some((w) => /does not cross/.test(typeof w === "string" ? w : w.msg || JSON.stringify(w))), miss.w);
  const SRC = { surf: fs.readFileSync(path.join(ROOT, "ext/pushpulldock/ppsurf.js"), "utf8"), sheet: fs.readFileSync(path.join(ROOT, "ext/pushpulldock/ppsheet.js"), "utf8") };
  check("the page: ✏ Draw on it's Use list has ⌐ Fold along its line on sheet metal; a line-only sketch on sheet metal opens at it; the angle slider (fold + flange); the material presets",
    /\[\["fold", "⌐ Fold along its line"\](\]|, \["seam", )/.test(SRC.surf) /* 3.355.0: + seams after it */ && /seam \? \{ use: "fold" \} : \{\}/.test(SRC.surf) && /root\.PPSheet\.foldFields\(f\)/.test(SRC.surf) && /sl\.type = "range"/.test(SRC.sheet) && (SRC.sheet.match(/angleRow\(c, "/g) || []).length === 2 && /id = "ppSheetPreset"/.test(SRC.sheet));
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL: threw " + (e.stack || e)); console.log("\nRESULT: " + pass + " passed, " + (fail + 1) + " failed"); process.exit(1); });
