#!/usr/bin/env node
/* bitGen Studio 3.601.0 - THE STRESS TEST HOLDS FOR SLENDER, HOLLOW THINGS (Tim, 1 Jan 2027: "now i would like to build a bicycle ... it can go through wind tunnel and stress tests too"). A slanted thin tube
 * came out 8 to 60 times too soft and the sums did not settle: its skin was a staircase of cubes that touched at their edges only. Held against the textbook here. */
"use strict";
const path = require("path"), SC = require(path.join(__dirname, "..", "ext", "pushpulldock", "ppstresscalc.js"));
let pass = 0, fail = 0; const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
/** a round bar from a to b (mm), closed */
const cyl = (a, b, r, n = 40) => { const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d), z = d.map((v) => v / l), X = [0, 1, 0], Y = [z[2], 0, -z[0]], P = (c, i) => c.map((v, k) => v + r * (Math.cos(2 * Math.PI * i / n) * X[k] + Math.sin(2 * Math.PI * i / n) * Y[k])), o = []; for (let i = 0; i < n; i++) { const A = P(a, i), B = P(a, i + 1), C = P(b, i), E = P(b, i + 1); o.push(...A, ...C, ...B, ...B, ...C, ...E, ...a, ...A, ...B, ...b, ...E, ...C); } return Float32Array.from(o.map((v) => v / 1000)); };
const solve = (B, o) => { const g = SC.solve(B, o); let s, n = 0; do { s = g.next(); n++; } while (!s.done); return s.value; };
/** a tube 600 long, 40 wide, held at one end, 100 N across the other */
function tube(slant, N, skin, F) {
  const a = slant * Math.PI / 180, d = [Math.cos(a), 0, Math.sin(a)], r = 20, B = SC.build([cyl([0, 0, 0], d.map((v) => v * 600), r)], { n: N, skin }), [nx, ny] = B.N, L0 = [], L1 = [];
  for (let i = 0; i < B.f.length; i++) if (B.f[i]) { const x = i % nx, q = (i - x) / nx, y = q % ny, z = (q - y) / ny, p = [x, y, z].map((v, k) => (B.box.o[k] + (v + 0.5) * B.h) * 1000), s = p[0] * d[0] + p[2] * d[2]; if (s < 15) L0.push(i); if (s > 585) L1.push(i); }
  const R = solve(B, { mat: "carbon", hold: L0, push: [{ at: L1, F: F || [0, 100, 0] }] }), rm = r - (skin || r) / 2, I = skin ? Math.PI * rm ** 3 * skin : Math.PI * r ** 4 / 4, l = 577; return { mm: R.moves * 1000, book: 100 * l ** 3 / (3 * 55000 * I), mpa: R.mpa, bookS: 100 * l * (skin ? rm : r) / I, g: R.mass * 1000, bookG: 2 * Math.PI * rm * skin * 600 * 1.58e-3, it: R.it, ok: R.ok, B, R };
}
for (const s of [0, 35, 50]) { const t = tube(s, 160, 1.3); check("a thin tube, slanted " + s + "°: bends as the book says (within 20 %), settled", t.ok && t.mm / t.book > 0.9 && t.mm / t.book < 1.2, [t.mm, t.book, t.it]); check("...its stress too, and it weighs what it weighs", Math.abs(t.mpa / t.bookS - 1) < 0.2 && Math.abs(t.g / t.bookG - 1) < 0.15, [t.mpa, t.bookS, t.g, t.bookG]); }
{ const t = tube(35, 160, 1.3); check("it settles in a few hundred rounds (6000 were not enough)", t.it < 900, t.it); }
{ const t = tube(35, 160, 1.3, [70, 0, 70]), u = tube(35, 160, 1.3, [-70, 0, -70]); check("pushed the other way: the same, turned round", Math.abs(t.mm - u.mm) < 1e-3 * t.mm + 1e-9, [t.mm, u.mm]); }
{ const t = tube(35, 130, 0); check("a solid slanted bar: as the book says", t.ok && Math.abs(t.mm / t.book - 1) < 0.15, [t.mm, t.book]); }
/* the skin: closed, and no more than there is */
{ const t = tube(50, 140, 1.3), { B } = t, [nx, ny, nz] = B.N; let hole = 0; for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) { const i = x + nx * (y + ny * z); if (!B.V[i] || B.f[i]) continue; for (let c = -1; c <= 1; c++) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (Math.abs(a) + Math.abs(b) + Math.abs(c) < 3 && !B.V[i + a + nx * (b + ny * c)]) hole++; } check("from the hollow inside there is no way out, not even over an edge", hole === 0, hole); check("no cube holds more than itself", B.f.every((v) => v >= 0 && v <= 1)); }
{ const box = (x, y, z) => { const c = [[0, 0, 0], [x, 0, 0], [x, y, 0], [0, y, 0], [0, 0, z], [x, 0, z], [x, y, z], [0, y, z]], q = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]; return Float32Array.from(q.flatMap(([a, b, d, e]) => [a, b, d, a, d, e].flatMap((k) => c[k]))); }, B = SC.build([box(1, 0.4, 0.3)], { n: 60, skin: 2 }); let m = 0; for (const v of B.f) m += v * B.h ** 3; const real = 2 * (0.4 + 0.3 + 0.12) * 0.002; check("a flat box: its walls hold as much as real walls of 2 mm", Math.abs(m / real - 1) < 0.08, [m, real]); }
console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
