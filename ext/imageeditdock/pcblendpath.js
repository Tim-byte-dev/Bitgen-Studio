/* pcblendpath.js — THE BLEND'S PATH EDITED ON THE CANVAS (3.233.0), window.PCBlendPath.
 *
 * Tim (verbatim): "in image-editor can we make the contour path always start from the first shape selected to the last shape,
 * can we add nodes to the path and convert to curves? I think very soon our bitgen can be on the same level as the big boys"
 *
 * With the Blend tool on a blend (pcblend.js), the path its steps follow is edited where it is:
 *   STRAIGHT BLEND   its dashed control line: a double-click on it (or right-click ▸ + Add node / ⌒ To curve) turns it into a
 *                    path of the blend's OWN (a hidden path layer, vblend.ownPath) with that node - GLUED: its first and last
 *                    nodes stay on the start / end shapes' middles (vblend.glue; moving an end moves them).
 *   PATH NODES       ◇ on the line - drag = move it (live, one step); a curve's handles (○ on a thin line) drag too (Alt =
 *                    a cusp, only that side); a double-click on the line = a new node there (the curve keeps its shape),
 *                    on a node = delete it (two stay; a glued path's ends stay).
 *   RIGHT-CLICK      on the line: + Add node, ⌒ To curve (that segment gets handles - drag them), ╱ To line, ⌒ All to curves;
 *                    on a node: ◠ Smooth, ◣ Cusp, ✕ Delete node.
 *   A blend along a path runs from its start shape to its end shape whichever way the path was drawn (pcblend orient).
 *   Every edit is one undo step. A picked visible path (the bar's Path) is edited the same way - it is that layer's outline.
 * Pure (Node: scripts/test-ie323300.js): lineThrough, glueTo, toCurve, toLine, allCurves, cusp, segIsCurve.
 */
