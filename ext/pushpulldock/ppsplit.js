/* bitGen Studio — ext/pushpulldock/ppsplit.js (3.558.0): A MODEL CUT INTO PIECES THAT FIT A PRINTER (window.PPSplit / require()).
 *
 * Tim (27 Dec): "add a scale 1:(input n) input on the top menubar of sketcher so user can make scale models or rc models from the airframe".
 * An airliner at 1:72 is 65 cm long - twice a printer's bed. So the bodies are cut by flat planes, every cut closed again with a face, and (where
 * there is room inside) two small round holes go into both sides of a cut for a pin of filament, so the pieces line up when they are glued.
 *   bodies(items, k)        items [{name, col, tris [[a, b, c]]}] in metres -> closed bodies in mm x k: [{name, col, v, t, open}] (t = [i, j, k])
 *   thick(b)                2 x volume / surface: a plate's or a skin's thickness (mm)
 *   cut(b, axis, c, o)      -> {lo, hi, pins, bad}: the body on both sides of the plane, closed
 *   split(L, o)             o {bed [x, y, z], pin (mm, 0 = none), deep} -> {pieces [{at, parts, box}], cuts, pins, bad}
 *   leaks(b)                edges without exactly one partner (0 = watertight)
 *   stl(parts) / threemf(objects, name)   bytes; an object = {name, parts [{name, color, v, t}], move [x, y, z]} (parts stay separate in the slicer)
 * Pure - Node: scripts/test-scale558.js (a flat polygon is cut into triangles by three.js: S.tri2 or window.H3THREE). */
