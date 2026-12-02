#!/usr/bin/env node
/* bitGen Studio 3.120.0: the Shaper (rough -> clean shapes; scribble = cut / merge) and the Join tool (pcshaper.js).
 * Tim: "please fix these and go next" (docs/ILLUSTRATOR-GAP.md Round F item 1). */
"use strict";
const fs = require("fs"), path = require("path");
const P = require("../ext/imageeditdock/pcshaper.js"), Q = require("../ext/imageeditdock/pcpath.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647 - 0.5) * 2; };
const walk = (corners, step, jit, close) => { const out = []; const C = close ? corners.concat([corners[0]]) : corners; for (let i = 0; i + 1 < C.length; i++) { const [a, b] = [C[i], C[i + 1]], n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let k = 0; k < n; k++) out.push([a[0] + (b[0] - a[0]) * k / n + rnd() * jit, a[1] + (b[1] - a[1]) * k / n + rnd() * jit]); } if (close) out.push([C[C.length - 1][0] + 4, C[C.length - 1][1] + 3]); else out.push(C[C.length - 1]); return out; };
const ring = (cx, cy, rx, ry, n, jit, rot) => { const o = []; for (let k = 0; k <= n; k++) { const a = (rot || 0) + k / n * Math.PI * 2; o.push([cx + Math.cos(a) * rx + rnd() * jit, cy + Math.sin(a) * ry + rnd() * jit]); } return o; };
const c1 = P.classify(walk([[10, 10], [210, 40]], 4, 1.5, false));
check("classify: a rough straight stroke = a line from its start to its end", c1 && c1.kind === "line" && Math.abs(c1.x0 - 10) < 3 && Math.abs(c1.x1 - 210) < 1, c1);
const c2 = P.classify(walk([[100, 100], [300, 104], [297, 200], [98, 196]], 5, 2.5, true));
check("classify: a rough rectangle (sides a bit off, wobbly) = a clean rectangle over its box", c2 && c2.kind === "rect" && Math.abs(c2.x - 98) < 6 && Math.abs(c2.w - 205) < 10 && Math.abs(c2.h - 100) < 10, c2);
const rot = (x, y, a) => [200 + (x - 200) * Math.cos(a) - (y - 150) * Math.sin(a), 150 + (x - 200) * Math.sin(a) + (y - 150) * Math.cos(a)], tq = [[120, 90], [280, 90], [280, 210], [120, 210]].map(([x, y]) => rot(x, y, 0.5));
const c3 = P.classify(walk(tq, 5, 2, true));
check("classify: a turned rectangle = a four-sided shape on its corners", c3 && c3.kind === "quad" && c3.pts.length === 4, c3);
const c4 = P.classify(walk([[100, 300], [200, 120], [300, 300]], 5, 2.5, true));
check("classify: a rough triangle = a triangle on its 3 corners", c4 && c4.kind === "triangle" && c4.pts.length === 3, c4);
const c5 = P.classify(ring(200, 200, 90, 60, 80, 3));
check("classify: a wobbly oval = an ellipse over its box", c5 && c5.kind === "ellipse" && Math.abs(c5.w - 180) < 12 && Math.abs(c5.h - 120) < 12, c5);
const hex = []; for (let k = 0; k < 6; k++) hex.push([200 + Math.cos(k * Math.PI / 3) * 100, 200 + Math.sin(k * Math.PI / 3) * 100]);
const c6 = P.classify(walk(hex, 5, 1.5, true));
check("classify: a rough hexagon = a 6-sided polygon", c6 && c6.kind === "polygon" && c6.sides === 6, c6);
const zz = []; for (let k = 0; k < 14; k++) zz.push([100 + (k % 2) * 80 + rnd() * 3, 100 + k * 6]);
const c7 = P.classify(walk(zz, 4, 1, false));
check("classify: a zig-zag = a scribble (cut / merge)", c7 && c7.kind === "scribble", c7 && c7.kind);
const arc = []; for (let k = 0; k <= 30; k++) arc.push([200 + Math.cos(Math.PI + k / 30 * Math.PI * 0.8) * 100, 200 + Math.sin(Math.PI + k / 30 * Math.PI * 0.8) * 100]);
check("classify: an open curve that is not a line = nothing meant (null)", P.classify(arc) === null);
{ // accuracy over many rough drawings (seeded): 30 wobbly ovals, 60 polygons of 3 - 8 sides
  let ok = 0, tot = 0; for (let r = 0; r < 5; r++) for (const [rx, ry, j] of [[100, 100, 2], [80, 40, 3], [60, 60, 4], [150, 90, 2], [40, 40, 1.5], [120, 60, 5]]) { tot++; if (P.classify(ring(200, 200, rx, ry, 90, j)).kind === "ellipse") ok++; }
  let pk = 0, pt = 0; for (let r = 0; r < 5; r++) for (const n of [3, 4, 5, 6, 7, 8]) for (const j of [1, 2.5]) { const c = []; for (let k = 0; k < n; k++) c.push([200 + Math.cos(k * 2 * Math.PI / n + 0.3 + r) * 100, 200 + Math.sin(k * 2 * Math.PI / n + 0.3 + r) * 100]); const pts = []; for (let i = 0; i < n; i++) { const a = c[i], b = c[(i + 1) % n]; for (let k = 0; k < 20; k++) pts.push([a[0] + (b[0] - a[0]) * k / 20 + rnd() * j, a[1] + (b[1] - a[1]) * k / 20 + rnd() * j]); } pts.push([pts[0][0] + 2, pts[0][1] + 2]); const q = P.classify(pts); pt++; if ((n === 3 && q.kind === "triangle") || (n === 4 && /^(quad|rect)$/.test(q.kind)) || (n > 4 && q.kind === "polygon" && q.sides === n)) pk++; }
  check("classify over many rough drawings: ovals >= 90 % ellipses, polygons of 3 - 8 sides all right", ok / tot >= 0.9 && pk === pt, { ovals: ok + "/" + tot, polygons: pk + "/" + pt });
}
// the Join tool
const sub = (pts, closed) => ({ closed: !!closed, op: "add", pts: pts.map(([x, y]) => Q.anchor(x, y)) });
const j1 = P.joinSubs(sub([[0, 0], [100, 0]]), sub([[90, -10], [90, 50]]));
check("joinSubs: ends that CROSS are trimmed back to the crossing - (0,0) (90,0) (90,50)", j1.trimmed && j1.pts.length === 3 && Math.abs(j1.pts[1].x - 90) < 0.5 && Math.abs(j1.pts[1].y) < 0.5 && j1.pts[2].y === 50, j1.pts.map((p) => [p.x, p.y]));
const j2 = P.joinSubs(sub([[0, 0], [100, 0]]), sub([[100.6, 0], [100, 60]]), 1.5);
check("joinSubs: ends that touch = one node half way", !j2.trimmed && j2.pts.length === 3 && Math.abs(j2.pts[1].x - 100.3) < 1e-6, j2.pts.map((p) => [p.x, p.y]));
const j3 = P.joinSubs(sub([[0, 0], [100, 0]]), sub([[130, 20], [130, 60]]), 1.5);
check("joinSubs: ends apart = a straight join (all four nodes)", j3.pts.length === 4 && j3.pts[2].x === 130);
const cl = P.closeSub(sub([[20, -10], [20, 100], [120, 100], [120, 0], [0, 0]]));
check("closeSub: a path whose end crosses its start - trimmed to the loop between, closed (the crossing (20,0) + 3 corners)", cl.closed && cl.pts.length === 4 && Math.abs(cl.pts[0].x - 20) < 0.5 && Math.abs(cl.pts[0].y) < 0.5, cl.pts.map((p) => [Math.round(p.x), Math.round(p.y)]));
const cl2 = P.closeSub(sub([[0, 0], [100, 0], [100, 100], [0.5, 0.5]]));
check("closeSub: ends that touch = closed on one node; apart = closed straight", cl2.closed && cl2.pts.length === 3 && P.closeSub(sub([[0, 0], [100, 0], [100, 100]])).pts.length === 3);
const X = P.crossings([0, 0, 33, 0, 66, 0, 100, 0], [50, -50, 50, -16, 50, 16, 50, 50]);
check("crossings: two segments crossing at (50, 0), t = 0.5 on both", X.length === 1 && Math.abs(X[0].ta - 0.5) < 0.02 && Math.abs(X[0].tb - 0.5) < 0.02);
const src = fs.readFileSync(path.join(__dirname, "../ext/imageeditdock/pcshaper.js"), "utf8");
check("editor: Layer ▸ ✎ Shaper (Shift+N) and ⟗ Join Tool; a scribble = Shape Builder's regions (merge / cut); each one undo step", /"layer\.shaper", "✎ Shaper", "Shift\+N"/.test(src) && /"layer\.jointool", "⟗ Join Tool"/.test(src) && /SB\.commit\(ids, ids\.length === 1\)/.test(src) && /E\.structOp\("join"/.test(src) && /E\.structOp\("shaper: "/.test(src));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
