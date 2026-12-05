/* bitGen Studio — ext/pushpulldock/ppsolface.js (3.196.0): A SOLID'S FACE IS ONE FACE in the 📏 Sketcher (window.PPSolFace /
 * require()) - B2 of claude/PROPOSAL-LIVE-MOVE-AND-SPINE.md (Tim: "sketcher is showing triangle faces instead of solid faces").
 *
 * A 🧊 solid (and an imported mesh) is drawn as triangles; its real faces are the triangles between the lines the view draws
 * (the hidden ones cross a flat or smooth surface). Everything that points at a face of one now means the WHOLE face:
 *   - the hover light covers the whole face (ppview paintSel - V.region)
 *   - ➤ Select: press on a solid's flat face and drag = ⇧ Push/Pull of that face, live (the face moves, its sides stretch);
 *     release = ONE step: a Push/Pull feature in the solid's ⏱ timeline (OpenCascade builds it). Type a distance after it
 *     (Measurements box + Enter) = that Push/Pull changed to it.
 *   - ⇧ Push/Pull tool: the same on a solid's flat face (click, move, click - or drag); ⧈ Offset tool: the solid's ⧈ Offset face.
 *   - an imported mesh (a soft group, no features): the drag moves its flat face's corners along the face (the sides stretch).
 *   - a curved face of a solid is not pushed (it says to use ◇ Pick ▸ ⧈ Offset / ⤳ Sweep).
 *   - the status line counts real faces ("Box 1 · 6 faces", not its 12 triangles).
 *
 * Pure (Node: scripts/test-pp319600.js): regions, planarN, regionVerts, localRef, along.
 */
