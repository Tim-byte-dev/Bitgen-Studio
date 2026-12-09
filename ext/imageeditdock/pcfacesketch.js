/* pcfacesketch.js — 🧊 A SHAPE DRAWN ON A 3D LAYER'S FACE = A SKETCH THERE: ⬆ RAISE / ⬇ SINK / ⌧ CUT THROUGH (3.289.0 - part 4b of
 * claude/PROPOSAL-IE-3D-TRIM.md), window.PCFaceSketch.
 *
 * Tim (7 Dec): "face extrude new shape on face etc will work like sketcher but with image-editor tools instead" + his answer (7-8 Dec):
 * "a shape drawn with the image editor's shape tools ON a face STAYS a sketch on that face; then drag it or right-click ▸ Extrude / Cut".
 *   Draw a shape (or a text) with the image editor's own tools over a 3D layer's body: it stays a shape - move it, reshape it, as you
 *   like. Right-click ▸ 🧊 On the face below ▸ ⬆ Raise it (a boss) / ⬇ Sink it (a pocket) / ⌧ Cut through: its outline is laid onto
 *   the face under its middle EXACTLY where it shows (each point of it straight down the view onto the face's plane - curves stay curves,
 *   that mapping is affine) and the body gets ONE `surfsketch` step (the Sketcher's own - static/body3d.js: at {o, x, n} on the face,
 *   project, boss / pocket / cut, a height) with the outline kept in the body (body.snap) - so the shape layer can go. The shape layer
 *   is hidden (its own undo step, before the body's). The raised / sunk part's face is then dragged like any face (pcfacepush.js -
 *   "drag it"); its height is in 🧊 Properties ▸ the step.
 * Pure (Node: scripts/test-ie328900.js): toFace (a canvas point -> the body's own space on a plane, through the 3D layer's view),
 * frameOn (the sketch plane's frame: X = the screen's right laid on the face), mapProfiles (a shape's profiles -> the face's frame). */
