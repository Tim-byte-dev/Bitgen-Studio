/* bitGen Studio — ext/pushpulldock/ppsubdiv.js (3.301.0): ◐ SUBDIVIDE A PLAIN MESH (Catmull-Clark) in the 📏 Sketcher
 * (window.PPSubdiv / require()) - Forma idea 7 (claude/PROPOSAL-FORMA-IDEAS.md: "Subdivision surface (Catmull-Clark) for plain
 * meshes - follows on from 3.200's real quad faces"). Tim (10 Dec): "continue next". Our own code (the textbook rules) - no GPL.
 *
 *   Right-click a face of a PLAIN mesh - an imported model, a ⧉ Plain solid, a group, or a closed shape you drew and pushed / pulled
 *   (not a 🧊 solid with a timeline: its faces belong to OpenCascade) - ▸ ◐ Subdivide…:
 *     Levels       1 - 3 (each one: every face -> one quad per corner; a box: 6 -> 24 -> 96 -> 384 faces)
 *     Sharp edges  none (a box becomes a rounded blob, Blender's subdivision surface) | kept over 30° / 60° (those edges stay
 *                  creases - a box keeps its edges and rounds nothing; a bevelled box rounds only its bevels)
 *     Outline      an open mesh's free edges: kept where they are (the outline does not shrink) | smoothed
 *   ✓ = the faces replaced by the smooth quads (one undo step) in a smooth group (its lines hidden across the curve, crease 30°);
 *   the quads stay quads (bend slightly - drawn through their best plane), so ◐ again goes on from them and ⤓ .obj with quads
 *   exports them. At most 60 000 faces afterwards.
 *
 * Pure (Node: scripts/test-pp330100.js): subdivide(V, F, opts) -> {V, F}; meshOf(M, fids) -> {V, F, map}; countAfter(F, levels).
 */
