/* bitGen Studio — static/cornergeo.js (3.379.0): THE ◎ LIVE CORNER MATHS, shared by the 🖼 image editor (ext/imageeditdock/
 * pclivecorner.js - Bézier paths) and the 📏 Sketcher (ext/pushpulldock/ppcorner.js - flat faces of the model, as polylines).
 * window.CornerGeo / require(). Pure, 2D points [x, y] (the Sketcher works in a face's plane).
 *
 * Tim (14 Dec, the Illustrator card "Master your corners"): round corner = drag the widget in, inverted round = Alt + drag,
 * chamfer = Alt + double-click & drag - "add this to image-editor all shape /line/pen tools and sketcher please".
 *
 *   meet(p0, p1, q0, q1)        where the line p0 -> p1 meets the line q0 -> q1 | null (parallel)
 *   geo(C, P, N)                a corner C between the side from P and the side to N: {dIn, dOut, phi (the turn), theta (the angle
 *                               between the sides), b (the inward bisector - toward the inside of the turn), lenIn, lenOut, turn
 *                               (+1 a left turn, -1 a right turn)}
 *   sharp(g)                    a corner a widget can sit on (not straight on, not folding back)
 *   cut(g, r, room)             how far along each side the corner is cut for radius r: r tan(φ/2), at most room (a share, default
 *                               0.5) of each side; radiusOf(g, t) = the round corner's radius for that cut
 *   rFromDrag(c, x, y)          the radius a drag to (x, y) asks for (its projection on the bisector = the arc's middle)
 *   widgetAt(c, r, minD)        where the widget sits: the arc's middle, or minD in from the corner, whichever is further
 *   arcPts(c, t, kind, seg)     the corner made round / inverted / chamfer as points from S (on the side in) to E (on the side out):
 *                               round = a circle tangent to both sides, inverted = a circle round C through S and E (a bite out of
 *                               the corner), chamfer = [S, E]; seg = pieces (default: one per 15° of arc, at least 2)
 */
(function (root) {
  "use strict";
  const EPS = 1e-9;
  const norm = (x, y) => { const l = Math.hypot(x, y); return l > EPS ? [x / l, y / l] : [0, 0]; };
  function meet(p0, p1, q0, q1) {
    const d1 = [p1[0] - p0[0], p1[1] - p0[1]], d2 = [q1[0] - q0[0], q1[1] - q0[1]], den = d1[0] * d2[1] - d1[1] * d2[0];
    if (Math.abs(den) < 1e-9) return null;
    const t = ((q0[0] - p0[0]) * d2[1] - (q0[1] - p0[1]) * d2[0]) / den;
    return [p0[0] + d1[0] * t, p0[1] + d1[1] * t];
  }
  function geo(C, P, N) {
    const dIn = norm(C[0] - P[0], C[1] - P[1]), dOut = norm(N[0] - C[0], N[1] - C[1]);
    const cos = Math.max(-1, Math.min(1, dIn[0] * dOut[0] + dIn[1] * dOut[1])), phi = Math.acos(cos), theta = Math.PI - phi;
    const b = norm(dOut[0] - dIn[0], dOut[1] - dIn[1]), cr = dIn[0] * dOut[1] - dIn[1] * dOut[0];
    return { dIn, dOut, phi, theta, b, turn: cr >= 0 ? 1 : -1, lenIn: Math.hypot(C[0] - P[0], C[1] - P[1]), lenOut: Math.hypot(N[0] - C[0], N[1] - C[1]) };
  }
  const sharp = (g) => !!g && g.phi >= 0.02 && g.phi <= Math.PI - 1e-3;
  function cut(g, r, room) {
    const k = room > 0 ? room : 0.5;
    return Math.max(0, Math.min(r * Math.tan(g.phi / 2), g.lenIn * k - 1e-6, g.lenOut * k - 1e-6));
  }
  const radiusOf = (g, t) => t / Math.tan(g.phi / 2);
  function rFromDrag(c, x, y) {
    const d = (x - c.C[0]) * c.b[0] + (y - c.C[1]) * c.b[1], sh = Math.sin(c.theta / 2);
    return d <= 0 || sh >= 1 - 1e-6 ? 0 : d * sh / (1 - sh);
  }
  function widgetAt(c, r, minD) {
    const sh = Math.sin(c.theta / 2), d = Math.max(minD == null ? 12 : minD, r > 0 && sh < 1 ? r * (1 / sh - 1) : 0);
    return [c.C[0] + c.b[0] * d, c.C[1] + c.b[1] * d];
  }
  /** p turned a radians round q */
  const turnAbout = (p, q, a) => { const x = p[0] - q[0], y = p[1] - q[1], c = Math.cos(a), s = Math.sin(a); return [q[0] + x * c - y * s, q[1] + x * s + y * c]; };
  function arcPts(c, t, kind, seg) {
    const C = c.C, S = [C[0] - c.dIn[0] * t, C[1] - c.dIn[1] * t], E = [C[0] + c.dOut[0] * t, C[1] + c.dOut[1] * t];
    if (kind === "chamfer" || !(t > 0)) return [S, E];
    let q, sweep;
    if (kind === "inverted") { q = C; sweep = -c.turn * c.theta; }
    else { const rr = radiusOf(c, t), d = rr / Math.sin(c.theta / 2); q = [C[0] + c.b[0] * d, C[1] + c.b[1] * d]; sweep = c.turn * c.phi; }
    const n = Math.max(2, Math.min(64, seg > 0 ? Math.round(seg) : Math.ceil(Math.abs(sweep) / (Math.PI / 12))));
    const out = [S];
    for (let k = 1; k < n; k++) out.push(turnAbout(S, q, sweep * k / n));
    out.push(E);
    return out;
  }
  const api = { meet, geo, sharp, cut, radiusOf, rFromDrag, widgetAt, arcPts, turnAbout };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && typeof root === "object") root.CornerGeo = api;
})(typeof window !== "undefined" ? window : globalThis);
