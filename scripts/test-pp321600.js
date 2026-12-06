#!/usr/bin/env node
/* bitGen Studio — 3.216.0: ⌒ CURVED EDGES C3 (claude/PROPOSAL-CURVE-EDGES.md) - a ⌒ curve in a ➰ Sweep / ⊚ Pipe path is ONE true Bézier
 * span (ppcurves chainNodes -> ppsolid nodesOf; an OpenCascade pipe along it = π r² × the curve's exact length), Shift = the other
 * handle mirrored (mirrorHandle), several edges of a solid curved in ONE step (commonFlat, PPSolid.curveEdges; the four top edges
 * of a box = exact volume). The browser run: scripts/test-pp321600-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const G = require(path.join(ROOT, "ext/pushpulldock/ppgeo.js")), C = require(path.join(ROOT, "ext/pushpulldock/ppcurves.js"));
const PS = require(path.join(ROOT, "ext/pushpulldock/ppsolid.js")), B3 = require(path.join(ROOT, "static", "body3d.js"));
let pass = 0, fail = 0;
const show = (g) => JSON.stringify(g, (k, v) => (k === "body" ? undefined : v));
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + show(got).slice(0, 700))); } };
const done = () => { console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0); };
const src = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const near = (a, b, t) => Math.abs(a - b) <= (t == null ? 1e-6 : t);
const vi = (M, p) => M.v.findIndex((q) => near(q[0], p[0]) && near(q[1], p[1]) && near(q[2], p[2]));
/** a cubic's length (Gauss-Legendre over 64 pieces) */
function bezLen(p0, p1, p2, p3) {
  const d = (t) => { const u = 1 - t; return [0, 1, 2].map((k) => 3 * (u * u * (p1[k] - p0[k]) + 2 * u * t * (p2[k] - p1[k]) + t * t * (p3[k] - p2[k]))); };
  const GL = [[-0.8611363115940526, 0.3478548451374538], [-0.3399810435848563, 0.6521451548625461], [0.3399810435848563, 0.6521451548625461], [0.8611363115940526, 0.3478548451374538]];
  let L = 0; for (let s = 0; s < 64; s++) for (const [x, w] of GL) { const t = (s + (x + 1) / 2) / 64, v = d(t); L += w / 2 / 64 * Math.hypot(v[0], v[1], v[2]); }
  return L;
}

