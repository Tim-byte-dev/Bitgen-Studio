/* bitGen Studio — ext/pushpulldock/ppdrawing.js (3.207.0): 📐 A DRAWING OF A SOLID - four views on one A3 sheet with dimensions,
 * as an .svg (window.PPDrawing / require()). claude/PROPOSAL-FORMA-IDEAS.md 5 (forma's idea only, our own code) - the first step
 * of docs/FUSION-GAP.md item 9 (2D drawings).
 *
 * Third-angle projection (the top view above the front, the right side view to its right) + an isometric view, each from the
 * solid's triangles: the lines drawn are its sharp edges (faces meeting at more than 25°), the outline of round faces as seen
 * from that side, and open edges; what the solid hides from that side is drawn DASHED (rays from the viewer through each piece
 * of a line - Body3D.rayIndex). Each flat view gets its overall width and height dimensioned, and every round edge seen as a
 * circle gets a ⌀ (the same size more than once: "4× ⌀ 10"). One scale for the three views (1:1, 1:2, 1:5 … 2:1, picked to fit),
 * the iso view fitted on its own. A title strip: name, scale, millimetres, date, "third-angle projection".
 * Where: a solid's panel ▸ 📐 Drawing (that solid), ⤓ Export ▸ To this computer ▸ .svg drawing (the whole model as drawn).
 *
 * 3.313.0 (FUSION-GAP 9 - Tim: "do next please, don't we already have a section slider?"): SECTION A-A - with the ✂ section slider
 * cutting, the drawing gets a hatched section view of the cut (taken from the slider's plane, seen from the cut-away side) in place
 * of the iso view, and the cutting-plane line A-A (dash-dot, the letters at its ends) on the flat view that sees the plane edge-on.
 *
 * 3.314.0 (FUSION-GAP 9): HOLE POSITIONS - every ⌀ seen as a circle in a flat view gets a centre mark and is located from that view's
 * datum edges (its left = 0 across, its bottom = 0 up) by ordinate dimensions: one row below the view (the values standing up, the
 * lines jogged apart where holes sit close) and one column left of it; one value per distinct position, a round bar's own outline
 * (a circle spanning the view) left out.
 *
 * 3.315.0 (FUSION-GAP 9): the sheet as .pdf / .dxf too - the solid panel's 📐 Drawing opens a menu (.svg / .pdf / .dxf), ⤓ Export
 * ▸ To this computer has a .pdf and a .dxf drawing; the .svg is turned into them by ppdrawout.js (window.PPDrawOut).
 * Pure (Node: scripts/test-pp320700.js, test-pp331300.js, test-pp331400.js): weld, edgeList, VIEWS, basisOf, viewLines, circlesOf,
 * scaleFor, sectionOf, ordsOf, spread, sheet (o.section = {n, k}: the plane n · q = k, mm).
 */
