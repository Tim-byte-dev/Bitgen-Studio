/* pclivepaint.js — LIVE PAINT (3.114.0), window.PCLivePaint.
 *
 * Tim (verbatim): "yes please" - docs/ILLUSTRATOR-GAP.md Round E item 2.
 *
 *   LAYER ▸ 🪣 LIVE PAINT (Alt+Ctrl+X): the picked vector shapes - closed shapes AND open lines - become a LIVE PAINT
 *   GROUP. The areas their outlines close off are REGIONS, like a colouring book: the Live Paint Bucket fills the region
 *   you click with the foreground colour (Alt-click empties it); hovering lights the region up. The fills FOLLOW THE
 *   PATHS: move, reshape or add a shape in the group and the regions are found again, each fill keeping its own.
 *   Gaps (none / small / medium / large) close small openings between lines before the regions are found.
 *   ⤓ Expand = every filled region becomes an ordinary shape (the group stays, with its outlines). ✖ Release = the fills
 *   are dropped and the group is an ordinary group again.
 *   Making it: each region takes the fill of the top shape over it, and the shapes keep only their outlines (as in the
 *   other program) - the fills now live on the group's bottom layer, "Live Paint fills" (L.lpaint = {gap, fills:
 *   [{x, y, c}]}: a SEED POINT in the region and its colour).
 *   How: every shape's centreline is drawn into a WALLS mask (1 px; at 2x for smaller pictures); gaps = the walls grown by
 *   half the gap; a region = connected non-wall pixels (PCShapeBuild.regionsOf); one touching the edge of the work area
 *   is the OUTSIDE (never filled). Each filled region is painted grown into the walls up to the centreline, so
 *   neighbouring fills meet with no seam and the outlines are drawn on top. After every change a fill that is alone in
 *   its region moves its seed to the region's deepest point (its pole), so it keeps tracking the region as it moves.
 * Pure (Node: scripts/test-ie311400.js): nearestOf, regionsFrom, owners, paintRGBA, anchors, keyOf.
 */
