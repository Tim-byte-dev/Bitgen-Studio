#!/usr/bin/env node
/* bitGen Studio — 3.211.0: ⌒ CURVED EDGES in the 📏 Sketcher, C1 (ext/pushpulldock/ppcurves.js) - the model maths in Node, the
 * profile as ONE true Bézier (an OpenCascade extrude checked against the exact area), and the hooks.
 * Tim (6 Dec): "right click should work on edges too, edges cane be converted to bezier curve and edited in 3d or snap to plane
 * (options) the face" + "go with 1 and 2 and name the face" (claude/PROPOSAL-CURVE-EDGES.md). */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const G = require(path.join(ROOT, "ext/pushpulldock/ppgeo.js")), C = require(path.join(ROOT, "ext/pushpulldock/ppcurves.js"));
const PS = require(path.join(ROOT, "ext/pushpulldock/ppsolid.js")), B3 = require(path.join(ROOT, "static", "body3d.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const near = (a, b, t) => Math.abs(a - b) <= (t == null ? 1e-6 : t);
const src = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const sq = () => { const M = G.newModel(); const F = G.addFace(M, [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]]); return { M, F }; };
const vi = (M, p) => M.v.findIndex((q) => near(q[0], p[0]) && near(q[1], p[1]) && near(q[2], p[2]));
/** the exact area a closed loop of 2D segments (L / B) encloses (Green's theorem, Gauss-Legendre - exact for cubics) */
function segArea(S) {
  const GL = [[-0.8611363115940526, 0.3478548451374538], [-0.3399810435848563, 0.6521451548625461], [0.3399810435848563, 0.6521451548625461], [0.8611363115940526, 0.3478548451374538]];
  let a = 0;
  for (const s of S) {
    if (s.k === "L") { a += s.a[0] * s.b[1] - s.b[0] * s.a[1]; continue; }
    for (const [x, w] of GL) {
      const t = (x + 1) / 2, u = 1 - t, P = [0, 1].map((k) => u * u * u * s.a[k] + 3 * u * u * t * s.c1[k] + 3 * u * t * t * s.c2[k] + t * t * t * s.b[k]);
      const D = [0, 1].map((k) => 3 * (u * u * (s.c1[k] - s.a[k]) + 2 * u * t * (s.c2[k] - s.c1[k]) + t * t * (s.b[k] - s.c2[k])));
      a += w / 2 * (P[0] * D[1] - P[1] * D[0]);
    }
  }
  return Math.abs(a / 2);
}
const polyArea = (P) => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a / 2); };