(function (root) {
  "use strict";
  const PB = () => root.PCBody || (typeof require === "function" ? require("./pcbody.js") : null);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  /** the scene's projection: sc = {quad, w, h (the 3D layer's picture), view, k, anchor}, it = the body {pos, rot, piv, scl}, a plane {p, n}
   *  in the body's own space, a canvas point -> the point of that plane under it, in the body's own space (orthographic: straight
   *  down the view) | null (the plane seen edge-on) */
  function toFace(sc, it, plane, pt) {
    const B = PB(), q = B.quadInv(sc.quad, sc.w, sc.h, pt), sx = (q[0] - sc.anchor[0]) / sc.k, sy = (sc.anchor[1] - q[1]) / sc.k;
    const R = B.rotM(sc.view), toW = (s) => [0, 1, 2].map((c) => R[0][c] * s[0] + R[1][c] * s[1] + R[2][c] * s[2]);   // R is a rotation: its inverse = its transpose
    const r = it.rot, M = r && (+r[0] || +r[1] || +r[2]) ? B.rotM({ pitch: r[0], yaw: r[1], roll: r[2] }) : [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    const k = B.sclOf(it), piv = (it.piv || [0, 0, 0]).map(Number), pos = (it.pos || [0, 0, 0]).map(Number);
    const inv = (w) => { const d = [w[0] - piv[0] - pos[0], w[1] - piv[1] - pos[1], w[2] - piv[2] - pos[2]]; return [0, 1, 2].map((c) => (M[0][c] * d[0] + M[1][c] * d[1] + M[2][c] * d[2]) / k + piv[c]); };
    const m0 = inv(toW([sx, sy, 0])), m1 = inv(toW([sx, sy, 1])), dm = sub(m1, m0), dn = dot(plane.n, dm);
    if (Math.abs(dn) < 1e-9) return null;
    const t = dot(plane.n, sub(plane.p, m0)) / dn; return [m0[0] + dm[0] * t, m0[1] + dm[1] * t, m0[2] + dm[2] * t];
  }
  /** the sketch plane at o on the face: n its outward normal, X = the screen's right laid on the face (so the drawing keeps its way) */
  function frameOn(sc, it, plane, o, ptCanvas) {
    const a = toFace(sc, it, plane, ptCanvas), b = toFace(sc, it, plane, [ptCanvas[0] + 10, ptCanvas[1]]), n = unit(plane.n);
    let X = a && b ? sub(b, a) : [1, 0, 0]; X = sub(X, n.map((v) => v * dot(X, n)));
    if (Math.hypot(...X) < 1e-9) { X = Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]; X = sub(X, n.map((v) => v * dot(X, n))); }
    X = unit(X); return { o: o.map((v) => Math.round(v * 1e5) / 1e5), x: X.map((v) => Math.round(v * 1e6) / 1e6), n: n.map((v) => Math.round(v * 1e6) / 1e6), Y: cross(n, X) };
  }
  /** a shape's profiles (pcbodyshape sketchOf: px from its box's bottom-left, y up) -> the same in the sketch plane's frame (the body's
   *  units): f(canvas point) = the plane point; box = the shape's box on the canvas */
  function mapProfiles(profiles, box, f, frame) {
    const uv = (p) => { const m = f([box.x + p[0], box.y + box.h - p[1]]); if (!m) throw new Error("the face is seen edge-on - turn the view"); const d = sub(m, frame.o); return [Math.round(dot(d, frame.x) * 1e4) / 1e4, Math.round(dot(d, frame.Y) * 1e4) / 1e4]; };
    // lines and curves map exactly (the mapping is affine); an arc / a circle would not stay round on a slanted face - it goes as short
    // lines (2 px apart on the canvas)
    const BDm = root.Body3D || (typeof require === "function" ? require("../../static/body3d.js") : null);
    const seg1 = (g) => {
      if (g.k === "B") return [{ k: "B", a: uv(g.a), c1: uv(g.c1), c2: uv(g.c2), b: uv(g.b) }];
      if ((g.k === "A" || g.k === "C") && BDm && BDm.segPts) { const P = BDm.segPts(g, 2).map(uv), out = []; for (let i = 1; i < P.length; i++) out.push({ k: "L", a: P[i - 1], b: P[i] }); return out; }
      return [{ k: "L", a: uv(g.a), b: uv(g.b) }];
    };
    const segs = (list) => [].concat(...(list || []).map(seg1));
    const area = (segs) => { let s = 0; for (const g of segs) s += g.a[0] * g.b[1] - g.b[0] * g.a[1]; return Math.abs(s / 2); };
    return (profiles || []).map((pr) => { const outer = segs(pr.outer), holes = (pr.holes || []).map(segs); return { outer, holes, area: area(outer) - holes.reduce((s, h) => s + area(h), 0) }; });
  }
  const USES = { boss: "⬆ Raise it (a boss)…", pocket: "⬇ Sink it (a pocket)…", cut: "⌧ Cut through" };
  const api = { toFace, frameOn, mapProfiles, USES };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }

  function install(E) {
    const { S } = E, say = E.say || (() => {});
    if (!E.body || !E.ui || !E.ui.addCmd || !PB() || !root.Body3D) return;
    const B = PB(), BD = root.Body3D, clone = (v) => JSON.parse(JSON.stringify(v));
    const isSc = (L) => !!(L && E.body.isScene && E.body.isScene(L));
    const drawn = (L) => !!(L && ((L.type === "shape" && L.shape) || (L.type === "text" && L.text)) && E.bodyShape && E.bodyShape.sketchOf);
    /** the shape picked now, its outline, and the face of a 3D layer UNDER it (the topmost one below it whose body is under its middle) */
    function target() {
      const A = E.layer(); if (!drawn(A)) return { why: "pick a shape (or a text) drawn over a 3D layer's body" };
      const sk = E.bodyShape.sketchOf(A); if (!sk || !sk.shapeProfiles || !sk.shapeProfiles.length) return { why: "the shape has no closed outline" };
      const bx = sk.box, mid = [bx.x + bx.w / 2, bx.y + bx.h / 2], ia = S.layers.indexOf(A);
      for (let i = ia - 1; i >= 0; i--) {
        const L = S.layers[i]; if (!isSc(L) || L.visible === false || !E.facePush) continue;
        const f = E.facePush.faceUnder(L, mid); if (f) return { A, sk, L, f, mid };
      }
      return { why: "no 3D layer's body is under the shape's middle (the 3D layer must be below the shape)" };
    }
    const scOf = (L) => { const sm = L.smart, X = sm.scene3d; return { quad: sm.t.quad, w: sm.w, h: sm.h, view: X.view, k: X.k || 2, anchor: X.anchor || [sm.w / 2, sm.h / 2] }; };
    /** lay the shape onto the face: one surfsketch step (use boss / pocket / cut, height) on the body; the shape hidden first */
    function apply(use, height) {
      const T = target(); if (T.why) { say("🧊 " + T.why); return false; }
      const { A, sk, L, f, mid } = T, b = f.b, sc = scOf(L), it = { pos: b.pos, rot: b.rot, piv: b.piv, scl: b.scl }, plane = { p: f.hit.p, n: f.hit.n };
      const o = toFace(sc, it, plane, mid); if (!o) { say("🧊 the face is seen edge-on - turn the view first"); return false; }
      const fr = frameOn(sc, it, plane, o, mid); let prof;
      try { prof = mapProfiles(sk.shapeProfiles, sk.box, (pt) => toFace(sc, it, plane, pt), fr); } catch (e) { say("🧊 " + e.message); return false; }
      const sid = "face_" + Date.now().toString(36), X2 = clone(L.smart.scene3d), bb = X2.bodies.find((x) => x.id === b.id); if (!bb) return false;
      bb.snap = Object.assign({}, bb.snap, { [sid]: { from: "shape", shapeProfiles: prof, shapeAxes: {}, box: { x: 0, y: 0, w: 0, h: 0 }, name: A.name } });
      const ft = BD.normFeature({ type: "surfsketch", name: { boss: "Boss", pocket: "Pocket", cut: "Cut" }[use] + " " + A.name, sketch: sid, at: { o: fr.o, x: fr.x, n: fr.n }, how: "project", use, height: String(height || 10) });
      if (!ft) return false;
      bb.features = (bb.features || []).concat([ft]); X2.active = b.id;
      E.setLayer(A, "🧊 the shape onto the face", (x) => { x.visible = false; });
      const iL = S.layers.indexOf(L); if (iL >= 0) E.setActive(iL);
      E.body.redraw(L, X2, { boss: "⬆ raise a shape on a face", pocket: "⬇ sink a shape into a face", cut: "⌧ cut a shape through" }[use]);
      say(`🧊 "${A.name}" ${{ boss: "raised " + height, pocket: "sunk " + height, cut: "cut through" }[use]} on ${b.name || "the body"}'s face - the shape layer is hidden (its outline is kept in the body); drag the new face with the Move tool to change it, or its step in 🧊 Properties; Ctrl+Z twice = back`);
      return true;
    }
    function ask(use) {
      const T = target(); if (T.why) { say("🧊 " + T.why); return; }
      if (use === "cut") { apply("cut", 0); return; }
      const last = +(E.store && E.store.get ? E.store.get("facesk." + use, 10) : 10) || 10;
      E.ui.dialog(use === "boss" ? "⬆ Raise it on the face" : "⬇ Sink it into the face", `<label>${use === "boss" ? "Height" : "Depth"} <input type="number" id="pcFaceSkH" min="0.01" step="0.5" value="${last}" style="width:80px"></label> <span style="color:var(--pc-dim)">(the body's units)</span>`, (d) => {
        const v = +d.querySelector("#pcFaceSkH").value; if (!(v > 0)) return false;
        if (E.store && E.store.set) E.store.set("facesk." + use, v);
        apply(use, v);
      }, { okLabel: use === "boss" ? "⬆ Raise" : "⬇ Sink" });
    }
    const ok = () => !!S.w && !target().why;
    const ids = Object.keys(USES).map((u) => E.ui.addCmd("facesk." + u, USES[u], "", () => ask(u), { enabled: ok }));
    E.ui.stageCtxItems = (E.ui.stageCtxItems || []).concat([{ label: "🧊 On the face below", items: ids }]);
    E.faceSketch = { target, apply, ask };
  }
  api.install = install;
  root.PCFaceSketch = api;
})(typeof window !== "undefined" ? window : globalThis);
