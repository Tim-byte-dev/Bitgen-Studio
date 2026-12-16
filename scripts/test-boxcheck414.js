#!/usr/bin/env node
/* bitGen Studio 3.414.0: packaging step 5, the rest - ✔ the box's safe-zone check and ▥ the barcode into the box (the image editor's
 * File menu, ext/imageeditdock/pcboxdesign.js). Tim: "go next". Pure: safeIssues, barcodeKind, inFrame. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const B = require(path.join(ROOT, "ext", "imageeditdock", "pcboxdesign.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const rd = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const kx = 10;   // 10 px a mm
// Front: upright at (100, 100), 80 × 60 mm; Back: turned 90° (its right = page down) at (1000, 100), 80 × 60 mm
const front = { o: [100, 100], right: [1, 0], down: [0, 1], w: 800, h: 600, kx }, back = { o: [1600, 100], right: [0, 1], down: [-1, 0], w: 800, h: 600, kx };
const frames = [{ name: "Front", f: front }, { name: "Back", f: back }];
const items = [
  { name: "Front · Brand", b: { x: 110, y: 300, w: 300, h: 80 } },        // 1 mm from the left edge
  { name: "Front · Copy", b: { x: 300, y: 300, w: 200, h: 100 } },        // well inside
  { name: "Front · Background", b: { x: 100, y: 100, w: 800, h: 600 } },  // a background - left out
  { name: "Front · Fill", b: { x: 100, y: 100, w: 800, h: 600 } },        // panel-sized - left out
  { name: "Back · Barcode", b: { x: 1050, y: 820, w: 100, h: 100 } },      // in the turned panel: crosses its edge
  { name: "Somewhere else", b: { x: 3000, y: 3000, w: 10, h: 10 } }];
const is = B.safeIssues(frames, items, 3);
check("the check: Front · Brand 1 mm in, Back · Barcode over the edge (a turned panel); the copy inside, backgrounds / panel fills / off-panel left out",
  is.length === 2 && is[0].layer === "Back · Barcode" && is[0].mm < 0 && is[1].layer === "Front · Brand" && is[1].panel === "Front" && is[1].mm === 1, is);
check("a 5 mm margin asked: the copy (20 mm in) still fine", !B.safeIssues(frames, items, 5).some((x) => x.layer === "Front · Copy"));
check("inFrame: a turned panel's own coordinates (its right is the page's down)", JSON.stringify(B.inFrame(back, [1500, 200])) === JSON.stringify([100, 100]));
check("barcodeKind: 12 / 13 digits = EAN-13, anything else = a QR code", B.barcodeKind("930000000000") === "ean13" && B.barcodeKind(" 9300000000002 ") === "ean13" && B.barcodeKind("https://tigerart.com.au") === "qr" && B.barcodeKind("12345") === "qr");
const SRC = rd("ext/imageeditdock/pcboxdesign.js");
check("File ▸ ✔ Check the box (safe zone) and ▥ Barcode into the box… (asked in the app's own box), for a box document only",
  /addCmd\("file\.boxcheck", "✔ Check the box \(safe zone\)"/.test(SRC) && /addCmd\("file\.boxbarcode", "▥ Barcode into the box…"/.test(SRC) && /H3Ask\.text\("▥ The box's barcode"/.test(SRC) && /enabled: \(\) => !!\(E\.S && E\.S\.boxNet\)/.test(SRC));
check("the barcode goes into every \"Barcode area\" (pcbarcode.js make, fitted into its box), the [Barcode] placeholder hidden", /\/barcode area\$\/i/.test(SRC) && /E\.barcode\.make\(\{ kind, text/.test(SRC) && /\\\[barcode\\\]/i.test(SRC));
check("📦 / 🎨 Design from a brief ask in the app's own box (no window.prompt)", /w\.H3Ask \? w\.H3Ask\.text\("📦 Design a box"/.test(SRC) && /w\.H3Ask \? w\.H3Ask\.text\("🎨 Design from a brief"/.test(rd("ext/imageeditdock/pcdesign.js")));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