(function (root) {
  "use strict";
  const isNode = typeof module !== "undefined" && module.exports && !(root.document && root.document.getElementById);
  const B3 = () => root.Body3D || (isNode ? require("../../static/body3d.js") : null);
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = (a) => Math.hypot(a[0], a[1], a[2]), unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const CREASE = Math.cos((25 * Math.PI) / 180);

  /* ================================ pure ================================ */
  /** a mesh {vertices (flat xyz, mm), triangles} -> its corners joined (each face of a solid has its own copies) -> {P [[x,y,z]], T [[a,b,c]], span} */
  function weld(mesh) {
    const V = mesh.vertices, Tr = mesh.triangles, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < V.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], V[i + k]); hi[k] = Math.max(hi[k], V[i + k]); }
    const span = Math.max(1e-6, hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]), q = span * 1e-6, map = new Map(), P = [], idx = [];
    for (let i = 0; i < V.length; i += 3) {
      const k = Math.round(V[i] / q) + "," + Math.round(V[i + 1] / q) + "," + Math.round(V[i + 2] / q);
      let j = map.get(k); if (j == null) { j = P.length; P.push([V[i], V[i + 1], V[i + 2]]); map.set(k, j); }
      idx.push(j);
    }
    const T = [];
    for (let t = 0; t + 2 < Tr.length; t += 3) { const a = idx[Tr[t]], b = idx[Tr[t + 1]], c = idx[Tr[t + 2]]; if (a !== b && b !== c && a !== c) T.push([a, b, c]); }
    return { P, T, span, lo, hi };
  }
  /** every edge of the welded triangles with the normals of the faces on it -> [{a, b, ns [n …]}] */
  function edgeList(W) {
    const N = W.T.map(([a, b, c]) => unit(cross(sub(W.P[b], W.P[a]), sub(W.P[c], W.P[a])))), by = new Map();
    W.T.forEach((t, i) => [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]].forEach(([a, b]) => { const k = a < b ? a + "_" + b : b + "_" + a; let e = by.get(k); if (!e) by.set(k, (e = { a: Math.min(a, b), b: Math.max(a, b), ns: [] })); e.ns.push(N[i]); }));
    return [...by.values()];
  }
  /** the views: d = the way the viewer looks (into the sheet), up = the sheet's up */
  const VIEWS = {
    front: { d: [0, 1, 0], up: [0, 0, 1], name: "FRONT" },
    top: { d: [0, 0, -1], up: [0, 1, 0], name: "TOP" },
    right: { d: [-1, 0, 0], up: [0, 0, 1], name: "RIGHT" },
    iso: { d: unit([-1, 1, -1]), up: [0, 0, 1], name: "ISOMETRIC" },
  };
  /** a view's sheet axes: x = right, y = up (both in the world) */
  function basisOf(v) { const x = unit(cross(v.d, v.up)), y = cross(x, v.d); return { x, y, d: v.d }; }
  const crease = (e) => e.ns.length !== 2 || dot(e.ns[0], e.ns[1]) < CREASE;
  /** the lines of one view: sharp / open edges + the outline seen from there, cut into pieces seen / hidden ->
   *  {vis: [[[x, y] …] …], hid: […], box: {x0, y0, x1, y1}} (mm, the sheet's axes; y up) */
  function viewLines(W, E, view, rx) {
    const B = basisOf(view), d = B.d, pr = (p) => [dot(p, B.x), dot(p, B.y)];
    const far = W.span * 3, eps = W.span * 2e-3, step = W.span / 60;
    const seenAt = (p) => { if (!rx) return true; const o = sub(p, mul(d, far)), h = rx.hits(o, d); return !h.length || h[0].t >= far - eps; };
    const pieces = { vis: [], hid: [] };
    E.forEach((e) => {
      // the outline seen from here: the faces on it turn toward / away from the viewer (a facet seen exactly edge-on counts as
      // turning - a hole whose facets are symmetric about the viewing direction has one there)
      const sg = (n) => { const x = dot(n, d); return x > 1e-7 ? 1 : x < -1e-7 ? -1 : 0; };
      const sil = e.ns.length === 2 && sg(e.ns[0]) !== sg(e.ns[1]);
      if (!crease(e) && !sil) return;
      const A = W.P[e.a], Bp = W.P[e.b], L = len(sub(Bp, A)); if (L < W.span * 1e-7) return;
      const k = Math.max(1, Math.min(24, Math.ceil(L / step))), at = (t) => add(A, mul(sub(Bp, A), t));
      let t0 = 0, cur = seenAt(at(0.5 / k));
      for (let i = 1; i <= k; i++) {
        const s = i < k ? seenAt(at((i + 0.5) / k)) : null;
        if (i === k || s !== cur) { (cur ? pieces.vis : pieces.hid).push([pr(at(t0)), pr(at(i / k))]); t0 = i / k; cur = s; }
      }
    });
    const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    W.P.forEach((p) => { const q = pr(p); box.x0 = Math.min(box.x0, q[0]); box.y0 = Math.min(box.y0, q[1]); box.x1 = Math.max(box.x1, q[0]); box.y1 = Math.max(box.y1, q[1]); });
    const vis = under(pieces.vis, [], W.span, true);
    return { vis: chain(vis, W.span), hid: chain(under(under(pieces.hid, vis, W.span), [], W.span, true), W.span), box };
  }
  /** hidden pieces that lie ON a line already drawn solid are left out (a hole's far rim right under its near one, a rim along
   *  the outline) - a grid of the solid pieces, each hidden piece's middle tested */
  function under(hid, vis0, span, self) {
    const cs = span / 40, tol = span * 3e-4, grid = new Map(), cell = (x, y) => Math.floor(x / cs) + "," + Math.floor(y / cs), vis = vis0.slice();
    const put = (s, i) => { const x0 = Math.floor(Math.min(s[0][0], s[1][0]) / cs), x1 = Math.floor(Math.max(s[0][0], s[1][0]) / cs), y0 = Math.floor(Math.min(s[0][1], s[1][1]) / cs), y1 = Math.floor(Math.max(s[0][1], s[1][1]) / cs);
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const k = x + "," + y; (grid.get(k) || grid.set(k, []).get(k)).push(i); } };
    vis.forEach(put);
    const dist = (p, s) => { const a = s[0], b = s[1], ab = [b[0] - a[0], b[1] - a[1]], L = ab[0] * ab[0] + ab[1] * ab[1], t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / L)) : 0; return Math.hypot(p[0] - a[0] - ab[0] * t, p[1] - a[1] - ab[1] * t); };
    // self: the pieces against each other - one of two lying on top of each other (two holes one behind the other) is kept
    return hid.filter((h) => { const m = [(h[0][0] + h[1][0]) / 2, (h[0][1] + h[1][1]) / 2]; if ((grid.get(cell(m[0], m[1])) || []).some((i) => dist(m, vis[i]) < tol)) return false; if (self) { vis.push(h); put(h, vis.length - 1); } return true; });
  }
  /** pieces joined end to end into polylines (so a dashed line keeps its rhythm) */
  function chain(segs, span) {
    const q = span * 1e-5, key = (p) => Math.round(p[0] / q) + "," + Math.round(p[1] / q), at = new Map(), used = new Array(segs.length).fill(false);
    segs.forEach((s, i) => [0, 1].forEach((j) => { const k = key(s[j]); (at.get(k) || at.set(k, []).get(k)).push(i); }));
    const out = [];
    segs.forEach((s0, i0) => {
      if (used[i0]) return; used[i0] = true;
      const line = [s0[0], s0[1]];
      for (const end of [1, 0]) {
        for (;;) {
          const p = end ? line[line.length - 1] : line[0], L = at.get(key(p)) || [], j = L.find((x) => !used[x]); if (j == null) break;
          used[j] = true; const s = segs[j], nx = key(s[0]) === key(p) ? s[1] : s[0];
          if (end) line.push(nx); else line.unshift(nx);
        }
      }
      out.push(line);
    });
    return out;
  }
  /** 3.313.0: the cut of a mesh by the plane n · q = k (mm) -> {loops: [[[x, y] …]] in the plane's own view (seen along n, up = blue /
      green), basis, box} | null - each triangle crossed by the plane gives one piece, the pieces chained into closed outlines */
  function sectionOf(mesh, pl) {
    const W = weld(mesh), n = unit(pl.n), k = +pl.k || 0, B = basisOf({ d: n, up: Math.abs(n[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1] }), segs = [];
    const to2 = (q) => [dot(q, B.x), dot(q, B.y)];
    W.T.forEach((t) => {
      const d = t.map((i) => dot(W.P[i], n) - k), pts = [];
      for (let e = 0; e < 3; e++) { const a = e, b = (e + 1) % 3, da = d[a], db = d[b]; if ((da < 0 && db >= 0) || (da >= 0 && db < 0)) { const f = da / (da - db), A = W.P[t[a]], Bq = W.P[t[b]]; pts.push(to2(add(A, mul(sub(Bq, A), f)))); } }
      if (pts.length === 2 && Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]) > W.span * 1e-9) segs.push(pts);
    });
    if (!segs.length) return null;
    const loops = chain(segs, W.span).filter((l) => l.length > 2), box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    loops.forEach((l) => l.forEach((q) => { box.x0 = Math.min(box.x0, q[0]); box.y0 = Math.min(box.y0, q[1]); box.x1 = Math.max(box.x1, q[0]); box.y1 = Math.max(box.y1, q[1]); }));
    return loops.length ? { loops, basis: B, box, n, k } : null;
  }
  /** round edges: loops of sharp edges whose corners lie on one circle (12+ of them) -> [{c, r, n}] (each once) */
  function circlesOf(W, E) {
    const adj = new Map(); E.filter(crease).forEach((e) => { (adj.get(e.a) || adj.set(e.a, []).get(e.a)).push(e.b); (adj.get(e.b) || adj.set(e.b, []).get(e.b)).push(e.a); });
    const seen = new Set(), out = [];
    adj.forEach((nb, s) => {
      if (seen.has(s) || nb.length !== 2) return;
      const L = [s]; seen.add(s); let prev = s, at = nb[0];
      while (at !== s && adj.get(at) && adj.get(at).length === 2 && !seen.has(at)) { seen.add(at); L.push(at); const n2 = adj.get(at), nx = n2[0] === prev ? n2[1] : n2[0]; prev = at; at = nx; }
      if (at !== s || L.length < 12) return;
      const P = L.map((i) => W.P[i]), c = mul(P.reduce((a, p) => add(a, p), [0, 0, 0]), 1 / P.length), rs = P.map((p) => len(sub(p, c))), r = rs.reduce((a, b) => a + b, 0) / rs.length;
      if (!(r > 0) || rs.some((x) => Math.abs(x - r) > r * 0.015)) return;
      const n = unit(cross(sub(P[0], c), sub(P[Math.floor(P.length / 4)], c))); if (P.some((p) => Math.abs(dot(sub(p, c), n)) > r * 0.01)) return;
      // the mesh's corners sit ON the true circle: r is the circle's
      if (!out.some((o) => len(sub(o.c, c)) < r * 1e-3 && Math.abs(o.r - r) < r * 1e-3)) out.push({ c, r, n });
    });
    return out;
  }
  /** 3.314.0: hole positions - a flat view's ⌀ groups located from its datum edges (box.x0 = 0 across, box.y0 = 0 up) ->
   *  {x: [{v, p, r}], y: [{v, p, r}]} sorted by v, one per distinct position (mm); the circle nearest the row / column carries the line
   *  (x: the lowest, y: the leftmost); a circle spanning the whole view across that axis (a round bar's outline) and a centre ON the
   *  datum (v = 0) are left out */
  function ordsOf(groups, box) {
    const tol = Math.max(1e-3, Math.hypot(box.x1 - box.x0, box.y1 - box.y0) * 1e-5), res = { x: [], y: [] };
    (groups || []).forEach((g) => g.ps.forEach((p) => [["x", 0, box.x0, box.x1], ["y", 1, box.y0, box.y1]].forEach(([ax, i, a0, a1]) => {
      if (Math.abs(p[i] - g.r - a0) < tol * 10 && Math.abs(p[i] + g.r - a1) < tol * 10) return;
      const v = p[i] - a0; if (v < tol) return;
      const L = res[ax], o = L.find((e) => Math.abs(e.v - v) < tol), key = p[1 - i] - g.r;
      if (!o) L.push({ v, p, r: g.r }); else if (key < o.p[1 - i] - o.r) { o.p = p; o.r = g.r; }
    })));
    res.x.sort((a, b) => a.v - b.v); res.y.sort((a, b) => a.v - b.v);
    return res;
  }
  /** 3.314.0: label slots for positions xs (ascending), gap apart at least: labels that would crowd form a run centred on their
   *  positions' mean (runs that then touch merge), lone labels stay on their own line */
  function spread(xs, gap) {
    const R = [];
    xs.forEach((x) => {
      R.push({ n: 1, sum: x, a: x });
      while (R.length > 1) { const q = R[R.length - 2], r = R[R.length - 1]; if (q.a + q.n * gap <= r.a + 1e-9) break; R.pop(); q.n += r.n; q.sum += r.sum; q.a = q.sum / q.n - ((q.n - 1) * gap) / 2; }
    });
    const out = []; R.forEach((r) => { for (let j = 0; j < r.n; j++) out.push(r.a + j * gap); });
    return out;
  }
  const SCALES = [10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01, 0.005, 0.002, 0.001];
  const scaleName = (s) => (s >= 1 ? s + ":1" : "1:" + Math.round(1 / s));
  /** the biggest usual scale that fits W (x) × D (y) × H (z) mm in third-angle views on an area aw × ah mm (gap between) */
  function scaleFor(W, D, H, aw, ah, gap) { return SCALES.find((s) => (W + D) * s + gap <= aw && (D + H) * s + gap <= ah) || SCALES[SCALES.length - 1]; }
  const num = (x) => { const v = Math.round(x * 10) / 10; return (Math.abs(v - Math.round(v)) < 1e-9 ? String(Math.round(v)) : v.toFixed(1)); };
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  /** the sheet: mesh = {vertices (world mm), triangles} -> {svg, scale, views: {front, top, right, iso: {box, vis, hid, circles}}} */
  function sheet(mesh, o) {
    const opt = o || {}, W = weld(mesh), E = edgeList(W), rx = B3() && B3().rayIndex ? B3().rayIndex({ vertices: Float32Array.from(W.P.flat()), triangles: Uint32Array.from(W.T.flat()) }) : null;
    const circ = circlesOf(W, E), views = {};
    Object.keys(VIEWS).forEach((k) => {
      const v = VIEWS[k], B = basisOf(v), L = viewLines(W, E, v, rx), groups = [];
      if (k !== "iso") circ.forEach((c) => {
        if (Math.abs(dot(c.n, B.d)) < 0.999) return;
        const p = [dot(c.c, B.x), dot(c.c, B.y)], g = groups.find((x) => Math.abs(x.r - c.r) < c.r * 1e-3 && Math.hypot(x.ps[0][0] - p[0], x.ps[0][1] - p[1]) > c.r * 1e-3);
        const dup = groups.find((x) => Math.abs(x.r - c.r) < c.r * 1e-3 && x.ps.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < c.r * 1e-3));
        if (dup) return; if (g) g.ps.push(p); else groups.push({ r: c.r, ps: [p] });
      });
      views[k] = Object.assign(L, { circles: groups });
    });
    const Wx = views.front.box.x1 - views.front.box.x0, Hz = views.front.box.y1 - views.front.box.y0, Dy = views.top.box.y1 - views.top.box.y0;
    const SW = 420, SH = 297, M = 10, TB = 16, gap = 32, aw = SW - 2 * M - 2 * gap - 40, ah = SH - 2 * M - TB - 2 * gap - 10;
    const s = opt.scale || scaleFor(Wx, Dy, Hz, aw * 0.85, ah, gap);   // the iso view takes what is left (right of the side view, or above it)
    const x0 = M + gap, yb = SH - M - TB - gap;                         // the front view's left / bottom (sheet mm, y down)
    const place = { front: [x0, yb], top: [x0, yb - Hz * s - gap], right: [x0 + Wx * s + gap, yb] };
    const out = [];
    const pt = (k, q, sc, org, bx) => [org[0] + (q[0] - bx.x0) * sc, org[1] - (q[1] - bx.y0) * sc];
    const poly = (k, L, sc, org, bx, cls) => L.map((l) => '<polyline class="' + cls + '" points="' + l.map((q) => pt(k, q, sc, org, bx).map((x) => x.toFixed(3)).join(",")).join(" ") + '"/>').join("");
    const arrow = (a, b) => { const d0 = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(d0[0], d0[1]) || 1, u = [d0[0] / l, d0[1] / l], w = [-u[1], u[0]], h = 2.6, wd = 0.8; const tip = (p, sg) => '<path class="ah" d="M' + p[0].toFixed(3) + "," + p[1].toFixed(3) + "L" + (p[0] + sg * u[0] * h + w[0] * wd).toFixed(3) + "," + (p[1] + sg * u[1] * h + w[1] * wd).toFixed(3) + "L" + (p[0] + sg * u[0] * h - w[0] * wd).toFixed(3) + "," + (p[1] + sg * u[1] * h - w[1] * wd).toFixed(3) + 'Z"/>'; return tip(a, 1) + tip(b, -1); };
    const dimH = (xa, xb, y, yRef, val) => '<g class="dim"><line x1="' + xa.toFixed(3) + '" y1="' + (yRef + 1.5).toFixed(3) + '" x2="' + xa.toFixed(3) + '" y2="' + (y + 1.5).toFixed(3) + '"/><line x1="' + xb.toFixed(3) + '" y1="' + (yRef + 1.5).toFixed(3) + '" x2="' + xb.toFixed(3) + '" y2="' + (y + 1.5).toFixed(3) + '"/><line x1="' + xa.toFixed(3) + '" y1="' + y.toFixed(3) + '" x2="' + xb.toFixed(3) + '" y2="' + y.toFixed(3) + '"/>' + arrow([xa, y], [xb, y]) + '<text x="' + ((xa + xb) / 2).toFixed(3) + '" y="' + (y - 1.2).toFixed(3) + '" text-anchor="middle">' + val + "</text></g>";
    const dimV = (ya, yb2, x, xRef, val) => '<g class="dim"><line x1="' + (xRef + 1.5).toFixed(3) + '" y1="' + ya.toFixed(3) + '" x2="' + (x + 1.5).toFixed(3) + '" y2="' + ya.toFixed(3) + '"/><line x1="' + (xRef + 1.5).toFixed(3) + '" y1="' + yb2.toFixed(3) + '" x2="' + (x + 1.5).toFixed(3) + '" y2="' + yb2.toFixed(3) + '"/><line x1="' + x.toFixed(3) + '" y1="' + ya.toFixed(3) + '" x2="' + x.toFixed(3) + '" y2="' + yb2.toFixed(3) + '"/>' + arrow([x, ya], [x, yb2]) + '<text x="' + (x - 1.2).toFixed(3) + '" y="' + ((ya + yb2) / 2).toFixed(3) + '" text-anchor="middle" transform="rotate(-90 ' + (x - 1.2).toFixed(3) + " " + ((ya + yb2) / 2).toFixed(3) + ')">' + val + "</text></g>";
    ["front", "top", "right"].forEach((k) => {
      const V = views[k], bx = V.box, org = place[k], w = (bx.x1 - bx.x0) * s, h = (bx.y1 - bx.y0) * s;
      const O = (V.ords = ordsOf(V.circles, bx)), row = org[1] + 4, tw = (t) => String(t).length * 2.05;   // 3.314.0: hole positions
      const nameY = O.x.length ? row + 3 + Math.max(tw("0"), ...O.x.map((e) => tw(num(e.v)))) + 4.5 : org[1] + 9;
      V.nameY = nameY;
      out.push('<g id="v-' + k + '">' + poly(k, V.hid, s, org, bx, "hid") + poly(k, V.vis, s, org, bx, "vis"));
      out.push('<text class="vn" x="' + (org[0] + w / 2).toFixed(3) + '" y="' + nameY.toFixed(3) + '" text-anchor="middle">' + VIEWS[k].name + "</text>");
      const ln = (a, b, c, d) => '<line x1="' + a.toFixed(3) + '" y1="' + b.toFixed(3) + '" x2="' + c.toFixed(3) + '" y2="' + d.toFixed(3) + '"/>';
      // 3.314.0: a centre mark on every ⌀ (its two centre lines a little past the rim)
      V.circles.forEach((g) => g.ps.forEach((q) => { const c = pt(k, q, s, org, bx), e = g.r * s + 1.5; out.push('<g class="cl">' + ln(c[0] - e, c[1], c[0] + e, c[1]) + ln(c[0], c[1] - e, c[0], c[1] + e) + "</g>"); }));
      // 3.314.0: the ordinate row below the view (0 = its left edge) - lines from each hole's centre mark down, jogged to their slots
      if (O.x.length) {
        const it = [{ v: 0, X: org[0], y0: org[1] + 1.5 }].concat(O.x.map((e) => { const c = pt(k, e.p, s, org, bx); return { v: e.v, X: c[0], y0: c[1] + e.r * s + 1.5 }; })), sl = spread(it.map((e) => e.X), 3.8);
        out.push('<g class="dim ord ordx">' + it.map((e, i) => ln(e.X, e.y0, e.X, row) + ln(e.X, row, sl[i], row + 2) + '<text x="' + (sl[i] + 1.2).toFixed(3) + '" y="' + (row + 3).toFixed(3) + '" text-anchor="end" transform="rotate(-90 ' + (sl[i] + 1.2).toFixed(3) + " " + (row + 3).toFixed(3) + ')">' + num(e.v) + "</text>").join("") + "</g>");
      }
      // …and the column left of it (0 = its bottom edge) - lines from each hole's centre mark left
      if (O.y.length) {
        const col = org[0] - 4, it = [{ v: 0, Y: org[1], x0: org[0] - 1.5 }].concat(O.y.map((e) => { const c = pt(k, e.p, s, org, bx); return { v: e.v, Y: c[1], x0: c[0] - e.r * s - 1.5 }; })), sl = spread(it.map((e) => -e.Y), 3.8).map((y) => -y);
        out.push('<g class="dim ord ordy">' + it.map((e, i) => ln(e.x0, e.Y, col, e.Y) + ln(col, e.Y, col - 2, sl[i]) + '<text x="' + (col - 3).toFixed(3) + '" y="' + (sl[i] + 1.2).toFixed(3) + '" text-anchor="end">' + num(e.v) + "</text>").join("") + "</g>");
      }
      out.push(dimH(org[0], org[0] + w, org[1] - h - 7, org[1] - h, num(bx.x1 - bx.x0)));
      out.push(dimV(org[1], org[1] - h, org[0] + w + 7, org[0] + w, num(bx.y1 - bx.y0)));
      V.circles.forEach((g) => {
        // the leader goes out AWAY from the view's middle (up-right when it sits in the middle)
        const c = pt(k, g.ps[0], s, org, bx), rr = g.r * s, mx = org[0] + w / 2, my = org[1] - h / 2, sx = c[0] < mx - 1e-6 ? -1 : 1, sy = c[1] > my + 1e-6 ? 1 : -1;
        const a = [c[0] + sx * rr * 0.7071, c[1] + sy * rr * 0.7071], b = [a[0] + sx * 8, a[1] + sy * 8], e = b[0] + sx * 4;
        out.push('<g class="dim lead"><line x1="' + a[0].toFixed(3) + '" y1="' + a[1].toFixed(3) + '" x2="' + b[0].toFixed(3) + '" y2="' + b[1].toFixed(3) + '"/><line x1="' + b[0].toFixed(3) + '" y1="' + b[1].toFixed(3) + '" x2="' + e.toFixed(3) + '" y2="' + b[1].toFixed(3) + '"/><circle class="ah" cx="' + a[0].toFixed(3) + '" cy="' + a[1].toFixed(3) + '" r="0.6"/><text x="' + (e + sx).toFixed(3) + '" y="' + (b[1] + 1.2).toFixed(3) + '"' + (sx < 0 ? ' text-anchor="end"' : "") + ">" + (g.ps.length > 1 ? g.ps.length + "× " : "") + "⌀ " + num(2 * g.r) + "</text></g>");
      });
      out.push("</g>");
    });
    // the iso view: the space right of the side view (or above it), fitted on its own
    const rx0 = place.right[0] + Dy * s + gap + 14, isoA = { x: rx0, y: M + 6, w: SW - M - rx0 - 4, h: yb - M - 6 }, isoB = { x: place.right[0], y: M + 6, w: SW - M - place.right[0] - 4, h: place.top[1] - (Dy * s) - M - 6 };
    const ib = views.iso.box, iw = ib.x1 - ib.x0, ih = ib.y1 - ib.y0, fit = (A) => Math.min(A.w / iw, A.h / ih), A = fit(isoA) >= fit(isoB) ? isoA : isoB, is = Math.max(0, fit(A) * 0.85);
    // 3.313.0: SECTION A-A in the iso view's place (the iso left out), at the views' scale when it fits; the cutting-plane line on the
    // flat view that sees the plane edge-on
    const SEC = opt.section ? sectionOf(mesh, opt.section) : null;
    if (SEC) {
      const sb = SEC.box, sw = sb.x1 - sb.x0, sh = sb.y1 - sb.y0, ss = Math.min(s, Math.min(A.w / sw, A.h / sh) * 0.85), org = [A.x + (A.w - sw * ss) / 2, A.y + A.h - (A.h - sh * ss) / 2];
      const d = SEC.loops.map((l) => "M" + l.map((q) => pt("sec", q, ss, org, sb).map((x) => x.toFixed(3)).join(",")).join("L") + "Z").join("");
      out.push('<g id="v-section"><path class="cut" d="' + d + '"/><text class="vn" x="' + (org[0] + sw * ss / 2).toFixed(3) + '" y="' + Math.min(SH - M - TB - 3, org[1] + 10).toFixed(3) + '" text-anchor="middle">SECTION A-A' + (ss !== s ? " (" + scaleName(ss) + ")" : "") + "</text></g>");
      const k0 = ["front", "top", "right"].find((k) => Math.abs(dot(SEC.n, basisOf(VIEWS[k]).d)) < 1e-3);
      if (k0) {
        const V = views[k0], bx = V.box, B = basisOf(VIEWS[k0]), n2 = [dot(SEC.n, B.x), dot(SEC.n, B.y)], L2 = Math.hypot(n2[0], n2[1]) || 1, u = [-n2[1] / L2, n2[0] / L2], c0 = [n2[0] * SEC.k / (L2 * L2), n2[1] * SEC.k / (L2 * L2)];
        const span = Math.hypot(bx.x1 - bx.x0, bx.y1 - bx.y0) / 2 + 6 / s, mid = [(bx.x0 + bx.x1) / 2, (bx.y0 + bx.y1) / 2], t0 = (mid[0] - c0[0]) * u[0] + (mid[1] - c0[1]) * u[1];
        const a = pt(k0, [c0[0] + u[0] * (t0 - span), c0[1] + u[1] * (t0 - span)], s, place[k0], bx), b = pt(k0, [c0[0] + u[0] * (t0 + span), c0[1] + u[1] * (t0 + span)], s, place[k0], bx);
        out.push('<g class="cutline"><line x1="' + a[0].toFixed(3) + '" y1="' + a[1].toFixed(3) + '" x2="' + b[0].toFixed(3) + '" y2="' + b[1].toFixed(3) + '"/><text x="' + a[0].toFixed(3) + '" y="' + (a[1] - 1.5).toFixed(3) + '">A</text><text x="' + b[0].toFixed(3) + '" y="' + (b[1] - 1.5).toFixed(3) + '">A</text></g>');
      }
    }
    if (is > 0 && !SEC) {
      const org = [A.x + (A.w - iw * is) / 2, A.y + A.h - (A.h - ih * is) / 2];
      out.push('<g id="v-iso">' + poly("iso", views.iso.vis, is, org, ib, "vis") + '<text class="vn" x="' + (org[0] + iw * is / 2).toFixed(3) + '" y="' + Math.min(SH - M - TB - 3, org[1] + 10).toFixed(3) + '" text-anchor="middle">ISOMETRIC (not to scale)</text></g>');
    }
    const name = esc(opt.name || "Solid"), date = esc(opt.date || new Date().toISOString().slice(0, 10)), ty = SH - M - TB;
    out.push('<g class="tb"><rect x="' + M + '" y="' + ty + '" width="' + (SW - 2 * M) + '" height="' + TB + '"/>'
      + [[M + 4, name, "big"], [M + 170, "SCALE " + scaleName(s), ""], [M + 215, "UNITS mm", ""], [M + 255, "THIRD-ANGLE PROJECTION", ""], [M + 340, date, ""]].map(([x, t, c]) => '<text x="' + x + '" y="' + (ty + 10.5) + '"' + (c ? ' class="' + c + '"' : "") + ">" + t + "</text>").join("")
      + '<text x="' + (SW - M - 3) + '" y="' + (ty + 14.5) + '" text-anchor="end" class="sm">bitGen Studio · Sketcher</text></g>');
    const css = "svg{background:#fff}.vis{fill:none;stroke:#000;stroke-width:.5;stroke-linejoin:round;stroke-linecap:round}.hid{fill:none;stroke:#000;stroke-width:.25;stroke-dasharray:2 1.2}"
      + ".dim line{stroke:#1a5fb4;stroke-width:.18}.dim text{fill:#1a5fb4;font:3.5px sans-serif}.ah{fill:#1a5fb4;stroke:none}.vn{font:bold 3.5px sans-serif;fill:#000}"
      + ".cut{fill:url(#hatch);fill-rule:evenodd;stroke:#000;stroke-width:.5;stroke-linejoin:round}.cutline line{stroke:#000;stroke-width:.35;stroke-dasharray:6 1.2 1 1.2}.cutline text{font:bold 4px sans-serif;fill:#000}"   // 3.313.0: SECTION A-A
      + ".cl line{stroke:#000;stroke-width:.18;stroke-dasharray:3 .8 .6 .8}"   // 3.314.0: centre marks
      + ".tb rect{fill:none;stroke:#000;stroke-width:.5}.tb text{font:3.5px sans-serif;fill:#000}.tb .big{font:bold 5px sans-serif}.tb .sm{font:2.5px sans-serif;fill:#555}";
    const svg = '<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="' + SW + 'mm" height="' + SH + 'mm" viewBox="0 0 ' + SW + " " + SH + '"><title>' + name + "</title><style>" + css + '</style><rect x="0" y="0" width="' + SW + '" height="' + SH + '" fill="#fff"/><rect x="' + (M - 3) + '" y="' + (M - 3) + '" width="' + (SW - 2 * M + 6) + '" height="' + (SH - 2 * M + 6) + '" fill="none" stroke="#000" stroke-width=".7"/>' + out.join("") + "</svg>\n";
    return { svg: SEC ? svg.replace("<style>", '<defs><pattern id="hatch" patternUnits="userSpaceOnUse" width="2" height="2" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="2" stroke="#000" stroke-width=".2"/></pattern></defs><style>') : svg, scale: s, scaleName: scaleName(s), views, circles: circ, section: SEC };
  }

  const pure = { weld, edgeList, VIEWS, basisOf, viewLines, under, chain, circlesOf, scaleFor, scaleName, sectionOf, ordsOf, spread, sheet };
  const doc = root.document;
  if (!doc || !doc.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  /* ================================ the browser ================================ */
  const P = () => root.H3PushPull, ST = () => (P() ? P().state : null), SO = () => root.PPSolid;
  const say = (t) => { if (P() && P().msg) P().msg(t); };
  /** solids -> one mesh in world millimetres (their built meshes moved by their frames) */
  function meshOfSolids(list) {
    const V = [], T = [];
    list.forEach((so) => {
      const mc = SO() && SO().MESH && SO().MESH.get(so.id), m = mc && mc.mesh; if (!m) return;
      const fr = so.fr, base = V.length / 3;
      for (let i = 0; i < m.vertices.length; i += 3) { const q = [m.vertices[i], m.vertices[i + 1], m.vertices[i + 2]]; for (let k = 0; k < 3; k++) V.push((fr.o[k] + fr.s * (q[0] * fr.R[0][k] + q[1] * fr.R[1][k] + q[2] * fr.R[2][k])) * 1000); }
      for (let i = 0; i < m.triangles.length; i++) T.push(base + m.triangles[i]);
    });
    return { vertices: V, triangles: T };
  }
  /** the model's world meshes (ppglb's list: {pos metres, idx}) -> one mesh in millimetres */
  function meshOfWorld(list) {
    const V = [], T = [];
    (list || []).forEach((g) => { const base = V.length / 3; for (let i = 0; i < g.pos.length; i++) V.push(g.pos[i] * 1000); for (let i = 0; i < g.idx.length; i++) T.push(base + g.idx[i]); });
    return { vertices: V, triangles: T };
  }
  /** 📐 the drawing of these solids saved as an .svg / .pdf / .dxf (fmt, default svg; one solid = its name) -> the file's data | null */
  function save(list, name, fmt) {
    const L = (list || []).filter(Boolean); if (!L.length) { say("📐 Drawing: the model has no solid yet (⬆ Extrude a shape first)"); return null; }
    const m = meshOfSolids(L); if (!m.triangles.length) { say("📐 Drawing: the solid is not built yet - try again in a moment"); return null; }
    return out(m, name || (L.length === 1 ? L[0].name : (P() && P().state && P().state.name) || "model"), fmt);
  }
  /** ⤓ Export ▸ .svg drawing: the whole model as drawn (solids, push / pull faces, rooms …) */
  function saveWorld(list, name, fmt) {
    const m = meshOfWorld(list); if (!m.triangles.length) { say("📐 Drawing: the model is empty"); return null; }
    return out(m, name || "model", fmt);
  }
  /** 3.315.0: the solid panel's 📐 Drawing - which file (the same A3 sheet each time) */
  function menu(anchor, list) {
    const go = (f) => () => save(list, null, f);
    if (!P() || !P().menu || !anchor) return save(list);
    P().menu(anchor, [{ head: "📐 Drawing - A3, millimetres" }, { label: ".svg - to view / edit as a picture", run: go("svg") }, { label: ".pdf - to print or send", run: go("pdf") },
      { label: ".dxf - for CAD (layers: visible, hidden, centre lines, dimensions, section)", run: go("dxf") }]);
    return null;
  }
  const FMT = { svg: "image/svg+xml", pdf: "application/pdf", dxf: "application/dxf" };   // 3.315.0
  function out(m, nm, fmt) {
    // 3.313.0: the ✂ section slider cutting = a SECTION A-A of its (first) plane: kept side n · q + c ≥ 0 (metres) -> n · q = −1000 c (mm)
    const SP = root.PPSection && root.PPSection.planes ? root.PPSection.planes() : [], sec = SP.length ? { n: SP[0].n.slice(), k: -SP[0].c * 1000 } : null;
    let r; try { r = sheet(m, { name: nm, section: sec }); } catch (e) { say("📐 Drawing: " + (e.message || e)); return null; }
    const f = FMT[fmt] ? fmt : "svg", X = root.PPDrawOut;
    if (f !== "svg" && !(X && X[f])) { say("📐 Drawing: the ." + f + " writer (ppdrawout.js) did not load"); return null; }
    let data; try { data = f === "svg" ? r.svg : f === "pdf" ? X.pdf(r.svg, { title: nm }) : X.dxf(r.svg); } catch (e) { say("📐 Drawing ." + f + ": " + (e.message || e)); return null; }
    const a = doc.createElement("a"); a.href = URL.createObjectURL(new Blob([data], { type: FMT[f] })); a.download = String(nm).replace(/[^\w .-]+/g, "_") + " drawing." + f;
    doc.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    say("📐 " + a.download + " - front / top / right + " + (r.section ? "SECTION A-A (the ✂ slider's cut)" : sec ? "iso (the ✂ slider's cut misses it)" : "iso (✂ the section slider cutting = a section view instead)") + ", scale " + r.scaleName + ", millimetres" + (f === "dxf" ? " (R12, a layer per kind of line)" : ""));
    try { if (root.H3TestEvent) root.H3TestEvent("pp_drawing", r.scaleName); } catch (e) { /* fine */ }
    return data;
  }
  root.PPDrawing = Object.assign({}, pure, { save, saveWorld, menu, meshOfSolids, meshOfWorld });
})(typeof window !== "undefined" ? window : globalThis);
