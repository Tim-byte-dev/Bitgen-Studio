/* bitGen Studio — ext/pushpulldock/ppmoveparts.js (3.198.0): ✥ LIVE MOVE / ⟳ ROTATE OF A SOLID'S PICKED FACE / EDGE / CORNER
 * in the 📏 Sketcher (window.PPMoveParts / require()) - L1 of claude/PROPOSAL-LIVE-MOVE-AND-SPINE.md (Tim: "if a face or edge or
 * vertex is selected and move tool is selected then move/rotate the face/edge or vertex in realtime, show the changes as the user
 * drags the cursor").
 *
 * With parts of a 🧊 solid picked (➤ Select's click, 3.197.0, or ◇ Pick) the ✥ Move tool (and ⟳ Rotate) moves THEIR CORNERS:
 * a face = all its corners, an edge = its two ends, a corner = itself. While the pointer moves the corners move in the model
 * (the faces round them stretch, live); the second click - or letting go after a drag - is ONE step: a ✥ Move corners feature
 * in the solid's ⏱ timeline (OpenCascade's moveCorners: the flat faces round the corners follow). A typed distance / x,y,z /
 * angle works as for any move. (Plain sketch geometry moves live too - pptools.)
 *
 * Pure (Node: scripts/test-pp319800.js): cornersOf, uniq, worldToLocalVec, turnZ, movesFor, turnMoves.
 */
