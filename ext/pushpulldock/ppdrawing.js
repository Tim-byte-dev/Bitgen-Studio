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
 * 3.320.0 (FUSION-GAP 9, its last part): SECTION A-A draws what lies BEYOND the cut too - beyondOf(mesh, plane, sec): the mesh clipped
 * to the kept side (n · q ≥ k: triangles split at the plane), seen along n like the cut, its sharp edges and outlines drawn where they
 * are seen - hidden by the kept part itself (rays, Body3D.rayIndex of the clipped mesh) or by the cut face (inside the section's
 * outlines, evenodd); hidden lines are not drawn in a section (the usual practice). The section view is fitted to the cut + what is beyond.
 *
 * 3.317.0 (FUSION-GAP 9): the drawing on the 📄 Plans sheets - sheet(mesh, {paper: [W, H]}) lays the sheet out on any paper (A4 …
 * A1, either way round; the title strip by fractions, "3RD ANGLE" when narrow, o.sheetNo = "SHEET n OF m" top right of the strip);
 * plansPages(o, [W, H]) = a page per solid for the Plans dialog's "📐 Solids" (ppsheets.js compose - deps.solidPages), cached per
 * solid's mesh, the ✂ slider's section included; the pages are ppdrawout.js toPlans(svg).
 *
 * 3.316.0 (Tim: "can you fix these"): a ⌀ label is placed where it hits no hole, no other label and none of the dimensions round
 * the view (placeLabel tries 4 directions × 3 lengths, the one away from the view's middle first); the A-A cutting-plane line is
 * drawn the standard way - a thin chain across the view only, thick ends with arrows (the way the section is seen) and the letters
 * OUTSIDE everything the view's dimensions take (V.band), so it no longer runs over the hole positions or the overall sizes.
 *
 * 3.315.0 (FUSION-GAP 9): the sheet as .pdf / .dxf too - the solid panel's 📐 Drawing opens a menu (.svg / .pdf / .dxf), ⤓ Export
 * ▸ To this computer has a .pdf and a .dxf drawing; the .svg is turned into them by ppdrawout.js (window.PPDrawOut).
 * Pure (Node: scripts/test-pp320700.js, test-pp331300.js, test-pp331400.js): weld, edgeList, VIEWS, basisOf, viewLines, circlesOf,
 * scaleFor, sectionOf, beyondOf, clipMesh, inLoops, ordsOf, spread, placeLabel, clipLine, sheet (o.section = {n, k}: the plane n · q = k, mm).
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
  /** 3.320.0: the mesh's part on the kept side of the plane n · q = k (n · q ≥ k), each crossed triangle cut there (Sutherland - Hodgman,
   *  fanned) -> {vertices, triangles} (unwelded) */
  function clipMesh(mesh, pl) {
    const W = weld(mesh), n = unit(pl.n), k = +pl.k || 0, eps = W.span * 1e-7, V = [], T = [];
    const vtx = (p) => { V.push(p[0], p[1], p[2]); return V.length / 3 - 1; };
    W.T.forEach((t) => {
      const P = t.map((i) => W.P[i]), d = P.map((p) => { const v = dot(p, n) - k; return Math.abs(v) < eps ? 0 : v; });
      if (d.every((v) => v >= 0)) { T.push(vtx(P[0]), vtx(P[1]), vtx(P[2])); return; }
      if (d.every((v) => v <= 0)) return;
      const poly = [];
      for (let e = 0; e < 3; e++) {
        const i = e, j = (e + 1) % 3;
        if (d[i] >= 0) poly.push(P[i]);
        if ((d[i] > 0 && d[j] < 0) || (d[i] < 0 && d[j] > 0)) { const f = d[i] / (d[i] - d[j]); poly.push(add(P[i], mul(sub(P[j], P[i]), f))); }   // the vector add
      }
      if (poly.length < 3) return;
      const ids = poly.map(vtx);
      for (let q = 1; q + 1 < ids.length; q++) T.push(ids[0], ids[q], ids[q + 1]);
    });
    return { vertices: V, triangles: T };
  }
  /** 3.320.0: a point inside the loops (evenodd - a hole's inside is out) */
  function inLoops(q, loops) {
    let c = false;
    loops.forEach((l) => { for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const a = l[i], b = l[j]; if ((a[1] > q[1]) !== (b[1] > q[1]) && q[0] < ((b[0] - a[0]) * (q[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } });
    return c;
  }
  /** 3.320.0: what is seen BEYOND the cut, looking along n -> {vis: [[[x, y] …]], box} in the section's own 2D (sectionOf's basis) | null */
  function beyondOf(mesh, pl, sec) {
    const C = clipMesh(mesh, pl); if (!C.triangles.length) return null;
    const W = weld(C), E = edgeList(W), view = { d: sec.n, up: Math.abs(sec.n[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1] }, B = basisOf(view);
    const rx0 = B3() && B3().rayIndex ? B3().rayIndex({ vertices: Float32Array.from(W.P.flat()), triangles: Uint32Array.from(W.T.flat()) }) : null;
    // hidden = behind the kept part itself OR behind the cut face (the solid material at the plane, in front of all of it)
    const tol = W.span * 2e-3;
    const rx = { hits: (o, d) => {
      const h = rx0 ? rx0.hits(o, d) : [], far = W.span * 3, p = add(o, mul(d, far)), q = [dot(p, B.x), dot(p, B.y)], behind = dot(p, sec.n) - sec.k > tol;
      return behind && inLoops(q, sec.loops) ? [{ t: 0 }] : h;
    } };
    const L = viewLines(W, E, view, rx);
    const vis = L.vis.filter((l) => l.length > 1), box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    vis.forEach((l) => l.forEach((q) => { box.x0 = Math.min(box.x0, q[0]); box.y0 = Math.min(box.y0, q[1]); box.x1 = Math.max(box.x1, q[0]); box.y1 = Math.max(box.y1, q[1]); }));
    return vis.length ? { vis, box } : null;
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
  /** 3.316.0: where a ⌀ label goes - a leader from the circle (centre c, radius rr, sheet mm) out diagonally, a 4 mm shelf, the text
   *  (tw mm wide) after it; 4 directions (pref first) × 3 lengths, each scored: a hole under the text 100, its leader across another
   *  hole 40, a taken box under it (labels, dimensions) 60, + its length -> {a, b, e, sx, sy, box, cost} */
  function placeLabel(c, rr, tw, obs, pref) {
    const C = (obs && obs.circles) || [], X = (obs && obs.boxes) || [], p = pref || [1, -1];
    const hitC = (bx, q) => Math.hypot(Math.max(bx[0] - q.c[0], 0, q.c[0] - bx[2]), Math.max(bx[1] - q.c[1], 0, q.c[1] - bx[3])) < q.r + 0.4;
    const hitB = (u, v) => u[0] < v[2] && v[0] < u[2] && u[1] < v[3] && v[1] < u[3];
    const segC = (a, b, q) => { const d = [b[0] - a[0], b[1] - a[1]], L = d[0] * d[0] + d[1] * d[1], t = L ? Math.max(0, Math.min(1, ((q.c[0] - a[0]) * d[0] + (q.c[1] - a[1]) * d[1]) / L)) : 0; return Math.hypot(a[0] + d[0] * t - q.c[0], a[1] + d[1] * t - q.c[1]) < q.r - 0.05; };
    const own = (q) => Math.hypot(q.c[0] - c[0], q.c[1] - c[1]) < 1e-6 && Math.abs(q.r - rr) < 1e-6;
    let best = null;
    [[p[0], p[1]], [p[0], -p[1]], [-p[0], p[1]], [-p[0], -p[1]]].forEach(([sx, sy], di) => [8, 13, 18].forEach((L) => {
      const a = [c[0] + sx * rr * 0.7071, c[1] + sy * rr * 0.7071], b = [a[0] + sx * L, a[1] + sy * L], e = b[0] + sx * 4, x0 = sx > 0 ? e + 1 : e - 1 - tw;
      const box = [x0, b[1] - 1.6, x0 + tw, b[1] + 2];
      let cost = L + di * 4;
      C.forEach((q) => { if (hitC(box, q)) cost += 100; if (!own(q) && (segC(a, b, q) || segC(b, [e, b[1]], q))) cost += 40; });
      X.forEach((z) => { if (hitB(box, z)) cost += 60; });
      if (!best || cost < best.cost) best = { a, b, e, sx, sy, box, cost };
    }));
    return best;
  }
  /** 3.316.0: the part of the line P0 + d t inside the box R = [x0, y0, x1, y1] -> [t0, t1] | null */
  function clipLine(P0, d, R) {
    let t0 = -1e9, t1 = 1e9;
    for (const i of [0, 1]) {
      if (Math.abs(d[i]) < 1e-12) { if (P0[i] < R[i] || P0[i] > R[i + 2]) return null; continue; }
      let a = (R[i] - P0[i]) / d[i], b = (R[i + 2] - P0[i]) / d[i]; if (a > b) [a, b] = [b, a];
      t0 = Math.max(t0, a); t1 = Math.min(t1, b);
    }
    return t0 <= t1 ? [t0, t1] : null;
  }
  const SCALES = [10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01, 0.005, 0.002, 0.001];
  const scaleName = (s) => (s >= 1 ? s + ":1" : "1:" + Math.round(1 / s));
  /** the biggest usual scale that fits W (x) × D (y) × H (z) mm in third-angle views on an area aw × ah mm (gap between) */
  function scaleFor(W, D, H, aw, ah, gap) { return SCALES.find((s) => (W + D) * s + gap <= aw && (D + H) * s + gap <= ah) || SCALES[SCALES.length - 1]; }
  const num = (x) => { const v = Math.round(x * 10) / 10; return (Math.abs(v - Math.round(v)) < 1e-9 ? String(Math.round(v)) : v.toFixed(1)); };
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  /** the sheet: mesh = {vertices (world mm), triangles} -> {svg, scale, views: {front, top, right, iso: {box, vis, hid, circles}}} */
  /** 3.323.0: the title sheets (pptitles.js) - the page's, or Node's require */
  function titlesLib() {
    if (root.PPTitles) return root.PPTitles;
    try { if (typeof module !== "undefined" && typeof require === "function" && typeof __dirname === "string") return require(require("path").join(__dirname, "pptitles.js")); } catch (e) { /* none */ }
    return null;
  }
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
    const SW = (opt.paper && opt.paper[0]) || 420, SH = (opt.paper && opt.paper[1]) || 297, M = 10, TB = 16, gap = SW >= 420 && SH >= 297 ? 32 : Math.round(32 * Math.min(SW / 420, SH / 297));
    // 3.323.0: a TITLE SHEET template (pptitles.js: the strip, an architect's column, an engineering frame) says where the views may go
    const PT = titlesLib(), TT = opt.titles || {}, tpl = PT && PT.TEMPLATES.some((t) => t.k === TT.tpl) ? TT.tpl : "strip";
    const AR = PT ? PT.layout(tpl, SW, SH).area : { x0: M, y0: M, x1: SW - M, y1: SH - M - TB };
    const aw = AR.x1 - AR.x0 - 2 * gap - 40, ah = AR.y1 - AR.y0 - 2 * gap - 10;
    const s = opt.scale || scaleFor(Wx, Dy, Hz, aw * 0.85, ah, gap);   // the iso view takes what is left (right of the side view, or above it)
    const x0 = AR.x0 + gap, yb = AR.y1 - gap;                           // the front view's left / bottom (sheet mm, y down)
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
      // 3.316.0: what the dimensions take round the view (the overall sizes, the name, the hole positions) - ⌀ labels keep out of it,
      // the A-A line's ends go past it (V.band)
      const yl = O.y.length ? Math.max(tw("0"), ...O.y.map((e) => tw(num(e.v)))) : 0, nw = tw(VIEWS[k].name);
      const zones = [[org[0] - 1, org[1] - h - 11, org[0] + w + 1, org[1] - h - 6.2], [org[0] + w + 3, org[1] - h - 0.5, org[0] + w + 7.8, org[1] + 0.5], [org[0] + w / 2 - nw / 2 - 1, nameY - 3.2, org[0] + w / 2 + nw / 2 + 1, nameY + 0.8]];
      if (O.x.length) zones.push([org[0] - 6, org[1] + 1, org[0] + w + 6, nameY - 4]);
      if (O.y.length) zones.push([org[0] - 7 - yl - 1, org[1] - h - 2, org[0] - 1, org[1] + 2]);
      V.rect = [org[0], org[1] - h, org[0] + w, org[1]]; V.zones = zones; V.band = [O.y.length ? org[0] - 8 - yl : org[0] - 1, org[1] - h - 11, org[0] + w + 8.5, nameY + 1];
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
      // the leader goes out AWAY from the view's middle (up-right when it sits in the middle) - 3.316.0: unless that lands its text on
      // another hole, a label or a dimension (placeLabel)
      const circs = []; V.circles.forEach((g) => g.ps.forEach((q) => circs.push({ c: pt(k, q, s, org, bx), r: g.r * s })));
      const taken = zones.slice(); V.labels = [];
      V.circles.forEach((g) => {
        const c = pt(k, g.ps[0], s, org, bx), rr = g.r * s, mx = org[0] + w / 2, my = org[1] - h / 2, txt = (g.ps.length > 1 ? g.ps.length + "× " : "") + "⌀ " + num(2 * g.r);
        const Lb = placeLabel(c, rr, txt.length * 2, { circles: circs, boxes: taken }, [c[0] < mx - 1e-6 ? -1 : 1, c[1] > my + 1e-6 ? 1 : -1]), a = Lb.a, b = Lb.b, e = Lb.e, sx = Lb.sx;
        taken.push(Lb.box); V.labels.push({ text: txt, box: Lb.box, cost: Lb.cost });
        out.push('<g class="dim lead"><line x1="' + a[0].toFixed(3) + '" y1="' + a[1].toFixed(3) + '" x2="' + b[0].toFixed(3) + '" y2="' + b[1].toFixed(3) + '"/><line x1="' + b[0].toFixed(3) + '" y1="' + b[1].toFixed(3) + '" x2="' + e.toFixed(3) + '" y2="' + b[1].toFixed(3) + '"/><circle class="ah" cx="' + a[0].toFixed(3) + '" cy="' + a[1].toFixed(3) + '" r="0.6"/><text x="' + (e + sx).toFixed(3) + '" y="' + (b[1] + 1.2).toFixed(3) + '"' + (sx < 0 ? ' text-anchor="end"' : "") + ">" + (g.ps.length > 1 ? g.ps.length + "× " : "") + "⌀ " + num(2 * g.r) + "</text></g>");
      });
      out.push("</g>");
    });
    // the iso view: the space right of the side view (or above it), fitted on its own
    const rx0 = place.right[0] + Dy * s + gap + 14, isoA = { x: rx0, y: AR.y0 + 6, w: AR.x1 - rx0 - 4, h: yb - AR.y0 - 6 }, isoB = { x: place.right[0], y: AR.y0 + 6, w: AR.x1 - place.right[0] - 4, h: place.top[1] - (Dy * s) - AR.y0 - 6 };
    const ib = views.iso.box, iw = ib.x1 - ib.x0, ih = ib.y1 - ib.y0, fit = (A) => Math.min(A.w / iw, A.h / ih), A = fit(isoA) >= fit(isoB) ? isoA : isoB, is = Math.max(0, fit(A) * 0.85);
    // 3.313.0: SECTION A-A in the iso view's place (the iso left out), at the views' scale when it fits; the cutting-plane line on the
    // flat view that sees the plane edge-on
    const SEC = opt.section ? sectionOf(mesh, opt.section) : null; let CUT = null;
    if (SEC) {
      // 3.320.0: what is beyond the cut, and the view fitted to both
      const BEY = opt.beyond === false ? null : beyondOf(mesh, opt.section, SEC); SEC.beyond = BEY;
      const sb = BEY ? { x0: Math.min(SEC.box.x0, BEY.box.x0), y0: Math.min(SEC.box.y0, BEY.box.y0), x1: Math.max(SEC.box.x1, BEY.box.x1), y1: Math.max(SEC.box.y1, BEY.box.y1) } : SEC.box, sw = sb.x1 - sb.x0, sh = sb.y1 - sb.y0, ss = Math.min(s, Math.min(A.w / sw, A.h / sh) * 0.85), org = [A.x + (A.w - sw * ss) / 2, A.y + A.h - (A.h - sh * ss) / 2];
      const d = SEC.loops.map((l) => "M" + l.map((q) => pt("sec", q, ss, org, sb).map((x) => x.toFixed(3)).join(",")).join("L") + "Z").join("");
      out.push('<g id="v-section">' + (BEY ? poly("sec", BEY.vis, ss, org, sb, "vis bey") : "") + '<path class="cut" d="' + d + '"/><text class="vn" x="' + (org[0] + sw * ss / 2).toFixed(3) + '" y="' + Math.min(AR.y1 - 3, org[1] + 10).toFixed(3) + '" text-anchor="middle">SECTION A-A' + (ss !== s ? " (" + scaleName(ss) + ")" : "") + "</text></g>");
      const k0 = ["front", "top", "right"].find((k) => Math.abs(dot(SEC.n, basisOf(VIEWS[k]).d)) < 1e-3);
      if (k0) {
        // 3.316.0: the standard cutting-plane line - a thin chain across the view, thick ends past the view's dimensions (V.band), arrows
        // the way the section is seen (along n), A beyond each arrow
        const V = views[k0], bx = V.box, org = place[k0], B = basisOf(VIEWS[k0]), n2 = [dot(SEC.n, B.x), dot(SEC.n, B.y)], L2 = Math.hypot(n2[0], n2[1]) || 1, u = [-n2[1] / L2, n2[0] / L2], c0 = [n2[0] * SEC.k / (L2 * L2), n2[1] * SEC.k / (L2 * L2)];
        const w = (bx.x1 - bx.x0) * s, h = (bx.y1 - bx.y0) * s, P0 = pt(k0, c0, s, org, bx), P1 = pt(k0, [c0[0] + u[0], c0[1] + u[1]], s, org, bx), ul = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]) || 1;
        const us = [(P1[0] - P0[0]) / ul, (P1[1] - P0[1]) / ul], nd = [n2[0] / L2, -n2[1] / L2], at = (t) => [P0[0] + us[0] * t, P0[1] + us[1] * t];
        const tv = clipLine(P0, us, [org[0], org[1] - h, org[0] + w, org[1]]), tb = clipLine(P0, us, V.band);
        if (tv && tb) {
          const L = (cl, p, q) => '<line class="' + cl + '" x1="' + p[0].toFixed(3) + '" y1="' + p[1].toFixed(3) + '" x2="' + q[0].toFixed(3) + '" y2="' + q[1].toFixed(3) + '"/>', parts = [L("cpc", at(tv[0]), at(tv[1]))], ends = [];
          [[tb[0] - 1, -1], [tb[1] + 1, 1]].forEach(([t, sg]) => {
            const p = at(t), q = at(t + sg * 6), T = [q[0] + nd[0] * 7, q[1] + nd[1] * 7], bs = [T[0] - nd[0] * 2.6, T[1] - nd[1] * 2.6], pw = [-nd[1] * 0.9, nd[0] * 0.9], A = [T[0] + nd[0] * 3.4, T[1] + nd[1] * 3.4 + 1.4];
            parts.push(L("cpe", p, q) + L("cpa", q, bs) + '<path class="cah" d="M' + T[0].toFixed(3) + "," + T[1].toFixed(3) + "L" + (bs[0] + pw[0]).toFixed(3) + "," + (bs[1] + pw[1]).toFixed(3) + "L" + (bs[0] - pw[0]).toFixed(3) + "," + (bs[1] - pw[1]).toFixed(3) + 'Z"/><text x="' + A[0].toFixed(3) + '" y="' + A[1].toFixed(3) + '" text-anchor="middle">A</text>');
            ends.push([p, q, T]);
          });
          out.push('<g class="cutline">' + parts.join("") + "</g>");
          CUT = { view: k0, chain: [at(tv[0]), at(tv[1])], ends, band: V.band, look: nd };
        }
      }
    }
    if (is > 0 && !SEC) {
      const org = [A.x + (A.w - iw * is) / 2, A.y + A.h - (A.h - ih * is) / 2];
      out.push('<g id="v-iso">' + poly("iso", views.iso.vis, is, org, ib, "vis") + '<text class="vn" x="' + (org[0] + iw * is / 2).toFixed(3) + '" y="' + Math.min(AR.y1 - 3, org[1] + 10).toFixed(3) + '" text-anchor="middle">ISOMETRIC (not to scale)</text></g>');
    }
    const name = esc(opt.name || "Solid"), date = esc(opt.date || new Date().toISOString().slice(0, 10)), ty = SH - M - TB, IW = SW - 2 * M;
    const BG = PT && TT.bg ? PT.bgSvg(TT.bg, SW, SH) : { defs: "", body: "", bg: { kind: "none" } };
    if (PT) out.push(PT.draw(tpl, SW, SH, Object.assign({}, TT.fields || {}, { name: opt.name || "Solid", scale: scaleName(s), units: "mm", date: opt.date || new Date().toISOString().slice(0, 10), sheetNo: opt.sheetNo || (TT.fields && TT.fields.sheetNo) || "", panels: BG.bg.kind !== "none" })));
    else {
      // 3.317.0: the strip's places by fractions of its width (they were A3's mm); a narrow sheet says "3RD ANGLE"; a Plans page its sheet number
      out.push('<g class="tb"><rect x="' + M + '" y="' + ty + '" width="' + IW + '" height="' + TB + '"/>'
        + [[M + 4, name, "big"], [M + IW * 0.425, "SCALE " + scaleName(s), ""], [M + IW * 0.5375, "UNITS mm", ""], [M + IW * 0.6375, IW * 0.2125 < 46 ? "3RD ANGLE" : "THIRD-ANGLE PROJECTION", ""], [M + IW * 0.85, date, ""]].map(([x, t, c]) => '<text x="' + (+x).toFixed(2) + '" y="' + (ty + 10.5) + '"' + (c ? ' class="' + c + '"' : "") + ">" + t + "</text>").join("")
        + (opt.sheetNo ? '<text x="' + (SW - M - 3) + '" y="' + (ty + 5.5) + '" text-anchor="end">' + esc(opt.sheetNo) + "</text>" : "")
        + '<text x="' + (SW - M - 3) + '" y="' + (ty + 14.5) + '" text-anchor="end" class="sm">bitGen Studio · Sketcher</text></g>');
    }
    const css = "svg{background:#fff}.vis{fill:none;stroke:#000;stroke-width:.5;stroke-linejoin:round;stroke-linecap:round}.hid{fill:none;stroke:#000;stroke-width:.25;stroke-dasharray:2 1.2}"
      + ".dim line{stroke:#1a5fb4;stroke-width:.18}.dim text{fill:#1a5fb4;font:3.5px sans-serif}.ah{fill:#1a5fb4;stroke:none}.vn{font:bold 3.5px sans-serif;fill:#000}"
      + ".cut{fill:url(#hatch);fill-rule:evenodd;stroke:#000;stroke-width:.5;stroke-linejoin:round}.cutline line{stroke:#000;stroke-width:.35;stroke-dasharray:6 1.2 1 1.2}.cutline text{font:bold 4px sans-serif;fill:#000}.cutline .cpe{stroke-width:.7;stroke-dasharray:none}.cutline .cpa{stroke-dasharray:none}.cah{fill:#000;stroke:none}"   // 3.313.0: SECTION A-A
      + ".cl line{stroke:#000;stroke-width:.18;stroke-dasharray:3 .8 .6 .8}"   // 3.314.0: centre marks
      + ".tb line,.tb circle,.tb path{fill:none;stroke:#000;stroke-width:.5}.tb .tbk{fill:none;stroke:#000;stroke-width:.7}.tb .tbt{fill:none;stroke:#000;stroke-width:.25}.tb .nfill{fill:#000;stroke:none}"   // 3.323.0: the templates' thick / thin lines
      + ".tb rect{fill:none;stroke:#000;stroke-width:.5}.tb text{font:3.5px sans-serif;fill:#000}.tb .big{font:bold 5px sans-serif}.tb .sm{font:2.5px sans-serif;fill:#555}";
    const svg = '<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="' + SW + 'mm" height="' + SH + 'mm" viewBox="0 0 ' + SW + " " + SH + '"><title>' + name + "</title><style>" + css + '</style><rect x="0" y="0" width="' + SW + '" height="' + SH + '" fill="#fff"/>' + BG.body   // 3.323.0: + the sheet's background
      + (PT ? "" : '<rect x="' + (M - 3) + '" y="' + (M - 3) + '" width="' + (SW - 2 * M + 6) + '" height="' + (SH - 2 * M + 6) + '" fill="none" stroke="#000" stroke-width=".7"/>') + out.join("") + "</svg>\n";
    const defs = (SEC ? '<pattern id="hatch" patternUnits="userSpaceOnUse" width="2" height="2" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="2" stroke="#000" stroke-width=".2"/></pattern>' : "") + BG.defs;
    return { svg: defs ? svg.replace("<style>", "<defs>" + defs + "</defs><style>") : svg, scale: s, scaleName: scaleName(s), views, circles: circ, section: SEC, cutline: CUT, area: AR, tpl, bg: BG.bg };
  }

  const pure = { weld, edgeList, VIEWS, basisOf, viewLines, under, chain, circlesOf, scaleFor, scaleName, sectionOf, clipMesh, inLoops, beyondOf, ordsOf, spread, placeLabel, clipLine, sheet };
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
    const T = root.PPTitles && root.PPTitles.prefs ? root.PPTitles.prefs() : null, tn = T ? (root.PPTitles.TEMPLATES.find((t) => t.k === T.tpl) || {}).t : "";
    P().menu(anchor, [{ head: "📐 Drawing - " + (T ? T.paperName : "A3") + ", millimetres" + (T && T.tpl !== "strip" ? " · " + tn : "") }, { label: ".svg - to view / edit as a picture", run: go("svg") }, { label: ".pdf - to print or send", run: go("pdf") },
      { label: ".dxf - for CAD (layers: visible, hidden, centre lines, dimensions, section)", run: go("dxf") },
      { label: "⚙ Title sheet & background… (template, paper, project details, colour / gradient / picture)", run: () => { if (root.PPTitles) root.PPTitles.dialog().then((ok) => { if (ok) say("📐 the drawings' title sheet and background are set - 📐 Drawing uses them"); }); } }]);   // 3.323.0
    return null;
  }
  const FMT = { svg: "image/svg+xml", pdf: "application/pdf", dxf: "application/dxf" };   // 3.315.0
  function out(m, nm, fmt) {
    // 3.313.0: the ✂ section slider cutting = a SECTION A-A of its (first) plane: kept side n · q + c ≥ 0 (metres) -> n · q = −1000 c (mm)
    const SP = root.PPSection && root.PPSection.planes ? root.PPSection.planes() : [], sec = SP.length ? { n: SP[0].n.slice(), k: -SP[0].c * 1000 } : null;
    // 3.323.0: the title sheet, paper and background of ⚙ Title sheet & background (pptitles.js)
    const T = root.PPTitles && root.PPTitles.prefs ? root.PPTitles.prefs() : null;
    let r; try { r = sheet(m, Object.assign({ name: nm, section: sec }, T ? { paper: T.paper, titles: { tpl: T.tpl, fields: T.fields, bg: T.bg } } : {})); } catch (e) { say("📐 Drawing: " + (e.message || e)); return null; }
    const pbg = T && r.bg && r.bg.kind !== "none" ? pdfBg(r.bg, T.paper) : null;
    const f = FMT[fmt] ? fmt : "svg", X = root.PPDrawOut;
    if (f !== "svg" && !(X && X[f])) { say("📐 Drawing: the ." + f + " writer (ppdrawout.js) did not load"); return null; }
    // 3.316.0: the file keeps the name's letters in any language (a solid named in Chinese was "_ _ drawing.pdf")
    const fname = String(nm).replace(/[^\p{L}\p{N} ._-]+/gu, "_") + " drawing." + f;
    const finish = (data, note) => {
      const a = doc.createElement("a"); a.href = URL.createObjectURL(new Blob([data], { type: FMT[f] })); a.download = fname;
      doc.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    say("📐 " + a.download + " - front / top / right + " + (r.section ? "SECTION A-A (the ✂ slider's cut)" : sec ? "iso (the ✂ slider's cut misses it)" : "iso (✂ the section slider cutting = a section view instead)") + ", scale " + r.scaleName + ", millimetres" + (f === "dxf" ? " (R12, a layer per kind of line)" : "") + (note || ""));
      try { if (root.H3TestEvent) root.H3TestEvent("pp_drawing", r.scaleName); } catch (e) { /* fine */ }
      return data;
    };
    // 3.316.0: a text the PDF's own fonts cannot show (a solid named in Chinese / Japanese) = a CJK font of this computer, the glyphs
    // it needs embedded (fontkit + GET /api/fonts/cjk - lib/cjkFont.js); the busy pill while it loads
    if (f === "pdf" && X.cjkNeeded && X.cjkNeeded(r.svg)) {
      const work = cjkFontFor(r.svg).then((font) => (font ? X.cjkFor(r.svg, font).then((cj) => finish(X.pdf(r.svg, { title: nm, cjk: cj, bg: pbg }), " - " + (font.familyName || cj.name) + " embedded for the Chinese / Japanese text"))
        : finish(X.pdf(r.svg, { title: nm, bg: pbg }), " - no Chinese / Japanese font with those characters on this computer: they show as ? (a .ttf / .ttc one in the studio's fonts folder fixes it)")));
      const B = root.H3Busy;
      return (B && B.task ? B.task("📐 Embedding a Chinese / Japanese font in the .pdf", work) : work).catch((e) => { say("📐 Drawing .pdf: " + (e.message || e)); return null; });
    }
    let data; try { data = f === "svg" ? r.svg : f === "pdf" ? X.pdf(r.svg, { title: nm, bg: pbg }) : X.dxf(r.svg); } catch (e) { say("📐 Drawing ." + f + ": " + (e.message || e)); return null; }
    return finish(data);
  }
  /** 3.323.0: the background for the .pdf writer - the gradient's line, the picture's JPEG bytes and its tiles */
  function pdfBg(bg, paper) {
    const PT = root.PPTitles, [SW, SH] = paper; if (!PT) return null;
    if (bg.kind === "gradient") return Object.assign({}, bg, { line: PT.gradLine(bg.angle, SW, SH) });
    if (bg.kind === "texture") { const jpeg = PT.jpegOf(bg); return jpeg ? Object.assign({}, bg, { jpeg, tiles: PT.tiles(bg, SW, SH) }) : null; }
    return bg;
  }
  /** 3.317.0: the 📄 Plans dialog's "📐 Solids" - a page per solid of the model at that paper size (o.date in the strip, the ✂ slider's
   *  section as in 📐 Drawing) -> [{page (ppdrawout toPlans), scale (Plans' way: 2 = 1:2, 0.5 = 2:1), name}]; each solid's sheet is
   *  kept until its mesh is rebuilt (the dialog composes again on every change) */
  const PLC = new WeakMap();
  function plansPages(o, size) {
    const X = root.PPDrawOut, M = ST() && ST().M; if (!X || !X.toPlans || !M) return [];
    const SP = root.PPSection && root.PPSection.planes ? root.PPSection.planes() : [], sec = SP.length ? { n: SP[0].n.slice(), k: -SP[0].c * 1000 } : null, out = [];
    (M.solids || []).forEach((so) => {
      const mc = SO() && SO().MESH && SO().MESH.get(so.id); if (!mc || !mc.mesh) return;
      const T = root.PPTitles && root.PPTitles.prefs ? root.PPTitles.prefs() : null, tt = T ? { tpl: T.tpl, fields: T.fields } : null;   // 3.323.0: the title sheet (not the background)
      const key = [so.name, size[0], size[1], (o && o.date) || "", sec ? sec.n.join() + "/" + sec.k : "-", JSON.stringify(so.fr), JSON.stringify(tt)].join("|");
      let C = PLC.get(mc); if (!C || C.key !== key) {
        const m = meshOfSolids([so]); if (!m.triangles.length) return;
        let r; try { r = sheet(m, Object.assign({ name: so.name, paper: size, date: o && o.date, section: sec, sheetNo: "SHEET 1 OF 1" }, tt ? { titles: tt } : {})); } catch (e) { return; }
        C = { key, page: X.toPlans(r.svg), scale: r.scale >= 1 ? 1 / r.scale : Math.round(1 / r.scale) }; PLC.set(mc, C);
      }
      out.push({ page: { w: C.page.w, h: C.page.h, prims: C.page.prims.map((p) => Object.assign({}, p)) }, scale: C.scale, name: so.name });
    });
    return out;
  }
  /* 3.316.0: the CJK font for a .pdf - fontkit (static/vendor, loaded once) + this computer's Chinese / Japanese fonts, best first for
     the text's language; the first face (a .ttc holds several) with EVERY character the sheet needs. Files kept for the session. */
  let FK = null; const CJKF = {};
  function fontkitLib() {
    if (root.fontkit && root.fontkit.create) return Promise.resolve(root.fontkit);
    return FK || (FK = new Promise((res, rej) => { const sc = doc.createElement("script"); sc.src = "/static/vendor/fontkit.umd.min.js"; sc.onload = () => (root.fontkit ? res(root.fontkit) : rej(new Error("fontkit did not load"))); sc.onerror = () => { FK = null; rej(new Error("fontkit did not load")); }; doc.head.appendChild(sc); }));
  }
  function cjkFontFor(svg) {
    const X = root.PPDrawOut, txt = X.prims(svg).items.filter((i) => i.t === "text").map((i) => i.s).join(""), lang = /[\u3040-\u30ff]/.test(txt) ? "ja" : "zh";
    const cps = [...new Set([...txt].map((ch) => ch.codePointAt(0)).filter((cp) => cp > 0xff && ![0x2300, 0xd7, 0xb7, 0x2212, 0x2013, 0x2014].includes(cp)))];
    const pref = (ft) => { const n = String(ft.postscriptName || "") + " " + String(ft.familyName || ""); return (/mono/i.test(n) ? -2 : 0) + (lang === "ja" ? (/jp|japan|gothic|meiryo|ipa/i.test(n) ? 2 : 0) : (/cjksc|sc-|gb|yahei|hei|deng|song|sun/i.test(n) ? 2 : 0)); };
    return fontkitLib().then((fk) => fetch("/api/fonts/cjk/list?lang=" + lang).then((r) => r.json()).then(async (j) => {
      for (const fi of (j.files || []).slice(0, 4)) {
        const buf = CJKF[fi.name] || (CJKF[fi.name] = await fetch("/api/fonts/cjk?lang=" + lang + "&i=" + fi.i).then((r) => (r.ok ? r.arrayBuffer() : null)));
        if (!buf) continue;
        let c; try { c = fk.create(new Uint8Array(buf)); } catch (e) { continue; }
        const faces = c.fonts ? c.fonts.slice().sort((a, b) => pref(b) - pref(a)) : [c], hit = faces.find((ft) => cps.every((cp) => ft.hasGlyphForCodePoint(cp)));
        if (hit) return hit;
      }
      return null;
    }));
  }
  root.PPDrawing = Object.assign({}, pure, { save, saveWorld, menu, plansPages, meshOfSolids, meshOfWorld });
})(typeof window !== "undefined" ? window : globalThis);
