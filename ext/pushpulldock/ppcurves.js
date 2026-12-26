/* bitGen Studio — ext/pushpulldock/ppcurves.js (3.211.0): ⌒ CURVED EDGES in the 📏 Sketcher - C1, the sketch's own lines and faces
 * (window.PPCurves / require()).
 *
 * Tim (6 Dec, verbatim): "right click should work on edges too, edges cane be converted to bezier curve and edited in 3d or snap to
 * plane (options) the face . this will allow very flexible editing". Agreed: "go with 1 and 2 and name the face" - C1 (sketch edges)
 * first, then C2 (a 🧊 solid's edge); 📐 keep in the face's plane = the default, 🌐 free 3D by choice; the menu NAMES the face
 * (claude/PROPOSAL-CURVE-EDGES.md).
 *
 *   RIGHT-CLICK an edge of a face you drew, or a line:  ⌒ Curve - flat in the top face (📐: its handles stay in the face's plane,
 *     the face stays flat and its outline gets the curve) · ⌒ Curve - free 3D (🌐: the handles go anywhere - a face can't stay
 *     flat then, so it becomes lines) · on a curved edge: ✥ Handles · 📐 / 🌐 switch · ╱ Make straight.
 *   RIGHT-CLICK a node (a corner):  ◠ Smooth - the two edges through it get Bézier handles in line (a straight one becomes a curve)
 *     · ◣ Corner - the handles move on their own again.
 *   THE HANDLES: a curved edge that is clicked (or just made) shows two round handles on lines from its ends (the Pen's look);
 *     drag one in the 3D view - live, one undo step on letting go; Esc / a click elsewhere hides them.
 *   THE MODEL stays polygonal: a curve = {id, a, b, mid [vertex …], h [h1, h2], pa, pb, how "plane" | "free", n, sm [s0, s1], grp}
 *     in M.cv - its SAMPLED points (16 pieces) are real vertices in the face's loops / a chain of lines (cv = its id), so Push/Pull,
 *     snaps, Erase keep working; they are re-sampled when the handles move, and the handles follow when an end node moves
 *     (sync - run before every V.rebuild). ⬆ Extrude / ↻ Revolve / ⧖ Loft / ➰ Sweep read the TRUE curve: segsOf gives one Bézier
 *     segment {k: "B"} for the run (ppsolid profiles) - an exact solid. Saved (ppgeo toJson / fromJson, lib/pushPull.js), kept
 *     through gc.
 *
 * Pure (Node: scripts/test-pp321100.js): faceName, canCurve, makeCurve, curveAt, isMid, resample, sync, setHandle, setHow,
 * straighten, smooth, corner, nodeEdges, segsOf, bez.
 *
 * C3 (3.216.0): a ⌒ curve in the lines of a ➰ Sweep / ⊚ Pipe path = its TRUE Bézier (chainNodes -> ppsolid nodesOf); Shift while
 *   dragging a handle = the other one mirrored (a symmetric curve); several straight edges of a solid picked + right-click one =
 *   "⌒ Curve N edges - flat in <a face named on all of them>" / free 3D - ONE step (PPSolid.curveEdges).
 * C2 (3.214.0) - A 🧊 SOLID'S EDGE: right-click a straight edge of a solid = ⌒ Curve - flat in <each flat face on it, named> / free
 *   3D. Picked = ONE `edgecurve` step in the solid's ⏱ timeline (PPSolid.curveEdge): {ref {p, a, b}, h [offsets of the two handles
 *   from end a / end b], how, fn (the face it stays flat in), fname, fns}. OpenCascade (static/body3docc.js edgeCurve) rebuilds the
 *   two faces on the edge: the named one flat with the curve in its outline, the other RULED to its far side (or a filling) - a curve
 *   that runs into the solid is refused in words. The round handles show on the solid (a click on the curved edge, ✎ in the
 *   timeline); a drag draws the curve dashed where it will go and letting go = ONE step (featSet). Right-click a curved one: ✥
 *   Handles / 📐 Keep flat in <the other face> / 🌐 Free 3D / ╱ Make straight (its step out). Pure (scripts/test-pp321400.js):
 *   straightPts, edgeFaces, curveDefaults, curveFeat, curveFeatAt, handlesOf, vecW.
 */
