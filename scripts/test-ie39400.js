#!/usr/bin/env node
/* bitGen Studio 3.94.0: vector symmetry (pcvsym.js clean, matrices, apply, lineEnds) + the wiring (pcdoc.rasterize draws
 * the copies, undo keeps L.sym, Duplicate copies it, installed after the Outline tool). Tim: "great stuff, lets do next"
 * (CORELDRAW-GAP Round A item 4). */
"use strict";
const fs = require("fs"), path = require("path");
const V = require("../ext/imageeditdock/pcvsym.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
const has = (ms, x, y, X, Y) => ms.some((m) => { const p = V.apply(m, x, y); return near(p[0], X, 1e-6) && near(p[1], Y, 1e-6); });

check("clean: lines 1..12, the angle wrapped, defaults (one upright line)", V.clean({ n: 40 }).n === 12 && V.clean({ n: 0 }).n === 1 && V.clean({ angle: -90 }).angle === 270 && V.clean({}).angle === 90 && V.clean({}).n === 1 && V.clean({}).on);
const one = V.matrices({ n: 1, angle: 90, cx: 300, cy: 200 });
check("one upright line: one copy - mirrored left <-> right about x = 300", one.length === 1 && has(one, 200, 175, 400, 175) && has(one, 300, 50, 300, 50));
const flat = V.matrices({ n: 1, angle: 0, cx: 300, cy: 200 });
check("one level line (0°): mirrored top <-> bottom about y = 200", has(flat, 250, 150, 250, 250));
const four = V.matrices({ n: 4, angle: 90, cx: 300, cy: 200 });
check("4 lines: 7 copies (3 turns + 4 mirrors - 8 with the layer), the 90° / 180° / 270° turns among them", four.length === 7 && has(four, 200, 175, 325, 100) && has(four, 200, 175, 400, 225) && has(four, 200, 175, 275, 300));
check("…and the mirrors in each line (upright, level, both diagonals)", has(four, 200, 175, 400, 175) && has(four, 200, 175, 200, 225) && has(four, 200, 175, 325, 300) && has(four, 200, 175, 275, 100));
check("every copy keeps the centre where it is", four.every((m) => { const p = V.apply(m, 300, 200); return near(p[0], 300) && near(p[1], 200); }));
const le = V.lineEnds({ n: 2, angle: 90, cx: 10, cy: 20 }, 100);
check("lineEnds: n lines through the centre, the first at the angle (upright), the next turned 180 / n", le.length === 2 && near(le[0][0], 10) && near(le[0][1], -80) && near(le[0][3], 120) && near(le[1][1], 20, 1e-9) && near(le[1][0], 110));
const rd = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const doc = rd("ext/imageeditdock/pcdoc.js"), ie = rd("ext/imageeditdock/imageedit.js"), vs = rd("ext/imageeditdock/pcvsym.js"), ext = JSON.parse(rd("ext/imageeditdock/ext.json"));
check("pcdoc.rasterize draws the copies after the layer (also a live-warped one); undo keeps L.sym (DEEP)", (doc.match(/if \(L\.sym && root\.PCVSym\) root\.PCVSym\.replicate\(L, c\)/g) || []).length === 2 && /DEEP\.push\("sym"\)/.test(doc));
check("Duplicate Layer copies the symmetry; installed after the Outline tool, in ext.json after it", /if \(L\.sym\) d\.sym = D\.clone\(L\.sym\)/.test(ie) && /PCOutline\.install\(E\);[^\n]*\n\s*if \(win\.PCVSym/.test(ie) && ext.scripts.indexOf("pcvsym.js") === ext.scripts.indexOf("pcoutline.js") + 1);
check("the drawing mode: only shapes / texts made by a drawing tool are born symmetric; moves / transforms take the centre along", /st\.mode && \(type === "shape" \|\| type === "text"\) && DRAW_TOOLS\.includes\(S\.tool\)/.test(vs) && /E\.shiftVmask = function/.test(vs) && /E\.dockers\.xformLayer = function/.test(vs));
check("Layer ▸ Symmetry: Create, Finish, Remove, Drawing Mode; ⊕ / ◆ dragged before any tool sees the press", /"layer\.vsym\.new"/.test(vs) && /"layer\.vsym\.finish"/.test(vs) && /"layer\.vsym\.remove"/.test(vs) && /"layer\.vsym\.mode"/.test(vs) && /doc\.addEventListener\("pointerdown", \(e\) => \{[\s\S]{0,400}stopImmediatePropagation/.test(vs));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
