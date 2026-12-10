/* bitGen Studio — ext/pushpulldock/ppdecimate.js (3.302.0): ▽ DECIMATE A BIG MESH in the 📏 Sketcher (window.PPDecimate / require())
 * - Forma idea 8 (claude/PROPOSAL-FORMA-IDEAS.md: "Decimate (simplify) a big imported mesh"). Our own code of the published method
 * (Garland & Heckbert 1997, quadric error edge collapse) - no GPL.
 *
 *   Right-click a face of a plain mesh (an imported model, a ⧉ Plain solid, a group - not a 🧊 solid with a timeline) ▸
 *     ▽ Decimate to 50 % / 25 % / 10 %   the mesh's triangles cut down to that share, the shape kept as well as it can be: each step
 *                                       joins the two ends of the edge whose join moves the surface least (the sum of the squared
 *                                       distances to the planes of the faces round them - their "quadric"), the joined point put
 *                                       where that sum is smallest; flat parts go first, sharp edges and corners last
 *   An open mesh's free edges (its outline) are held (a heavy penalty), a join that would fold a face over or pinch the mesh into a
 *   non-manifold edge is skipped. Quads / polygons are split into triangles first. One undo step; the group keeps its name / colours.
 *
 * Pure (Node: scripts/test-pp330200.js): decimate(V, T, target, opts) -> {V, T}; triangulate(F).
 */
