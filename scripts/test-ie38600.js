#!/usr/bin/env node
/* bitGen Studio 3.86.0: Vanishing Point - the Move tool stays in the grid (✋ Move), no layer boxes there, handles only
 * (corners = size, edge middles = stretch one way - it.sx / it.sy, the middle = move, round = turn), a double-click on a text
 * = its words. Tim: "when in a vp grid and the user selects move move the layer inside the grid, edit inside the grid, don't
 * show the layers bounding boxes when in the vp grid, only show the handles at the edges and middle for easy transforms" */
"use strict";
const fs = require("fs"), path = require("path");
global.PCMesh = require("../ext/imageeditdock/pcmesh.js");
const V = require("../ext/imageeditdock/pcvanish.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const it = { u: 100, v: 50, w: 40, h: 20, k: 1, rot: 0, sx: 2, sy: 1 };
const r = V.itemPlanePt(it, 1, 0.5), t = V.itemPlanePt(it, 0.5, 0);
check("itemPlanePt: sx = 2 stretches it that way only (its right edge 40 px from the middle, its top still 10)", Math.abs(r[0] - 140) < 1e-9 && Math.abs(t[1] - 40) < 1e-9, { r, t });
const st = V.itemST(it, [140, 50]);
check("itemST undoes it (the right edge's middle = s 1, t 0.5)", Math.abs(st[0] - 1) < 1e-9 && Math.abs(st[1] - 0.5) < 1e-9, st);
check("no sx / sy = as before (1)", V.itemPlanePt({ u: 0, v: 0, w: 10, h: 10, k: 1, rot: 0 }, 1, 1).join() === "5,5");
const rd = (f) => fs.readFileSync(path.join(__dirname, "..", "ext/imageeditdock", f), "utf8"), s = rd("pcvanish.js");
check("the Move tool (button / V) while the grid is open stays in it - ✋ Move", /if \(V && t === "move" && S\.tool === "vanishpt"\) \{\n          V\.mode = "place"/.test(s) && /\["place", "✋ Move"/.test(s));
check("handles only - no box: corners (size), edge middles (sx / sy), middle (move), round (turn), round the folds", /function itemHandles\(pl, it\)/.test(s) && /\[0\.5, 0, "sy"\], \[1, 0\.5, "sx"\]/.test(s) && /kind: "istretch"/.test(s) && /picOfHome\(pcs, q\) \|\| toPic/.test(s) && !/q\.forEach\(\(c, i\) => \(i \? g\.lineTo\(c\[0\], c\[1\]\) : g\.moveTo\(c\[0\], c\[1\]\)\)\); g\.closePath\(\); g\.stroke\(\); g\.setLineDash\(\[\]\); \} \}/.test(s));
check("the layer handles and the pick highlight stay off on the grid", /!\(E\.vanish && E\.vanish\.state && E\.vanish\.state\(\)\);/.test(rd("pchandles.js")) && /S\.drag \|\| \(E\.vanish && E\.vanish\.state && E\.vanish\.state\(\)\)\) return;/.test(rd("pcselhl.js")));
check("a double-click on a text on the grid = its words (editWords)", /dblclick\(e, x, y\) \{ if \(!V \|\| V\.mode !== "place"\) return; const hit = itemAt\(x, y\)/.test(s) && /function editWords\(\)/.test(s));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
