/* pclivecorner.js — LIVE CORNERS ON SHAPES, LINES AND PEN PATHS (3.376.0), window.PCLiveCorner.
 * Tim (14 Dec, an Illustrator card "Master your corners - 3 simple tricks": 01 round corner = click & drag, 02 inverted round corner =
 * Alt + click & drag, 03 chamfer corner = Alt + double-click & drag): "can we add this to image-editor all shape /line/pen tools and
 * sketcher please".
 * With a shape / vector line / pen path layer picked and the Move tool, the Shape tool, the Pen tools or the Direct / Path Selection tool
 * on, every sharp corner (two straight sides) shows a small ◎ widget just inside it:
 *   drag it inwards          = a ROUND corner (the further, the bigger)
 *   Alt + drag               = an INVERTED round corner (a bite out of it - the arc's middle is the corner itself)
 *   Alt + double-click, drag = a CHAMFER (a straight cut)
 *   Shift + any of these     = every corner of the shape at once
 * A rounded corner keeps its widget: drag it again to change the size (back to 0 = sharp again); the kind it has stays unless Alt says
 * otherwise. A rectangle / polygon / triangle becomes a path the first time (its look kept). One undo step per drag.
 * The two anchors a corner becomes carry cr {id, r, kind, cx, cy} so the corner can be found and changed again; if they were moved,
 * the corner is where their sides meet.
 * Pure (Node: scripts/test-corner376.js): corners(path), setCorner(path, s, i, r, kind), unround(path, s, i), rFromDrag(c, x, y),
 * widgetAt(c, r, minPx) */