(async () => {
  /* a path: a level line 0.5 m along X curved (C1), then a line 0.5 m along Y */
  const M = G.newModel();
  G.addLine ? G.addLine(M, [0, 0, 0], [0.5, 0, 0]) : null;
  if (!M.e.length) { M.v.push([0, 0, 0], [0.5, 0, 0]); M.e.push({ id: M.n++, a: 0, b: 1 }); }
  const a = vi(M, [0, 0, 0]), b = vi(M, [0.5, 0, 0]);
  M.v.push([0.5, 0.5, 0]); M.e.push({ id: M.n++, a: b, b: M.v.length - 1 });
  const c = C.makeCurve(M, a, b, {});
  check("C1: the first line is a curve (a chain of 16 lines)", !!c && M.e.filter((E) => E.cv === c.id).length === 16, c);
  const ids = M.e.map((E) => E.id), ch0 = PS.chainOf(M, ids), ch = ch0 && ch0[0] === a ? ch0 : ch0.slice().reverse();   // from the curve's start
  const nodes = C.chainNodes(M, ch);
  check("chainNodes: the chain of 18 points = 3 path nodes - the curve's samples dropped, its ends carry its handles (out at the start, in at its end)",
    ch.length === 18 && nodes.length === 3 && nodes[0].o && nodes[1].i && !nodes[1].o && !nodes[2].i && near(nodes[0].o[1], c.h[0][1]) && near(nodes[1].i[0], c.h[1][0]), { n: ch.length, nodes });
  const rn = C.chainNodes(M, ch.slice().reverse());
  check("… run the other way round: the handles swap ends", rn.length === 3 && !rn[0].o && rn[1].o && rn[2].i && near(rn[2].i[0], c.h[0][0]) && near(rn[1].o[0], c.h[1][0]), rn);
  const pf = PS.pipeFrom(M, ids);
  check("pipeFrom: path3 = 3 nodes (mm) with the curve's handles - the TRUE curve, not 17 straight bits", pf.path3 && pf.path3.nodes.length === 3 && !!(pf.path3.nodes[0].o || pf.path3.nodes[2].i), pf.path3);
  // a pipe along the curve alone: π r² × its exact length (the bend is much wider than the pipe)
  const M2 = G.newModel(); M2.v.push([0, 0, 0], [0.5, 0, 0]); M2.e.push({ id: M2.n++, a: 0, b: 1 }); const c2 = C.makeCurve(M2, 0, 1, {});
  const p2 = PS.pipeFrom(M2, M2.e.map((E) => E.id)), N2 = p2.path3.nodes;
  check("pipeFrom of the curve alone: 2 nodes, both handles", N2.length === 2 && N2[0].o && N2[1].i, N2);
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (fs.existsSync(path.join(VEND, "replicad_single.wasm"))) {
    const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
    R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R;
    const O = require(path.join(ROOT, "static", "body3docc.js"));
    const sk = { q: { shapePath3: p2.path3, px: [1, 0, 0] } }, pl = B3.plan({ features: [{ id: "s", type: "sweep", path: "q", mode: "new", pshape: "round", dia: "20" }].map((f) => B3.normFeature(f)) }, (id) => sk[id]);
    const r = O.buildWith(R, pl.job), v = r.body ? R.measureVolume(r.body) : null, L = bezLen(N2[0].p, N2[0].o, N2[1].i, N2[1].p), want = Math.PI * 100 * L;
    check("OpenCascade: a ⌀ 20 pipe along the curve = π·10² × the Bézier's exact length (" + L.toFixed(2) + " mm) within 0.05 %", v != null && near(v, want, want * 5e-4), { v, want, warn: r.warnings });
    void c2;
    // four top edges of a 100 × 60 × 40 box, each bent out 10 in the top's plane, in one step
    const L4 = (pts) => pts.map((p, i) => ({ k: "L", a: p, b: pts[(i + 1) % pts.length] }));
    const skB = { from: "shape", shapeProfiles: [{ outer: L4([[0, 0], [100, 0], [100, 60], [0, 60]]), holes: [], area: 6000 }], shapeAxes: {}, box: { x: 0, y: 0, w: 100, h: 60 } };
    const ec = (A, Bp, out) => { const e = [Bp[0] - A[0], Bp[1] - A[1], 0], T = (q) => q.map((x) => x / 3); return { type: "edgecurve", ref: { p: [(A[0] + Bp[0]) / 2, (A[1] + Bp[1]) / 2, 40], a: [A[0], A[1], 40], b: [Bp[0], Bp[1], 40] }, h: [T(e).map((x, k) => x + out[k] * 10), T(e).map((x, k) => -x + out[k] * 10)], how: "plane", fn: [0, 0, 1] }; };
    const feats = [{ type: "extrude", sketch: "s", dist: "40", mode: "new" }, ec([0, 0], [100, 0], [0, -1, 0]), ec([100, 0], [100, 60], [1, 0, 0]), ec([100, 60], [0, 60], [0, 1, 0]), ec([0, 60], [0, 0], [-1, 0, 0])];
    const body = B3.newBody({ features: feats.map((x, i) => B3.normFeature(Object.assign({ id: "f" + i }, x))) }), rr = O.buildWith(R, B3.plan(body, () => skB).job);
    const vv = rr.body ? R.measureVolume(rr.body) : null;
    check("the four top edges of a box curved out 10 in the top's plane: 240000 + 2·(10·100/2·20) + 2·(10·60/2·20) = 272000 exactly, a valid solid", vv != null && near(vv, 272000, 1e-3) && !rr.warnings.length, { vv, w: rr.warnings });
  }
  /* Shift + several edges */
  const m = C.mirrorHandle([0, 0, 0], [10, 0, 0], [2, 3, 1]);
  check("mirrorHandle: the handle mirrored across the plane halfway between the ends ([2, 3, 1] -> [8, 3, 1])", near(m[0], 8) && near(m[1], 3) && near(m[2], 1), m);
  check("commonFlat: the face names flat on every edge", C.commonFlat([["the top face", "the front face"], ["the right face", "the top face"]]).join() === "the top face" && C.commonFlat([]).length === 0);
  const PC = src("ext/pushpulldock/ppcurves.js"), SOL = src("ext/pushpulldock/ppsolid.js");
  check("ppcurves: Shift while dragging = the other handle mirrored (a sketch curve and a solid's), several picked edges = '⌒ Curve N edges - flat in …' / free 3D in ONE step",
    /if \(e\.shiftKey\) \{ const k = U\.drag\.k; c\.h\[1 - k\] = clean\(mirrorHandle\(/.test(PC) && /if \(e\.shiftKey\) \{ const H = handlesOf\(sc\.f, U\.drag\.h\), o = mirrorHandle\(A, B, H\[k\]\)/.test(PC) && /"⌒ Curve " \+ n \+ " edges - flat in " \+ nm/.test(PC) && /S\.curveEdges\(so\.id, feats\)/.test(PC));
  check("ppsolid: curveEdges (one step, every one's failure refuses it), sweepFrom / pipeFrom read the path through nodesOf",
    /function curveEdges\(sid, feats\)[\s\S]{0,500}"solid curve edges", true, \{ own: ids \}/.test(SOL) && /moveCorners, curveEdge, curveEdges, addFeat/.test(SOL) && (SOL.match(/nodesOf\(M, ch[v]?, fr\)/g) || []).length >= 3);
  done();
})().catch((e) => { console.log("FAIL: crashed " + (e && e.stack || e)); fail++; done(); });
