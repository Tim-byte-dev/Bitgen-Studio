#!/usr/bin/env node
/* bitGen Studio 3.104.0: symbols + object styles - pcsymbols.js (fit, inv, mul, defOf, propsOf, applyProps, symbolsOf) and
 * its wiring. Tim: "cool , next please" (CORELDRAW-GAP Round C item 3, part 2). */
"use strict";
const fs = require("fs"), path = require("path");
const P = require("../ext/imageeditdock/pcsymbols.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-6);

const m = P.fit({ x: 0, y: 0, w: 10, h: 20 }, { x: 100, y: 50, w: 20, h: 10 });
check("fit: box onto box - x twice, y half, moved", JSON.stringify(m) === "[2,0,0,0.5,100,50]");
check("inv / mul: a matrix times its inverse = no change; mul keeps the order (move after scale)", near(P.mul(m, P.inv(m)), [1, 0, 0, 1, 0, 0]) && near(P.mul([1, 0, 0, 1, 5, 0], [2, 0, 0, 2, 0, 0]), [2, 0, 0, 2, 5, 0]));
const L = { type: "shape", name: "Disc", shape: { kind: "ellipse", x: 1, y: 2, w: 3, h: 4, fill: "#f00", _wbox: { x: 0 } }, opacity: 0.5, styles: { dropShadow: { on: true } }, canvas: {}, id: 7 };
const d = P.defOf(L);
check("defOf: the settings that draw the layer (shape, styles, opacity) - not its pixels, id or a cached box; a copy, not the same object", d.type === "shape" && d.name === "Disc" && d.shape.fill === "#f00" && !d.shape._wbox && d.opacity === 0.5 && d.styles.dropShadow.on && !d.canvas && !d.id && d.shape !== L.shape);
const sp = P.propsOf({ type: "shape", shape: { fill: "#c00", fillOn: true, stroke: "#000", strokeOn: true, strokeW: 6, dash: false } });
const tp = P.propsOf({ type: "text", text: { font: "Arial", size: 30, color: "#123456", weight: 700, italic: true }, opacity: 0.8 });
check("propsOf: a shape style (fill, outline, width, dash, opacity) / a type style (font, size, colour, weight, italic)", sp.kind === "shape" && sp.strokeW === 6 && sp.opacity === 1 && tp.kind === "text" && tp.weight === 700 && tp.italic && tp.opacity === 0.8 && P.propsOf({ type: "pixel" }) === null);
const S2 = { type: "shape", shape: { kind: "rect", fill: "#0a0", fillGrad: { type: "linear" }, meshFill: {}, spot: { name: "X" } } };
check("applyProps: a shape style on a shape - its look replaced (a gradient / mesh / spot fill cleared for the plain fill), the outline set", P.applyProps(S2, sp) && S2.shape.fill === "#c00" && S2.shape.strokeW === 6 && !S2.shape.fillGrad && !S2.shape.meshFill && !S2.shape.spot && S2.shape.kind === "rect");
const T2 = { type: "text", text: { str: "Hi", font: "x", size: 10 } };
check("applyProps: a type style on type (the words kept); a shape style on type = nothing", P.applyProps(T2, tp) && T2.text.str === "Hi" && T2.text.size === 30 && !P.applyProps(T2, sp));
check("symbolsOf: the symbols in a document and how many copies each", JSON.stringify(P.symbolsOf([{ symbol: { id: "a", name: "Badge" } }, { symbol: { id: "a", name: "Badge" } }, {}, { symbol: { id: "b", name: "Logo" } }])) === '{"a":{"name":"Badge","copies":2},"b":{"name":"Logo","copies":1}}');

const sy = read("ext/imageeditdock/pcsymbols.js"), ie = read("ext/imageeditdock/imageedit.js"), ext = JSON.parse(read("ext/imageeditdock/ext.json"));
check("installed after the barcode; ext.json after pcbarcode.js", /PCBarcode\.install\(E\);[^\n]*\n\s*if \(win\.PCSymbols/.test(ie) && ext.scripts.indexOf("pcsymbols.js") === ext.scripts.indexOf("pcbarcode.js") + 1);
check("symbols: shapes, type, pictures, smart objects (3.105.0: + pictures); Update Copies puts the new drawing into each copy by its own matrix, one undo step each action", /OK_TYPES = \["shape", "text", "pixel", "smart"\]/.test(sy) && /E\.structOp\("update symbol copies"/.test(sy) && /fresh = build\(def, m\)/.test(sy) && /E\.structOp\("place symbol copy"/.test(sy) && /E\.structOp\("make symbol"/.test(sy));
check("styles: kept with the app (objStyles) + read from the document's layers; Redefine changes every layer with the style", /store\.get\("objStyles"/.test(sy) && /X2\.ostyle && X2\.ostyle\.id === id/.test(sy) && /E\.structOp\("redefine object style"/.test(sy));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
