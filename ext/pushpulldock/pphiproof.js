/* bitGen Studio — ext/pushpulldock/pphiproof.js (3.566.0): ONE HIP ROOF OVER A WHOLE HOUSE (window.PPHipRoof / require()).
 *
 * Tim: "Please draw this house in sketcher using architectural workspace ... roof is corrugated ... steel, gutters,
 * downpipes". A house is seldom a rectangle, and the roof types so far sit on the rectangle round their rooms. This one
 * follows the rooms' OUTLINE: every eave the same height, every slope the same pitch, a hip at each outside corner and a
 * VALLEY at each inside one.
 *
 * How: with one pitch the roof's height over a point is the pitch times its distance to the eaves, measured square to them;
 * for an outline of right angles that is the highest of the hip roofs over every largest rectangle that fits inside it.
 *   outline(rooms, H) -> [[x, y] ...] rings (the world), right angles tidied
 *   ring(A, rf, F, H)  -> the outline in the roof's own frame (roofFrame), null when a wall runs at another angle
 *   shape(P, ov, eave, tp) -> the slopes, each a flat polygon [[x, y, z] ...] (its underside), z = eave at the overhang's edge
 *   spansX(P, x) -> where the line x = const lies inside P (the trusses)
 *   pipeSpot(A, H, tries, taken) -> a place for a downpipe: against a wall that is there, clear of doors, windows and others
 * Node: scripts/test-house566.js (with globalThis.polygonClipping). */
