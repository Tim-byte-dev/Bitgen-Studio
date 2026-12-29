#!/usr/bin/env node
/* 3.556.0 - Tim (26 Dec): "can you add an a310 as well but this time use only sketcher tools like a i would in a maximized docker and
 * create a timelapse video of making it. this will also prove that the sketcher tools are working". The faults that building it by hand
 * showed, in the pure parts: ppgeo (corners join in a big model, the face index, a copied solid is a solid), ppcurves (a moved / scaled /
 * turned ⌒ curve keeps its shape), ppfeat (mirror planes and centres in the model's own numbers). The hands-on half: test-sketch556-ui.js;
 * the checked Cut / Intersect: test-bool556.js. */
"use strict";
const path = require("path"), D = path.join(__dirname, "..", "ext", "pushpulldock"), G = require(path.join(D, "ppgeo.js")), C = require(path.join(D, "ppcurves.js")), F = require(path.join(D, "ppfeat.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const near = (a, b, e) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < (e || 1e-6));
const tiles = (n) => { const M = G.newModel(); for (let i = 0; i < n; i++) G.addFace(M, [[i, 100, 0], [i + 0.9, 100, 0], [i + 0.9, 101, 0], [i, 101, 0]]); return M; };
const tri = (M, x, grp, t) => { const f = { id: M.n++, loops: [[G.vNew ? 0 : 0]], mat: null, grp }; const b = M.v.length; M.v.push([x, 0, 0], [x + 1, 0, 0], [x, 1, 0]); f.loops = [[b, b + 1, b + 2]]; f.t = t; M.f.push(f); return f; };

/* ---- corners join in a model of any size */
{
  for (const n of [10, 1500]) {
    const M = tiles(n); G.gc(M); const P = [[0, 0, 0], [3, 0, 0], [3, 2, 0], [0, 2, 0]];
    for (let i = 0; i < 3; i++) { G.addEdge(M, P[i], P[i + 1]); G.gc(M); }
    const E = M.e; check(`${M.v.length} corners: three lines drawn end to end share their corners`, E.length === 3 && E[0].b === E[1].a && E[1].b === E[2].a, E);
    G.addFace(M, P); G.gc(M);   // what the ╱ Line tool does on the last click
    check(`... and the fourth closes the loop: a face, no loose lines left`, M.f.length === n + 1 && M.e.length === 0, { f: M.f.length, e: M.e.length });
  }
  const M = tiles(1500); G.gc(M); const a = G.vAt(M, [5.00004, 100, 0]), b = G.vAt(M, [5.000049999, 100, 0]), c = G.vAt(M, [5.00005, 100, 0]);
  check("two points 0.01 mm apart on the two sides of a table cell are one corner (as in a small model)", b === c || a === b, [a, b, c]);
}
/* ---- a face by its number */
{
  const M = tiles(300), ids = M.f.map((x) => x.id); let ok = ids.every((id) => G.face(M, id) && G.face(M, id).id === id); check("300 faces: each found by its number", ok);
  M.f.splice(100, 1); check("one taken out: gone, its neighbours still found", G.face(M, ids[100]) === null && G.face(M, ids[101]).id === ids[101] && G.face(M, ids[299]).id === ids[299]);
  const nf = { id: M.n++, loops: [[0, 1, 2]], grp: null }; M.f.splice(50, 1, nf); check("one replaced in the middle by a new one: the new one is found, the old one not", G.face(M, nf.id) === nf && G.face(M, ids[50]) === null);
  M.f = M.f.filter((x) => x.id % 2); check("the list made again: found in the new list only", M.f.every((x) => G.face(M, x.id) === x) && ids.filter((i) => i % 2 === 0).every((i) => G.face(M, i) === null));
  const big = G.newModel(); for (let i = 0; i < 20000; i++) big.f.push({ id: big.n++, loops: [[0, 1, 2]], grp: 1 }); const all = big.f.map((x) => x.id), t = Date.now(); let k = 0; all.forEach((id) => { if (G.face(big, id)) k++; }); for (let i = 0; i < 20000; i++) if (!G.face(big, 1e7 + i)) k++;
  check("20 000 faces looked up, and 20 000 that are not there: under a second (they took minutes)", k === 40000 && Date.now() - t < 1000, [k, Date.now() - t]);
}
/* ---- copies */
{
  const M = G.newModel(); M.g = [{ id: 1, name: "Wing", soft: true, crease: 25, solid: 2 }]; M.solids = [{ id: 2, gid: 1, name: "Wing", body: { features: [{ id: "a", type: "loft" }] }, sk: {}, fr: { o: [0, 0, 0], R: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], s: 0.001 }, an: null, link: 9, linkSig: "x" }]; M.n = 10;
  const f0 = tri(M, 0, 1, 0), f1 = tri(M, 1, 1, 1); M.solids[0].an = { f: f0.id, p: [[0, 0, 0], [1000, 0, 0], [0, 1000, 0]] };
  const out = G.copyOf(M, { f: [f0.id, f1.id], e: [] }), so = M.solids[1], g = M.g[1];
  check("a whole 🧊 solid copied = a second solid with its own group, name and steps", M.solids.length === 2 && so && g && so.gid === g.id && g.solid === so.id && so.id !== 2 && so.name === "Wing 2" && so.body.features.length === 1, M.solids);
  check("... its triangles are in its own group, the first one's are its own", out.f.length === 2 && out.f.every((id) => G.face(M, id).grp === g.id) && [f0, f1].every((x) => x.grp === 1));
  check("... it holds on to its own triangle (it follows its own Move / Scale), and is no linked copy", so.an.f === out.f[0] && M.solids[0].an.f === f0.id && !("link" in so) && G.face(M, out.f[1]).t === 1);
  const o3 = G.copyOf(M, { f: [f0.id, f1.id], e: [] }); check("copied again: Wing 3", M.solids.length === 3 && M.solids[2].name === "Wing 3", M.solids.map((s) => s.name));
  const n0 = M.solids.length, part = G.copyOf(M, { f: [f0.id], e: [] }); check("one face of it copied stays in it", M.solids.length === n0 && G.face(M, part.f[0]).grp === 1);
  const o4 = G.copyOf(M, { f: M.f.filter((x) => x.grp === g.id).map((x) => x.id), e: [] }, g.id); check("inside the group being edited: the copy stays inside", M.solids.length === n0 && o4.f.every((id) => G.face(M, id).grp === g.id)); void o3;
  const M2 = G.newModel(), P = G.circlePts([0, 0, 0], 1, [0, 0, 1], 24, 0), c = G.addFace(M2, P); c.circ = "circle"; const cc = G.copyOf(M2, { f: [c.id], e: [] }); check("a copied circle is a circle (its Segments in ⚙ Properties)", G.face(M2, cc.f[0]).circ === "circle" && !!G.circleOf(M2, G.face(M2, cc.f[0])));
}
/* ---- ⌒ curves */
{
  const mk = () => { const M = G.newModel(), f = G.addFace(M, [[0, 0, 0], [3, 0, 1], [9, 0, 0], [3, 0, -1]]), v = (p) => M.v.findIndex((q) => near(q, p)); [[3, 0, 1], [3, 0, -1], [0, 0, 0]].forEach((p) => C.smooth(M, v(p))); return { M, id: f.id }; };
  const S = mk(); check("an aerofoil of four points, three made smooth: four curves", S.M.cv.length === 4, S.M.cv.length);
  const c2 = G.copyOf(S.M, { f: [S.id], e: [] }); check("its copy has its own four curves (it was 64 straight pieces)", S.M.cv.length === 8 && new Set(S.M.cv.map((c) => c.id)).size === 8);
  const vs = G.selVerts(S.M, c2), H = (M, i) => M.cv[i].h.map((h) => h.slice()), A = H(S.M, 4);
  G.move(S.M, vs, [20, -5, 2]); C.sync(S.M); check("moved: the handles go along", H(S.M, 4).every((h, k) => near(h, [A[k][0] + 20, A[k][1] - 5, A[k][2] + 2])) && near(H(S.M, 0)[0], A[0]), H(S.M, 4));
  const B = S.M.cv.slice(4).map((c) => c.h.map((h) => h.slice())), mid = G.bbox(S.M, vs).center, pts = vs.map((i) => S.M.v[i].slice()); G.scale(S.M, vs, mid, 0.25); C.sync(S.M);
  check("scaled to a quarter: the handles too (they kept their length - the nose bulged)", S.M.cv.slice(4).every((c, i) => c.h.every((h, k) => near(h, [0, 1, 2].map((d) => mid[d] + (B[i][k][d] - mid[d]) * 0.25), 1e-5))), S.M.cv[4].h);
  check("... and every point of the outline is where Scale put it", vs.every((i, j) => near(S.M.v[i], [0, 1, 2].map((d) => mid[d] + (pts[j][d] - mid[d]) * 0.25), 2e-5)));
  const T = mk(), w = G.selVerts(T.M, { f: [T.id] }), T0 = T.M.cv.map((c) => c.h.map((h) => h.slice())); G.rotateZ(T.M, w, [0, 0, 0], 90); C.sync(T.M);
  check("turned 90° round blue: the handles turn with it, its plane too", T.M.cv.every((c, i) => c.h.every((h, k) => near(h, [-T0[i][k][1], T0[i][k][0], T0[i][k][2]], 1e-5))) && T.M.cv.every((c) => Math.abs(Math.abs(c.n[0]) - 1) < 1e-6), T.M.cv[0]);
  const U = mk(), i0 = U.M.v.findIndex((q) => near(q, [9, 0, 0])), U0 = U.M.cv.map((c) => ({ a: c.a, h: c.h.map((h) => h.slice()) })); U.M.v[i0] = [10, 0, 0]; C.sync(U.M);
  check("only the tail corner moved: its handle goes along, the other end's stays (as before)", U.M.cv.every((c, i) => c.h.every((h, k) => { const end = (k ? c.b : c.a) === i0; return near(h, end ? [U0[i].h[k][0] + 1, U0[i].h[k][1], U0[i].h[k][2]] : U0[i].h[k]); })), U.M.cv.map((c) => c.h));
}
/* ---- ⇋ Mirror / ⊞ Pattern in the model's own numbers */
{
  const fr = { o: [15.6, -21.95, 2.78], R: [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], s: 0.001 };            // drawn on a wall: its Z is the model's Y, its Y the model's Z
  check("the mirror's planes carry the model's names: X, Y, Z in that order, on the solid's own axes", JSON.stringify(F.mirrorAxes(fr)) === JSON.stringify([["x", "A plane facing X"], ["z", "A plane facing Y"], ["y", "A plane facing Z"]]), F.mirrorAxes(fr));
  check("At 0 across Y = the model's middle (21 950 mm along the solid's own Z)", Math.abs(F.fromModel(fr, 2, 0) - 21950) < 1e-6 && Math.abs(F.toModel(fr, 2, 21950)) < 1e-6, F.fromModel(fr, 2, 0));
  check("... and a turned-round axis counts backwards", Math.abs(F.fromModel(fr, 0, 0) - 15600) < 1e-6 && Math.abs(F.toModel(fr, 0, 600) - 15000) < 1e-6);
  const t = Math.SQRT1_2; check("a tilted solid says that the axes are its own", F.mirrorAxes({ o: [0, 0, 0], R: [[t, t, 0], [-t, t, 0], [0, 0, 1]], s: 0.001 }).every((x) => /^Its own/.test(x[1])));
}
{ // the mirror's plane never starts in the solid's own middle
  const fr = { o: [12.6, -0.27, 0.5], R: [[1, 0, 0], [0, 0, 1], [0, -1, 0]], s: 0.001 }, bx = { min: [-500, -500, -150], max: [500, 500, 150] };   // a nose wheel, 27 cm left of the middle
  check("a wheel beside the middle: across Y it starts at the model's middle, across X and Z at its own far side", Math.abs(F.toModel(fr, 2, F.mirrorAt(fr, bx, 2))) < 1e-6 && F.mirrorAt({ ...fr, o: [0, 0, 0] }, bx, 0) === 500 && F.mirrorAt({ ...fr, o: [0, 0, 0] }, bx, 2) === 150, [F.mirrorAt(fr, bx, 2)]);
}
{ // black ticks on a round body: a needle of a triangle turns any way, what it faces is what lies beyond its long side
  const M = G.newModel(), c25 = Math.cos(25 * Math.PI / 180), T = (l) => { const f = { id: M.n++, loops: [l], mat: null, grp: 7 }; M.f.push(f); return f; };
  M.v.push([0, 0, 0], [1, 0, 0], [0.5, 0.001, 0.001], [0.5, 0.6, 0], [0.5, -0.6, 0]); const N = T([0, 1, 2]), A = T([0, 2, 3]), B = T([2, 1, 3]), D = T([1, 0, 4]), by = new Map();
  M.f.forEach((F) => G.loopEdges(F.loops[0]).forEach(([a, b]) => { const k = G.edgeKey(a, b); (by.get(k) || by.set(k, []).get(k)).push(F); }));
  const raw = G.faceNormal(M, N), t = G.trueNormal(M, by, N, G.edgeKey(1, 2), c25); check("a needle's own normal is far off its neighbours', the one it is given is the neighbour's", Math.abs(raw[2]) < 0.8 && t && Math.abs(t[2]) > 0.999, { raw, t });
  check("a triangle that is no needle keeps its own", G.trueNormal(M, by, D, null, c25) === null && G.trueNormal(M, by, A, null, c25) === null && !!B);
  M.f.forEach((F, i) => { F.s = i; }); check("which face of the solid a triangle is of: kept in the file", G.fromJson(JSON.parse(JSON.stringify(M))).f.map((F) => F.s).join() === "0,1,2,3");
}
{ // the ready-made model
  const fs = require("fs"), os = require("os"), X = require("../lib/ppExamples.js"), P = require("../lib/pushPull.js"), d = fs.mkdtempSync(path.join(os.tmpdir(), "ppex-")); P.setDir(d);
  const a = X.put("a310"), b = X.put("a310"), M = G.fromJson(P.read(a.name).model); check("the example goes into the project under a free name", a.name === "A310" && b.name === "A310 2", [a.name, b.name]);
  const box = G.bbox(M, M.v.map((_, i) => i)); check("... 46.66 m long and 43.9 m wide, solids with their steps, no pictures of others in it", Math.abs(box.size[0] - 46.66) < 0.5 && Math.abs(box.size[1] - 43.9) < 0.3 && M.solids.length >= 25 && M.solids.every((s) => s.body.features.length || s.sheet || /^(Yoke|Control columns|Column )/.test(s.name)) && !M.canvases, { size: box.size, n: M.solids.length });
  let e = null; try { X.put("nothing"); } catch (x) { e = x; } check("an unknown one is refused", !!e && e.status === 404); fs.readdirSync(d).forEach((f) => fs.unlinkSync(path.join(d, f))); fs.rmdirSync(d);
}
console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