(function (root) {
  "use strict";
  const S = { tri2: null };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  /** triangles -> welded points + index triples, split into connected bodies */
  function bodies(items, k) {
    const out = [];
    (items || []).forEach((it) => {
      const key = new Map(), v = [], t = [], up = [];
      const id = (p) => { const s = Math.round(p[0] * 1e6) + "," + Math.round(p[1] * 1e6) + "," + Math.round(p[2] * 1e6); let i = key.get(s); if (i == null) { i = v.length; key.set(s, i); v.push([p[0] * k, p[1] * k, p[2] * k]); up.push(i); } return i; };
      const find = (i) => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
      it.tris.forEach((q) => { const a = id(q[0]), b = id(q[1]), c = id(q[2]); if (a === b || b === c || a === c) return; t.push([a, b, c]); up[find(a)] = find(b); up[find(b)] = find(c); });
      const mine = [], by = new Map(); t.forEach((q) => { const r = find(q[0]); if (!by.has(r)) by.set(r, []); by.get(r).push(q); });
      by.forEach((L) => { const m = new Map(), vv = [], tt = L.map((q) => q.map((i) => { let j = m.get(i); if (j == null) { j = vv.length; m.set(i, j); vv.push(v[i]); } return j; })); const b = { name: it.name || "", col: it.col || null, v: vv, t: tt, gid: it.gid }; b.open = leaks(b) > 0; mine.push(b); });
      // 3.559.0: a closed room inside a body (a hollow hull, a tank in a wing) is a surface of its own, turned inwards: it belongs to the body round it.
      // Cut by itself it was closed the wrong way round - the pieces of a hollow thing came out solid there
      const hole = mine.filter((b) => !b.open && volume(b) < 0), full = mine.filter((b) => !hole.includes(b)).map((b) => ({ b, x: boxOf([b]), s: Math.abs(volume(b)) })).sort((p, q) => p.s - q.s);
      hole.forEach((h) => { const x = boxOf([h]), f = full.find((q) => q.x.min.every((a, k) => a <= x.min[k] + 1e-6) && q.x.max.every((a, k) => a >= x.max[k] - 1e-6)); if (!f) return; h.in = 1; const n = f.b.v.length; h.v.forEach((p) => f.b.v.push(p)); h.t.forEach((q) => f.b.t.push(q.map((i) => i + n))); });
      mine.forEach((b) => { if (b.in) delete b.in; else out.push(b); });
    });
    return out;
  }
  function leaks(b) {
    const E = new Map(); b.t.forEach((q) => { for (let i = 0; i < 3; i++) { const s = q[i] + "_" + q[(i + 1) % 3]; E.set(s, (E.get(s) || 0) + 1); } });
    let n = 0; E.forEach((c, s) => { const [x, y] = s.split("_"); if ((E.get(y + "_" + x) || 0) !== c) n++; }); return n;
  }
  const volume = (b) => { const o = b.v[0] || [0, 0, 0]; return b.t.reduce((s, q) => s + dot(sub(b.v[q[0]], o), cross(sub(b.v[q[1]], o), sub(b.v[q[2]], o))), 0) / 6; };
  const surface = (b) => b.t.reduce((s, q) => s + Math.hypot(...cross(sub(b.v[q[1]], b.v[q[0]]), sub(b.v[q[2]], b.v[q[0]]))), 0) / 2;
  const thick = (b) => { const a = surface(b); return a > 0 ? 2 * Math.abs(volume(b)) / a : 0; };
  function boxOf(L) { const b = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] }; L.forEach((x) => x.v.forEach((p) => { for (let i = 0; i < 3; i++) { if (p[i] < b.min[i]) b.min[i] = p[i]; if (p[i] > b.max[i]) b.max[i] = p[i]; } })); return b; }

  const area2 = (P) => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
  const inPoly = (p, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const segDist = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0; return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t); };
  const loopDist = (p, P) => { let d = Infinity; for (let i = 0; i < P.length; i++) d = Math.min(d, segDist(p, P[i], P[(i + 1) % P.length])); return d; };
  function rawTri(outer, holes) {
    if (S.tri2) return S.tri2(outer, holes);
    const T = root.H3THREE; if (!T) throw new Error("the 3D view has to be open");
    return T.ShapeUtils.triangulateShape(outer.map((p) => new T.Vector2(p[0], p[1])), holes.map((h) => h.map((p) => new T.Vector2(p[0], p[1]))));
  }
  /** a flat polygon (outer counter-clockwise, holes clockwise; 2D points) -> triangles into the joined list, counter-clockwise. Where a corner lies on another
   *  triangle's side (the triangulator runs straight past it: holes in a row, a point on a straight run) that triangle is split there - an open seam for a slicer otherwise */
  function fill(outer, holes) {
    const P = outer.concat(...holes), TOL = 3e-12, X = P.map((p, i) => i).sort((i, j) => P[i][0] - P[j][0]), xs = X.map((i) => P[i][0]);
    const area = (a, b, c) => (P[b][0] - P[a][0]) * (P[c][1] - P[a][1]) - (P[b][1] - P[a][1]) * (P[c][0] - P[a][0]);
    const low = (v) => { let a = 0, b = xs.length; while (a < b) { const m = (a + b) >> 1; if (xs[m] < v) a = m + 1; else b = m; } return a; };
    const on = (a, b) => { const p = P[a], q = P[b], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy); if (l < TOL) return -1; const lo = Math.min(p[0], q[0]) - TOL, hi = Math.max(p[0], q[0]) + TOL; let best = -1, bt = Infinity;
      for (let i = low(lo); i < xs.length && xs[i] <= hi; i++) { const k = X[i]; if (k === a || k === b) continue; const r = P[k], ux = r[0] - p[0], uy = r[1] - p[1]; if (Math.abs(ux * dy - uy * dx) > TOL * l) continue; const t = (ux * dx + uy * dy) / l; if (t > TOL && t < l - TOL && t < bt) { bt = t; best = k; } }
      return best; };
    // the outline's own sides are never split (the wall behind them is not): where the outline touches itself a corner lies on one
    const kk = (a, b) => (a < b ? a * P.length + b : b * P.length + a), rim = new Set(); { let o = 0; [outer].concat(holes).forEach((l) => { l.forEach((_, i) => rim.add(kk(o + i, o + (i + 1) % l.length))); o += l.length; }); }
    const todo = [], out = [], seen = new Map(), mem = (a, b) => { const s = kk(a, b); let r = seen.get(s); if (r === undefined) { r = rim.has(s) ? -1 : on(a, b); seen.set(s, r); } return r; };
    rawTri(outer, holes).forEach((q) => todo.push(area(q[0], q[1], q[2]) >= 0 ? [q[0], q[1], q[2]] : [q[0], q[2], q[1]]));
    const raw = todo.slice(); let g = 0; while (todo.length && g++ < 60 * (P.length + 40)) {
      const [a, b, c] = todo.pop(), l = Math.max(Math.hypot(P[b][0] - P[a][0], P[b][1] - P[a][1]), Math.hypot(P[c][0] - P[b][0], P[c][1] - P[b][1]), Math.hypot(P[a][0] - P[c][0], P[a][1] - P[c][1])); if (area(a, b, c) <= TOL * l) { const d = [[a, b], [b, c], [c, a]].map(([i, j]) => [Math.hypot(P[j][0] - P[i][0], P[j][1] - P[i][1]), i, j]).sort((x, y) => y[0] - x[0])[0]; if (rim.has(kk(d[1], d[2]))) out.push([a, b, c]); continue; }
      let k = mem(a, b); if (k >= 0) { todo.push([a, k, c], [k, b, c]); continue; } k = mem(b, c); if (k >= 0) { todo.push([b, k, a], [k, c, a]); continue; } k = mem(c, a); if (k >= 0) { todo.push([c, k, b], [k, a, b]); continue; }
      out.push([a, b, c]);
    }
    return todo.length ? raw : out;                                    // points a hair apart sent it round in circles: as the triangulator gave it
  }
  /** 3.559.0: the triangulator leaves a triangle out now and then (the A310's hull cut along its middle: 48 windows, a room in the nose): the sides
   *  that have no neighbour are walked round and closed */
  function whole(T, loops) {
    const E = new Map(), key = (a, b) => a + "_" + b, n = (a, b) => E.get(key(a, b)) || 0, need = new Map(), P = [].concat(...loops); let o = 0, left = 0;
    T.forEach((q) => { for (let i = 0; i < 3; i++) { const s = key(q[i], q[(i + 1) % 3]); E.set(s, (E.get(s) || 0) + 1); } });
    loops.forEach((l) => { l.forEach((_, i) => { const s = key(o + (i + 1) % l.length, o + i); E.set(s, (E.get(s) || 0) + 1); }); o += l.length; });   // the wall behind the outline
    E.forEach((c, s) => { const [a, b] = s.split("_").map(Number), m = c - n(b, a); for (let i = 0; i < m; i++) { if (!need.has(b)) need.set(b, []); need.get(b).push(a); left++; } });
    if (!left || left > 60) return T;
    const out = T.slice();
    for (const [a, L] of need) while (L.length) {
      const l = [a]; let k = L.shift(), g = 0; while (k !== a && g++ < 100) { l.push(k); const N = need.get(k); if (!N || !N.length) return T; k = N.shift(); } if (k !== a) return T; if (l.length < 3) continue;
      const Q = l.map((i) => P[i]); (l.length === 3 || area2(Q) <= 1e-9 ? l.slice(2).map((_, i) => [0, i + 1, i + 2]) : rawTri(Q, []).map((q) => { const [p, r, s] = q.map((i) => Q[i]); return (r[0] - p[0]) * (s[1] - p[1]) - (r[1] - p[1]) * (s[0] - p[0]) >= 0 ? q : [q[0], q[2], q[1]]; })).forEach((q) => out.push(q.map((i) => l[i])));
    }
    return out;
  }
  /** is a point inside a closed body (a ray in an odd direction) */
  const RAY = [0.5773, 0.2113, 0.7888];
  function inside(b, p) {
    if (!b.bb) b.bb = boxOf([b]); for (let i = 0; i < 3; i++) if (p[i] < b.bb.min[i] || p[i] > b.bb.max[i]) return false;
    let n = 0;
    for (const q of b.t) {
      const a = b.v[q[0]], e1 = sub(b.v[q[1]], a), e2 = sub(b.v[q[2]], a), h = cross(RAY, e2), d = dot(e1, h); if (Math.abs(d) < 1e-14) continue;
      const s = sub(p, a), u = dot(s, h) / d; if (u < 0 || u > 1) continue; const c = cross(s, e1), w = dot(RAY, c) / d; if (w < 0 || u + w > 1) continue;
      if (dot(e2, c) / d > 0) n++;
    }
    return n % 2 === 1;
  }
  const AX = [[1, 2], [2, 0], [0, 1]];                                   // the plane's own axes: a x b = the cut's direction
  const PINN = 20;
  /** where two pins fit in a cut face: the roomiest point, and the one farthest from it that has room too */
  function pinSpots(outer, holes, r, ok) {
    const xs = outer.map((p) => p[0]), ys = outer.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), need = r + 1.2, C = [];
    if (x1 - x0 < need * 2 || y1 - y0 < need * 2) return [];
    const N = 24; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const p = [x0 + (x1 - x0) * i / N, y0 + (y1 - y0) * j / N]; if (!inPoly(p, outer) || holes.some((h) => inPoly(p, h))) continue; const d = Math.min(loopDist(p, outer), ...holes.map((h) => loopDist(p, h))); if (d >= need) C.push({ p, d }); }
    C.sort((a, b) => b.d - a.d); const first = C.slice(0, 8).find((c) => ok(c.p)); if (!first) return [];
    const far = C.map((c) => ({ c, l: Math.hypot(c.p[0] - first.p[0], c.p[1] - first.p[1]) })).filter((x) => x.l > r * 6).sort((a, b) => b.l - a.l), step = Math.max(1, Math.floor(far.length / 10)), good = [first]; for (let i = 0, k = 0; i < far.length && k < 10; i += step, k++) if (ok(far[i].c.p)) { good.push(far[i].c); break; }
    let best = [good[0]], bd = r * 6; for (let i = 0; i < good.length; i++) for (let j = i + 1; j < good.length; j++) { const d = Math.hypot(good[i].p[0] - good[j].p[0], good[i].p[1] - good[j].p[1]); if (d > bd) { bd = d; best = [good[i], good[j]]; } }
    return best.map((c) => c.p);
  }
  function cut(b, k, c0, o) {
    const opt = o || {}; let c = c0, lo = false, hi = false;
    for (const p of b.v) { if (p[k] < c0) lo = true; else hi = true; if (lo && hi) break; }
    if (!hi) return { lo: b, hi: null, pins: 0, bad: 0 }; if (!lo) return { lo: null, hi: b, pins: 0, bad: 0 };
    for (let i = 0; i < 400 && b.v.some((p) => Math.abs(p[k] - c) < 2e-6); i++) c = c0 + (i % 2 ? 1 : -1) * (Math.floor(i / 2) + 1) * 1.37e-5;   // never through a corner
    const A = { v: [], t: [], m: new Map() }, B = { v: [], t: [], m: new Map() }, put = (X, i, p) => { let j = X.m.get(i); if (j == null) { j = X.v.length; X.m.set(i, j); X.v.push(p); } return j; };
    const side = b.v.map((p) => p[k] < c), mid = new Map(), segs = new Map();
    // two edges that meet the plane at the same spot (a hair apart after an earlier cut) are one point
    const cell = new Map(), [a0, b0] = AX[k], same = (e) => { const x = Math.floor(e.p[a0] * 1e6), y = Math.floor(e.p[b0] * 1e6); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const o = cell.get((x + i) + "," + (y + j)); if (o) return o; } cell.set(x + "," + y, e); return e; };
    const add3 = (X, l) => { if (l[0] !== l[1] && l[1] !== l[2] && l[0] !== l[2]) X.t.push(l); };
    const edge = (i, j) => { const s = i < j ? i + "_" + j : j + "_" + i; let e = mid.get(s); if (!e) { const p = b.v[Math.min(i, j)], q = b.v[Math.max(i, j)], t = (c - p[k]) / (q[k] - p[k]); e = same({ id: "e" + s, p: [0, 1, 2].map((x) => (x === k ? c : p[x] + (q[x] - p[x]) * t)) }); mid.set(s, e); } return e; };
    b.t.forEach((q) => {
      const n = (side[q[0]] ? 1 : 0) + (side[q[1]] ? 1 : 0) + (side[q[2]] ? 1 : 0);
      if (n === 3 || n === 0) { const X = n ? A : B; X.t.push(q.map((i) => put(X, i, b.v[i]))); return; }
      const one = n === 1, r = [0, 1, 2].find((i) => side[q[i]] === one), a = q[r], d = q[(r + 1) % 3], e = q[(r + 2) % 3], P = edge(a, d), Q = edge(a, e), X = one ? A : B, Y = one ? B : A;
      add3(X, [put(X, a, b.v[a]), put(X, P.id, P.p), put(X, Q.id, Q.p)]);
      const y = [put(Y, P.id, P.p), put(Y, d, b.v[d]), put(Y, e, b.v[e]), put(Y, Q.id, Q.p)]; add3(Y, [y[0], y[1], y[2]]); add3(Y, [y[0], y[2], y[3]]); if (P === Q) return;
      const f = one ? [Q, P] : [P, Q];                                   // the lid of the lower side runs the other way than its triangles
      if (!segs.has(f[0].id)) segs.set(f[0].id, []); segs.get(f[0].id).push(f[1]); if (!segs.has("p" + f[0].id)) segs.set("p" + f[0].id, f[0]);
    });
    const [ax, bx] = AX[k], loops = []; let bad = 0;
    for (const [id, L] of segs) { if (id[0] === "p") continue; while (L.length) { const st = segs.get("p" + id), l = [st]; let n = L.shift(), g = 0; while (n && n.id !== id && g++ < 1e6) { l.push(n); const N = segs.get(n.id); n = N && N.length ? N.shift() : null; } if (!n) { bad++; continue; } if (l.length > 2) loops.push(l); } }
    const flat = loops.map((l) => ({ l, P: l.map((e) => [e.p[ax], e.p[bx]]) })).map((x) => Object.assign(x, { a: area2(x.P) })).filter((x) => { if (Math.abs(x.a) > 1e-9) return true;
      for (let i = 1; i + 1 < x.l.length; i++) { const e = [x.l[0], x.l[i], x.l[i + 1]]; A.t.push(e.map((w) => put(A, w.id, w.p))); B.t.push([e[0], e[2], e[1]].map((w) => put(B, w.id, w.p))); } return false; });   // 3.559.0: a sliver with no area is closed too (it stayed an open crack)
    const outs = flat.filter((x) => x.a > 0).map((x) => Object.assign(x, { h: [] })), hs = flat.filter((x) => x.a < 0);
    hs.forEach((h) => { const p = h.P[0], q = outs.filter((x) => inPoly(p, x.P) || inPoly(h.P[Math.floor(h.P.length / 2)], x.P)).sort((x, y) => x.a - y.a)[0]; if (q) q.h.push(h); else bad++; });
    let pins = 0; const r = (opt.pin || 0) / 2, dp = opt.deep || 6;
    outs.forEach((x) => {
      const holes = x.h.map((h) => h.P), ids = x.l.concat(...x.h.map((h) => h.l)), cir = [];
      if (r > 0 && !b.open) pinSpots(x.P, holes, r, (p) => [-1, 1].every((s) => [0.35, 0.7, 1].every((f) => [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]].every(([u, w]) => { const q = [0, 0, 0]; q[k] = c + s * (dp * f + (f === 1 ? 0.8 : 0)); q[ax] = p[0] + u * (r + 0.8); q[bx] = p[1] + w * (r + 0.8); return inside(b, q) && !(opt.others || []).some((z) => z !== b && inside(z, q)); })))).forEach((p) => {
        const l = []; for (let i = 0; i < PINN; i++) { const a = -i / PINN * 2 * Math.PI, q = [0, 0, 0]; q[k] = c; q[ax] = p[0] + r * Math.cos(a); q[bx] = p[1] + r * Math.sin(a); l.push({ id: "c" + (S.n = (S.n || 0) + 1), p: q }); }
        cir.push(l); holes.push(l.map((e) => [e.p[ax], e.p[bx]])); ids.push(...l); pins++;
      });
      const T = whole(fill(x.P, holes), [x.P].concat(holes));
      T.forEach((q) => { const e = q.map((i) => ids[i]); A.t.push(e.map((w) => put(A, w.id, w.p))); B.t.push([e[0], e[2], e[1]].map((w) => put(B, w.id, w.p))); });
      cir.forEach((l) => [[A, -1], [B, 1]].forEach(([X, s]) => {
        const up = l.slice().reverse(), top = up.map((e) => put(X, e.id, e.p)), bot = up.map((e) => { const q = e.p.slice(); q[k] = c + s * dp; return put(X, e.id + "b", q); }), add = (a, d, e) => X.t.push(s < 0 ? [a, d, e] : [a, e, d]);
        for (let i = 0; i < l.length; i++) { const j = (i + 1) % l.length; add(top[i], top[j], bot[j]); add(top[i], bot[j], bot[i]); if (i && j) add(bot[0], bot[i], bot[j]); }
      }));
    });
    const mk = (X) => ({ name: b.name, col: b.col, gid: b.gid, open: b.open, v: X.v, t: X.t });
    return { lo: mk(A), hi: mk(B), pins, bad };
  }
  /** cut positions for a length on a bed: equal pieces */
  const places = (a, b, bed) => { const n = Math.max(1, Math.ceil((b - a) / bed - 1e-6)); return Array.from({ length: n - 1 }, (_, i) => a + (b - a) * (i + 1) / n); };
  function split(L, o) {
    const opt = o || {}, box = boxOf(L), cuts = [0, 1, 2].map((k) => (opt.bed && opt.bed[k] > 0 ? places(box.min[k], box.max[k], opt.bed[k]) : [])); let pins = 0, bad = 0, C = [{ at: [0, 0, 0], parts: L }];
    [0, 1, 2].forEach((k) => cuts[k].forEach((c, i) => {
      const N = []; C.forEach((p) => {
        if (p.at[k] !== i) { N.push(p); return; } const a = [], b = [];
        p.parts.forEach((x) => { const r = cut(x, k, c, { pin: opt.pin, deep: opt.deep, others: p.parts }); pins += r.pins; bad += r.bad; if (r.lo) a.push(r.lo); if (r.hi) b.push(r.hi); });
        if (a.length) N.push({ at: p.at, parts: a }); if (b.length) { const at = p.at.slice(); at[k] = i + 1; N.push({ at, parts: b }); }
      }); C = N;
    }));
    C.forEach((p) => { p.box = boxOf(p.parts); }); C.sort((p, q) => p.at[2] - q.at[2] || p.at[1] - q.at[1] || p.at[0] - q.at[0]);
    return { pieces: C, cuts, pins, bad, box };
  }

  /* ---------------- files */
  function stl(parts, name) {
    const n = parts.reduce((s, p) => s + p.t.length, 0), out = new Uint8Array(84 + n * 50), dv = new DataView(out.buffer); out.set(new TextEncoder().encode(("bitGen Studio Sketcher " + (name || "")).slice(0, 79)), 0); dv.setUint32(80, n, true);
    let q = 84; parts.forEach((p) => p.t.forEach((t) => { const [a, b, c] = t.map((i) => p.v[i]), m = cross(sub(b, a), sub(c, a)), l = Math.hypot(...m) || 1; [m.map((x) => x / l), a, b, c].forEach((w) => { for (let i = 0; i < 3; i++) { dv.setFloat32(q, w[i], true); q += 4; } }); q += 2; }));
    return out;
  }
  const xml = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"), hex = (c) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(c || "")); return "#" + (m ? m[1].toUpperCase() : "BBBBBB") + "FF"; };
  function threemf(objects, name) {
    const O = root.PPOut || (typeof require === "function" ? require("./ppglb.js") : null), cols = [], res = [], items = []; let id = 2;
    const f = (x) => (Math.round(x * 1e4) / 1e4).toString();
    objects.forEach((o) => {
      const kids = o.parts.map((p) => {
        let c = cols.indexOf(hex(p.color)); if (c < 0) { cols.push(hex(p.color)); c = cols.length - 1; } const me = id++;
        res.push('  <object id="' + me + '" type="model" pid="1" pindex="' + c + '" name="' + xml(p.name || o.name) + '"><mesh><vertices>' + p.v.map((v) => '<vertex x="' + f(v[0]) + '" y="' + f(v[1]) + '" z="' + f(v[2]) + '"/>').join("") + "</vertices><triangles>" + p.t.map((t) => '<triangle v1="' + t[0] + '" v2="' + t[1] + '" v3="' + t[2] + '"/>').join("") + "</triangles></mesh></object>");
        return me;
      });
      let me = kids[0]; if (kids.length > 1) { me = id++; res.push('  <object id="' + me + '" type="model" name="' + xml(o.name) + '"><components>' + kids.map((k) => '<component objectid="' + k + '"/>').join("") + "</components></object>"); }
      const m = o.move || [0, 0, 0]; items.push('  <item objectid="' + me + '" transform="1 0 0 0 1 0 0 0 1 ' + m.map(f).join(" ") + '"/>');
    });
    const model = '<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">\n <metadata name="Title">' + xml(name || "bitGen Studio") + '</metadata>\n <metadata name="Application">bitGen Studio Sketcher</metadata>\n <resources>\n  <basematerials id="1">'
      + cols.map((c, i) => '<base name="colour ' + (i + 1) + '" displaycolor="' + c + '"/>').join("") + "</basematerials>\n" + res.join("\n") + "\n </resources>\n <build>\n" + items.join("\n") + "\n </build>\n</model>\n";
    return O.zipStore({
      "[Content_Types].xml": '<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>\n',
      "_rels/.rels": '<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>\n',
      "3D/3dmodel.model": model });
  }
  const api = Object.assign(S, { bodies, leaks, volume, surface, thick, boxOf, area2, inPoly, segDist, loopDist, fill, inside, cut, places, split, stl, threemf });
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PPSplit = api;
})(typeof window !== "undefined" ? window : globalThis);