(function (root) {
  "use strict";
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  /** polygons [{v, mat}] -> triangles [{v: [a, b, c], mat}] (a fan - the faces are convex quads / flat polygons) */
  function triangulate(F) {
    const out = [];
    F.forEach((f) => { for (let k = 1; k + 1 < f.v.length; k++) out.push({ v: [f.v[0], f.v[k], f.v[k + 1]], mat: f.mat == null ? null : f.mat }); });
    return out;
  }
  // a quadric = the 10 numbers of a symmetric 4 x 4: [aa ab ac ad bb bc bd cc cd dd]
  const qPlane = (n, d, w) => { const [a, b, c] = n, k = w || 1; return [a * a * k, a * b * k, a * c * k, a * d * k, b * b * k, b * c * k, b * d * k, c * c * k, c * d * k, d * d * k]; };
  const qAdd = (q, r) => { for (let i = 0; i < 10; i++) q[i] += r[i]; return q; };
  const qErr = (q, p) => { const [x, y, z] = p; return q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9]; };
  /** the point where a quadric is smallest (its 3 x 3 solved) | null when it is (nearly) singular */
  function qBest(q) {
    const A = [[q[0], q[1], q[2]], [q[1], q[4], q[5]], [q[2], q[5], q[7]]], b = [-q[3], -q[6], -q[8]];
    const det = A[0][0] * (A[1][1] * A[2][2] - A[1][2] * A[2][1]) - A[0][1] * (A[1][0] * A[2][2] - A[1][2] * A[2][0]) + A[0][2] * (A[1][0] * A[2][1] - A[1][1] * A[2][0]);
    const scale = Math.max(1e-30, Math.abs(q[0]) + Math.abs(q[4]) + Math.abs(q[7])); if (Math.abs(det) < 1e-12 * scale * scale * scale) return null;
    const col = (i) => A.map((r, k) => r.map((x, j) => (j === i ? b[k] : x)));
    const d3 = (M) => M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]);
    return [d3(col(0)) / det, d3(col(1)) / det, d3(col(2)) / det];
  }
  /** a small binary heap of [cost, edge a, edge b, stamp] */
  function heap() {
    const H = [];
    const up = (i) => { while (i > 0) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } };
    const down = (i) => { for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < H.length && H[l][0] < H[m][0]) m = l; if (r < H.length && H[r][0] < H[m][0]) m = r; if (m === i) break; [H[m], H[i]] = [H[i], H[m]]; i = m; } };
    return { push(x) { H.push(x); up(H.length - 1); }, pop() { const t = H[0], e = H.pop(); if (H.length) { H[0] = e; down(0); } return t; }, get size() { return H.length; } };
  }
  /** V [[x,y,z]], T [{v: [a, b, c], mat}] (triangles), target = how many triangles to keep; opts {keepBorder (default true)} -> {V, T} */
  function decimate(V0, T0, target, opts) {
    const o = opts || {}, keepBorder = o.keepBorder !== false;
    const V = V0.map((p) => p.slice()), T = T0.map((t) => ({ v: t.v.slice(), mat: t.mat == null ? null : t.mat, alive: true }));
    const goal = Math.max(4, Math.round(target));
    let live = T.length; if (live <= goal) return { V: V0.map((p) => p.slice()), T: T0.map((t) => ({ v: t.v.slice(), mat: t.mat })) };
    const vT = V.map(() => new Set()); T.forEach((t, i) => t.v.forEach((x) => vT[x].add(i)));
    const Q = V.map(() => new Array(10).fill(0)), nrm = (t) => cross(sub(V[t.v[1]], V[t.v[0]]), sub(V[t.v[2]], V[t.v[0]]));
    T.forEach((t) => { const n = nrm(t), L = Math.hypot(n[0], n[1], n[2]); if (L < 1e-30) return; const u = n.map((x) => x / L), q = qPlane(u, -dot(u, V[t.v[0]]), L / 2); t.v.forEach((x) => qAdd(Q[x], q)); });
    const ek = (a, b) => (a < b ? a * 4294967296 + b : b * 4294967296 + a);
    const edgeFaces = new Map();
    T.forEach((t, i) => t.v.forEach((a, k) => { const b = t.v[(k + 1) % 3], key = ek(a, b); if (!edgeFaces.has(key)) edgeFaces.set(key, []); edgeFaces.get(key).push(i); }));
    // the outline: a plane through each free edge, square to its face, heavily weighted - its points barely move
    if (keepBorder) edgeFaces.forEach((fs, key) => {
      if (fs.length !== 1) return;
      const t = T[fs[0]], a = Math.floor(key / 4294967296), b = key % 4294967296, n = nrm(t), e = sub(V[b], V[a]), m = cross(e, n), L = Math.hypot(m[0], m[1], m[2]); if (L < 1e-30) return;
      const u = m.map((x) => x / L), w = 1000 * dot(e, e), q = qPlane(u, -dot(u, V[a]), w); qAdd(Q[a], q); qAdd(Q[b], q);
    });
    const stamp = V.map(() => 0), H = heap();
    const place = (a, b) => {
      const q = qAdd(Q[a].slice(), Q[b]), p = qBest(q);
      const cands = (p ? [p] : []).concat([V[a], V[b], V[a].map((x, i) => (x + V[b][i]) / 2)]);
      let best = null, bc = Infinity; cands.forEach((c) => { const e = qErr(q, c); if (e < bc) { bc = e; best = c; } });
      return { p: best, cost: Math.max(0, bc) };
    };
    const pushEdge = (a, b) => { const r = place(a, b); H.push([r.cost, a, b, stamp[a] + stamp[b], r.p]); };
    edgeFaces.forEach((fs, key) => pushEdge(Math.floor(key / 4294967296), key % 4294967296));
    const nbrs = (x) => { const s = new Set(); vT[x].forEach((i) => T[i].v.forEach((y) => { if (y !== x) s.add(y); })); return s; };
    while (live > goal && H.size) {
      const [, a, b, st, p] = H.pop();
      if (!vT[a].size || !vT[b].size || st !== stamp[a] + stamp[b]) continue;   // gone, or changed since
      const shared = [...vT[a]].filter((i) => vT[b].has(i)); if (!shared.length) continue;
      // the link: the two ends may share only the far corners of the faces on their edge (else a pinch)
      const na = nbrs(a), nb = nbrs(b), far = new Set(shared.map((i) => T[i].v.find((x) => x !== a && x !== b)));
      let pinch = false; na.forEach((x) => { if (x !== b && nb.has(x) && !far.has(x)) pinch = true; }); if (pinch) continue;
      // no face round them may turn over
      let flip = false;
      for (const x of [a, b]) for (const i of vT[x]) {
        if (shared.includes(i)) continue;
        const t = T[i], n0 = nrm(t), P = t.v.map((y) => (y === a || y === b ? p : V[y])), n1 = cross(sub(P[1], P[0]), sub(P[2], P[0]));
        if (dot(n0, n1) <= 1e-12 * Math.hypot(...n0) * Math.hypot(...n1) + 0) { flip = true; break; }
      }
      if (flip) continue;
      // join b into a
      shared.forEach((i) => { T[i].alive = false; T[i].v.forEach((x) => vT[x].delete(i)); live--; });
      vT[b].forEach((i) => { T[i].v = T[i].v.map((x) => (x === b ? a : x)); vT[a].add(i); });
      vT[b].clear(); V[a] = p; qAdd(Q[a], Q[b]); stamp[a]++; stamp[b]++;
      nbrs(a).forEach((x) => { stamp[x]++; });
      nbrs(a).forEach((x) => { nbrs(x).forEach((y) => { if (y !== a) pushEdge(x, y); }); pushEdge(a, x); });
    }
    // compact
    const map = new Map(), NV = [], NT = [];
    T.forEach((t) => { if (!t.alive) return; NT.push({ v: t.v.map((x) => { if (!map.has(x)) { map.set(x, NV.length); NV.push(V[x]); } return map.get(x); }), mat: t.mat }); });
    return { V: NV, T: NT };
  }
  const pure = { decimate, triangulate };
  const doc = root.document;
  if (!doc || !doc.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  /* ================================ the browser ================================ */
  const H = () => root.H3PushPull, G = () => root.PPGeo;
  const msg = (t) => { try { H().msg(t); } catch (e) { /* not booted */ } };
  /** ▽ the faces of the mesh under face `fid` cut down to `share` (0..1) of its triangles - one undo step -> triangles kept | 0 */
  function run(fid, share, opts) {
    const h = H(), SD = root.PPSubdiv; if (!h || !h.state || !h.state.M || !SD) return 0;
    const M = h.state.M, t = SD.targetOf(M, fid); if (!t) { msg("▽ a 🧊 solid's faces belong to its timeline - ⧉ Plain first to decimate it"); return 0; }
    const m = SD.meshOf(M, t.fids); if (m.why) { msg("▽ " + m.why); return 0; }
    const tris = triangulate(m.F), goal = Math.round(tris.length * share);
    if (tris.length < 20) { msg("▽ " + t.name + " has only " + tris.length + " triangles - nothing to simplify"); return 0; }
    const r = decimate(m.V, tris, goal, opts);
    const before = h.snapshot ? h.snapshot() : null;
    let gid = t.gid; if (!gid) gid = G().group(M, { f: t.fids }, t.name + " (simplified)");
    const g = M.g.find((x) => x.id === gid); if (g && !g.soft) { g.soft = true; g.crease = g.crease || 30; }
    M.f = M.f.filter((x) => !t.fids.includes(x.id));
    const base = M.v.length; r.V.forEach((p) => M.v.push(p.map((x) => Math.round(x * 1e9) / 1e9)));
    r.T.forEach((f) => M.f.push({ id: M.n++, loops: [f.v.map((i) => base + i)], mat: f.mat, grp: gid }));
    if (h.setSel) h.setSel({ f: [] });
    if (h.commit) h.commit("decimate", before);
    msg("▽ " + t.name + ": " + tris.length + " triangles -> " + r.T.length + " - ↶ to undo");
    return r.T.length;
  }
  let inside = false;
  function menuFor(p, at) {
    if (inside || !p || !p.face || !root.PPSubdiv) return null;
    const h = H(), M = h && h.state && h.state.M; if (!M) return null;
    const t = root.PPSubdiv.targetOf(M, p.face); if (!t || !t.gid || t.fids.length < 20) return null;   // a group / an import of some size
    let base = null; inside = true; try { base = root.PPFaceMenu.itemsFor(p, at); } finally { inside = false; }
    const go = (s) => () => run(p.face, s);
    const items = [["▽ Decimate to 50 %", "Half the triangles - the shape kept (flat parts simplified first)", go(0.5)], ["▽ Decimate to 25 %", "A quarter of the triangles", go(0.25)], ["▽ Decimate to 10 %", "A tenth of the triangles - for a big scan / import", go(0.1)]];
    if (base && Array.isArray(base.items)) return Object.assign({}, base, { items: base.items.concat(items) });
    return { head: "▽ " + t.name + " (" + t.fids.length + " faces)", items };
  }
  function boot() {
    if (!root.PPFaceMenu || !root.PPFaceMenu.state) return false;
    const FM = root.PPFaceMenu.state; if (!(FM.extra || []).includes(menuFor)) FM.extra = (FM.extra || []).concat([menuFor]);
    return true;
  }
  if (!boot()) { let k = 0; const tm = root.setInterval(() => { if (boot() || ++k > 120) root.clearInterval(tm); }, 500); }
  root.PPDecimate = Object.assign({}, pure, { run, menuFor });
})(typeof window !== "undefined" ? window : globalThis);