(function (root) {
  "use strict";
  const r4 = (x) => Math.round(x * 1e4) / 1e4, near = (a, b, e) => Math.abs(a[0] - b[0]) <= e && Math.abs(a[1] - b[1]) <= e && Math.abs(a[2] - b[2]) <= e;
  /** points once each (within e) */
  function uniq(ps, e = 1e-3) { const out = []; ps.forEach((p) => { if (!out.some((q) => near(p, q, e))) out.push(p.slice()); }); return out; }
  /** the corners (the solid's own mm space) a pick moves: a face = the ends of the mesh's edges that lie on the face's triangles;
      an edge = its two ends; a corner = itself. mesh = {vertices, triangles, edgeLines, edgeGroups}; edges = [{pts}] */
  function cornersOf(mesh, pick, edges) {
    if (!pick) return [];
    if (pick.kind === "vertex") return [pick.ref.p.slice()];
    if (pick.kind === "edge") return uniq([pick.pts[0], pick.pts[pick.pts.length - 1]]);
    if (pick.kind !== "face" || !pick.gr) return [];
    const T = mesh.triangles, V = mesh.vertices, on = [];
    for (let i = pick.gr[0]; i < pick.gr[0] + pick.gr[1]; i++) { const k = T[i]; on.push([V[3 * k], V[3 * k + 1], V[3 * k + 2]]); }
    const pts = [];
    (edges || []).forEach((e) => [e.pts[0], e.pts[e.pts.length - 1]].forEach((q) => { if (on.some((p) => near(p, q, 1e-3))) pts.push(q); }));
    return uniq(pts);
  }
  /** a world vector (metres) -> the solid's own space (mm): fr = {R rows, s metres per unit} */
  function worldToLocalVec(fr, w) { const s = fr.s || 0.001; return [0, 1, 2].map((k) => +((w[0] * fr.R[k][0] + w[1] * fr.R[k][1] + w[2] * fr.R[k][2]) / s).toFixed(6)); }
  /** a point turned deg round the world's Z axis through c */
  /** 3.557.0: the same round X (0), Y (1) or Z (2) */
  function turnAx(p, c, deg, k) { return k === 0 || k === 1 || Array.isArray(k) ? (root.PPGeo || require("./ppgeo.js")).turnPt(p, c, k, deg) : turnZ(p, c, deg); }
  function turnZ(p, c, deg) { const a = deg * Math.PI / 180, x = p[0] - c[0], y = p[1] - c[1]; return [c[0] + x * Math.cos(a) - y * Math.sin(a), c[1] + x * Math.sin(a) + y * Math.cos(a), p[2]]; }
  /** the feature's moves for a world move t (metres): each corner by the same local vector */
  function movesFor(fr, pts, t) { const d = worldToLocalVec(fr, t); return pts.map((p) => ({ p: p.map(r4), d })); }
  /** the moves for a turn round world Z through c: each corner by its own vector (toW = local mm -> world m) */
  function turnMoves(fr, pts, toW, c, deg, k) { return pts.map((p) => { const w = toW(p), q = turnAx(w, c, deg, k); return { p: p.map(r4), d: worldToLocalVec(fr, [q[0] - w[0], q[1] - w[1], q[2] - w[2]]) }; }); }
  const pure = { cornersOf, uniq, worldToLocalVec, turnZ, turnAx, movesFor, turnMoves };
  if (!root.document || !root.document.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  /* ================================ the browser ================================ */
  const P = () => root.H3PushPull, ST = () => (P() ? P().state : null), SO = () => root.PPSolid, BR = () => root.PPBrep, G = () => root.PPGeo;
  const say = (t) => { if (P() && P().msg) P().msg(t); };
  /** the parts picked now -> a handle {so, pts (local mm), w (world), vs (model vertex ids per corner), orig} | null */
  function begin() {
    const st = ST(), br = BR(), so0 = SO(); if (!st || !st.M || !br || !so0) return null;
    const picks = br.picked(); if (!picks.length) return null;
    const so = so0.solidOf(st.M, br.state.sid), mesh = so && so0.meshCached(so); if (!so || !mesh) return null;
    const edges = br.edgePolys ? br.edgePolys(mesh) : [];
    const pts = uniq([].concat(...picks.map((x) => cornersOf(mesh, x, edges)))); if (!pts.length) return null;
    const M = st.M, mine = new Set(); M.f.forEach((F) => { if (F.grp === so.gid) F.loops.forEach((l) => l.forEach((i) => mine.add(i))); });
    const w = pts.map((p) => so0.toWorld(so.fr, p)), ids = [...mine];
    const vs = w.map((q) => ids.filter((i) => near(M.v[i], q, 1e-5)));
    const h = { so, pts, w, vs, orig: vs.map((L) => L.map((i) => M.v[i].slice())), kinds: picks.map((x) => x.kind), M, picks, per: picks.map((x) => cornersOf(mesh, x, edges)) };
    // 3.222.0 (🔗 W1 - ppweld.js): the parts of ONE welded boss / pocket = it slides on its face - its own triangles move (live)
    const W = root.PPWeld && root.PPWeld.handle(so, picks);
    if (W) { h.weld = W; h.vs = W.ids.map((i) => [i]); h.orig = W.ids.map((i) => [M.v[i].slice()]); h.w = [W.cw]; }
    return h;
  }
  /** put the corners at their place for a world move t / a turn (c, deg) - no undo step */
  function place(h, f) {
    const st = ST(); if (!st || !st.M) return; const M = st.M;
    h.vs.forEach((L, j) => L.forEach((i, k) => { M.v[i] = f(h.orig[j][k]); }));
    if (st.V) st.V.rebuild();
    const g = BR() && BR().state.group; if (g) g.visible = !h.moving;          // the pick's outline sits where the part WAS - hidden while it moves
  }
  const show = (h, t) => {
    if (h.weld) { const u = root.PPWeld.slideFor(h.so, h.weld, t); h.t = t; h.deg = null; h.moving = true; place(h, (p) => [p[0] + u[0], p[1] + u[1], p[2] + u[2]]); return; }   // 3.222.0: 🔗 kept in its face (clamped)
    h.t = t; h.deg = null; h.moving = true; place(h, (p) => [p[0] + t[0], p[1] + t[1], p[2] + t[2]]);
  };
  const showTurn = (h, c, deg, k) => {
    if (h.weld) { const W = h.weld, a = root.PPWeld.turnFor(W, deg); h.c = c; h.deg = deg; h.moving = true; place(h, (p) => root.PPWeld.turnAxis(p, W.cw, W.nw, a)); return; }   // 3.222.0: 🔗 round the face's normal
    h.c = c; h.deg = deg; h.moving = true; place(h, (p) => turnAx(p, c, deg, k));
  };
  const back = (h) => { h.moving = false; place(h, (p) => p.slice()); };
  /** 3.371.0 (ppfacedrag.js - Alt = tilt, Ctrl = scale a face): the corners put where fn (world -> world) says, live */
  const showFn = (h, fn) => { h.fn = fn; h.t = null; h.deg = null; h.moving = true; place(h, fn); };
  /** 3.371.0: ONE ✥ Move corners step from fn - each corner by its own vector; label says what it was ("face tilted 12°") */
  function commitFn(h, fn, label) {
    const so = h.so; back(h);
    const moves = h.pts.map((p) => { const w = SO().toWorld(so.fr, p), q = fn(w); return { p: p.map(r4), d: worldToLocalVec(so.fr, [q[0] - w[0], q[1] - w[1], q[2] - w[2]]) }; });
    if (moves.every((m) => Math.hypot(...m.d) < 1e-6)) return Promise.resolve(false);
    const pr = SO().moveCorners(so.id, moves, "solid " + (label || "corners moved"));
    showFn(h, fn);
    return pr.then((fid) => {
      if (!fid) { if (ST().M === h.M) back(h); return false; }
      h.fid = fid; h.moves = moves; repick(h, moves);
      say((label ? "⟳ the " + label : "✥ the corners moved") + " - " + so.name + ": a ✥ Move corners in its timeline (Ctrl+Z: back)");
      return true;
    });
  }
  /** the step: t (world m) or a turn (c, deg) -> ONE ✥ Move corners feature; the preview stays while OpenCascade builds */
  function commit(h, turn) {
    const st = ST(), so = h.so; back(h);
    if (h.weld) {                                                          // 3.222.0: 🔗 the slide - ONE change of its step
      if (turn) root.PPWeld.turnFor(h.weld, turn.deg); else root.PPWeld.slideFor(so, h.weld, h.t || [0, 0, 0]);
      return root.PPWeld.commit(h).then((ok) => { if (ok) repick(h, h.moves); else if (ST().M === h.M) back(h); return ok; });
    }
    const moves = turn ? turnMoves(so.fr, h.pts, (p) => SO().toWorld(so.fr, p), turn.c, turn.deg, turn.k) : movesFor(so.fr, h.pts, h.t || [0, 0, 0]);
    if (moves.every((m) => Math.hypot(...m.d) < 1e-6)) return Promise.resolve(false);
    const what = (h.kinds.length === 1 ? "the " : h.kinds.length + " ") + { face: "face", edge: "edge", vertex: "corner" }[h.kinds[0]] + (h.kinds.length > 1 ? "s" : "");
    const pr = SO().moveCorners(so.id, moves, turn ? "solid turn" : "solid move");
    if (turn) showTurn(h, turn.c, turn.deg, turn.k); else show(h, h.t);
    return pr.then((fid) => {
      if (!fid) { if (ST().M === h.M) back(h); return false; }
      h.fid = fid; h.moves = moves;                                        // 3.217.0: the step (ppdims - Space changes it)
      repick(h, moves);                                                    // 3.199.0: the same parts stay picked where they went
      say("✥ " + what + " of " + so.name + (turn ? " turned " + (+turn.deg.toFixed(2)) + "°" : " moved " + G().fmtLen(Math.hypot(...h.t))) + " - a ✥ Move corners in its timeline (Ctrl+Z: back)");
      return true;
    });
  }
  /** 3.199.0: the parts picked again on the rebuilt solid (their corners moved by the moves) - a face: the face whose triangles
      carry all its moved corners; an edge: the one between its two moved ends; a corner: where it went */
  function repick(h, moves) {
    const br = BR(), st = ST(); if (!br) return; br.clearAuto();
    const so = SO().solidOf(st.M, h.so.id), m = so && SO().meshCached(so); if (!m) return;
    const moved = (q) => { const j = h.pts.findIndex((p) => near(p, q, 1e-3)); return j < 0 ? q : h.pts[j].map((x, k) => x + moves[j].d[k]); };
    const edges = br.edgePolys(m), V = m.vertices, T = m.triangles, out = [];
    h.picks.forEach((x, i) => {
      const c = (h.per[i] || []).map(moved);
      if (x.kind === "vertex") out.push({ kind: "vertex", sid: so.id, g: "v:" + c[0].map(r4).join(), ref: { p: c[0].map(r4) }, pts: [c[0]] });
      else if (x.kind === "edge") { const e = edges.find((e) => { const a = e.pts[0], b = e.pts[e.pts.length - 1]; return (near(a, c[0], 0.01) && near(b, c[1] || c[0], 0.01)) || (near(b, c[0], 0.01) && near(a, c[1] || c[0], 0.01)); }); if (e) out.push({ kind: "edge", sid: so.id, g: e.id, ref: br.edgeRef(e.pts), pts: e.pts }); }
      else if (x.kind === "face") {
        const g = (m.faceGroups || []).find((f) => { const on = []; for (let k = f[0]; k < f[0] + f[1]; k++) on.push([V[3 * T[k]], V[3 * T[k] + 1], V[3 * T[k] + 2]]); return c.length && c.every((q) => on.some((p) => near(p, q, 0.01))); });
        if (g) out.push({ kind: "face", sid: so.id, g: g[2], ref: br.faceRef(m, g[0]), gr: [g[0], g[1]] });
      }
    });
    out.forEach((x, i) => br.pickAuto(so, x, i > 0));
  }
  /** the middle of what moves (world) - ⟳ turns round the blue axis through it */
  const centre = (h) => (h.weld ? h.weld.cw.slice() : [0, 1, 2].map((k) => h.w.reduce((a, q) => a + q[k], 0) / h.w.length));   // 3.222.0: 🔗 a boss turns round its middle
  /** are parts picked (the Move / Rotate tools then move them, not the whole solid) */
  const active = () => !!(BR() && BR().picked().length && ST() && ST().M && SO() && SO().solidOf(ST().M, BR().state.sid));
  root.PPMoveParts = Object.assign({}, pure, { begin, show, showTurn, showFn, back, commit, commitFn, active, centre, repick });
})(typeof window !== "undefined" ? window : globalThis);