(function (root) {
  "use strict";
  const isNode = typeof module !== "undefined" && module.exports && !(root.document && root.document.getElementById);
  const GEO = () => root.PPGeo || (isNode ? require("./ppgeo.js") : null);
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const r4 = (x) => Math.round(x * 1e4) / 1e4;
  const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return v.map((x) => Math.round((x / l) * 1e6) / 1e6); };

  /** the real faces of the soft groups (solids, imports): faces joined across edges the view does not draw.
   *  M the model, drawn = a Set of edge keys the view draws -> Map(face id -> the ids of its whole face, shared array) */
  function regions(M, drawn, g0) {
    const g = g0 || GEO(), soft = new Set((M.g || []).filter((x) => x.soft).map((x) => x.id)), out = new Map();
    if (!soft.size) return out;
    const by = new Map(), par = new Map();
    const find = (a) => { let r = a; while (par.get(r) !== r) r = par.get(r); let x = a; while (par.get(x) !== r) { const n = par.get(x); par.set(x, r); x = n; } return r; };
    M.f.forEach((F) => {
      if (!soft.has(F.grp)) return; par.set(F.id, F.id);
      F.loops.forEach((l) => g.loopEdges(l).forEach(([a, b]) => { const k = g.edgeKey(a, b); (by.get(k) || by.set(k, []).get(k)).push(F); }));
    });
    by.forEach((L, k) => {
      if (L.length !== 2 || drawn.has(k) || L[0].grp !== L[1].grp) return;
      const a = find(L[0].id), b = find(L[1].id); if (a !== b) par.set(a, b);
    });
    const groups = new Map();
    par.forEach((_, id) => { const r = find(id); (groups.get(r) || groups.set(r, []).get(r)).push(id); });
    groups.forEach((ids) => ids.forEach((id) => out.set(id, ids)));
    return out;
  }
  /** the faces' shared normal when they lie in one plane (within ~0.5°), else null */
  function planarN(M, ids, g0) {
    const g = g0 || GEO(); let n0 = null;
    for (const id of ids) {
      const F = g.face(M, id); if (!F) continue; const n = g.faceNormal(M, F);
      if (!n0) { n0 = n; continue; }
      if (dot(n, n0) < 0.99996) return null;
    }
    if (!n0) return null;
    const p0 = M.v[g.face(M, ids[0]).loops[0][0]], span = Math.max(1e-6, ...regionVerts(M, ids).map((i) => Math.hypot(...sub(M.v[i], p0))));
    return regionVerts(M, ids).every((i) => Math.abs(dot(sub(M.v[i], p0), n0)) <= span * 1e-4 + 1e-7) ? n0 : null;
  }
  /** the corners of the faces (each once) */
  function regionVerts(M, ids) {
    const s = new Set(), want = new Set(ids);
    M.f.forEach((F) => { if (want.has(F.id)) F.loops.forEach((l) => l.forEach((i) => s.add(i))); });
    return [...s];
  }
  /** a world point + normal -> the solid's own space (fr: o, R rows, s = metres per unit = mm): the engine's face reference */
  function localRef(fr, wp, wn) {
    const d = sub(wp, fr.o), s = fr.s || 1;
    return { p: [0, 1, 2].map((k) => r4(dot(d, fr.R[k]) / s)), n: unit([0, 1, 2].map((k) => dot(wn, fr.R[k]))) };
  }
  /** the drag along the face's normal: the nearest point of the line p0 + n·t to the pointer's ray (o + d·s) -> t */
  function along(p0, n, o, d) {
    const w = sub(p0, o), a = dot(n, n), b = dot(n, d), c = dot(d, d), dd = dot(n, w), e = dot(d, w), den = a * c - b * b;
    return Math.abs(den) < 1e-12 ? 0 : (b * e - c * dd) / den;
  }
  /** 3.200.0 (Tim: "each face on a cube is split into 2 triangles instead of 1 square, use rectangular topology like
      blender"): a group's triangles merged into real faces - every flat patch (triangles joined across shared edges, all in
      one plane) becomes ONE face: its boundary chained into loops (the outer one + holes); a corner on a straight boundary
      that no other face uses is dropped. A cube: 12 triangles -> 6 squares; a cylinder's cap -> one n-gon; its side facets ->
      one quad each. Returns how many faces it made. */
  function tidy(M, gid, g0) {
    const g = g0 || GEO(), fs = M.f.filter((F) => F.grp === gid && F.loops.length === 1); if (fs.length < 2) return 0;
    const N = new Map(fs.map((F) => [F.id, g.faceNormal(M, F)])), by = new Map(), par = new Map(fs.map((F) => [F.id, F.id]));
    const find = (a) => { while (par.get(a) !== a) { par.set(a, par.get(par.get(a))); a = par.get(a); } return a; };
    fs.forEach((F) => g.loopEdges(F.loops[0]).forEach(([a, b]) => { const k = g.edgeKey(a, b); (by.get(k) || by.set(k, []).get(k)).push(F); }));
    by.forEach((L) => {
      if (L.length !== 2) return; const [A, B] = L, na = N.get(A.id), nb = N.get(B.id);
      if (dot(na, nb) < 1 - 1e-7) return;
      const p0 = M.v[A.loops[0][0]]; if (!B.loops[0].every((i) => Math.abs(dot(sub(M.v[i], p0), na)) < 1e-6)) return;
      par.set(find(A.id), find(B.id));
    });
    const groups = new Map(); fs.forEach((F) => { const r = find(F.id); (groups.get(r) || groups.set(r, []).get(r)).push(F); });
    const used = new Map(); M.f.forEach((F) => F.loops.forEach((l) => l.forEach((i) => used.set(i, (used.get(i) || 0) + 1))));
    let made = 0; const drop = new Set(), add = [];
    groups.forEach((G) => {
      if (G.length < 2) return;
      const n = N.get(G[0].id), dir = new Map(), keys = new Set();
      G.forEach((F) => g.loopEdges(F.loops[0]).forEach(([a, b]) => keys.add(a + ">" + b)));
      G.forEach((F) => g.loopEdges(F.loops[0]).forEach(([a, b]) => { if (!keys.has(b + ">" + a)) dir.set(a, b); }));
      const loops = []; const seen = new Set();
      for (const [a0] of dir) {
        if (seen.has(a0)) continue; const L = []; let a = a0;
        while (a != null && !seen.has(a)) { seen.add(a); L.push(a); a = dir.get(a); }
        if (a !== a0 || L.length < 3) return;                              // a boundary that does not close (touching corners) - left as it is
        loops.push(L);
      }
      const mine = new Set(); G.forEach((F) => F.loops[0].forEach((i) => mine.add(i)));
      const clean = loops.map((L) => L.filter((i, k) => {                // a corner on a straight run that only these faces use
        const a = M.v[L[(k + L.length - 1) % L.length]], b = M.v[i], c = M.v[L[(k + 1) % L.length]], u = sub(b, a), w = sub(c, b);
        const cr = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
        const straight = Math.hypot(...cr) <= 1e-9 * (Math.hypot(...u) * Math.hypot(...w) + 1e-12) && dot(u, w) > 0;
        const others = (used.get(i) || 0) - G.filter((F) => F.loops[0].includes(i)).length;
        return !(straight && others === 0);
      }));
      const area = (L) => dot(g.newell ? g.newell(L.map((i) => M.v[i])) : [0, 0, 0], n);
      const outer = clean.filter((L) => area(L) > 0); if (outer.length !== 1 || clean.some((L) => L.length < 3)) return;
      const holes = clean.filter((L) => area(L) <= 0);
      G.forEach((F) => drop.add(F.id));
      add.push({ id: M.n++, loops: [outer[0]].concat(holes), grp: gid, mat: G[0].mat });
      made++;
    });
    if (!made) return 0;
    M.f = M.f.filter((F) => !drop.has(F.id)).concat(add);
    return made;
  }
  const pure = { regions, planarN, regionVerts, localRef, along, tidy };
  if (!root.document || !root.document.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  /* ================================ the browser ================================ */
  const P = () => root.H3PushPull, ST = () => (P() ? P().state : null), SO = () => root.PPSolid, G = () => root.PPGeo;
  const U = { last: null };                                            // the last push: {sid, fid, sign, undo} - a typed distance changes it
  const say = (t) => { if (P() && P().msg) P().msg(t); };
  const fmt = (m) => (G() ? G().fmtLen(m) : m + " m");
  /** a face's whole face (the view's regions) */
  function region(fid) { const st = ST(), V = st && st.V; return V && V.region ? V.region(fid) : [fid]; }
  /** what a face of a soft group is: {so (a solid | null), ids, n (flat: its normal | null), grp} | null (not soft) */
  function info(fid) {
    const st = ST(), M = st && st.M; if (!M) return null;
    const F = G().face(M, fid); if (!F || !F.grp) return null;
    const gr = (M.g || []).find((x) => x.id === F.grp); if (!gr || !gr.soft) return null;
    const so = SO() && SO().solidByGroup ? SO().solidByGroup(M, F.grp) : null, ids = region(fid);
    let n = planarN(M, ids); if (n && dot(n, G().faceNormal(M, F)) < 0) n = n.map((x) => -x);
    return { so, ids, n, grp: F.grp };
  }
  /** start a drag on the face under a press: p = V.pick's hit -> a handle | {curved} | null */
  function begin(p) {
    const st = ST(), M = st && st.M; if (!p || !p.face || !M) return null;
    const x = info(p.face); if (!x) return null;
    if (!x.n) return { curved: true, so: x.so, ids: x.ids };
    const vs = regionVerts(M, x.ids);
    return { so: x.so, ids: x.ids, n: x.n, p0: p.point.slice(), vs, orig: vs.map((i) => M.v[i].slice()), grp: x.grp, d: 0, M,
      ref: x.so ? localRef(x.so.fr, p.point, x.n) : null };
  }
  /** the distance along the face's normal for a pointer event */
  function dist(h, ev) {
    const V = ST().V, r = V.ray(ev); return Math.round(along(h.p0, h.n, r.o, r.d) * 1000) / 1000;
  }
  /** show the face moved d (metres): its corners moved in the model - the faces round it stretch (no undo step) */
  function show(h, d) {
    const st = ST(); if (!st || !st.M) return; h.d = d;
    const M = st.M; h.vs.forEach((i, j) => { if (M.v[i]) M.v[i] = [h.orig[j][0] + h.n[0] * d, h.orig[j][1] + h.n[1] * d, h.orig[j][2] + h.n[2] * d]; });
    if (st.V) st.V.rebuild();
  }
  /** the drag ended: restore = the caller's way back to `before` (no undo step) -> a solid: the Push/Pull feature (async, one
   *  step); an import: its corners moved (one step). Returns a Promise<boolean> */
  function commit(h, d, before, restore) {
    const st = ST(); restore(before);
    if (!h || Math.abs(d) < 1e-6) { if (st.V) st.V.rebuild(); return Promise.resolve(false); }
    if (!h.so) {                                                        // an imported mesh: its face moved
      const M = st.M; h.vs.forEach((i) => { M.v[i] = [M.v[i][0] + h.n[0] * d, M.v[i][1] + h.n[1] * d, M.v[i][2] + h.n[2] * d]; });
      P().commit("move face " + fmt(d), before);
      say("⇧ the face moved " + fmt(d) + " (its sides stretched)"); U.last = null; return Promise.resolve(true);
    }
    const sid = h.so.id, pr = SO().pushFace(sid, h.ref, d * 1000);
    // the preview stays on screen while OpenCascade builds (the step was taken from the model as it was)
    const vs = h.vs, n = h.n, M = st.M; vs.forEach((i) => { M.v[i] = [M.v[i][0] + n[0] * d, M.v[i][1] + n[1] * d, M.v[i][2] + n[2] * d]; }); if (st.V) st.V.rebuild();
    return pr.then((fid) => {
      if (!fid) { if (ST().M === M) { restore(before); if (ST().V) ST().V.rebuild(); } U.last = null; return false; }
      U.last = { sid, fid, sign: d < 0 ? -1 : 1, undo: ST().undo.length };
      say("⇧ " + (d < 0 ? "pushed in " : "pulled out ") + fmt(Math.abs(d)) + " - a Push/Pull in the solid's timeline · type a distance to change it");
      return true;
    });
  }
  /** the Measurements box (+ Enter) right after a push: that Push/Pull with the typed distance */
  function vcb(text) {
    const L = U.last, st = ST(); if (!L || !st || st.undo.length !== L.undo || (SO().sess && SO().sess())) return false;
    const v = G().parseVcb(String(text).replace(/\s+/g, "")); if (!v || !v.vals.length || !Number.isFinite(v.vals[0]) || v.vals[0] === 0) return false;
    const d = (v.vals[0] < 0 ? -1 : L.sign) * Math.abs(v.vals[0]);
    SO().featSet(L.sid, L.fid, { dist: String(Math.round(d * 1e6) / 1e3) }, "solid pushface").then((ok) => {
      if (ok) { U.last = Object.assign({}, L, { sign: d < 0 ? -1 : 1, undo: ST().undo.length }); say("⇧ the Push/Pull changed to " + fmt(Math.abs(d)) + (d < 0 ? " (in)" : "")); }
    });
    return true;
  }
  /** a solid's flat face -> its ⧈ Offset (the solid's own, live in its panel) */
  function offset(p) {
    const x = p && p.face ? info(p.face) : null; if (!x) return false;
    if (!x.so) { say("⧈ an imported mesh's face is made of triangles - ⧉ it can't be offset here"); return true; }
    if (!x.n) { say("⧈ a curved face - pick it (◇ Faces) and use ⧈ Offset or ⤳ Sweep there"); return true; }
    const span = SO().spanOf ? SO().spanOf(x.so) : 100, nice = SO().nice || ((q) => q);
    SO().startPick(x.so.id, "offsetface", { inset: String(nice(span * 0.05)), depth: "0", ref: localRef(x.so.fr, p.point, x.n) });
    say("⧈ Offset " + x.so.name + "'s face - the inset and depth in its panel, ✓ OK");
    return true;
  }
  /** the status line: how many real faces a selection holds (a solid's triangles counted as its faces) */
  function count(ids) {
    const seen = new Set(); let n = 0;
    ids.forEach((id) => { if (seen.has(id)) return; const r = region(id); r.forEach((x) => seen.add(x)); n++; });
    return n;
  }
  const curvedMsg = "a curved face - pick it (◇ Faces in the solid's panel) for ⧈ Offset or ⤳ Sweep";
  root.PPSolFace = Object.assign({}, pure, { state: U, region, info, begin, dist, show, commit, vcb, offset, count, curvedMsg });
})(typeof window !== "undefined" ? window : globalThis);