(function (root) {
  "use strict";
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const MAXF = 60000;
  /** a polygon's normal (Newell - fine for a slightly bent quad) */
  function normalOf(P) {
    const n = [0, 0, 0];
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); }
    return unit(n);
  }
  /** how many faces after `levels` rounds (the first round: n per n-gon, after that x 4) */
  function countAfter(F, levels) {
    const L = Math.max(0, levels | 0); if (!L) return F.length;
    return F.reduce((s, f) => s + f.v.length, 0) * Math.pow(4, L - 1);
  }
  /** ONE Catmull-Clark round. V [[x,y,z]], F [{v: [i ...], mat}] -> {V, F}; sharpCos: an edge whose faces turn more than that angle
      is a crease (null = none); keepOutline: an open mesh's free edges stay put */
  function once(V, F, sharpCos, keepOutline) {
    const ek = (a, b) => (a < b ? a + "_" + b : b + "_" + a);
    const E = new Map(), FP = F.map((f) => mul(f.v.reduce((s, i) => add(s, V[i]), [0, 0, 0]), 1 / f.v.length));
    const FN = F.map((f) => normalOf(f.v.map((i) => V[i])));
    F.forEach((f, fi) => f.v.forEach((a, k) => { const b = f.v[(k + 1) % f.v.length], key = ek(a, b); let e = E.get(key); if (!e) { e = { a, b, f: [] }; E.set(key, e); } e.f.push(fi); }));
    const out = V.map((p) => p.slice()), edgeIdx = new Map();
    // what each edge is: smooth (2 faces, not sharp) | crease (2 faces, sharp) | border (1 face, or 3+)
    E.forEach((e) => { e.kind = e.f.length !== 2 ? "border" : sharpCos != null && dot(FN[e.f[0]], FN[e.f[1]]) < sharpCos ? "crease" : "smooth"; });
    // edge points
    E.forEach((e, key) => {
      const mid = mul(add(V[e.a], V[e.b]), 0.5);
      const p = e.kind === "smooth" ? mul(add(add(V[e.a], V[e.b]), add(FP[e.f[0]], FP[e.f[1]])), 0.25) : mid;
      edgeIdx.set(key, out.length); out.push(p);
    });
    // vertex points
    const vE = V.map(() => []), vF = V.map(() => []);
    E.forEach((e) => { vE[e.a].push(e); vE[e.b].push(e); });
    F.forEach((f, fi) => f.v.forEach((i) => vF[i].push(fi)));
    V.forEach((P, i) => {
      if (!vE[i].length) return;
      const hard = vE[i].filter((e) => e.kind !== "smooth"), border = hard.filter((e) => e.kind === "border");
      if (border.length && keepOutline) return;                       // the outline stays where it is
      if (hard.length > 2) return;                                    // a corner (3 creases / borders meet) stays
      if (hard.length === 2) {                                        // along a crease or a border: the curve's own rule
        const o = hard.map((e) => V[e.a === i ? e.b : e.a]);
        out[i] = add(mul(P, 0.75), mul(add(o[0], o[1]), 0.125)); return;
      }
      if (hard.length === 1 && border.length) return;                 // the end of an open border - stays
      const n = vE[i].length, Fa = mul(vF[i].reduce((s, fi) => add(s, FP[fi]), [0, 0, 0]), 1 / vF[i].length);
      const R = mul(vE[i].reduce((s, e) => add(s, mul(add(V[e.a], V[e.b]), 0.5)), [0, 0, 0]), 1 / n);
      out[i] = mul(add(add(Fa, mul(R, 2)), mul(P, n - 3)), 1 / n);
    });
    // faces: one quad per corner (corner, its next edge's point, the face point, its previous edge's point) - the same winding
    const fpIdx = FP.map((p) => { out.push(p); return out.length - 1; });
    const NF = [];
    F.forEach((f, fi) => {
      const n = f.v.length;
      for (let k = 0; k < n; k++) {
        const v = f.v[k], nx = f.v[(k + 1) % n], pv = f.v[(k - 1 + n) % n];
        NF.push({ v: [v, edgeIdx.get(ek(v, nx)), fpIdx[fi], edgeIdx.get(ek(pv, v))], mat: f.mat == null ? null : f.mat });
      }
    });
    return { V: out, F: NF };
  }
  /** levels rounds: opts {levels 1-3, sharp: degrees | 0 (none), keepOutline} */
  function subdivide(V0, F0, opts) {
    const o = opts || {}, L = Math.max(1, Math.min(3, Math.round(+o.levels || 1)));
    if (countAfter(F0, L) > MAXF) throw new Error("that would be " + countAfter(F0, L) + " faces - " + MAXF + " at most (fewer levels)");
    const sharpCos = +o.sharp > 0 ? Math.cos((+o.sharp * Math.PI) / 180) : null;
    let m = { V: V0.map((p) => p.slice()), F: F0.map((f) => ({ v: f.v.slice(), mat: f.mat == null ? null : f.mat })) };
    for (let k = 0; k < L; k++) m = once(m.V, m.F, sharpCos, !!o.keepOutline);
    return m;
  }
  /** a model's faces (ids) as a small mesh: {V, F [{v, mat, id}], map: model vertex -> mesh vertex} | {why} */
  function meshOf(M, fids) {
    const ids = new Set(fids), map = new Map(), V = [], F = [];
    for (const Fc of M.f) {
      if (!ids.has(Fc.id)) continue;
      if (Fc.loops.length > 1) return { why: "a face with a hole cannot be subdivided - split it first" };
      F.push({ v: Fc.loops[0].map((i) => { if (!map.has(i)) { map.set(i, V.length); V.push(M.v[i].slice()); } return map.get(i); }), mat: Fc.mat == null ? null : Fc.mat, id: Fc.id });
    }
    if (F.length < 2) return { why: "pick a mesh of several faces (one flat face stays flat)" };
    return { V, F, map };
  }
  const pure = { subdivide, meshOf, countAfter, normalOf, MAXF };
  const doc = root.document;
  if (!doc || !doc.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  /* ================================ the browser ================================ */
  const H = () => root.H3PushPull, G = () => root.PPGeo;
  const msg = (t) => { try { H().msg(t); } catch (e) { /* not booted */ } };
  const flat = (M, F) => { const P = F.map((x) => G().face(M, x)).filter(Boolean); if (!P.length) return true; const n = G().faceNormal(M, P[0]); return P.every((x) => Math.abs(dot(G().faceNormal(M, x), n)) > 0.9999); };
  /** the faces a right-click on face `fid` means: its group's (not a 🧊 solid's), or the loose piece it is part of -> {fids, gid, name} | null */
  function targetOf(M, fid) {
    const F = G().face(M, fid); if (!F) return null;
    if (F.grp) {
      if (root.PPSolid && root.PPSolid.solidByGroup && root.PPSolid.solidByGroup(M, F.grp)) return null;   // a 🧊 solid: OpenCascade's faces
      const g = (M.g || []).find((x) => x.id === F.grp);
      return { fids: M.f.filter((x) => x.grp === F.grp).map((x) => x.id), gid: F.grp, name: g ? g.name : "Group" };
    }
    const sh = root.PPCons && root.PPCons.shapes ? root.PPCons.shapes(M).find((s) => s.f.includes(fid)) : null;
    const fids = sh ? sh.f.slice() : [fid];
    return { fids, gid: null, name: sh && root.PPCons.shapeName ? root.PPCons.shapeName(M, sh) : "Shape" };
  }
  /** ◐ the faces replaced by the subdivided quads - one undo step -> how many faces | 0 */
  function run(fid, opts) {
    const h = H(); if (!h || !h.state || !h.state.M) return 0;
    const M = h.state.M, t = targetOf(M, fid); if (!t) { msg("◐ a 🧊 solid's faces belong to its timeline - ⧉ Plain first to subdivide it"); return 0; }
    if (flat(M, t.fids)) { msg("◐ that shape is flat - subdividing keeps it flat (push / pull it into 3D first)"); return 0; }
    const m = meshOf(M, t.fids); if (m.why) { msg("◐ " + m.why); return 0; }
    let r; try { r = subdivide(m.V, m.F, opts); } catch (e) { msg("◐ " + e.message); return 0; }
    const before = h.snapshot ? h.snapshot() : null;
    let gid = t.gid;
    if (!gid) { gid = G().group(M, { f: t.fids }, t.name + " (smooth)"); }
    const g = M.g.find((x) => x.id === gid); if (g) { g.soft = true; g.crease = 30; }
    M.f = M.f.filter((x) => !t.fids.includes(x.id));
    const base = M.v.length; r.V.forEach((p) => M.v.push(p.map((x) => Math.round(x * 1e9) / 1e9)));
    r.F.forEach((f) => M.f.push({ id: M.n++, loops: [f.v.map((i) => base + i)], mat: f.mat, grp: gid }));
    if (h.setSel) h.setSel({ f: [] });
    if (h.commit) h.commit("subdivide", before);
    msg("◐ " + t.name + ": " + t.fids.length + " faces -> " + r.F.length + " (" + (+opts.levels || 1) + " level" + ((+opts.levels || 1) > 1 ? "s" : "") + ") - ↶ to undo");
    return r.F.length;
  }
  /** the right-click menu (ppfacemenu's extra list): a plain mesh's face -> its usual menu + ◐ Subdivide */
  let inside = false;
  function menuFor(p, at) {
    if (inside || !p || !p.face) return null;
    const h = H(), M = h && h.state && h.state.M; if (!M) return null;
    const t = targetOf(M, p.face); if (!t || t.fids.length < 2 || flat(M, t.fids)) return null;
    let base = null; inside = true; try { base = root.PPFaceMenu.itemsFor(p, at); } finally { inside = false; }
    const n = t.fids.length, go = (o) => () => run(p.face, o);
    const items = [
      ["◐ Subdivide (smooth)", "Catmull-Clark once: every face -> a quad per corner, the mesh rounded (" + n + " -> about " + countAfter(meshOf(M, t.fids).F || [], 1) + " faces)", go({ levels: 1 })],
      ["◐ Subdivide × 2", "Twice - smoother (about " + countAfter(meshOf(M, t.fids).F || [], 2) + " faces)", go({ levels: 2 })],
      ["◐ Subdivide, keep sharp edges", "Once, but edges whose faces turn more than 60° stay creases (a box keeps its edges, bevels round)", go({ levels: 1, sharp: 60 })],
      ["◐ Subdivide, keep the outline", "Once - an open mesh's free edges stay where they are", go({ levels: 1, keepOutline: true })]];
    if (base && Array.isArray(base.items)) return Object.assign({}, base, { items: base.items.concat(items) });
    return { head: "◐ " + t.name + " (" + n + " faces)", items };
  }
  function boot() {
    if (!root.PPFaceMenu || !root.PPFaceMenu.state) return false;
    const FM = root.PPFaceMenu.state; if (!(FM.extra || []).includes(menuFor)) FM.extra = (FM.extra || []).concat([menuFor]);
    return true;
  }
  if (!boot()) { let k = 0; const tm = root.setInterval(() => { if (boot() || ++k > 120) root.clearInterval(tm); }, 500); }
  root.PPSubdiv = Object.assign({}, pure, { targetOf, run, menuFor });
})(typeof window !== "undefined" ? window : globalThis);