(function (root) {
  "use strict";
  const isNode = typeof module !== "undefined" && module.exports && !(root.document && root.document.getElementById);
  const G = () => root.PPGeo || (isNode ? require("./ppgeo.js") : null);
  const N_SEG = 16;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = (a) => Math.hypot(a[0], a[1], a[2]), norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const r9 = (x) => Math.round(x * 1e9) / 1e9, clean = (p) => [r9(p[0]), r9(p[1]), r9(p[2])];
  const inGrp = (x, grp) => (x.grp || null) === (grp || null);
  function bez(p0, h1, h2, p3, t) { const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t; return [0, 1, 2].map((k) => a * p0[k] + b * h1[k] + c * h2[k] + d * p3[k]); }
  const recs = (M) => (Array.isArray(M.cv) ? M.cv : (M.cv = []));
  const chainOf = (c) => [c.a].concat(c.mid, [c.b]);
  /** the face's name by its outward normal (Z up): top / bottom / front (−Y) / back / left / right, else slanted */
  function faceName(n) {
    const ax = [[2, 1, "top"], [2, -1, "bottom"], [1, -1, "front"], [1, 1, "back"], [0, 1, "right"], [0, -1, "left"]];
    for (const [k, s, nm] of ax) if (n[k] * s > 0.999) return "the " + nm + " face";
    return "the slanted face";
  }
  const isMid = (M, vi) => recs(M).some((c) => c.mid.includes(vi));
  /** the curve a piece (i, j) belongs to (two neighbours on its chain) | null */
  function curveAt(M, i, j) {
    for (const c of recs(M)) { const ch = chainOf(c); for (let k = 0; k < ch.length - 1; k++) if ((ch[k] === i && ch[k + 1] === j) || (ch[k] === j && ch[k + 1] === i)) return c; }
    return null;
  }
  const adjIn = (l, a, b) => l.some((x, i) => (x === a && l[(i + 1) % l.length] === b) || (x === b && l[(i + 1) % l.length] === a));
  /** what an edge (a, b) is: {faces, line, n (the plane its handles keep to), why (it can't be curved)} */
  function canCurve(M, a, b, grp) {
    const g = G();
    if (a === b || !M.v[a] || !M.v[b]) return { why: "no edge there" };
    if (isMid(M, a) || isMid(M, b) || curveAt(M, a, b)) return { why: "already a curve" };
    const faces = M.f.filter((F) => inGrp(F, grp) && F.loops.some((l) => adjIn(l, a, b)));
    const line = M.e.find((E) => inGrp(E, grp) && ((E.a === a && E.b === b) || (E.a === b && E.b === a))) || null;
    if (!faces.length && !line) return { why: "only the lines and faces you drew here (a 🧊 solid's edge: right-click it on the solid)" };
    if (M.f.some((F) => !inGrp(F, grp) && F.loops.some((l) => adjIn(l, a, b)))) return { why: "a group's edge - open the group first" };
    const e = sub(M.v[b], M.v[a]);
    if (faces.length) {
      const n = g.faceNormal(M, faces[0]);
      if (faces.some((F) => Math.abs(dot(g.faceNormal(M, F), n)) < 0.999)) return { why: "an edge between two faces at an angle - make it a 🧊 solid first (then right-click its edge)" };
      return { faces, line, n, name: faceName(n) };
    }
    // a line: the flat plane is the level one (a level line) or the upright one through it
    const el = norm(e), n = Math.abs(el[2]) < 1e-6 ? [0, 0, 1] : (len(cross(el, [0, 0, 1])) < 1e-6 ? [1, 0, 0] : norm(cross(cross(el, [0, 0, 1]), el)));
    return { faces, line, n, name: Math.abs(n[2]) > 0.999 ? "the level plane" : "the upright plane" };
  }
  /** an edge made a curve (bulging 1/5 of its length, out of its face) -> the curve | null; o = {free, grp, straight} */
  function makeCurve(M, a, b, o) {
    const g = G(), opt = o || {}, grp = opt.grp || null, info = canCurve(M, a, b, grp); if (info.why) return null;
    const A = M.v[a], B = M.v[b], e = sub(B, A), L = len(e);
    let d = norm(cross(info.n, e));
    if (info.faces.length) {                                          // out of the face
      const F = info.faces[0], P = F.loops[0].map((i) => M.v[i]), c = mul(P.reduce((s, p) => add(s, p), [0, 0, 0]), 1 / P.length);
      if (dot(d, sub(add(A, mul(e, 0.5)), c)) < 0) d = mul(d, -1);
    }
    const k = opt.straight ? 0 : 0.267 * L;
    const h1 = add(add(A, mul(e, 1 / 3)), mul(d, k)), h2 = add(add(A, mul(e, 2 / 3)), mul(d, k));
    const mid = [];
    for (let s = 1; s < N_SEG; s++) { M.v.push(clean(bez(A, h1, h2, B, s / N_SEG))); mid.push(M.v.length - 1); }
    // into every loop with the edge, in its own direction
    for (const F of info.faces) F.loops = F.loops.map((l) => {
      const out = [];
      l.forEach((x, i) => { out.push(x); const y = l[(i + 1) % l.length]; if (x === a && y === b) out.push(...mid); else if (x === b && y === a) out.push(...mid.slice().reverse()); });
      return out;
    });
    const c = { id: M.n++, a, b, mid, h: [clean(h1), clean(h2)], pa: A.slice(), pb: B.slice(), how: "plane", n: info.n.map(r9), sm: [false, false], grp };
    if (info.line) {                                                  // a line: a chain of lines through the samples
      const ch = chainOf(c), keep = info.line.id;
      M.e = M.e.filter((E) => E !== info.line);
      for (let s = 0; s < ch.length - 1; s++) M.e.push(Object.assign({ id: s ? M.n++ : keep, a: ch[s], b: ch[s + 1], grp, cv: c.id }));
    }
    recs(M).push(c);
    if (opt.free) setHow(M, c, "free");
    return c;
  }
  /** 📐 / 🌐: free 3D on a face's edge = the face can't stay flat - it becomes lines (its edges kept) */
  function setHow(M, c, how) {
    if (how === "plane") { if (!c.n) return false; c.how = "plane"; c.h = c.h.map((h) => clean(sub(h, mul(c.n, dot(sub(h, c.pa), c.n))))); resample(M, c); return true; }
    const g = G(), ch = chainOf(c), faces = M.f.filter((F) => inGrp(F, c.grp) && F.loops.some((l) => ch.slice(0, -1).every((x, k) => adjIn(l, x, ch[k + 1]))));
    for (const F of faces) {
      F.loops.forEach((l) => l.forEach((x, i) => {
        const y = l[(i + 1) % l.length], k = g.edgeKey(x, y);
        if (M.e.some((E) => g.edgeKey(E.a, E.b) === k)) return;
        const owner = curveAt(M, x, y);
        M.e.push(Object.assign({ id: M.n++, a: x, b: y, grp: c.grp }, owner ? { cv: owner.id } : {}));
      }));
    }
    M.f = M.f.filter((F) => !faces.includes(F));
    c.how = "free";
    return faces.length;
  }
  /** the samples moved onto the curve */
  function resample(M, c) { const A = M.v[c.a], B = M.v[c.b]; c.mid.forEach((vi, s) => { M.v[vi] = clean(bez(A, c.h[0], c.h[1], B, (s + 1) / N_SEG)); }); }
  /** 3.556.0: a whole curve that was scaled, turned or mirrored - its points in between moved with its ends, so its handles are read back
   *  from them (only moved along, a scaled aerofoil kept its big handles and bulged) -> [h1, h2] | null (only an end moved) */
  function handlesFrom(M, c) {
    const A = M.v[c.a], B = M.v[c.b], i = 4, j = 10, t = (i + 1) / N_SEG, u = (j + 1) / N_SEG;
    const co = (s) => [3 * (1 - s) * (1 - s) * s, 3 * (1 - s) * s * s], [p, q] = co(t), [r, w] = co(u), det = p * w - q * r;
    const rest = (k, s) => sub(M.v[c.mid[k]], add(mul(A, (1 - s) * (1 - s) * (1 - s)), mul(B, s * s * s))), R = rest(i, t), S = rest(j, u);
    const h = [mul(sub(mul(R, w), mul(S, q)), 1 / det), mul(sub(mul(S, p), mul(R, r)), 1 / det)], tol = 1e-5 + len(sub(B, A)) * 1e-6;
    return c.mid.every((vi, s) => len(sub(M.v[vi], bez(A, h[0], h[1], B, (s + 1) / N_SEG))) < tol) ? h.map(clean) : null;
  }
  /** before a rebuild: curves whose run was broken (an erase, a split) are dropped; an end node that moved takes its handle along */
  function sync(M) {
    if (!M || !Array.isArray(M.cv) || !M.cv.length) return 0;
    const g = G(), keys = new Set();
    M.f.forEach((F) => F.loops.forEach((l) => l.forEach((x, i) => keys.add(g.edgeKey(x, l[(i + 1) % l.length])))));
    M.e.forEach((E) => keys.add(g.edgeKey(E.a, E.b)));
    let n = 0;
    M.cv = M.cv.filter((c) => {
      const ch = chainOf(c);
      if (ch.some((i) => !M.v[i])) return false;
      for (let k = 0; k < ch.length - 1; k++) if (!keys.has(g.edgeKey(ch[k], ch[k + 1]))) return false;
      const da = sub(M.v[c.a], c.pa), db = sub(M.v[c.b], c.pb);
      if (len(da) > 1e-12 || len(db) > 1e-12) {
        const T = len(sub(da, db)) > 1e-9 ? handlesFrom(M, c) : null; c.h = T || [clean(add(c.h[0], da)), clean(add(c.h[1], db))];
        if (T && c.n) { const n = cross(sub(T[0], M.v[c.a]), sub(M.v[c.b], M.v[c.a])), m = len(n) > 1e-9 ? n : cross(sub(T[1], M.v[c.a]), sub(M.v[c.b], M.v[c.a])); if (len(m) > 1e-9) c.n = dot(m, c.n) < 0 ? mul(norm(m), -1) : norm(m); }
        c.pa = M.v[c.a].slice(); c.pb = M.v[c.b].slice(); n++; }
      resample(M, c);
      return true;
    });
    return n;
  }
  /** the other curve at node vi (not c) */
  const otherAt = (M, c, vi) => recs(M).find((x) => x !== c && (x.a === vi || x.b === vi)) || null;
  /** a handle moved (k 0 = by a, 1 = by b): kept in the plane when 📐; a smooth node turns the next curve's handle with it */
  function setHandle(M, c, k, p) {
    let q = p.slice();
    if (c.how === "plane" && c.n) q = sub(q, mul(c.n, dot(sub(q, M.v[k ? c.b : c.a]), c.n)));
    c.h[k] = clean(q); resample(M, c);
    if (c.sm && c.sm[k]) {
      const vi = k ? c.b : c.a, o = otherAt(M, c, vi);
      if (o) {
        const ko = o.a === vi ? 0 : 1, P = M.v[vi], dir = norm(sub(P, q)), l = len(sub(o.h[ko], P));
        if (len(sub(P, q)) > 1e-9) { o.h[ko] = clean(add(P, mul(dir, l))); resample(M, o); }
      }
    }
    return c;
  }
  /** a curve made straight again: its samples out of the loops, its chain one line again */
  function straighten(M, c) {
    const g = G(), mids = new Set(c.mid);
    M.f.forEach((F) => { F.loops = F.loops.map((l) => l.filter((x) => !mids.has(x))); });
    const ch = M.e.filter((E) => E.cv === c.id);
    if (ch.length) { const keep = ch[0].id; M.e = M.e.filter((E) => E.cv !== c.id); M.e.push({ id: keep, a: c.a, b: c.b, grp: c.grp }); }
    recs(M).forEach((x) => { if (x.sm) { if (x.a === c.a || x.a === c.b) x.sm[0] = false; if (x.b === c.a || x.b === c.b) x.sm[1] = false; } });
    M.cv = recs(M).filter((x) => x !== c);
    g.gc(M);
    return true;
  }
  /** the two edges through a node: [{o (the far node), c (its curve) | null}] - from the loops and the lines */
  function nodeEdges(M, vi, grp) {
    const out = [], seen = new Set(), addE = (o, c) => { const k = c ? "c" + c.id : "v" + o; if (seen.has(k)) return; seen.add(k); out.push({ o, c }); };
    const via = (x) => { if (!isMid(M, x)) { addE(x, curveAt(M, vi, x)); return; } const c = curveAt(M, vi, x); if (c) addE(c.a === vi ? c.b : c.a, c); };
    M.f.forEach((F) => { if (!inGrp(F, grp)) return; F.loops.forEach((l) => { const i = l.indexOf(vi); if (i >= 0) { via(l[(i + l.length - 1) % l.length]); via(l[(i + 1) % l.length]); } }); });
    M.e.forEach((E) => { if (!inGrp(E, grp)) return; if (E.a === vi) via(E.b); else if (E.b === vi) via(E.a); });
    return out;
  }
  /** ◠ Smooth: both edges through the node curves (a straight one gets straight handles first), their handles in one line */
  function smooth(M, vi, grp) {
    if (isMid(M, vi)) return { why: "a point of a curve - right-click its ends" };
    const E = nodeEdges(M, vi, grp); if (E.length !== 2) return { why: "a node where two edges meet" };
    for (const x of E) if (!x.c) { x.c = makeCurve(M, vi, x.o, { grp, straight: true }); if (!x.c) return { why: canCurve(M, vi, x.o, grp).why || "that edge can't curve" }; }
    const P = M.v[vi], p0 = M.v[E[0].o], p1 = M.v[E[1].o];
    let t = norm(sub(p1, p0)); const n = E[0].c.how === "plane" ? E[0].c.n : null;
    if (n) t = norm(sub(t, mul(n, dot(t, n))));
    const at = (c) => (c.a === vi ? 0 : 1);
    E[0].c.h[at(E[0].c)] = clean(sub(P, mul(t, len(sub(p0, P)) / 3)));
    E[1].c.h[at(E[1].c)] = clean(add(P, mul(t, len(sub(p1, P)) / 3)));
    E.forEach((x) => { x.c.sm = x.c.sm || [false, false]; x.c.sm[at(x.c)] = true; resample(M, x.c); });
    return { curves: E.map((x) => x.c) };
  }
  /** ◣ Corner: the handles at the node move on their own */
  function corner(M, vi) { let n = 0; recs(M).forEach((c) => { if (c.sm) { if (c.a === vi && c.sm[0]) { c.sm[0] = false; n++; } if (c.b === vi && c.sm[1]) { c.sm[1] = false; n++; } } }); return n; }
  /** a face loop as profile segments with its curves as ONE Bézier each: loc(world point) -> [x, y] (mm) | null (no curve in it) */
  function segsOf(M, loop, loc) {
    const cs = recs(M); if (!cs.length) return null;
    const mids = new Map(); cs.forEach((c) => c.mid.forEach((x) => mids.set(x, c)));
    if (!loop.some((x) => mids.has(x))) return null;
    const n = loop.length, s0 = loop.findIndex((x) => !mids.has(x)); if (s0 < 0) return null;
    const out = [];
    for (let k = 0; k < n;) {
      const i = (s0 + k) % n, v = loop[i], w = loop[(i + 1) % n], c = mids.get(w);
      if (c) {
        const fwd = v === c.a; if (!fwd && v !== c.b) return null;
        const e = fwd ? c.b : c.a, steps = c.mid.length + 1;
        if (loop[(i + steps) % n] !== e) return null;
        out.push({ k: "B", a: loc(M.v[v]), c1: loc(fwd ? c.h[0] : c.h[1]), c2: loc(fwd ? c.h[1] : c.h[0]), b: loc(M.v[e]) });
        k += steps;
      } else { out.push({ k: "L", a: loc(M.v[v]), b: loc(M.v[w]) }); k++; }
    }
    return out;
  }
  /* ---- C2 (3.214.0): a 🧊 SOLID's edge - pure helpers on its OpenCascade mesh (the solid's own space, mm; ppbrep's edge polyline:
     segment pairs). The edge becomes an `edgecurve` feature in the solid's ⏱ timeline (static/body3docc.js edgeCurve). */
  const mvtx = (m, i) => [m.vertices[3 * i], m.vertices[3 * i + 1], m.vertices[3 * i + 2]];
  function segDist(p, a, b) { const ab = sub(b, a), L2 = dot(ab, ab) || 1e-30, t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / L2)); return len(sub(p, add(a, mul(ab, t)))); }
  const polyDist = (p, pts) => { let d = Infinity; for (let k = 0; k + 1 < pts.length; k += 2) d = Math.min(d, segDist(p, pts[k], pts[k + 1])); return d; };
  /** a mesh edge that is one straight line (not closed) */
  function straightPts(pts) {
    const a = pts[0], b = pts[pts.length - 1], L = len(sub(b, a)); if (!(L > 1e-9)) return false;
    return pts.every((q) => segDist(q, a, b) <= L * 1e-6);
  }
  /** the faces of the solid on an edge: [{g (the face's id), gr [start, count], flat, n (outward), c (its middle)}] */
  function edgeFaces(m, pts) {
    const a = pts[0], b = pts[pts.length - 1], tol = Math.max(1e-4, len(sub(b, a)) * 1e-5), out = [];
    for (const g of m.faceGroups || []) {
      const on = []; let nSum = [0, 0, 0], cSum = [0, 0, 0], k = 0, n0 = null, flat = true;
      for (let i = g[0]; i + 2 < g[0] + g[1]; i += 3) {
        const P = [0, 1, 2].map((j) => mvtx(m, m.triangles[i + j]));
        P.forEach((q, j) => { cSum = add(cSum, q); k++; if (polyDist(q, pts) <= tol && !on.some((x) => len(sub(x, q)) <= tol)) on.push(q);
          if (m.normals && m.normals.length) { const vi = m.triangles[i + j]; nSum = add(nSum, [m.normals[3 * vi], m.normals[3 * vi + 1], m.normals[3 * vi + 2]]); } });
        const tn = cross(sub(P[1], P[0]), sub(P[2], P[0])); if (len(tn) > 1e-18) { const u = norm(tn); if (!n0) n0 = u; else if (Math.abs(dot(u, n0)) < 1 - 1e-6) flat = false; if (!(m.normals && m.normals.length)) nSum = add(nSum, tn); }
      }
      if (on.length < 2) continue;
      let n = len(nSum) > 1e-12 ? norm(nSum) : n0 || [0, 0, 1];
      if (flat && n0) n = dot(n0, n) < 0 ? mul(n0, -1) : n0;
      out.push({ g: g[2], gr: [g[0], g[1]], flat, n: n.map(r9), c: mul(cSum, 1 / Math.max(1, k)) });
    }
    return out;
  }
  /** a new curve's handles as offsets from its ends [d1 (from a), d2 (from b)]: bulging 1/5 of the edge - 📐 in face F's plane, out of
      it; 🌐 between both faces' outward normals */
  function curveDefaults(pa, pb, faces, free, fi) {
    const e = sub(pb, pa), L = len(e), k = 0.267 * L;
    let d;
    if (!free && faces[fi]) { const F = faces[fi]; d = norm(cross(F.n, e)); if (dot(d, sub(mul(add(pa, pb), 0.5), F.c)) < 0) d = mul(d, -1); }
    else { const s = faces.reduce((acc, F) => add(acc, F.n), [0, 0, 0]); d = len(s) > 1e-9 ? norm(s) : (faces[0] ? faces[0].n : [0, 0, 1]); }
    return [clean(add(mul(e, 1 / 3), mul(d, k))), clean(add(mul(e, -1 / 3), mul(d, k)))];
  }
  /** a curve feature's handles in the solid's space (as the engine puts them: 📐 into fn's plane through end a) */
  function handlesOf(f, h0) {
    const h = h0 || f.h, A = f.ref.a, B = f.ref.b;
    let h1 = add(A, h[0]), h2 = add(B, h[1]);
    if (f.how === "plane" && Array.isArray(f.fn)) { const n = norm(f.fn), fl = (q) => sub(q, mul(n, dot(sub(q, A), n))); h1 = fl(h1); h2 = fl(h2); }
    return [h1, h2];
  }
  /** the edgecurve feature an edge of the solid IS (its ends = the feature's), the last one | null */
  function curveFeatAt(so, pts) {
    const a = pts[0], b = pts[pts.length - 1], tol = Math.max(1e-3, len(sub(b, a)) * 1e-3);
    const L = ((so && so.body && so.body.features) || []).filter((f) => f.type === "edgecurve" && !f.off && f.ref && ((len(sub(f.ref.a, a)) <= tol && len(sub(f.ref.b, b)) <= tol) || (len(sub(f.ref.a, b)) <= tol && len(sub(f.ref.b, a)) <= tol)));
    return L.length ? L[L.length - 1] : null;
  }
  /** a direction in the solid's space -> the world (its frame's rows) */
  const vecW = (fr, v) => norm([0, 1, 2].map((i) => v[0] * fr.R[0][i] + v[1] * fr.R[1][i] + v[2] * fr.R[2][i]));
  const toW = (fr, q) => [0, 1, 2].map((i) => fr.o[i] + fr.s * (q[0] * fr.R[0][i] + q[1] * fr.R[1][i] + q[2] * fr.R[2][i]));
  const toL = (fr, p) => { const d = sub(p, fr.o); return [0, 1, 2].map((k) => dot(d, fr.R[k]) / fr.s); };
  /* ---- C3 (3.216.0) */
  /** a chain of vertices (ppsolid chainOf - a path of lines) as path nodes [{p, i?, o?}] (world): a ⌒ curve's samples inside it
      are dropped and its ends carry its handles - ➰ Sweep / ⊚ Pipe follow the TRUE curve */
  function chainNodes(M, ch) {
    const cs = recs(M), mids = new Map(); cs.forEach((c) => c.mid.forEach((x) => mids.set(x, c)));
    const out = [{ p: M.v[ch[0]].slice() }];
    for (let k = 0; k + 1 < ch.length;) {
      const v = ch[k], w = ch[k + 1], c = mids.get(w);
      if (c && (v === c.a || v === c.b) && ch[k + c.mid.length + 1] === (v === c.a ? c.b : c.a)) {
        const fwd = v === c.a, e = fwd ? c.b : c.a;
        out[out.length - 1].o = (fwd ? c.h[0] : c.h[1]).slice();
        out.push({ p: M.v[e].slice(), i: (fwd ? c.h[1] : c.h[0]).slice() });
        k += c.mid.length + 1;
      } else { out.push({ p: M.v[w].slice() }); k++; }
    }
    return out;
  }
  /** Shift: the other handle mirrored across the plane halfway between the ends (a symmetric curve) */
  function mirrorHandle(a, b, h) { const m = mul(add(a, b), 0.5), u = norm(sub(b, a)); return sub(h, mul(u, 2 * dot(sub(h, m), u))); }
  /** several edges of a solid: the face names flat on EVERY one of them (the menu's ⌒ Curve N edges - flat in …) */
  function commonFlat(lists) {
    if (!lists.length) return [];
    return lists[0].filter((nm) => lists.every((L) => L.includes(nm)));
  }
  /** the feature for an edge of a solid made a curve: pts (the edge), faces (edgeFaces), fr (the solid's frame), free / fi */
  function curveFeat(pts, faces, fr, free, fi) {
    const a = pts[0], b = pts[pts.length - 1], mid = mul(add(a, b), 0.5);
    const fns = faces.filter((F) => F.flat).map((F) => ({ n: F.n, name: faceName(vecW(fr, F.n)) }));
    const F = !free ? faces[fi] : null;
    return { ref: { p: clean(mid), a: clean(a), b: clean(b) }, h: curveDefaults(a, b, faces, free, fi), how: F ? "plane" : "free", fn: F ? F.n : null, fname: F ? faceName(vecW(fr, F.n)) : "", fns };
  }
  const pure = { N_SEG, bez, faceName, canCurve, makeCurve, curveAt, isMid, resample, sync, setHandle, setHow, straighten, smooth, corner, nodeEdges, segsOf, straightPts, edgeFaces, curveDefaults, handlesOf, curveFeatAt, curveFeat, vecW, chainNodes, mirrorHandle, commonFlat };
  const doc = root.document;
  if (!doc || !doc.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = pure; root.PPCurves = pure; return; }

  /* ================================ the browser ================================ */
  const P = () => root.H3PushPull, ST = () => (P() ? P().state : null);
  const say = (t) => { if (P() && P().msg) P().msg(t); };
  const U = { active: null, drag: null, hud: null, raf: 0, down: null, solid: null };   // 3.214.0: solid = {sid, fid} - a 🧊 solid's curved edge whose handles show
  const SO = () => root.PPSolid, BR = () => root.PPBrep;
  /** 3.214.0: the handles being dragged (or built now) - offsets from the ends, else null */
  const liveH = () => (U.drag && U.drag.solid ? U.drag.h : U.pend || null);
  /** 3.214.0: the solid curve shown -> {so, f} | null (gone: an undo, another model) */
  function solidCur() {
    const st = ST(); if (!U.solid || !st || !st.M || !SO()) return null;
    const so = SO().solidOf(st.M, U.solid.sid), f = so && so.body.features.find((x) => x.id === U.solid.fid);
    return f && f.type === "edgecurve" && !f.off ? { so, f } : null;
  }
  const curOf = (M) => (U.active != null && M && Array.isArray(M.cv) ? M.cv.find((c) => c.id === U.active) || null : null);
  function hudCanvas() {
    const st = ST(), V = st && st.V, host = doc.getElementById("ppView"); if (!V || !V.canvas || !host) return null;
    if (!U.hud || !U.hud.isConnected) { U.hud = doc.createElement("canvas"); U.hud.id = "ppCurveHud"; U.hud.style.cssText = "position:absolute;left:0;top:0;pointer-events:none;z-index:5"; host.appendChild(U.hud); }
    const r = V.canvas.getBoundingClientRect(), hr = host.getBoundingClientRect(), dpr = root.devicePixelRatio || 1, w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    U.hud.style.left = (r.left - hr.left - host.clientLeft + host.scrollLeft) + "px"; U.hud.style.top = (r.top - hr.top - host.clientTop + host.scrollTop) + "px"; U.hud.style.width = r.width + "px"; U.hud.style.height = r.height + "px";
    if (U.hud.width !== w || U.hud.height !== h) { U.hud.width = w; U.hud.height = h; }
    const g = U.hud.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, r.width, r.height); return g;
  }
  /** the active curve's handles on screen: [{k, p (screen), end (screen)}] */
  function handles() {
    const st = ST(), sc = st && st.V ? solidCur() : null;
    if (sc) { const H = handlesOf(sc.f, liveH()); return [0, 1].map((k) => ({ k, w: toW(sc.so.fr, H[k]), p: st.V.screen(toW(sc.so.fr, H[k])), end: st.V.screen(toW(sc.so.fr, k ? sc.f.ref.b : sc.f.ref.a)) })); }
    const c = curOf(st && st.M); if (!c || !st.V) return [];
    return [0, 1].map((k) => ({ k, p: st.V.screen(c.h[k]), end: st.V.screen(st.M.v[k ? c.b : c.a]) }));
  }
  function draw() {
    U.raf = 0;
    const g = hudCanvas(); if (!g) return;
    const st = ST(), c = curOf(st && st.M), sc = solidCur();
    if (!c && !sc) { U.active = null; U.solid = null; return; }
    if (sc && liveH()) {                                               // 3.214.0: the curve where it will go while a handle is dragged (built on letting go)
      const H = handlesOf(sc.f, liveH()), A = sc.f.ref.a, B = sc.f.ref.b;
      g.strokeStyle = "#f59e2c"; g.lineWidth = 2; g.setLineDash([6, 4]); g.beginPath();
      for (let i = 0; i <= 32; i++) { const q = st.V.screen(toW(sc.so.fr, bez(A, H[0], H[1], B, i / 32))); if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }
      g.stroke(); g.setLineDash([]);
    }
    for (const h of handles()) {
      if (h.p[2] > 1 || h.end[2] > 1) continue;
      g.strokeStyle = "#2680eb"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(h.end[0], h.end[1]); g.lineTo(h.p[0], h.p[1]); g.stroke();
      g.fillStyle = "#2680eb"; g.fillRect(h.end[0] - 3, h.end[1] - 3, 6, 6);
      g.beginPath(); g.arc(h.p[0], h.p[1], 5.5, 0, Math.PI * 2); g.fillStyle = U.drag && U.drag.k === h.k ? "#f59e2c" : "#ffffff"; g.fill(); g.lineWidth = 2; g.strokeStyle = "#2680eb"; g.stroke();
    }
    U.raf = root.requestAnimationFrame(draw);
  }
  function show(c) { U.active = c ? c.id : null; U.solid = null; if (!U.raf) U.raf = root.requestAnimationFrame(draw); if (!c) { const g = hudCanvas(); if (g) { /* cleared */ } } }
  const mpos = (V, e) => { const r = V.canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function grab(V, e) { const m = mpos(V, e); return handles().find((h) => h.p[2] <= 1 && Math.hypot(h.p[0] - m[0], h.p[1] - m[1]) <= 9) || null; }
  function planeHit(r, n, p) { const den = dot(n, r.d); if (Math.abs(den) < 1e-9) return null; const t = dot(sub(p, r.o), n) / den; return t > 0 ? add(r.o, mul(r.d, t)) : null; }
  /** the pieces of an edge under a pick (its key) -> [a, b] */
  function edgeOf(st, p) { const E = p && p.edge && st.V.edges ? st.V.edges().find((x) => x.key === p.edge) : null; return E ? [E.a, E.b] : null; }
  const rebuild = () => { const st = ST(); if (st && st.V) st.V.rebuild(); };
  function step(label, fn) {
    const st = ST(); if (!st || !st.M) return null;
    const before = P().snapshot(); let r;
    try { r = fn(st.M); } catch (e) { say("⚠ " + (e.message || e)); return null; }
    if (r === false || r == null) return r;
    P().commit(label, before); st.dirty = true; rebuild();
    return r;
  }
  /** 3.214.0: a 🧊 solid's curved edge - its round handles shown (sid, fid = the solid, its edgecurve feature) */
  function showSolid(sid, fid) {
    U.active = null; U.solid = { sid, fid }; if (!U.raf) U.raf = root.requestAnimationFrame(draw);
    const sc = solidCur(); if (sc) say("⌒ " + sc.f.name + " of " + sc.so.name + " - drag a round handle" + (sc.f.how === "plane" ? " (📐 it stays flat in " + (sc.f.fname || "its face") + ")" : " (🌐 anywhere)") + " · right-click the edge for more · Esc hides them");
    return !!sc;
  }
  /** the edge of a solid under a screen point (ppbrep) -> {so, h (its pick), m (the mesh)} | {so, wait} | null */
  function solidEdgeAt(p, at) {
    const st = ST(); if (!st || !st.M || !p || !p.grp || p.grp === st.group || !SO() || !BR() || !at) return null;
    const so = SO().solidByGroup(st.M, p.grp); if (!so) return null;
    const m = SO().meshCached(so), h = BR().under({ clientX: at[0], clientY: at[1] }, so, "edge");
    if (!m) return { so, wait: true };
    return h && h.kind === "edge" ? { so, h, m } : { so, none: true };   // none: on the solid but not on an edge (its face / a hidden triangle line) - no edge menu
  }
  /** 3.214.0: the right-click menu for a 🧊 solid's edge - ⌒ Curve - flat in the <named> face / free 3D; a curved one: ✥ Handles,
      📐 / 🌐, ╱ Make straight */
  function solidMenu(x) {
    const so = x.so, S = SO(), say2 = (t) => say("⌒ " + t);
    if (x.wait) return { head: "🧊 " + so.name, keepSel: true, items: [["⏳ Reading the solid - right-click again", "Its edges are being read", () => say2("reading " + so.name + "'s edges - right-click again in a moment")]] };
    const f = curveFeatAt(so, x.h.pts);
    if (f) {
      const set = (patch, label, msg) => () => { if (S.busy && S.busy()) return; S.featSet(so.id, f.id, patch, label).then((ok) => { if (ok) { showSolid(so.id, f.id); say2(msg); } }); };
      const items = [["✥ Handles", "Show its two round handles - drag them in the view", () => showSolid(so.id, f.id)]];
      (f.fns || []).forEach((F) => { if (!(f.how === "plane" && f.fn && dot(F.n, f.fn) > 0.999)) items.push(["📐 Keep flat in " + F.name, "Its handles kept in the plane of " + F.name + " - that face stays flat, the other one bends to the curve", set({ how: "plane", fn: F.n, fname: F.name }, "curve flat", "the curve stays flat in " + F.name)]); });
      if (f.how === "plane") items.push(["🌐 Free 3D", "The handles go anywhere - both faces on the edge bend to the curve", set({ how: "free" }, "curve free 3D", "🌐 free 3D - drag the handles anywhere")]);
      items.push(["╱ Make straight", "A straight edge again (its ⌒ step taken out of the timeline)", () => { if (S.busy && S.busy()) return; const del = root.PPTimeline && root.PPTimeline.del ? root.PPTimeline.del(so, f.id) : S.now(so.id, (o) => { o.body.features = o.body.features.filter((q) => q.id !== f.id); }, "solid make straight", true); Promise.resolve(del).then((ok) => { if (ok) { U.solid = null; say2("straight again"); } }); }]);
      return { head: "⌒ A curved edge of " + so.name, keepSel: true, items };
    }
    const head = "╱ An edge of " + so.name;
    if (!straightPts(x.h.pts)) return { head, keepSel: true, items: [["⌒ Curve - only a straight edge", "This edge is round already - pick a straight one", () => say2("only a straight edge of a solid can be curved")]] };
    const faces = edgeFaces(x.m, x.h.pts);
    if (faces.length !== 2) return { head, keepSel: true, items: [["⌒ Curve - " + (faces.length < 2 ? "an edge between two faces" : "an edge of two faces only"), "", () => say2("that edge is not between two faces of the solid")]] };
    // 3.216.0 (C3): several straight edges of this solid picked (this one among them) = ONE step curving them all - flat in a face
    // NAMED on every one of them, or free 3D
    const many = (BR().picked ? BR().picked() : []).filter((q) => q.kind === "edge" && q.sid === so.id);
    if (many.length > 1 && many.some((q) => String(q.g) === String(x.h.g))) {
      const all = many.map((q) => ({ pts: q.pts, faces: straightPts(q.pts) ? edgeFaces(x.m, q.pts) : [] }));
      if (all.every((q) => q.faces.length === 2) && !all.some((q) => curveFeatAt(so, q.pts))) {
        const names = all.map((q) => q.faces.map((F) => (F.flat ? faceName(vecW(so.fr, F.n)) : null)).filter(Boolean)), common = commonFlat(names), n = all.length;
        const makeAll = (nm) => () => {
          if (S.busy && S.busy()) return;
          const feats = all.map((q) => { const fi = nm ? q.faces.findIndex((F) => F.flat && faceName(vecW(so.fr, F.n)) === nm) : -1; return curveFeat(q.pts, q.faces, so.fr, !nm, fi); });
          S.curveEdges(so.id, feats).then((ids) => { if (ids && ids.length) { if (BR().clearAuto) BR().clearAuto(); if (S.paint) S.paint(); showSolid(so.id, ids[ids.length - 1]); say2(n + " edges curved in one step - drag a round handle (one edge's; click another curved edge for its own)"); } });
        };
        const items = common.map((nm) => ["⌒ Curve " + n + " edges - flat in " + nm, "Every picked edge a Bézier curve whose handles stay in " + nm + " - one step", makeAll(nm)]);
        items.push(["⌒ Curve " + n + " edges - free 3D", "Every picked edge a Bézier curve whose handles go anywhere - one step", makeAll(null)]);
        return { head: "╱ " + n + " edges of " + so.name, keepSel: true, items };
      }
    }
    const make = (free, fi) => () => {
      if (S.busy && S.busy()) return;
      const feat = curveFeat(x.h.pts, faces, so.fr, free, fi);
      S.curveEdge(so.id, feat).then((fid) => { if (fid) { if (BR().clearAuto) BR().clearAuto(); if (S.paint) S.paint(); showSolid(so.id, fid); } });
    };
    const items = [];
    faces.forEach((F, i) => { if (F.flat) { const nm = faceName(vecW(so.fr, F.n)); items.push(["⌒ Curve - flat in " + nm, "A Bézier curve whose handles stay in " + nm + " - that face stays flat (its outline gets the curve), the other one bends to it", make(false, i)]); } });
    items.push(["⌒ Curve - free 3D", "A Bézier curve whose handles go anywhere - both faces bend to it", make(true, -1)]);
    return { head, keepSel: true, items };
  }
  /** the right-click menu for an edge / a node (ppfacemenu.js asks first) */
  function menuFor(p, at) {
    const st = ST(); if (!st || !st.M || !st.V || !p) return null;
    const se = solidEdgeAt(p, at); if (se) return se.none ? null : solidMenu(se);   // 3.214.0: a 🧊 solid's edge
    if (!p.edge) return null;
    const ab = edgeOf(st, p); if (!ab) return null;
    const M = st.M, grp = st.group || null, sp = st.V.screen(p.point);
    // a node: the pick right by one end of the piece (not a curve's own sample)
    const nd = ab.filter((x) => !isMid(M, x)).map((x) => ({ x, s: st.V.screen(M.v[x]) })).find((q) => Math.hypot(q.s[0] - sp[0], q.s[1] - sp[1]) <= 10);
    if (nd) {
      const vi = nd.x;
      return { head: "◆ A node", items: [
        ["◠ Smooth (Bézier handles)", "The two edges through it curve smoothly through it - their handles in one line (a straight one becomes a curve)", () => {
          const r = step("smooth node", (m) => { const o = smooth(m, vi, grp); if (o.why) { say("◠ " + o.why); return null; } return o; });
          if (r) { show(r.curves[1]); say("◠ smooth - drag a round handle (the other one turns with it) · right-click ◣ Corner frees them"); } }],
        ["◣ Corner", "The handles at this node move on their own", () => { const n = step("corner node", (m) => corner(m, vi) || null); say(n ? "◣ a corner - each handle moves on its own" : "◣ already a corner"); }]] };
    }
    const c = curveAt(M, ab[0], ab[1]);
    if (c) {
      const items = [["✥ Handles", "Show its two round handles - drag them in the view", () => { show(c); say("⌒ drag a round handle" + (c.how === "plane" ? " (📐 it stays in the plane)" : " (🌐 anywhere)")); }]];
      if (c.how === "plane") items.push(["🌐 Free 3D", "The handles go anywhere - a face on this edge can't stay flat, it becomes lines", () => { const r = step("curve free 3D", (m) => { const x = m.cv.find((q) => q.id === c.id); const n = setHow(m, x, "free"); return n === false ? null : { n }; }); if (r) { show(c); say("🌐 free 3D" + (r.n ? " - the face became lines (it can't stay flat)" : "")); } }]);
      else if (c.n && !M.f.some((F) => F.loops.some((l) => l.includes(c.mid[0])))) items.push(["📐 Keep in the plane", "The handles back into the edge's plane and kept there", () => { if (step("curve flat", (m) => setHow(m, m.cv.find((q) => q.id === c.id), "plane") || null)) { show(c); say("📐 the handles stay in the plane"); } }]);
      items.push(["╱ Make straight", "A straight edge again", () => { if (step("make straight", (m) => straighten(m, m.cv.find((q) => q.id === c.id)))) { show(null); say("╱ straight again"); } }]);
      return { head: "⌒ A curved edge", items };
    }
    if (isMid(M, ab[0]) || isMid(M, ab[1])) return null;
    const info = canCurve(M, ab[0], ab[1], grp);
    const head = info.faces && info.faces.length ? "╱ An edge of a face" : "╱ A line";
    if (info.why) return { head, items: [["⌒ Curve - " + info.why, info.why, () => say("⌒ " + info.why)]] };
    const make = (free) => () => {
      const r = step("curve edge", (m) => makeCurve(m, ab[0], ab[1], { grp, free }));
      if (r) { show(r); say("⌒ a curve - drag its round handles" + (free ? " (🌐 anywhere)" : " (📐 they stay in " + info.name + ")") + " · right-click it for more · Esc hides them"); }
    };
    return { head, items: [
      ["⌒ Curve - flat in " + info.name, "A Bézier curve whose handles stay in " + info.name + (info.faces.length ? " - the face stays flat, its outline gets the curve" : ""), make(false)],
      ["⌒ Curve - free 3D", "A Bézier curve whose handles go anywhere" + (info.faces.length ? " - the face can't stay flat, it becomes lines" : ""), make(true)]] };
  }
  function install() {
    const st = ST(); if (!st || !st.V || !st.V.canvas) { root.setTimeout(install, 500); return; }
    const V = st.V;
    if (V.ppCurves) return; V.ppCurves = true;
    const rb = V.rebuild; V.rebuild = function () { try { sync(ST().M); } catch (e) { /* never stop a rebuild */ } return rb.apply(this, arguments); };
    if (root.PPFaceMenu) { const FM = root.PPFaceMenu.state; FM.extra = (FM.extra || []).concat([menuFor]); }
    const cv = V.canvas;
    cv.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      U.down = { x: e.clientX, y: e.clientY };
      const h = U.active != null || U.solid ? grab(V, e) : null; if (!h) return;
      const s = ST(), sc = solidCur();
      if (sc) {                                                         // 3.214.0: a 🧊 solid's curve - its handle dragged on the face's plane (📐) or one facing the view (🌐)
        if (SO().busy && SO().busy()) return;
        e.stopImmediatePropagation(); e.preventDefault();
        U.drag = { solid: true, k: h.k, h: sc.f.h.map((q) => q.slice()), n: sc.f.how === "plane" && sc.f.fn ? vecW(sc.so.fr, sc.f.fn) : norm(V.ray(e).d), p0: h.w, moved: false };
        try { cv.setPointerCapture(e.pointerId); } catch (x) { /* fine */ }
        return;
      }
      const c = curOf(s.M); if (!c) return;
      e.stopImmediatePropagation(); e.preventDefault();
      const r0 = V.ray(e);
      U.drag = { k: h.k, before: P().snapshot(), n: c.how === "plane" && c.n ? c.n : norm(r0.d), p0: c.h[h.k].slice(), moved: false };
      try { cv.setPointerCapture(e.pointerId); } catch (x) { /* fine */ }
    }, true);
    cv.addEventListener("pointermove", (e) => {
      if (!U.drag) return;
      e.stopImmediatePropagation();
      if (U.drag.solid) {
        const sc = solidCur(); if (!sc) { U.drag = null; return; }
        const q = planeHit(V.ray(e), U.drag.n, U.drag.p0); if (!q) return;
        const k = U.drag.k, L = toL(sc.so.fr, q), A = sc.f.ref.a, B = sc.f.ref.b; U.drag.h[k] = clean(sub(L, k ? B : A)); U.drag.moved = true;
        if (e.shiftKey) { const H = handlesOf(sc.f, U.drag.h), o = mirrorHandle(A, B, H[k]); U.drag.h[1 - k] = clean(sub(o, k ? A : B)); }   // 3.216.0: Shift = symmetric
        if (!U.raf) U.raf = root.requestAnimationFrame(draw);
        return;
      }
      const s = ST(), c = curOf(s.M); if (!c) { U.drag = null; return; }
      const q = planeHit(V.ray(e), U.drag.n, U.drag.p0); if (!q) return;
      setHandle(s.M, c, U.drag.k, q); U.drag.moved = true; s.dirty = true;
      if (e.shiftKey) { const k = U.drag.k; c.h[1 - k] = clean(mirrorHandle(s.M.v[c.a], s.M.v[c.b], c.h[k])); resample(s.M, c); }   // 3.216.0: Shift = symmetric (the curve mirrors about its middle)
      V.rebuild();
    }, true);
    const end = (e) => {
      if (!U.drag) {
        // a click on a curved edge shows its handles; a click elsewhere hides them
        if (e.type === "pointerup" && e.button === 0 && U.down && Math.hypot(e.clientX - U.down.x, e.clientY - U.down.y) < 4) {
          const s = ST(), p = V.pick(e, { group: s.group }), ab = p && p.edge ? edgeOf(s, p) : null, c = ab ? curveAt(s.M, ab[0], ab[1]) : null;
          const se = !c ? solidEdgeAt(p, [e.clientX, e.clientY]) : null, sf = se && se.h ? curveFeatAt(se.so, se.h.pts) : null;   // 3.214.0: a click on a solid's curved edge shows its handles
          if (c) show(c); else if (sf) showSolid(se.so.id, sf.id); else if (U.active != null || U.solid) show(null);
        }
        return;
      }
      e.stopImmediatePropagation();
      const d = U.drag; try { cv.releasePointerCapture(e.pointerId); } catch (x) { /* fine */ }
      if (d.solid) {                                                    // 3.214.0: ONE step - the feature's handles changed, built again (refused in words if it can't be)
        const sc = solidCur(); if (!d.moved || !sc) { U.drag = null; if (!U.raf) U.raf = root.requestAnimationFrame(draw); return; }
        U.drag = null; U.pend = d.h;
        SO().featSet(sc.so.id, sc.f.id, { h: d.h }, "solid curve handle").then((ok) => { U.pend = null; if (ok) say("⌒ " + sc.f.name + " changed - ↶ undoes it"); if (!U.raf) U.raf = root.requestAnimationFrame(draw); });
        return;
      }
      U.drag = null;
      if (d.moved) { P().commit("curve handle", d.before); say("⌒ the curve changed - ↶ undoes it"); }
    };
    cv.addEventListener("pointerup", end, true); cv.addEventListener("pointercancel", end, true);
    root.addEventListener("keydown", (e) => { if (e.key === "Escape" && (U.active != null || U.solid) && !U.drag) { show(null); } }, true);
  }
  root.PPCurves = Object.assign({}, pure, { state: U, menuFor, show, showSolid, solidCur, handles, install });
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", install); else root.setTimeout(install, 0);
})(typeof window !== "undefined" ? window : globalThis);