(function (root) {
  "use strict";
  const SB = (typeof module !== "undefined" && module.exports) ? require("./pcshapebuild.js") : root.PCShapeBuild;
  const GAPS = [["none", 0], ["small", 3], ["medium", 6], ["large", 12]];   // the gap closed, picture px

  /* ================================ pure ================================ */
  /** chamfer (1, √2) distance to the nearest SEED pixel and that seed's label: seed[i] >= 0 = a seed with that label */
  function nearestOf(seed, W, H) {
    const N = W * H, d = new Float32Array(N).fill(1e9), l = new Int32Array(N).fill(-1), R2 = Math.SQRT2;
    for (let i = 0; i < N; i++) if (seed[i] >= 0) { d[i] = 0; l[i] = seed[i]; }
    const rel = (i, j, w) => { const v = d[j] + w; if (v < d[i]) { d[i] = v; l[i] = l[j]; } };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (x > 0) rel(i, i - 1, 1);
      if (y > 0) { rel(i, i - W, 1); if (x > 0) rel(i, i - W - 1, R2); if (x < W - 1) rel(i, i - W + 1, R2); }
    }
    for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
      const i = y * W + x;
      if (x < W - 1) rel(i, i + 1, 1);
      if (y < H - 1) { rel(i, i + W, 1); if (x < W - 1) rel(i, i + W + 1, R2); if (x > 0) rel(i, i + W - 1, R2); }
    }
    return { d, l };
  }
  /** walls (Uint8, > 127 = a wall) -> the regions: {lab, list [{id, key, area, x0..y1, speck, outside, px, py (pole)}], dW}.
   *  gapR = the walls grown by this many px first (closes gaps up to 2 x gapR wide) */
  function regionsFrom(walls, W, H, gapR, minArea) {
    const N = W * H, seed = new Int32Array(N);
    for (let i = 0; i < N; i++) seed[i] = walls[i] > 127 ? 0 : -1;
    const dW = nearestOf(seed, W, H).d, K = new Uint32Array(N), g = Math.max(0, +gapR || 0);
    for (let i = 0; i < N; i++) K[i] = dW[i] > g + 0.01 ? 1 : 0;
    const R = SB.regionsOf(K, W, H, minArea == null ? 4 : minArea);
    for (const r of R.list) { r.outside = r.x0 === 0 || r.y0 === 0 || r.x1 === W - 1 || r.y1 === H - 1; r.best = -1; r.px = r.x0; r.py = r.y0; }
    for (let i = 0; i < N; i++) { const id = R.lab[i]; if (id < 0) continue; const r = R.list[id]; if (dW[i] > r.best) { r.best = dW[i]; r.px = i % W; r.py = (i - (i % W)) / W; } }
    return { lab: R.lab, list: R.list, dW, W, H };
  }
  /** a region's id at a crop pixel - a seed on a wall (or a speck) takes the nearest real region within `reach` px */
  function regionAtPx(R, G, x, y, reach) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= R.W || y >= R.H) return -1;
    const i = y * R.W + x, id = R.lab[i];
    if (id >= 0 && !R.list[id].speck) return R.list[id].outside ? -1 : id;
    if (G && G.l[i] >= 0 && G.d[i] <= reach) return R.list[G.l[i]].outside ? -1 : G.l[i];
    return -1;
  }
  /** the labels real regions grow from (specks are filled by their neighbours) - nearestOf over it = who owns a wall pixel */
  function growSeed(R) { const s = new Int32Array(R.lab.length); for (let i = 0; i < s.length; i++) { const id = R.lab[i]; s[i] = id >= 0 && !R.list[id].speck ? id : -1; } return s; }
  /** fills [{x, y, c}] (crop px through toPx) -> Map region id -> the index of the fill that owns it (the later one wins) + per region how many fills sit in it */
  function owners(fills, R, G, toPx, reach) {
    const own = new Map(), count = new Map();
    (fills || []).forEach((f, k) => {
      const [x, y] = toPx(f.x, f.y), id = regionAtPx(R, G, x, y, reach);
      if (id < 0) return;
      if (!f.off) own.set(id, k); count.set(id, (count.get(id) || 0) + 1);   // 3.115.0: a dormant fill (off) is counted, never painted
    });
    return { own, count };
  }
  const hexRgb = (h) => { const n = parseInt(String(h || "#000000").replace("#", "").slice(0, 6), 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  /** 3.115.0: a fill with a gradient or a mesh (drawn through its region's mask, not pixel by pixel) */
  const hasGrad = (f) => !!(f && (f.g || f.m));
  /** the fills' pixels (RGBA, crop size): every pixel of a filled region + the wall pixels it is nearest to within `grow`
   *  (flat colours only - gradient / mesh fills are drawn by the editor through grownMask) */
  function paintRGBA(R, G, own, fills, grow) {
    const N = R.W * R.H, out = new Uint8ClampedArray(N * 4), col = new Map();
    for (const [id, k] of own) if (!hasGrad(fills[k])) col.set(id, hexRgb(fills[k].c));
    if (!col.size) return out;
    for (let i = 0; i < N; i++) {
      const id = G.l[i]; if (id < 0 || G.d[i] > grow) continue;
      const c = col.get(id); if (!c) continue;
      const o = i * 4; out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2]; out[o + 3] = 255;
    }
    return out;
  }
  /** one region's grown pixels as a mask (Expand) */
  function grownMask(R, G, id, grow) { const m = new Uint8Array(R.W * R.H); for (let i = 0; i < m.length; i++) if (G.l[i] === id && G.d[i] <= grow) m[i] = 255; return m; }
  /** a fill alone in its region moves its seed to the region's pole (crop px back to picture px through fromPx) */
  function anchors(fills, R, G, toPx, fromPx, reach) {
    const O = owners(fills, R, G, toPx, reach); let moved = 0;
    for (const [id, k] of O.own) {
      if (O.count.get(id) !== 1) continue;
      const r = R.list[id], [x, y] = fromPx(r.px + 0.5, r.py + 0.5), f = fills[k];
      if (Math.abs(f.x - x) > 0.01 || Math.abs(f.y - y) > 0.01) { f.x = Math.round(x * 100) / 100; f.y = Math.round(y * 100) / 100; moved++; }
    }
    return moved;
  }
  /** 3.115.0: the fills carried over an edit by OVERLAP (a line pushed through a filled area no longer makes its colour
   *  jump to the nearest area). Each new region takes the fill of the old region most of its pixels came from: if a fill of
   *  that old region (its own, or a dormant one it swallowed in a merge) has its seed inside the new region, that one (its
   *  own first) - so two areas that merged part again with their own colours; otherwise the old region's own fill, with a
   *  new seed at the region's pole (a split area keeps its colour on both halves). Fills that lose every region stay as
   *  DORMANT (off: true) while their seed is in a region (at most 32). O / N = {R, G, toPx, reach} of the old / new regions
   *  (N + fromPx); oldIdx(i) = the old crop pixel under new crop pixel i (-1 = none). Returns the new fills list. */
  function transfer(fills, O, N, oldIdx) {
    const fam = new Map(), at = (S, f) => { const [x, y] = S.toPx(f.x, f.y); return regionAtPx(S.R, S.G, x, y, S.reach); };
    fills.forEach((f, k) => { const r = at(O, f); if (r < 0) return; const e = fam.get(r) || { live: -1, dorm: [] }; if (f.off) e.dorm.push(k); else e.live = k; fam.set(r, e); });
    const L = N.R.list, hist = L.map(() => new Map());
    for (let i = 0; i < N.R.lab.length; i++) {
      const n = N.R.lab[i]; if (n < 0 || L[n].outside || L[n].speck) continue;
      const j = oldIdx(i); if (j < 0) continue;
      const o = O.R.lab[j]; if (o < 0 || O.R.list[o].outside || O.R.list[o].speck) continue;
      hist[n].set(o, (hist[n].get(o) || 0) + 1);
    }
    const seedIn = fills.map((f) => at(N, f)), pick = [];
    L.forEach((r, n) => {
      if (r.outside || r.speck) return;
      let src = -1, best = 0; for (const [o, c] of hist[n]) if (c > best) { best = c; src = o; }
      const e = src >= 0 ? fam.get(src) : null; if (!e || e.live < 0) return;
      const cand = [e.live].concat(e.dorm).filter((k) => seedIn[k] === n);
      pick.push(cand.length ? { n, k: cand[0], via: true } : { n, k: e.live, via: false });
    });
    const out = [], used = new Set(), r2 = (v) => Math.round(v * 100) / 100, live = (f) => { const c = Object.assign({}, f); delete c.off; return c; };
    for (const p of pick) if (p.via) { used.add(p.k); out.push(live(fills[p.k])); }
    for (const p of pick) if (!p.via) { used.add(p.k); const r = L[p.n], [x, y] = N.fromPx(r.px + 0.5, r.py + 0.5); out.push(Object.assign(live(fills[p.k]), { x: r2(x), y: r2(y) })); }
    const dorm = fills.filter((f, k) => !used.has(k) && seedIn[k] >= 0).map((f) => Object.assign({}, f, { off: true }));
    return out.concat(dorm.slice(-32));
  }
  /** 3.115.0: the EDGES - every outline cut where it crosses (or touches) another one or itself. polys [{id, sub, pts, closed}]
   *  -> pieces [{id, sub, a, b (where it starts / ends along its outline, 0..1; a > b = it runs over the start of a closed
   *  one), pts, mid (its middle, 0..1)}] */
  function edgesOf(polys, cell) {
    const C = cell || 24, P = polys.map((q) => {
      const pts = q.closed && q.pts.length > 2 && (q.pts[0][0] !== q.pts[q.pts.length - 1][0] || q.pts[0][1] !== q.pts[q.pts.length - 1][1]) ? q.pts.concat([q.pts[0]]) : q.pts;
      const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      return { q, pts, cum, len: cum[cum.length - 1] || 1, cuts: [] };
    });
    const grid = new Map(), key = (x, y) => x + "," + y;
    P.forEach((p, a) => { for (let i = 0; i + 1 < p.pts.length; i++) {
      const [x0, y0] = p.pts[i], [x1, y1] = p.pts[i + 1];
      for (let gx = Math.floor(Math.min(x0, x1) / C); gx <= Math.floor(Math.max(x0, x1) / C); gx++) for (let gy = Math.floor(Math.min(y0, y1) / C); gy <= Math.floor(Math.max(y0, y1) / C); gy++) { const k = key(gx, gy); (grid.get(k) || grid.set(k, []).get(k)).push([a, i]); }
    } });
    const seen = new Set();
    for (const list of grid.values()) for (let u = 0; u < list.length; u++) for (let v = u + 1; v < list.length; v++) {
      let [a, i] = list[u], [b, j] = list[v]; if (a > b || (a === b && i > j)) [a, i, b, j] = [b, j, a, i];
      const pa = P[a], pb = P[b];
      if (a === b) { const n = pa.pts.length - 1; if (Math.abs(i - j) <= 1 || (pa.q.closed && ((i === 0 && j === n - 1) || (j === 0 && i === n - 1)))) continue; }
      const id = a + ":" + i + ":" + b + ":" + j; if (seen.has(id)) continue; seen.add(id);
      const [x1, y1] = pa.pts[i], [x2, y2] = pa.pts[i + 1], [x3, y3] = pb.pts[j], [x4, y4] = pb.pts[j + 1];
      const d = (x2 - x1) * (y4 - y3) - (y2 - y1) * (x4 - x3); if (Math.abs(d) < 1e-9) continue;
      const t = ((x3 - x1) * (y4 - y3) - (y3 - y1) * (x4 - x3)) / d, s = ((x3 - x1) * (y2 - y1) - (y3 - y1) * (x2 - x1)) / d;
      if (t < -1e-9 || t > 1 + 1e-9 || s < -1e-9 || s > 1 + 1e-9) continue;
      pa.cuts.push(pa.cum[i] + t * (pa.cum[i + 1] - pa.cum[i])); pb.cuts.push(pb.cum[j] + s * (pb.cum[j + 1] - pb.cum[j]));
    }
    // a line that ends ON another outline (a T) cuts it there too
    const near = (p, x, y) => { let best = 1.2, at = -1; for (let i = 0; i + 1 < p.pts.length; i++) { const [ax, ay] = p.pts[i], [bx, by] = p.pts[i + 1], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)), dd = Math.hypot(ax + t * dx - x, ay + t * dy - y); if (dd < best) { best = dd; at = p.cum[i] + t * (p.cum[i + 1] - p.cum[i]); } } return at; };
    P.forEach((p, a) => { if (p.q.closed) return; for (const e of [p.pts[0], p.pts[p.pts.length - 1]]) P.forEach((o, b) => { if (b === a) return; const s = near(o, e[0], e[1]); if (s >= 0) o.cuts.push(s); }); });
    const out = [], sub = (p, s0, s1) => {   // the polyline between two lengths (s1 < s0: over the start)
      const pts = [], at = (s) => { let i = 1; while (i < p.cum.length - 1 && p.cum[i] < s) i++; const t = (s - p.cum[i - 1]) / Math.max(1e-9, p.cum[i] - p.cum[i - 1]); return [p.pts[i - 1][0] + (p.pts[i][0] - p.pts[i - 1][0]) * t, p.pts[i - 1][1] + (p.pts[i][1] - p.pts[i - 1][1]) * t]; };
      const run = (u0, u1) => { pts.push(at(u0)); for (let i = 0; i < p.cum.length; i++) if (p.cum[i] > u0 && p.cum[i] < u1) pts.push(p.pts[i]); pts.push(at(u1)); };
      if (s1 >= s0) run(s0, s1); else { run(s0, p.len); pts.pop(); run(0, s1); }
      return pts;
    };
    for (const p of P) {
      const cs = p.cuts.filter((s) => s > 0.5 && s < p.len - 0.5).sort((x, y) => x - y).filter((s, i, A) => !i || s - A[i - 1] > 0.5);
      const f = (s) => s / p.len, push = (s0, s1) => { const L0 = s1 >= s0 ? s1 - s0 : p.len - s0 + s1; out.push({ id: p.q.id, sub: p.q.sub, a: f(s0), b: f(s1), mid: f((s0 + L0 / 2) % p.len), pts: sub(p, s0, s1), closed: !!p.q.closed }); };
      if (p.q.closed) { if (cs.length < 2) push(0, p.len); else for (let i = 0; i < cs.length; i++) push(cs[i], cs[(i + 1) % cs.length]); }
      else { const b = [0].concat(cs, [p.len]); for (let i = 0; i + 1 < b.length; i++) push(b[i], b[i + 1]); }
    }
    return out;
  }
  /** 3.117.0: a width profile [{t, w}] (0..1 along the whole part) cut to the piece a..b and spread over it again */
  function profileOf(vw, a, b, widthAt) {
    if (!Array.isArray(vw) || vw.length < 2 || !widthAt) return vw;
    if (a > b) { const w = widthAt(vw, (a + b + 1) / 2 % 1); return [{ t: 0, w }, { t: 1, w }]; }   // over a closed outline's start: its middle width
    const span = Math.max(1e-6, b - a), r4 = (v) => Math.round(v * 1e4) / 1e4;
    return [{ t: 0, w: r4(widthAt(vw, a)) }].concat(vw.filter((v) => v.t > a + 1e-6 && v.t < b - 1e-6).sort((x, y) => x.t - y.t).map((v) => ({ t: r4((v.t - a) / span), w: v.w })), [{ t: 1, w: r4(widthAt(vw, b)) }]);
  }
  /** 3.117.0: a VECTOR LINE's edge as a vector line of its own: arrowheads only where the edge reaches the line's own ends,
   *  its width profile cut to the edge (anchor = PCPath.anchor) */
  function pieceShape(s, e, col, w, anchor, widthAt) {
    const L0 = s.line || {}, ln = Object.assign({}, L0, { start: !e.closed && e.a < 1e-6 ? L0.start : "none", end: !e.closed && e.b > 1 - 1e-6 ? L0.end : "none" });
    if (Array.isArray(L0.vw)) ln.vw = profileOf(L0.vw, e.a, e.b, widthAt);
    return Object.assign({}, s, { appear: null, kind: "path", path: { subs: [{ closed: false, op: "add", pts: e.pts.map(([x, y]) => anchor(x, y)) }] }, fillOn: false, strokeOn: true, stroke: col, strokeW: w, line: ln });
  }
  /** is the point t (0..1 along an outline) on the piece? (a > b = it runs over the start) */
  const onPiece = (e, t) => (e.a <= e.b ? t >= e.a - 1e-9 && t <= e.b + 1e-9 : t >= e.a - 1e-9 || t <= e.b + 1e-9);
  /** an edge's own look (edges [{id, sub, t, c (null = no outline), w}]) -> the piece each one is on; a look alone on its
   *  piece moves its t to the piece's middle (it follows the outline as it is cut differently) */
  function edgeLooks(pieces, looks) {
    const m = new Map(), n = new Map();
    (looks || []).forEach((o, k) => { const i = pieces.findIndex((e) => e.id === o.id && e.sub === o.sub && onPiece(e, o.t)); if (i < 0) return; m.set(i, k); n.set(i, (n.get(i) || 0) + 1); });
    for (const [i, k] of m) if (n.get(i) === 1) looks[k].t = Math.round(pieces[i].mid * 1e4) / 1e4;
    return m;   // piece index -> look index (the later one wins)
  }
  /** what the fills depend on: the picture size, the gap, the fills, and every member's shape and visibility */
  function keyOf(w, h, lp, members) { return JSON.stringify([w, h, lp && lp.gap, lp && lp.fills, lp && lp.edges, members.map((L) => [L.id, L.shape, !!L._shown])]); }

  /* ================================ the editor ================================ */
  const cache = new WeakMap();   // the fills layer -> its worked-out regions and picture (never cloned with the layer)
  const eds = [];                // the editors (layers -> the editor that holds them)
  let pending = null;            // the document being rendered (D.render) - its layers

  function install(E) {
    const S = E.S, D = E.D, Q = root.PCPath, doc = E.doc || root.document, say = E.say;
    if (!E.tools || !Q || !Q.fromMask || !D || !E.ui || !E.ui.addCmd || !SB) return;
    eds.push(E);
    const newC = (w, h) => { const c = doc.createElement("canvas"); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
    const isShape = (L) => !!(L && L.type === "shape" && L.shape && !L.shape.dim && !L.vblend && !L.lpaint);
    const groupOf = (F, layers) => (F && F.parent != null ? layers.find((x) => x.id === F.parent) : null);
    const r2 = (v) => Math.round(v * 100) / 100;
    /** the shapes whose outlines make the regions: every shape in the group, at any depth, that is shown */
    function members(F, layers) {
      const G = groupOf(F, layers); if (!G) return [];
      return D.descendants(layers, G.id).filter((L) => L !== F && isShape(L)).map((L) => { L._shown = D.shown(layers, L); return L; }).filter((L) => L._shown);
    }
    /** a shape's outline as polylines (picture px) - sub = its index in the path */
    function polys(L) {
      const s = JSON.parse(JSON.stringify(L.shape)); let p;
      if (s.kind === "path") { Q.fitShape(s); p = s.path; } else p = Q.fromShape(s);
      return ((p && p.subs) || []).map((q, i) => ({ id: L.id, sub: i, pts: Q.flatten(q, 0.25), closed: !!q.closed })).filter((q) => q.pts.length > 1);
    }
    /** a shape's own outline: width + colour (a line kind always has one) */
    const lookOf = (s) => (s.kind === "line" ? { w: Math.max(1, s.strokeW || 4), c: (s.strokeOn ? s.stroke : s.fill) || "#000000" } : { w: s.strokeOn ? +s.strokeW || 0 : 0, c: s.stroke || "#000000" });
    /** work out the regions (and the edges) of a fills layer F (the document's layers, its size) */
    function compute(F, layers, w, h) {
      const ms = members(F, layers), lp = F.lpaint, gap = Math.max(0, +lp.gap || 0);
      const K = w * h <= 1.3e6 ? 2 : 1, M = 4 + gap, all = [].concat(...ms.map(polys));
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const q of all) for (const [x, y] of q.pts) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
      const C = { K, gapR: (gap / 2) * K, members: ms, edges: edgesOf(all) };
      if (x0 === Infinity) { Object.assign(C, { ox: 0, oy: 0, cw: 1, ch: 1, R: null }); return C; }
      // the work area: the outlines' box + a margin, kept near the picture
      x0 = Math.max(-w, Math.floor(x0 - M)); y0 = Math.max(-h, Math.floor(y0 - M)); x1 = Math.min(2 * w, Math.ceil(x1 + M)); y1 = Math.min(2 * h, Math.ceil(y1 + M));
      const cw = Math.max(2, Math.round((x1 - x0) * K)), ch = Math.max(2, Math.round((y1 - y0) * K));
      const c = newC(cw, ch), g = c.getContext("2d");
      g.setTransform(K, 0, 0, K, -x0 * K, -y0 * K); g.strokeStyle = "#000"; g.lineWidth = 1; g.lineJoin = "round"; g.lineCap = "round";
      for (const q of all) { g.beginPath(); q.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (q.closed) g.closePath(); g.stroke(); }
      const d = g.getImageData(0, 0, cw, ch).data, walls = new Uint8Array(cw * ch);
      for (let i = 0; i < walls.length; i++) walls[i] = d[i * 4 + 3] > 40 ? 255 : 0;
      const R = regionsFrom(walls, cw, ch, C.gapR, 4 * K * K), Gn = nearestOf(growSeed(R), cw, ch);
      Object.assign(C, { ox: x0, oy: y0, cw, ch, R, Gn, grow: C.gapR + K + 1.5, reach: C.gapR + 2 * K + 2 });
      C.toPx = (x, y) => [(x - x0) * K, (y - y0) * K]; C.fromPx = (x, y) => [x / K + x0, y / K + y0];
      return C;
    }
    /** a region's box in picture px */
    const boxOf = (C, r) => ({ x: C.ox + r.x0 / C.K, y: C.oy + r.y0 / C.K, w: (r.x1 - r.x0 + 1) / C.K, h: (r.y1 - r.y0 + 1) / C.K });
    /** the style a fill draws with (a gradient / mesh over its own box, or its region's) */
    const styleOf = (f) => ({ fill: f.c || "#000000", fillGrad: f.g || null, meshFill: f.m || null });
    /** the fills' picture for F (worked out again only when what it depends on changed) */
    function ensure(F, layers, w, h, force) {
      const ms = members(F, layers), key = keyOf(w, h, F.lpaint, ms), old = cache.get(F);
      if (old && old.key === key && !force) return old;
      // the regions are found again only when the outlines / the gap / the size changed - a new fill only repaints
      const gkey = keyOf(w, h, { gap: F.lpaint.gap }, ms), same = old && old.gkey === gkey && !force;
      const C = same ? Object.assign({}, old) : compute(F, layers, w, h), lp = F.lpaint;
      C.gkey = gkey;
      // 3.115.0: the outlines changed and the fills did not - carry the fills over by overlap (no jumping colours)
      if (!same && old && old.R && C.R && old.fillsAt === JSON.stringify(lp.fills || [])) {
        const map = (i) => { const x = i % C.cw, y = (i - x) / C.cw, px = x / C.K + C.ox, py = y / C.K + C.oy, ox = Math.floor((px - old.ox) * old.K), oy = Math.floor((py - old.oy) * old.K); return ox < 0 || oy < 0 || ox >= old.cw || oy >= old.ch ? -1 : oy * old.cw + ox; };
        lp.fills = transfer(lp.fills || [], old, C, map);
      }
      if (C.R) anchors(lp.fills || [], C.R, C.Gn, C.toPx, C.fromPx, C.reach);   // the seeds follow their regions
      C.looks = edgeLooks(C.edges || [], lp.edges || []);                         // 3.115.0: the edges with their own look
      C.key = keyOf(w, h, lp, ms); C.fillsAt = JSON.stringify(lp.fills || []);
      C.own = C.R ? owners(lp.fills || [], C.R, C.Gn, C.toPx, C.reach).own : new Map();
      C.pic = null;
      if (C.R && C.own.size) {
        C.pic = newC(C.cw, C.ch); const pg = C.pic.getContext("2d"), id = pg.createImageData(C.cw, C.ch);
        id.data.set(paintRGBA(C.R, C.Gn, C.own, lp.fills, C.grow)); pg.putImageData(id, 0, 0);
        // 3.115.0: gradient / mesh fills - drawn through their region's grown mask
        for (const [r, k] of C.own) {
          const f = lp.fills[k]; if (!hasGrad(f) || !D.gradStyle) continue;
          const reg = C.R.list[r], pad = Math.ceil(C.grow + 1), bx = Math.max(0, reg.x0 - pad), by = Math.max(0, reg.y0 - pad), bw = Math.min(C.cw, reg.x1 + pad + 1) - bx, bh = Math.min(C.ch, reg.y1 + pad + 1) - by;
          const t = newC(bw, bh), tg = t.getContext("2d"), m = tg.createImageData(bw, bh);
          for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const i = (y + by) * C.cw + x + bx; if (C.Gn.l[i] === r && C.Gn.d[i] <= C.grow) m.data[(y * bw + x) * 4 + 3] = 255; }
          tg.putImageData(m, 0, 0); tg.globalCompositeOperation = "source-in"; tg.setTransform(C.K, 0, 0, C.K, -C.ox * C.K - bx, -C.oy * C.K - by);
          const box = f.box ? { x: f.box[0], y: f.box[1], w: f.box[2], h: f.box[3] } : boxOf(C, reg);
          tg.fillStyle = D.gradStyle(tg, styleOf(f), box); tg.fillRect(C.ox + bx / C.K, C.oy + by / C.K, bw / C.K, bh / C.K);
          pg.drawImage(t, bx, by);
        }
      }
      cache.set(F, C); C.hl = null; C.drawn = null;   // drawn = the key the fills layer last drew with (a shape's own redraw may work it out first)
      return C;
    }
    const where = (F) => (pending && pending.layers.includes(F) ? pending : S.layers.includes(F) ? { layers: S.layers, w: S.w, h: S.h } : null);
    const stateOf = (F, force) => { const at = where(F); return at && F.lpaint ? ensure(F, at.layers, at.w, at.h, force) : null; };
    E.livePaintDraw = (g, F) => {
      const C = stateOf(F) || cache.get(F); if (!C) return; C.drawn = C.key; if (!C.pic) return;
      g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(C.pic, C.ox, C.oy, C.cw / C.K, C.ch / C.K); g.restore();
    };
    /** the fills layer of the Live Paint group a layer is in (any depth), in these layers */
    function lpIn(L, layers) {
      for (let p = L.parent, n = 0; p != null && n < 60; n++) { const F = layers.find((x) => x.parent === p && x.lpaint); if (F) return F; const P = layers.find((x) => x.id === p); p = P ? P.parent : null; }
      return null;
    }
    const looksFor = (F, L) => !!(F && F.lpaint && (F.lpaint.edges || []).some((o) => o.id === L.id));
    /** 3.115.0: a shape whose edges have their own look - its fill (if any), then its outline piece by piece */
    E.livePaintMember = (g, L, c) => {
      if (!S.layers.some((x) => x.lpaint) && !(pending && pending.layers.some((x) => x.lpaint))) return;
      const at = pending && pending.layers.includes(L) ? pending : { layers: S.layers };
      const F = lpIn(L, at.layers); if (!looksFor(F, L)) return;
      const C = stateOf(F); if (!C || !C.edges) return;
      const s = L.shape, own = lookOf(s), mine = C.edges.map((e, i) => [e, i]).filter(([e]) => e.id === L.id), looks = F.lpaint.edges;
      g.clearRect(0, 0, c.width, c.height);
      if (s.fillOn !== false && s.kind !== "line" && !s.line) D.drawShape(g, Object.assign({}, s, { strokeOn: false }));
      const line = (e, w, col, cap) => { g.save(); g.lineWidth = w; g.strokeStyle = col; g.lineJoin = "round"; g.lineCap = cap; if (cap === "round" && s.dash && g.setLineDash) g.setLineDash([w * 3, w * 2]); g.beginPath(); e.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.restore(); };
      if (s.line && Q.anchor) {   // 3.117.0: a vector line keeps its arrowheads (on its own ends) and its width profile
        const VL = root.PCVarLine, wa = VL && VL.widthAt;
        for (const [e, i] of mine) { const o = C.looks.has(i) ? looks[C.looks.get(i)] : null, col = o ? o.c : own.c, w = o ? +o.w || own.w || 2 : own.w; if (col && w > 0) D.drawShape(g, pieceShape(s, e, col, w, Q.anchor, wa)); }
        return;
      }
      for (const [e, i] of mine) if (!C.looks.has(i) && own.w > 0) line(e, own.w, own.c, "round");
      for (const [e, i] of mine) { if (!C.looks.has(i)) continue; const o = looks[C.looks.get(i)]; if (o.c) line(e, +o.w || own.w || 2, o.c, "butt"); }
    };
    // before the document is drawn: a fills layer whose shapes changed is drawn again (the fills follow the paths)
    if (!D.render._lp) {
      const r0 = D.render;
      D.render = function (dc, env) {
        try {
          if (dc && dc.layers) for (const F of dc.layers) {
            if (!F.lpaint) continue;
            const old = cache.get(F), key = keyOf(dc.w, dc.h, F.lpaint, members(F, dc.layers));
            if (!old || old.key !== key || old.drawn !== old.key) {
              pending = { layers: dc.layers, w: dc.w, h: dc.h };
              try { D.rasterize(F); for (const L of members(F, dc.layers)) if (looksFor(F, L)) D.rasterize(L); } finally { pending = null; }
            }
          }
        } catch (e) { pending = null; }
        return r0.apply(this, arguments);
      };
      D.render._lp = true;
    }

    /* ---- the Live Paint group */
    const opt = Object.assign({ gap: 0, paint: "both", fillKind: "colour", angle: 0 }, E.store.get("livepaint", {}));
    const keep = () => E.store.set("livepaint", opt);
    /** the fills layer of the Live Paint group the layer L is part of (L itself, its group or a shape in it) */
    function lpOf(L) {
      if (!L) return null;
      if (L.lpaint) return L;
      if (L.type === "group") { const F = S.layers.find((x) => x.parent === L.id && x.lpaint); if (F) return F; }
      return lpIn(L, S.layers);
    }
    let cur = null, prevTool = null, hov = null;
    function make() {
      if (!S.w) return say("open a document first");
      const A = E.layer(), F0 = lpOf(A);
      if (F0) { cur = F0; return enter(); }
      const ids = new Set((S.picks || []).concat(A ? [A.id] : []));
      let G = null, Ls = S.layers.filter((L) => ids.has(L.id) && isShape(L) && !L.locked);
      if (!Ls.length && A && A.type === "group") { G = A; Ls = D.descendants(S.layers, A.id).filter((L) => isShape(L) && !L.locked); }
      if (!Ls.length) return say("Live Paint: pick the shapes or lines to paint between (Ctrl-click in Layers), or a group of them");
      let F = null;
      const n = S.layers.filter((x) => x.lpaint).length + 1;
      E.structOp("make live paint", () => {
        if (!G) { G = E.makeLayer("Live Paint " + n, S.w, S.h, "group"); S.layers = D.group(S.layers, Ls.map((L) => L.id), G); }
        else if (!/live paint/i.test(G.name)) G.name = G.name + " (live paint)";
        F = E.makeLayer("Live Paint fills", S.w, S.h, "shape");
        F.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "path", path: { subs: [] }, fillOn: false, strokeOn: false });
        F.lpaint = { gap: opt.gap, fills: [], edges: [] };
        const kidsAt = D.descendants(S.layers, G.id).map((x) => S.layers.indexOf(x)), at = kidsAt.length ? Math.min(...kidsAt) : S.layers.indexOf(G);
        F.parent = G.id; S.layers.splice(at, 0, F);
        // each region takes the fill of the top shape over it (3.115.0: its gradient / mesh too); the shapes keep only their outlines
        const C = ensure(F, S.layers, S.w, S.h, true);
        if (C.R) {
          const tops = Ls.slice().sort((a, b) => S.layers.indexOf(b) - S.layers.indexOf(a));
          const masks = tops.map((L) => {
            if (L.shape.fillOn === false || L.shape.kind === "line" || L.shape.line) return null;
            const c = newC(C.cw, C.ch), g = c.getContext("2d"); g.setTransform(C.K, 0, 0, C.K, -C.ox * C.K, -C.oy * C.K);
            D.drawShape(g, Object.assign({}, L.shape, { appear: null, fill: "#000000", fillOn: true, fillGrad: null, meshFill: null, strokeOn: false, spot: null, tfill: null }));
            return g.getImageData(0, 0, C.cw, C.ch).data;
          });
          for (const r of C.R.list) {
            if (r.outside || r.speck) continue;
            const i = r.py * C.cw + r.px, k = masks.findIndex((m) => m && m[i * 4 + 3] > 127);
            if (k < 0) continue;
            const s = tops[k].shape, [x, y] = C.fromPx(r.px + 0.5, r.py + 0.5), f = { x: r2(x), y: r2(y), c: s.fill || "#000000" };
            if (s.fillGrad || s.meshFill) {
              if (s.fillGrad) f.g = JSON.parse(JSON.stringify(s.fillGrad)); if (s.meshFill) f.m = JSON.parse(JSON.stringify(s.meshFill));
              const b = s.kind === "path" ? Q.bbox(s.path) : { x: Math.min(s.x, s.x + s.w), y: Math.min(s.y, s.y + s.h), w: Math.abs(s.w), h: Math.abs(s.h) };
              if (b) f.box = [r2(b.x), r2(b.y), r2(b.w), r2(b.h)];   // the gradient keeps the shape's box
            }
            F.lpaint.fills.push(f);
          }
          for (const L of Ls) if (L.shape.fillOn !== false && L.shape.kind !== "line" && !L.shape.line) { L.shape = Object.assign({}, L.shape, { fillOn: false }); D.rasterize(L); }
        }
        cache.delete(F); D.rasterize(F);
        S.active = S.layers.indexOf(G);
      });
      cur = F; enter();
      const C = cache.get(F), nR = C && C.R ? C.R.list.filter((r) => !r.outside && !r.speck).length : 0;
      say(`Live Paint: ${Ls.length} shape(s), ${nR} region(s), ${C && C.edges ? C.edges.length : 0} edge(s) - click a region or an edge to paint it, Alt-click empties it; move or reshape the shapes and the fills follow`);
      return F;
    }
    function enter() {
      prevTool = S.tool !== "livepaint" ? S.tool : prevTool;
      const B = root.H3Busy;
      if (B && B.heavy && S.w * S.h > 1.5e6) B.heavy("Finding the regions", async () => stateOf(cur)).then(() => E.setTool("livepaint"));
      else { stateOf(cur); E.setTool("livepaint"); }
    }
    function done() { hov = null; E.setTool(prevTool && prevTool !== "livepaint" ? prevTool : "move"); say("Live Paint: done"); }
    /** the region under a picture point in the fills layer F (-1 = none: a wall or the outside) */
    function regionAt(F, fx, fy) { const C = F && stateOf(F); if (!C || !C.R) return -1; const [x, y] = C.toPx(fx, fy); return regionAtPx(C.R, null, x, y, 0); }
    /** 3.115.0: the edge (piece index) within `tol` picture px of a point in F (-1 = none) */
    function edgeAt(F, fx, fy, tol) {
      const C = F && stateOf(F); if (!C || !C.edges) return -1;
      let best = tol == null ? 4 : tol, at = -1;
      C.edges.forEach((e, k) => { for (let i = 0; i + 1 < e.pts.length; i++) { const [ax, ay] = e.pts[i], [bx, by] = e.pts[i + 1], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((fx - ax) * dx + (fy - ay) * dy) / L2)), d = Math.hypot(ax + t * dx - fx, ay + t * dy - fy); if (d < best) { best = d; at = k; } } });
      return at;
    }
    /** what the bucket is over: an edge (when edges are painted) first, then a region - the current group first */
    function hit(fx, fy) {
      const list = [cur].concat(S.layers.filter((x) => x.lpaint && x !== cur).reverse()).filter((F) => F && S.layers.includes(F));
      const tol = 5 / Math.max(0.05, S.zoom || 1);
      if (opt.paint !== "fills") for (const F of list) { const e = edgeAt(F, fx, fy, tol); if (e >= 0) return { F, e, r: -1 }; }
      if (opt.paint !== "edges") for (const F of list) { const r = regionAt(F, fx, fy); if (r >= 0) return { F, r }; }
      return null;
    }
    /** the bucket's fill: the foreground colour, or (3.115.0) a gradient foreground -> background at the bar's angle */
    const bucketFill = () => (opt.fillKind === "gradient" ? { c: S.fg || "#000000", g: { type: "linear", angle: +opt.angle || 0, c1: S.fg || "#000000", c2: S.bg || "#ffffff" } } : { c: S.fg || "#000000" });
    /** fill (a fill {c, g?, m?} or a colour) or empty (null) the region r of F - one undo step */
    function paint(F, r, fill, fx, fy) {
      const C = stateOf(F); if (!C || !C.R) return false;
      const f0 = typeof fill === "string" ? { c: fill } : fill;
      E.setLayer(F, f0 ? "live paint fill" : "live paint: empty", (x) => {
        const drop = new Set(); x.lpaint.fills.forEach((f, k) => { const [px, py] = C.toPx(f.x, f.y); if (regionAtPx(C.R, C.Gn, px, py, C.reach) === r) drop.add(k); });
        if (!f0 && !drop.size) return false;
        const fills = x.lpaint.fills.filter((f, k) => !drop.has(k));
        if (f0) { const pr = C.R.list[r], [sx, sy] = fx != null ? [fx, fy] : C.fromPx(pr.px + 0.5, pr.py + 0.5); fills.push(Object.assign({ x: r2(sx), y: r2(sy) }, JSON.parse(JSON.stringify(f0)))); }
        x.lpaint = Object.assign({}, x.lpaint, { fills });
      });
      E.drawOverlay();
      return true;
    }
    /** 3.115.0: an edge (piece index k of F) its own colour, no outline (null), or back to its shape's outline ("reset") - one undo step */
    function paintEdge(F, k, colour) {
      const C = stateOf(F); if (!C || !C.edges || !C.edges[k]) return false;
      const e = C.edges[k], L = S.layers.find((x) => x.id === e.id); if (!L) return false;
      E.setLayer(F, colour === "reset" ? "live paint: edge back" : colour ? "live paint edge" : "live paint: no edge", (x) => {
        const edges = (x.lpaint.edges || []).filter((o) => !(o.id === e.id && o.sub === e.sub && onPiece(e, o.t)));
        if (colour !== "reset") edges.push({ id: e.id, sub: e.sub, t: Math.round(e.mid * 1e4) / 1e4, c: colour || null, w: lookOf(L.shape).w || 2 });
        x.lpaint = Object.assign({}, x.lpaint, { edges });
        D.rasterize(x); D.rasterize(L);
      });
      E.drawOverlay();
      return true;
    }
    function setGap(F, v) {
      opt.gap = Math.max(0, +v || 0); keep();
      if (F) E.setLayer(F, "live paint gaps", (x) => { x.lpaint = Object.assign({}, x.lpaint, { gap: opt.gap }); });
      E.renderOptions(); E.drawOverlay();
    }
    /** an angle-based gradient pinned to the box it was drawn over (an expanded shape has a box of its own) */
    function fixedGrad(g, b) {
      if (!g || g.x0 != null || !b) return g;
      const a = (+g.angle || 0) * Math.PI / 180, cx = b.x + b.w / 2, cy = b.y + b.h / 2, r = Math.abs(b.w * Math.cos(a)) / 2 + Math.abs(b.h * Math.sin(a)) / 2;
      return Object.assign({}, g, { x0: r2(cx - Math.cos(a) * r), y0: r2(cy + Math.sin(a) * r), x1: r2(cx + Math.cos(a) * r), y1: r2(cy - Math.sin(a) * r) });
    }
    /** ⤓ Expand: each filled region an ordinary shape (where the fills layer was); a shape with edges of their own look
     *  becomes one line per edge (3.115.0); the group stays, with its outlines */
    function expand(F) {
      F = F || cur; if (!F || !F.lpaint) return say("Live Paint: pick a Live Paint group first");
      const C = stateOf(F, true); let made = [], lines = 0;
      const G = groupOf(F, S.layers), base = G ? G.name.replace(/ \(live paint\)$/, "") : "Live Paint";
      E.structOp("expand live paint", () => {
        const at = S.layers.indexOf(F);
        made = C && C.R ? [...C.own].map(([r, k], j) => {
          const f = F.lpaint.fills[k], m = grownMask(C.R, C.Gn, r, C.grow + 1), X = E.makeLayer(`${base} fill ${j + 1}`, S.w, S.h, "shape");
          const path = Q.transform(Q.fromMask(m, C.cw, C.ch, 0.8, 4 * C.K * C.K), [1 / C.K, 0, 0, 1 / C.K, C.ox, C.oy]);
          X.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "path", path, fill: f.c, fillOn: true, strokeOn: false });
          if (f.g) X.shape.fillGrad = fixedGrad(JSON.parse(JSON.stringify(f.g)), f.box ? { x: f.box[0], y: f.box[1], w: f.box[2], h: f.box[3] } : boxOf(C, C.R.list[r]));
          if (f.m) X.shape.meshFill = JSON.parse(JSON.stringify(f.m));
          Q.syncShape(X.shape); X.parent = F.parent; D.rasterize(X); return X;
        }).filter((X) => X.shape.path && X.shape.path.subs && X.shape.path.subs.length) : [];
        // the shapes whose edges have their own look: one line layer per edge that shows
        for (const L of members(F, S.layers)) {
          if (!looksFor(F, L) || !C || !C.edges) continue;
          const own = lookOf(L.shape), parts = [];
          C.edges.forEach((e, i) => {
            if (e.id !== L.id) return;
            const o = C.looks.has(i) ? F.lpaint.edges[C.looks.get(i)] : null, w = o ? +o.w || own.w || 2 : own.w, col = o ? o.c : own.c;
            if (!col || !(w > 0)) return;
            const X = E.makeLayer(`${L.name} edge ${parts.length + 1}`, S.w, S.h, "shape");
            X.shape = L.shape.line && Q.anchor ? pieceShape(L.shape, e, col, w, Q.anchor, root.PCVarLine && root.PCVarLine.widthAt) : Object.assign({}, D.SHAPE_DEFAULT, { kind: "path", path: { subs: [Q.fromPolygon(e.pts, false, 0.3, 35)] }, fillOn: false, strokeOn: true, stroke: col, strokeW: w, fill: col });
            Q.syncShape(X.shape); X.parent = L.parent; D.rasterize(X); parts.push(X);
          });
          const i = S.layers.indexOf(L);
          if (L.shape.fillOn !== false && L.shape.kind !== "line" && !L.shape.line) { L.shape = Object.assign({}, L.shape, { strokeOn: false }); S.layers.splice(i + 1, 0, ...parts); }
          else S.layers.splice(i, 1, ...parts);
          lines += parts.length;
        }
        const fi = S.layers.indexOf(F); S.layers.splice(fi >= 0 ? fi : at, fi >= 0 ? 1 : 0, ...made);
        for (const L of members(F, S.layers)) D.rasterize(L);
        if (G && G.name.endsWith(" (live paint)")) G.name = base;
        S.active = made.length ? S.layers.indexOf(made[made.length - 1]) : Math.max(0, Math.min(S.active, S.layers.length - 1));
      });
      cache.delete(F); if (cur === F) cur = null;
      if (S.tool === "livepaint") done();
      say(`Live Paint expanded: ${made.length} filled shape(s) under the outlines` + (lines ? `, ${lines} edge line(s)` : ""));
      return made;
    }
    /** ✖ Release: the fills (and the edges' own looks) dropped - an ordinary group of the shapes (their outlines) again */
    function release(F) {
      F = F || cur; if (!F || !F.lpaint) return say("Live Paint: pick a Live Paint group first");
      const G = groupOf(F, S.layers), ms = members(F, S.layers);
      E.structOp("release live paint", () => { S.layers.splice(S.layers.indexOf(F), 1); for (const L of ms) D.rasterize(L); if (G && G.name.endsWith(" (live paint)")) G.name = G.name.replace(/ \(live paint\)$/, ""); S.active = G ? S.layers.indexOf(G) : 0; });
      cache.delete(F); if (cur === F) cur = null;
      if (S.tool === "livepaint") done();
      say("Live Paint released: an ordinary group again");
    }

    /* ---- the Live Paint Bucket */
    E.tools.livepaint = {
      id: "livepaint", name: "Live Paint Bucket", cursor: "crosshair",
      options() {
        const F = cur && S.layers.includes(cur) ? cur : null, C = F ? cache.get(F) : null, g = F ? +F.lpaint.gap || 0 : opt.gap;
        const n = C && C.R ? C.R.list.filter((r) => !r.outside && !r.speck).length : 0, sw = (c) => `<span style="display:inline-block;width:12px;height:12px;vertical-align:-2px;border:1px solid var(--pc-dim);background:${c}"></span>`;
        const o = (list, v) => list.map(([k, t]) => `<option value="${k}"${String(k) === String(v) ? " selected" : ""}>${t}</option>`).join("");
        return `<span style="color:var(--pc-dim)">Click paints ${opt.fillKind === "gradient" ? sw(`linear-gradient(90deg,${S.fg || "#000"},${S.bg || "#fff"})`) : sw(S.fg || "#000")}; Alt-click empties; Shift-click an edge = its shape's outline again</span><span class="sep"></span>`
          + `<label title="What the bucket paints: the regions, the edges (the outlines between crossings) or both">Paint <select id="lpPaint">${o([["both", "Fills + edges"], ["fills", "Fills"], ["edges", "Edges"]], opt.paint)}</select></label>`
          + `<label title="A region's fill: the foreground colour, or a gradient from the foreground to the background colour">Fill <select id="lpKind">${o([["colour", "Colour"], ["gradient", "Gradient"]], opt.fillKind)}</select></label>`
          + (opt.fillKind === "gradient" ? `<label title="The gradient's angle">∠ <input id="lpAng" type="number" min="-360" max="360" step="15" value="${+opt.angle || 0}" style="width:4em"></label>` : "")
          + `<label title="Close gaps between lines up to this wide before the regions are found">Gaps <select id="lpGap">${GAPS.map(([t, v]) => `<option value="${v}"${v === g ? " selected" : ""}>${t}${v ? " (" + v + " px)" : ""}</option>`).join("")}</select></label>`
          + `<span id="lpN" style="color:var(--pc-dim)">${F ? n + " regions, " + (C && C.edges ? C.edges.length : 0) + " edges" : ""}</span><span class="sep"></span>`
          + `<button type="button" class="ghost" id="lpExp" title="Each filled region becomes an ordinary shape">⤓ Expand</button><button type="button" class="ghost" id="lpRel" title="Drop the fills - an ordinary group again">✖ Release</button><button type="button" class="ghost" id="lpDone">✔ Done</button>`;
      },
      bindOptions(o) {
        const q = (id) => o.querySelector("#" + id);
        if (q("lpGap")) q("lpGap").onchange = () => setGap(cur && S.layers.includes(cur) ? cur : null, q("lpGap").value);
        if (q("lpPaint")) q("lpPaint").onchange = () => { opt.paint = q("lpPaint").value; keep(); };
        if (q("lpKind")) q("lpKind").onchange = () => { opt.fillKind = q("lpKind").value; keep(); E.renderOptions(); };
        if (q("lpAng")) q("lpAng").onchange = () => { opt.angle = +q("lpAng").value || 0; keep(); };
        if (q("lpExp")) q("lpExp").onclick = () => expand(cur);
        if (q("lpRel")) q("lpRel").onclick = () => release(cur);
        if (q("lpDone")) q("lpDone").onclick = () => done();
      },
      hover(e, fx, fy) { const h = hit(fx, fy); if (h && h.F !== cur) cur = h.F; const k = h ? (h.e >= 0 ? "e" + h.e : "r" + h.r) : ""; if (k !== (hov ? hov.k : "")) { hov = h ? Object.assign({ k }, h) : null; E.drawOverlay(); } },
      down(e, fx, fy) {
        const h = hit(fx, fy);
        if (!h) return say("Live Paint: that is not a region or an edge - click inside an area the outlines close off (Gaps closes small openings), or on an outline");
        cur = h.F;
        if (h.e >= 0) paintEdge(h.F, h.e, e && e.shiftKey ? "reset" : e && e.altKey ? null : S.fg || "#000000");
        else paint(h.F, h.r, e && e.altKey ? null : bucketFill(), fx, fy);
      },
      key(ev) { if (ev.key === "Escape" || ev.key === "Enter") { done(); return true; } return false; },
      leave() { hov = null; },
    };
    E.ui.addCmd("layer.livepaint", "🪣 Live Paint", "Alt+Ctrl+X", make);
    E.ui.addCmd("layer.livepaintexpand", "⤓ Expand Live Paint", "", () => expand(lpOf(E.layer()) || cur));
    const Mn = E.ui.MENUS.find(([x]) => x === "Layer"); if (Mn) Mn[1].push("layer.livepaint", "layer.livepaintexpand");
    (E.overlayHooks = E.overlayHooks || []).push((g) => {
      if (S.tool !== "livepaint" || !cur || !hov) return;
      const C = cache.get(cur); if (!C) return;
      if (hov.e >= 0) {   // 3.115.0: the edge under the pointer
        const e = C.edges && C.edges[hov.e]; if (!e) return;
        g.lineWidth = 4 / Math.max(0.05, S.zoom || 1); g.strokeStyle = "rgba(255,140,0,0.9)"; g.lineCap = "round"; g.beginPath(); e.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
        return;
      }
      const id0 = hov.r; if (!C.R || !C.R.list[id0]) return;
      if (!C.hl || C.hl.id !== id0) {
        const r = C.R.list[id0], w = r.x1 - r.x0 + 1, h = r.y1 - r.y0 + 1, c = newC(w, h), cg = c.getContext("2d"), id = cg.createImageData(w, h);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (C.R.lab[(y + r.y0) * C.cw + x + r.x0] === id0) { const o = (y * w + x) * 4; id.data[o] = 38; id.data[o + 1] = 128; id.data[o + 2] = 235; id.data[o + 3] = 110; }
        cg.putImageData(id, 0, 0); C.hl = { id: id0, c, x: C.ox + r.x0 / C.K, y: C.oy + r.y0 / C.K, w: w / C.K, h: h / C.K };
      }
      g.drawImage(C.hl.c, C.hl.x, C.hl.y, C.hl.w, C.hl.h);
    });
    E.livePaint = { make, expand, release, paint, paintEdge, setGap, regionAt, edgeAt, hit, lpOf, opt, state: (F) => stateOf(F || cur), current: () => cur, GAPS };
  }
  /** pcdoc.rasterize: the fills layer's picture (the editor that holds the layer works it out) */
  function draw(g, L) { for (const E of eds) if (E.livePaintDraw && (E.S.layers.includes(L) || (pending && pending.layers.includes(L)))) return E.livePaintDraw(g, L); }
  /** 3.115.0 pcdoc.rasterize: a shape in a Live Paint group whose edges have their own look is drawn edge by edge */
  function member(g, L, c) { for (const E of eds) if (E.livePaintMember && (E.S.layers.includes(L) || (pending && pending.layers.includes(L)))) return E.livePaintMember(g, L, c); }

  const api = { GAPS, nearestOf, regionsFrom, regionAtPx, growSeed, owners, hasGrad, paintRGBA, grownMask, anchors, transfer, edgesOf, onPiece, edgeLooks, profileOf, pieceShape, keyOf, draw, member, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.document) root.PCLivePaint = api;
})(typeof window !== "undefined" ? window : globalThis);
