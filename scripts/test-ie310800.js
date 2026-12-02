#!/usr/bin/env node
/* bitGen Studio 3.108.0: the Distort tool's vector brushes (pcsculpt.js) - smear, twirl, attract / repel, roughen, smooth -
 * and centreline traces with each stroke's own width (pctrace.js). Tim: "finish up the corel gap please". */
"use strict";
const fs = require("fs"), path = require("path");
const C = require("../ext/imageeditdock/pcsculpt.js"), T = require("../ext/imageeditdock/pctrace.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
/* a 200 × 100 rectangle as polylines */
const rect = () => [{ pts: C.densify([[0, 0], [200, 0], [200, 100], [0, 100]], true, 3), closed: true, op: "add" }];
const near = (P, x, y, r) => P[0].pts.filter((p) => Math.hypot(p[0] - x, p[1] - y) < r);
check("falloff: 1 in the middle, 0 at the rim and past it, soft between", C.falloff(0, 10) === 1 && C.falloff(10, 10) === 0 && C.falloff(20, 10) === 0 && C.falloff(5, 10) > 0.4 && C.falloff(5, 10) < 0.7);
const d0 = C.densify([[0, 0], [10, 0]], false, 3);
check("densify: points put in so none are more than 3 apart; a closed ring doesn't repeat its first point", d0.every((p, i) => !i || p[0] - d0[i - 1][0] <= 3) && d0.length === 5 && C.densify([[0, 0], [9, 0], [9, 9], [0, 0]], true, 100).length === 3, d0);
let P = rect(); const top0 = near(P, 100, 0, 2).length;
C.dab(P, "smear", 100, 0, 30, 0, 0, -20);
const topMid = P[0].pts.filter((p) => Math.abs(p[0] - 100) < 2).map((p) => p[1]);
check("smear: the top edge under the brush pulled up by the drag (≈ 20 px at the middle), the far side not moved", top0 > 0 && Math.min(...topMid) < -17 && P[0].pts.some((p) => Math.abs(p[1] - 100) < 1e-9 && Math.abs(p[0] - 100) < 2), topMid);
check("smear: the rest of the edge where it was (outside the brush)", P[0].pts.filter((p) => p[1] === 0 && (p[0] < 65 || p[0] > 135)).length > 10);
P = rect(); C.dab(P, "attract", 100, 20, 40, 0.5);
const pulled = P[0].pts.filter((p) => Math.abs(p[0] - 100) < 2 && p[1] < 50).map((p) => p[1]);
check("attract: the edge drawn towards the brush's middle (top edge moves down)", Math.max(...pulled) > 4, pulled);
P = rect(); C.dab(P, "attract", 100, 20, 40, -0.5);
check("repel (attract < 0): the edge pushed away (top edge moves up)", Math.min(...P[0].pts.filter((p) => Math.abs(p[0] - 100) < 2 && p[1] < 50).map((p) => p[1])) < -4);
P = rect(); const before = JSON.stringify(P); C.dab(P, "twirl", 200, 50, 30, 0.5);
const moved = P[0].pts.filter((p) => Math.hypot(p[0] - 200, p[1] - 50) < 30 && Math.abs(p[0] - 200) > 1);
check("twirl: the edge under the brush turned round its middle (points leave the right side), the rest kept", moved.length > 3 && P[0].pts.some((p) => p[0] === 0 && p[1] === 50) && JSON.stringify(P) !== before, moved.length);
P = rect(); const done = new Set(); const n1 = C.roughen(P, 100, 0, 30, 5, 6, done);
const ys = P[0].pts.filter((p) => Math.abs(p[0] - 100) < 25 && Math.abs(p[1]) < 10).map((p) => p[1]);
check("roughen: the edge under the brush gets teeth both sides of it (±), spaced", n1 >= 5 && ys.some((y) => y > 2) && ys.some((y) => y < -2), { n1, ys });
const n2 = C.roughen(P, 100, 0, 30, 5, 6, done);
check("roughen: once a stroke - painting the same place again adds no more teeth", n2 <= 2, n2);
/* smooth: a jagged line becomes straighter */
const jag = [{ pts: Array.from({ length: 41 }, (_, i) => [i * 5, i % 2 ? 6 : -6]), closed: false, op: "add" }];
const rough0 = Math.max(...jag[0].pts.map((p) => Math.abs(p[1])));
for (let i = 0; i < 6; i++) C.dab(jag, "smooth", 100, 0, 200, 0.8);
const rough1 = Math.max(...jag[0].pts.slice(5, 36).map((p) => Math.abs(p[1])));
check("smooth: the bumps evened out (±6 -> well under 1), the ends kept", rough1 < 1 && jag[0].pts[0][1] === -6 && jag[0].pts[40][1] === -6, { rough0, rough1 });
check("BRUSHES: smear, twirl, attract, repel, roughen, smooth", C.BRUSHES.map(([k]) => k).join() === "smear,twirl,attract,repel,roughen,smooth" && C.isBrush("twirl") && !C.isBrush("zipper"));
/* per-stroke widths: a 9 px line and a 3 px line */
const W = 200, H = 120, px = new Uint8ClampedArray(W * H * 4).fill(255);
const blk = (x0, y0, x1, y1) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * W + x) * 4; px[i] = px[i + 1] = px[i + 2] = 0; } };
blk(10, 20, 190, 29); blk(10, 80, 190, 83);
const ce = T.traceCentre(px, W, H, {}), ws = ce.paths.map((p) => p.width).sort((a, b) => a - b);
check("traceCentre: each stroke its own width - the thick line ≈ 9, the thin ≈ 3", ce.paths.length === 2 && ws[0] >= 2 && ws[0] <= 4 && ws[1] >= 8 && ws[1] <= 10, ws);
const sc = fs.readFileSync(path.join(__dirname, "../ext/imageeditdock/pcsculpt.js"), "utf8"), tr = fs.readFileSync(path.join(__dirname, "../ext/imageeditdock/pctrace.js"), "utf8");
check("editor: the brushes are on the Distort tool's bar (Brush, Strength, roughen's Size / Spacing), [ ] size, a stroke = one undo step", /D0\.options = function/.test(sc) && /id="scR"/.test(sc) && /id="scS"/.test(sc) && /id="scT"/.test(sc) && /ev\.key === "\["/.test(sc) && /E\.commitLive\(g\.k\)/.test(sc));
check("editor: centreline strokes grouped by width - one layer a width (\"Centreline <w> px\")", /"Centreline " \+ sw \+ " px"/.test(tr));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
