#!/usr/bin/env node
/* bitGen Studio 3.111.0: creep and perfect binding (pcimpose.js), spot inks on outlines and text + View ▸ Overprint
 * Preview (pcspotink.js, pcdtpout.js, pcdoc.js). Tim: "finish up the corel gap please". */
"use strict";
const fs = require("fs"), path = require("path");
const I = require("../ext/imageeditdock/pcimpose.js"), K = require("../ext/imageeditdock/pcspotink.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const p1 = I.perfectOrder(16, 2);
check("perfectOrder: 16 pages in 2-sheet signatures = two little booklets stacked (pages 1-8, then 9-16)", JSON.stringify(p1) === JSON.stringify([[7, 0], [1, 6], [5, 2], [3, 4], [15, 8], [9, 14], [13, 10], [11, 12]]), p1);
const p2 = I.perfectOrder(10, 1);
check("perfectOrder: 10 pages, 1-sheet signatures - the last one padded with blanks (-1)", p2.length === 6 && JSON.stringify(p2.slice(4)) === JSON.stringify([[-1, 8], [9, -1]]), p2);
check("perfectOrder: every page once", (() => { const s = I.perfectOrder(37, 4).flat().filter((x) => x >= 0).sort((a, b) => a - b); return s.length === 37 && s.every((v, i) => v === i); })());
check("creepShift: 0 on the outer sheet, the full creep on the innermost, even steps between (4 sheets, 3 mm)", I.creepShift(0, 8, 3) === 0 && I.creepShift(1, 8, 3) === 0 && I.creepShift(2, 8, 3) === 1 && I.creepShift(7, 8, 3) === 3);
check("creepShift: within each signature for perfect binding (2 sheets a signature) - the 3rd sheet starts at 0 again", I.creepShift(3, 8, 2, 2) === 2 && I.creepShift(4, 8, 2, 2) === 0 && I.creepShift(0, 2, 5) === 0);
check("MODES: + Perfect bound (signatures)", I.MODES.map((m) => m[0]).join() === "none,nup,repeat,booklet,perfect");
const col = K.collect([{ shape: { spot: { name: "Gold", color: "#c9a227" } } }, { shape: { spotStroke: { name: "Silver", color: "#aaaaaa" } } }, { text: { spot: { name: "Gold", color: "#c9a227" } } }]);
check("collect: fills, outlines and texts' inks (Gold used twice, Silver once)", col.Gold && col.Gold.layers === 2 && col.Silver && col.Silver.layers === 1, col);
check("opPreview: off to begin with", K.opPreview && K.opPreview.on === false);
const src = (f) => fs.readFileSync(path.join(__dirname, "../ext/imageeditdock/" + f), "utf8");
const im = src("pcimpose.js"), dt = src("pcdtpout.js"), sp = src("pcspotink.js"), dc = src("pcdoc.js");
check("imposePdf: booklet / perfect sides, each page moved toward the spine by its creep", /o\.mode === "booklet" \|\| o\.mode === "perfect"/.test(im) && /\(left \? cs : -cs\)/.test(im));
check("the export dialog: Creep (mm) and Signature (sheets) - passed to imposePdf", /id="dtpCreep"/.test(dt) && /id="dtpSig"/.test(dt) && /creepMm: imp\.creepMm, sig: imp\.sig/.test(dt));
check("the PDF: an outline's spot ink as a Separation (CS / SCN), a text's by hand (cs / scn, BT … ET)", /it\.spotStroke && v\.t === "stroke"/.test(dt) && /\["CS", sepCS\(it\.spotStroke\)\]/.test(dt) && /PL\.beginText\(\), PL\.setFontAndSize\(fk, size\)/.test(dt) && /ti\.spot = Object\.assign/.test(dt));
check("the property bar: a text's ink (pbSpotT), an outline's (pbSpotO); View ▸ Overprint Preview; pcdoc multiplies overprinting layers then", /id="pbSpotT"|inkSel\("pbSpotT"/.test(sp) && /inkSel\("pbSpotO"/.test(sp) && /"view\.oppreview", "Overprint Preview"/.test(sp) && /L\.blend === "normal"\) && L\.shape && L\.shape\.overprint && root\.PCSpotInk && root\.PCSpotInk\.opPreview/.test(dc));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
