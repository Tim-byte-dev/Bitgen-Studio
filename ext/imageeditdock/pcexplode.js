/* pcexplode.js — ✂ EXPLODE A SHAPE INTO ITS SEPARATE PIECES (3.328.0), window.PCExplode.
 *
 * Tim (verbatim): "in image-editor when a shape has had boolean operations done on it add explode in the right click context menu to
 * explode into separate shapes" (release 1 of claude/PROPOSAL-PUZZLE.md).
 *
 *   Right-click a shape layer (the canvas or the Layers panel) ▸ ✂ Explode into separate shapes - shown when the shape's RESULT has more
 *   than one separate piece: a circle cut through by a bar, a word's letters combined, pieces left after a subtract. The result is the
 *   exact one (pcbool.js areaOf - the very curves, corners kept), then each outer outline + the holes directly inside it = one piece;
 *   each piece becomes its own shape layer in the layer's place (the same fill / stroke / effects / opacity / blend, named "<name> 1",
 *   "<name> 2" … top to bottom in reading order), one undo step.
 *   piecesOf(path) -> [{subs}] (pure)   canExplode(L)   explode(L)
 * Pure (Node: scripts/test-ie332800.js): piecesOf, loopPoly, depthOf.
 */
(function (root) {
  "use strict";
  const PP = () => root.PCPath || (typeof require === "function" ? require("./pcpath.js") : null);
  const PB = () => root.PCBool || (typeof require === "function" ? require("./pcbool.js") : null);
  /** a closed sub-path as a polygon (its Béziers flattened) */
  function loopPoly(sub) {
    const P = PP(), out = [];
    try { const f = P.flatten(sub, 0.25); (f || []).forEach((p) => out.push(Array.isArray(p) ? [p[0], p[1]] : [p.x, p.y])); } catch (e) { /* below */ }
    if (out.length < 3) (sub.pts || []).forEach((p) => out.push([p.x, p.y]));
    return out;
  }
  const area2 = (P) => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
  const inPoly = (p, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  /** a point well inside a loop's own area (not on its edge) - the middle of its first edge moved a hair inward */
  function innerPoint(P) {
    const s = Math.sign(area2(P)) || 1;
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 1e-6) continue;
      const q = [(a[0] + b[0]) / 2 - (dy / L) * 0.01 * s, (a[1] + b[1]) / 2 + (dx / L) * 0.01 * s];
      if (inPoly(q, P)) return q;
      const q2 = [(a[0] + b[0]) / 2 + (dy / L) * 0.01 * s, (a[1] + b[1]) / 2 - (dx / L) * 0.01 * s]; if (inPoly(q2, P)) return q2;
    }
    return P[0];
  }
  /** how many of the other loops a loop lies inside (0 = an outside outline, 1 = a hole in one, 2 = an island in a hole …) */
  const depthOf = (i, polys) => { const q = innerPoint(polys[i]); return polys.reduce((n, P, j) => n + (j !== i && Math.abs(area2(P)) > Math.abs(area2(polys[i])) && inPoly(q, P) ? 1 : 0), 0); };
  /** the shape's separate pieces: [{subs: [outer, …its holes]}] (one = nothing to explode) */
  function piecesOf(path) {
    const closed = ((path && path.subs) || []).filter((s) => s && s.closed && s.pts && s.pts.length > 1);
    if (!closed.length) return [];
    let subs = closed;
    if (closed.length > 1) { const r = PB() && PB().areaOf({ subs: closed }); if (r && r.subs && r.subs.length) subs = r.subs.filter((s) => s.closed); }
    const polys = subs.map(loopPoly), depth = polys.map((_, i) => depthOf(i, polys)), pieces = [];
    subs.forEach((s, i) => { if (depth[i] % 2 === 0) pieces.push({ i, subs: [Object.assign({}, s, { op: "add" })], poly: polys[i] }); });
    subs.forEach((s, i) => {
      if (depth[i] % 2 === 0) return;
      const q = innerPoint(polys[i]);                                     // its owner: the smallest outline round it one level up
      const own = pieces.filter((p) => depth[p.i] === depth[i] - 1 && inPoly(q, p.poly)).sort((a, b) => Math.abs(area2(a.poly)) - Math.abs(area2(b.poly)))[0];
      if (own) own.subs.push(Object.assign({}, s, { op: "add" }));
    });
    // reading order: top to bottom, then left to right (by each piece's top-left)
    const key = (p) => { const ys = p.poly.map((q) => q[1]), xs = p.poly.map((q) => q[0]); return [Math.min(...ys), Math.min(...xs)]; };
    return pieces.sort((a, b) => { const ka = key(a), kb = key(b); return Math.abs(ka[0] - kb[0]) > 2 ? ka[0] - kb[0] : ka[1] - kb[1]; }).map((p) => ({ subs: JSON.parse(JSON.stringify(p.subs)) }));
  }
  const pure = { piecesOf, loopPoly, depthOf, absGrad, pieceFor };

  /** 3.378.0: a gradient fill laid across the shape's own box -> its points on the whole shape's box (what each piece then keeps) | null */
  function absGrad(sh) {
    const gr = sh && sh.fillGrad; if (!gr || (gr.x0 != null && gr.x1 != null) || !sh.path) return null;
    // the very box the drawing lays the gradient across (pcdoc: the shape's x/y/w/h); the path's own box when that is empty
    let b = Math.abs(+sh.w || 0) > 0 && Math.abs(+sh.h || 0) > 0 ? { x: Math.min(sh.x, sh.x + sh.w), y: Math.min(sh.y, sh.y + sh.h), w: Math.abs(sh.w), h: Math.abs(sh.h) } : null;
    if (!b) { try { b = PP().bbox(sh.path); } catch (e) { b = null; } }
    if (!b || !(b.w > 0) || !(b.h > 0)) return null;
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2, a = (+gr.angle || 0) * Math.PI / 180, r = Math.abs(b.w * Math.cos(a)) / 2 + Math.abs(b.h * Math.sin(a)) / 2;
    return { x0: cx - Math.cos(a) * r, y0: cy + Math.sin(a) * r, x1: cx + Math.cos(a) * r, y1: cy - Math.sin(a) * r };
  }
  /** 3.378.0: which piece (index) a content box sits in - the piece its middle is inside, else the piece whose middle is nearest */
  function pieceFor(pieces, box) {
    const polys = pieces.map((pc) => loopPoly(pc.subs[0])), mids = polys.map((P) => P.reduce((a, q) => [a[0] + q[0] / P.length, a[1] + q[1] / P.length], [0, 0]));
    const c = box ? [box.x + box.w / 2, box.y + box.h / 2] : mids[0];
    const k = polys.findIndex((P) => inPoly(c, P));
    return k >= 0 ? k : mids.reduce((best, m, i) => (Math.hypot(m[0] - c[0], m[1] - c[1]) < Math.hypot(mids[best][0] - c[0], mids[best][1] - c[1]) ? i : best), 0);
  }
  function install(E) {
    if (!E || !E.ui || E.explode) return;
    const S = E.S, D = () => root.PCDoc, say = (t) => (E.say ? E.say(t) : null);
    const pathOf = (L) => L && L.type === "shape" && L.shape && (L.shape.path || (D() && D().shapePath ? D().shapePath(L.shape) : null));
    function canExplode(L) { const p = L && L.type === "shape" && L.shape && L.shape.kind === "path" && L.shape.path; if (!p) return false; try { return piecesOf(p).length > 1; } catch (e) { return false; } }
    function explode(L0) {
      const L = L0 || E.layer(); if (!canExplode(L)) { say("✂ Explode: this shape is one piece - nothing to split"); return false; }
      if (L.locked) { say("✂ Explode: the layer is locked"); return false; }
      const pieces = piecesOf(L.shape.path), idx = S.layers.indexOf(L);
      // 3.378.0 (Tim: "when a shape is "exploded" keep whats inside it (if it is a frame for contents etc) keep the gradient and fill the
      // same if no other contents inside"): a gradient laid across the shape's box is pinned to the WHOLE shape's box (absolute points),
      // so the pieces together still show the one gradient (each piece used to restart it across its own box)
      const grad = absGrad(L.shape);
      const kids = S.layers.filter((x) => x.parent === L.id);
      const ok = E.structOp("✂ explode " + L.name, () => {
        const made = pieces.map((pc, k) => {
          const N = E.makeLayer(L.name + " " + (k + 1), S.w, S.h, "shape");
          Object.keys(L).forEach((key) => { if (["id", "name", "canvas", "mask", "fmask", "thumb"].includes(key)) return; const v = L[key]; if (v && typeof v === "object" && (v instanceof root.HTMLCanvasElement || (root.OffscreenCanvas && v instanceof root.OffscreenCanvas))) return; try { N[key] = v && typeof v === "object" ? JSON.parse(JSON.stringify(v)) : v; } catch (e) { /* skip */ } });
          N.shape = Object.assign({}, JSON.parse(JSON.stringify(L.shape)), { kind: "path", path: { subs: pc.subs } });
          if (grad) N.shape.fillGrad = Object.assign({}, N.shape.fillGrad, grad);
          if (N.frame && root.PCFrames && root.PCFrames.geoOf) N.frame = Object.assign({}, N.frame, { geo: root.PCFrames.geoOf(N.shape) });   // its own outline (the contents do not "follow" a change)
          if (D() && D().rasterize) D().rasterize(N);
          return N;
        });
        // 3.378.0: a FRAME's contents stay framed - each goes into the piece its middle is in (else the nearest piece)
        for (const K of kids) {
          let b = null; try { b = E.dockers && E.dockers.boxOf ? E.dockers.boxOf(K) : null; } catch (e) { b = null; }
          K.parent = made[pieceFor(pieces, b)].id;
        }
        S.layers.splice(idx, 1, ...made.reverse());                       // the first piece on top, where the layer was
        if (kids.length && D() && D().normalize) S.layers = D().normalize(S.layers);   // each piece's contents right below it
        S.active = S.layers.indexOf(made[made.length - 1]);
      });
      if (ok) say("✂ " + L.name + " exploded into " + pieces.length + " separate shapes - each its own layer; Ctrl+Z puts it back together");
      try { if (root.H3TestEvent) root.H3TestEvent("ie_explode", String(pieces.length)); } catch (e) { /* fine */ }
      return ok;
    }
    E.ui.addCmd("shape.explode", "✂ Explode into separate shapes", "", () => explode(), { enabled: () => canExplode(E.layer()) }, ["Layer", "vl.curves"]);
    const c = E.ui.CMD.get("shape.explode"); if (c) Object.defineProperty(c, "hidden", { get: () => !canExplode(E.layer()), configurable: true });
    E.ui.layerCtxItems = (E.ui.layerCtxItems || []).concat(["shape.explode"]);
    E.ui.stageCtxItems = (E.ui.stageCtxItems || []).concat(["shape.explode"]);
    E.explode = { canExplode, explode, piecesOf, absGrad, pieceFor };
  }
  const api = Object.assign({}, pure, { install });
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PCExplode = api;
})(typeof window !== "undefined" ? window : globalThis);
