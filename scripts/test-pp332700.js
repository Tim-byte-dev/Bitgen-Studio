#!/usr/bin/env node
/* bitGen Studio 3.327.0: ▭ THE FLAT PATTERN (FUSION-GAP 13) - ext/pushpulldock/ppflat.js flatJob / clipToLoops / areaOf / svgOf and
 * static/body3docc.js flatFlange / flatOf on real OpenCascade sheets: a box folded from a cross-shaped card net unfolds to the net (its
 * area exactly, four UP bend lines on the creases, clipped to the sheet); a plate with a 90° flange unfolds 100 + BA + 20 long with its
 * bend line BA / 2 out; a down fold = a DOWN line; a flange on a flange = not unfolded; the .dxf's layers, the .pdf. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), O = require(path.join(ROOT, "static", "body3docc.js")), PF = require(path.join(ROOT, "ext", "pushpulldock", "ppflat.js")), X = require(path.join(ROOT, "ext", "pushpulldock", "ppdrawout.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const near = (a, b, tol) => Math.abs(a - b) <= (tol == null ? 1e-3 : tol);
(async () => {
  const sq = [{ outer: [[0, 0], [10, 0], [10, 10], [0, 10]], holes: [] }];
  check("clipToLoops: a line past a square's edges clipped to it; one through its hole in two", JSON.stringify(PF.clipToLoops([-5, 5], [15, 5], sq)) === "[[[0,5],[10,5]]]" &&
    PF.clipToLoops([-5, 5], [15, 5], [{ outer: sq[0].outer, holes: [[[4, 4], [6, 4], [6, 6], [4, 6]]] }]).length === 2);
  check("areaOf: outer − holes", near(PF.areaOf([{ outer: sq[0].outer, holes: [[[4, 4], [6, 4], [6, 6], [4, 6]]] }]), 96));
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (!fs.existsSync(path.join(VEND, "replicad_single.wasm"))) { check("static/vendor/replicad/ is there", false); console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(1); }
  const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
  R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") }));
  const flat = (ops, sheet) => { const fj = PF.flatJob({ ops }, sheet), r = O.flatOf(R, fj.job, fj.top), polys = PF.polysOf(r.loops), bends = fj.folds.concat(r.bends).map((b) => ({ a: [b.a[0], b.a[1]], b: [b.b[0], b.b[1]], up: b.up, angle: b.angle, radius: b.radius })); return { fj, r, polys, bends, svg: PF.svgOf("Part", { polys, bends, skipped: fj.skipped }, sheet) }; };
  const top = (x, y, z) => ({ o: [x, y, z], x: [1, 0, 0], n: [0, 0, 1] });
  const fold = (z, line, o) => ({ op: "surfsketch", id: "f" + Math.random(), use: "fold", at: top(0, 0, z), paths: [line], profiles: [], fold: Object.assign({ angle: 90, radius: 0.5, thick: 1, k: 0.5, up: true, flip: false }, o) });
  // the box net (card 1 mm): cross 100 × 100, base 40 × 40
  const card = { t: 1, r: 0.5, k: 0.5 }, net = { op: "extrude", id: "n", z: 0, dist: 1, dir: "one", mode: "new", profiles: [{ outer: [
    { k: "L", a: [30, 0], b: [70, 0] }, { k: "L", a: [70, 0], b: [70, 30] }, { k: "L", a: [70, 30], b: [100, 30] }, { k: "L", a: [100, 30], b: [100, 70] }, { k: "L", a: [100, 70], b: [70, 70] }, { k: "L", a: [70, 70], b: [70, 100] },
    { k: "L", a: [70, 100], b: [30, 100] }, { k: "L", a: [30, 100], b: [30, 70] }, { k: "L", a: [30, 70], b: [0, 70] }, { k: "L", a: [0, 70], b: [0, 30] }, { k: "L", a: [0, 30], b: [30, 30] }, { k: "L", a: [30, 30], b: [30, 0] }], holes: [] }] };
  const boxOps = [net, fold(1, [[30, 30], [30, 70]]), fold(1, [[70, 70], [70, 30]]), fold(1, [[70, 30], [30, 30]]), fold(1, [[30, 70], [70, 70]])];
  const folded = O.buildWith(R, { ops: boxOps });
  check("(the box folds - 30.7 mm tall)", folded.body && near(folded.body.boundingBox.bounds[1][2], 1 + 0.5 + 30 - Math.PI / 2 / 2, 0.01));
  const B = flat(boxOps, card);
  check("📦 the box unfolds to its net: area 40² + 4 × 30 × 40 = 6400 mm², 100 × 100, one outline, no steps left out", near(PF.areaOf(B.polys), 6400, 0.01) && B.polys.length === 1 && near(B.svg.w, 100) && near(B.svg.h, 100) && !B.fj.skipped.length, { a: PF.areaOf(B.polys), w: B.svg.w, h: B.svg.h, sk: B.fj.skipped });
  const ups = (B.svg.svg.match(/<line class="cl"/g) || []).length, labels = (B.svg.svg.match(/>UP 90° R0\.5</g) || []).length;
  check("…four UP bend lines (dash-dot), each 40 mm - on the creases between the base and each flap, labelled UP 90° R0.5", ups === 4 && labels === 4 && B.svg.bends === 4 && B.bends.every((b) => near(Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]), 40)), { ups, labels });
  // a plate with a 90° flange (t 2, r 2, K 0.44)
  const plate = { op: "extrude", id: "b", z: 0, dist: 2, dir: "one", mode: "new", profiles: [{ outer: [{ k: "L", a: [0, 0], b: [100, 0] }, { k: "L", a: [100, 0], b: [100, 60] }, { k: "L", a: [100, 60], b: [0, 60] }, { k: "L", a: [0, 60], b: [0, 0] }], holes: [] }] };
  const fl = { op: "flange", id: "fl", refs: [{ p: [100, 30, 1], n: [1, 0, 0] }], length: 20, angle: 90, radius: 2, thick: 2, k: 0.44, up: true }, BA = Math.PI / 2 * (2 + 0.44 * 2);
  const F = flat([plate, fl], { t: 2, r: 2, k: 0.44 });
  check("⌐ a 90° flange laid flat: 100 + BA + 20 long (BA = 90° × (r + K t) = " + BA.toFixed(3) + "), 60 wide", near(F.svg.w, 100 + BA + 20) && near(F.svg.h, 60) && near(PF.areaOf(F.polys), (100 + BA + 20) * 60, 0.01), { w: F.svg.w, h: F.svg.h });
  check("…its bend line BA / 2 out from the side, across the sheet, UP", F.bends.length === 1 && near(F.bends[0].a[0], 100 + BA / 2) && near(F.bends[0].b[0], 100 + BA / 2) && near(Math.abs(F.bends[0].b[1] - F.bends[0].a[1]), 60) && F.bends[0].up, F.bends);
  const D = flat([plate, Object.assign({}, fold(2, [[70, -10], [70, 70]], { radius: 2, thick: 2, k: 0.44, up: false }))], { t: 2, r: 2, k: 0.44 });
  check("a DOWN fold = a dashed DOWN line (clipped to the 60 mm sheet); the sheet as drawn", (D.svg.svg.match(/<line class="hid"/g) || []).length === 1 && />DOWN 90° R2</.test(D.svg.svg) && near(PF.areaOf(D.polys), 6000, 0.01), D.svg.svg.length);
  const ff = flat([plate, fl, { op: "flange", id: "fl2", refs: [{ p: [102, 30, 24], n: [0, 0, 1] }], length: 10, angle: 90, radius: 2, thick: 2, k: 0.44, up: true }], { t: 2, r: 2, k: 0.44 });
  check("a flange on the flange's end: listed as not unfolded (the sheet without it, the note on the sheet)", ff.fj.skipped.length === 1 && ff.fj.skipped[0].id === "fl2" && /not unfolded: 1 step/.test(ff.svg.svg) && near(ff.svg.w, 100 + BA + 20), ff.fj.skipped);
  const dx = X.dxf(B.svg.svg), P = X.prims(B.svg.svg);
  check(".dxf (the box net): the outline on VISIBLE, the bend lines on CENTER, their words on TEXT (° as %%d); at 1:1 (100 mm)", /\nVISIBLE\n/.test(dx) && (dx.match(/\n8\nCENTER\n/g) || []).length >= 4 && /UP 90%%d R0\.5/.test(dx) && near(P.w, 130) && P.items.some((i) => i.t === "poly" && i.closed));
  const pdf = Buffer.from(X.pdf(B.svg.svg, { title: "net" })).toString("latin1");
  check(".pdf: one page the sheet's size (130 × 146 mm at 1:1), the outline and the bend words", /%PDF-1\.4/.test(pdf) && /\/MediaBox \[0 0 368\.5\d* 413\.8/.test(pdf) && /UP 90/.test(pdf), (pdf.match(/\/MediaBox \[[^\]]+\]/) || [])[0]);
  const SRC = fs.readFileSync(path.join(ROOT, "ext/pushpulldock/ppsheet.js"), "utf8"), EX = JSON.parse(fs.readFileSync(path.join(ROOT, "ext/pushpulldock/ext.json"), "utf8"));
  check("the page: ▭ Flat pattern in the ▤ row (its menu: .dxf / .pdf / .svg); ppflat.js after ppsheet.js, ppviewlook 3rd from last", /id = "ppSheetFlat"/.test(SRC) && /root\.PPFlat\.menu\(fp, so\)/.test(SRC) && EX.scripts.indexOf("ppflat.js") === EX.scripts.indexOf("ppsheet.js") + 1 && EX.scripts[EX.scripts.length - 3] === "ppviewlook.js");
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL: threw " + (e.stack || e)); console.log("\nRESULT: " + pass + " passed, " + (fail + 1) + " failed"); process.exit(1); });
