#!/usr/bin/env node
/* bitGen Studio 3.99.0: Mesh fill - pcmeshfill.js (grid, boxOf, cr, at, regrid, render, hitNode), the pcdoc / pcpath
 * hooks, the tool in the Gradient group. Tim: "next please" (CORELDRAW-GAP Round B item 3). */
"use strict";
const fs = require("fs"), path = require("path");
const M = require("../ext/imageeditdock/pcmeshfill.js"), Q = require("../ext/imageeditdock/pcpath.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

const g = M.grid(3, 2, "#ff0000");
check("grid 3 x 2: 4 x 3 nodes evenly over 0..1, one colour, solid", g.cols === 3 && g.rows === 2 && g.P.length === 12 && g.P[5].join() === "0.3333,0.5" && g.C.every((c) => c === "#ff0000") && g.A.every((a) => a === 1), g.P[5]);
check("grid: columns / rows kept to 1 - 24", M.grid(0, 99).cols === 3 && M.grid(-5, 99).rows === 24 && M.grid(1, 1).P.length === 4);
check("boxOf: a rectangle's box (a negative size flipped); a path's bbox", JSON.stringify(M.boxOf({ kind: "rect", x: 50, y: 40, w: -20, h: 10 })) === JSON.stringify({ x: 30, y: 40, w: 20, h: 10 })
  && JSON.stringify(M.boxOf({ kind: "path", path: { subs: [{ closed: true, pts: [Q.anchor(5, 5), Q.anchor(25, 5), Q.anchor(25, 15)] }] } }, Q)) === JSON.stringify({ x: 5, y: 5, w: 20, h: 10 }));
check("cr: Catmull-Rom passes through its middle points", near(M.cr(0, 1, 2, 3, 0), 1) && near(M.cr(0, 1, 2, 3, 1), 2) && near(M.cr(0, 1, 2, 3, 0.5), 1.5));
const m = M.grid(2, 2, "#000000"); m.C[4] = "#ffffff";   // the middle node white
const mid = M.at(m, 1, 1), half = M.at(m, 0.5, 1), corner = M.at(m, 0, 0);
check("at: exactly the node's values at a node (the white middle, the black corner, positions)", near(mid[0], 0.5) && near(mid[1], 0.5) && near(mid[2], 255) && near(corner[2], 0) && near(corner[0], 0) && near(corner[5], 1), { mid, corner });
check("at: smooth in between (half way from the edge to the white middle = a grey, not a step)", half[2] > 90 && half[2] < 180 && near(half[0], 0.25, 1e-6), half);
const W = 60, H = 60, px = M.render(m, W, H);
const at = (x, y) => Array.from(px.slice((y * W + x) * 4, (y * W + x) * 4 + 4));
check("render: the middle pixel near white, the corners black, every pixel solid (no gaps between the triangles)", at(30, 30)[0] > 240 && at(0, 0)[0] < 20 && at(59, 59)[0] < 20 && (() => { for (let i = 3; i < px.length; i += 4) if (px[i] !== 255) return false; return true; })(), [at(30, 30), at(0, 0)]);
let mono = true; for (let x = 1; x < 30; x++) if (at(x, 30)[0] < at(x - 1, 30)[0] - 1) mono = false;
check("render: the colour climbs smoothly from the edge to the middle (no bands going back)", mono);
const mv = M.grid(1, 1, "#0000ff"); mv.P[3] = [0.5, 0.5];   // the bottom-right node dragged to the middle
const pv = M.render(mv, 40, 40);
check("render: a node dragged in = the mesh no longer covers that corner (see-through there)", pv[(39 * 40 + 39) * 4 + 3] === 0 && pv[(5 * 40 + 5) * 4 + 3] === 255);
const tr = M.grid(1, 1, "#00ff00"); tr.A = [1, 1, 0, 0];
const pt = M.render(tr, 20, 20);
check("render: node opacity - solid at the top, see-through at the bottom, half way in the middle", pt[(0 * 20 + 10) * 4 + 3] > 240 && pt[(19 * 20 + 10) * 4 + 3] < 15 && Math.abs(pt[(10 * 20 + 10) * 4 + 3] - 127) < 20);
const rg = M.regrid(m, 4, 4);
check("regrid 2 x 2 -> 4 x 4: 25 nodes, the middle node still white, the corners black (the look kept)", rg.P.length === 25 && rg.C[12] === "#ffffff" && rg.C[0] === "#000000" && near(rg.P[12][0], 0.5), [rg.C[12], rg.C[0]]);
check("hitNode: the node under the pointer within the radius, -1 elsewhere", M.hitNode(m, { x: 100, y: 100, w: 200, h: 100 }, 203, 151, 6) === 4 && M.hitNode(m, { x: 100, y: 100, w: 200, h: 100 }, 150, 125, 6) === -1);

const doc = read("ext/imageeditdock/pcdoc.js"), pp = read("ext/imageeditdock/pcpath.js"), ie = read("ext/imageeditdock/imageedit.js"), ui = read("ext/imageeditdock/pcui.js"), mf = read("ext/imageeditdock/pcmeshfill.js"), ext = JSON.parse(read("ext/imageeditdock/ext.json"));
check("pcdoc.gradStyle asks the mesh fill first; shapes and paths fill through it when they have one", /if \(s && s\.meshFill && root\.PCMeshFill\) \{ const M = root\.PCMeshFill\.style\(g, s, box\); if \(M\) return M; \}/.test(doc) && /g\.fillStyle = s\.fillGrad \|\| s\.meshFill \? gradStyle/.test(doc) && /fillArea\(g, fp, \(s\.fillGrad \|\| s\.meshFill\) && root\.PCDoc/.test(pp));
check("the Mesh Fill tool in the Gradient group with an icon; installed after the Envelope; ext.json after pcenvelope.js", /\["meshfill", "Mesh Fill Tool[^"]*"\](, \["fill", "Paint Bucket Tool"\](, \["reflect", "Reflection Tool[^"]*"\](, \["puzzle", "Puzzle Tool[^"]*"\])?)?)?\] \},/.test(ui) && /meshfill: '<path/.test(ui) && /PCEnvelope\.install\(E\);[^\n]*\n\s*if \(win\.PCMeshFill/.test(ie) && ext.scripts.indexOf("pcmeshfill.js") === ext.scripts.indexOf("pcenvelope.js") + 1);
check("the bar: Columns / Rows (re-grid), the picked nodes' Colour / Opacity, All, Remove; node drags one undo step; the palette colours the picked nodes", /id="mfC"/.test(mf) && /id="mfR"/.test(mf) && /id="mfCol"/.test(mf) && /id="mfA"/.test(mf) && /id="mfAll"/.test(mf) && /id="mfOff"/.test(mf) && /E\.commitLive\([^)]*"mesh nodes"\)/.test(mf) && /pcPalChips/.test(mf));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
