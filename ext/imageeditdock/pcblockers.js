/* pcblockers.js — 🧱 DRAWN SUN BLOCKERS (3.295.0 - L6 part 2 of claude/PROPOSAL-LIGHTS-TOOL.md), window.PCBlockers.
 *
 * Tim (8 Dec): "sun should be 3d like unreal engine, way to show walls and roofs and solids for lighting".
 *   A 💡 Lighting layer with a camera (✨ Fit grids / the 👁 View tool) keeps params.blockers = [{id, kind: box | wall | house, a, b
 *   ([x, z] on the ground, metres - two corners; a wall runs from a to b), h (m), ridge (m - a house's roof above its walls)}]. Drawn on
 *   the ground with a light tool (🧱 ＋ Box / Wall / House, then drag on the ground - a click = a standard one there), shown as a
 *   see-through wireframe while the light tools are on, never in the picture. They stand in the sun's way exactly like the furniture:
 *   stamped into the same ground height grid (pclightcam blockers / seen), so the ☀ sun throws their shadows on the ground and the
 *   walls, and they stop the light through the 🪟 windows - a house's gable roof too (its height rises to the ridge).
 * Pure (Node: scripts/test-ie329500.js, test-ie329600.js): KINDS, make, heightAt, stamp, edges, handles, edit (3.296.0: the picked one's
 * corners / centre / top dragged on the canvas). */
