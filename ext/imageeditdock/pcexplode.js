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
  const pure = { piecesOf, loopPoly, depthOf };

  function install(E) {
    if (!E || !E.ui || E.explode) return;
    const S = E.S, D = () => root.PCDoc, say = (t) => (E.say ? E.say(t) : null);
    const pathOf = (L) => L && L.type === "shape" && L.shape && (L.shape.path || (D() && D().shapePath ? D().shapePath(L.shape) : null));
    function canExplode(L) { const p = L && L.type === "shape" && L.shape && L.shape.kind === "path" && L.shape.path; if (!p) return false; try { return piecesOf(p).length > 1; } catch (e) { return false; } }
    function explode(L0) {
      const L = L0 || E.layer(); if (!canExplode(L)) { say("✂ Explode: this shape is one piece - nothing to split"); return false; }
      if (L.locked) { say("✂ Explode: the layer is locked"); return false; }
      const pieces = piecesOf(L.shape.path), idx = S.layers.indexOf(L);
      const ok = E.structOp("✂ explode " + L.name, () => {
        const made = pieces.map((pc, k) => {
          const N = E.makeLayer(L.name + " " + (k + 1), S.w, S.h, "shape");
          Object.keys(L).forEach((key) => { if (["id", "name", "canvas", "mask", "fmask", "thumb"].includes(key)) return; const v = L[key]; if (v && typeof v === "object" && (v instanceof root.HTMLCanvasElement || (root.OffscreenCanvas && v instanceof root.OffscreenCanvas))) return; try { N[key] = v && typeof v === "object" ? JSON.parse(JSON.stringify(v)) : v; } catch (e) { /* skip */ } });
          N.shape = Object.assign({}, JSON.parse(JSON.stringify(L.shape)), { kind: "path", path: { subs: pc.subs } });
          if (D() && D().rasterize) D().rasterize(N);
          return N;
        });
        S.layers.splice(idx, 1, ...made.reverse());                       // the first piece on top, where the layer was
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
    E.explode = { canExplode, explode, piecesOf };
  }
  const api = Object.assign({}, pure, { install });
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PCExplode = api;
})(typeof window !== "undefined" ? window : globalThis);
