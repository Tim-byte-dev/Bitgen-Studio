/* bitGen Studio — ext/pushpulldock/ppfacedrag.js (3.371.0): A FACE DRAGGED IN THE 📏 SKETCHER - MOVE, ALT = ROTATE, CTRL = SCALE
 * (window.PPFaceDrag / require()).
 *
 * Tim (13 Dec): "in sketcher when user clicks a face and drags move in the direction of the face normal, no scale no rotate, if user
 * alt+drag on face then rotate face, if user ctrl+drag face then scale."
 *
 *   drag            the face moves along its normal only (a solid's face: its ⇧ Push/Pull, ppsolface.js - also when the face was
 *                   picked first: the auto ✥ Move used to slide it in the view's plane and shear the solid)
 *   Alt+drag        the face ROTATES - a solid's face tilts round an axis in its own plane through its middle, across the way you
 *                   drag (the side you drag toward comes out); 1° steps, Shift = free. A loose (mesh) face turns round its normal
 *                   (its extrusion twists - ppedit.js, was Ctrl+drag)
 *   Ctrl+drag       the face SCALES in its own plane round its middle: away from the middle = bigger, toward it = smaller (1 %
 *                   steps, Shift = free)
 *   A click with Alt / Ctrl (no drag) does what it did before (Ctrl+click: one more pick). The release is ONE step: a solid gets a
 *   ✥ Move corners feature in its ⏱ timeline (the faces round the face stay flat - a tilt or an in-plane scale keeps them flat); a
 *   mesh face's corners move. Esc / a lost release puts it back.
 *
 * Pure (Node: scripts/test-pp337100.js): rotAxis, tiltAxis, scaleIn, scaleFactor, stepDeg, stepK, worldN.
 */
