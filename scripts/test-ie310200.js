#!/usr/bin/env node
/* bitGen Studio 3.102.0: imposition + a separations preview - pcimpose.js (gridFit, nUpSheets, bookletOrder, sheetMarks,
 * imposePdf through pdf-lib, separate, simulate) and the export's wiring. Tim: "continue next" (CORELDRAW-GAP Round C
 * item 2). */
"use strict";
const fs = require("fs"), path = require("path");
const I = require("../ext/imageeditdock/pcimpose.js"), O = require("../ext/imageeditdock/pcdtpout.js"), MO = require("../ext/imageeditdock/pcmode.js");
const PL = require("../static/vendor/pdf-lib.min.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const MM = 72 / 25.4;

(async () => {
  // ---- layout maths
  const card = [91 * MM, 61 * MM];   // 85 x 55 mm + 3 mm bleed round it
  const g = I.gridFit(I.SHEETS.A4[0], I.SHEETS.A4[1], card[0], card[1], 0, I.MARGIN);
  check("gridFit: business cards (85 x 55 mm + 3 mm bleed) on A4 - turned landscape 3 x 3 = 9 (portrait holds 8), centred", g.n === 9 && g.cols === 3 && g.rows === 3 && g.W > g.H && near(g.x0, (g.W - 3 * card[0]) / 2, 1e-6), g);
  const land = I.gridFit(I.SHEETS.A4[0], I.SHEETS.A4[1], 154 * MM, 111 * MM, 0, I.MARGIN);   // A6 landscape + bleed
  check("gridFit: A6 landscape pages on A4 = 1 x 2 with the sheet portrait (landscape holds 1)", land.n === 2 && land.cols === 1 && land.rows === 2 && land.H > land.W, land);
  check("gridFit: too big = 0", I.gridFit(100, 100, 200, 200, 0, 10).n === 0);
  check("nUpSheets: 5 pages 4 a sheet = 2 sheets in order; step & repeat = each page fills its own sheet", JSON.stringify(I.nUpSheets(5, 4, "nup")) === "[[0,1,2,3],[4]]" && JSON.stringify(I.nUpSheets(2, 3, "repeat")) === "[[0,0,0],[1,1,1]]");
  check("bookletOrder(8): printer's spreads 8|1, 2|7, 6|3, 4|5 (front, back, front, back)", JSON.stringify(I.bookletOrder(8)) === "[[7,0],[1,6],[5,2],[3,4]]");
  check("bookletOrder(5): padded to 8 with blanks (-1) at the back", JSON.stringify(I.bookletOrder(5)) === "[[-1,0],[1,-1],[-1,2],[3,4]]" && I.bookletOrder(1).length === 2);
  const mk = I.sheetMarks([10, 20], [30], [5, 25, 60, 40], 3, 12);
  check("sheetMarks: two ticks a cut line, outside the grid (above / below, left / right)", mk.length === 6 && JSON.stringify(mk[0]) === "[10,22,10,10]" && JSON.stringify(mk[1]) === "[10,43,10,55]" && JSON.stringify(mk[4]) === "[2,30,-10,30]", mk);

  // ---- real PDFs
  const page = (name, color) => { const R = O.recorder(420, 298), c = R.ctx; c.beginPath(); c.rect(0, 0, 420, 298); c.fillStyle = color; c.fill(); return { w: 420, h: 298, k: 1, name, layers: [{ name: "Bg", items: [{ t: "vec", items: R.items }] }] }; };
  const pages = ["#ff0000", "#00aa00", "#0000ff", "#999900", "#990099"].map((c, i) => page("P" + (i + 1), c));
  const bleed = 3 * MM, src = await O.buildPdf(PL, pages, { title: "S", print: { bleed, crop: false, reg: false, slug: false, cmyk: O.cmykSimple }, noLayers: true });
  const ss = Buffer.from(src.bytes).toString("latin1");
  check("buildPdf noLayers: no OCGs (imposition embeds plain pages)", !/\/OCProperties/.test(ss) && !/\/Type \/OCG/.test(ss));
  const nup = await I.imposePdf(PL, src.bytes, { mode: "nup", sheet: "A4", gapMm: 6, bleed, cmyk: true });
  const nb = Buffer.from(await nup.doc.save()).toString("latin1");
  check("N-up: 5 pages of 420 x 298 pt (+ bleed) on A4 = 2 a sheet, 3 sheets, each page a form object", nup.perSheet === 2 && nup.sheets === 3 && nup.doc.getPageCount() === 3 && (nb.match(/\/Subtype \/Form/g) || []).length >= 5 && near(nup.doc.getPage(0).getWidth(), I.SHEETS.A4[0], 0.01), { per: nup.perSheet, sheets: nup.sheets });
  const rep = await I.imposePdf(PL, src.bytes, { mode: "repeat", sheet: "A3", gapMm: 6, bleed, cmyk: true });
  check("Step & repeat on A3: every page its own sheet (5), as many copies as fit (4)", rep.sheets === 5 && rep.perSheet === 4, { s: rep.sheets, per: rep.perSheet });
  const bk = await I.imposePdf(PL, src.bytes, { mode: "booklet", sheet: "A4", bleed, cmyk: true });
  const bw = bk.doc.getPage(0).getWidth(), bh = bk.doc.getPage(0).getHeight();
  check("Booklet of 5 pages: padded to 8 = 2 sheets, 4 sides (front + back), a sheet that holds the spread (2 x 420 pt wide)", bk.sides === 4 && bk.doc.getPageCount() === 4 && bw >= 840 + 2 * bleed && bh >= 298, { sides: bk.sides, bw, bh });
  const tooBig = await I.imposePdf(PL, (await O.buildPdf(PL, [{ w: 2000, h: 2000, k: 1, name: "Big", layers: [] }], { print: { bleed: 0 }, noLayers: true })).bytes, { mode: "nup", sheet: "A4", bleed: 0 });
  check("a page bigger than the sheet: nothing laid out (tooBig)", tooBig.sheets === 0 && tooBig.tooBig === true);

  // ---- separations
  const lut = MO.buildLut({ press: "coated", gcr: "medium" }, 17), out = [0, 0, 0, 0];
  const cm = (r, gg, b) => (r === gg && gg === b ? [0, 0, 0, 1 - r / 255] : MO.lutAt(lut, lut.cmyk, 4, r, gg, b, out));
  const rgba = new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 0, 255, 255, 255, 255, 255, 20, 10, 60, 255]);
  const sep = I.separate(rgba, 4, 1, cm);
  check("separate: red = magenta + yellow (no cyan); black text = black ink only; white = no ink", sep.plates[1][0] > 200 && sep.plates[2][0] > 200 && sep.plates[0][0] < 30 && sep.plates[3][1] === 255 && sep.plates[0][1] === 0 && sep.plates.every((P) => P[2] === 0) && sep.total[2] === 0, sep.plates.map((P) => Array.from(P)));
  const onlyY = I.simulate(sep, [false, false, true, false], lut.press.rel, 0), all = I.simulate(sep, [true, true, true, true], lut.press.rel, 0);
  check("simulate: only the yellow plate on = the red prints yellow; all four on = red", onlyY[0] > 200 && onlyY[1] > 200 && onlyY[2] < 80 && all[0] > 180 && all[1] < 80, [Array.from(onlyY.slice(0, 4)), Array.from(all.slice(0, 4))]);
  const ov = I.simulate(sep, [true, true, true, true], lut.press.rel, 150);
  check("simulate: the areas over the ink limit painted red (the rich dark blue at 150 %)", sep.total[3] > 150 && ov[12] === 255 && ov[13] === 0 && ov[14] === 0 && !(ov[8] === 255 && ov[9] === 0), { tot: Array.from(sep.total) });

  // ---- the wiring
  const dt = read("ext/imageeditdock/pcdtpout.js"), ie = read("ext/imageeditdock/imageedit.js"), ext = JSON.parse(read("ext/imageeditdock/ext.json")), im = read("ext/imageeditdock/pcimpose.js");
  check("the export dialog: Imposition (None / N-up / Step & repeat / Booklet / Perfect bound - 3.111.0), the sheet, the gap; ◐ Separations", /id="dtpImp"/.test(dt) && /id="dtpSheet"/.test(dt) && /id="dtpGap"/.test(dt) && /id="dtpSep"/.test(dt) && I.MODES.map((m) => m[0]).join() === "none,nup,repeat,booklet,perfect");
  check("build: imposed pages built without marks or layers, laid out by imposePdf, then PDF/X finished on the sheets", /print: Object\.assign\(\{\}, print, \{ crop: false, reg: false, slug: false \}\), noLayers: true/.test(dt) && /IM\.imposePdf\(PL, pdf,/.test(dt) && /notes\.pdfx = pdfx\.finish\(ir\.doc\)/.test(dt));
  check("View ▸ Separations Preview… (installed after the mesh fill), plates, ink under the pointer, the over-limit check, the busy pill", /PCImpose\.install\(E\)/.test(ie) && /"view\.separations", "Separations Preview…"/.test(im) && /data-plate/.test(im) && /id="sepOver"/.test(im) && /id="sepTac"/.test(im) && /B\.heavy\("Separating the inks"/.test(im) && ext.scripts.indexOf("pcimpose.js") === ext.scripts.indexOf("pcpdfx.js") + 1);
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL: crashed " + e.stack); process.exit(1); });
