/* pcbool.js — REAL BOOLEANS ON VECTOR SHAPES: subtract / add (union) / intersect / exclude (3.209.0), window.PCBool.
 *
 * Tim (verbatim): "in image editor when a shape is subtracted from another shape, even a shape created by the pen tool,
 * treat it as a boolean operation for addition , union and intersection too. so the outlines will match the remaining
 * shape"
 *
 *   A shape layer's path holds components joined by ops (pcpath.js: add / subtract / intersect / exclude, read bottom to
 *   top). Until now the FILL followed the ops but the outline of a vector line (pcbezier drawLine - every shape the F5 /
 *   F6 … tools draw) stroked each component whole - the cutter's full circle showed on top of the hole - and 2.821's bake
 *   (pcdockers bakeShape) refused those shapes and worked on pixels anyway (a traced outline, corners rounded off).
 *   This is the exact way, on the Béziers themselves (no pixels):
 *     1. every closed component's segments are cut where they cross each other (curve against curve, refined by Newton)
 *        and where a corner of one lies ON another (shared / touching edges);
 *     2. each piece is kept only when it is an EDGE of the result: a point just to its left and one just to its right are
 *        tested against the ops (the same rule the fill uses: nonzero per component, combined in order; all "add" = one
 *        joint nonzero fill, an SVG's way) - inside on one side only = an edge, turned so the inside is on its left;
 *        pieces lying on top of each other (a shared edge) are kept once;
 *     3. the kept pieces are joined end to end into closed outlines - the curves stay the very same curves (split, never
 *        re-fitted), corners stay sharp, the cut follows the cutter's own curve.
 *   The answer is CHECKED before it is used: points on a grid over the shape must be inside / outside the result exactly
 *   as they are inside / outside the ops (away from the edges) - anything else returns null and the caller falls back to
 *   the old pixel way (it never leaves a wrong shape).
 *
 *   areaOf(path, {fresh})  the closed components' area as plain outlines (every op "add", holes turned the other way);
 *                          fresh = the last n closed components are applied ONE BY ONE with their op to what was there
 *                          (an "add" = a union even when the shape below was one joint fill) -> path | null
 *   bake(path, {fresh})    areaOf + the open components kept as they are -> path | null (null = nothing to do / failed)
 *   combine(parts)         [{path, op}] - whole paths (each with its own ops) joined in order (Shaping) -> path | null
 *   outline(path)          the result's outlines for DRAWING an un-baked shape's stroke (cached) -> {subs} | null
 *   needs(path)            true when the closed components are joined by ops (not plain)
 *
 * Pure (Node: scripts/test-pcbool320900.js) - PCPath (pcpath.js) is the Bézier maths underneath.
 */
