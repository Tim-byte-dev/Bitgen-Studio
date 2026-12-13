#!/usr/bin/env node
/* bitGen Studio 3.176.0 - ✏ DRAW ON A CURVED SURFACE (S1): the lay-out maths (static/body3d.js layMap - a decal on a sphere /
 * cylinder / cone keeps its sizes along the surface; rayIndex = rayHits; layBounds; the surfsketch step's plan), OpenCascade in
 * Node (static/body3docc.js surfSketch - Project / Wrap onto a sphere, a cylinder, a cone and a dimpled ball against the formulas;
 * the refusals in words; faceKind), the Sketcher's pure parts (ext/pushpulldock/ppsurf.js - font outlines nested into profiles, the
 * frames, the drawn faces, kindAt, the live preview; ppbrep hitAt) and the wiring. (The page: scripts/test-pp317600-ui.js.) */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), B3 = require(path.join(ROOT, "static", "body3d.js")), SF = require(path.join(ROOT, "ext/pushpulldock/ppsurf.js"));
const SO = require(path.join(ROOT, "ext/pushpulldock/ppsolid.js")), BR = require(path.join(ROOT, "ext/pushpulldock/ppbrep.js")), G = require(path.join(ROOT, "ext/pushpulldock/ppgeo.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const rect = (w, h, cx = 0, cy = 0) => [{ outer: [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map((p, i, A) => ({ k: "L", a: [p[0] + cx, p[1] + cy], b: [A[(i + 1) % 4][0] + cx, A[(i + 1) % 4][1] + cy] })), holes: [] }];

(async () => {
  /* ---- the maths (body3d) */
  const f0 = B3.normFeature({ type: "surfsketch", sketch: "k1", at: { o: [1, 2, 3], x: [1, 0, 0], n: [0, 0, 1] } });
  check("normFeature: surfsketch - Project, turn 0, size 100 %, moved 0 / 0, its tangent frame kept", f0.how === "project" && f0.turn === "0" && f0.size === "100" && f0.ox === "0" && f0.oy === "0" && f0.at.o.join() === "1,2,3" && B3.FEATURES.includes("surfsketch"), f0);
  const pl = B3.plan({ params: [], features: [{ type: "extrude", id: "e", sketch: "a", dist: "10" }, { type: "surfsketch", id: "s", sketch: "b", at: { o: [0, 0, 10], x: [1, 0, 0], n: [0, 0, 1] }, how: "wrap", turn: "90", size: "200", ox: "5", oy: "0" }] },
    (id) => (id === "a" ? { shapeProfiles: rect(20, 20) } : { shapeProfiles: rect(4, 2) }));
  const op = pl.job.ops[1], P0 = op && B3.segPoly(op.profiles[0].outer);
  check("plan: the step -> a surfsketch op (no material) with its drawing sized 200 %, turned 90°, moved 5 mm - a 4 × 2 becomes 4 wide in Y, 8 in X … turned: 4 across X, 8 along Y, at x 5",
    op && op.op === "surfsketch" && op.how === "wrap" && P0 && Math.abs(Math.max(...P0.map((q) => q[0])) - 7) < 1e-9 && Math.abs(Math.min(...P0.map((q) => q[0])) - 3) < 1e-9 && Math.abs(Math.max(...P0.map((q) => q[1])) - 4) < 1e-9 && !pl.errors.length, { op, errors: pl.errors });
  const plf = B3.plan({ params: [], features: [{ type: "surfsketch", id: "s", sketch: "b" }] }, () => ({ shapeProfiles: rect(4, 2) }));
  check("… a surface sketch before any body: refused in words", !plf.job.ops.length && /make a body first/.test((plf.errors[0] || {}).msg || ""), plf.errors);
  // the maps: a sphere's decal keeps distances from the touch point along great circles; a cylinder's / cone's unroll exactly
  const at = { o: [0, 0, 50], x: [1, 0, 0], n: [0, 0, 1] };
  const sph = B3.layMap("sphere", { c: [0, 0, 0], r: 50 }, at), q1 = sph(30, 40);
  check("layMap sphere: (30, 40) lies on the sphere, 50 mm along it from the touch point (a great circle: 50 / r = 1 rad), its normal outward", Math.abs(d3(q1.p, [0, 0, 0]) - 50) < 1e-9 && Math.abs(Math.acos(q1.p[2] / 50) - 1) < 1e-9 && Math.abs(q1.n[0] * q1.p[0] / 50 + q1.n[1] * q1.p[1] / 50 + q1.n[2] * q1.p[2] / 50 - 1) < 1e-9, q1);
  const cyl = B3.layMap("cylinder", { o: [0, 0, 0], a: [0, 0, 1], r: 30 }, { o: [30, 0, 10], x: [0, 1, 0], n: [1, 0, 0] }), c1 = cyl(30 * Math.PI / 2, 7);
  check("layMap cylinder: across = round it (a quarter turn for π r / 2), along = up it (+7 mm)", d3(c1.p, [0, 30, 17]) < 1e-9 && d3(c1.n, [0, 1, 0]) < 1e-9, c1);
  const inside = B3.layMap("cylinder", { o: [0, 0, 0], a: [0, 0, 1], r: 30 }, { o: [30, 0, 10], x: [0, 1, 0], n: [-1, 0, 0] })(0, 0);
  check("… the inside of a pipe (the normal facing the axis): the normal stays inward", d3(inside.n, [-1, 0, 0]) < 1e-9, inside);
  const al = Math.atan(0.5), cone = { v: [0, 0, 0], a: [0, 0, 1], al }, P = [Math.sin(al) * 40, 0, Math.cos(al) * 40], N = [Math.cos(al), 0, -Math.sin(al)];
  const cn = B3.layMap("cone", cone, { o: P, x: [0, 1, 0], n: N }), g1 = cn(0, 10), g2 = cn(12, 0), on = (q) => Math.abs(Math.atan2(Math.hypot(q.p[0], q.p[1]), q.p[2]) - al) < 1e-9;
  check("layMap cone: along its slant +10 = 10 further from the apex; across 12 = 12 round it on the flat sector (a chord of the unrolled circle) - on the cone", Math.abs(d3(g1.p, [0, 0, 0]) - 50) < 1e-9 && on(g1) && on(g2) && Math.abs(d3(g2.p, [0, 0, 0]) - Math.hypot(40, 12)) < 1e-9, { g1, g2 });
  // rays
  const box = { vertices: [0, 0, 0, 10, 0, 0, 10, 10, 0, 0, 10, 0, 0, 0, 5, 10, 0, 5, 10, 10, 5, 0, 10, 5], triangles: [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7] };
  const h1 = B3.rayHits(box, [3, 3, 20], [0, 0, -1]), X = B3.rayIndex(box), h2 = X.hits([3, 3, 20], [0, 0, -1]);
  check("rayHits: down through a 10 × 10 × 5 box - in at the top (15), out at the bottom (20); rayIndex the same", h1.length === 2 && h1[0].s < 0 && h1[1].s > 0 && Math.abs(h1[0].t - 15) < 1e-9 && Math.abs(h1[1].t - 20) < 1e-9 && JSON.stringify(h1) === JSON.stringify(h2), { h1, h2 });
  let same = true; for (let i = 0; i < 200 && same; i++) { const o = [Math.random() * 30 - 10, Math.random() * 30 - 10, Math.random() * 30 - 10], t = [Math.random() * 10, Math.random() * 10, Math.random() * 5], d = t.map((x, k) => x - o[k]), L = Math.hypot(...d); const a = B3.rayHits(box, o, d.map((x) => x / L)), b = X.hits(o, d.map((x) => x / L)); same = a.length === b.length && a.every((h, k) => Math.abs(h.t - b[k].t) < 1e-9); }
  check("rayIndex: 200 random rays - the same crossings as testing every triangle", same);
  const bd = B3.layBounds(box, [{ p: [3, 3, 5], n: [0, 0, 1] }, { p: [7, 7, 5], n: [0, 0, 1] }], 100, 1);
  check("layBounds: over the box's top - the band holds the top (0) and stops above the bottom (−5)", Math.abs(bd.hi - 1) < 1e-9 && Math.abs(bd.lo + 1) < 1e-9, bd);
  let why = ""; try { B3.layBounds(box, [{ p: [3, 3, 5], n: [0, 0, 1] }, { p: [30, 3, 5], n: [0, 0, 1] }], 100, 1); } catch (e) { why = e.message; }
  check("… a point past the solid's edge: refused in words", /hangs past the solid's edge \(1 of 2 points/.test(why), why);
  const sp = B3.segPts({ k: "L", a: [0, 0], b: [10, 0] }, 3);
  check("segPts: a line in steps of at most 3, both ends", sp.length === 5 && sp[0].join() === "0,0" && sp[4].join() === "10,0", sp);

  /* ---- OpenCascade in Node */
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (!fs.existsSync(path.join(VEND, "replicad_single.wasm"))) check("static/vendor/replicad/ is there", false);
  else {
    const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
    R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R;
    const O = require(path.join(ROOT, "static", "body3docc.js"));
    const lenOf = (sk) => sk.edges.edges.reduce((a, e) => a + e.length, 0);
    const ballJob = (r) => ({ op: "revolve", id: "r", profiles: [{ outer: [{ k: "A", a: [0, -r], m: [r, 0], b: [0, r] }, { k: "L", a: [0, r], b: [0, -r] }], holes: [] }], z: 0, axis: { o: [0, 0], d: [0, 1] }, angle: 360, mode: "new" });
    const circ = [{ outer: [{ k: "C", c: [0, 0], r: 20 }], holes: [] }];
    const bp = O.buildWith(R, { ops: [ballJob(50), { op: "surfsketch", id: "s", profiles: circ, at: { o: [0, 0, 50], x: [1, 0, 0], n: [0, 0, 1] }, how: "project" }] });
    const zs = bp.sketches.s.edges.edges.map((e) => e.pointAt(0.3).z);
    check("Project a circle r 20 onto a sphere r 50: the curve at z √(50² − 20²) = 45.826, 2π 20 long (exact), the body unchanged", Math.abs(lenOf(bp.sketches.s) - 2 * Math.PI * 20) < 1e-6 && zs.every((z) => Math.abs(z - Math.sqrt(2100)) < 1e-6) && !bp.warnings.length, { len: lenOf(bp.sketches.s), zs });
    const bw = O.buildWith(R, { ops: [ballJob(50), { op: "surfsketch", id: "s", profiles: circ, at: { o: [0, 0, 50], x: [1, 0, 0], n: [0, 0, 1] }, how: "wrap" }] }), want = 2 * Math.PI * 50 * Math.sin(20 / 50);
    check("Wrap it: a decal - 20 mm along the sphere from the touch point all round: 2π · 50 sin(0.4) = " + want.toFixed(3) + " long (within 0.01 %)", bw.sketches.s.kind === "sphere" && Math.abs(lenOf(bw.sketches.s) / want - 1) < 1e-4, { len: lenOf(bw.sketches.s), kind: bw.sketches.s.kind });
    const cylOp = { op: "extrude", id: "e", profiles: [{ outer: [{ k: "C", c: [0, 0], r: 30 }], holes: [] }], z: 0, dist: 100, dist2: 0, dir: "one", mode: "new", taper: 0 };
    const cw = O.buildWith(R, { ops: [cylOp, { op: "surfsketch", id: "s", profiles: rect(40, 20), at: { o: [30, 0, 50], x: [0, 1, 0], n: [1, 0, 0] }, how: "wrap" }] });
    const cp = O.buildWith(R, { ops: [cylOp, { op: "surfsketch", id: "s", profiles: rect(40, 20), at: { o: [30, 0, 50], x: [0, 1, 0], n: [1, 0, 0] }, how: "project" }] });
    const pwant = 2 * 20 + 2 * 60 * Math.asin(20 / 30) / 2 * 2;
    check("a 40 × 20 rectangle on a cylinder r 30: Wrap keeps its sizes (120.000 mm round it); Project stretches the sides that go round (2 · 2 · 30 asin(20/30) + 40)", Math.abs(lenOf(cw.sketches.s) - 120) < 1e-3 && Math.abs(lenOf(cp.sketches.s) - (4 * 30 * Math.asin(20 / 30) + 40)) < 1e-3, { wrap: lenOf(cw.sketches.s), proj: lenOf(cp.sketches.s), pwant });
    const coneOp = { op: "revolve", id: "c", profiles: [{ outer: [{ k: "L", a: [0, 0], b: [40, 0] }, { k: "L", a: [40, 0], b: [10, 60] }, { k: "L", a: [10, 60], b: [0, 60] }, { k: "L", a: [0, 60], b: [0, 0] }], holes: [] }], z: 0, axis: { o: [0, 0], d: [0, 1] }, angle: 360, mode: "new" };
    const body0 = O.buildWith(R, { ops: [coneOp] }).body, side = body0.faces.find((f) => f.geomType === "CONE"), q = side.pointOnSurface(0.3, 0.5), nn = side.normalAt(q);
    const ka = O.faceKind(R, side), kw = O.buildWith(R, { ops: [coneOp, { op: "surfsketch", id: "s", profiles: rect(16, 12), at: { o: [q.x, q.y, q.z], x: [0, 0, 1], n: [nn.x, nn.y, nn.z] }, how: "wrap" }] });
    check("a cone (r 40 → 10 over 60): faceKind reads its apex (0, 80, 0) and half angle atan(½); a 16 × 12 decal on it is 56.000 mm round (within 0.01 %)", ka.kind === "cone" && d3(ka.prm.v, [0, 80, 0]) < 1e-6 && Math.abs(ka.prm.al - Math.atan(0.5)) < 1e-9 && Math.abs(lenOf(kw.sketches.s) / 56 - 1) < 1e-4, { ka, len: kw.sketches.s && lenOf(kw.sketches.s), w: kw.warnings });
    // a golf ball: r 21 with 25 dimples (r 3, 1.5 deep) - the sketch crosses many faces; Wrap follows the ball, not the dimple under the click
    let ball = O.buildWith(R, { ops: [ballJob(21)] }).body; const dirs = []; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const th = i * 0.28, ph = j * 0.28; dirs.push([Math.sin(th) * Math.cos(ph), Math.sin(ph), Math.cos(th) * Math.cos(ph)]); }
    ball = ball.cut(R.makeCompound(dirs.map((d) => R.makeSphere(3).translate(d.map((x) => x * 22.5)))));
    const gat = { o: [0, 0, 19.5], x: [1, 0, 0], n: [0, 0, 1] }, sa = O.surfaceAt(R, ball, gat.o, 6), gs = O.surfSketch(R, ball, { profiles: rect(24, 8), at: gat, how: "wrap" });
    let off = 0; for (const e of gs.edges.edges) for (const t of [0.2, 0.5, 0.8]) { const p = e.pointAt(t); off = Math.max(off, R.measureDistanceBetween(ball, R.makeVertex([p.x, p.y, p.z]))); }
    check("a dimpled ball, clicked IN a dimple: Wrap follows the ball (a sphere r 21, the biggest face near), the 24 × 8 sketch laid over the dimples - many curves, all on the surface", sa.kind === "sphere" && Math.abs(sa.prm.r - 21) < 1e-6 && gs.edges.edges.length > 10 && off < 1e-4, { sa, n: gs.edges.edges.length, off });
    const refuse = (o) => { try { O.surfSketch(R, ball, o); return ""; } catch (e) { return e.message; } };
    const r1 = refuse({ profiles: rect(60, 10), at: { o: [0, 0, 21], x: [1, 0, 0], n: [0, 0, 1] }, how: "project" }), r2 = refuse({ profiles: rect(100, 100), at: { o: [0, 0, 21], x: [1, 0, 0], n: [0, 0, 1] }, how: "project" });
    check("refused in words: wider than the ball ('part of the sketch hangs past the solid's edge …') / nowhere over it ('the sketch is not over the solid')", /hangs past the solid's edge/.test(r1) && /not over the solid|hangs past the solid's edge/.test(r2), { r1, r2 });
    const fk = O.faceKind(R, R.makeCylinder(5, 10).faces.find((f) => f.geomType === "CYLINDRE"));
    check("faceKind: a cylinder's axis and radius (the mesh's faceKinds for the page's live Wrap preview)", fk.kind === "cylinder" && Math.abs(fk.prm.r - 5) < 1e-9 && Math.abs(Math.abs(fk.prm.a[2]) - 1) < 1e-9, fk);
  }

  /* ---- the Sketcher (ppsurf / ppbrep pure parts) */
  const sq = (x0, y0, s) => ({ closed: true, pts: [[x0, y0], [x0 + s, y0], [x0 + s, y0 + s], [x0, y0 + s]].map(([x, y]) => ({ x, y, ix: x, iy: y, ox: x, oy: y })) });
  const pr = SF.subsToProfiles([sq(0, 0, 10), sq(3, 3, 4), sq(20, 0, 5)], 1, 0, 0);
  check("subsToProfiles: an O (a square round a square) = one shape with a hole; a separate square = its own shape; y turned up (the font's runs down)", pr.length === 2 && pr.filter((x) => x.holes.length === 1).length === 1 && Math.abs(pr.find((x) => x.holes.length).area - 84) < 1e-9 && B3.segPoly(pr[0].outer).every((q) => q[1] <= 0), pr.map((x) => ({ h: x.holes.length, a: x.area })));
  const bz = SF.subsToProfiles([{ closed: true, pts: [{ x: 0, y: 0, ix: 0, iy: 0, ox: 5, oy: -5 }, { x: 10, y: 0, ix: 5, iy: -5, ox: 10, oy: 0 }, { x: 10, y: 10, ix: 10, iy: 10, ox: 10, oy: 10 }] }]);
  check("… a curved piece = a Bézier (B) segment, straight ones = L", bz.length === 1 && bz[0].outer[0].k === "B" && bz[0].outer[1].k === "L", bz[0] && bz[0].outer.map((g) => g.k));
  const c0 = SF.centred(pr, 0, 0);
  check("centred: the shapes' box middle moved to the touch point (0, 0)", Math.abs(c0.w - 25) < 1e-9 && B3.segPoly(c0.profiles[1].outer).every((q) => q[0] >= 7.5 - 1e-9), c0.w);
  const so = { fr: SO.frameOf([1, 0, 0], [1, 2, 3]), id: 1 }, Wf = SF.worldFrame(so, { p: [5, 6, 0], n: [0, 0, 1] }), Lf = SF.localFrame(so, Wf);
  check("worldFrame / localFrame: the touch point and normal of a solid on a wall (its Z = the world's X) - level X, back to the solid's own space", d3(Wf.n, [1, 0, 0]) < 1e-9 && Math.abs(Wf.X[2]) < 1e-9 && d3(Lf.o, [5, 6, 0]) < 1e-6 && d3(Lf.n, [0, 0, 1]) < 1e-6, { Wf, Lf });
  const M = G.fromJson ? G.fromJson({ v: [], f: [], e: [], g: [], n: 1 }) : { v: [], f: [], e: [], g: [], n: 1 };
  const W0 = { o: [0, 0, 1], n: [0, 0, 1], X: [1, 0, 0], Y: [0, 1, 0] }, circle = []; for (let i = 0; i < 24; i++) circle.push([0.01 * Math.cos(2 * Math.PI * i / 24), 0.01 * Math.sin(2 * Math.PI * i / 24), 1]);
  const old = G.addFace(M, [[0, 0, 1], [0.01, 0, 1], [0.01, 0.01, 1]]), n0 = M.n, Fc = G.addFace(M, circle), Foff = G.addFace(M, [[0, 0, 2], [0.01, 0, 2], [0.01, 0.01, 2]]);
  const ids = SF.drawnFaces(M, n0, W0), fp = SF.faceProfiles(M, ids, W0);
  check("drawnFaces: only what was drawn since the start, in the plane; faceProfiles: the 24-sided circle = a true circle r 10 mm", ids.length === 1 && ids[0] === Fc.id && !ids.includes(old.id) && !ids.includes(Foff.id) && fp[0].outer[0].k === "C" && Math.abs(fp[0].outer[0].r - 10) < 1e-6, { ids, fp });
  const two = { vertices: [-50, -50, -0.5, 100, -50, -0.5, 100, 100, -0.5, -50, 100, -0.5, 0, 0, 0, 2, 0, 0, 2, 2, 0], triangles: [0, 1, 2, 0, 2, 3, 4, 5, 6], faceGroups: [[0, 6, 11], [6, 3, 22]], faceKinds: [[11, "sphere", { c: [0, 0, -500], r: 500 }], [22, "cylinder", { o: [0, 0, 0], a: [1, 0, 0], r: 1 }]] };
  check("kindAt: the small face under the point - or the BIGGEST face within reach (the dimple vs the ball)", SF.kindAt(two, [1, 0.5, 0], 0).kind === "cylinder" && SF.kindAt(two, [1, 0.5, 0], 5).kind === "sphere", [SF.kindAt(two, [1, 0.5, 0], 0), SF.kindAt(two, [1, 0.5, 0], 5)]);
  const lines = SF.previewLines(B3.rayIndex(box), rect(4, 4, 5, 5), B3.layMap("plane", null, { o: [0, 0, 7], x: [1, 0, 0], n: [0, 0, 1] }), 1, 100);
  check("previewLines: a 4 × 4 square projected onto the box's top - one closed line at z 5 (16 mm round)", lines.length === 1 && lines[0].every((p) => Math.abs(p[2] - 5) < 1e-9) && Math.abs(lines[0].slice(1).reduce((a, p, i) => a + d3(p, lines[0][i]), 0) - 16) < 1e-9 && d3(lines[0][0], lines[0][lines[0].length - 1]) < 1e-9, lines.map((L) => L.length));
  const tri = { vertices: [0, 0, 0, 10, 0, 0, 0, 10, 0], normals: [0, 0, 1, 1, 0, 0, 0, 0, 1], triangles: [0, 1, 2] }, ha = BR.hitAt(tri, 0, [2, 0, 5], [0, 0, -1], 5);
  check("ppbrep hitAt: the exact point hit and the corners' normals blended there", d3(ha.p, [2, 0, 0]) < 1e-9 && ha.n[0] > 0.1 && ha.n[2] > 0.7, ha);

  /* ---- wiring */
  const EJ = JSON.parse(read("ext/pushpulldock/ext.json")), SS = read("ext/pushpulldock/ppsolid.js"), BRs = read("ext/pushpulldock/ppbrep.js"), PT = read("ext/pushpulldock/pptools.js"), BD = read("static/body3d.js"), OC = read("static/body3docc.js");
  check("ext.json: ppsurf.js right after ppfeat.js (3.299.0 / 3.300.0: ppplanes.js / ppdrive.js may sit between)", EJ.scripts.indexOf("ppsurf.js") > EJ.scripts.indexOf("ppfeat.js") && EJ.scripts.slice(EJ.scripts.indexOf("ppfeat.js") + 1, EJ.scripts.indexOf("ppsurf.js")).every((x) => x === "ppplanes.js" || x === "ppdrive.js"));
  check("ppsolid: ✏ icon / name / label; KEYS + how / turn / size / ox / oy (a minus move allowed); PPSurf.fields in a session, PPSurf.panel (✏ Draw on it) in the solid's panel",
    /surfsketch: "✏"/.test(SS) && /surfsketch: "Surface sketch"/.test(SS) && SO.labelOf({ type: "surfsketch", name: "Surface sketch 1", how: "wrap", turn: "90", size: "100" }) === "✏ Surface sketch 1 - wrapped, turned 90°"
    && /"o", "how", "turn", "size", "ox", "oy"(?:, "use", "height", "flat"(?:, "place"(?:, "map", "strength", "mid", "invert", "smooth", "grid", "fade", "spread", "rim", "detail"(?:, "planeId", "ref2", "hinge"(?:, "value", "move", "a", "b")?)?)?)?)?\]/.test(SS) && /spacing2\|ox\|oy(?:\|strength(?:\|off1\|off2)?)?\)\$/.test(SS) && /root\.PPSurf\.fields\(T, \{ d, so: solidOf\(st\.M, s\.sid\)/.test(SS) && /root\.PPSurf\.panel\(bb, so\)/.test(SS));
  check("ppbrep: a face pick carries its exact hit; ◇ Faces ▸ ✏ Draw on it; then \"draw\" - the first face clicked starts drawing", /hit: hitAt\(m, face\.tri, L\.o, L\.d, face\.t\)/.test(BRs) && /go\("✏ Draw on it"[^\n]*PPSurf\.start\(so, p\[p\.length - 1\]\.hit\)/.test(BRs) && /PB\.then === "draw" && h && h\.kind === "face" && h\.hit && root\.PPSurf/.test(BRs));
  check("pptools: a snap off the sketch plane is brought onto it", /if \(sp && s && s\.p\) \{ const d = v3\.dot\(v3\.sub\(s\.p, sp\.p\), sp\.n\)/.test(PT));
  check("the engine: a Blender choice hands a surface sketch to OpenCascade; the mesh carries sketches + faceKinds", /o\.op === "surfsketch"(?: \|\| o\.op === "edgecurve")?(?: \|\| o\.op === "faceoffset")?\)\) e = "occ"/.test(BD) && /sketches: sk, faceKinds: fk/.test(OC) && /else if \(op\.op === "surfsketch"\) (?:sketches\[op\.id\] = surfSketch\(R, body, op\)|\{[^\n]*\n\s*const sk = surfSketch\(R, body, op\); sketches\[op\.id\] = sk;)/.test(OC));
  check("nothing in server.js", !/PPSurf|ppsurf|surfsketch/.test(read("misc/server.js")));
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