(function (root) {
  "use strict";
  const Q = (typeof module !== "undefined" && module.exports) ? require("./pcpath.js") : root.PCPath;
  const hasH = (a, k) => Math.hypot(a[k + "x"] - a.x, a[k + "y"] - a.y) > 1e-6;   // k = "i" | "o"

  /** a path of straight segments through the points [[x, y] …] */
  const lineThrough = (pts) => ({ subs: [{ closed: false, op: "add", pts: pts.map(([x, y]) => Q.anchor(x, y)) }] });
  /** the first open sub's first / last nodes moved onto a / b (the nearer pairing; their handles go with them) -> a new path | null */
  function glueTo(path, a, b) {
    const sub = path && path.subs && path.subs[0]; if (!sub || sub.closed || sub.pts.length < 2 || !a || !b) return null;
    const n = sub.pts.length, f = sub.pts[0], l = sub.pts[n - 1], d = (p, q) => Math.hypot(p.x - q[0], p.y - q[1]);
    const flip = d(f, a) + d(l, b) > d(f, b) + d(l, a), fa = flip ? b : a, lb = flip ? a : b;
    if (d(f, fa) < 0.05 && d(l, lb) < 0.05) return null;
    return Q.moveAnchors(Q.moveAnchors(path, [[0, 0]], fa[0] - f.x, fa[1] - f.y), [[0, n - 1]], lb[0] - l.x, lb[1] - l.y);
  }
  const nextOf = (sub, i) => (i < sub.pts.length - 1 ? i + 1 : sub.closed ? 0 : -1);
  /** is segment i (node i -> the next) a curve? */
  function segIsCurve(path, s, i) { const sub = path.subs[s], j = nextOf(sub, i); return j >= 0 && (hasH(sub.pts[i], "o") || hasH(sub.pts[j], "i")); }
  /** segment i as a curve: handles at a third and two thirds along it (it keeps its shape until they are dragged) */
  function toCurve(path, s, i) {
    const q = Q.clone(path), sub = q.subs[s], j = nextOf(sub, i); if (j < 0) return q;
    const a = sub.pts[i], b = sub.pts[j];
    if (!hasH(a, "o")) { a.ox = a.x + (b.x - a.x) / 3; a.oy = a.y + (b.y - a.y) / 3; }
    if (!hasH(b, "i")) { b.ix = a.x + (2 * (b.x - a.x)) / 3; b.iy = a.y + (2 * (b.y - a.y)) / 3; }
    return q;
  }
  /** segment i straight again (its two handles back on their nodes) */
  function toLine(path, s, i) {
    const q = Q.clone(path), sub = q.subs[s], j = nextOf(sub, i); if (j < 0) return q;
    const a = sub.pts[i], b = sub.pts[j]; a.ox = a.x; a.oy = a.y; b.ix = b.x; b.iy = b.y;
    if (!hasH(a, "i")) a.smooth = false; if (!hasH(b, "o")) b.smooth = false;
    return q;
  }
  /** every segment a curve */
  function allCurves(path) { let q = path; (path.subs || []).forEach((sub, s) => { for (let i = 0; i < sub.pts.length; i++) if (nextOf(sub, i) >= 0) q = toCurve(q, s, i); }); return q; }
  /** a cusp: the handles stay but turn on their own */
  function cusp(path, s, i) { const q = Q.clone(path), a = q.subs[s].pts[i]; a.smooth = false; delete a.sym; return q; }
  const pure = { lineThrough, glueTo, toCurve, toLine, allCurves, cusp, segIsCurve };

  function install(E) {
    const S = E.S, D = E.D, say = E.say, B = E.blend, PB = root.PCBlend;
    if (!B || !Q || !D || !PB) return;
    const tol = (n) => n / (S.zoom || 1);
    let sel = null, ctx = null;                                       // sel = the picked node {id, s, i}; ctx = the right-click's target
    const pathLayerOf = (L) => { const v = L && L.vblend, P = v && v.path != null ? B.byId(v.path) : null; return P && P.type === "shape" && P.shape ? P : null; };
    const pathOf = (P) => (P.shape.kind === "path" && P.shape.path ? P.shape.path : Q.fromShape(P.shape));
    function setPath(P, path) {
      const base = P.shape.kind === "path" ? P.shape : Q.toPathShape(P.shape);
      P.shape = Object.assign({}, base, { kind: "path", path }); delete P.shape.gen; delete P.shape.media;
      Q.syncShape(P.shape); D.rasterize(P); P.ver = (P.ver || 0) + 1;
    }
    const gluedEnd = (L, s, i, path) => !!(L.vblend.glue && s === 0 && (i === 0 || i === path.subs[0].pts.length - 1));
    /** a straight blend's control line -> a glued path of its own (first time), then edit(path) -> path | null: ONE undo step */
    function own(L, label, edit) {
      let P = pathLayerOf(L), ok = true;
      E.structOp(label, () => {
        if (!P) {
          const v = L.vblend, line = B.ctrlLine(v); if (!line || line.length < 2) { ok = false; return false; }
          P = E.makeLayer(`${L.name} path`, S.w, S.h, "shape"); P.visible = false; P.blendPath = true;
          const path = line.length > 2 ? { subs: [Q.fromPolygon(line, false, 0.8, 35)] } : lineThrough(line);   // a Loop's arc: fitted
          P.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "path", path, fillOn: false, strokeOn: true, strokeW: 1, stroke: "#2680eb" });
          Q.syncShape(P.shape); D.rasterize(P);
          S.layers.splice(S.layers.indexOf(L), 0, P); S.active = S.layers.indexOf(L);   // the blend stays the active layer
          L.vblend = Object.assign({}, v, { path: P.id, ownPath: true, glue: true, loop: false, key: "" });
        }
        const q = edit ? edit(pathOf(P)) : null; if (q) setPath(P, q);
        B.refresh(L, true);
      });
      E.renderOptions(); E.drawOverlay();
      return ok ? P : null;
    }
    const insertNear = (x, y) => (p) => { const n = Q.nearestSeg(p, x, y); if (!n) return null; sel = null; const q = Q.insertAt(p, n.s, n.i, n.t); sel = { s: n.s, i: n.i + 1 }; return q; };
    function addNode(L, x, y) { own(L, "blend path: add node", insertNear(x, y)); if (sel) sel.id = L.id; E.drawOverlay(); say("blend path: a node added - drag it; right-click the line for ⌒ To curve"); }
    function deleteNode(L, s, i) {
      const P = pathLayerOf(L); if (!P) return;
      const path = pathOf(P);
      if (gluedEnd(L, s, i, path)) return say("the path's ends stay on the start and end shapes - move those shapes (□ / ■) instead");
      if (path.subs[s].pts.length <= 2) return say("a path keeps at least two nodes");
      own(L, "blend path: delete node", (p) => Q.removeAnchor(p, s, i)); sel = null; say("blend path: node deleted");
    }
    function segAt(L, x, y) {                                          // the right-click's / double-click's target
      const P = pathLayerOf(L), r = tol(7);
      if (P) {
        const path = pathOf(P), h = Q.hitAnchor(path, x, y, r);
        if (h && h.part === "anchor") return { L, node: { s: h.s, i: h.i }, x, y };
        const n = Q.nearestSeg(path, x, y);
        if (n && n.d <= r) return { L, seg: { s: n.s, i: n.i, t: n.t }, curve: segIsCurve(path, n.s, n.i), x, y };
        return null;
      }
      const line = B.ctrlLine(L.vblend), nt = line ? PB.nearestT(line, x, y) : null;
      return nt && nt.d <= r ? { L, line: true, x, y } : null;
    }

    /* ---- the Blend tool's hooks (pcblend.js) */
    E.blendPath = {
      glue(Pa, a, b) { const q = glueTo(pathOf(Pa), a, b); if (q) setPath(Pa, q); },
      /** a press on a node / a handle -> a drag {move, up, cancel} | null */
      down(e, x, y, L) {
        if (e.button === 2) return null;
        const P = pathLayerOf(L); if (!P) return null;
        const path = pathOf(P), h = Q.hitAnchor(path, x, y, tol(7), () => true);
        if (!h || (h.part === "anchor" && gluedEnd(L, h.s, h.i, path))) return null;
        sel = { id: L.id, s: h.s, i: h.i };
        const p0 = Q.clone(path), x0 = x, y0 = y; let moved = false;
        E.drawOverlay();
        return {
          move(ev, fx, fy) {
            if (!moved && Math.hypot(fx - x0, fy - y0) < tol(2)) return;
            moved = true;
            const q = h.part === "anchor" ? Q.moveAnchors(p0, [[h.s, h.i]], fx - x0, fy - y0) : Q.dragHandle(p0, h.s, h.i, h.part, fx, fy, ev.altKey);
            E.liveSet(P, (X) => setPath(X, q)); B.refresh(L, true); E.drawOverlay();
          },
          up() { if (!moved) return; E.commitLive(h.part === "anchor" ? "blend path: move node" : "blend path: curve"); say(h.part === "anchor" ? "blend path: node moved - the steps follow" : "blend path: curve handle moved (Alt = this side only)"); },
          cancel() { if (moved) E.cancelLive(); },
        };
      },
      /** a double-click: on a node = delete it, on the line = a node there (a straight blend's line becomes a path) */
      dblclick(e, x, y, L) {
        const t = segAt(L, x, y); if (!t) return false;
        if (t.node) deleteNode(L, t.node.s, t.node.i); else addNode(L, x, y);
        return true;
      },
      draw(g, px, L) {
        const P = pathLayerOf(L); if (!P) return;
        const path = pathOf(P);
        path.subs.forEach((sub, s) => sub.pts.forEach((a, i) => {
          for (const k of ["i", "o"]) if (hasH(a, k)) {
            g.strokeStyle = "#2680eb"; g.lineWidth = px; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(a[k + "x"], a[k + "y"]); g.stroke();
            g.fillStyle = "#ffffff"; g.beginPath(); g.arc(a[k + "x"], a[k + "y"], 3.5 * px, 0, Math.PI * 2); g.fill(); g.stroke();
          }
          if (gluedEnd(L, s, i, path)) return;                         // the □ / ■ sit there
          const on = sel && sel.id === L.id && sel.s === s && sel.i === i, r = 4.5 * px;
          g.beginPath(); g.moveTo(a.x, a.y - r); g.lineTo(a.x + r, a.y); g.lineTo(a.x, a.y + r); g.lineTo(a.x - r, a.y); g.closePath();
          g.fillStyle = on ? "#2680eb" : "#ffffff"; g.fill(); g.strokeStyle = on ? "#ffffff" : "#2680eb"; g.lineWidth = 1.4 * px; g.stroke();
        }));
      },
      state: () => ({ sel, ctx: ctx && { node: ctx.node, seg: ctx.seg, line: !!ctx.line, curve: ctx.curve } }),
      menuFor(x, y) { const L = B.blendOf(); ctx = L && L.vblend.A ? segAt(L, x, y) : null; return ctx; },
      run(id) { const c = CMDS[id]; if (c && (!c.enabled || c.enabled())) c.run(); },
    };

    /* ---- right-click on the line / a node (the Blend tool only) */
    const live = () => ctx && ctx.L && S.layers.includes(ctx.L) && ctx.L.vblend;
    const CMDS = {
      "blendpath.add": { label: "+ Add node", enabled: () => live() && !ctx.node, run: () => addNode(ctx.L, ctx.x, ctx.y) },
      "blendpath.curve": { label: "⌒ To curve", enabled: () => live() && !ctx.node && !ctx.curve, run: () => { const { x, y } = ctx; own(ctx.L, "blend path: to curve", (p) => { const n = Q.nearestSeg(p, x, y); return n ? toCurve(p, n.s, n.i) : null; }); say("blend path: that part is a curve - drag its ○ handles"); } },
      "blendpath.line": { label: "╱ To line", enabled: () => live() && !!ctx.seg && ctx.curve, run: () => { const { s, i } = ctx.seg; own(ctx.L, "blend path: to line", (p) => toLine(p, s, i)); say("blend path: that part is straight again"); } },
      "blendpath.allcurve": { label: "⌒ All to curves", enabled: () => live() && !ctx.node, run: () => { own(ctx.L, "blend path: all to curves", (p) => allCurves(p)); say("blend path: every part is a curve - drag the ○ handles"); } },
      "blendpath.smooth": { label: "◠ Smooth node", enabled: () => live() && !!ctx.node, run: () => { const { s, i } = ctx.node; own(ctx.L, "blend path: smooth node", (p) => Q.setSmooth(p, s, i)); } },
      "blendpath.cusp": { label: "◣ Cusp node", enabled: () => live() && !!ctx.node, run: () => { const { s, i } = ctx.node; own(ctx.L, "blend path: cusp node", (p) => cusp(p, s, i)); } },
      "blendpath.del": { label: "✕ Delete node", enabled: () => live() && !!ctx.node, run: () => deleteNode(ctx.L, ctx.node.s, ctx.node.i) },
    };
    if (E.ui && E.ui.addCmd) for (const [id, c] of Object.entries(CMDS)) E.ui.addCmd(id, c.label, "", () => { if (!c.enabled || c.enabled()) c.run(); }, { enabled: c.enabled });
    if (E.stage) E.stage.addEventListener("contextmenu", (e) => {
      if (S.tool !== "blend" || !E.ui || !E.ui.menuAt) return;
      const [x, y] = E.pos(e), t = E.blendPath.menuFor(x, y); if (!t) return;
      e.preventDefault(); e.stopImmediatePropagation();
      const kx = E.stage.closest ? E.stage.closest(".kx") : null, kr = (kx || E.stage).getBoundingClientRect(), sep = E.ui.sep || "-";
      const items = t.node ? ["blendpath.smooth", "blendpath.cusp", sep, "blendpath.del"] : ["blendpath.add", t.curve ? "blendpath.line" : "blendpath.curve", sep, "blendpath.allcurve"];
      E.ui.menuAt(items, e.clientX - kr.left, e.clientY - kr.top, 0);
    }, true);
  }

  const api = Object.assign({ install }, pure);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.document) root.PCBlendPath = api;
})(typeof window !== "undefined" ? window : globalThis);
