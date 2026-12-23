"use strict";
/* bitGen Studio 3.516.0: the Sketcher's audit - faces on one plane never lie on each other (ext/pushpulldock/ppplanar.js, ppgeo.js), bent faces folded
 * (ppmesh.js), a model renamed (lib/pushPull.js). Tim (23 Dec): "can you do a full audit of sketcher please". */
const path = require("path"), fs = require("fs"), os = require("os"), R = path.join(__dirname, "..");
globalThis.polygonClipping = require(path.join(R, "static/vendor/polygon-clipping.umd.min.js"));
const g = globalThis.PPGeo = require(path.join(R, "ext/pushpulldock/ppgeo.js")), PL = globalThis.PPPlanar = require(path.join(R, "ext/pushpulldock/ppplanar.js")), X = require(path.join(R, "ext/pushpulldock/ppmesh.js"));
let pass = 0, fail = 0; const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + "\n   got " + JSON.stringify(got)); } };
const rect = (a, b, c, d, z) => [[a, b, z], [c, b, z], [c, d, z], [a, d, z]], pk = (M, i) => M.v[i].map((x) => x.toFixed(5)).join();
const box = (w, d, h) => { const M = g.newModel(), F = g.addFace(M, rect(0, 0, w, d, 0)); return [M, g.pushPull(M, F.id, h).face]; };
/** open edges, faces of no size, faces lying on each other, the volume */
function look(M) {
  const m = new Map(); M.f.forEach((F) => F.loops.forEach((l) => l.forEach((a, i) => { const k = pk(M, a) + ">" + pk(M, l[(i + 1) % l.length]); m.set(k, (m.get(k) || 0) + 1); })));
  let open = 0; m.forEach((n, k) => { const [a, b] = k.split(">"); if ((m.get(b + ">" + a) || 0) !== n) open++; });
  let over = 0; M.f.forEach((A, i) => { const n = g.faceNormal(M, A), d = g.v3.dot(n, M.v[A.loops[0][0]]), B = g.basis(n), P = (F) => [F.loops.map((l) => l.map((j) => g.to2(M.v[j], [0, 0, 0], B).map((x) => Math.round(x * 1e6) / 1e6)))];
    M.f.slice(i + 1).forEach((C) => { if (!C.loops[0].every((j) => Math.abs(g.v3.dot(n, M.v[j]) - d) < 1e-6)) return; const I = globalThis.polygonClipping.intersection(P(A), P(C)); if (I.length) over++; }); });
  return { open, over, none: M.f.filter((F) => g.v3.len(g.newell(F.loops[0].map((i) => M.v[i]))) < 1e-9).length, v: +PL.volume(M, M.f).toFixed(6) };
}
const good = (M, v) => { const r = look(M); return !r.open && !r.over && !r.none && Math.abs(r.v - v) < 1e-5; };
let M, t, F, r;
[M, t] = box(4, 4, 2); F = g.addFace(M, rect(0, 0, 2, 2, 2)); check("a rectangle on a box's top, at its corner: the top is split, nothing lies on it", good(M, 32) && M.f.length === 7, look(M));
g.pushPull(M, F.id, -1); check("  pushed in: the corner is cut out - no wall left standing (28 m³)", good(M, 28), look(M));
[M, t] = box(4, 4, 2); F = g.addFace(M, rect(1, 0, 3, 1, 2)); g.pushPull(M, F.id, -2); g.gc(M); check("a notch at an edge, all the way through (28 m³)", good(M, 28), look(M));
[M, t] = box(4, 4, 1); r = g.addEdge(M, [2, 0, 1], [2, 4, 1]); g.pushPull(M, r.split[0], -1); g.gc(M); check("half of the top pushed to the ground: the other half stays closed (8 m³)", good(M, 8), look(M));
[M, t] = box(4, 4, 1); g.offset(M, t, 0.5); g.pushPull(M, t, 1); check("⧈ Offset, then the ring pulled = walls round a floor that stays (23 m³)", good(M, 23), look(M));
[M, t] = box(2, 2, 1); g.pushPull(M, t, -1); check("a box pushed flat is gone (it left four faces with no size)", M.f.length === 0, M.f.length);
[M, t] = box(2, 2, 1); g.pushPull(M, t, -1.5); check("pushed past its bottom: a box below the ground, the right way out", good(M, 2), look(M));
[M, t] = box(2, 2, 1); F = g.addFace(M, rect(0.5, 0.5, 1.5, 1.5, 1)); r = g.pushPull(M, F.id, -5); check("a cut deeper than the solid ends at the far side = a hole through (3 m³)", good(M, 3) && r.mode === "through", [look(M), r]);
[M, t] = box(3, 2, 3); F = g.addFace(M, rect(1, 0.5, 2, 1.5, 3)); r = g.pushPull(M, F.id, -1); r = g.pushPull(M, r.face, -2); g.gc(M); check("a pocket pushed on to the far side: a hole of 4 sides, no line round its middle (10 faces, 15 m³)", good(M, 15) && M.f.length === 10 && r.mode === "through", [look(M), M.f.length]);
[M, t] = box(4, 4, 2); F = g.addFace(M, rect(1.5, 1.5, 2.5, 2.5, 2)); g.pushPull(M, F.id, -1); F = g.addFace(M, rect(1, 1, 3, 3, 2)); g.pushPull(M, F.id, 0.5); check("a rectangle round a pocket: a collar, no lid over the pocket (32.5 m³)", good(M, 32.5), look(M));
M = g.newModel(); g.addFace(M, rect(1, 1, 2, 2, 0)); g.addFace(M, rect(0.5, 0.5, 2.5, 2.5, 0)); g.addFace(M, rect(0, 0, 3, 3, 0)); check("frames drawn round each other: 9 m² in all", Math.abs(M.f.reduce((s, q) => s + g.faceArea(M, q), 0) - 9) < 1e-9);
M = g.newModel(); g.addFace(M, rect(0, 0, 2, 2, 0)); g.addFace(M, rect(1, 1, 3, 3, 0)); check("two rectangles over each other on the ground: three faces, all up", M.f.length === 3 && !look(M).over && M.f.every((q) => g.faceNormal(M, q)[2] > 0.99), M.f.length);
M = g.newModel(); const a = g.addFace(M, rect(0, 0, 2, 2, 0)), b = g.addFace(M, rect(2, 0, 4, 2, 0)); g.pushPull(M, a.id, 1); g.pushPull(M, b.id, 1); check("two floors side by side, both pulled: one closed solid (8 m³)", good(M, 8), look(M));
// random modelling: 300 boxes, 6 steps each
let seed = 99, bad = 0; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, ri = (x, y) => x + Math.floor(rnd() * (y - x + 1));
for (let k = 0; k < 300; k++) { [M] = box(6, 6, 4); for (let i = 0; i < 6 && M.f.length; i++) { const A = M.f[ri(0, M.f.length - 1)], P = A.loops[0].map((j) => M.v[j]), lo = [0, 1, 2].map((q) => Math.min(...P.map((p) => p[q]))), hi = [0, 1, 2].map((q) => Math.max(...P.map((p) => p[q]))), ax = [0, 1, 2].filter((q) => hi[q] - lo[q] > 1e-6);
  if (rnd() < 0.45 && ax.length === 2) { const c = ax.map((q) => ri(Math.round(lo[q] * 2), Math.round(hi[q] * 2) - 1) / 2), e = ax.map((q, j) => Math.min(hi[q], c[j] + ri(1, 5) / 2)), pt = (x, y) => { const p = lo.slice(); p[ax[0]] = x; p[ax[1]] = y; return p; }, Q = [pt(c[0], c[1]), pt(e[0], c[1]), pt(e[0], e[1]), pt(c[0], e[1])], M2 = g.fromJson(JSON.parse(JSON.stringify(g.toJson(M)))), ar = (m) => m.f.reduce((s, q) => s + g.faceArea(m, q), 0); if (!g.addFace(M2, Q) || Math.abs(ar(M2) - ar(M)) > 1e-6) continue; g.addFace(M, Q); }
  else { g.pushPull(M, A.id, ri(-6, 4) / 2 || 0.5); g.gc(M); }
  const q = look(M); if (q.open || q.over || q.none || q.v < -1e-6) { bad++; break; } } }
