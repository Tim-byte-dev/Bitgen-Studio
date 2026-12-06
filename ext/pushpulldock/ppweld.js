/* bitGen Studio — ext/pushpulldock/ppweld.js (3.222.0): 🔗 A BOSS / POCKET WELDED TO THE FACE IT WAS DRAWN ON - W1 + W2 of
 * claude/PROPOSAL-WELD.md (Tim, 6 Dec: "when a new extrude is done from an existing face make sure that it is welded to the
 * existing face so it can't move away from the face it's on but it can still move inside the face boundries on the face plane";
 * his yes 7 Dec: "1 - yes").
 *
 * A shape drawn on a 🧊 solid's flat face and extruded into it (Join = a boss, Cut = a pocket) is one ⊕ combine step of the solid.
 * From 3.222.0 that step remembers it is WELDED (`weld: {face: "top face"}` - the face it was drawn on):
 *  - W1: dragging the boss / pocket (➤ a press-drag on its side faces, edges or corners, or ✥ Move / ⟳ Rotate with any of its parts
 *    picked) SLIDES its own sketch in the host face's plane - the drag's off-plane part is dropped and it stops where its outline
 *    would leave the face (other holes / bosses in the face count as off it). ⟳ turns it round the face's normal through its middle.
 *    Its height / depth stays its own value. It is ONE ✥ step: the combine's `slide` {x, y (mm), turn (°), cx, cy} - body3d's
 *    slideSteps() puts it before the combine's own steps. The picked part stays picked where it went. Its top face (parallel to the
 *    host face) keeps ⇧ Push/Pull = its height.
 *  - Typed: the solid panel's 🔗 row (a part of the boss picked): X / Y (mm, in the face, from where it was drawn) and ⟳ (°).
 *  - W2: the timeline / panel show it as "… · 🔗 its top face" (the timeline's icon 🔗); 🔗 Unweld (the panel row, the feature's
 *    🔗 button, the timeline's right-click) = the old free move (✥ Move corners - it can be lifted off or skewed); ⛓ Weld again.
 * Steps made before 3.222.0 carry no weld (they move as before).
 *
 * Pure (Node: scripts/test-pp322200.js): stepPt, invSteps, vecIn, footprint, inFoot, zSpan, ownsPts, hostTris, fits, clampSlide,
 * clampTurn, slideOf, turnOf, moved, mark, weldText, welded.
 */
