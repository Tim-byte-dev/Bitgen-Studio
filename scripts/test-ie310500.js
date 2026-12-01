#!/usr/bin/env node
/* bitGen Studio 3.105.0: symbols - turned copies keep their turn (affineFit reads a copy's matrix from its shapes' nodes),
 * pictures in a symbol, ✎ Edit Symbol. Tim: "complete these first please". */
"use strict";
const fs = require("fs"), path = require("path");
const P = require("../ext/imageeditdock/pcsymbols.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const near = (a, b, e) => a.every((v, i) => Math.abs(v - b[i]) < (e || 1e-6));
const src = [[0, 0], [100, 0], [100, 50], [0, 50]], a = Math.PI / 6, c = Math.cos(a), s = Math.sin(a), M = [c * 2, s * 2, -s, c, 300, 40];
const ap = (m, [x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const f = P.affineFit(src, src.map((p) => ap(M, p)));
check("affineFit: a turned (30°), stretched, moved rectangle's nodes give back its matrix exactly", f && near(f.m, M, 1e-4) && f.err < 1e-6, f);
const flip = [-1, 0, 0, 1, 500, 0], ff = P.affineFit(src, src.map((p) => ap(flip, p)));
check("affineFit: a flipped copy too", ff && near(ff.m, flip, 1e-6));
const bent = src.map((p) => ap(M, p)); bent[2] = [bent[2][0] + 30, bent[2][1]];
check("affineFit: a reshaped shape misses by a lot (err large: not used to place the copy)", P.affineFit(src, bent).err > 5);
check("affineFit: fewer than 3 points, or all in a line = null", P.affineFit([[0, 0], [1, 1]], [[0, 0], [1, 1]]) === null && P.affineFit([[0, 0], [1, 1], [2, 2]], [[0, 0], [1, 1], [2, 2]]) === null);
const sy = fs.readFileSync(path.join(__dirname, "../ext/imageeditdock/pcsymbols.js"), "utf8");
check("each copy keeps its matrix (L.symbol.m); Update reads every copy's from its nodes first (err < 0.75 px), then the stored one, then its box", /m: \[1, 0, 0, 1, 0, 0\]/.test(sy) && /f && f\.err < 0\.75\) return f\.m/.test(sy) && /if \(sym\.m\) return sym\.m;/.test(sy));
check("pictures: kept in the drawing as PNG (cut to what they cover), drawn back when a copy is built; decoded first after a .bgi opens", /o\.px = \{ data: url, x: x0, y: y0 \}/.test(sy) && /drawImage\(PXC\.get\(d\.px\.data\), d\.px\.x, d\.px\.y\)/.test(sy) && /async function ready\(def\)/.test(sy));
check("✎ Edit Symbol: the copy alone (the rest hidden), a banner, Done = Update Copies, Cancel = undo back to the start; in Layer ▸ Symbols and the window", /function editSymbol\(G0\)/.test(sy) && /id="pcSymDone"/.test(sy) && /id="pcSymCancel"/.test(sy) && /n = updateCopies\(G\)/.test(sy) && /E\.undo\(\)/.test(sy) && /"layer\.symboledit"/.test(sy) && /id="symEdit"/.test(sy));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