check("300 boxes cut and pulled at random (up to 1800 steps): 98 % and more stay closed, the right way out", bad <= 6, bad);
// a bent L-shaped face
M = g.newModel(); F = g.addFace(M, [[0, 0, 0], [3, 0, 0], [3, 1, 0], [1, 1, 0], [1, 3, 0], [0, 3, 0]]); const vi = M.v.findIndex((p) => p[0] === 3 && p[1] === 0); X.moveVerts(M, [vi], [0, 0, 0.5]);
const flat2 = M.f.reduce((s, q) => { const P = q.loops[0].map((i) => M.v[i]); return s + Math.abs((P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[1][1] - P[0][1]) * (P[2][0] - P[0][0])) / 2; }, 0);
check("a bent L-shaped face is folded inside its outline (4 triangles, 5 m² seen from above)", M.f.length === 4 && Math.abs(flat2 - 5) < 1e-6, [M.f.length, flat2]);
// the files
const S = require(path.join(R, "lib/pushPull.js")), T = fs.mkdtempSync(path.join(os.tmpdir(), "pp516-")); S.setDir(T);
const m1 = { model: { v: [], f: [], e: [], g: [], n: 1 } }; S.write("house", m1); S.write("shed", m1);
let e = null; try { S.rename("house", "shed"); } catch (x) { e = x; } check("a rename onto another model stops (409)", e && e.status === 409 && S.list().length === 2);
S.rename("house", "House"); check("only the capitals changed: the model is still there", S.list().map((x) => x.name).sort().join() === "House,shed", S.list());
e = null; S.setDir(null); try { S.write("x", Object.assign({ project: "no such project 516" }, m1)); } catch (x) { e = x; } check("a save for a project that is gone does not land in the open one", e && e.status === 404, e && e.message);
fs.rmSync(T, { recursive: true, force: true });
console.log(`RESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