(function (root) {
  "use strict";
  const PC = () => (root.PPClip ? root.PPClip.wrap(root.polygonClipping) : root.polygonClipping || null);
  const area2 = (P) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
  const inPoly = (p, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const close = (P) => { const r = P.map((p) => [p[0], p[1]]), a = r[0], b = r[r.length - 1]; if (a[0] !== b[0] || a[1] !== b[1]) r.push([a[0], a[1]]); return r; };
  /** without the points closer than tol to the one before or on a straight run */
  function tidy(P, tol) {
    let R = P.slice(); if (R.length > 1 && Math.hypot(R[0][0] - R[R.length - 1][0], R[0][1] - R[R.length - 1][1]) < 1e-9) R.pop();
    for (let again = true; again && R.length > 3;) {
      again = false;
      for (let i = 0; i < R.length && R.length > 3; i++) {
        const a = R[(i - 1 + R.length) % R.length], b = R[i], c = R[(i + 1) % R.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]);
        const d = L < 1e-9 ? 0 : Math.abs((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / L;
        if (Math.hypot(b[0] - a[0], b[1] - a[1]) < tol || d < tol) { R.splice(i, 1); i--; again = true; }
      }
    }
    return R;
  }
  /** the rooms' outside as one shape (their floors + their walls) */
  function outline(rooms, H) {
    const pc = PC(); if (!pc) return [];
    const polys = []; rooms.forEach((R) => { if (R.closed) polys.push([close(R.pts)]); H.wallQuads(R).forEach((q) => polys.push([close(area2(q.quad) < 0 ? q.quad.slice().reverse() : q.quad)])); (H.joints ? H.joints(R) : []).forEach((j) => polys.push([close(area2(j.poly) < 0 ? j.poly.slice().reverse() : j.poly)])); });
    if (!polys.length) return [];
    let U; try { U = pc.union.apply(null, polys); } catch (e) { return []; }
    return U.map((g) => { const r = tidy(g[0], 0.002); return area2(r) < 0 ? r.reverse() : r; }).filter((r) => r.length >= 3);
  }
  /** values that lie within tol of each other -> one (the outermost pair kept apart from the rest) */
  function groups(vs, tol) { const s = vs.slice().sort((a, b) => a - b), out = []; s.forEach((v) => { const g = out[out.length - 1]; if (g && v - g[g.length - 1] < tol) g.push(v); else out.push([v]); }); return out.map((g) => ({ lo: g[0], hi: g[g.length - 1] })); }
  /** the outline's points onto shared lines: a step in a wall's face under 16 cm is not a step in the roof */
  function square(P) {
    const n = P.length; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > 0.2 && Math.min(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) > 0.01 * L) return null; }
    const mid = [0, 1].map((k) => (Math.min(...P.map((p) => p[k])) + Math.max(...P.map((p) => p[k]))) / 2);
    const G = [0, 1].map((k) => groups(P.map((p) => p[k]), 0.16)), at = (k, v) => { const g = G[k].find((q) => v >= q.lo - 1e-9 && v <= q.hi + 1e-9); return v < mid[k] ? g.lo : g.hi; };
    const Q = tidy(P.map((p) => [at(0, p[0]), at(1, p[1])]), 1e-4);
    return Q.length >= 4 && Q.every((a, i) => { const b = Q[(i + 1) % Q.length]; return Math.abs(a[0] - b[0]) < 1e-6 || Math.abs(a[1] - b[1]) < 1e-6; }) ? Q : null;
  }
  function ring(A, rf, F, H) {
    const Rs = rf.rooms.map((id) => A.rooms.find((R) => R.id === id)).filter(Boolean), rings = outline(Rs, H); if (rings.length !== 1) return null;
    const P = rings[0].map((p) => { const d = [p[0] - F.o[0], p[1] - F.o[1]]; return [d[0] * F.U[0] + d[1] * F.U[1], d[0] * F.V[0] + d[1] * F.V[1]]; });
    if (area2(P) < 0) P.reverse();
    return square(P);
  }
  /** a right-angled outline moved out by d (every largest rectangle in it, bigger all round: a notch narrower than two eaves closes) */
  function grow(P, d) {
    const L = rects(P).map((r) => [Math.round((r[0] - d) * 1e4) / 1e4, Math.round((r[1] - d) * 1e4) / 1e4, Math.round((r[2] + d) * 1e4) / 1e4, Math.round((r[3] + d) * 1e4) / 1e4]);
    if (!L.length) return P; const U = PC().union.apply(null, L.map((r) => [[[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]], [r[0], r[1]]]]));
    const G = U.map((g) => g[0]).sort((x, y) => Math.abs(area2(y)) - Math.abs(area2(x)))[0], R = tidy(G, 1e-4); return area2(R) < 0 ? R.reverse() : R;
  }
  /** the largest rectangles inside a right-angled outline */
  function rects(P) {
    const xs = [...new Set(P.map((p) => Math.round(p[0] * 1e6) / 1e6))].sort((a, b) => a - b), ys = [...new Set(P.map((p) => Math.round(p[1] * 1e6) / 1e6))].sort((a, b) => a - b);
    const nx = xs.length - 1, ny = ys.length - 1, inn = []; for (let i = 0; i < nx; i++) { inn.push([]); for (let j = 0; j < ny; j++) inn[i].push(inPoly([(xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2], P)); }
    const full = (i0, i1, j0, j1) => { if (i0 < 0 || j0 < 0 || i1 > nx || j1 > ny) return false; for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) if (!inn[i][j]) return false; return true; }, out = [];
    for (let i0 = 0; i0 < nx; i0++) for (let i1 = i0 + 1; i1 <= nx; i1++) for (let j0 = 0; j0 < ny; j0++) for (let j1 = j0 + 1; j1 <= ny; j1++)
      if (full(i0, i1, j0, j1) && !full(i0 - 1, i1, j0, j1) && !full(i0, i1 + 1, j0, j1) && !full(i0, i1, j0 - 1, j1) && !full(i0, i1, j0, j1 + 1)) out.push([xs[i0], ys[j0], xs[i1], ys[j1]]);
    return out;
  }
  /** a rectangle's four hip slopes: {k (its eave's line), g: distance = g[0] x + g[1] y + g[2], P} */
  function slopes(r) {
    const [x0, y0, x1, y1] = r, h = Math.min(x1 - x0, y1 - y0) / 2, wide = x1 - x0 >= y1 - y0, m0 = wide ? [x0 + h, y0 + h] : [x0 + h, y0 + h], m1 = wide ? [x1 - h, y0 + h] : [x0 + h, y1 - h];
    const c = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], one = Math.hypot(m1[0] - m0[0], m1[1] - m0[1]) < 1e-6, mk = (k, g, P) => ({ k, g, P });
    const B = ["b" + y0.toFixed(4), [0, 1, -y0]], R = ["r" + x1.toFixed(4), [-1, 0, x1]], T = ["t" + y1.toFixed(4), [0, -1, y1]], L = ["l" + x0.toFixed(4), [1, 0, -x0]];
    if (one) return [mk(...B, [c[0], c[1], m0]), mk(...R, [c[1], c[2], m0]), mk(...T, [c[2], c[3], m0]), mk(...L, [c[3], c[0], m0])];
    return wide ? [mk(...B, [c[0], c[1], m1, m0]), mk(...R, [c[1], c[2], m1]), mk(...T, [c[2], c[3], m0, m1]), mk(...L, [c[3], c[0], m0])]
      : [mk(...B, [c[0], c[1], m0]), mk(...R, [c[1], c[2], m1, m0]), mk(...T, [c[2], c[3], m1]), mk(...L, [c[3], c[0], m0, m1])];
  }
  /** a convex polygon cut to where f(p) = a x + b y + c >= 0 */
  function half(P, a, b, c) { const out = [], f = (p) => a * p[0] + b * p[1] + c; P.forEach((p, i) => { const q = P[(i + 1) % P.length], u = f(p), v = f(q); if (u >= 0) out.push(p); if ((u > 0 && v < 0) || (u < 0 && v > 0)) { const t = u / (u - v); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }); return out; }
  function both(P, Q) { let R = P; Q.forEach((a, i) => { const b = Q[(i + 1) % Q.length]; if (R.length) R = half(R, -(b[1] - a[1]), b[0] - a[0], (b[1] - a[1]) * a[0] - (b[0] - a[0]) * a[1]); }); return R; }
  /** in whole millimetres every corner of these slopes (level, square and 45° lines) falls on a quarter of one: kept there exactly,
   *  so two slopes' shared line is the same line for both (polygon-clipping loses its way when it is nearly the same) */
  const q4 = (v) => Math.round(v * 4) / 4, r5 = (v) => Math.round(v * 1e5) / 1e5;
  const KEPT = new Map();                                                  // the last few roofs (the building is made again at every change)
  function shape(P0, ov, eave, tp) {
    const key = JSON.stringify([P0, ov, eave, tp]); if (KEPT.has(key)) return KEPT.get(key).map((Q) => Q.map((p) => p.slice()));
    const T = make(P0, ov, eave, tp, 1) || make(P0, ov, eave, tp, 10) || make(P0, ov, eave, tp, 20) || make(P0, ov, eave, tp, 50); if (KEPT.size > 7) KEPT.delete(KEPT.keys().next().value); if (T) KEPT.set(key, T); return T ? T.map((Q) => Q.map((p) => p.slice())) : null;
  }
  /** step = the outline rounded to that many millimetres; null when the slopes do not cover it exactly */
  function make(P0, ov, eave, tp, step) {
    const pc = PC(); if (!pc || !P0 || P0.length < 4) return null;
    const P = grow(P0, ov).map((p) => p.map((v) => Math.round(v * 1000 / step) * step)), all = rects(P).map(slopes), by = new Map(); let ok = true, sum = 0;
    all.forEach((S, i) => S.forEach((s) => {
      const cut = [];
      all.forEach((S2, j) => { if (i !== j) S2.forEach((o) => { if (o.k === s.k) return; let c = both(s.P, o.P); if (c.length < 3) return; c = half(c, o.g[0] - s.g[0], o.g[1] - s.g[1], o.g[2] - s.g[2]); c = c.map((p) => [q4(p[0]), q4(p[1])]); if (c.length >= 3 && Math.abs(area2(c)) > 1) cut.push([close(c)]); }); });
      let left = [[close(s.P)]];
      try { if (cut.length) left = pc.difference.apply(null, [left].concat(cut)); } catch (e) { ok = false; return; }
      left.forEach((g) => { if (Math.abs(area2(g[0])) > 10) { if (!by.has(s.k)) by.set(s.k, { g: s.g, L: [] }); by.get(s.k).L.push(g); } });
    }));
    const tops = [];
    by.forEach(({ g, L }) => { let U = L; try { U = pc.union.apply(null, L); } catch (e) { /* the pieces as they are */ }
      U.forEach((q) => { let r = tidy(q[0], 0.2); if (r.length < 3 || Math.abs(area2(r)) < 1000) return; if (area2(r) < 0) r = r.reverse(); sum += area2(r); tops.push(r.map((p) => [p[0] / 1000, p[1] / 1000, eave + Math.max(0, r5((g[0] * p[0] + g[1] * p[1] + g[2]) / 1000)) * tp])); }); });
    return ok && tops.length && Math.abs(sum - area2(P)) < 2e4 ? tops : null;
  }
  /** x = const inside P -> [[y0, y1] ...] */
  function spansX(P, x) { const t = []; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; if ((a[0] > x) !== (b[0] > x)) t.push(a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])); }); t.sort((a, b) => a - b); const out = []; for (let i = 0; i + 1 < t.length; i += 2) if (t[i + 1] - t[i] > 0.3) out.push([t[i], t[i + 1]]); return out; }
  function pipeSpot(A, H, tries, taken) {
    const quads = A.rooms.flatMap((R) => H.wallQuads(R).map((q) => q.quad)), O = (A.ops || []).map((op) => H.opInfo(A, op)).filter(Boolean);
    const near = (p, a, b) => { const L2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / L2)); return Math.hypot(p[0] - a[0] - (b[0] - a[0]) * t, p[1] - a[1] - (b[1] - a[1]) * t); };
    return tries.find((p) => quads.some((Q) => inPoly(p, Q) || Q.some((a, i) => near(p, a, Q[(i + 1) % Q.length]) < 0.2)) && !taken.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 3)
      && !O.some((I) => { const d = [p[0] - I.o[0], p[1] - I.o[1]], x = d[0] * I.u[0] + d[1] * I.u[1], y = d[0] * I.nl[0] + d[1] * I.nl[1]; return Math.abs(y) < I.T / 2 + 0.3 && x > I.x0 - 0.12 && x < I.x1 + 0.12; })) || null;
  }
  const api = { outline, ring, square, grow, rects, shape, spansX, pipeSpot, tidy, area2 };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && typeof root === "object") root.PPHipRoof = api;
})(typeof window !== "undefined" ? window : globalThis);