(function (root) {
  "use strict";
  const Q = () => root.PCPath || (typeof require === "function" ? require("./pcpath.js") : null);
  const EPS_SIDE = 0.05;        // px: how far left / right of a piece its sides are tested
  const FLAT = 0.01;            // px: the polylines the inside tests use stay this close to the curves
  const MAX_SEGS = 4000;        // more segments than this: the pixel way

  /* ================================ small maths ================================ */
  const cubicAt = (c, t) => { const u = 1 - t, a = u * u * u, b = 3 * u * u * t, d = 3 * u * t * t, e = t * t * t; return [a * c[0] + b * c[2] + d * c[4] + e * c[6], a * c[1] + b * c[3] + d * c[5] + e * c[7]]; };
  const deriv = (c, t) => { const u = 1 - t; return [3 * (u * u * (c[2] - c[0]) + 2 * u * t * (c[4] - c[2]) + t * t * (c[6] - c[4])), 3 * (u * u * (c[3] - c[1]) + 2 * u * t * (c[5] - c[3]) + t * t * (c[7] - c[5]))]; };
  const deriv2 = (c, t) => [6 * ((1 - t) * (c[4] - 2 * c[2] + c[0]) + t * (c[6] - 2 * c[4] + c[2])), 6 * ((1 - t) * (c[5] - 2 * c[3] + c[1]) + t * (c[7] - 2 * c[5] + c[3]))];
  function split(c, t) {
    const L = (a, b) => a + (b - a) * t;
    const x01 = L(c[0], c[2]), y01 = L(c[1], c[3]), x12 = L(c[2], c[4]), y12 = L(c[3], c[5]), x23 = L(c[4], c[6]), y23 = L(c[5], c[7]);
    const xa = L(x01, x12), ya = L(y01, y12), xb = L(x12, x23), yb = L(y12, y23), xm = L(xa, xb), ym = L(ya, yb);
    return [[c[0], c[1], x01, y01, xa, ya, xm, ym], [xm, ym, xb, yb, x23, y23, c[6], c[7]]];
  }
  const isLineC = (c) => Math.abs((c[6] - c[0]) * (c[3] - c[1]) - (c[7] - c[1]) * (c[2] - c[0])) < 1e-9 && Math.abs((c[6] - c[0]) * (c[5] - c[1]) - (c[7] - c[1]) * (c[4] - c[0])) < 1e-9
    && within(c, 2) && within(c, 4);
  function within(c, k) {   // control point k on the chord, between its ends
    const dx = c[6] - c[0], dy = c[7] - c[1], L2 = dx * dx + dy * dy;
    if (L2 < 1e-18) return Math.hypot(c[k] - c[0], c[k + 1] - c[1]) < 1e-9;
    const s = ((c[k] - c[0]) * dx + (c[k + 1] - c[1]) * dy) / L2; return s >= -1e-9 && s <= 1 + 1e-9;
  }
  const hullLen = (c) => Math.hypot(c[2] - c[0], c[3] - c[1]) + Math.hypot(c[4] - c[2], c[5] - c[3]) + Math.hypot(c[6] - c[4], c[7] - c[5]);
  /** segments enough for the polyline to stay within tol of the curve (Wang's formula) */
  function nFor(c, tol) {
    if (isLineC(c)) return 1;
    const m = Math.max(Math.hypot(c[0] - 2 * c[2] + c[4], c[1] - 2 * c[3] + c[5]), Math.hypot(c[2] - 2 * c[4] + c[6], c[3] - 2 * c[5] + c[7]));
    return Math.max(2, Math.min(512, Math.ceil(Math.sqrt(0.75 * m / tol))));
  }
  function poly(c, tol) { const n = nFor(c, tol), out = []; for (let k = 0; k <= n; k++) { const t = k / n, p = cubicAt(c, t); out.push([p[0], p[1], t]); } return out; }
  function boxOfPts(pts) { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const p of pts) { if (p[0] < x0) x0 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[0] > x1) x1 = p[0]; if (p[1] > y1) y1 = p[1]; } return [x0, y0, x1, y1]; }
  const cBox = (c) => [Math.min(c[0], c[2], c[4], c[6]), Math.min(c[1], c[3], c[5], c[7]), Math.max(c[0], c[2], c[4], c[6]), Math.max(c[1], c[3], c[5], c[7])];
  const meet = (A, B, m) => A[0] <= B[2] + m && B[0] <= A[2] + m && A[1] <= B[3] + m && B[1] <= A[3] + m;
  const inBox = (b, x, y, m) => x >= b[0] - m && x <= b[2] + m && y >= b[1] - m && y <= b[3] + m;
  function segX(a, b, c, d) {
    const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1], den = rx * sy - ry * sx;
    if (Math.abs(den) < 1e-14) return null;
    const qx = c[0] - a[0], qy = c[1] - a[1], al = (qx * sy - qy * sx) / den, be = (qx * ry - qy * rx) / den;
    return al >= -1e-9 && al <= 1 + 1e-9 && be >= -1e-9 && be <= 1 + 1e-9 ? [al, be] : null;
  }
  function distSeg(px, py, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
    let s = L2 ? ((px - a[0]) * dx + (py - a[1]) * dy) / L2 : 0; s = Math.max(0, Math.min(1, s));
    return Math.hypot(px - a[0] - s * dx, py - a[1] - s * dy);
  }

  /* ================================ the ops as a program ================================ */
  // a STEP: {op, loops: [loop]} (one joint nonzero fill) or {op, prog: [step]} (a whole path's own ops); a program is
  // read in order from nothing, as pcpath's fillArea does (the first step "add" unless it subtracts / intersects)
  const OPS = ["add", "subtract", "intersect", "exclude"];
  const opOf = (o) => (OPS.includes(o) ? o : "add");
  const simple = (subs) => subs.every((s, i) => s.op === "add" || s.op == null || (i === 0 && s.op !== "subtract" && s.op !== "intersect"));
  const closedOf = (p) => ((p && p.subs) || []).filter((s) => s && s.closed && s.pts && s.pts.length > 1);
  function loopOf(sub) {
    const P = Q(), cs = P.segs(sub).filter((c) => hullLen(c) > 1e-9);
    if (!cs.length) return null;
    const fine = [];
    cs.forEach((c, i) => { const pl = poly(c, FLAT); for (let k = i ? 1 : 0; k < pl.length; k++) fine.push(pl[k]); });
    return { cs, fine, box: boxOfPts(fine) };
  }
  /** the program the fill draws for these closed components (pcpath fillArea's rule) */
  function progOf(subs) {
    const L = subs.map(loopOf); const ok = subs.map((s, i) => [s, L[i]]).filter((x) => x[1]);
    if (!ok.length) return [];
    if (simple(ok.map((x) => x[0]))) return [{ op: "add", loops: ok.map((x) => x[1]) }];
    return ok.map(([s, l], i) => ({ op: i === 0 && s.op !== "subtract" && s.op !== "intersect" ? "add" : opOf(s.op), loops: [l] }));
  }
  function wind(l, x, y) {
    if (!inBox(l.box, x, y, 1e-9)) return 0;
    const f = l.fine; let w = 0;
    for (let i = 0, n = f.length; i < n; i++) {
      const a = f[i], b = f[(i + 1) % n];
      if (a[1] <= y) { if (b[1] > y && (b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1]) > 0) w++; }
      else if (b[1] <= y && (b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1]) < 0) w--;
    }
    return w;
  }
  const comb = (acc, v, op) => (op === "add" ? acc || v : op === "subtract" ? acc && !v : op === "intersect" ? acc && v : acc !== v);
  function stepIn(st, x, y) { if (st.prog) return run(st.prog, x, y); let w = 0; for (const l of st.loops) w += wind(l, x, y); return w !== 0; }
  function run(prog, x, y) { let acc = false; prog.forEach((st, i) => { const v = stepIn(st, x, y); acc = i === 0 ? (st.op === "subtract" || st.op === "intersect" ? false : v) : comb(acc, v, st.op); }); return acc; }
  function loopsOf(prog, out) { for (const st of prog) { if (st.prog) loopsOf(st.prog, out); else out.push(...st.loops); } return out; }

  /* ================================ cutting ================================ */
  /** (t, u) where cubic a (near t0) meets cubic b (near u0), refined by Newton -> [t, u, x, y] */
  function refine(a, b, t, u) {
    for (let it = 0; it < 24; it++) {
      const pa = cubicAt(a, t), pb = cubicAt(b, u), fx = pa[0] - pb[0], fy = pa[1] - pb[1];
      if (fx * fx + fy * fy < 1e-20) break;
      const da = deriv(a, t), db = deriv(b, u), det = -da[0] * db[1] + db[0] * da[1];
      if (Math.abs(det) < 1e-14) break;
      const dt = (-fx * db[1] + db[0] * fy) / det, du = (da[0] * fy - da[1] * fx) / det;
      const nt = Math.max(0, Math.min(1, t - dt)), nu = Math.max(0, Math.min(1, u - du));
      if (Math.abs(nt - t) < 1e-15 && Math.abs(nu - u) < 1e-15) break;
      t = nt; u = nu;
    }
    const pa = cubicAt(a, t), pb = cubicAt(b, u);
    return [t, u, (pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2, Math.hypot(pa[0] - pb[0], pa[1] - pb[1])];
  }
  /** the t on cubic c nearest to (x, y) -> [t, dist] */
  function nearestT(c, pl, x, y) {
    let bt = 0, bd = Infinity;
    for (let k = 0; k < pl.length - 1; k++) {
      const a = pl[k], b = pl[k + 1], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
      let s = L2 ? ((x - a[0]) * dx + (y - a[1]) * dy) / L2 : 0; s = Math.max(0, Math.min(1, s));
      const d = Math.hypot(x - a[0] - s * dx, y - a[1] - s * dy); if (d < bd) { bd = d; bt = a[2] + (b[2] - a[2]) * s; }
    }
    let t = bt;
    for (let it = 0; it < 12; it++) {
      const p = cubicAt(c, t), d1 = deriv(c, t), d2 = deriv2(c, t), ex = p[0] - x, ey = p[1] - y;
      const f = ex * d1[0] + ey * d1[1], g = d1[0] * d1[0] + d1[1] * d1[1] + ex * d2[0] + ey * d2[1];
      if (Math.abs(g) < 1e-14) break;
      const nt = Math.max(0, Math.min(1, t - f / g)); if (Math.abs(nt - t) < 1e-14) { t = nt; break; } t = nt;
    }
    const p = cubicAt(c, t);
    return [t, Math.hypot(p[0] - x, p[1] - y)];
  }
  /** every segment of every loop, with where it is cut: [{c, box, pl, cuts: [[t, x, y]]}] */
  function cutAll(loops) {
    const S = [];
    loops.forEach((l, li) => l.cs.forEach((c, k) => S.push({ c, li, k, n: l.cs.length, box: cBox(c), pl: poly(c, 0.2), cuts: [] })));
    const interior = (t) => t > 1e-7 && t < 1 - 1e-7;
    const add = (s, t, x, y) => { if (interior(t)) s.cuts.push([t, x, y]); };
    for (let i = 0; i < S.length; i++) for (let j = i; j < S.length; j++) {
      const A = S[i], B = S[j]; if (!meet(A.box, B.box, 1e-6)) continue;
      const same = i === j, adj = A.li === B.li && (B.k === A.k + 1 || (A.k === 0 && B.k === A.n - 1));
      const pa = A.pl, pb = B.pl, found = [];
      for (let p = 0; p < pa.length - 1; p++) {
        const ea = [Math.min(pa[p][0], pa[p + 1][0]), Math.min(pa[p][1], pa[p + 1][1]), Math.max(pa[p][0], pa[p + 1][0]), Math.max(pa[p][1], pa[p + 1][1])];
        if (!meet(ea, B.box, 1e-6)) continue;
        for (let q = same ? p + 2 : 0; q < pb.length - 1; q++) {
          const x = segX(pa[p], pa[p + 1], pb[q], pb[q + 1]); if (!x) continue;
          const t0 = pa[p][2] + (pa[p + 1][2] - pa[p][2]) * x[0], u0 = pb[q][2] + (pb[q + 1][2] - pb[q][2]) * x[1];
          const r = refine(A.c, B.c, t0, u0); if (r[4] > 0.05) continue;
          if (same && Math.abs(r[0] - r[1]) < 1e-6) continue;
          if (found.some((f) => Math.hypot(f[2] - r[2], f[3] - r[3]) < 1e-5)) continue;
          found.push(r);
        }
      }
      for (const r of found) {
        // two neighbours meeting at their shared anchor are not a crossing
        if (adj && ((r[0] > 1 - 1e-6 && r[1] < 1e-6) || (r[0] < 1e-6 && r[1] > 1 - 1e-6))) continue;
        add(A, r[0], r[2], r[3]); add(B, r[1], r[2], r[3]);
      }
    }
    // a corner lying ON another segment (a shared edge, a T): that segment is cut there too
    const corners = []; loops.forEach((l) => l.cs.forEach((c) => corners.push([c[0], c[1]])));
    for (const s of S) for (const [x, y] of corners) {
      if (!inBox(s.box, x, y, 1e-3)) continue;
      if (Math.hypot(s.c[0] - x, s.c[1] - y) < 1e-6 || Math.hypot(s.c[6] - x, s.c[7] - y) < 1e-6) continue;
      const [t, d] = nearestT(s.c, s.pl, x, y); if (d < 1e-3) add(s, t, x, y);
    }
    return S;
  }
  /** a segment cut into pieces at its cuts (their ends exactly ON the shared points) */
  function piecesOf(s) {
    const cuts = s.cuts.slice().sort((a, b) => a[0] - b[0]), out = [], u = [];
    for (const k of cuts) if (!u.length || k[0] - u[u.length - 1][0] > 1e-9 && Math.hypot(k[1] - u[u.length - 1][1], k[2] - u[u.length - 1][2]) > 1e-7) u.push(k);
    let rest = s.c.slice(), t0 = 0;
    for (const [t, x, y] of u) {
      const tt = (t - t0) / (1 - t0); if (tt <= 1e-9 || tt >= 1 - 1e-9) continue;
      const [a, b] = split(rest, tt);
      const dx = x - a[6], dy = y - a[7]; a[4] += dx; a[5] += dy; a[6] = x; a[7] = y; b[0] = x; b[1] = y; b[2] += dx; b[3] += dy;
      out.push(a); rest = b; t0 = t;
    }
    out.push(rest);
    return out.filter((c) => hullLen(c) > 1e-7);
  }

  /* ================================ the result ================================ */
  const rev = (c) => [c[6], c[7], c[4], c[5], c[2], c[3], c[0], c[1]];
  /** keep (1), keep turned (-1) or drop (0) - by the ops on either side of the piece at t */
  function sideAt(prog, c, t) {
    const p = cubicAt(c, t); let d = deriv(c, t), L = Math.hypot(d[0], d[1]);
    if (L < 1e-9) { d = [c[6] - c[0], c[7] - c[1]]; L = Math.hypot(d[0], d[1]); if (L < 1e-12) return 0; }
    const nx = -d[1] / L * EPS_SIDE, ny = d[0] / L * EPS_SIDE;
    const l = run(prog, p[0] + nx, p[1] + ny), r = run(prog, p[0] - nx, p[1] - ny);
    return l === r ? 0 : l ? 1 : -1;
  }
  function classify(prog, c) {
    const v = [sideAt(prog, c, 0.5), sideAt(prog, c, 0.25), sideAt(prog, c, 0.75)], n = (k) => v.filter((x) => x === k).length;
    for (const k of [1, -1, 0]) if (n(k) >= 2) return k;
    return v[0];
  }
  /** join the kept pieces end to end -> [[cubic]] loops, or null when one does not close */
  function link(pieces) {
    const left = new Set(pieces.map((_, i) => i)), loops = [];
    const grid = new Map(), key = (x, y) => Math.floor(x) + "," + Math.floor(y);
    pieces.forEach((p, i) => { const k = key(p.c[0], p.c[1]); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); });
    const near = (x, y, tol) => {
      let best = -1, bd = tol; const gx = Math.floor(x), gy = Math.floor(y), r = Math.max(1, Math.ceil(tol));
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (const i of grid.get((gx + a) + "," + (gy + b)) || []) {
        if (!left.has(i)) continue; const d = Math.hypot(pieces[i].c[0] - x, pieces[i].c[1] - y); if (d <= bd) { bd = d; best = i; }
      }
      return best;
    };
    while (left.size) {
      const i0 = left.values().next().value; left.delete(i0);
      const loop = [pieces[i0].c.slice()], sx = loop[0][0], sy = loop[0][1];
      let last = pieces[i0];
      for (let guard = 0; guard < pieces.length + 2; guard++) {
        const e = loop[loop.length - 1], ex = e[6], ey = e[7];
        if (Math.hypot(ex - sx, ey - sy) < 1e-4) break;
        // the piece that followed it in its own component first (keeps outlines whole), else the nearest start
        let nx = -1;
        const nxt = last.next; if (nxt != null && left.has(nxt) && Math.hypot(pieces[nxt].c[0] - ex, pieces[nxt].c[1] - ey) < 1e-4) nx = nxt;
        if (nx < 0) nx = near(ex, ey, 1e-4);
        if (nx < 0 && Math.hypot(ex - sx, ey - sy) < 0.25) break;
        if (nx < 0) nx = near(ex, ey, 0.25);
        if (nx < 0) return null;
        left.delete(nx); const c = pieces[nx].c.slice();
        const dx = ex - c[0], dy = ey - c[1]; c[0] = ex; c[1] = ey; c[2] += dx; c[3] += dy;
        loop.push(c); last = pieces[nx];
      }
      const e = loop[loop.length - 1];
      if (Math.hypot(e[6] - sx, e[7] - sy) > 0.25) return null;
      const dx = sx - e[6], dy = sy - e[7]; e[4] += dx; e[5] += dy; e[6] = sx; e[7] = sy;
      loops.push(loop);
    }
    return loops;
  }
  const r6 = (v) => Math.round(v * 1e6) / 1e6;
  /** a loop of cubics -> a closed sub-path (straight runs that line up become one side) */
  function subOf(loop) {
    const cs = [];
    for (const c of loop) {
      const p = cs[cs.length - 1];
      if (p && isLineC(p) && isLineC(c) && Math.abs((p[6] - p[0]) * (c[7] - c[1]) - (p[7] - p[1]) * (c[6] - c[0])) < 1e-9 * Math.max(1, hullLen(p) * hullLen(c)) && (p[6] - p[0]) * (c[6] - c[0]) + (p[7] - p[1]) * (c[7] - c[1]) > 0) {
        cs[cs.length - 1] = [p[0], p[1], p[0], p[1], c[6], c[7], c[6], c[7]];
      } else cs.push(c);
    }
    if (cs.length > 1) {      // the first and the last on one line too
      const a = cs[cs.length - 1], b = cs[0];
      if (isLineC(a) && isLineC(b) && Math.abs((a[6] - a[0]) * (b[7] - b[1]) - (a[7] - a[1]) * (b[6] - b[0])) < 1e-9 * Math.max(1, hullLen(a) * hullLen(b)) && (a[6] - a[0]) * (b[6] - b[0]) + (a[7] - a[1]) * (b[7] - b[1]) > 0) {
        cs[0] = [a[0], a[1], a[0], a[1], b[6], b[7], b[6], b[7]]; cs.pop();
      }
    }
    const n = cs.length;
    const pts = cs.map((c, k) => {
      const pv = cs[(k - 1 + n) % n], line = (q) => isLineC(q);
      const ix = line(pv) ? c[0] : pv[4], iy = line(pv) ? c[1] : pv[5], ox = line(c) ? c[0] : c[2], oy = line(c) ? c[1] : c[3];
      const ax = ix - c[0], ay = iy - c[1], bx = ox - c[0], by = oy - c[1], la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
      const smooth = la > 1e-6 && lb > 1e-6 && Math.abs(ax * by - ay * bx) < 1e-3 * la * lb && ax * bx + ay * by < 0;
      return { x: r6(c[0]), y: r6(c[1]), ix: r6(ix), iy: r6(iy), ox: r6(ox), oy: r6(oy), smooth };
    });
    return { closed: true, op: "add", pts };
  }
  /** the signed area inside a loop of cubics - exact (Green's theorem; Gauss-Legendre is exact for its degree-5 integrand) */
  const GL = [[-0.8611363115940526, 0.3478548451374538], [-0.3399810435848563, 0.6521451548625461], [0.3399810435848563, 0.6521451548625461], [0.8611363115940526, 0.3478548451374538]];
  function areaOfLoop(loop) {
    let a = 0;
    for (const c of loop) for (const [x, w] of GL) { const t = (x + 1) / 2, p = cubicAt(c, t), d = deriv(c, t); a += w / 2 * (p[0] * d[1] - p[1] * d[0]); }
    return a / 2;
  }
  /** grid points over the shape: inside the result exactly where inside the ops (away from edges) */
  function check(prog, loops, subs) {
    const all = loopsOf(prog, []), res = subs.map(loopOf).filter(Boolean);
    let box = null; for (const l of all) box = box ? [Math.min(box[0], l.box[0]), Math.min(box[1], l.box[1]), Math.max(box[2], l.box[2]), Math.max(box[3], l.box[3])] : l.box.slice();
    if (!box) return true;
    const N = 28, bad = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const x = box[0] - 1 + (box[2] - box[0] + 2) * ((i + 0.5 + 0.31 * Math.sin(i * 7 + j * 3)) / N), y = box[1] - 1 + (box[3] - box[1] + 2) * ((j + 0.5 + 0.29 * Math.cos(i * 5 + j * 11)) / N);
      let w = 0; for (const l of res) w += wind(l, x, y);
      if ((w !== 0) !== run(prog, x, y)) bad.push([x, y]);
    }
    const nearEdge = (x, y) => {
      for (const l of all.concat(res)) { if (!inBox(l.box, x, y, 1)) continue; const f = l.fine; for (let k = 0; k < f.length; k++) if (distSeg(x, y, f[k], f[(k + 1) % f.length]) < 0.75) return true; }
      return false;
    };
    return bad.every(([x, y]) => nearEdge(x, y));
  }
  /** the program's area as plain closed outlines -> [sub] | null */
  function solve(prog) {
    const loops = loopsOf(prog, []);
    if (!loops.length) return [];
    if (loops.reduce((n, l) => n + l.cs.length, 0) > MAX_SEGS) return null;
    const S = cutAll(loops), kept = [];
    // pieces in order, each remembering the one after it in its own outline
    const flat = []; let base = 0;
    loops.forEach((l) => {
      const segsOf = S.filter((s) => s.li === loops.indexOf(l));
      const ps = []; for (const s of segsOf) for (const c of piecesOf(s)) ps.push(c);
      ps.forEach((c, k) => flat.push({ c, li: loops.indexOf(l), nextIdx: base + (k + 1) % ps.length }));
      base += ps.length;
    });
    const keepIdx = new Map();
    flat.forEach((p, i) => {
      const k = classify(prog, p.c); if (!k) return;
      const c = k > 0 ? p.c : rev(p.c);
      // a piece lying on one already kept (a shared edge) is kept once
      const m = cubicAt(c, 0.5), q1 = cubicAt(c, 0.25);
      const dup = kept.some((o) => o.li !== p.li && inBox(o.box, m[0], m[1], 0.02) && nearestT(o.c, o.pl, m[0], m[1])[1] < 0.01 && nearestT(o.c, o.pl, q1[0], q1[1])[1] < 0.01);
      if (dup) return;
      keepIdx.set(i, kept.length);
      kept.push({ c, li: p.li, dir: k, src: i, box: cBox(c), pl: poly(c, 0.2) });
    });
    // a kept piece's successor in its own outline (only when it runs the same way)
    kept.forEach((o) => { const f = flat[o.src]; const nk = o.dir > 0 ? keepIdx.get(f.nextIdx) : undefined; o.next = nk != null && kept[nk].dir > 0 ? nk : null; });
    const L = link(kept); if (!L) return null;
    const subs = L.filter((lp) => Math.abs(areaOfLoop(lp)) > 0.01).map(subOf).filter((s) => s.pts.length >= 2);
    return check(prog, loops, subs) ? subs : null;
  }

  /* ================================ the API ================================ */
  function needs(path) { const c = closedOf(path); return c.length > 1 && !simple(c); }
  function areaOf(path, opts) {
    const P = Q(); if (!P) return null;
    const closed = closedOf(path), fresh = Math.max(0, Math.min(closed.length, (opts && +opts.fresh) || 0));
    const base = closed.slice(0, closed.length - fresh), add = closed.slice(closed.length - fresh);
    const prog = [];
    if (base.length) prog.push({ op: "add", prog: progOf(base) });
    for (const s of add) { const l = loopOf(s); if (l) prog.push({ op: s.op === "new" ? "add" : opOf(s.op), loops: [l] }); }
    try { const subs = solve(prog); return subs ? { subs } : null; } catch (e) { return null; }
  }
  function bake(path, opts) {
    const closed = closedOf(path); if (closed.length < 2) return null;
    const a = areaOf(path, opts); if (!a || !a.subs.length) return null;
    const open = ((path && path.subs) || []).filter((s) => s && !s.closed && s.pts && s.pts.length);
    return { subs: a.subs.concat(JSON.parse(JSON.stringify(open))) };
  }
  function combine(parts) {
    const prog = (parts || []).filter((p) => p && p.path).map((p, i) => ({ op: i === 0 ? "add" : opOf(p.op), prog: progOf(closedOf(p.path)) }));
    try { const subs = solve(prog); return subs ? { subs } : null; } catch (e) { return null; }
  }
  const cache = new Map();
  function outline(path) {
    const closed = closedOf(path); if (!needs(path)) return null;
    const k = JSON.stringify(closed);
    if (cache.has(k)) return cache.get(k);
    const r = areaOf({ subs: closed });
    if (cache.size > 48) cache.clear();
    cache.set(k, r);
    return r;
  }
  /** for tests: is (x, y) inside the path's area (its ops)? */
  const progs = new WeakMap();
  function inside(path, x, y, opts) {
    const closed = closedOf(path), fresh = Math.max(0, Math.min(closed.length, (opts && +opts.fresh) || 0));
    let m = progs.get(path); if (!m) { m = new Map(); progs.set(path, m); }
    let prog = m.get(fresh);
    if (!prog) {
      prog = []; const base = closed.slice(0, closed.length - fresh);
      if (base.length) prog.push({ op: "add", prog: progOf(base) });
      for (const s of closed.slice(closed.length - fresh)) { const l = loopOf(s); if (l) prog.push({ op: opOf(s.op), loops: [l] }); }
      m.set(fresh, prog);
    }
    return run(prog, x, y);
  }
  /** for tests: the area (px²) a path of plain outlines covers (nonzero) */
  function area(path) { return Math.abs(closedOf(path).map(loopOf).filter(Boolean).reduce((a, l) => a + areaOfLoop(l.cs), 0)); }

  const PCBool = { areaOf, bake, combine, outline, needs, inside, area };
  if (typeof module !== "undefined" && module.exports) module.exports = PCBool;
  if (root && root.document) root.PCBool = PCBool;
})(typeof window !== "undefined" ? window : globalThis);
