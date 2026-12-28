#!/usr/bin/env node
/* bitGen Studio 3.317.0: 📐 THE DRAWING ON THE 📄 PLANS SHEETS (FUSION-GAP 9) - the Plans dialog's "📐 Solids - a drawing of each": a page per
 * Sketcher solid after the plans (or alone with no rooms), the same sheet as 📐 Drawing laid out on the Plans paper (ppdrawing.js sheet
 * {paper}), turned into the Plans' own prims (ppdrawout.js toPlans), every page numbered of the whole set (ppsheets.js compose + renumber).
 * Built on the vendored OpenCascade (a plate with holes), pparch / ppplan (the test-sheets665 house) and pdf-lib (the set's .pdf).
 * The real run: scripts/test-pp331700-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
globalThis.polygonClipping = require(path.join(ROOT, "static/vendor/polygon-clipping.umd.min.js"));
const AR = require(path.join(ROOT, "ext/pushpulldock/pparch.js")); globalThis.PPArch = AR;
const PL = require(path.join(ROOT, "ext/pushpulldock/ppplan.js")), SH = require(path.join(ROOT, "ext/pushpulldock/ppsheets.js")), LIB = require(path.join(ROOT, "static/vendor/pdf-lib.min.js"));
const D = require(path.join(ROOT, "ext", "pushpulldock", "ppdrawing.js")), X = require(path.join(ROOT, "ext", "pushpulldock", "ppdrawout.js"));
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const texts = (pg) => pg.prims.filter((p) => p.t === "text").map((p) => p.str);
(async () => {
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (!fs.existsSync(path.join(VEND, "replicad_single.wasm"))) { check("static/vendor/replicad/ is there", false); console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(1); }
  const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
  R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") }));
  let plate = R.makeBox([-50, -30, 0], [50, 30, 20]);
  [[-30, -15], [30, 15]].forEach(([x, y]) => { plate = plate.cut(R.makeCylinder(5, 60, [x, y, -20])); });
  const m0 = plate.mesh({ tolerance: 0.02, angularTolerance: 0.05 }), mesh = { vertices: Array.from(m0.vertices), triangles: Array.from(m0.triangles) };

  // the sheet on other papers: everything inside the border, the strip by fractions, "3RD ANGLE" when narrow, the sheet number
  const inside = (r, W, H) => ["front", "top", "right"].every((k) => { const q = r.views[k].band; return q[0] >= 7 && q[2] <= W - 7 && q[1] >= 7 && q[3] <= H - 10 - 16; });
  const a4 = D.sheet(mesh, { name: "Plate", paper: [210, 297], sheetNo: "SHEET 1 OF 1" }), a1 = D.sheet(mesh, { name: "Plate", paper: [841, 594] }), a3 = D.sheet(mesh, { name: "Plate" });
  check("sheet {paper}: A4 portrait and A1 - the svg that size, the three views and their dimensions inside the border", /width="210mm" height="297mm" viewBox="0 0 210 297"/.test(a4.svg) && /width="841mm" height="594mm"/.test(a1.svg) && inside(a4, 210, 297) && inside(a1, 841, 594), { a4: a4.views.front.band, a1: a1.views.right.band });
  check("…the strip: \"3RD ANGLE\" on narrow A4 (THIRD-ANGLE PROJECTION on A3 / A1, at A3's old places), the sheet number top right",
    /3RD ANGLE</.test(a4.svg) && !/THIRD-ANGLE/.test(a4.svg) && /THIRD-ANGLE PROJECTION</.test(a1.svg) && /<text x="180\.00" y="281\.5">SCALE /.test(a3.svg) && /<text x="197" y="276\.5" text-anchor="end">SHEET 1 OF 1<\/text>/.test(a4.svg));
  check("…a bigger sheet draws bigger (A1's scale ≥ A3's ≥ A4's)", a1.scale >= a3.scale && a3.scale >= a4.scale && a1.scale > a4.scale, [a1.scale, a3.scale, a4.scale]);

  // toPlans: the Plans' prims, y up
  const sec = D.sheet(mesh, { name: "Plate", section: { n: [0, 1, 0], k: 0 } }), pg = X.toPlans(sec.svg), P = X.prims(sec.svg);
  const svT = P.items.find((i) => i.t === "text" && i.s === "TOP"), plT = pg.prims.find((p) => p.t === "text" && p.str === "TOP"), kinds = {};
  pg.prims.forEach((p) => { kinds[p.t] = (kinds[p.t] || 0) + 1; });
  check("toPlans: a 420 × 297 page of poly / line / text prims; y turned up (TOP at 297 − its svg y, centred, bold)", pg.w === 420 && pg.h === 297 && kinds.poly > 0 && kinds.line > 0 && kinds.text > 0 && plT && Math.abs(plT.y - (297 - svT.p[1])) < 1e-9 && plT.align === "c" && plT.bold, kinds);
  const dashed = pg.prims.filter((p) => p.t === "line" && p.dash && p.dash[0] === 2), dims = pg.prims.filter((p) => p.t === "line" && p.col === "#1a5fb4"), ord = pg.prims.find((p) => p.t === "text" && p.rot === 90);
  check("toPlans: hidden lines dashed [2, 1.2], dimensions blue, standing values turned 90°, the section's hatch as lines, ⌀ written Ø",
    dashed.length > 0 && dims.length > 0 && !!ord && pg.prims.filter((p) => p.t === "line" && p.lw === 0.2).length > 10 && texts(pg).some((t) => /^2× Ø 10$/.test(t)) && !texts(pg).some((t) => /⌀/.test(t)));

  // compose: the house's plans + the solids, or the solids alone
  const deps = { PPArch: AR, PPPlan: PL, solidPages: (o, size) => [{ page: X.toPlans(D.sheet(mesh, { name: "Plate", paper: size, date: o.date, sheetNo: "SHEET 1 OF 1" }).svg), scale: 1 }, { page: X.toPlans(D.sheet(mesh, { name: "Lid", paper: size, sheetNo: "SHEET 1 OF 1" }).svg), scale: 1 }] };
  const E = SH.compose(AR.empty(), { solids: true }, deps);
  check("compose, no rooms + 📐 Solids: the two drawings alone (no \"draw rooms first\" page), numbered SHEET 1 / 2 OF 2", E.pages.length === 2 && E.warn === "" && E.fits && E.n === 2 && E.solids === 2 && texts(E.pages[0]).includes("SHEET 1 OF 2") && texts(E.pages[1]).includes("SHEET 2 OF 2") && texts(E.pages[1]).includes("Lid"), { n: E.pages.length, warn: E.warn });
  const N = SH.compose(AR.empty(), { solids: false }, deps);
  check("compose without 📐 Solids: as before (the note page)", N.pages.length === 1 && /draw rooms first/.test(N.warn) && !N.solids);
  let A = AR.empty();
  const K = AR.addRoom(A, AR.rectPts([0, 0], [5, 4]), { name: "Kitchen" }); AR.addRoom(A, AR.rectPts([5, 0], [9, 4]), { name: "Bed 1" }); AR.addOp(A, "door", 0.9, { room: K.id, edge: 0, at: 2 });
  A = AR.clean(A) || A;
  const H1 = SH.compose(A, { solids: true, pages: "one", sheet: "A3" }, deps), H0 = SH.compose(A, { solids: false, pages: "one", sheet: "A3" }, deps);
  check("compose, a house + 📐 Solids: the plans page first, then the two drawings - every page numbered of 3 (the title block's \"1 OF 3\")",
    H0.pages.length === 1 && H1.pages.length === 3 && texts(H1.pages[0]).includes("1 OF 3") && texts(H1.pages[1]).includes("SHEET 2 OF 3") && texts(H1.pages[2]).includes("SHEET 3 OF 3") && texts(H1.pages[1]).includes("FRONT") && H1.scales.length === 3, { n: H1.pages.length, t0: texts(H1.pages[0]).filter((t) => / OF /.test(t)) });
  const H4 = SH.compose(A, { solids: true, pages: "many", sheet: "A4", orient: "portrait" }, deps), last = H4.pages[H4.pages.length - 1];
  check("…one view per page on A4 portrait: the drawings come out A4 portrait too (210 × 297), numbered after the plans' pages", last.w === 210 && last.h === 297 && texts(last).includes("SHEET " + H4.pages.length + " OF " + H4.pages.length) && texts(H4.pages[0]).includes("1 OF " + H4.pages.length), { n: H4.pages.length, w: last.w });
  check("renumber: \"n OF m\" and \"SHEET n OF m\" rewritten, other texts left", (() => { const pgs = [{ prims: [{ t: "text", str: "1 OF 1" }, { t: "text", str: "100" }] }, { prims: [{ t: "text", str: "SHEET 1 OF 1" }] }]; SH.renumber(pgs); return pgs[0].prims[0].str === "1 OF 2" && pgs[0].prims[1].str === "100" && pgs[1].prims[0].str === "SHEET 2 OF 2"; })());
  /* 3.566.2: a whole house under a corrugated roof is more drawing than one call takes (it stopped with "Maximum call stack size exceeded") */
  const big = { w: 420, h: 297, prims: Array.from({ length: 40000 }, (_, i) => ({ t: "line", pts: [[i % 400, 10], [i % 400, 20], [(i % 400) + 1, 30]], col: "#222222", lw: 0.1 })) };
  let bigOk = ""; try { bigOk = (await SH.toPdf([big], LIB, { title: "Big" })).length; } catch (e) { bigOk = e.message; }
  check("a page of 40,000 lines becomes a PDF", bigOk > 10000, bigOk);
  const bytes = await SH.toPdf(H1.pages, LIB, { title: "House" }), doc = await LIB.PDFDocument.load(bytes), sz = doc.getPages().map((p) => p.getSize());
  check("the Plans .pdf (pdf-lib): three A3 pages - the drawings drawn by its own writer", sz.length === 3 && sz.every((s) => Math.abs(s.width - 1190.55) < 1 && Math.abs(s.height - 841.89) < 1), sz);

  // the wiring
  const DL = read("ext/pushpulldock/ppsheetsdlg.js"), DR = read("ext/pushpulldock/ppdrawing.js");
  check("the dialog: a \"📐 Solids - a drawing of each\" box (o.solids), deps.solidPages = PPDrawing.plansPages; the defaults leave it off",
    /<input type="checkbox" id="ppSdSolids"> 📐 Solids - a drawing of each<\/label>/.test(DL) && /solids: "ppSdSolids"/.test(DL) && /solidPages: root\.PPDrawing && root\.PPDrawing\.plansPages \? \(o, size\) => root\.PPDrawing\.plansPages\(o, size\) : null/.test(DL) && SH.defaults().solids === false && SH.clean({ solids: 1 }).solids === true);
  check("ppdrawing plansPages: every solid's mesh -> sheet {paper, date, section (the ✂ slider), sheetNo} -> toPlans, kept per mesh (WeakMap)",
    /sheet\(m, (Object\.assign\()?\{ name: so\.name, paper: size, date: o && o\.date, section: sec, sheetNo: "SHEET 1 OF 1" \}/.test(DR) && /C = \{ key, page: X\.toPlans\(r\.svg\)/.test(DR) && /const PLC = new WeakMap\(\);/.test(DR) && !/plansPages|toPlans/.test(read("misc/server.js")));
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL: threw " + (e.stack || e)); console.log("\nRESULT: " + pass + " passed, " + (fail + 1) + " failed"); process.exit(1); });