(async () => {
  /* a face's edge */
  let { M, F } = sq();
  const a = vi(M, [1, 1, 0]), b = vi(M, [0, 1, 0]);
  const info = C.canCurve(M, a, b, null);
  check("canCurve: the back edge of a square on the ground - one face, its plane = up (the top face)", !info.why && info.faces.length === 1 && info.name === "the top face" && near(info.n[2], 1), info);
  const c = C.makeCurve(M, a, b, {});
  const L = G.face(M, F.id).loops[0];
  check("makeCurve: 15 samples into the face's loop between its ends (19 corners), a curve record (📐 plane, the handles in the plane)", c && L.length === 19 && M.cv.length === 1 && c.mid.length === 15 && c.how === "plane" && c.h.every((h) => near(h[2], 0)), { L, c });
  const mp = M.v[c.mid[7]];
  check("…it bulges OUT of the face by 1/5 of the edge (the middle sample at y 1.2), the face still flat", near(mp[1], 1.2, 1e-3) && near(mp[0], 0.5, 1e-6) && M.v.every((p) => near(p[2], 0)), mp);
  check("…a sample is not a node; a piece of it finds the curve (curveAt), the edge can't be curved twice", C.isMid(M, c.mid[3]) && C.curveAt(M, c.mid[3], c.mid[4]) === c && C.curveAt(M, a, c.mid[0]) === c && /already/.test(C.canCurve(M, a, c.mid[0], null).why));
  // the profile: ONE Bézier
  const pr = PS.profilesFrom(M, [F.id], null), O = pr.profiles && pr.profiles[0].outer;
  const B = O && O.find((s) => s.k === "B");
  check("profilesFrom: the outline = 3 lines + ONE Bézier (k B) from 1000,1000 to 0,1000 mm with the handles' own points", O && O.length === 4 && O.filter((s) => s.k === "L").length === 3 && B && near(Math.abs(B.a[0] - B.b[0]), 1000, 1e-3) && near(B.c1[1], B.a[1] + 267, 1e-3), O);
  const exact = segArea(O);
  check("…its exact area = 1 m² + the bulge (half the lift × the edge: 1.1335 m² - " + (exact / 1e6).toFixed(4) + " m²); the sampled face is within 0.1 %", near(exact, 1e6 * (1 + 0.267 / 2), 1) && near(polyArea(L.map((i) => M.v[i])) * 1e6, exact, exact * 1e-3), { exact, poly: polyArea(L.map((i) => M.v[i])) * 1e6 });
  // handles
  C.setHandle(M, c, 0, [0.8, 1.6, 0.5]);
  check("setHandle (📐): a point off the plane is put back in it (z 0); the samples follow", near(c.h[0][2], 0) && near(c.h[0][1], 1.6) && M.v[c.mid[3]][1] > 1.2 && M.v.every((p) => near(p[2], 0)), c.h);
  // sync: an end node moved takes its handle along
  const h1 = c.h[0].slice(); M.v[a] = [1.1, 1, 0];
  C.sync(M);
  check("sync: the end node moved 0.1 in x - its handle moved the same, the samples re-made between the new ends", near(c.h[0][0], h1[0] + 0.1, 1e-9) && near(c.pa[0], 1.1) && near(M.v[c.mid[0]][0], C.bez(M.v[a], c.h[0], c.h[1], M.v[b], 1 / 16)[0], 1e-9));
  // save / load + gc
  const J = JSON.parse(JSON.stringify(G.toJson(M))), M2 = G.fromJson(J);
  check("toJson / fromJson: the curve kept (its ends, 15 samples, handles, plane)", M2.cv && M2.cv.length === 1 && M2.cv[0].mid.length === 15 && M2.cv[0].how === "plane" && near(M2.cv[0].h[0][1], 1.6));
  M2.v.unshift([9, 9, 9]); M2.f.forEach((X) => { X.loops = X.loops.map((l) => l.map((i) => i + 1)); }); M2.cv.forEach((x) => { x.a++; x.b++; x.mid = x.mid.map((i) => i + 1); });
  G.gc(M2);
  check("gc: an unused vertex dropped - the curve's indices follow (still a run in the loop, sync keeps it)", M2.cv.length === 1 && C.curveAt(M2, M2.cv[0].a, M2.cv[0].mid[0]) && (C.sync(M2), M2.cv.length === 1));
  // straight again
  C.straighten(M, c);
  check("straighten: the samples out of the loop (4 corners), no curve left, the unused points gone", G.face(M, F.id).loops[0].length === 4 && !M.cv.length && M.v.length === 4);

  /* a line */
  { const W = G.newModel(); G.addEdge(W, [0, 0, 0], [2, 0, 0]); const id = W.e[0].id;
    const k = C.makeCurve(W, 0, 1, {});
    check("a level line: its plane = the level one; a chain of 16 lines through the samples (cv), the first keeps the line's id", k && C.canCurve(W, 0, 1, null).why && W.e.length === 16 && W.e.every((E) => E.cv === k.id) && W.e.some((E) => E.id === id) && near(k.n[2], 1));
    C.straighten(W, k);
    check("…made straight: ONE line again (its id), the samples gone", W.e.length === 1 && W.e[0].id === id && W.v.length === 2 && !W.e[0].cv);
    G.addEdge(W, [0, 0, 0], [0, 0, 1]);
    const up = C.canCurve(W, 0, W.v.findIndex((p) => near(p[2], 1)), null);
    check("an upright line: the upright plane through it (its handles stay upright)", !up.why && near(up.n[2], 0) && up.name === "the upright plane", up);
  }
  /* 🌐 free 3D on a face's edge = the face becomes lines */
  { ({ M, F } = sq()); const k = C.makeCurve(M, vi(M, [1, 1, 0]), vi(M, [0, 1, 0]), { free: true });
    check("🌐 free 3D on a face's edge: the face can't stay flat - it becomes lines (3 edges + the curve's 16 pieces), the handles anywhere", k && k.how === "free" && !M.f.length && M.e.length === 19 && M.e.filter((E) => E.cv === k.id).length === 16, { f: M.f.length, e: M.e.length });
    C.setHandle(M, k, 1, [0.2, 1.3, 0.7]);
    check("…a handle lifted 0.7 m stays there (free) - the samples leave the plane", near(k.h[1][2], 0.7) && M.v[k.mid[10]][2] > 0.1);
  }
  /* ◠ smooth / ◣ corner */
  { ({ M, F } = sq()); const A = vi(M, [1, 1, 0]), Bv = vi(M, [0, 1, 0]), D = vi(M, [1, 0, 0]);
    C.makeCurve(M, A, Bv, {});
    const r = C.smooth(M, A, null);
    const cs = r.curves || [], hA = cs.map((x) => x.h[x.a === A ? 0 : 1]), P = M.v[A];
    const d1 = [hA[0][0] - P[0], hA[0][1] - P[1]], d2 = [hA[1][0] - P[0], hA[1][1] - P[1]];
    check("◠ Smooth at a corner: the straight edge through it becomes a curve too; both handles in ONE line through the node (opposite sides)", cs.length === 2 && M.cv.length === 2 && Math.abs(d1[0] * d2[1] - d1[1] * d2[0]) < 1e-9 && d1[0] * d2[0] + d1[1] * d2[1] < 0 && cs.every((x) => x.sm[x.a === A ? 0 : 1]), { d1, d2 });
    const o = cs[0], ko = o.a === A ? 0 : 1, other = cs[1], kt = other.a === A ? 0 : 1, l0 = Math.hypot(other.h[kt][0] - P[0], other.h[kt][1] - P[1]);
    C.setHandle(M, o, ko, [P[0] + 0.3, P[1] + 0.3, 0]);
    const t = other.h[kt], dd = [t[0] - P[0], t[1] - P[1]];
    check("…one handle dragged = the other turns with it (opposite, its own length kept)", near(Math.hypot(dd[0], dd[1]), l0, 1e-9) && near(dd[0] / Math.hypot(...dd), -Math.SQRT1_2, 1e-9) && near(dd[1] / Math.hypot(...dd), -Math.SQRT1_2, 1e-9), dd);
    check("◣ Corner: the two flags off - the handles free again", C.corner(M, A) === 2 && cs.every((x) => !x.sm[x.a === A ? 0 : 1]));
    check("◠ on a node of three edges / a sample: refused in words", /two edges/.test((C.smooth(G.fromJson({ v: [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]], f: [], e: [{ id: 1, a: 0, b: 1 }, { id: 2, a: 0, b: 2 }, { id: 3, a: 0, b: 3 }] }), 0, null).why) || "") && /a point of a curve/.test(C.smooth(M, M.cv[0].mid[2], null).why || ""));
    check("a node: nodeEdges finds the two edges (through the curve's samples to its far end)", C.nodeEdges(M, A, null).length === 2 && C.nodeEdges(M, A, null).every((x) => x.c), C.nodeEdges(M, A, null).map((x) => x.o));
    void D;
  }
  /* an edge of a box (pushed): between faces at an angle = C2 */
  { ({ M, F } = sq()); G.pushPull(M, F.id, 0.5);
    const top = M.f.find((X) => near(G.faceNormal(M, X)[2], 1)), l = top.loops[0], w = C.canCurve(M, l[0], l[1], null);
    check("an edge of a pushed box (two faces at an angle): refused - 'a solid's edge (coming next: C2)'", /at an angle/.test(w.why || ""), w);
    check("faceName: top / bottom / front (−Y) / right / slanted", C.faceName([0, 0, 1]) === "the top face" && C.faceName([0, 0, -1]) === "the bottom face" && C.faceName([0, -1, 0]) === "the front face" && C.faceName([1, 0, 0]) === "the right face" && C.faceName([0.6, 0, 0.8]) === "the slanted face");
  }
  /* push / pull a curved face */
  { ({ M, F } = sq()); C.makeCurve(M, vi(M, [1, 1, 0]), vi(M, [0, 1, 0]), {}); let ok = true; try { G.pushPull(M, F.id, 0.3); C.sync(M); } catch (e) { ok = false; }
    check("⇧ Push/Pull of a face with a curved edge: a solid of its pieces (no error); the bottom's curve kept", ok && M.f.length >= 19 && M.cv.length === 1, { f: M.f.length, cv: (M.cv || []).length });
  }

  /* OpenCascade: the extrude is the TRUE curve */
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  let R = null;
  try { R = require(path.join(VEND, "replicad.umd.js")); const init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default; R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R; globalThis.Body3D = B3; }
  catch (e) { R = null; console.log("SKIP: OpenCascade did not load here (" + e.message + ")"); }
  if (R) {
    ({ M, F } = sq()); const k = C.makeCurve(M, vi(M, [1, 1, 0]), vi(M, [0, 1, 0]), {});
    const pf = PS.profilesFrom(M, [F.id], null), ex = segArea(pf.profiles[0].outer);
    const so = { body: { params: [], features: [{ id: "a", type: "extrude", sketch: "k", dist: "100", dir: "one" }] }, sk: { k: { shapeProfiles: pf.profiles, shapeAxes: pf.axes } } };
    const O = require(path.join(ROOT, "static", "body3docc.js")), pl = PS.planOf(so), r = O.buildWith(R, pl.job), v = r.body ? R.measureVolume(r.body) : null;
    check("OpenCascade: the face extruded 100 mm = its EXACT area × 100 (" + (ex * 100 / 1e9).toFixed(5) + " m³ · the sampled polygon would be " + ((polyArea(G.face(M, F.id).loops[0].map((i) => M.v[i])) * 1e6 * 100 - ex * 100) / 1e3).toFixed(1) + " cm³ off)", v && near(v, ex * 100, ex * 100 * 1e-5) && !(r.warnings || []).length, { v, want: ex * 100, w: r.warnings });
    void k;
  }

  /* the hooks */
  const EJ = JSON.parse(src("ext/pushpulldock/ext.json")).scripts, FM = src("ext/pushpulldock/ppfacemenu.js"), SO = src("ext/pushpulldock/ppsolid.js"), GE = src("ext/pushpulldock/ppgeo.js");
  check("ext.json: ppcurves.js right after ppnodes.js", EJ.indexOf("ppcurves.js") === EJ.indexOf("ppnodes.js") + 1);
  check("ppfacemenu: the extensions' menus first (U.extra - ppcurves' edges / nodes), a pick without a face picks nothing",
    /for \(const f of U\.extra \|\| \[\]\) \{ try \{ const r = f\(p(?:, at)?\); if \(r\) return r; \}/.test(FM) && /if \(p\.face(?: && !L\.keepSel)?\) pick\(p\.face\);/.test(FM) && /FM\.extra = \(FM\.extra \|\| \[\]\)\.concat\(\[menuFor\]\)/.test(src("ext/pushpulldock/ppcurves.js")));
  check("ppsolid: every profile loop through segsFor (the curves as one Bézier) - extrude / revolve, loft, sweep", (SO.match(/segsFor\(M, F\.loops\[/g) || []).length >= 4);
  check("saved: ppgeo toJson / fromJson / gc and lib/pushPull.js keep cv; ppnodes: a sample is not a node",
    /M\.cv && M\.cv\.length \? \{ cv: M\.cv \}/.test(GE) && /if \(Array\.isArray\(o\.cv\)\)/.test(GE) && /if \(Array\.isArray\(M\.cv\)\) M\.cv = M\.cv\.filter/.test(GE) && /Array\.isArray\(m\.cv\) && m\.cv\.length \? \{ cv: m\.cv \}/.test(src("lib/pushPull.js"))
    && /M\.cv\.some\(\(c\) => c\.mid\.includes\(i\)\)\) return -1;/.test(src("ext/pushpulldock/ppnodes.js")));
  check("server.js untouched", !/ppcurves/.test(src("misc/server.js")));
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
