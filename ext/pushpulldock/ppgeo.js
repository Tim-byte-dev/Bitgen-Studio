/* bitGen Studio — ext/pushpulldock/ppgeo.js (2.619.0): THE PUSH/PULL MODEL - faces, edges, push/pull, offset, split
 * (window.PPGeo / require()).
 *
 * Tim (verbatim): "can we add a final docker, i feel this one will complete bitgen ... looks like a sketchup made for linux"
 * - asked: our own SketchUp-style docker (IngeTrazo is GPL desktop software - none of its code is used here).
 *
 * THE MODEL (Z up, metres - what the file keeps):
 *   {v: [[x, y, z] ...], f: [{id, loops: [[vi ...] outer, [vi ...] hole ...], mat, grp}], e: [{id, a, b, grp}] (lines that
 *    bound no face), g: [{id, name}] (groups), n (the next id)}
 *   A face's outer loop runs counter-clockwise seen from its normal's side, its holes clockwise. Faces SHARE vertices (an
 *   edge shared by two faces = the same two vertex indices), so push/pull knows a face's neighbours.
 *
 *   addFace(M, pts, o)        a closed loop -> a face. Drawn INSIDE a face (same plane) = a face in a hole of it (push it =
 *                             a pocket / a boss); drawn round coplanar faces = they become its holes; on the ground it
 *                             faces up. -> the face (null: too small / not flat)
 *   addEdge(M, a, b, o)       a line; ends on a face's border with its middle inside = the face SPLIT in two
 *   pushPull(M, fid, d)       d metres along the face's normal: a lone face = a solid (its cap + sides); a face whose
 *                             neighbours are all square to it = moved (the sides stretch); else (a face in a hole, a face
 *                             with sloped neighbours) = new sides + the face moved; a pocket that reaches a face on the far
 *                             side = a hole through it. -> {mode, face}
 *   offset(M, fid, d)         a loop d inside the face's border -> a new face in a hole of it (walls, frames, windows)
 *   move / rotateZ / scale(M, vids, ...)   the vertices of what is picked; copyOf(M, sel) duplicates it first
 *   remove(M, sel), group(M, sel, name), explode(M, gid), gc(M) (unused vertices dropped, indices kept tidy)
 *   faceNormal, facePlane, faceArea, loopPts, neighbours, bbox, selVerts, closestOnLine, linesClosest, toOrtho
 * Everything here is pure (Node: scripts/test-pushpull619.js).
 */
