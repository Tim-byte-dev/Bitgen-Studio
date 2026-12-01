#!/usr/bin/env node
/* bitGen Studio 3.106.0: Trace Picture - colour, outline and centreline tracing (pctrace.js), with an optional
 * line-art pass through the local ControlNet preprocessor. Tim: "then do image tracinig (we could use controlnet lineart)". */
"use strict";
const fs = require("fs"), path = require("path");
const T = require("../ext/imageeditdock/pctrace.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
/* a small test picture: white, a red disc with a white hole, a blue box */
const W = 120, H = 80, px = new Uint8ClampedArray(W * H * 4);
const put = (x, y, c) => { const i = (y * W + x) * 4; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = 255; };
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const d = Math.hypot(x - 35, y - 40);
  put(x, y, d < 25 && d >= 10 ? [210, 30, 30] : (x >= 75 && x < 110 && y >= 20 && y < 55 ? [30, 60, 200] : [255, 255, 255]));
}
const pal = T.kmeans(px, 3, 1);
const has = (c) => pal.some((p) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) < 20);
check("kmeans: 3 colours find the white, the red and the blue", pal.length === 3 && has([255, 255, 255]) && has([210, 30, 30]) && has([30, 60, 200]), pal);
check("kmeans: seeded - the same palette every time", JSON.stringify(T.kmeans(px, 3, 1)) === JSON.stringify(pal));
const lab = T.labelsOf(px, W, H, pal), red = pal.findIndex((p) => p[0] > 150 && p[1] < 100);
check("labelsOf: each pixel gets its nearest colour", lab[40 * W + 35 + 17] === red && lab[40 * W + 35] !== red);
check("ringArea: a 10 × 10 square = ±100 (sign = winding)", Math.abs(Math.abs(T.ringArea([[0, 0], [10, 0], [10, 10], [0, 10]])) - 100) < 1e-9 && T.ringArea([[0, 0], [10, 0], [10, 10], [0, 10]]) === -T.ringArea([[0, 10], [10, 10], [10, 0], [0, 0]]));
const outer = [[0, 0], [100, 0], [100, 100], [0, 100]], hole = [[30, 30], [70, 30], [70, 70], [30, 70]], o = T.orient([outer, hole]);
const A = (q) => T.ringArea(q.pts);
check("orient: a hole winds the other way from its outline (so a nonzero fill leaves it empty), and is marked a hole", Math.sign(A(o[0])) === -Math.sign(A(o[1])) && !o[0].hole && o[1].hole, o.map(A));
const tc = T.traceColour(px, W, H, { colors: 3, dropWhite: true, seed: 1 });
const r = tc.find((s) => /^#d/.test(s.color)), b = tc.find((s) => /^#1|^#2/.test(s.color));
check("traceColour: white dropped; a red and a blue shape, the bigger one first", tc.length === 2 && r && b && tc[0].area >= tc[1].area, tc.map((s) => [s.color, s.area, s.rings.length]));
check("traceColour: the red ring keeps its hole (2 rings, opposite winding)", r && r.rings.length === 2 && Math.sign(A(r.rings[0])) === -Math.sign(A(r.rings[1])) && r.rings.filter((q) => q.hole).length === 1, r && r.rings.map(A));
const ra = r ? Math.abs(A(r.rings.find((q) => !q.hole))) - Math.abs(A(r.rings.find((q) => q.hole))) : 0, want = Math.PI * (25 * 25 - 10 * 10);
check("traceColour: the red ring's area ≈ π(25² − 10²) (within 12%)", Math.abs(ra - want) / want < 0.12, { ra, want });
const ba = b ? Math.abs(A(b.rings[0])) : 0;
check("traceColour: the blue box ≈ 35 × 35 (within 12%)", b && b.rings.length === 1 && Math.abs(ba - 1225) / 1225 < 0.12, ba);
const ol = T.traceColour(px, W, H, { mode: "outline" });
check("outline mode: one dark shape (everything under the threshold), no white", ol.length === 1 && ol[0].color === "#000000", ol.map((s) => s.color));
/* a line drawing: two 3 px black lines on white */
const lw = 140, lh = 60, ln = new Uint8ClampedArray(lw * lh * 4).fill(255);
for (let x = 10; x < 130; x++) for (let y = 14; y < 17; y++) { const i = (y * lw + x) * 4; ln[i] = ln[i + 1] = ln[i + 2] = 0; }
for (let y = 25; y < 55; y++) for (let x = 60; x < 63; x++) { const i = (y * lw + x) * 4; ln[i] = ln[i + 1] = ln[i + 2] = 0; }
const ce = T.traceCentre(ln, lw, lh, {});
const len = (p) => p.pts.reduce((s, q, i) => i ? s + Math.hypot(q[0] - p.pts[i - 1][0], q[1] - p.pts[i - 1][1]) : 0, 0);
const lens = ce.paths.map(len).sort((a, c) => c - a);
check("traceCentre: the two lines become two single strokes (~120 px and ~30 px)", ce.paths.length === 2 && lens[0] > 105 && lens[1] > 22 && lens[1] < 35, lens);
check("traceCentre: the stroke width is the lines' width (3 px)", ce.width >= 2 && ce.width <= 4, ce.width);
check("traceCentre: the long line runs along y ≈ 15", ce.paths.some((p) => len(p) > 105 && p.pts.every((q) => Math.abs(q[1] - 15) < 1.6)));
const sc = fs.readFileSync(path.join(__dirname, "../ext/imageeditdock/pctrace.js"), "utf8");
check("editor: Layer ▸ Trace Picture…, the dialog (mode, colours, smoothing, detail, drop white, line art, hide the original)", /"layer\.trace", "Trace Picture…"/.test(sc) && ["trMode", "trColors", "trSmooth", "trDetail", "trWhite", "trLineart", "trHide", "trGo"].every((id) => sc.includes('id="' + id + '"')));
check("editor: traced in a busy pill, one undo step, shapes grouped 'Traced …'", /H3Busy/.test(sc) && /structOp\("trace picture"/.test(sc) && /"Traced "/.test(sc));
check("line art: the local ControlNet preprocessor (E.api.preprocess 'lineart'); if it isn't there, the picture is traced as it is", /api\.preprocess\(blob, "lineart"/.test(sc) && /tracing the picture as it is/.test(sc));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
