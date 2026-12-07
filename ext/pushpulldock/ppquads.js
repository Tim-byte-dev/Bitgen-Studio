/* bitGen Studio — ext/pushpulldock/ppquads.js (3.224.0): ⤓ .OBJ WITH QUADS - welded, the triangles joined into quads where they
 * make a good one (window.PPQuads / require()).
 *
 * Tim (6 Dec, on the boss welded to its face): "connect the new face with the minimal amount of rectangles"; agreed 7 Dec: "quads on
 * export - yes" (claude/PROPOSAL-WELD.md) - the model in bitGen keeps its faces as they are (the B-rep, ⧉ Plain untouched); what
 * LEAVES for Blender / Unreal / other 3D apps gets quads, because their subdivision / remeshing / UV tools want them.
 *
 *   The usual .obj (2.619.0) is a soup of triangles - every triangle its own 3 corners, nothing welded. This one:
 *     1. WELDS the corners (one vertex per position, 0.1 µm), so the mesh is one connected surface (subdivision works);
 *     2. JOINS neighbouring triangles into QUADS, best quads first (corners nearest 90°, flattest), greedily - each triangle in one
 *        quad at most: two triangles may join when they share an edge (wound the same way, the same colour) and
 *          - they come from the SAME drawn face (its triangulation's diagonal - always flat), or
 *          - they are a 🧊 solid's (OpenCascade's triangles) bent by less than 12° (a flat face's pair, a curved side's strip -
 *            a real edge of the solid, 45° say, is never folded), or an architecture part's lying flat (< 1°);
 *        the quad must be convex (no corner over 170°). A rectangle = 1 quad, a box = 6, a face with a square hole = 4 round it,
 *        a cylinder's side = a ring of quads. What cannot pair stays a triangle (an odd count, a fan).
 *     3. writes v (Y up, metres, as the usual .obj) and f with 4 or 3 corners, a material per colour (+ the .mtl).
 *
 * Pure (Node: scripts/test-pp322400.js): weld, quadify, collect, objQuads.
 */
