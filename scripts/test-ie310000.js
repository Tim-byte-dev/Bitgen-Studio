#!/usr/bin/env node
/* bitGen Studio 3.100.0: the mesh fill's Bézier handles and double-click grid lines - pcmeshfill.js (handle, posAt,
 * handlesOf, setHandle, split, transpose, insertCol / Row, gridAt, addLine). Tim (verbatim): "add these first please:
 * add a single grid line by double-clicking … Bézier handles". */
"use strict";
const fs = require("fs"), path = require("path");
const M = require("../ext/imageeditdock/pcmeshfill.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const cl = (o) => JSON.parse(JSON.stringify(o));

const g = M.grid(2, 2, "#000000");
const h = M.handle(g, 1, 0, "r");
check("an automatic handle = the smooth tangent: (next - previous) / 6 (the middle top node's right handle: 1/6 along the row)", near(h[0], 1 / 6, 1e-4) && near(h[1], 0), h);
check("…at an edge node it points a third of the way to its neighbour", near(M.handle(g, 0, 0, "r")[0], 0.5 / 3, 1e-4) && near(M.handle(g, 0, 0, "d")[1], 0.5 / 3, 1e-4));
check("posAt: a flat mesh is exactly the box (a cell's middle = its middle; a node = the node)", near(M.posAt(g, 0.5, 0.5)[0], 0.25, 1e-4) && near(M.posAt(g, 0.5, 0.5)[1], 0.25, 1e-4) && near(M.posAt(g, 1, 1)[0], 0.5, 1e-4) && near(M.posAt(g, 2, 2)[1], 1, 1e-4));
const hs = M.handlesOf(g, 0), hm = M.handlesOf(g, 4);
check("handlesOf: a corner node has 2 handles (right, down), the middle node 4; none set of its own", hs.map((x) => x.dir).join() === "r,d" && hm.length === 4 && hm.every((x) => !x.set), hs.map((x) => x.dir));
const b = M.setHandle(cl(g), 4, "r", [0.15, 0.15], true);
check("setHandle (in line): the right handle set, the left one turned opposite (its length kept: 1/6)", near(b.H[4].r[0], 0.15) && near(b.H[4].l[0], -Math.SQRT1_2 / 6, 1e-3) && near(b.H[4].l[1], -Math.SQRT1_2 / 6, 1e-3), b.H[4]);
check("…the row through the node now curves: right of it the line dips below the middle, left of it above", M.posAt(b, 1.4, 1)[1] > 0.52 && M.posAt(b, 0.6, 1)[1] < 0.48, [M.posAt(b, 1.4, 1), M.posAt(b, 0.6, 1)]);
const c = M.setHandle(cl(g), 4, "r", [0.15, 0.15], false);
check("setHandle with Alt (on its own): the left handle stays automatic", !c.H[4].l && M.handlesOf(c, 4).find((x) => x.dir === "l").set === false);
const sp = M.split([[0, 0], [1, 2], [3, 2], [4, 0]], 0.5);
check("split: de Casteljau halves meet on the curve (2, 1.5)", near(sp[0][3][0], 2) && near(sp[0][3][1], 1.5) && sp[1][0] === sp[0][3]);
check("transpose twice = the same mesh (with handles)", JSON.stringify(M.transpose(M.transpose(b)).P) === JSON.stringify(b.P) && JSON.stringify(M.transpose(M.transpose(b)).H[4]) === JSON.stringify(b.H[4]) && M.transpose(b).H[4].d[1] === b.H[4].r[0]);
// a column inserted into a bent mesh keeps the curves
const ic = M.insertCol(b, 1.5);
let worst = 0; for (let k = 0; k <= 40; k++) { const t = k / 40, old = M.posAt(b, 1 + t, 1), nu = M.posAt(ic, t < 0.5 ? 1 + t * 2 : 2 + (t - 0.5) * 2, 1); worst = Math.max(worst, Math.hypot(old[0] - nu[0], old[1] - nu[1])); }
check("insertCol at 1.5: 3 columns (12 nodes), the new nodes on the old row curves exactly", ic.cols === 3 && ic.P.length === 12 && worst < 1e-3, { worst, cols: ic.cols });
const gc = M.grid(2, 1, "#000000"); gc.C[1] = "#ffffff"; gc.C[4] = "#ffffff";
const ic2 = M.insertCol(gc, 0.5);
check("…the new nodes take the mesh's colour there (half way from black to white: a grey)", ic2.C[1] !== "#000000" && ic2.C[1] !== "#ffffff" && parseInt(ic2.C[1].slice(1, 3), 16) > 60, ic2.C[1]);
const ir = M.insertRow(b, 0.5);
check("insertRow at 0.5: 3 rows (12 nodes), the handles moved with their nodes", ir.rows === 3 && ir.cols === 2 && ir.P.length === 12 && JSON.stringify(ir.H[7].r) === JSON.stringify(b.H[4].r), ir.H[7]);
const q = M.posAt(b, 1.3, 0.7), gi = M.gridAt(b, q[0], q[1]);
check("gridAt: the grid coordinates of a point on a bent mesh (back to 1.3, 0.7)", near(gi.gu, 1.3, 0.01) && near(gi.gv, 0.7, 0.01) && gi.dist < 1e-3, gi);
const onCol = M.addLine(g, 1.0, 0.5), onRow = M.addLine(g, 0.5, 1.0), inCell = M.addLine(g, 0.5, 0.5), onNode = M.addLine(g, 1, 1);
check("addLine: on a column line = a row; on a row line = a column; in a cell = both; on a node = nothing", onCol.added === "row" && onCol.m.rows === 3 && onCol.m.cols === 2 && onRow.added === "column" && onRow.m.cols === 3 && inCell.added === "column + row" && inCell.m.cols === 3 && inCell.m.rows === 3 && onNode.added === "" && onNode.m === g);
const px = M.render(b, 60, 60);
let holes = 0; for (let y = 5; y < 55; y++) for (let x = 5; x < 55; x++) if (px[(y * 60 + x) * 4 + 3] !== 255) holes++;
check("render a bent mesh: still solid inside (no gaps between the cells)", holes === 0, holes);

const mf = read("ext/imageeditdock/pcmeshfill.js");
check("the tool: double-click = addLine (one undo step), the picked node's handles drawn and dragged (Alt: on its own, one undo step), ↺ Auto handles", /dblclick\(e, fx, fy\) \{/.test(mf) && /E\.setLayer\(L, "mesh line"/.test(mf) && /handle: hd\.dir/.test(mf) && /alt: e\.altKey/.test(mf) && /"mesh handle"/.test(mf) && /id="mfAuto"/.test(mf) && /for \(const h of handlesOf\(m, sel\[0\]\)\)/.test(mf));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