(function (root) {
  "use strict";
  const req = (n) => (typeof module !== "undefined" && module.exports ? (() => { try { return require(n); } catch (e) { return null; } })() : null);
  const B3 = () => root.Body3D || req("../../static/body3d.js");
  const CV = () => root.PPCurves || req("./ppcurves.js");
  const r6 = (x) => Math.round(x * 1e6) / 1e6;
  const TOL = 0.05;                                                   // mm: on the face / on the boss's outline

  /* ================================ steps (as body3docc does them) ================================ */
  function stepPt(steps, p) {
    let q = [+p[0] || 0, +p[1] || 0, +p[2] || 0];
    for (const st of steps || []) {
      if (st[0] === "t") q = [q[0] + (+st[1][0] || 0), q[1] + (+st[1][1] || 0), q[2] + (+st[1][2] || 0)];
      else if (st[0] === "s") q = q.map((x) => x * (+st[1] || 1));
      else {
        const a = ((+st[2] || 0) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
        q = st[1] === "x" ? [q[0], c * q[1] - s * q[2], s * q[1] + c * q[2]] : st[1] === "y" ? [c * q[0] + s * q[2], q[1], -s * q[0] + c * q[2]] : [c * q[0] - s * q[1], s * q[0] + c * q[1], q[2]];
      }
    }
    return q;
  }
  /** the steps undone (last first) */
  function invSteps(steps) {
    return (steps || []).slice().reverse().map((st) => (st[0] === "t" ? ["t", st[1].map((x) => -(+x || 0))] : st[0] === "s" ? ["s", 1 / (+st[1] || 1)] : ["r", st[1], -(+st[2] || 0)]));
  }
  /** a vector (not a point) through steps: their turns / scale only */
  function vecIn(steps, v) { const a = stepPt(steps, [0, 0, 0]), b = stepPt(steps, v); return [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; }
  const all = (f, sl) => B3().slideSteps(sl === undefined ? f.slide : sl).concat(f.steps || []);

  /* ================================ the boss: its outline + its height ================================ */
  const oneOf = (f) => (f && f.type === "combine" && f.tool && Array.isArray(f.tool.features) && f.tool.features.length === 1 ? f.tool.features[0] : null);
  /** the outline(s) it was drawn as (the tool's own 2D mm, before any slide) -> [[x, y] …][] */
  function footprint(f) {
    const one = oneOf(f); if (!one || one.type !== "extrude") return [];
    const sk = (f.tool.snap || {})[one.sketch]; if (!sk || !Array.isArray(sk.shapeProfiles)) return [];
    return sk.shapeProfiles.map((pr) => { try { return B3().loopPoly(pr.outer).map((p) => [+p[0], +p[1]]); } catch (e) { return B3().segPoly(pr.outer).map((p) => [+p[0], +p[1]]); } }).filter((P) => P.length >= 3);
  }
  function inPoly(p, P) {
    let c = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1] || 1e-30) + a[0]) c = !c; }
    return c;
  }
  function segDist(p, a, b) { const d = [b[0] - a[0], b[1] - a[1]], l = d[0] * d[0] + d[1] * d[1], t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / l)) : 0; return Math.hypot(p[0] - a[0] - t * d[0], p[1] - a[1] - t * d[1]); }
  /** in (or within tol of) one of the outlines */
  function inFoot(polys, p, tol) {
    for (const P of polys) { if (inPoly(p, P)) return true; for (let i = 0; i < P.length; i++) if (segDist(p, P[i], P[(i + 1) % P.length]) <= tol) return true; }
    return false;
  }
  /** how far from its face the boss / pocket reaches (mm; either way - its sign does not matter here) */
  function zSpan(f) {
    const one = oneOf(f); if (!one) return Infinity;
    const d = Math.abs(+one.dist), d2 = Math.abs(+one.dist2);
    if (!Number.isFinite(d)) return Infinity;
    return one.dir === "two" && Number.isFinite(d2) ? Math.max(d, d2) : d;
  }
  /** points (the solid's own mm) all ON the boss: in its outline, within its height - and not all in the host face's plane */
  function ownsPts(f, pts, tol) {
    const t = tol == null ? TOL : tol, polys = footprint(f); if (!polys.length || !pts || !pts.length) return false;
    const inv = invSteps(all(f)), zs = zSpan(f) + t;
    let off = false;
    for (const p of pts) { const q = stepPt(inv, p); if (Math.abs(q[2]) > zs || !inFoot(polys, q, t)) return false; if (Math.abs(q[2]) > t) off = true; }
    return off;
  }

  /* ================================ the host face ================================ */
  /** the solid's triangles lying in the plane it was drawn on (its face, its plane's own 2D mm - the combine's steps undone, NOT its
      slide) - mesh = {vertices, triangles} in the solid's own mm */
  function hostTris(f, mesh, tol) {
    const t = tol == null ? TOL : tol, inv = invSteps(f.steps || []), V = mesh.vertices, T = mesh.triangles, out = [];
    for (let i = 0; i + 2 < T.length; i += 3) {
      const q = [0, 1, 2].map((k) => { const j = T[i + k]; return stepPt(inv, [V[3 * j], V[3 * j + 1], V[3 * j + 2]]); });
      if (q.every((p) => Math.abs(p[2]) <= t)) out.push(q.map((p) => [p[0], p[1]]));
    }
    return out;
  }
  const side = (p, a, b) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  function inTri(p, q, tol) {
    const s1 = side(p, q[0], q[1]), s2 = side(p, q[1], q[2]), s3 = side(p, q[2], q[0]);
    if ((s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0)) return true;
    return segDist(p, q[0], q[1]) <= tol || segDist(p, q[1], q[2]) <= tol || segDist(p, q[2], q[0]) <= tol;
  }
  /** a slide's 2D map of a drawn point (the tool's own 2D -> the plane's 2D) */
  const slidePt = (sl, p) => { const q = stepPt(B3().slideSteps(sl), [p[0], p[1], 0]); return [q[0], q[1]]; };
  /** points along the outlines (~ every 1/96 of each) + a grid inside - what must stay on the face */
  function samples(polys) {
    const out = [];
    polys.forEach((P) => {
      let L = 0; for (let i = 0; i < P.length; i++) L += Math.hypot(P[(i + 1) % P.length][0] - P[i][0], P[(i + 1) % P.length][1] - P[i][1]);
      const step = Math.max(L / 96, 1e-3);
      for (let i = 0; i < P.length; i++) {
        const a = P[i], b = P[(i + 1) % P.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
        for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
      }
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; P.forEach((p) => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); });
      for (let i = 1; i < 8; i++) for (let j = 1; j < 8; j++) { const p = [x0 + ((x1 - x0) * i) / 8, y0 + ((y1 - y0) * j) / 8]; if (inPoly(p, P)) out.push(p); }
    });
    return out;
  }
  /** the boss at slide sl stays on its face: each sample on a host triangle or where it is now (s0 - its own footprint is face too) */
  function fits(ctx, sl, tol) {
    const t = tol == null ? 0.01 : tol, now = ctx.polys.map((P) => P.map((p) => slidePt(ctx.s0, p)));
    return ctx.pts.every((p0) => { const p = slidePt(sl, p0); return now.some((P) => inPoly(p, P)) || inFoot(now, p, t) || ctx.tris.some((q) => inTri(p, q, t)); });
  }
  const mix = (a, b, k) => ({ x: r6((+a.x || 0) + ((+b.x || 0) - (+a.x || 0)) * k), y: r6((+a.y || 0) + ((+b.y || 0) - (+a.y || 0)) * k), turn: r6((+a.turn || 0) + ((+b.turn || 0) - (+a.turn || 0)) * k), cx: b.cx, cy: b.cy });
  /** as far as it goes from `from` (on the face) towards `to`: {sl, k (1 = all the way)} */
  function clampSlide(ctx, from, to) {
    if (fits(ctx, to)) return { sl: to, k: 1 };
    let lo = 0, hi = 1;
    for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (fits(ctx, mix(from, to, m))) lo = m; else hi = m; }
    // backed off 0.02 mm along the move: a stop counted "on" within the 0.01 mm tolerance would leave a sliver over the edge that
    // the NEXT move along the edge reads as off the face - so it stops ~0.01 mm inside
    let R = 0; ctx.polys.forEach((P) => P.forEach((p) => { R = Math.max(R, Math.hypot(p[0] - (+to.cx || 0), p[1] - (+to.cy || 0))); }));
    const L = Math.hypot((+to.x || 0) - (+from.x || 0), (+to.y || 0) - (+from.y || 0)) + (Math.abs((+to.turn || 0) - (+from.turn || 0)) * Math.PI / 180) * R;
    lo = L > 0 ? Math.max(0, lo - 0.02 / L) : lo;
    return { sl: mix(from, to, lo), k: lo };
  }
  /** the slide ctx for a welded combine f and the solid's mesh: {f, polys, pts, tris, s0, c (the outline's middle, drawn 2D)} */
  function ctxOf(f, mesh) {
    const polys = footprint(f); if (!polys.length) return null;
    let n = 0, cx = 0, cy = 0; polys.forEach((P) => P.forEach((p) => { cx += p[0]; cy += p[1]; n++; }));
    const c = [r6(cx / n), r6(cy / n)], s0 = slideOf(f);
    return { f, polys, pts: samples(polys), tris: mesh ? hostTris(f, mesh) : [], s0, c };
  }
  /** a combine's slide (filled in: its turn's centre = the outline's middle) */
  function slideOf(f, c) {
    const s = f.slide || {}, cc = c || (s.cx != null ? [s.cx, s.cy] : (() => { const P = footprint(f); let n = 0, x = 0, y = 0; P.forEach((L) => L.forEach((p) => { x += p[0]; y += p[1]; n++; })); return n ? [r6(x / n), r6(y / n)] : [0, 0]; })());
    return { x: +s.x || 0, y: +s.y || 0, turn: +s.turn || 0, cx: +cc[0], cy: +cc[1] };
  }
  /** a move of the solid's own mm vector v -> its slide (the part off the face's plane dropped) */
  function turnOf(ctx, deg) { const s = ctx.s0; return Object.assign({}, s, { turn: r6(s.turn + deg) }); }
  function moved(ctx, v) {
    const d = vecIn(invSteps(ctx.f.steps || []), v), s = ctx.s0;
    return Object.assign({}, s, { x: r6(s.x + d[0]), y: r6(s.y + d[1]) });
  }
  /** turn the result into the solid's own mm: where a point p (on the boss, now) goes with slide sl */
  function carry(f, s0, sl, p) { return stepPt(all(f, sl), stepPt(invSteps(all(f, s0)), p)); }

  /* ================================ marking (ppsolid, when the step is made) ================================ */
  /** a profile drawn ON one of the solid's flat faces and extruded into it -> {face: "top face"} | null. M = the model before (the
      solid's triangles = its shape before the step), so = the solid, fr = the drawing's plane, sk = its sketches, one = the extrude */
  function mark(M, so, fr, sk, one, toLocal) {
    if (!one || one.type !== "extrude" || one.pshape) return null;
    const s = sk && sk[one.sketch]; if (!s || !Array.isArray(s.shapeProfiles) || !s.shapeProfiles.length) return null;
    const polys = s.shapeProfiles.map((pr) => { try { return B3().loopPoly(pr.outer); } catch (e) { return B3().segPoly(pr.outer); } }).filter((P) => P.length >= 3);
    if (!polys.length) return null;
    let n = 0, cx = 0, cy = 0; polys.forEach((P) => P.forEach((p) => { cx += p[0]; cy += p[1]; n++; })); const c = [cx / n, cy / n];
    for (const F of M.f || []) {
      if (F.grp !== so.gid || !F.loops || F.loops[0].length !== 3) continue;
      const w = F.loops[0].map((i) => M.v[i]); if (w.some((p) => !p)) continue;
      const q = w.map((p) => toLocal(fr, p)); if (!q.every((p) => Math.abs(p[2]) < 0.5)) continue;
      const q2 = q.map((p) => [p[0], p[1]]);
      if (!inTri(c, q2, 0.01) && !q2.some((p) => inFoot(polys, p, 0.01)) && !polys.some((P) => P.some((p) => inTri(p, q2, 0.01)))) continue;
      const a = [w[1][0] - w[0][0], w[1][1] - w[0][1], w[1][2] - w[0][2]], b = [w[2][0] - w[0][0], w[2][1] - w[0][1], w[2][2] - w[0][2]];
      const nn = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...nn) || 1;
      const C = CV(), nm = C && C.faceName ? C.faceName(nn.map((x) => x / l)) : "";
      const fn = String(nm || "").replace(/^the\s+/, "");
      return { face: fn ? (/face$/.test(fn) ? fn : fn + " face") : "face" };
    }
    return null;
  }
  const welded = (f) => !!(f && f.type === "combine" && f.weld && !f.weld.off && !f.off && !f.remove && !f.cover && (f.mode === "join" || f.mode === "cut") && oneOf(f) && oneOf(f).type === "extrude");
  /** the label's words: " · 🔗 its top face (moved 15, -3 mm, ⟳ 30°)" / " · ⛓ unwelded" */
  function weldText(f, fmt) {
    if (!f || !f.weld) return "";
    if (f.weld.off) return " · ⛓ unwelded";
    const s = f.slide || {}, mv = Math.abs(+s.x || 0) > 1e-6 || Math.abs(+s.y || 0) > 1e-6, tn = Math.abs(+s.turn || 0) > 1e-6;
    const f2 = fmt || ((x) => r6(x) + " mm");
    return " · 🔗 its " + f.weld.face + (mv || tn ? " (" + (mv ? "moved " + f2(+s.x || 0) + ", " + f2(+s.y || 0) : "") + (mv && tn ? ", " : "") + (tn ? "⟳ " + r6(+s.turn) + "°" : "") + ")" : "");
  }
  const pure = { TOL, stepPt, invSteps, vecIn, footprint, inPoly, inFoot, zSpan, ownsPts, hostTris, inTri, slidePt, samples, fits, clampSlide, ctxOf, slideOf, turnOf, moved, carry, mark, welded, weldText, oneOf };
  if (!root.document || !root.document.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  /* ================================ the browser ================================ */
  const doc = root.document;
  const P = () => root.H3PushPull, ST = () => (P() ? P().state : null), SO = () => root.PPSolid, BR = () => root.PPBrep;
  const say = (t) => { if (P() && P().msg) P().msg(t); };
  const fmtMM = (mm) => (root.PPGeo ? root.PPGeo.fmtLen((+mm || 0) / 1000) : r6(mm) + " mm");
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  /** the points (the solid's own mm) of a picked part */
  function partPts(mesh, pk) {
    if (pk.kind === "vertex") return [pk.ref.p];
    if (pk.kind === "edge") return pk.pts;
    if (pk.kind !== "face" || !pk.gr) return [];
    const T = mesh.triangles, V = mesh.vertices, out = [];
    for (let i = pk.gr[0]; i < pk.gr[0] + pk.gr[1]; i++) { const k = T[i]; out.push([V[3 * k], V[3 * k + 1], V[3 * k + 2]]); }
    return out;
  }
  /** the welded step a picked part belongs to -> the combine | null (built steps only - before the timeline's marker) */
  function stepAt(so, mesh, pk) {
    const pts = partPts(mesh, pk); if (!pts.length) return null;
    const feats = so.body.features, roll = B3().rollOf ? B3().rollOf(so.body) : feats.length;
    for (let i = roll - 1; i >= 0; i--) { const f = feats[i]; if (welded(f) && ownsPts(f, pts)) return f; }
    return null;
  }
  /** the picked parts all belong to ONE welded step -> {f, ctx, side (a face across the host plane)} | null */
  function at(so, picks) {
    const S = SO(), mesh = so && S && S.meshCached(so); if (!mesh || !picks || !picks.length) return null;
    let f = null;
    for (const pk of picks) { const g = stepAt(so, mesh, pk); if (!g || (f && g !== f)) return null; f = g; }
    const pk = picks[0];
    let side = pk.kind !== "face";
    if (pk.kind === "face") { const inv = invSteps(all(f)), z = partPts(mesh, pk).map((p) => stepPt(inv, p)[2]); side = Math.max(...z) - Math.min(...z) > TOL; }
    return { f, side, mesh };
  }
  /** PPMoveParts.begin's handle made a slide: the boss's own triangles move (its model vertices), the host plane's frame */
  function handle(so, picks) {
    const S = SO(), st = ST(), a = at(so, picks); if (!a || !st || !st.M) return null;
    const ctx = ctxOf(a.f, a.mesh); if (!ctx) return null;
    const M = st.M, inv = invSteps(all(a.f)), zs = zSpan(a.f) + TOL, ids = new Set();
    M.f.forEach((F) => { if (F.grp !== so.gid) return; F.loops.forEach((l) => l.forEach((i) => { const q = stepPt(inv, S.toLocal(so.fr, M.v[i])); if (Math.abs(q[2]) <= zs && inFoot(ctx.polys, q, TOL)) ids.add(i); })); });
    const cl = slidePt(ctx.s0, ctx.c), cw = S.toWorld(so.fr, stepPt(a.f.steps || [], [cl[0], cl[1], 0]));
    const nw = (() => { const o = S.toWorld(so.fr, stepPt(a.f.steps || [], [cl[0], cl[1], 0])), z = S.toWorld(so.fr, stepPt(a.f.steps || [], [cl[0], cl[1], 1])), d = sub(z, o), l = Math.hypot(...d) || 1; return d.map((x) => x / l); })();
    return { f: a.f, fid: a.f.id, ctx, ids: [...ids], cw, nw, sl: ctx.s0 };
  }
  /** 3.222.0: where the pointer's ray (r = {o, d}, world) meets the face's plane (through its middle) - a slide's drag follows it,
      not the snaps (an endpoint of the box would hold it) -> world point | null (the ray along the plane) */
  function planePt(W, r) {
    const n = W.nw, den = n[0] * r.d[0] + n[1] * r.d[1] + n[2] * r.d[2]; if (Math.abs(den) < 1e-6) return null;
    const t = ((W.cw[0] - r.o[0]) * n[0] + (W.cw[1] - r.o[1]) * n[1] + (W.cw[2] - r.o[2]) * n[2]) / den; if (!(t > 0)) return null;
    return [0, 1, 2].map((k) => r.o[k] + r.d[k] * t);
  }
  /** a world vector (metres) -> the solid's own mm */
  const locVec = (so, t) => { const s = so.fr.s || 0.001; return [0, 1, 2].map((k) => (t[0] * so.fr.R[k][0] + t[1] * so.fr.R[k][1] + t[2] * so.fr.R[k][2]) / s); };
  /** a live move: t (world m) -> the clamped slide + the world move its boss makes (for the preview) */
  function slideFor(so, W, t) {
    const want = moved(W.ctx, locVec(so, t)), c = clampSlide(W.ctx, W.ctx.s0, want); W.sl = c.sl; W.k = c.k;
    const S = SO(), p0 = [W.ctx.c[0], W.ctx.c[1], 0], a = S.toWorld(so.fr, carry(W.f, W.ctx.s0, W.ctx.s0, stepPt(all(W.f), p0))), b = S.toWorld(so.fr, carry(W.f, W.ctx.s0, c.sl, stepPt(all(W.f), p0)));
    return sub(b, a);
  }
  /** a turn of deg round the world's up (the ⟳ tool's) -> round the tool's own Z (its sign: the drawn face's normal may point down) */
  function turnFor(W, deg) { const sg = W.nw[2] < -1e-6 ? -1 : 1, c = clampSlide(W.ctx, W.ctx.s0, turnOf(W.ctx, deg * sg)); W.sl = c.sl; W.k = c.k; return c.sl.turn - W.ctx.s0.turn; }
  /** 3.217.0's Space-after-a-move for a slide: the last slide done again with o = {t} | {deg} (its step undone first - ONE step) */
  function redo(h, kind, o) {
    P().undo();
    const so = SO().solidOf(ST().M, h.so.id); if (!so) return Promise.resolve(false);
    h.so = so; h.M = ST().M;
    if (kind === "rotate") turnFor(h.weld, o.deg); else slideFor(so, h.weld, o.t);
    return commit(h).then((ok) => { if (ok && root.PPMoveParts) root.PPMoveParts.repick(h, h.moves); return ok; });
  }
  /** a point turned deg round the axis n (unit) through c (world) */
  function turnAxis(p, c, n, deg) {
    const a = (deg * Math.PI) / 180, v = sub(p, c), k = n, cs = Math.cos(a), sn = Math.sin(a), d = v[0] * k[0] + v[1] * k[1] + v[2] * k[2];
    const x = [k[1] * v[2] - k[2] * v[1], k[2] * v[0] - k[0] * v[2], k[0] * v[1] - k[1] * v[0]];
    return [0, 1, 2].map((i) => c[i] + v[i] * cs + x[i] * sn + k[i] * d * (1 - cs));
  }
  /** the step: the slide W.sl -> ONE change of the combine (built again); moves = where the picked corners went (h.pts) */
  function commit(h) {
    const so = h.so, W = h.weld, S = SO(), sl = W.sl, s0 = W.ctx.s0;
    if (Math.abs(sl.x - s0.x) < 1e-6 && Math.abs(sl.y - s0.y) < 1e-6 && Math.abs(sl.turn - s0.turn) < 1e-9) return Promise.resolve(false);
    const moves = h.pts.map((p) => { const q = carry(W.f, s0, sl, p); return { p: p.map(r6), d: sub(q, p).map(r6) }; });
    return S.featSet(so.id, W.fid, { slide: { x: sl.x, y: sl.y, turn: sl.turn, cx: sl.cx, cy: sl.cy } }, "solid slide").then((ok) => {
      if (!ok) return false;
      h.fid = W.fid; h.moves = moves;
      const dx = sl.x - s0.x, dy = sl.y - s0.y, dt = sl.turn - s0.turn;
      say("🔗 " + W.f.name + (Math.abs(dt) > 1e-9 ? " turned " + r6(dt) + "°" : " slid " + fmtMM(Math.hypot(dx, dy))) + " on its " + W.f.weld.face + (W.k < 1 ? " - it stops at the face's edge" : "") + " (Ctrl+Z: back · 🔗 Unweld in its panel = the free move)");
      return true;
    });
  }
  /** the panel's typed X / Y / ⟳ (and 🔗 Unweld) -> Promise<boolean> */
  function setSlide(sid, fid, want) {
    const S = SO(), st = ST(), so = S && st && S.solidOf(st.M, sid), f = so && so.body.features.find((x) => x.id === fid); if (!f) return Promise.resolve(false);
    const ctx = ctxOf(f, S.meshCached(so)); if (!ctx) return Promise.resolve(false);
    const to = Object.assign({}, ctx.s0, want), c = ctx.tris.length ? clampSlide(ctx, ctx.s0, to) : { sl: to, k: 1 };
    if (BR()) BR().clearAuto();
    return S.featSet(sid, fid, { slide: { x: c.sl.x, y: c.sl.y, turn: c.sl.turn, cx: c.sl.cx, cy: c.sl.cy } }, "solid slide").then((ok) => { if (ok) say("🔗 " + f.name + " - " + (c.k < 1 ? "stopped at the edge of its " + f.weld.face : "placed on its " + f.weld.face)); return ok; });
  }
  function toggle(sid, fid) {
    const S = SO(); let on = false, nm = "";
    return S.now(sid, (so) => { const f = so.body.features.find((x) => x.id === fid); if (!f || !f.weld) return false; f.weld = Object.assign({}, f.weld, { off: !f.weld.off }); on = !f.weld.off; nm = f.name; }, "solid weld", false).then((ok) => {
      if (ok) say(on ? "🔗 " + nm + " welded again - it slides on its face" : "⛓ " + nm + " unwelded - ✥ Move moves its corners freely (it can leave its face) · 🔗 Weld again brings the slide back");
      if (root.PPTimeline) root.PPTimeline.paint();
      return ok;
    });
  }
  /** the solid panel: a picked part of a welded boss -> its 🔗 row (X / Y / ⟳ + Unweld) */
  function panel(b, so) {
    const br = BR(), S = SO(); if (!br || !S || br.state.sid !== so.id) return;
    const a = at(so, br.picked()); if (!a) return;
    const f = a.f, s = slideOf(f), el = (t, c, x) => { const e = doc.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
    const box = el("div", "sb"); box.dataset.k = "weld";
    box.appendChild(el("div", "sw", "🔗 " + f.name + " - welded to its " + f.weld.face + ": drag it (its sides, edges or ✥ Move) and it slides on the face"));
    const num = (lab, k, val, unit, title) => {
      const r = el("label", "sr"), i = el("input"); i.type = "text"; i.dataset.k = "weld" + k; i.value = r6(val) + " " + unit; i.title = title;
      i.onchange = () => { const v = parseFloat(String(i.value).replace(",", ".")); if (!Number.isFinite(v)) { i.value = r6(val) + " " + unit; return; } setSlide(so.id, f.id, { [k]: v }); };
      r.appendChild(el("span", "", lab)); r.appendChild(i); box.appendChild(r);
    };
    num("X", "x", s.x, "mm", "Moved along the face (mm) from where it was drawn - kept on the face");
    num("Y", "y", s.y, "mm", "Moved across the face (mm) from where it was drawn - kept on the face");
    num("⟳", "turn", s.turn, "°", "Turned round the face's normal through its middle (degrees)");
    const ub = el("button", "ghost", "🔗 Unweld"); ub.type = "button"; ub.dataset.act = "unweld"; ub.title = "The old free move: ✥ Move moves its corners (it can be lifted off the face or skewed)";
    ub.onclick = () => toggle(so.id, f.id); box.appendChild(ub);
    b.appendChild(box);
  }
  root.PPWeld = Object.assign({}, pure, { at, stepAt, handle, slideFor, turnFor, redo, planePt, turnAxis, commit, setSlide, toggle, panel, partPts });
})(typeof window !== "undefined" ? window : globalThis);