(function (root) {
  "use strict";
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = (a) => Math.hypot(a[0], a[1], a[2]), unit = (a) => { const l = len(a); return l > 1e-12 ? mul(a, 1 / l) : null; };

  /** p turned deg round the axis (unit) through c (Rodrigues) */
  function rotAxis(p, c, axis, deg) {
    const t = deg * Math.PI / 180, v = sub(p, c), cs = Math.cos(t), sn = Math.sin(t);
    return add(c, add(add(mul(v, cs), mul(cross(axis, v), sn)), mul(axis, dot(axis, v) * (1 - cs))));
  }
  /** the tilt axis for a drag w (world, in the face's plane) on a face with normal n: in the plane, across the drag - turning +deg
      round it lifts the side dragged toward out along n. null when the drag is too short */
  function tiltAxis(n, w) { const ww = sub(w, mul(n, dot(w, n))); return len(ww) > 1e-9 ? unit(cross(ww, n)) : null; }
  /** p scaled k times in the plane (normal n) through c - its height off the plane kept */
  function scaleIn(p, c, n, k) { const v = sub(p, c), h = dot(v, n), inp = sub(v, mul(n, h)); return add(add(c, mul(inp, k)), mul(n, h)); }
  /** the scale from the pointer's distance to the face's middle on screen: now / at the press (clamped 0.05 .. 20) */
  function scaleFactor(mid, at0, at) {
    const d0 = Math.hypot(at0[0] - mid[0], at0[1] - mid[1]), d = Math.hypot(at[0] - mid[0], at[1] - mid[1]);
    if (d0 < 4) return 1 + (at[0] - at0[0] - (at[1] - at0[1])) / 200;   // pressed on the middle: right / up = bigger
    return Math.max(0.05, Math.min(20, d / d0));
  }
  const stepDeg = (a, free) => (free ? Math.round(a * 10) / 10 : Math.round(a));
  const stepK = (k, free) => Math.max(0.05, free ? Math.round(k * 1000) / 1000 : Math.round(k * 100) / 100);
  /** a solid's local direction -> world (fr.R rows are the solid's axes in world), unit */
  const worldN = (fr, n) => unit([0, 1, 2].map((i) => n[0] * fr.R[0][i] + n[1] * fr.R[1][i] + n[2] * fr.R[2][i]));
  const pure = { rotAxis, tiltAxis, scaleIn, scaleFactor, stepDeg, stepK, worldN };
  if (!root.document || !root.document.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  /* ================================ the browser ================================ */
  const P = () => root.H3PushPull, ST = () => (P() ? P().state : null), SO = () => root.PPSolid, BR = () => root.PPBrep, MP = () => root.PPMoveParts;
  const fmtK = (k) => Math.round(k * 100) + " %";
  /** a press with Alt / Ctrl on a solid's face -> a PENDING handle (nothing changes until the pointer moves); null when it is not one */
  function pending(ev, V, kind) {
    const st = ST(), so0 = SO(), br = BR(); if (!st || !st.M || !so0 || !br || !MP()) return null;
    const p0 = V.pick(ev, {}); if (!p0 || !p0.grp) return null;
    const so = so0.solidByGroup(st.M, p0.grp), bh = so ? br.at(ev, so) : null;
    if (!bh || bh.kind !== "face") return null;
    return { kind, so, bh, p0, x0: ev.clientX, y0: ev.clientY, ev0: ev, started: false };
  }
  /** the pointer moved past a few px: the face picked, its corners ready to move */
  function start(D, V) {
    const br = BR(); br.pickAuto(D.so, D.bh, false);
    const h = MP().begin(); if (!h || h.weld || h.kinds.length !== 1 || h.kinds[0] !== "face") { if (h) MP().back(h); return false; }
    const ref = D.bh.ref || {}, n = ref.n ? worldN(D.so.fr, ref.n) : null; if (!n) return false;
    D.h = h; D.n = n; D.c = MP().centre(h); D.started = true;
    const r = V.canvas.getBoundingClientRect(), s = V.screen(D.c); D.mid = [r.left + s[0], r.top + s[1]];
    D.hit0 = planeHit(V, D, D.ev0) || D.c;
    return true;
  }
  /** where the pointer's ray meets the face's plane (world) | null (edge-on) */
  function planeHit(V, D, ev) {
    const r = V.ray(ev), den = dot(D.n, r.d); if (Math.abs(den) < 1e-6) return null;
    const t = dot(sub(D.c, r.o), D.n) / den; return t > 0 ? add(r.o, mul(r.d, t)) : null;
  }
  /** the face's corners for the pointer now -> {fn (world -> world), tip} */
  function shape(D, V, ev) {
    if (D.kind === "scale") {
      const k = stepK(scaleFactor(D.mid, [D.x0, D.y0], [ev.clientX, ev.clientY]), ev.shiftKey);
      D.k = k; return { fn: (p) => scaleIn(p, D.c, D.n, k), tip: "⤡ scaled " + fmtK(k), vcb: fmtK(k) };
    }
    const q = planeHit(V, D, ev), w = q ? sub(q, D.hit0) : null;
    if (w && len(w) > 1e-6) D.axis = tiltAxis(D.n, w) || D.axis;
    const px = Math.hypot(ev.clientX - D.x0, ev.clientY - D.y0), a = stepDeg(px * 0.4, ev.shiftKey);
    D.deg = D.axis ? a : 0; const ax = D.axis;
    return { fn: (p) => (ax ? rotAxis(p, D.c, ax, D.deg) : p.slice()), tip: "⟳ tilted " + D.deg + "°", vcb: D.deg + "°" };
  }
  /** live: the corners where the pointer puts them (no step yet) */
  function show(D, V, ev) { const s = shape(D, V, ev); D.fn = s.fn; MP().showFn(D.h, s.fn); return s; }
  /** the release: ONE ✥ Move corners step (or nothing when it did not change) */
  function commit(D) {
    const h = D.h, fn = D.fn; if (!h || !fn) return Promise.resolve(false);
    const label = D.kind === "scale" ? "face scaled " + fmtK(D.k || 1) : "face tilted " + (D.deg || 0) + "°";
    return MP().commitFn(h, fn, label);
  }
  function cancel(D) { if (D && D.h) MP().back(D.h); }
  root.PPFaceDrag = Object.assign({}, pure, { pending, start, show, commit, cancel });
})(typeof window !== "undefined" ? window : globalThis);
