#!/usr/bin/env node
/* bitGen Studio 3.302.0: ▽ DECIMATE A BIG MESH in the 📏 Sketcher (ext/pushpulldock/ppdecimate.js) - Forma idea 8: quadric error
 * edge collapse. A sphere stays closed, facing out, round; a flat grid stays flat with its outline; a finely split cube keeps its
 * corners; the wiring. */
"use strict";
const path = require("path"), fs = require("fs");
const ROOT = path.join(__dirname, "..");
const DC = require(path.join(ROOT, "ext", "pushpulldock", "ppdecimate.js"));
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 400))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const edges = (T) => { const E = new Map(); T.forEach((t) => t.v.forEach((a, k) => { const b = t.v[(k + 1) % 3], key = a < b ? a + "_" + b : b + "_" + a; E.set(key, (E.get(key) || 0) + 1); })); return E; };
const closed = (T) => [...edges(T).values()].every((c) => c === 2);
const euler = (V, T) => new Set(T.flatMap((t) => t.v)).size - edges(T).size + T.length;
const nrm = (V, t) => { const [a, b, c] = t.v.map((i) => V[i]); const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; return [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; };
// a UV sphere r 1: 40 round, 20 up (poles fans), facing out
const SV = [[0, 0, 1]], ST = [], NU = 40, NV = 20;
for (let j = 1; j < NV; j++) { const th = (Math.PI * j) / NV; for (let i = 0; i < NU; i++) { const ph = (2 * Math.PI * i) / NU; SV.push([Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)]); } }
SV.push([0, 0, -1]); const S = SV.length - 1, at = (j, i) => 1 + (j - 1) * NU + (i % NU);
for (let i = 0; i < NU; i++) ST.push({ v: [0, at(1, i), at(1, i + 1)] });
for (let j = 1; j < NV - 1; j++) for (let i = 0; i < NU; i++) { ST.push({ v: [at(j, i), at(j + 1, i), at(j + 1, i + 1)] }); ST.push({ v: [at(j, i), at(j + 1, i + 1), at(j, i + 1)] }); }
for (let i = 0; i < NU; i++) ST.push({ v: [S, at(NV - 1, i + 1), at(NV - 1, i)] });
const out0 = ST.every((t) => { const n = nrm(SV, t), c = t.v.map((i) => SV[i]).reduce((s, p) => [s[0] + p[0], s[1] + p[1], s[2] + p[2]], [0, 0, 0]); return n[0] * c[0] + n[1] * c[1] + n[2] * c[2] > 0; });
check("the test sphere: 1520 triangles, closed, facing out", ST.length === 1520 && closed(ST) && out0);
const t0 = Date.now(), d = DC.decimate(SV, ST, 380);
const outward = d.T.every((t) => { const n = nrm(d.V, t), c = t.v.map((i) => d.V[i]).reduce((s, p) => [s[0] + p[0], s[1] + p[1], s[2] + p[2]], [0, 0, 0]); return n[0] * c[0] + n[1] * c[1] + n[2] * c[2] > 0; });
const rr = d.V.map((p) => Math.hypot(...p));
check("to 25 %: 380 triangles (or a few under), quick", d.T.length <= 380 && d.T.length >= 370 && Date.now() - t0 < 5000, { n: d.T.length, ms: Date.now() - t0 });
check("still closed, Euler 2 (a sphere), every face facing out", closed(d.T) && euler(d.V, d.T) === 2 && outward, { closed: closed(d.T), e: euler(d.V, d.T), outward });
check("still round: every point within 3 % of the radius", rr.every((r) => Math.abs(r - 1) < 0.03), [Math.min(...rr), Math.max(...rr)]);
const d10 = DC.decimate(SV, ST, 152);
check("to 10 %: closed, Euler 2, within 8 %", d10.T.length <= 152 && closed(d10.T) && euler(d10.V, d10.T) === 2 && d10.V.every((p) => Math.abs(Math.hypot(...p) - 1) < 0.08), d10.T.length);
// a flat open grid 20 x 20 squares (800 triangles) on z = 0, 0..1
const GV = [], GT = [], N = 20; for (let y = 0; y <= N; y++) for (let x = 0; x <= N; x++) GV.push([x / N, y / N, 0]);
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = y * (N + 1) + x, b = a + 1, c = a + N + 2, e = a + N + 1; GT.push({ v: [a, b, c] }); GT.push({ v: [a, c, e] }); }
const g = DC.decimate(GV, GT, 80), bx = (V) => [0, 1].map((k) => [Math.min(...V.map((p) => p[k])), Math.max(...V.map((p) => p[k]))]);
const area = (V, T) => T.reduce((s, t) => s + Math.hypot(...nrm(V, t)) / 2, 0);
check("a flat grid to 10 %: still flat, its outline kept (the same square, the same area 1)", g.T.length <= 80 && g.V.every((p) => Math.abs(p[2]) < 1e-9) && JSON.stringify(bx(g.V)) === JSON.stringify([[0, 1], [0, 1]]) && Math.abs(area(g.V, g.T) - 1) < 1e-9, { n: g.T.length, bx: bx(g.V), a: area(g.V, g.T) });
// a cube -1..1, each face a 6 x 6 grid (432 triangles): simplified to almost nothing, its 8 corners stay
const CV = [], CT = [], key = new Map(), vid = (p) => { const k = p.map((x) => Math.round(x * 1e6)).join(); if (!key.has(k)) { key.set(k, CV.length); CV.push(p); } return key.get(k); }, M6 = 6;
const sides = [[[0, 1, 2], 1], [[0, 1, 2], -1], [[1, 2, 0], 1], [[1, 2, 0], -1], [[2, 0, 1], 1], [[2, 0, 1], -1]];
sides.forEach(([ax, s]) => { const P = (u, v) => { const p = [0, 0, 0]; p[ax[0]] = u; p[ax[1]] = v; p[ax[2]] = s; return p; };
  for (let j = 0; j < M6; j++) for (let i = 0; i < M6; i++) { const u0 = -1 + (2 * i) / M6, u1 = u0 + 2 / M6, v0 = -1 + (2 * j) / M6, v1 = v0 + 2 / M6; let q = [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)].map(vid);
    const n = nrm(CV, { v: [q[0], q[1], q[2]] }); if (n[ax[2]] * s < 0) q = q.reverse(); CT.push({ v: [q[0], q[1], q[2]] }); CT.push({ v: [q[0], q[2], q[3]] }); } });
