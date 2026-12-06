/* bitGen Studio — ext/pushpulldock/ppnodes.js (3.208.0): THE ╱ LINE TOOL ON A NODE in the 📏 Sketcher (window.PPNodes / require()).
 * Tim: "with pen tool or line tool in image editor and sketcher double click on a node deletes it, click on the node selects it,
 * click and drag moves it". A node = a corner of the lines and faces you drew (not a 🧊 solid's - ✥ Move does those, 3.198).
 * With ╱ Line, before a line is started (pptools.js asks these):
 *   - press on a node and drag = the node moves, live (the lines and faces on it follow; a face's corner stays in the face's
 *     plane so the face stays flat); let go = ONE undo step;
 *   - click on a node = it is picked (the picked corner shows) and the line starts from it - click on to draw from it
 *     (Esc ends, as always);
 *   - double-click on a node = it is deleted: a corner of a face comes out of it (a square becomes a triangle; a triangle goes),
 *     the two lines through it become one, a line's end takes that line with it.
 *
 * Pure (Node: scripts/test-pp320800.js): nodeAt, planeOf, removeNode, dragTo.
 */
(function (root) {
  "use strict";
  const isNode = typeof module !== "undefined" && module.exports && !(root.document && root.document.getElementById);
  const G = () => root.PPGeo || (isNode ? require("./ppgeo.js") : null);
  const same = (a, b) => Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9 && Math.abs(a[2] - b[2]) < 1e-9;
  const inGrp = (x, grp) => (x.grp || null) === (grp || null);
  /** the vertex at a point that is a node you can edit here: used by lines / faces of the open group (top level: loose ones) and by
   *  nothing of another group (a solid's corner, a group's) -> its index | -1 */
  function nodeAt(M, p, grp) {
    if (!M || !p) return -1;
    let i = M.v.indexOf(p); if (i < 0) i = M.v.findIndex((q) => q && same(q, p)); if (i < 0) return -1;
    if (Array.isArray(M.cv) && M.cv.some((c) => c.mid.includes(i))) return -1;   // 3.211.0: a point of a ⌒ curve is not a node (its handles shape it)
    let mine = 0, other = 0;
    M.e.forEach((E) => { if (E.a === i || E.b === i) { if (inGrp(E, grp)) mine++; else other++; } });
    M.f.forEach((F) => { if (F.loops.some((l) => l.includes(i))) { if (inGrp(F, grp)) mine++; else other++; } });
    return mine && !other ? i : -1;
  }
  /** the plane a node must stay in (a face's corner) -> {n, p} | null (only lines on it: it moves freely) */
  function planeOf(M, i, grp) {
    const F = M.f.find((x) => inGrp(x, grp) && x.loops.some((l) => l.includes(i))); if (!F) return null;
    return { n: G().faceNormal(M, F), p: M.v[i].slice() };
  }
  /** where a dragged node goes: the pointer's ray onto its plane (or the snapped point when it lies in the plane / there is none) */
  function dragTo(pl, ray, snapped) {
    if (!pl) return snapped;
    const g = G().v3, d = g.dot(g.sub(snapped, pl.p), pl.n);
    if (Math.abs(d) < 1e-7) return snapped;
    const den = g.dot(pl.n, ray.d); if (Math.abs(den) < 1e-9) return null;
    const t = g.dot(g.sub(pl.p, ray.o), pl.n) / den; return t > 0 ? g.add(ray.o, g.mul(ray.d, t)) : null;
  }
  /** a node deleted: out of the faces' loops (a loop left with < 3 corners goes - a face's outer loop takes the face), the two
   *  lines through it joined into one (one line: it goes), then the unused corners dropped -> {faces, lines} what changed */
  function removeNode(M, i, grp) {
    let faces = 0, lines = 0;
    M.f = M.f.filter((F) => {
      if (!inGrp(F, grp) || !F.loops.some((l) => l.includes(i))) return true;
      faces++;
      const L = F.loops.map((l) => l.filter((x) => x !== i));
      if (L[0].length < 3) return false;
      F.loops = [L[0]].concat(L.slice(1).filter((l) => l.length >= 3));
      return true;
    });
    const Es = M.e.filter((E) => inGrp(E, grp) && (E.a === i || E.b === i));
    if (Es.length === 2) {
      const a = Es[0].a === i ? Es[0].b : Es[0].a, b = Es[1].a === i ? Es[1].b : Es[1].a, k = G().edgeKey(a, b);
      const dup = M.e.some((E) => E !== Es[0] && E !== Es[1] && G().edgeKey(E.a, E.b) === k);
      if (a !== b && !dup) { Es[0].a = a; Es[0].b = b; M.e = M.e.filter((E) => E !== Es[1]); lines = 1; }
      else { M.e = M.e.filter((E) => !Es.includes(E)); lines = 2; }
    } else if (Es.length) { M.e = M.e.filter((E) => !Es.includes(E)); lines = Es.length; }
    G().gc(M);
    return { faces, lines };
  }
  const pure = { nodeAt, planeOf, dragTo, removeNode };
  if (typeof module !== "undefined" && module.exports && isNode) module.exports = pure;
  root.PPNodes = pure;
})(typeof window !== "undefined" ? window : globalThis);