(function (root) {
  "use strict";
  const EPS = 1e-6;
  const same = (ax, ay, bx, by) => Math.abs(ax - bx) < 1e-6 && Math.abs(ay - by) < 1e-6;
  const norm = (x, y) => { const l = Math.hypot(x, y); return l > EPS ? [x / l, y / l] : [0, 0]; };
  const clonePath = (p) => JSON.parse(JSON.stringify(p));
  const A = (x, y) => ({ x, y, ix: x, iy: y, ox: x, oy: y, smooth: false });
  /** the side from anchor a to anchor b is a straight line (no handles pulled) */
  const straight = (a, b) => same(a.ox, a.oy, a.x, a.y) && same(b.ix, b.iy, b.x, b.y);
  /** a recorded corner starting at anchor i (i and the next anchor share one cr id) */
  function pairAt(sub, i) {
    const n = sub.pts.length, j = i + 1 < n ? i + 1 : sub.closed ? 0 : -1;
    if (j < 0) return null;
    const a = sub.pts[i], b = sub.pts[j];
    return a.cr && b.cr && a.cr.id === b.cr.id && a !== b ? { i, j, cr: a.cr } : null;
  }
  /** where the line through p0 -> p1 meets the line through q0 -> q1 | null (parallel) */
  function meet(p0, p1, q0, q1) {
    const d1 = [p1[0] - p0[0], p1[1] - p0[1]], d2 = [q1[0] - q0[0], q1[1] - q0[1]], den = d1[0] * d2[1] - d1[1] * d2[0];
    if (Math.abs(den) < 1e-9) return null;
    const t = ((q0[0] - p0[0]) * d2[1] - (q0[1] - p0[1]) * d2[0]) / den;
    return [p0[0] + d1[0] * t, p0[1] + d1[1] * t];
  }
  /** a corner's geometry: the point C, the sides' directions in / out, the turn φ, the angle θ between the sides, the inward bisector */
  function geo(C, P, N) {
    const dIn = norm(C[0] - P[0], C[1] - P[1]), dOut = norm(N[0] - C[0], N[1] - C[1]);
    const cos = Math.max(-1, Math.min(1, dIn[0] * dOut[0] + dIn[1] * dOut[1])), phi = Math.acos(cos), theta = Math.PI - phi;
    const b = norm(dOut[0] - dIn[0], dOut[1] - dIn[1]);
    return { dIn, dOut, phi, theta, b, lenIn: Math.hypot(C[0] - P[0], C[1] - P[1]), lenOut: Math.hypot(N[0] - C[0], N[1] - C[1]) };
  }
  /** every corner a widget can sit on: a sharp corner with two straight sides, or a recorded one -> [{s, i, C, P, N, ...geo, r, kind, rec}] */
  function corners(path) {
    const out = [];
    ((path && path.subs) || []).forEach((sub, s) => {
      const pts = sub.pts || [], n = pts.length; if (n < 3) return;
      const skip = new Set();
      for (let i = 0; i < n; i++) {
        if (skip.has(i)) continue;
        const pr = pairAt(sub, i);
        if (pr) {      // a recorded corner: its sides go on past its two anchors
          const pi = pr.i - 1 >= 0 ? pr.i - 1 : sub.closed ? n - 1 : -1, nj = pr.j + 1 < n ? pr.j + 1 : sub.closed ? 0 : -1;
          if (pi < 0 || nj < 0 || pi === pr.j) continue;
          const a = pts[pr.i], b = pts[pr.j], P = [pts[pi].x, pts[pi].y], N = [pts[nj].x, pts[nj].y];
          const C = meet(P, [a.x, a.y], N, [b.x, b.y]) || [pr.cr.cx, pr.cr.cy];
          out.push(Object.assign({ s, i: pr.i, C, P, N, r: +pr.cr.r || 0, kind: pr.cr.kind || "round", rec: true }, geo(C, P, N)));
          skip.add(pr.j); if (pr.j === 0) skip.add(0);
          continue;
        }
        if (!sub.closed && (i === 0 || i === n - 1)) continue;
        const pv = pts[(i - 1 + n) % n], a = pts[i], nx = pts[(i + 1) % n];
        if (a.cr) continue;
        if (!straight(pv, a) || !straight(a, nx)) continue;
        const C = [a.x, a.y], P = [pv.x, pv.y], N = [nx.x, nx.y], g = geo(C, P, N);
        if (g.phi < 0.02 || g.phi > Math.PI - 1e-3) continue;      // straight on, or folding back
        out.push(Object.assign({ s, i, C, P, N, r: 0, kind: "", rec: false }, g));
      }
    });
    return out;
  }
  /** a recorded corner back to a sharp one (at the meeting of its sides) -> {path, i (the corner's anchor)} */
  function unround(path, s, i) {
    const q = clonePath(path), sub = q.subs[s], pr = pairAt(sub, i);
    if (!pr) return { path: q, i };
    const n = sub.pts.length, pi = pr.i - 1 >= 0 ? pr.i - 1 : n - 1, nj = pr.j + 1 < n ? pr.j + 1 : 0;
    const a = sub.pts[pr.i], b = sub.pts[pr.j];
    const C = meet([sub.pts[pi].x, sub.pts[pi].y], [a.x, a.y], [sub.pts[nj].x, sub.pts[nj].y], [b.x, b.y]) || [pr.cr.cx, pr.cr.cy];
    const k = A(C[0], C[1]);
    if (pr.j > pr.i) { sub.pts.splice(pr.i, 2, k); return { path: q, i: pr.i }; }
    sub.pts.splice(pr.i, 1, k); sub.pts.splice(0, 1);            // the pair wraps (last + first)
    return { path: q, i: pr.i - 1 };
  }
  let seq = 0;
  /** corner i of sub s (sharp, straight sides) made `kind` (round | inverted | chamfer) with radius r - r <= 0 leaves it sharp; a recorded
   *  corner is made sharp first. The cut along each side: t = r tan(φ/2), at most half of each side. -> {path, ok} */
  function setCorner(path, s, i, r, kind) {
    let q = clonePath(path), sub = q.subs[s]; if (!sub) return { path: q, ok: false };
    if (pairAt(sub, i)) { const u = unround(q, s, i); q = u.path; i = u.i; sub = q.subs[s]; }
    if (!(r > 0)) return { path: q, ok: true };
    const n = sub.pts.length, a = sub.pts[i], pv = sub.pts[(i - 1 + n) % n], nx = sub.pts[(i + 1) % n];
    if (!sub.closed && (i === 0 || i === n - 1)) return { path: q, ok: false };
    const C = [a.x, a.y], g = geo(C, [pv.x, pv.y], [nx.x, nx.y]);
    if (g.phi < 0.02 || g.phi > Math.PI - 1e-3) return { path: q, ok: false };
    const t = Math.min(r * Math.tan(g.phi / 2), g.lenIn / 2 - 1e-6, g.lenOut / 2 - 1e-6);
    if (!(t > 1e-6)) return { path: q, ok: false };
    const S = A(C[0] - g.dIn[0] * t, C[1] - g.dIn[1] * t), E = A(C[0] + g.dOut[0] * t, C[1] + g.dOut[1] * t);
    const k = kind === "inverted" || kind === "chamfer" ? kind : "round", rr = t / Math.tan(g.phi / 2);
    if (k === "round") {
      const h = (4 / 3) * Math.tan(g.phi / 4) * rr;
      S.ox = S.x + g.dIn[0] * h; S.oy = S.y + g.dIn[1] * h; E.ix = E.x - g.dOut[0] * h; E.iy = E.y - g.dOut[1] * h;
    } else if (k === "inverted") {   // a circle round C through S and E - the arc bends in towards C
      const u = [-g.dIn[0], -g.dIn[1]], v = [g.dOut[0], g.dOut[1]], uv = u[0] * v[0] + u[1] * v[1];
      const tS = norm(v[0] - uv * u[0], v[1] - uv * u[1]), tE = norm(u[0] - uv * v[0], u[1] - uv * v[1]), h = (4 / 3) * Math.tan(Math.acos(Math.max(-1, Math.min(1, uv))) / 4) * t;
      S.ox = S.x + tS[0] * h; S.oy = S.y + tS[1] * h; E.ix = E.x + tE[0] * h; E.iy = E.y + tE[1] * h;
    }
    const cr = { id: "c" + Date.now().toString(36) + (seq++).toString(36), r: Math.round(rr * 100) / 100, kind: k, cx: C[0], cy: C[1] };
    S.cr = Object.assign({}, cr); E.cr = Object.assign({}, cr);
    sub.pts.splice(i, 1, S, E);
    return { path: q, ok: true };
  }
  /** the radius a drag to (x, y) asks for: how far along the inward bisector, turned into the round corner's radius
   *  (the arc's middle sits at r (1 / sin(θ/2) - 1) from the corner) */
  function rFromDrag(c, x, y) {
    const d = (x - c.C[0]) * c.b[0] + (y - c.C[1]) * c.b[1], sh = Math.sin(c.theta / 2);
    return d <= 0 || sh >= 1 - 1e-6 ? 0 : d * sh / (1 - sh);
  }
  /** where a corner's widget sits: the arc's middle (r) or minPx in from the corner, whichever is further */
  function widgetAt(c, r, minPx) {
    const sh = Math.sin(c.theta / 2), d = Math.max(minPx || 12, r > 0 && sh < 1 ? r * (1 / sh - 1) : 0);
    return [c.C[0] + c.b[0] * d, c.C[1] + c.b[1] * d];
  }
  const pure = { corners, setCorner, unround, rFromDrag, widgetAt, pairAt, meet };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }

  const TOOLS = ["move", "shape", "pen", "freepen", "addanchor", "delanchor", "convanchor", "directsel", "pathsel", "customshape"];
  function install(E) {
    const S = E.S || E.state, doc = E.doc || root.document;
    if (!S || !E.stage || !E.overlayHooks) return;
    const P = () => root.PCPath;
    /** the picked layer's editable outline: {L, path, isPath} | null */
    function target() {
      const L = E.layer();
      if (!L || L.visible === false || !L.shape || L.vp || L.frame || L.artboard || (L.locks && (L.locks.all || L.locks.position || L.locks.pixels))) return null;
      if (!TOOLS.includes(S.tool) || !S.w || (E.vanish && E.vanish.state && E.vanish.state())) return null;
      if (E.textEditing && E.textEditing()) return null;
      const s = L.shape;
      if (s.kind === "path" && s.path) return { L, path: s.path, isPath: true };
      if ((s.kind === "rect" || s.kind === "polygon" || s.kind === "triangle") && P() && P().fromShape) return { L, path: P().fromShape(s), isPath: false };
      return null;
    }
    const px = () => 1 / (S.zoom || 1);
    let drag = null, hover = -1, lastAlt = { t: 0, key: "" }, near = false;
    // with the Move tool the widgets show only while the pointer is over the shape (its box + a margin) - a picked star does not wear ten
    // of them all the time; with the Pen / Shape / Direct Selection tools they always show
    const showing = (T) => S.tool !== "move" || near || !!drag;
    function nearShape(T, x, y) {
      const b = P() && P().bbox ? P().bbox(T.path) : null, m = 16 * px();
      return !!b && x >= b.x - m && x <= b.x + b.w + m && y >= b.y - m && y <= b.y + b.h + m;
    }
    const list = (T) => corners(T.path);
    /** the shape with this outline: a path shape (a rectangle / polygon becomes one, its look kept) */
    function withPath(T, path) {
      const s = T.L.shape;
      if (T.isPath) return Object.assign({}, s, { path });
      const o = P().toPathShape ? P().toPathShape(s) : Object.assign({}, s, { kind: "path" });
      return Object.assign(o, { kind: "path", path });
    }
    function hit(T, x, y) {
      const cs = list(T), R = 7 * px();
      for (let k = 0; k < cs.length; k++) { const w = widgetAt(cs[k], cs[k].r, 12 * px()); if (Math.hypot(w[0] - x, w[1] - y) <= R) return { k, c: cs[k] }; }
      return null;
    }
    E.overlayHooks.push((g, ppx, cursor) => {
      const T = drag ? drag.T : target(); if (!T || !showing(T)) return;
      const cs = drag ? corners(drag.preview || T.path) : list(T); const p1 = ppx || px();
      cs.forEach((c, k) => {
        const w = widgetAt(c, c.r, 12 * p1), on = drag ? (drag.all || (c.s === drag.c.s && Math.hypot(c.C[0] - drag.c.C[0], c.C[1] - drag.c.C[1]) < 1e-3)) : k === hover;
        g.save(); g.lineWidth = 1.2 * p1; g.strokeStyle = on ? "#ff8a00" : "#2680eb"; g.fillStyle = "rgba(255,255,255,.92)";
        g.beginPath(); g.arc(w[0], w[1], 4.2 * p1, 0, Math.PI * 2); g.fill(); g.stroke();
        g.beginPath(); g.arc(w[0], w[1], 1.6 * p1, 0, Math.PI * 2); g.fillStyle = on ? "#ff8a00" : "#2680eb"; g.fill();
        g.restore();
      });
      if (drag && drag.c) { const c = drag.c; g.save(); g.fillStyle = "#ff8a00"; g.font = `${11 * p1}px sans-serif`; g.fillText(`${{ round: "◜ round", inverted: "◝ inverted", chamfer: "◸ chamfer" }[drag.kind]} ${Math.round(drag.r)} px${drag.all ? " · every corner" : ""}`, c.C[0] + 10 * p1, c.C[1] - 8 * p1); g.restore(); }
    });
    function apply(T, path0, cs, r, kind) {
      // every picked corner, from the last to the first (so the indices before each stay where they are)
      let path = path0;
      const order = cs.slice().sort((a, b) => (b.s - a.s) || (b.i - a.i));
      for (const c of order) path = setCorner(path, c.s, c.i, r, kind).path;
      return path;
    }
    // on the document's capture phase: before the stage's own handlers (some take a Shift / Alt press for themselves)
    doc.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0 || !E.stage.contains(ev.target)) return;
      const T = target(); if (!T) return;
      const [x, y] = E.pos(ev); if (S.tool === "move" && !nearShape(T, x, y)) return;
      const h = hit(T, x, y); if (!h) return;
      ev.stopImmediatePropagation(); ev.preventDefault();
      // Alt + a double-click (a second Alt press on the same widget within 400 ms) = a chamfer; Alt alone = inverted; else its own kind
      const key = T.L.id + ":" + h.c.s + ":" + h.c.C.map((v) => Math.round(v)).join(","), now = Date.now();
      let kind = h.c.rec ? h.c.kind : "round";
      if (ev.altKey) { kind = lastAlt.key === key && now - lastAlt.t < 400 ? "chamfer" : "inverted"; lastAlt = { t: now, key }; }
      const all = ev.shiftKey, cs = all ? list(T) : [h.c];
      drag = { T, c: h.c, cs, kind, all, r: h.c.r, x0: x, y0: y, moved: false, base: T.path, preview: null };
      try { E.stage.setPointerCapture(ev.pointerId); } catch (e) { /* fine */ }
      E.drawOverlay();
    }, true);
    E.stage.addEventListener("pointermove", (ev) => {
      if (!drag) {
        const T = target(); if (!T) { if (hover !== -1 || near) { hover = -1; near = false; E.drawOverlay(); } return; }
        const [x, y] = E.pos(ev), nr = nearShape(T, x, y), h = nr || S.tool !== "move" ? hit(T, x, y) : null, k = h ? h.k : -1;
        if (k !== hover || nr !== near) { hover = k; near = nr; E.stage.style.cursor = h ? "pointer" : ""; E.drawOverlay(); }
        return;
      }
      ev.stopImmediatePropagation();
      const [x, y] = E.pos(ev);
      if (!drag.moved && Math.hypot(x - drag.x0, y - drag.y0) < 2 * px()) return;
      drag.moved = true;
      drag.r = rFromDrag(drag.c, x, y);
      drag.preview = apply(drag.T, drag.base, drag.cs, drag.r, drag.kind);
      const shape = withPath(drag.T, drag.preview);
      E.liveSet(drag.T.L, (L) => { L.shape = shape; });
      E.drawOverlay();
    }, true);
    const end = (ev) => {
      if (!drag) return;
      if (ev) ev.stopImmediatePropagation();
      const d = drag; drag = null;
      if (d.moved) { E.commitLive(`${{ round: "round", inverted: "inverted round", chamfer: "chamfer" }[d.kind]} corner${d.all ? "s" : ""}`); if (E.say) E.say(`${d.all ? "every corner" : "the corner"}: ${d.kind} ${Math.round(d.r)} px - drag its ◎ again to change it (0 = sharp)`); }
      else if (d.kind !== (d.c.rec ? d.c.kind : "round") && d.c.rec) {   // an Alt click on a rounded corner without a drag: its kind changes, its size kept
        const path = apply(d.T, d.base, d.cs, d.c.r, d.kind);
        E.setLayer(d.T.L, `${d.kind} corner`, (L) => { L.shape = withPath(d.T, path); });
      }
      E.drawOverlay();
    };
    E.stage.addEventListener("pointerup", end, true);
    E.stage.addEventListener("pointercancel", () => { if (drag) { drag = null; if (E.cancelLive) E.cancelLive(); E.drawOverlay(); } }, true);
    E.liveCorner = { target, corners: (L) => { const T = target(); return T && (!L || T.L === L) ? list(T) : []; }, TOOLS };
  }
  const PCLiveCorner = Object.assign({ install, TOOLS: null }, pure);
  if (root && root.document) root.PCLiveCorner = PCLiveCorner;
})(typeof window !== "undefined" ? window : globalThis);