(function (root) {
  "use strict";
  const isNode = typeof module !== "undefined" && module.exports;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), r2 = (v) => Math.round(v * 100) / 100;
  /** the standard ones (m): a click = this size round the point */
  const KINDS = { box: { label: "🧱 Box", w: 2, d: 2, h: 2.5, ridge: 0 }, wall: { label: "🧱 Wall", w: 4, d: 0, h: 2.4, ridge: 0, thick: 0.2 }, house: { label: "🏠 House", w: 8, d: 6, h: 2.8, ridge: 2 } };
  /** a new one from a drag a -> b on the ground (a click: b ≈ a = the standard size round a) */
  function make(kind, a, b, id) {
    const K = KINDS[kind] || KINDS.box, small = Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.3;
    let A = a, B = b;
    if (small) A = kind === "wall" ? [a[0] - K.w / 2, a[1]] : [a[0] - K.w / 2, a[1] - K.d / 2], B = kind === "wall" ? [a[0] + K.w / 2, a[1]] : [a[0] + K.w / 2, a[1] + K.d / 2];
    return { id: id || "bk" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), kind: KINDS[kind] ? kind : "box", a: A.map(r2), b: B.map(r2), h: K.h, ridge: K.ridge };
  }
  /** its height (m) at ground point (x, z): 0 = not on it */
  function heightAt(q, x, z) {
    const h = clamp(+q.h || 0, 0, 200);
    if (q.kind === "wall") {
      const dx = q.b[0] - q.a[0], dz = q.b[1] - q.a[1], l2 = dx * dx + dz * dz || 1e-9, t = clamp(((x - q.a[0]) * dx + (z - q.a[1]) * dz) / l2, 0, 1);
      return Math.hypot(x - q.a[0] - t * dx, z - q.a[1] - t * dz) <= (KINDS.wall.thick / 2) ? h : 0;
    }
    const x0 = Math.min(q.a[0], q.b[0]), x1 = Math.max(q.a[0], q.b[0]), z0 = Math.min(q.a[1], q.b[1]), z1 = Math.max(q.a[1], q.b[1]);
    if (x < x0 || x > x1 || z < z0 || z > z1) return 0;
    if (q.kind !== "house") return h;
    const rg = clamp(+q.ridge || 0, 0, 50), across = x1 - x0 <= z1 - z0;   // the ridge runs along the longer side
    const d = across ? Math.abs(x - (x0 + x1) / 2) / ((x1 - x0) / 2 || 1) : Math.abs(z - (z0 + z1) / 2) / ((z1 - z0) / 2 || 1);
    return h + rg * (1 - clamp(d, 0, 1));
  }
  /** the blockers stamped into a ground height grid (B0 = the furniture's, pclightcam blockers - kept, its extent widened) -> a B for
   *  pclightcam seen / sunShade / sunWalls, or B0 / null with none */
  function stamp(list, B0, cell) {
    const L = (list || []).filter((q) => q && q.a && q.b && +q.h > 0); if (!L.length) return B0 || null;
    const c = B0 ? B0.cell : cell || 0.05, m = 0.3;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const q of L) { x0 = Math.min(x0, q.a[0], q.b[0]); x1 = Math.max(x1, q.a[0], q.b[0]); z0 = Math.min(z0, q.a[1], q.b[1]); z1 = Math.max(z1, q.a[1], q.b[1]); }
    x0 -= m; z0 -= m; x1 += m; z1 += m;
    if (B0) { x0 = Math.min(x0, B0.x0); z0 = Math.min(z0, B0.z0); x1 = Math.max(x1, B0.x0 + B0.nx * c); z1 = Math.max(z1, B0.z0 + B0.nz * c); }
    let cc = c; while (Math.ceil((x1 - x0) / cc) * Math.ceil((z1 - z0) / cc) > 1.6e6) cc *= 1.5;   // a big house far off: coarser cells
    const nx = Math.ceil((x1 - x0) / cc) + 1, nz = Math.ceil((z1 - z0) / cc) + 1, grid = new Float32Array(nx * nz);
    let maxH = 0, n = 0;
    if (B0) for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) {
      const ga = Math.floor((x0 + (a + 0.5) * cc - B0.x0) / B0.cell), gb = Math.floor((z0 + (b + 0.5) * cc - B0.z0) / B0.cell);
      if (ga >= 0 && gb >= 0 && ga < B0.nx && gb < B0.nz) grid[b * nx + a] = B0.grid[gb * B0.nx + ga];
    }
    for (const q of L) {
      const qa = Math.min(q.a[0], q.b[0]) - 0.2, qb = Math.max(q.a[0], q.b[0]) + 0.2, qc = Math.min(q.a[1], q.b[1]) - 0.2, qd = Math.max(q.a[1], q.b[1]) + 0.2;
      for (let b = Math.max(0, Math.floor((qc - z0) / cc)); b <= Math.min(nz - 1, Math.ceil((qd - z0) / cc)); b++) for (let a = Math.max(0, Math.floor((qa - x0) / cc)); a <= Math.min(nx - 1, Math.ceil((qb - x0) / cc)); a++) {
        const v = heightAt(q, x0 + (a + 0.5) * cc, z0 + (b + 0.5) * cc); if (v > grid[b * nx + a]) grid[b * nx + a] = v;
      }
    }
    for (let i = 0; i < grid.length; i++) if (grid[i] > 0) { n++; if (grid[i] > maxH) maxH = grid[i]; }
    return { grid, x0, z0, nx, nz, cell: cc, maxH, n, slabs: B0 && B0.slabs ? B0.slabs : [], drawn: L.length };
  }
  /** its wireframe: [[P, Q], …] world segments (y up) - a box / wall: its 12 edges; a house: its walls + the gable roof */
  function edges(q) {
    const h = +q.h || 0, out = [], seg = (P, Q) => out.push([P, Q]);
    let C;
    if (q.kind === "wall") {
      const dx = q.b[0] - q.a[0], dz = q.b[1] - q.a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * KINDS.wall.thick / 2, nz = dx / l * KINDS.wall.thick / 2;
      C = [[q.a[0] + nx, q.a[1] + nz], [q.b[0] + nx, q.b[1] + nz], [q.b[0] - nx, q.b[1] - nz], [q.a[0] - nx, q.a[1] - nz]];
    } else {
      const x0 = Math.min(q.a[0], q.b[0]), x1 = Math.max(q.a[0], q.b[0]), z0 = Math.min(q.a[1], q.b[1]), z1 = Math.max(q.a[1], q.b[1]);
      C = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    }
    for (let i = 0; i < 4; i++) { const p = C[i], r = C[(i + 1) % 4]; seg([p[0], 0, p[1]], [r[0], 0, r[1]]); seg([p[0], h, p[1]], [r[0], h, r[1]]); seg([p[0], 0, p[1]], [p[0], h, p[1]]); }
    if (q.kind === "house" && +q.ridge > 0) {
      const [p0, p1, p2, p3] = C, across = p1[0] - p0[0] <= p3[1] - p0[1], top = h + +q.ridge;
      const R0 = across ? [(p0[0] + p1[0]) / 2, top, p0[1]] : [p0[0], top, (p0[1] + p3[1]) / 2], R1 = across ? [(p0[0] + p1[0]) / 2, top, p3[1]] : [p1[0], top, (p0[1] + p3[1]) / 2];
      seg(R0, R1);
      if (across) { seg([p0[0], h, p0[1]], R0); seg([p1[0], h, p1[1]], R0); seg([p3[0], h, p3[1]], R1); seg([p2[0], h, p2[1]], R1); }
      else { seg([p0[0], h, p0[1]], R0); seg([p3[0], h, p3[1]], R0); seg([p1[0], h, p1[1]], R1); seg([p2[0], h, p2[1]], R1); }
    }
    return out;
  }
  /** 3.296.0: its handles in the world - corners (a box / house: its footprint's 4, in the order x0z0, x1z0, x1z1, x0z1; a wall: its 2
   *  ends), centre (on the ground - drag = move it), top (over the centre at its full height - drag = its height) */
  function handles(q) {
    const h = (+q.h || 0) + (q.kind === "house" ? +q.ridge || 0 : 0);
    if (q.kind === "wall") { const c = [(q.a[0] + q.b[0]) / 2, (q.a[1] + q.b[1]) / 2]; return { corners: [[q.a[0], 0, q.a[1]], [q.b[0], 0, q.b[1]]], centre: [c[0], 0, c[1]], top: [c[0], h, c[1]] }; }
    const x0 = Math.min(q.a[0], q.b[0]), x1 = Math.max(q.a[0], q.b[0]), z0 = Math.min(q.a[1], q.b[1]), z1 = Math.max(q.a[1], q.b[1]), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    return { corners: [[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]], centre: [cx, 0, cz], top: [cx, h, cz] };
  }
  /** a handle dragged to ground point g ([x, z]) / a height -> the blocker changed (q0 = as it was when the drag began; d = the ground
   *  shift for "centre"; h for "top") */
  function edit(q0, part, g, h) {
    const q = Object.assign({}, q0, { a: q0.a.slice(), b: q0.b.slice() }), r2v = (v) => Math.round(v * 100) / 100;
    if (part === "top") { q.h = r2v(clamp(h, 0.1, 200) - (q.kind === "house" ? +q.ridge || 0 : 0)); if (q.h < 0.1) q.h = 0.1; return q; }
    if (part === "centre") { q.a = [r2v(q0.a[0] + g[0]), r2v(q0.a[1] + g[1])]; q.b = [r2v(q0.b[0] + g[0]), r2v(q0.b[1] + g[1])]; return q; }
    const c = +String(part).slice(1);
    if (q.kind === "wall") { if (c === 0) q.a = g.map(r2v); else q.b = g.map(r2v); return q; }
    const C = handles(q0).corners, o = C[(c + 2) % 4]; q.a = [o[0], o[2]]; q.b = g.map(r2v); return q;
  }
  const api = { KINDS, make, heightAt, stamp, edges, handles, edit };
  if (isNode) module.exports = api; else root.PCBlockers = api;
})(typeof window !== "undefined" ? window : globalThis);
