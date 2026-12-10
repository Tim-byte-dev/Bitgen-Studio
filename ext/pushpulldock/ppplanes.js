/* bitGen Studio — ext/pushpulldock/ppplanes.js (3.299.0): ▱ CONSTRUCTION PLANES FROM A SOLID in the 📏 Sketcher (window.PPPlanes /
 * require()) - FUSION-GAP item 3b, first half. Tim (10 Dec): "continue with the ai finish and then start sketcher items".
 *
 * The engine's own `plane` step (static/body3d.js planeOf - 3.149.0, until now only in the image editor's 🧊 bar) on the Sketcher's
 * solids: a plane that BELONGS to the solid - a step in its timeline (moved / turned with the solid, changed again from the timeline). It is made from where the picked face IS (a point + its normal): when an earlier step later
 * moves that face, the plane keeps its place (it is not linked to the face - the engine finds faces by points).
 *
 *   ◇ Pick ▸ ▢ Faces ▸ ▱ Plane    one face: Offset from it (a distance - its arrow on the canvas), or At an angle (turned round an
 *                                  axis lying in the face, through the picked point); two parallel faces: Midway between them
 *   ◇ Pick ▸ • Corners ▸ ▱ Plane  three corners: Through 3 points (⇅ Flip turns it over)
 *   ✓ OK = a "▱ Plane n" step at the timeline's marker (changed again from the timeline; suppress / delete as any step).
 *   The view draws each one (a violet square, dashed rim; the sketch plane's one orange); the objects panel's Construction ▸ Planes
 *   lists them as "▱ Plane n · Solid": a click makes it the SKETCH PLANE (✏ Line / ▭ / ◯ / ⬠ draw in it), ⊥ looks straight at it.
 *   ⇋ Mirror offers "Across: ▱ Plane n" (the engine's mirror axis "plane").
 *
 * Pure (Node: scripts/test-pp329900.js): HOWS, worldPlane(so, pl), solidPlanes(M, B3, spanOf), draft(kind, picks, span, nice),
 *   hingeOpts(fr, n, axisOpts), label(f, fmt), mirrorOpts(so, before).
 */
