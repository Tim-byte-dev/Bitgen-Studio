#!/usr/bin/env node
/* bitGen Studio 3.95.0: variable-width outlines, the artistic Brush and LiveSketch (pcvarline.js) + the Shape tool's
 * elastic mode (pcvline.js) and the wiring. Tim: "add the next items, and artistic brush tool" (CORELDRAW-GAP Round A
 * item 5 + Artistic Media's Brush). */
"use strict";
const fs = require("fs"), path = require("path");
const V = require("../ext/imageeditdock/pcvarline.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;

check("widthAt: between the nodes, held past the ends, 1 with none", near(V.widthAt([{ t: 0, w: 0 }, { t: 1, w: 2 }], 0.25), 0.5) && V.widthAt([{ t: 0.2, w: 3 }, { t: 0.8, w: 1 }], 0) === 3 && V.widthAt([{ t: 0.2, w: 3 }, { t: 0.8, w: 1 }], 1) === 1 && V.widthAt([], 0.5) === 1);
check("PRESETS: uniform, taper, thin start / end, bulge, pinch", V.PRESETS.map((p) => p[0]).join() === "uniform,taper,start,end,bulge,pinch");
const pts = [[0, 0], [50, 0], [100, 0]], c = V.polyLen(pts), a = V.along(pts, c, 75);
check("polyLen / along: lengths, a point and its direction", c[2] === 100 && near(a.x, 75) && near(a.y, 0) && near(a.dx, 1));
const band = V.varBand(pts, false, 10, [{ t: 0, w: 0 }, { t: 1, w: 2 }]);
const ys = band[0].map((p) => p[1]);
check("varBand (open): one ring - nothing wide at the start, 20 px across (±10) at the end", band.length === 1 && near(Math.max(...ys), 10) && near(Math.min(...ys), -10) && band[0].some((p) => near(p[0], 0) && near(p[1], 0)));
const sq = V.varBand([[0, 0], [100, 0], [100, 100], [0, 100]], true, 10, [{ t: 0, w: 1 }, { t: 1, w: 1 }]);
check("varBand (closed): the outer and the inner edge (filled even-odd)", sq.length === 2 && sq[0].length === sq[1].length);
check("BRUSHES: seven built-in strokes, each rings in u 0..1, v -0.5..0.5", V.BRUSHES.length === 7 && V.BRUSHES.every(([k]) => { const r = V.brushUnit(k); return r.length >= 1 && r.every((ring) => ring.length >= 3 && ring.every(([u, v]) => u >= -0.05 && u <= 1.05 && v >= -0.55 && v <= 0.55)); }));
const arrow = V.mapBrush(V.brushUnit("arrow"), [[0, 0], [200, 0]], 40);
const ax = arrow[0].map((p) => p[0]), ay = arrow[0].map((p) => p[1]);
check("mapBrush (straight): the arrow along x, 40 px across, its point at the end", near(Math.max(...ax), 200, 0.01) && near(Math.max(...ay), 20, 0.01) && near(Math.min(...ay), -20, 0.01));
const bent = V.mapBrush(V.brushUnit("arrow"), [[0, 0], [100, 0], [100, 100]], 20);
check("mapBrush (bent): the brush follows the turn - its point ends at (100, 100)", bent[0].some((p) => near(p[0], 100, 0.01) && near(p[1], 100, 0.01)) && bent[0].some((p) => p[1] > 50));
const tb = V.toBrush({ subs: [{ closed: true, pts: [[10, 20], [110, 20], [110, 40], [10, 40]].map(([x, y]) => ({ x, y, ix: x, iy: y, ox: x, oy: y })) }] });
check("toBrush: a shape's box becomes the brush space (wide: along x)", tb && tb[0].every(([u, v]) => u >= 0 && u <= 1 && v >= -0.5 && v <= 0.5) && tb[0].some(([u]) => u === 1));
const sm = V.smooth([[0, 0], [10, 10], [20, 0], [30, 10], [40, 0]], 1);
check("smooth: the ends kept, the zig-zag evened out", sm[0][1] === 0 && sm[4][1] === 0 && sm[2][1] > 0 && sm[2][1] < 10);
check("nearestOn: the nearest point of a polyline", near(V.nearestOn([[0, 0], [100, 0]], [40, 30]).d, 30) && near(V.nearestOn([[0, 0], [100, 0]], [40, 30]).x, 40));
const old = [[0, 0], [50, 0], [100, 0]];
const j = V.liveMerge(old, [[104, 2], [150, 0], [200, 0]], 20, true);
check("liveMerge: a stroke starting at the sketch's end carries it on (join)", j.kind === "join" && j.pts.length === 5 && j.pts[4][0] === 200);
const jr = V.liveMerge(old, [[-60, 0], [-30, 0], [-4, 1]], 20, true);
check("…one ending at its start comes before it", jr.kind === "join" && jr.pts[0][0] === -60);
const ad = V.liveMerge(old, [[10, 8], [50, 8], [90, 8]], 20, true);
check("liveMerge: a stroke along the sketch pulls it there (adjust - the middle moves toward it)", ad.kind === "adjust" && ad.pts[1][1] > 2 && ad.pts[1][1] < 8);
check("liveMerge: far away = a new curve; adjust off = no adjusting", V.liveMerge(old, [[0, 200], [100, 200]], 20, true).kind === "new" && V.liveMerge(old, [[30, 8], [50, 8], [70, 8]], 20, false).kind === "new");
const rd = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const bz = rd("ext/imageeditdock/pcbezier.js"), dr = rd("ext/imageeditdock/pcdraw.js"), vl = rd("ext/imageeditdock/pcvline.js"), ui = rd("ext/imageeditdock/pcui.js"), ie = rd("ext/imageeditdock/imageedit.js"), ext = JSON.parse(rd("ext/imageeditdock/ext.json"));
check("pcbezier.drawLine fills a variable outline (drawVar) instead of stroking it - the arrowheads as before", /const vdone = !!\(root\.PCVarLine && root\.PCVarLine\.drawVar\(g, s, P, w\)\)/.test(bz) && /if \(!vdone && P\.open\.length\)/.test(bz));
check("Artistic Media: + Brush (E.artBrush - the bar's brush list, ＋ save, ↝ the picked line)", /\["brush", "Brush"\]/.test(dr) && /o\.mode === "brush" && E\.artBrush \? E\.artBrush\.path\(pts, o\)/.test(dr) && /E\.artBrush\.bind\(o,/.test(dr));
check("the Shape tool's elastic mode (⥈): picked nodes by their nearness to the held one", /id="vlElastic"/.test(vl) && /S\.vlElastic && sh\.grab && sh\.list\.length > 1/.test(vl) && /grab: \[h\.s, h\.i\]/.test(vl));
check("the tools: LiveSketch last in F5, Variable Outline in F10 (icons); installed after the symmetry, in ext.json after it", /\["cmedia", "Artistic Media Tool"\], \["livesketch", "LiveSketch Tool"\]\]/.test(ui) && /\["shapetool", "Shape Tool \(nodes\)"\], \["varline", "Variable Outline Tool"\]/.test(ui) && /\n    livesketch: '/.test(ui) && /\n    varline: '/.test(ui)
  && /PCVSym\.install\(E\);[^\n]*\n\s*if \(win\.PCVarLine/.test(ie) && ext.scripts.indexOf("pcvarline.js") === ext.scripts.indexOf("pcvsym.js") + 1);
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