check("the test cube: 432 triangles, closed", CT.length === 432 && closed(CT));
const c = DC.decimate(CV, CT, 12);
const corners = c.V.filter((p) => p.every((x) => Math.abs(Math.abs(x) - 1) < 1e-6)).length, onBox = c.V.every((p) => Math.abs(Math.max(...p.map(Math.abs)) - 1) < 1e-6);
check("cut down to 12 triangles: the 8 corners kept, every point still on the box, closed", c.T.length === 12 && corners === 8 && onBox && closed(c.T), { n: c.T.length, corners, onBox });
check("a target above the count: unchanged", DC.decimate(CV, CT, 1000).T.length === 432);
check("triangulate: a quad -> 2, a pentagon -> 3, the colour kept", JSON.stringify(DC.triangulate([{ v: [0, 1, 2, 3], mat: "#f00" }, { v: [4, 5, 6, 7, 8] }]).map((t) => t.v.length + (t.mat || ""))) === JSON.stringify(["3#f00", "3#f00", "3", "3", "3"]));
const EX = JSON.parse(read("ext/pushpulldock/ext.json")), src = read("ext/pushpulldock/ppdecimate.js");
check("loaded after ppsubdiv.js; on the right-click (the face menu's extra list) for a group / import of 20+ faces", EX.scripts.indexOf("ppdecimate.js") === EX.scripts.indexOf("ppsubdiv.js") + 1 && /FM\.extra = \(FM\.extra \|\| \[\]\)\.concat\(\[menuFor\]\)/.test(src) && /"▽ Decimate to 50 %"/.test(src) && /t\.fids\.length < 20\) return null/.test(src));
check("one undo step", /h\.commit\("decimate", before\)/.test(src));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