(function (root) {
  "use strict";
  const DEF = "#d8d2c4";
  const SOLID_DEG = 12, FLAT_DEG = 1, MAX_CORNER = 170;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const len = (a) => Math.hypot(a[0], a[1], a[2]);
  const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const DEG = 180 / Math.PI;

  /** points -> one index per position (eps metres) */
  function weld(eps) {
    const e = eps || 1e-7, map = new Map(), V = [];
    return { V, at(p) { const k = Math.round(p[0] / e) + "," + Math.round(p[1] / e) + "," + Math.round(p[2] / e); let i = map.get(k); if (i == null) { i = V.length; V.push([p[0], p[1], p[2]]); map.set(k, i); } return i; } };
  }
  /** tris [{p: [a, b, c] (points), f (the face it comes from | null), g (a group | null), kind: "solid" | "flat" | null, col}]
      -> {V, F: [{v: [3 or 4 indices], col}], quads, tris} */
  function quadify(tris, eps) {
    const W = weld(eps), T = [];
    for (const t of tris || []) {
      const v = t.p.map((p) => W.at(p)); if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) continue;
      const P = v.map((i) => W.V[i]), n = cross(sub(P[1], P[0]), sub(P[2], P[0])); if (len(n) < 1e-18) continue;
      T.push({ v, n: unit(n), f: t.f == null ? null : t.f, g: t.g == null ? null : t.g, kind: t.kind || null, col: t.col || DEF, used: false });
    }
    const E = new Map();
    T.forEach((t, ti) => { for (let k = 0; k < 3; k++) { const a = t.v[k], b = t.v[(k + 1) % 3], key = a < b ? a + "_" + b : b + "_" + a; if (!E.has(key)) E.set(key, []); E.get(key).push([ti, a, b, (k + 2) % 3]); } });
    const cand = [];
    for (const L of E.values()) {
      if (L.length !== 2) continue;                                   // a border or a non-manifold edge: not joined across
      const [[t1, a1, b1, o1], [t2, a2, b2, o2]] = L;
      if (a1 !== b2 || b1 !== a2) continue;                           // wound the other way round
      const A = T[t1], B = T[t2]; if (A.col !== B.col) continue;
      const bend = Math.acos(Math.max(-1, Math.min(1, dot(A.n, B.n)))) * DEG;
      const same = A.f != null && A.f === B.f, grouped = A.g != null && A.g === B.g;
      const lim = same ? FLAT_DEG : grouped ? (A.kind === "solid" ? SOLID_DEG : FLAT_DEG) : -1;
      if (bend > lim) continue;
      const q = [A.v[o1], a1, B.v[o2], b1];                            // t1 = (o1, a, b), t2 = (b, a, o2) -> o1, a, o2, b
      const P = q.map((i) => W.V[i]), nn = unit([A.n[0] + B.n[0], A.n[1] + B.n[1], A.n[2] + B.n[2]]);
      let ok = true, err = 0;
      for (let k = 0; k < 4; k++) {
        const p = P[k], u = sub(P[(k + 3) % 4], p), w = sub(P[(k + 1) % 4], p), lu = len(u), lw = len(w);
        if (lu < 1e-12 || lw < 1e-12) { ok = false; break; }
        if (dot(cross(w, u), nn) <= 0) { ok = false; break; }         // a reflex (or flat) corner - not convex
        const ang = Math.acos(Math.max(-1, Math.min(1, dot(u, w) / (lu * lw)))) * DEG;
        if (ang > MAX_CORNER) { ok = false; break; }
        err += Math.abs(ang - 90);
      }
      if (ok) cand.push({ t1, t2, q, err: err + bend * 4 });
    }
    cand.sort((x, y) => x.err - y.err);
    const F = []; let quads = 0;
    for (const c of cand) { const A = T[c.t1], B = T[c.t2]; if (A.used || B.used) continue; A.used = B.used = true; F.push({ v: c.q, col: A.col }); quads++; }
    let tris3 = 0; T.forEach((t) => { if (!t.used) { F.push({ v: t.v.slice(), col: t.col }); tris3++; } });
    return { V: W.V, F, quads, tris: tris3 };
  }
  /** the model's faces as tris for quadify: tri(F) -> [[a, b, c] points] (the page's triangulator); solidGids = the 🧊 solids'
      groups; extra = ppglb-style meshes [{color, pos, idx}] (architecture) - each its own flat group */
  function collect(M, tri, extra) {
    const out = [], hg = new Set((M.g || []).filter((g) => g.hidden).map((g) => g.id)), sg = new Set(((M && M.solids) || []).map((s) => s.gid));
    for (const F of (M && M.f) || []) {
      if (F.hid || (F.grp != null && hg.has(F.grp))) continue;         // hidden in the outline - not exported (as the usual .obj)
      const TT = tri(F); if (!TT || !TT.length) continue;
      const solid = F.grp != null && sg.has(F.grp);
      TT.forEach((t) => out.push({ p: t, f: F.id, g: solid ? "s" + F.grp : null, kind: solid ? "solid" : null, col: F.mat || DEF }));
    }
    (extra || []).forEach((m, k) => {
      for (let i = 0; i + 2 < m.idx.length; i += 3) out.push({ p: [0, 1, 2].map((j) => { const q = m.idx[i + j] * 3; return [m.pos[q], m.pos[q + 1], m.pos[q + 2]]; }), f: null, g: "a" + k, kind: "flat", col: m.color || DEF });
    });
    return out;
  }
  const rgb = (hex) => { const h = /^#[0-9a-f]{6}$/i.test(hex || "") ? hex : DEF; return [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16) / 255); };
  /** quadify's result -> {obj, mtl} (Y up, metres, a material per colour - the usual .obj's names) */
  function objQuads(r, name) {
    const nm = String(name || "model").replace(/[^\w-]+/g, "_"), cols = [...new Set(r.F.map((f) => f.col))];
    const o = ["# bitGen Studio Sketcher - quads (" + r.quads + " quads, " + r.tris + " triangles, welded)", "mtllib " + nm + ".mtl", "o " + nm];
    r.V.forEach((p) => o.push("v " + +p[0].toFixed(7) + " " + +p[2].toFixed(7) + " " + +(-p[1]).toFixed(7)));
    let m = "";
    cols.forEach((c) => {
      const mat = "pp_" + String(c).replace("#", "");
      m += "newmtl " + mat + "\nKd " + rgb(c).map((x) => x.toFixed(4)).join(" ") + "\nKa 0 0 0\nd 1\n\n";
      o.push("usemtl " + mat);
      r.F.forEach((f) => { if (f.col === c) o.push("f " + f.v.map((i) => i + 1).join(" ")); });
    });
    return { obj: o.join("\n") + "\n", mtl: m };
  }
  const PPQuads = { SOLID_DEG, FLAT_DEG, MAX_CORNER, weld, quadify, collect, objQuads };
  if (typeof module !== "undefined" && module.exports) module.exports = PPQuads;
  root.PPQuads = PPQuads;
})(typeof window !== "undefined" ? window : globalThis);