(function (root) {
  "use strict";
  const EPS = 1e-6, PEPS = 1e-5;
  const PL = () => root.PPPlanar || null;   // 3.516.0: faces on one plane split / cancel (ppplanar.js; none = as before)
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = (a) => Math.hypot(a[0], a[1], a[2]);
  const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const r9 = (x) => Math.round(x * 1e9) / 1e9;
  const clean = (p) => [r9(+p[0] || 0), r9(+p[1] || 0), r9(+p[2] || 0)];

  function newModel() { return { v: [], f: [], e: [], g: [], n: 1 }; }
  function nextId(M) { return M.n++; }
  /** a vertex at p (an existing one within 1e-5 m is reused) -> its index */
  const near = (v, q) => v && Math.abs(v[0] - q[0]) < PEPS && Math.abs(v[1] - q[1]) < PEPS && Math.abs(v[2] - q[2]) < PEPS;
  const vkey = (q) => Math.round(q[0] * 1e4) + "," + Math.round(q[1] * 1e4) + "," + Math.round(q[2] * 1e4);
  /** a vertex at p (an existing one within 1e-5 m is reused - a hash of 0.1 mm cells, checked; a full look for small models) */
  function vAt(M, p) {
    const q = clean(p), k = vkey(q);
    if (!M._vx) Object.defineProperty(M, "_vx", { value: new Map(), writable: true, enumerable: false, configurable: true });
    const hit = M._vx.get(k); if (hit != null && near(M.v[hit], q)) return hit;
    if (M.v.length < 4000) { for (let i = 0; i < M.v.length; i++) if (near(M.v[i], q)) { M._vx.set(k, i); return i; } }
    else {
      // 3.556.0: past 4000 corners only the table was asked, and gc() empties it after every step - so in a big model a line's end never
      // joined the next line's start (the outline stayed loose lines). The table is filled again first, and the next cells are asked too
      if (!M._vx.full) { M._vx = new Map(); for (let i = M.v.length - 1; i >= 0; i--) M._vx.set(vkey(M.v[i]), i); M._vx.full = true; }
      const at = [0, 1, 2].map((d) => [...new Set([Math.round((q[d] - PEPS) * 1e4), Math.round((q[d] + PEPS) * 1e4)])]);
      for (const a of at[0]) for (const b of at[1]) for (const c of at[2]) { const i = M._vx.get(a + "," + b + "," + c); if (i != null && near(M.v[i], q)) { M._vx.set(k, i); return i; } }
    }
    M.v.push(q); M._vx.set(k, M.v.length - 1); return M.v.length - 1;
  }
  function vNew(M, p) { M.v.push(clean(p)); return M.v.length - 1; }
  /** a face by its number. 3.556.0: a model past 64 faces has an index (a big solid picked = 30 000 looks through 30 000 faces: 25 s) -
   *  each hit is checked, so a list changed since is only looked through again */
  const FIX = new WeakMap();
  function face(M, id) {
    const L = M.f; if (L.length <= 64) return L.find((x) => x.id === id) || null;
    let X = FIX.get(M), i = X && X.L === L ? X.at.get(id) : undefined;
    if (i !== undefined && L[i] && L[i].id === id) return L[i];
    if (X && X.L === L && X.n === L.length && X.last === L[L.length - 1] && i === undefined) return M.n !== X.nx && id >= X.nx ? L.find((x) => x.id === id) || null : null;   // numbers only go up: one older than the index that is not in it is gone
    X = { L, n: L.length, last: L[L.length - 1], nx: +M.n || 0, at: new Map() }; for (let k = L.length - 1; k >= 0; k--) X.at.set(L[k].id, k); FIX.set(M, X);
    i = X.at.get(id); return i === undefined ? null : L[i];
  }
  const loopPts = (M, loop) => loop.map((i) => M.v[i]);
  /** Newell's normal of points (not normalized - its length is twice the area) */
  function newell(P) {
    let x = 0, y = 0, z = 0;
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1]); }
    return [x, y, z];
  }
  function faceNormal(M, F) { return norm(newell(loopPts(M, F.loops[0]))); }
  /** 3.556.0: a needle of a triangle (a solid's round face has a few) turns any way at all with a hair's difference in its corners - black
   *  ticks were drawn along it. What it really faces = the triangle beyond its longest side (not across `k`, the edge that is asked about);
   *  null = no needle, or its own normal agrees with that neighbour (a thin real face). by: edge key -> its faces; c = the crease's cosine */
  function trueNormal(M, by, F, k, c) {
    let n0 = null; const went = new Set();
    for (let step = 0; step < 4; step++) {
      if (F.loops.length !== 1 || F.loops[0].length !== 3) return step ? faceNormal(M, F) : null;
      const L = F.loops[0], E = [0, 1, 2].map((i) => { const a = L[i], b = L[(i + 1) % 3]; return { k: edgeKey(a, b), l: len(sub(M.v[a], M.v[b])) }; }).sort((a, b) => b.l - a.l), n = faceNormal(M, F);
      if (step && dot(n, n0) >= c) return step === 1 ? null : n;
      const wide = len(cross(sub(M.v[L[1]], M.v[L[0]]), sub(M.v[L[2]], M.v[L[0]]))) / (E[0].l || 1);
      if (wide >= 0.05 * E[0].l) return step ? n : null;
      n0 = n; went.add(F); const e = E.find((x) => x.k !== k), nb = (by.get(e.k) || []).filter((x) => x !== F && !went.has(x) && x.grp === F.grp);
      if (nb.length !== 1) return step ? n : null;
      k = e.k; F = nb[0];
    }
    return null;
  }
  function facePlane(M, F) { const n = faceNormal(M, F), p = M.v[F.loops[0][0]]; return { n, d: dot(n, p), p }; }
  function loopArea(P) { return len(newell(P)) / 2; }
  function faceArea(M, F) { let a = loopArea(loopPts(M, F.loops[0])); for (let k = 1; k < F.loops.length; k++) a -= loopArea(loopPts(M, F.loops[k])); return a; }
  /** a plane's 2D axes (u, w) - the face drawn flat */
  function basis(n) {
    const a = Math.abs(n[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    const u = norm(cross(a, n)), w = cross(n, u);
    return { u, w };
  }
  const to2 = (p, o, B) => { const d = sub(p, o); return [dot(d, B.u), dot(d, B.w)]; };
  function inPoly2(pt, poly) {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }
  function onSeg2(pt, a, b, eps) {
    const ab = [b[0] - a[0], b[1] - a[1]], ap = [pt[0] - a[0], pt[1] - a[1]], L = ab[0] * ab[0] + ab[1] * ab[1];
    if (L < 1e-18) return Math.hypot(ap[0], ap[1]) < eps;
    const t = (ap[0] * ab[0] + ap[1] * ab[1]) / L; if (t < -1e-9 || t > 1 + 1e-9) return false;
    return Math.hypot(ap[0] - ab[0] * t, ap[1] - ab[1] * t) < eps;
  }
  const onBorder2 = (pt, poly) => poly.some((a, i) => onSeg2(pt, a, poly[(i + 1) % poly.length], 1e-6));
  /** strictly inside (not on the border) */
  const inside2 = (pt, poly) => !onBorder2(pt, poly) && inPoly2(pt, poly);
  function coplanar(M, F, pts) {
    const P = facePlane(M, F);
    return pts.every((p) => Math.abs(dot(P.n, p) - P.d) < 1e-6);
  }
  const sameGroup = (a, b) => (a || null) === (b || null);
  const edgeKey = (a, b) => (a < b ? a + "_" + b : b + "_" + a);
  function loopEdges(loop) { return loop.map((a, i) => [a, loop[(i + 1) % loop.length]]); }
  function faceEdgeKeys(F) { const s = new Set(); F.loops.forEach((l) => loopEdges(l).forEach(([a, b]) => s.add(edgeKey(a, b)))); return s; }
  /** faces sharing an edge with F */
  function neighbours(M, F) {
    const keys = faceEdgeKeys(F);
    return M.f.filter((G) => G !== F && G.loops.some((l) => loopEdges(l).some(([a, b]) => keys.has(edgeKey(a, b)))));
  }
  const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
  /** faces sitting in F's holes (their outer loop = one of F's holes) */
  function innerFaces(M, F) { return M.f.filter((G) => G !== F && F.loops.slice(1).some((h) => sameSet(h, G.loops[0]))); }
  /** the face whose hole F fills */
  function hostOf(M, F) { return M.f.find((H) => H !== F && H.loops.slice(1).some((h) => sameSet(h, F.loops[0]))) || null; }

  /* ---------------- building */
  function addFace(M, pts, o) {
    const opt = o || {};
    let P = pts.map(clean);
    for (let i = P.length - 1; i > 0; i--) if (len(sub(P[i], P[i - 1])) < PEPS) P.splice(i, 1);
    if (P.length > 2 && len(sub(P[0], P[P.length - 1])) < PEPS) P.pop();
    if (P.length < 3) return null;
    let nn = newell(P); if (len(nn) / 2 < 1e-9) return null;
    let n = norm(nn);
    const pl = dot(n, P[0]);
    if (P.some((p) => Math.abs(dot(n, p) - pl) > 1e-5)) return null;              // not flat
    // the host: a coplanar face (same group) this loop sits strictly inside
    const exact = PL() && root.polygonClipping;                            // 3.516.0: a face with holes is ppplanar.js's (the new shape may go round one)
    const host = M.f.find((F) => sameGroup(F.grp, opt.grp) && !(exact && F.loops.length > 1) && coplanar(M, F, P) && (() => {
      const H = facePlane(M, F), B = basis(H.n), o2 = H.p, outer = loopPts(M, F.loops[0]).map((q) => to2(q, o2, B));
      const holes = F.loops.slice(1).map((l) => loopPts(M, l).map((q) => to2(q, o2, B)));
      const mine = P.map((q) => to2(q, o2, B));
      return mine.every((q) => inside2(q, outer) && !holes.some((h) => inPoly2(q, h)));
    })());
    if (host) { const hn = faceNormal(M, host); if (dot(hn, n) < 0) { P.reverse(); n = mul(n, -1); } }
    else if (Math.abs(n[2]) > 1 - 1e-9 && Math.abs(P[0][2]) < 1e-9 && n[2] < 0 && !opt.keepWinding) { P.reverse(); n = mul(n, -1); }   // on the ground: up
    else if (opt.face && dot(opt.face, n) < 0) { P.reverse(); n = mul(n, -1); }   // 3.557.0: on a solid's face: it looks the way that face does, whichever corner it was started at (⬆ Extrude went INTO the solid)
    const loop = P.map((p) => vAt(M, p));
    const F = { id: nextId(M), loops: [loop], mat: opt.mat != null ? opt.mat : host ? host.mat : null, grp: opt.grp || null };
    // 3.516.0: a shape over (part of) a face, touching its edge, round several - the faces under it are split along it
    if (!host && PL() && root.polygonClipping) {
      M.f.push(F); const N = PL().draw(M, F) || F, ks = faceEdgeKeys(N), pts = P;
      // 3.557.0: + every loose piece that lies along the drawn outline: where it crossed another shape the faces were cut there, and the lines it was drawn with stayed behind
      const on = (q, a, b) => { const d = sub(b, a), l2 = dot(d, d) || 1, t = dot(sub(q, a), d) / l2; return t > -1e-6 && t < 1 + 1e-6 && len(sub(q, add(a, mul(d, t)))) < 2e-5; };
      M.e = M.e.filter((E) => { if (ks.has(edgeKey(E.a, E.b))) return false; if (!sameGroup(E.grp, F.grp)) return true; const x = M.v[E.a], y = M.v[E.b]; return !pts.some((a, i) => { const b = pts[(i + 1) % pts.length]; return on(x, a, b) && on(y, a, b); }); }); return N;
    }
    // coplanar faces of the group inside this loop -> its holes
    if (!host) {
      const B = basis(n), o2 = P[0], mine = P.map((q) => to2(q, o2, B));
      M.f.forEach((G) => {
        if (!sameGroup(G.grp, F.grp) || !coplanar(M, G, P)) return;
        const g2 = loopPts(M, G.loops[0]).map((q) => to2(q, o2, B));
        if (g2.every((q) => inside2(q, mine))) F.loops.push(G.loops[0].slice().reverse());
      });
    }
    if (host) host.loops.push(loop.slice().reverse());
    M.f.push(F);
    // its border lines replace stray lines that ran there
    const keys = faceEdgeKeys(F); M.e = M.e.filter((E) => !keys.has(edgeKey(E.a, E.b)));
    return F;
  }
  /** a vertex on a face border / a line at p (inserted into every loop + line that runs through it) -> its index */
  function insertOnEdge(M, p) {
    const q = clean(p), at = vAt(M, q);
    const onAB = (a, b) => { if (a === at || b === at) return false; const A = M.v[a], Bv = M.v[b], ab = sub(Bv, A), ap = sub(q, A), L = dot(ab, ab); if (L < 1e-18) return false;
      const t = dot(ap, ab) / L; if (t <= 1e-9 || t >= 1 - 1e-9) return false; return len(sub(ap, mul(ab, t))) < 1e-6; };
    M.f.forEach((F) => F.loops.forEach((l) => { for (let k = 0; k < l.length; k++) { const a = l[k], b = l[(k + 1) % l.length]; if (onAB(a, b)) { l.splice(k + 1, 0, at); k++; } } }));
    const more = [];
    M.e.forEach((E) => { if (onAB(E.a, E.b)) { more.push({ id: nextId(M), a: at, b: E.b, grp: E.grp || null }); E.b = at; } });
    M.e.push(...more);
    return at;
  }
  function addEdge(M, a, b, o) {
    const opt = o || {}, A = clean(a), Bp = clean(b);
    if (len(sub(A, Bp)) < PEPS) return null;
    // a split: both ends on one face's outer border, its middle inside, nothing of the border crossed
    for (const F of M.f) {
      if (!sameGroup(F.grp, opt.grp) || !coplanar(M, F, [A, Bp])) continue;
      const H = facePlane(M, F), Bs = basis(H.n), o2 = H.p, outer = loopPts(M, F.loops[0]).map((q) => to2(q, o2, Bs));
      const a2 = to2(A, o2, Bs), b2 = to2(Bp, o2, Bs), m2 = [(a2[0] + b2[0]) / 2, (a2[1] + b2[1]) / 2];
      if (!onBorder2(a2, outer) || !onBorder2(b2, outer) || !inside2(m2, outer)) continue;
      if (F.loops.slice(1).some((h) => inPoly2(m2, loopPts(M, h).map((q) => to2(q, o2, Bs))))) continue;
      const crosses = outer.some((p, i) => { const q = outer[(i + 1) % outer.length]; return segX(a2, b2, p, q); });
      if (crosses) continue;
      const ia = insertOnEdge(M, A), ib = insertOnEdge(M, Bp);
      const L = F.loops[0], i = L.indexOf(ia), j = L.indexOf(ib);
      if (i < 0 || j < 0 || i === j) continue;
      const one = [], two = [];
      for (let k = i; ; k = (k + 1) % L.length) { one.push(L[k]); if (k === j) break; }
      for (let k = j; ; k = (k + 1) % L.length) { two.push(L[k]); if (k === i) break; }
      if (one.length < 3 || two.length < 3) continue;
      const holes = F.loops.slice(1);
      const G = { id: nextId(M), loops: [two], mat: F.mat, grp: F.grp };
      F.loops = [one];
      const two2 = two.map((x) => to2(M.v[x], o2, Bs));
      holes.forEach((h) => { const c = to2(M.v[h[0]], o2, Bs); (inPoly2(c, two2) ? G : F).loops.push(h); });
      M.f.push(G);
      return { split: [F.id, G.id] };
    }
    const ia = vAt(M, A), ib = vAt(M, Bp);
    if (M.e.some((E) => edgeKey(E.a, E.b) === edgeKey(ia, ib))) return null;
    if (M.f.some((F) => faceEdgeKeys(F).has(edgeKey(ia, ib)))) return null;
    const E = { id: nextId(M), a: ia, b: ib, grp: opt.grp || null };
    M.e.push(E); return { edge: E.id };
  }
  /** do segments a-b and p-q cross at a point inside both (touching ends do not count) */
  function segX(a, b, p, q) {
    const d = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]);
    const d1 = d(p, q, a), d2 = d(p, q, b), d3 = d(a, b, p), d4 = d(a, b, q);
    return ((d1 > 1e-9 && d2 < -1e-9) || (d1 < -1e-9 && d2 > 1e-9)) && ((d3 > 1e-9 && d4 < -1e-9) || (d3 < -1e-9 && d4 > 1e-9));
  }

  /* ---------------- push / pull */
  function pushPull(M, fid, dist) {
    const F = face(M, fid); if (!F) throw new Error("no such face");
    let d = +dist; if (!Number.isFinite(d) || Math.abs(d) < 1e-6) return { mode: "none", face: F.id };
    const n = faceNormal(M, F);
    const inner = innerFaces(M, F);
    const vs = new Set(); F.loops.forEach((l) => l.forEach((i) => vs.add(i)));
    const others = M.f.filter((G) => G !== F && !inner.includes(G) && G.loops.some((l) => l.some((i) => vs.has(i))));
    const host = hostOf(M, F);
    let lone = !others.length && !host;
    // 3.516.0: a cut ends at the far side (it came out of it inside out); a plain box may be pushed past its other end
    const plain = PL() ? PL().prism(M, F, n) : false; if (PL() && !lone && !plain) d = PL().limit(M, F, n, d);
    const square = !host && others.length && others.every((G) => Math.abs(dot(faceNormal(M, G), n)) < 1e-6) && (!PL() || plain || PL().clear(M, F, n, d));
    // 3.516.0: a face with a border of its own (a floor beside a box, one of two floors side by side) is no solid's side: it stays as the bottom
    if (!lone && !host && !square && PL()) { const ks = new Set(); others.forEach((H) => faceEdgeKeys(H).forEach((k) => ks.add(k))); if (loopEdges(F.loops[0]).some(([a, b]) => !ks.has(edgeKey(a, b)))) lone = true; }
    const off = mul(n, d);
    if (square) {                                            // the sides stretch
      // 3.516.0: a face in its hole (⧈ Offset, a shape drawn on it) stays where it is - the ring alone moves, with new sides round the hole
      const sides = [];
      inner.forEach((I) => {
        const low = new Map(); I.loops[0].forEach((i) => low.set(i, vNew(M, M.v[i])));
        const h = F.loops.slice(1).find((l) => sameSet(l, I.loops[0])); if (h) loopEdges(h).forEach(([a, b]) => sides.push({ id: nextId(M), loops: [[low.get(a), low.get(b), b, a]], mat: F.mat, grp: F.grp }));
        I.loops = [I.loops[0].map((i) => low.get(i))].concat(I.loops.slice(1));
      });
      M.f.push(...sides);
      vs.forEach((i) => { M.v[i] = clean(add(M.v[i], off)); });
      const th = PL() && root.polygonClipping ? null : through(M, F); if (th && !PL()) return { mode: "through", face: th.id };
      const end = settled(M, [F].concat(sides), others); if (th || end.gone) return { mode: "through", face: (end.face || th || F).id };
      return { mode: "move", face: F.id };
    }
    const map = new Map();
    vs.forEach((i) => map.set(i, vNew(M, add(M.v[i], off))));
    const sides = [];
    F.loops.forEach((l) => loopEdges(l).forEach(([a, b]) => {
      const q = [a, b, map.get(b), map.get(a)];
      sides.push({ id: nextId(M), loops: [lone && d < 0 ? q.slice().reverse() : q], mat: F.mat, grp: F.grp });
    }));
    const top = { id: nextId(M), loops: F.loops.map((l) => l.map((i) => map.get(i))), mat: F.mat, grp: F.grp };
    // the faces in its holes stay where they are (a ring pulled up into walls keeps the floor - 3.516.0: on a solid too)
    if (lone) {
      if (d > 0) F.loops = F.loops.map((l) => l.slice().reverse());        // the bottom faces down
      else top.loops = top.loops.map((l) => l.slice().reverse());
    } else M.f.splice(M.f.indexOf(F), 1);
    M.f.push(...sides, top);
    if (lone && others.length) settled(M, [top].concat(sides), []);
    if (!lone) { const th = PL() && root.polygonClipping ? null : through(M, top, sides), end = settled(M, [top].concat(sides), []); if (th || end.gone) return { mode: "through", face: (end.face || th || top).id }; }
    return { mode: lone ? "solid" : "extrude", face: top.id };
  }
  /** 3.516.0: after a push - faces back to back on one plane cancel, faces without a size go, a solid pushed through itself is turned the
   *  right way out. list[0] = the pushed face -> {gone (it went, or lost some of its room), face (one still there)} */
  function settled(M, list, round) {
    if (!PL()) return { gone: false, face: null };
    const T = list[0], had = M.f.includes(T), r = PL().settle(M, list); PL().tidy(M, list.concat(round));
    const H = r.lost.get(T) || null;
    return { gone: !had || !!H || !M.f.includes(T), face: H && M.f.includes(H) ? H : M.f.includes(T) ? T : null };
  }
  /** a pushed face T now lying on a face G that faces the other way (the far side of the solid), inside it: T goes and
   *  G gets a hole there - a hole through. The same outline as G: both go (the solid is open there) -> G | null */
  function through(M, T, skip) {
    const tp = facePlane(M, T), t2 = loopPts(M, T.loops[0]);
    for (const G of M.f) {
      if (G === T || (skip && skip.includes(G)) || !sameGroup(G.grp, T.grp) || !coplanar(M, G, t2)) continue;
      const H = facePlane(M, G); if (dot(H.n, tp.n) > -1 + 1e-9) continue;
      const B = basis(H.n), outer = loopPts(M, G.loops[0]).map((q) => to2(q, H.p, B)), mine = t2.map((q) => to2(q, H.p, B));
      if (mine.every((q) => inside2(q, outer))) {
        G.loops.push(T.loops[0].slice());
        const L = G.loops[G.loops.length - 1]; if (dot(norm(newell(loopPts(M, L))), H.n) > 0) L.reverse();
        M.f.splice(M.f.indexOf(T), 1);
        return G;
      }
      if (mine.length === outer.length && mine.every((q) => onBorder2(q, outer))) { M.f.splice(M.f.indexOf(T), 1); M.f.splice(M.f.indexOf(G), 1); return G; }
    }
    return null;
  }

  /* ---------------- offset */
  function offsetLoop2(P, d) {
    const n = P.length, out = [];
    let area = 0; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
    const s = area >= 0 ? 1 : -1;                                       // inward = left of a counter-clockwise edge
    const lines = P.map((a, i) => { const b = P[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * s, ny = dx / l * s;
      return { p: [a[0] + nx * d, a[1] + ny * d], dir: [dx / l, dy / l] }; });
    for (let i = 0; i < n; i++) {
      const L1 = lines[(i - 1 + n) % n], L2 = lines[i];
      const den = L1.dir[0] * L2.dir[1] - L1.dir[1] * L2.dir[0];
      if (Math.abs(den) < 1e-9) { out.push(L2.p); continue; }
      const t = ((L2.p[0] - L1.p[0]) * L2.dir[1] - (L2.p[1] - L1.p[1]) * L2.dir[0]) / den;
      out.push([L1.p[0] + L1.dir[0] * t, L1.p[1] + L1.dir[1] * t]);
    }
    return out;
  }
  function offset(M, fid, dist) {
    const F = face(M, fid); if (!F) throw new Error("no such face");
    const d = +dist; if (!(d > 1e-6)) throw new Error("the offset is a distance inside the face (more than 0)");
    const H = facePlane(M, F), B = basis(H.n), o = H.p, outer = loopPts(M, F.loops[0]).map((q) => to2(q, o, B));
    const inn = offsetLoop2(outer, d);
    const sa = (P) => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
    const flipped = inn.some((q, i) => { const a = outer[i], b = outer[(i + 1) % outer.length], c = inn[(i + 1) % inn.length]; return (b[0] - a[0]) * (c[0] - q[0]) + (b[1] - a[1]) * (c[1] - q[1]) <= 1e-12; });
    if (flipped || Math.sign(sa(inn)) !== Math.sign(sa(outer)) || !inn.every((q) => inside2(q, outer))) throw new Error("that offset does not fit inside the face");
    const holes = F.loops.slice(1).map((l) => loopPts(M, l).map((q) => to2(q, o, B)));
    if (holes.some((h) => h.some((q) => !inside2(q, inn)))) throw new Error("the face's holes are in the way of that offset");
    const pts = inn.map((q) => add(o, add(mul(B.u, q[0]), mul(B.w, q[1]))));
    const G = addFace(M, pts, { grp: F.grp, mat: F.mat });
    if (!G) throw new Error("that offset leaves no face");
    // the holes that were in F are inside G now
    if (F.loops.length > 2) { const moved = F.loops.slice(1, -1); F.loops = [F.loops[0], F.loops[F.loops.length - 1]]; G.loops.push(...moved); }
    return { face: G.id };
  }

  /* ---------------- picking, transforms */
  /** the vertices of a selection {f: [ids], e: [ids]} */
  function selVerts(M, sel) {
    const s = new Set();
    (sel.f || []).forEach((id) => { const F = face(M, id); if (F) F.loops.forEach((l) => l.forEach((i) => s.add(i))); });
    (sel.e || []).forEach((id) => { const E = M.e.find((x) => x.id === id); if (E) { s.add(E.a); s.add(E.b); } });
    return [...s];
  }
  function move(M, vids, t) { vids.forEach((i) => { M.v[i] = clean(add(M.v[i], t)); }); }
  /** 3.557.0: turned deg (right-handed) round the world axis k (0 = X red, 1 = Y green, 2 = Z blue) through c - rotateZ was all there was: nothing could be tilted */
  function turnPt(p, c, k, deg) {
    const a = deg * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a);
    if (Array.isArray(k)) { const n = norm(k), d = sub(p, c), x = cross(n, d), h = dot(n, d) * (1 - cs); return add(c, [0, 1, 2].map((q) => d[q] * cs + x[q] * sn + n[q] * h)); }   // ◿ Tilt: round a hinge, any way it lies
    const i = (k + 1) % 3, j = (k + 2) % 3, x = p[i] - c[i], y = p[j] - c[j], q = p.slice(); q[i] = c[i] + x * cs - y * sn; q[j] = c[j] + x * sn + y * cs; return q;
  }
  function rotate(M, vids, c, k, deg) { vids.forEach((i) => { M.v[i] = clean(turnPt(M.v[i], c, k, deg)); }); }
  function rotateZ(M, vids, c, deg) {
    const a = deg * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a);
    vids.forEach((i) => { const p = sub(M.v[i], c); M.v[i] = clean([c[0] + p[0] * cs - p[1] * sn, c[1] + p[0] * sn + p[1] * cs, c[2] + p[2]]); });
  }
  function scale(M, vids, c, k) { vids.forEach((i) => { M.v[i] = clean(add(c, mul(sub(M.v[i], c), k))); }); }
  /** a copy of the selection (new vertices, the same groups) -> the copy's selection */
  /** open = the group being edited inside (its parts stay in it) */
  function copyOf(M, sel, open) {
    // 3.556.0: a whole group / 🧊 solid copied is a group / a solid of its own (its triangles went into the first one's group - they were
    // gone at its next change); a part of one stays in it
    const all = new Map(), got = new Map(), up = (m, k) => m.set(k, (m.get(k) || 0) + 1), own = new Map(), nid = new Map();
    const fset = new Set(sel.f || []), eset = new Set(sel.e || []);
    M.f.forEach((F) => { if (F.grp && F.grp !== open) { up(all, F.grp); if (fset.has(F.id)) up(got, F.grp); } });
    M.e.forEach((E) => { if (E.grp && E.grp !== open) { up(all, E.grp); if (eset.has(E.id)) up(got, E.grp); } });
    got.forEach((n, gid) => {
      const rec = M.g.find((x) => x.id === gid); if (n !== all.get(gid) || !rec) return;
      const base = String(rec.name || "Group").replace(/ \d+$/, ""), names = new Set(M.g.map((x) => x.name)); let k = 2; while (names.has(base + " " + k)) k++;
      const g2 = Object.assign(JSON.parse(JSON.stringify(rec)), { id: nextId(M), name: (base + " " + k).slice(0, 60) }), so = rec.solid ? (M.solids || []).find((s) => s.id === rec.solid) : null;
      if (rec.solid && !so) delete g2.solid;
      if (so) { const s2 = Object.assign(JSON.parse(JSON.stringify(so)), { id: nextId(M), gid: g2.id, name: g2.name }); delete s2.link; delete s2.linkSig; g2.solid = s2.id; M.solids.push(s2); own.set(gid, { g: g2, so: s2 }); } else own.set(gid, { g: g2 });
      M.g.push(g2);
    });
    const map = new Map(), nv = (i) => { if (!map.has(i)) map.set(i, vNew(M, M.v[i])); return map.get(i); };
    const out = { f: [], e: [] };
    (sel.f || []).forEach((id) => { const F = face(M, id); if (!F) return; const G = { id: nextId(M), loops: F.loops.map((l) => l.map(nv)), mat: F.mat, grp: own.has(F.grp) ? own.get(F.grp).g.id : F.grp }; if (F.circ) G.circ = F.circ; if (Number.isInteger(F.t)) G.t = F.t; if (Number.isInteger(F.s)) G.s = F.s; nid.set(F.id, G.id); M.f.push(G); out.f.push(G.id); });   // 3.556.0: a copied circle is a circle (its Segments, a true round solid)
    const made = [];
    (sel.e || []).forEach((id) => { const E = M.e.find((x) => x.id === id); if (!E) return; const N = { id: nextId(M), a: nv(E.a), b: nv(E.b), grp: own.has(E.grp) ? own.get(E.grp).g.id : E.grp }; M.e.push(N); made.push([N, E.cv]); out.e.push(N.id); });
    // 3.556.0: the ⌒ curves in it are copied as curves (the copy's outline was 16 straight pieces each - a loft of the two was refused or crooked)
    (M.cv || []).slice().forEach((c) => {
      const a = map.get(c.a), b = map.get(c.b), mid = c.mid.map((i) => map.get(i)); if (a == null || b == null || mid.some((i) => i == null)) return;
      const N = Object.assign({}, c, { id: nextId(M), a, b, mid, h: c.h.map((q) => q.slice()), pa: c.pa.slice(), pb: c.pb.slice() }, c.n ? { n: c.n.slice() } : {}, c.sm ? { sm: c.sm.slice() } : {});
      M.cv.push(N); made.forEach(([E, cv]) => { if (cv === c.id) E.cv = N.id; });
    });
    own.forEach((o) => { if (o.so && o.so.an && nid.has(o.so.an.f)) o.so.an.f = nid.get(o.so.an.f); });   // the copy's own anchor triangle: it follows its Move / Scale
    return out;
  }
  function remove(M, sel) {
    const fs = new Set(sel.f || []), es = new Set(sel.e || []);
    // a line erased that borders faces takes them with it
    const gone = new Set(M.e.filter((E) => es.has(E.id)).map((E) => edgeKey(E.a, E.b)));
    (sel.edgeKeys || []).forEach((k) => gone.add(k));
    M.f.forEach((F) => { if (gone.size && [...faceEdgeKeys(F)].some((k) => gone.has(k))) fs.add(F.id); });
    M.f = M.f.filter((F) => !fs.has(F.id));
    M.e = M.e.filter((E) => !es.has(E.id) && !gone.has(edgeKey(E.a, E.b)));
    gc(M);
    return fs.size + es.size;
  }
  function group(M, sel, name) {
    const id = nextId(M); M.g.push({ id, name: String(name || "Group " + (M.g.length + 1)).slice(0, 60) });
    (sel.f || []).forEach((x) => { const F = face(M, x); if (F) F.grp = id; });
    (sel.e || []).forEach((x) => { const E = M.e.find((y) => y.id === x); if (E) E.grp = id; });
    return id;
  }
  /** 2.986.0: the parts of a set of faces -> [{name, f [ids]}] - by the faces' own names (nm - an imported model's meshes)
   *  when there are 2+, else by loose pieces (faces sharing a vertex, through any chain, are one piece) */
  function partsOf(M, fids) {
    const F = [...new Set(fids || [])].map((x) => face(M, x)).filter(Boolean); if (!F.length) return { by: "", parts: [] };
    const names = new Set(F.map((x) => x.nm || ""));
    if (names.size >= 2) { const by = new Map(); F.forEach((x) => { const k = x.nm || ""; if (!by.has(k)) by.set(k, []); by.get(k).push(x.id); }); return { by: "name", parts: [...by].map(([name, f]) => ({ name, f })) }; }
    const up = new Map(), find = (a) => { while (up.get(a) !== a) { up.set(a, up.get(up.get(a))); a = up.get(a); } return a; };
    F.forEach((x) => x.loops.forEach((l) => l.forEach((i) => { if (!up.has(i)) up.set(i, i); })));
    F.forEach((x) => { const vs = [].concat(...x.loops); for (let k = 1; k < vs.length; k++) { const a = find(vs[0]), b = find(vs[k]); if (a !== b) up.set(a, b); } });
    const by = new Map(); F.forEach((x) => { const k = find(x.loops[0][0]); if (!by.has(k)) by.set(k, []); by.get(k).push(x.id); });
    return { by: "piece", parts: [...by.values()].map((f) => ({ name: "", f })) };
  }
  /** 2.986.0: ✂ Separate - every group the faces belong to (all its faces) - or the loose faces themselves - becomes a group
   *  per part, named "<group> · <part>" / "<group> 1..n"; the group's edges go with the part holding both ends. The old
   *  group goes. -> {made [group ids], by "name" | "piece", why} */
  function separate(M, fids) {
    const F = [...new Set(fids || [])].map((x) => face(M, x)).filter(Boolean);
    if (!F.length) return { made: [], why: "pick a group (or some faces) first" };
    const sets = new Map();                                                   // group id (0 = loose) -> its face ids
    F.forEach((x) => { const g = x.grp || 0; if (!sets.has(g)) sets.set(g, g ? M.f.filter((y) => y.grp === g).map((y) => y.id) : []); if (!g) sets.get(0).push(x.id); });
    const made = []; let by = "", one = 0;
    for (const [g, ids] of sets) {
      const P = partsOf(M, ids); if (P.parts.length < 2) { one++; continue; }
      by = by || P.by;
      const rec = g ? M.g.find((x) => x.id === g) : null, base = rec ? rec.name : "Part";
      const mine = [];
      P.parts.forEach((p, i) => {
        const vs = new Set(); p.f.forEach((id) => face(M, id).loops.forEach((l) => l.forEach((v) => vs.add(v))));
        const ed = g ? M.e.filter((E) => E.grp === g && vs.has(E.a) && vs.has(E.b)).map((E) => E.id) : [];
        const nid = group(M, { f: p.f, e: ed }, (base + (p.name ? " · " + p.name : " " + (i + 1))).slice(0, 60));
        if (rec && rec.soft) M.g.find((x) => x.id === nid).soft = true;
        made.push(nid); mine.push({ nid, vs: [...vs] });
      });
      // the group's other edges (drawn on a face, ends of their own) go with the nearest part
      if (g) M.e.filter((E) => E.grp === g).forEach((E) => {
        const m = mul(add(M.v[E.a], M.v[E.b]), 0.5); let best = mine[0].nid, bd = Infinity;
        mine.forEach((q) => q.vs.forEach((v) => { const d = len(sub(M.v[v], m)); if (d < bd) { bd = d; best = q.nid; } }));
        E.grp = best;
      });
      if (g) M.g = M.g.filter((x) => x.id !== g || M.f.some((y) => y.grp === g) || M.e.some((y) => y.grp === g));
    }
    return { made, by, why: made.length ? "" : one ? "it is one piece already - nothing to separate" : "nothing to separate" };
  }
  function explode(M, gid) { M.f.forEach((F) => { if (F.grp === gid) F.grp = null; }); M.e.forEach((E) => { if (E.grp === gid) E.grp = null; }); M.g = M.g.filter((g) => g.id !== gid); }
  /** unused vertices dropped (indices renumbered); empty groups dropped */
  function gc(M) {
    const used = new Set(); M.f.forEach((F) => F.loops.forEach((l) => l.forEach((i) => used.add(i)))); M.e.forEach((E) => { used.add(E.a); used.add(E.b); });
    const map = new Map(), v = [];
    M.v.forEach((p, i) => { if (used.has(i)) { map.set(i, v.length); v.push(p); } });
    M.v = v; if (M._vx) M._vx = new Map();
    M.f.forEach((F) => { F.loops = F.loops.map((l) => l.map((i) => map.get(i))); });
    M.e.forEach((E) => { E.a = map.get(E.a); E.b = map.get(E.b); });
    // 3.211.0: ⌒ curved edges (ppcurves.js) follow the new indices - one that lost a vertex goes
    if (Array.isArray(M.cv)) M.cv = M.cv.filter((c) => { const a = map.get(c.a), b = map.get(c.b), mid = c.mid.map((i) => map.get(i)); if (a == null || b == null || mid.some((i) => i == null)) return false; c.a = a; c.b = b; c.mid = mid; return true; });
    const g = new Set(); M.f.forEach((F) => F.grp && g.add(F.grp)); M.e.forEach((E) => E.grp && g.add(E.grp));
    M.g = M.g.filter((x) => g.has(x.id));
    return M;
  }
  function bbox(M, vids) {
    const ids = vids || M.v.map((_, i) => i);
    if (!ids.length) return null;
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    ids.forEach((i) => { const p = M.v[i]; for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], p[k]); mx[k] = Math.max(mx[k], p[k]); } });
    return { min: mn, max: mx, center: mul(add(mn, mx), 0.5), size: sub(mx, mn) };
  }
  /** the point on the line (p, dir) closest to point q */
  function closestOnLine(p, dir, q) { const d = norm(dir); return add(p, mul(d, dot(sub(q, p), d))); }
  /** the point on line 1 (p1, d1) closest to line 2 (p2, d2) - push/pull's distance from the mouse ray */
  function linesClosest(p1, d1, p2, d2) {
    const a = dot(d1, d1), b = dot(d1, d2), c = dot(d2, d2), w = sub(p1, p2), d = dot(d1, w), e = dot(d2, w), den = a * c - b * b;
    const t = Math.abs(den) < 1e-12 ? 0 : (b * e - c * d) / den;
    return { point: add(p1, mul(d1, t)), t };
  }
  /** a rectangle's 4 corners from two opposite corners on a plane (n) - on the ground: axis-aligned */
  /** 3.180.0: a face drawn by ◯ Circle / ⬠ Polygon that is still a regular polygon -> {kind, c, r, n, sides, start, free}
   *  (free: nothing else is built on it - its corners are its own, or only the hole it made in the face it was drawn on) */
  function circleOf(M, F) {
    if (!F || (F.circ !== "circle" && F.circ !== "polygon") || F.loops.length !== 1) return null;
    const P = loopPts(M, F.loops[0]), k = P.length; if (k < 3) return null;
    const c = mul(P.reduce((s, p) => add(s, p), [0, 0, 0]), 1 / k), r = len(sub(P[0], c)); if (r < 1e-9) return null;
    if (P.some((p) => Math.abs(len(sub(p, c)) - r) > 1e-6 * (1 + r))) return null;
    for (let i = 0; i < k; i++) if (Math.abs(len(sub(P[(i + 1) % k], P[i])) - len(sub(P[1], P[0]))) > 1e-6 * (1 + r)) return null;
    const n = faceNormal(M, F), B = basis(n), d = sub(P[0], c), start = Math.atan2(dot(d, B.w), dot(d, B.u));
    const mine = new Set(F.loops[0]), key = [...mine].sort((x, y) => x - y).join(",");
    const free = !M.f.some((G) => G !== F && G.loops.some((l) => l.some((i) => mine.has(i)) && [...new Set(l)].sort((x, y) => x - y).join(",") !== key))
      && !M.e.some((E) => mine.has(E.a) || mine.has(E.b));
    return { kind: F.circ, c, r, n, sides: k, start, free };
  }
  /** 3.180.0: the circle / polygon redrawn with other segments / radius (same centre, plane, first corner's direction) ->
   *  the new face | null (built on - push/pulled, lines drawn to it - or the new one would not fit) */
  function recircle(M, fid, sides, r) {
    const F = face(M, fid), C = circleOf(M, F); if (!C || !C.free) return null;
    const k = Math.max(3, Math.min(360, Math.round(+sides || C.sides))), R = +r > 1e-6 ? +r : C.r;
    const key = [...new Set(F.loops[0])].sort((x, y) => x - y).join(",");
    M.f = M.f.filter((G) => G !== F);
    M.f.forEach((G) => { G.loops = G.loops.filter((l, j) => j === 0 || [...new Set(l)].sort((x, y) => x - y).join(",") !== key); });   // the hole it made
    gc(M);
    const N = addFace(M, circlePts(C.c, R, C.n, k, C.start), { grp: F.grp, mat: F.mat, keepWinding: true });
    if (!N) return null;
    N.circ = F.circ; if (F.nm) N.nm = F.nm;
    return N;
  }
  function rectPts(a, b, n) {
    const N = norm(n || [0, 0, 1]);
    let u = Math.abs(N[2]) > 0.999 ? [1, 0, 0] : norm(cross([0, 0, 1], N));
    const w = cross(N, u), d = sub(b, a), du = dot(d, u), dw = dot(d, w);
    return [a, add(a, mul(u, du)), add(add(a, mul(u, du)), mul(w, dw)), add(a, mul(w, dw))];
  }
  function circlePts(c, r, n, sides, start) {
    const N = norm(n || [0, 0, 1]), B = basis(N), k = Math.max(3, Math.min(360, sides | 0 || 24)), s0 = start || 0;
    const out = [];
    for (let i = 0; i < k; i++) { const t = s0 + (i / k) * Math.PI * 2; out.push(add(c, add(mul(B.u, Math.cos(t) * r), mul(B.w, Math.sin(t) * r)))); }
    return out;
  }
  /** "1.5", "150cm", "1500mm", "2m", "3,4" (two lengths), "6s" (sides) -> {vals: [metres...], sides} | null */
  function parseVcb(text) {
    const s = String(text || "").trim().toLowerCase(); if (!s) return null;
    const m = /^(\d+)\s*s$/.exec(s); if (m) return { vals: [], sides: Math.max(3, Math.min(360, +m[1])) };
    const parts = s.split(/[,;x×]/).map((x) => x.trim()).filter(Boolean);
    const vals = [];
    for (const p of parts) {
      const q = /^(-?\d*\.?\d+)\s*(mm|cm|m|km|in|"|ft|')?$/.exec(p); if (!q) return null;
      const k = { mm: 0.001, cm: 0.01, m: 1, km: 1000, in: 0.0254, '"': 0.0254, ft: 0.3048, "'": 0.3048 }[q[2] || "m"];
      vals.push(+q[1] * k);
    }
    return vals.length ? { vals } : null;
  }
  function fmtLen(m) { const a = Math.abs(m); return a >= 1 ? (+m.toFixed(3)) + " m" : a >= 0.01 ? (+(m * 100).toFixed(1)) + " cm" : (+(m * 1000).toFixed(1)) + " mm"; }
  /** the model as plain JSON (what is saved) - checked + tidied */
  function fromJson(o) {
    const M = newModel();
    if (!o || typeof o !== "object") return M;
    M.v = (Array.isArray(o.v) ? o.v : []).map((p) => clean(Array.isArray(p) ? p : [0, 0, 0]));
    const ok = (i) => Number.isInteger(i) && i >= 0 && i < M.v.length;
    M.f = (Array.isArray(o.f) ? o.f : []).filter((F) => F && Array.isArray(F.loops) && F.loops.length && F.loops.every((l) => Array.isArray(l) && l.length >= 3 && l.every(ok)))
      .map((F) => Object.assign({ id: +F.id || 0, loops: F.loops.map((l) => l.slice()), mat: typeof F.mat === "string" && (/^#[0-9a-f]{6}$/i.test(F.mat) || /^(mat:[a-z_]{2,24}|tex:[a-z0-9_]{1,24}|mat:pm-[a-z0-9-]{1,24}(\|#[0-9a-f]{6})?)$/i.test(F.mat)) ? F.mat : null, grp: +F.grp || null },
        typeof F.nm === "string" && F.nm.trim() ? { nm: F.nm.trim().slice(0, 60) } : {}, F.hid ? { hid: true } : {}, F.np ? { np: true } : {}, Number.isInteger(F.t) && F.t >= 0 ? { t: F.t } : {}, Number.isInteger(F.s) && F.s >= 0 ? { s: F.s } : {}, F.circ === "circle" || F.circ === "polygon" ? { circ: F.circ } : {}, Array.isArray(F.cr) && root.PPCorner && root.PPCorner.clean(F.cr) ? { cr: root.PPCorner.clean(F.cr) } : {}));   // 3.379.0: ◎ live corners (ppcorner.js)   // 3.180.0: drawn by ◯ / ⬠ (its Segments in ⚙ Properties)   // 2.667.0: a shape's name (the objects panel) rides on its faces; 3.8.0: 👁 hidden
    M.e = (Array.isArray(o.e) ? o.e : []).filter((E) => E && ok(E.a) && ok(E.b) && E.a !== E.b).map((E) => Object.assign({ id: +E.id || 0, a: E.a, b: E.b, grp: +E.grp || null }, E.hid ? { hid: true } : {}, +E.cv ? { cv: +E.cv } : {}));   // 3.211.0: cv = a ⌒ curve's piece
    M.g = (Array.isArray(o.g) ? o.g : []).filter((g) => g && +g.id).map((g) => Object.assign({ id: +g.id, name: String(g.name || "Group").slice(0, 60) }, g.soft ? { soft: true } : {}, g.hidden ? { hidden: true } : {},
      +g.crease > 0 ? { crease: Math.min(89, +g.crease) } : {}, +g.solid ? { solid: +g.solid } : {}));   // 3.136.0: a 🧊 solid's triangles (ppsolid.js) - lines hidden under crease degrees
    let mx = 0; M.f.concat(M.e).concat(M.g).forEach((x) => { mx = Math.max(mx, x.id || 0); }); M.n = Math.max(+o.n || 1, mx + 1);
    M.f.concat(M.e).forEach((x) => { if (!x.id) x.id = M.n++; });
    // 2.620.0: the architecture (rooms, walls, doors, windows, roofs, lights - pparch.js) rides along
    if (o.arch && typeof o.arch === "object") M.arch = root.PPArch ? root.PPArch.clean(o.arch) : JSON.parse(JSON.stringify(o.arch));
    // 3.321.0: a face may be a ◈ solid material "mat:pm-<id>[|#tint]" (ppmaterials.js); F.t = its triangle in the solid's mesh (which picked face)
    // 3.136.0: the 🧊 SOLIDS (ppsolid.js) - parametric bodies (features + their profiles), each drawn by a group of triangles
    if (Array.isArray(o.solids)) { const S = o.solids.filter((x) => x && +x.id && +x.gid && x.body && typeof x.body === "object"); if (S.length) M.solids = JSON.parse(JSON.stringify(S)); }
    // 3.309.0: 🧩 components (ppcomps.js) - [{id, name, solids, ground, hidden}]
    if (Array.isArray(o.comps)) { const C = o.comps.filter((c) => c && +c.id && Array.isArray(c.solids)).map((c) => Object.assign({ id: +c.id, name: String(c.name || "Component").slice(0, 60), solids: c.solids.map(Number).filter(Number.isFinite) }, c.ground ? { ground: true } : {}, c.hidden ? { hidden: true } : {}, +c.parent ? { parent: +c.parent } : {}, +c.link ? { link: +c.link } : {})); if (C.length) M.comps = C; }
    if (Array.isArray(o.joints)) { const J = o.joints.filter((j) => j && +j.id && +j.a).map((j) => JSON.parse(JSON.stringify(j))); if (J.length) M.joints = J; }   // 3.312.0: ⚙ joints (ppjoints.js)   // 3.311.0: + parent (inside another), link (a linked copy)
    if (Array.isArray(o.slides)) { const S = o.slides.filter((s) => s && +s.id && Array.isArray(s.joints)).map((s) => JSON.parse(JSON.stringify(s))); if (S.length) M.slides = S; }   // 3.560.0: 🎚 one slider for several joints (ppslide.js)
    if (Array.isArray(o.inst)) { const S = o.inst.filter((s) => s && +s.id && +s.of && s.o && s.R).map((s) => JSON.parse(JSON.stringify(s))); if (S.length) M.inst = S; }   // 3.560.0: ⧉ instances (ppinst.js)
    // 3.303.0: ƒx the parameters table (ppparams.js) - [{name, expr, note}]
    if (Array.isArray(o.params)) { const P = o.params.filter((p) => p && typeof p.name === "string").map((p) => ({ name: p.name.slice(0, 32), expr: String(p.expr == null ? "" : p.expr).slice(0, 400), note: String(p.note || "").slice(0, 120) })); if (P.length) M.params = P; }
    // 3.211.0: ⌒ curved edges (ppcurves.js) - {id, a, b, mid, h, pa, pb, how, n, sm, grp}
    if (Array.isArray(o.cv)) {
      const P3 = (p) => Array.isArray(p) && p.length === 3 && p.every((x) => isFinite(+x)) ? p.map(Number) : null;
      M.cv = o.cv.filter((c) => c && ok(c.a) && ok(c.b) && Array.isArray(c.mid) && c.mid.length && c.mid.every(ok) && Array.isArray(c.h) && c.h.length === 2 && c.h.every(P3))
        .map((c) => ({ id: +c.id || M.n++, a: c.a, b: c.b, mid: c.mid.slice(), h: c.h.map(P3), pa: P3(c.pa) || M.v[c.a].slice(), pb: P3(c.pb) || M.v[c.b].slice(), how: c.how === "free" ? "free" : "plane", n: P3(c.n), sm: Array.isArray(c.sm) ? [!!c.sm[0], !!c.sm[1]] : [false, false], grp: +c.grp || null }));
      if (!M.cv.length) delete M.cv;
    }
    // 3.218.0: 🖼 canvases (ppcanvas.js) - reference pictures on planes
    if (Array.isArray(o.canvases)) { const cl = root.PPCanvas && root.PPCanvas.clean ? root.PPCanvas.clean : (x) => (x && typeof x === "object" && typeof x.src === "string" ? JSON.parse(JSON.stringify(x)) : null); const C = o.canvases.map(cl).filter(Boolean); if (C.length) M.canvases = C; }
    if (o.lab && typeof o.lab === "object") M.lab = JSON.parse(JSON.stringify(o.lab)); if (o.heli && typeof o.heli === "object") M.heli = JSON.parse(JSON.stringify(o.heli));   // 3.583.0: 💨 the settings of its wind tunnel and stress test (pplab.js)
    if (o.aero && typeof o.aero === "object") { const A = root.PPAero && root.PPAero.clean ? root.PPAero.clean(o.aero) : JSON.parse(JSON.stringify(o.aero)); if (A) M.aero = A; }   // 3.544.0: ✈ the aircraft (ppaero.js)
    return M;
  }
  /** 3.8.0 (Tim: "add an eye icon button to each object and object group to turn visibility on/off"): a face / line hidden
      on its own (hid) or with its group (g.hidden) - not drawn, not picked, not exported. open: the group being edited inside
      (V.group) is shown even when hidden. */
  function hiddenGroups(M, open) { return new Set((M && M.g ? M.g : []).filter((g) => g.hidden && g.id !== open).map((g) => g.id)); }
  function isHidden(M, x, hg) { return !!(x && (x.hid || (x.grp != null && (hg || hiddenGroups(M)).has(x.grp)))); }
  /** 3.8.0: hide / show faces + lines (ids); on null = flip (hidden if any of them shows) -> the state set */
  function setHidden(M, f, e, on) {
    const F = M.f.filter((x) => (f || []).includes(x.id)), E = M.e.filter((x) => (e || []).includes(x.id)), all = F.concat(E);
    const h = on == null ? all.some((x) => !x.hid) : !!on;
    all.forEach((x) => { if (h) x.hid = true; else delete x.hid; });
    return h;
  }
  const toJson = (M) => Object.assign({ v: M.v, f: M.f, e: M.e, g: M.g, n: M.n }, M.arch ? { arch: M.arch } : {}, M.solids && M.solids.length ? { solids: M.solids } : {}, M.cv && M.cv.length ? { cv: M.cv } : {}, M.canvases && M.canvases.length ? { canvases: M.canvases } : {}, Array.isArray(M.params) && M.params.length ? { params: M.params } : {}, Array.isArray(M.comps) && M.comps.length ? { comps: M.comps } : {}, Array.isArray(M.joints) && M.joints.length ? { joints: M.joints } : {}, Array.isArray(M.slides) && M.slides.length ? { slides: M.slides } : {}, Array.isArray(M.inst) && M.inst.length ? { inst: M.inst } : {}, M.aero ? { aero: M.aero } : {}, M.lab ? { lab: M.lab } : {}, M.heli ? { heli: M.heli } : {});   // 3.544.0: + ✈ the aircraft   // 3.312.0: + ⚙ joints   // 3.309.0: + 🧩 components   // 3.303.0: + ƒx the parameters table   // 3.211.0: + cv (⌒ curved edges)   // 3.218.0: + 🖼 canvases

  const api = { partsOf, separate, EPS, newModel, vAt, face, newell, faceNormal, trueNormal, facePlane, faceArea, loopPts, basis, to2, inPoly2, neighbours, innerFaces, hostOf,
    addFace, addEdge, insertOnEdge, pushPull, offset, offsetLoop2, selVerts, move, rotateZ, rotate, turnPt, scale, copyOf, remove, group, explode, gc, bbox,
    closestOnLine, linesClosest, hiddenGroups, isHidden, setHidden, rectPts, circlePts, circleOf, recircle, parseVcb, fmtLen, fromJson, toJson, edgeKey, faceEdgeKeys, loopEdges,
    v3: { sub, add, mul, dot, cross, len, norm } };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && typeof root === "object") root.PPGeo = api;
})(typeof window !== "undefined" ? window : globalThis);
