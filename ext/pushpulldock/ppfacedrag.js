/* bitGen Studio — ext/pushpulldock/ppfacedrag.js (3.371.0, 3.372.0): A FACE DRAGGED IN THE 📏 SKETCHER - MOVE, ALT = TWIST, CTRL = SCALE
 * (window.PPFaceDrag / require()).
 *
 * Tim (13 Dec): "in sketcher when user clicks a face and drags move in the direction of the face normal, no scale no rotate, if user
 * alt+drag on face then rotate face, if user ctrl+drag face then scale." (14 Dec): "ctrl+drag doesn't operate on the whole face if there
 * is a fillet even tho the face looks selected. it also snaps back to it's original after i release the mouse button, when user alt+drag
 * the face should rotate on it's normal not tilt, it is also snapping back on release."
 *
 *   drag            the face moves along its normal only (a solid's face: its ⇧ Push/Pull, ppsolface.js / pptools)
 *   Alt+drag        the face TURNS round its normal - a dial round the face's middle on screen (1° steps, Shift = free); the solid
 *                   twists toward it live (its far end stays)
 *   Ctrl+drag       the face SCALES round its middle - away from the middle = bigger (1 % steps, Shift = free); the solid tapers
 *                   toward it live
 *   3.372.0 the release: the face is the END CAP of an extrusion (a ◼ box's top, a sketch pulled up) -> that extrusion's Twist (°) /
 *   End size (%) changes, ONE step - a fillet / chamfer after it is made again on the new shape (rounded edges no longer snap it
 *   back). Any other face: Ctrl = its corners scaled (✥ Move corners - not on rounded corners), Alt = says it needs an extrusion's end
 *   face. A failed step SAYS why (it used to snap back silently). A click with Alt / Ctrl (no drag) does what it did before.
 *
 * Pure (Node: scripts/test-pp337100.js): rotAxis, scaleIn, scaleFactor, stepDeg, stepK, worldN, dialDeg, along, extrudeCap.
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
  /** 3.372.0: the turn (degrees, -180 .. 180) of the pointer round the face's middle on screen from the press - a dial;
      toward = the face's normal points at the viewer (screen y is down: counter-clockwise on screen = + round a normal that faces you) */
  function dialDeg(mid, at0, at, toward) {
    let a = (Math.atan2(-(at[1] - mid[1]), at[0] - mid[0]) - Math.atan2(-(at0[1] - mid[1]), at0[0] - mid[0])) * 180 / Math.PI;
    while (a > 180) a -= 360; while (a < -180) a += 360;
    return toward ? a : -a;
  }
  /** 3.372.0: how far a point is along the solid toward the face: 0 at its far end (lo = the smallest dot(p - c, n), <= 0), 1 at the face */
  const along = (p, c, n, lo) => (lo > -1e-9 ? 1 : Math.max(0, Math.min(1, (dot(sub(p, c), n) - lo) / -lo)));
  /** 3.372.0: the extrusion whose TOP cap the picked face is (local ref {p, n} in mm, the solid's features) -> the feature | null.
      The top = the higher end along the sketch's +Z (one way: max(z, z + dist); symmetric: z + |dist| / 2; two ways: z + dist) */
  function extrudeCap(features, ref) {
    if (!ref || !ref.n || !ref.p || !(ref.n[2] > 0.999)) return null;
    let got = null;
    (features || []).forEach((f) => {
      if (!f || f.type !== "extrude" || f.off) return;
      const z = +f.z || 0, d = +f.dist, d2 = +f.dist2 || 0; if (!isFinite(d) || !isFinite(z)) return;
      const top = f.dir === "sym" ? z + Math.abs(d) / 2 : f.dir === "two" ? z + Math.max(d, -d2) : Math.max(z, z + d);
      if (Math.abs(ref.p[2] - top) < 0.5) got = f;
    });
    return got;
  }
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
  const pure = { rotAxis, scaleIn, scaleFactor, stepDeg, stepK, worldN, dialDeg, along, extrudeCap };
  if (!root.document || !root.document.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  /* ================================ the browser ================================ */
  const P = () => root.H3PushPull, ST = () => (P() ? P().state : null), SO = () => root.PPSolid, BR = () => root.PPBrep, MP = () => root.PPMoveParts;
  const fmtK = (k) => Math.round(k * 100) + " %", r1 = (v) => Math.round(v * 10) / 10;
  /** a press with Alt / Ctrl on a solid's face -> a PENDING handle (nothing changes until the pointer moves); null when it is not one */
  function pending(ev, V, kind) {
    const st = ST(), so0 = SO(), br = BR(); if (!st || !st.M || !so0 || !br || !MP()) return null;
    const p0 = V.pick(ev, {}); if (!p0 || !p0.grp) return null;
    const so = so0.solidByGroup(st.M, p0.grp), bh = so ? br.at(ev, so) : null;
    if (!bh || bh.kind !== "face") return null;
    return { kind, so, bh, p0, x0: ev.clientX, y0: ev.clientY, ev0: ev, started: false };
  }
  /** the pointer moved past a few px: the face picked, the solid's mesh ready to bend -> true | a message (it cannot) */
  function start(D, V) {
    const st = ST(), br = BR(), M = st.M; br.pickAuto(D.so, D.bh, false);
    const ref = D.bh.ref || {}, n = ref.n ? worldN(D.so.fr, ref.n) : null; if (!n) return "this face has no direction";
    D.cap = extrudeCap(D.so.body.features, ref);
    if (D.kind === "twist" && !D.cap) return "⟳ Alt+drag turns the END face of an extrusion (a ◼ box's top, a sketch pulled up) - this face is not one";
    const h = MP().begin(); D.h = h && !h.weld && h.kinds.length === 1 && h.kinds[0] === "face" ? h : null;
    if (!D.cap && !D.h) { if (h) MP().back(h); return "⤡ this face cannot be scaled here"; }
    D.n = n; D.c = D.h ? MP().centre(D.h) : SO().toWorld(D.so.fr, ref.p);
    // the solid's own mesh corners (all of them - the live twist / taper bends the whole solid toward the face)
    const ids = new Set(); M.f.forEach((F) => { if (F.grp === D.so.gid) F.loops.forEach((L) => L.forEach((i) => ids.add(i))); });
    D.ids = [...ids]; D.orig = D.ids.map((i) => M.v[i].slice());
    let lo = 0; for (const q of D.orig) { const t = dot(sub(q, D.c), n); if (t < lo) lo = t; } D.lo = lo;   // a loop - a fine mesh is too many for Math.min(...)
    const r = V.canvas.getBoundingClientRect(), sc = V.screen(D.c); D.mid = [r.left + sc[0], r.top + sc[1]];
    const ray = V.ray({ clientX: D.mid[0], clientY: D.mid[1] }); D.toward = dot(n, ray.d) < 0;
    D.started = true; return true;
  }
  /** the bend for the pointer now -> {fn (world -> world, the whole solid), tip, vcb} */
  function shape(D, ev) {
    const at0 = [D.x0, D.y0], at = [ev.clientX, ev.clientY];
    if (D.kind === "scale") {
      const k = stepK(scaleFactor(D.mid, at0, at), ev.shiftKey); D.k = k;
      return { fn: (p) => scaleIn(p, D.c, D.n, 1 + (k - 1) * along(p, D.c, D.n, D.lo)), tip: "⤡ scaled " + fmtK(k), vcb: fmtK(k) };
    }
    const near = Math.hypot(D.x0 - D.mid[0], D.y0 - D.mid[1]) < 14;   // pressed on the middle: right / left turns it
    const a = stepDeg(near ? (ev.clientX - D.x0) * 0.5 : dialDeg(D.mid, at0, at, D.toward), ev.shiftKey); D.deg = a;
    return { fn: (p) => rotAxis(p, D.c, D.n, a * along(p, D.c, D.n, D.lo)), tip: "⟳ turned " + a + "°", vcb: a + "°" };
  }
  /** live: the solid bent where the pointer says (no step yet) */
  function show(D, V, ev) {
    const s = shape(D, ev), M = ST().M; D.fn = s.fn;
    D.ids.forEach((i, j) => { M.v[i] = s.fn(D.orig[j]); });
    if (ST().V) ST().V.rebuild();
    const g = BR() && BR().state.group; if (g) g.visible = false;
    return s;
  }
  function restore(D) {
    const st = ST(); if (!st || !st.M || !D.ids) return;
    D.ids.forEach((i, j) => { if (st.M.v[i]) st.M.v[i] = D.orig[j].slice(); });
    if (st.V) st.V.rebuild();
    const g = BR() && BR().state.group; if (g) g.visible = true;
  }
  const sayIt = (t) => { if (P() && P().msg) P().msg(t); };
  /** the release: ONE step - the extrusion's Twist / End size (its end cap), else the face's corners scaled. -> Promise<true | false> */
  function commit(D) {
    restore(D);
    const so = D.so, f = D.cap, deg = D.deg || 0, k = D.k || 1;
    if (D.kind === "twist" ? Math.abs(deg) < 1e-9 : Math.abs(k - 1) < 1e-9) { if (D.h) MP().back(D.h); return Promise.resolve(false); }
    if (f) {
      const fid = f.id, label = D.kind === "twist" ? "solid twist " + deg + "°" : "solid end size " + fmtK(k);
      if (D.h) MP().back(D.h);
      return SO().now(so.id, (s2) => {
        const f2 = s2.body.features.find((x) => x.id === fid); if (!f2) return false;
        if (D.kind === "twist") f2.twist = String(r1((+f2.twist || 0) + deg));
        else f2.scale = String(r1((f2.scale == null || f2.scale === "" ? 100 : +f2.scale) * k));
      }, label, true, { own: [fid] }).then((ok) => {
        sayIt(ok ? (D.kind === "twist" ? "⟳ " + so.name + "'s " + (f.name || "extrusion") + " twisted " + deg + "° (its Twist in the solid panel - Ctrl+Z: back)" : "⤡ " + so.name + "'s " + (f.name || "extrusion") + " end " + fmtK(k) + " (its End size in the solid panel - Ctrl+Z: back)")
          : "⚠ that could not be built - " + (SO().state.err || "try a smaller turn / size"));
        return !!ok;
      });
    }
    // not an extrusion's end: the face's own corners scaled (✥ Move corners) - says why when it cannot be built
    const fnFace = (p) => scaleIn(p, D.c, D.n, k);
    return MP().commitFn(D.h, fnFace, "face scaled " + fmtK(k)).then((ok) => {
      if (!ok) sayIt("⚠ the face could not be scaled - " + (SO().state.err || "its corners are rounded (a fillet) or the faces round it cannot follow"));
      return ok;
    });
  }
  function cancel(D) { if (!D) return; restore(D); if (D.h) MP().back(D.h); }
  root.PPFaceDrag = Object.assign({}, pure, { pending, start, show, commit, cancel });
})(typeof window !== "undefined" ? window : globalThis);