(function (root) {
  "use strict";
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = (v) => { const L = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / L, v[1] / L, v[2] / L]; };
  const HOWS = { offset: "Offset", angle: "At an angle", mid: "Midway", three: "Through 3 points" };
  const VEC = { x: [1, 0, 0], "-x": [-1, 0, 0], y: [0, 1, 0], "-y": [0, -1, 0], z: [0, 0, 1], "-z": [0, 0, -1] };
  /** a plane in the solid's own space {o, n} -> the world's {o, n} (fr = {o, R: [u, w, n], s}: world = o + s (q0 R0 + q1 R1 + q2 R2)) */
  function worldPlane(so, pl) {
    const fr = so.fr, q = pl.o, n = pl.n;
    const o = [0, 1, 2].map((i) => fr.o[i] + fr.s * (q[0] * fr.R[0][i] + q[1] * fr.R[1][i] + q[2] * fr.R[2][i]));
    return { o, n: unit([0, 1, 2].map((i) => n[0] * fr.R[0][i] + n[1] * fr.R[1][i] + n[2] * fr.R[2][i])) };
  }
  /** every solid's ▱ planes that are built now (before its timeline marker, not suppressed) in the world:
      [{sid, fid, name, solid, o, n, size (half the side, world units)}] - a plane that cannot be worked out is left out */
  function solidPlanes(M, B3, spanOf) {
    const out = [];
    ((M && M.solids) || []).forEach((so) => {
      const fs = (so.body && so.body.features) || [], roll = B3.rollOf ? B3.rollOf(so.body) : fs.length;
      let values = {}; try { const own = so.body.params || [], names = new Set(own.map((p) => p.name)); values = (B3.resolveParams(((M && M.params) || []).filter((p) => !names.has(p.name)).concat(own)) || {}).values || {}; } catch (e) { values = {}; }   // 3.303.0: + the model's ƒx table
      const half = Math.max(1e-3, (spanOf ? spanOf(so) : 100) * 0.6 * (so.fr && so.fr.s ? so.fr.s : 0.001));
      fs.slice(0, roll).forEach((f) => {
        if (f.type !== "plane" || f.off) return;
        let pl = null; try { pl = B3.planeOf(f, values); } catch (e) { pl = null; }
        if (!pl) return;
        const w = worldPlane(so, pl);
        out.push({ sid: so.id, fid: f.id, name: f.name || "Plane", solid: so.name || "Solid", o: w.o, n: w.n, size: half });
      });
    });
    return out;
  }
  /** the panel's first values from the picks (each {ref: {p, n}} in the solid's space): faces - two parallel = midway, else offset
      from the last one; corners - three = through them; else null */
  function draft(kind, picks, span, nice) {
    const P = picks || [], nz = nice || ((x) => x);
    if (kind === "vertex") {
      if (P.length !== 3) return null;
      return { how: "three", pts: P.map((x) => x.ref.p.slice()) };
    }
    if (!P.length) return null;
    const a = P[P.length - 1].ref, b = P.length >= 2 ? P[P.length - 2].ref : null;
    if (b && Math.abs(dot(unit(a.n), unit(b.n))) > 0.9999) return { how: "mid", ref: { p: b.p.slice(), n: b.n.slice() }, ref2: { p: a.p.slice(), n: a.n.slice() } };
    return { how: "offset", ref: { p: a.p.slice(), n: a.n.slice() }, dist: String(nz((span || 100) * 0.25)), angle: "45" };
  }
  /** the axes a plane at an angle can turn round: the solid's axes (as the world's, axisOpts) that lie in the face (⟂ n) */
  function hingeOpts(fr, n, axisOpts) {
    const u = unit(n);
    return (axisOpts ? axisOpts(fr) : Object.keys(VEC).map((k) => [k, k])).filter(([k]) => Math.abs(dot(VEC[k], u)) < 0.2);
  }
  /** the timeline's words for a plane step */
  function label(f, fmt) {
    const F = fmt || ((x) => x + " mm"), nm = "▱ " + (f.name || "Plane");
    if (f.how === "angle") return nm + " - at " + f.angle + "°";
    if (f.how === "mid") return nm + " - midway";
    if (f.how === "three") return nm + " - through 3 points";
    return nm + " - " + F(f.dist) + " off";
  }
  /** ⇋ Mirror's extra choices: [["plane", fid, "▱ name"]] of the solid's planes built before `before` (a feature id; null = all) */
  function mirrorOpts(so, before) {
    const fs = (so && so.body && so.body.features) || [], end = before ? fs.findIndex((x) => x.id === before) : -1;
    return (end >= 0 ? fs.slice(0, end) : fs).filter((x) => x.type === "plane" && !x.off).map((x) => ["plane", x.id, "▱ " + (x.name || "Plane")]);
  }
  const pure = { HOWS, VEC, worldPlane, solidPlanes, draft, hingeOpts, label, mirrorOpts };
  const doc = root.document;
  if (!doc || !doc.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  /* ================================ the browser ================================ */
  const S = () => root.PPSolid, B3 = () => root.Body3D, H = () => root.H3PushPull;
  const el = (tag, cls, txt) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const msg = (t) => { try { H().msg(t); } catch (e) { /* not booted */ } };
  const model = () => { const h = H(); return h && h.state ? h.state.M : null; };
  const solidOf = (sid) => ((model() || {}).solids || []).find((s) => s.id === sid) || null;
  /** ▱ Plane from the ◇ picks (ppbrep): kind face | vertex */
  function start(so, kind, picks) {
    const st = S(); if (!st || !so) return null;
    const d = draft(kind, picks, st.spanOf ? st.spanOf(so) : 100, st.nice);
    if (!d) { msg(kind === "vertex" ? "▱ pick exactly 3 corners for a plane through them" : "▱ pick a face first"); return null; }
    if (d.ref) { const h = hingeOpts(so.fr, d.ref.n, root.PPFeat && root.PPFeat.axisOpts)[0]; d.hingeKey = h ? h[0] : "x"; d.hinge = { p: d.ref.p.slice(), d: VEC[d.hingeKey].slice() }; }
    return st.startPick(so.id, "plane", d);
  }
  /** the panel (ppfeat.fields -> here for T = plane): f = {d, so, lenIn, selIn, row, b, set, paint} */
  function fields(f) {
    const { d, so, lenIn, row } = f, set = (k, v, again) => { f.set(k, v); if (again) f.paint(); };
    const ok = Object.keys(HOWS).filter((k) => (k === "mid" ? !!d.ref2 : k === "three" ? Array.isArray(d.pts) && d.pts.length === 3 : !!d.ref));
    if (ok.length > 1) {
      const s = el("select"); s.dataset.k = "how"; ok.forEach((k) => { const o = el("option", "", HOWS[k]); o.value = k; o.selected = d.how === k; s.appendChild(o); });
      s.onchange = () => set("how", s.value, true); row("How", s, "where the plane goes");
    } else f.b.appendChild(el("div", "sw", "▱ " + HOWS[d.how]));
    if (d.how === "offset") lenIn("Offset", "dist", "how far from the face, along its normal (a minus = into the solid)");
    if (d.how === "angle") {
      const a = el("input"); a.type = "number"; a.step = "5"; a.value = d.angle; a.dataset.k = "angle";
      a.onchange = () => { const v = parseFloat(a.value); if (!Number.isFinite(v) || Math.abs(v) > 360) { a.value = d.angle; return; } set("angle", String(v), true); };
      row("Angle °", a, "turned from the face round the axis below (right-hand round it)");
      const h = el("select"); h.dataset.k = "hinge";
      hingeOpts(so.fr, d.ref.n, root.PPFeat && root.PPFeat.axisOpts).forEach(([k, lab]) => { const o = el("option", "", lab); o.value = k; o.selected = (d.hingeKey || "") === k; h.appendChild(o); });
      h.onchange = () => { d.hingeKey = h.value; set("hinge", { p: d.ref.p.slice(), d: VEC[h.value].slice() }, true); };
      row("Round", h, "the axis it turns round - lying in the face, through the point you picked");
    }
    if (d.how === "mid") f.b.appendChild(el("div", "sw", "half way between the two picked faces"));
    if (d.how === "three") {
      const fl = el("button", "ghost", "⇅ Flip"); fl.type = "button"; fl.title = "Turn the plane over (its other side faces out)";
      fl.onclick = () => { const p = d.pts.slice(); set("pts", [p[0], p[2], p[1]], true); };
      row("Facing", fl, "which side of the plane is its front");
    }
    f.b.appendChild(el("div", "sw", "✓ OK: a ▱ step in the timeline - in Construction ▸ Planes (click = draw in it), ⇋ Mirror across it"));
    return true;
  }
  /** the open session's arrow (ppsolid handles): an offset plane's distance, from the picked point along the face's normal */
  function handles(f, toW) {
    if (!f || f.type !== "plane" || (f.how || "offset") !== "offset" || !f.ref) return null;
    const v = parseFloat(f.dist); if (!Number.isFinite(v)) return [];
    const n = unit(f.ref.n), p = f.ref.p;
    return [{ kind: "arrow", k: "dist", v, word: "Offset", at: (x) => toW([0, 1, 2].map((i) => p[i] + n[i] * x)) }];
  }
  /** the planes as rows for the objects panel's Construction ▸ Planes (ppoutline) */
  function rows(M, SP) {
    const st = S(); if (!st || !B3()) return [];
    return solidPlanes(M, B3(), st.spanOf).map((P) => ({ key: "splane:" + P.sid + "/" + P.fid, label: P.name + " · " + P.solid, icon: "▱", splane: { sid: P.sid, fid: P.fid },
      on: !!(SP && root.PPCons && root.PPCons.samePlane({ n: P.n, p: P.o }, SP.n, SP.p)) }));
  }
  /** a solid's plane made the sketch plane (look = ⊥ straight at it too) */
  function use(ref, look) {
    const M = model(), st = S(); if (!M || !st || !B3() || !root.PPSketchPlane) return false;
    const P = solidPlanes(M, B3(), st.spanOf).find((x) => x.sid === ref.sid && x.fid === ref.fid);
    if (!P) { msg("▱ that plane is not built now (suppressed, or past the timeline's marker)"); return false; }
    root.PPSketchPlane.set(P.n, P.o, P.name, P.size);
    if (look && root.PPSketchPlane.lookAt) root.PPSketchPlane.lookAt();
    paint(true); msg("✎ " + P.name + " (" + P.solid + ") is the sketch plane - ✏ Line / ▭ Rectangle / ◯ Circle / ⬠ Polygon draw in it · ⊥ Look at");
    return true;
  }

  /* ---------------- the view: each solid's planes (violet), the open ▱ panel's draft (orange, dashed) */
  let grp = null, sig = "";
  function paint(force) {
    const h = H(), V = h && h.state ? h.state.V : null, M = model(), st = S(); if (!V || !V.T || !V.scene || !st || !B3()) return;
    const sess = st.sess ? st.sess() : null, SP = root.PPSketchPlane && root.PPSketchPlane.get ? root.PPSketchPlane.get() : null;
    const list = M ? solidPlanes(M, B3(), st.spanOf) : [];
    let dr = null;
    if (sess && sess.type === "plane" && sess.mode === "add") {
      const so = solidOf(sess.sid);
      try { const f = B3().normFeature(Object.assign({ type: "plane" }, sess.d)), pl = B3().planeOf(f, {}); if (so) dr = Object.assign(worldPlane(so, pl), { size: Math.max(1e-3, (st.spanOf ? st.spanOf(so) : 100) * 0.6 * so.fr.s) }); } catch (e) { dr = null; }
    }
    const key = JSON.stringify([list.map((P) => [P.o, P.n, P.size].flat().map((x) => Math.round(x * 1e5))), dr && [dr.o, dr.n].flat().map((x) => Math.round(x * 1e5)), SP && [SP.n, SP.p]]);
    if (!force && key === sig && grp && grp.parent) return; sig = key;
    const T = V.T;
    if (!grp || !grp.parent) { grp = new T.Group(); grp.name = "pp-solid-planes"; V.scene.add(grp); V.hideOnShot = (V.hideOnShot || []).concat([grp]); }
    while (grp.children.length) { const c = grp.children.pop(); if (c.geometry) c.geometry.dispose(); if (c.material) c.material.dispose(); }
    const square = (P, col, op) => {
      const B = root.PPSketchPlane && root.PPSketchPlane.basis ? root.PPSketchPlane.basis(P.n) : null; if (!B) return;
      const s = P.size, o = P.o, Q = (a, b) => new T.Vector3(o[0] + B.u[0] * a + B.v[0] * b, o[1] + B.u[1] * a + B.v[1] * b, o[2] + B.u[2] * a + B.v[2] * b);
      const m = new T.Mesh(new T.BufferGeometry().setFromPoints([Q(-s, -s), Q(s, -s), Q(s, s), Q(-s, -s), Q(s, s), Q(-s, s)]), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: op, side: T.DoubleSide, depthWrite: false }));
      m.raycast = () => {}; m.renderOrder = 8; grp.add(m);
      const ln = new T.LineSegments(new T.BufferGeometry().setFromPoints([Q(-s, -s), Q(s, -s), Q(s, -s), Q(s, s), Q(s, s), Q(-s, s), Q(-s, s), Q(-s, -s)]), new T.LineDashedMaterial({ color: col, dashSize: s / 10, gapSize: s / 16 }));
      ln.computeLineDistances(); ln.raycast = () => {}; grp.add(ln);
    };
    list.forEach((P) => square(P, SP && root.PPCons && root.PPCons.samePlane({ n: P.n, p: P.o }, SP.n, SP.p) ? 0xf59e2c : 0x9b7bd8, 0.07));
    if (dr) square(dr, 0xf59e2c, 0.12);
    if (V.draw) V.draw();
  }
  // follow the model: repainted when a plane moves (an earlier step changed, undo, the marker) - cheap, keyed
  root.setInterval(() => { try { paint(false); } catch (e) { /* not booted */ } }, 350);

  root.PPPlanes = Object.assign({}, pure, { start, fields, handles, rows, use, paint });
})(typeof window !== "undefined" ? window : globalThis);
