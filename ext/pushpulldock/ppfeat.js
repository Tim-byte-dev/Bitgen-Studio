/* bitGen Studio — ext/pushpulldock/ppfeat.js (3.175.0): ⊙ HOLE, ⊞ PATTERN, ⇋ MIRROR in the 📏 Sketcher (window.PPFeat / require()) -
 * FUSION-GAP item 3, first half: the engine's own steps (static/body3d.js hole / pattern / mirror, built by OpenCascade) offered on
 * the Sketcher's solids, each a panel with a live preview, at the timeline's marker, changed again from the timeline.
 *
 * ⊙ Hole (◇ Pick ▸ ▢ Faces ▸ ⊙ Hole): a hole at every picked point - simple / counterbore / countersink, a depth or right through,
 *   a flat or a drill-point bottom.
 * ⇋ Mirror (◇ Pick ▸ ▢ Faces ▸ ⇋ Mirror, or the solid's panel): the solid (or one of its steps) mirrored across the picked face, or
 *   across a plane facing X / Y / Z through a point.
 * ⊞ Pattern (the solid's panel): copies of the solid (or one of its steps) in a row / a grid, or round an axis.
 * Directions are offered as the WORLD's axes (→ +X …) and kept as the solid's own (its features live in its space).
 *
 * Pure (Node: scripts/test-pp317500.js): axisOpts, boxOf, MATERIAL.
 */
(function (root) {
  "use strict";
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const W = [["x", "+X"], ["-x", "−X"], ["y", "+Y"], ["-y", "−Y"], ["z", "+Z (up)"], ["-z", "−Z (down)"]];
  const VEC = { x: [1, 0, 0], "-x": [-1, 0, 0], y: [0, 1, 0], "-y": [0, -1, 0], z: [0, 0, 1], "-z": [0, 0, -1] };
  /** the world's axes as the solid's own (fr.R rows = its axes in the world): [[its key, the world's label]] - each world axis mapped to
      the solid axis nearest it (a solid drawn on a wall has its axes turned) */
  function axisOpts(fr) {
    const out = [], seen = new Set();
    for (const [wk, label] of W) {
      const w = VEC[wk], c = [0, 1, 2].map((i) => dot(fr.R[i], w)), i = [0, 1, 2].reduce((b, k) => (Math.abs(c[k]) > Math.abs(c[b]) ? k : b), 0);
      const key = (c[i] < 0 ? "-" : "") + "xyz"[i]; if (seen.has(key)) continue; seen.add(key); out.push([key, label]);
    }
    return out;
  }
  /** a mesh's box (its own mm) -> {min, max, c} | null */
  function boxOf(mesh) {
    const V = mesh && mesh.vertices; if (!V || !V.length) return null;
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i + 2 < V.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], V[i + k]); mx[k] = Math.max(mx[k], V[i + k]); }
    return { min: mn, max: mx, c: mn.map((v, k) => (v + mx[k]) / 2) };
  }
  /** the steps with material of their own (what a pattern / mirror can repeat) */
  const MATERIAL = ["extrude", "revolve", "loft", "sweep", "pushface", "facesweep", "combine", "hole", "offsetface", "pattern", "mirror"];
  const pure = { axisOpts, boxOf, MATERIAL };
  const doc = root.document;
  if (!doc || !doc.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  /* ================================ the browser ================================ */
  const S = () => root.PPSolid, el = (tag, cls, txt) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const r2 = (x) => Math.round(x * 100) / 100;
  /** the panel's starting values: pattern - three in a row along +X, a gap of the solid's width; mirror - across a plane facing X
      at its +X side; hole - from the picked points */
  function start(so, type, picks) {
    // its box from its faces in the model NOW (the mesh cache can hold a preview's - after an undo it held the 3 cubes of an undone pattern)
    const st = S(), M = root.H3PushPull && root.H3PushPull.state.M, pts = [];
    if (M) M.f.forEach((F) => { if (F.grp === so.gid) F.loops[0].forEach((i) => pts.push(...st.toLocal(so.fr, M.v[i]))); });
    const bx = boxOf({ vertices: pts }), span = bx ? Math.max(...bx.max.map((v, i) => v - bx.min[i])) : 100;
    const nice = st.nice || ((x) => x), xk = axisOpts(so.fr)[0][0];
    if (type === "pattern") {
      const k = xk.replace("-", ""), i = "xyz".indexOf(k), w = bx ? bx.max[i] - bx.min[i] : span;
      return st.startPick(so.id, "pattern", { of: "", kind: "rect", dir: xk, count: "3", spacing: String(r2(w * 1.5)), dir2: axisOpts(so.fr)[2][0], count2: "1", spacing2: String(r2(w * 1.5)), axis: axisOpts(so.fr)[4][0], angle: "360", center: bx ? [r2(bx.max[0] + w), r2(bx.c[1]), r2(bx.c[2])] : [0, 0, 0] });
    }
    if (type === "mirror") {
      const p = picks && picks[0];
      if (p) return st.startPick(so.id, "mirror", { of: "", axis: "face", n: p.ref.n, o: p.ref.p });
      const k = xk.replace("-", ""), i = "xyz".indexOf(k);
      return st.startPick(so.id, "mirror", { of: "", axis: k, n: VEC[k], o: bx ? [0, 1, 2].map((j) => r2(j === i ? bx.max[j] : 0)) : [0, 0, 0] });
    }
    if (type === "hole") return st.startPick(so.id, "hole", { pts: (picks || []).map((x) => ({ p: x.ref.p, n: x.ref.n })), kind: "simple", dia: String(nice(span * 0.08)), depth: String(nice(span * 0.3)), thru: false,
      cbDia: String(nice(span * 0.14)), cbDepth: String(nice(span * 0.05)), csDia: String(nice(span * 0.15)), csAngle: "90", tip: "flat" });
  }
  /** the open panel's fields (ppsolid paintSess) - f: {row, lenIn, numIn, selIn, chkIn, set, d, so} */
  function fields(T, f) {
    if (T === "plane") return !!(root.PPPlanes && root.PPPlanes.fields(f));   // 3.299.0: ▱ (ppplanes.js)
    if (T === "dimface") return !!(root.PPDrive && root.PPDrive.fields(f));   // 3.300.0: ↔ (ppdrive.js)
    const { d, so, lenIn, selIn, row } = f, set = (k, v, again) => { f.set(k, v); if (again) f.paint(); };
    const ofOpts = [["", "The whole solid"]].concat(((so && so.body.features) || []).filter((x) => MATERIAL.includes(x.type) && x.id !== (f.fid || "")).map((x) => [x.id, x.name]));
    const cnt = (label, k, title, min) => { const i = el("input"); i.type = "number"; i.step = "1"; i.min = String(min); i.value = d[k]; i.dataset.k = k; i.onchange = () => { const v = Math.round(parseFloat(i.value)); if (!(v >= min) || v > 400) { i.value = d[k]; return; } set(k, String(v), k === "count2"); }; row(label, i, title); };
    if (T === "hole") {
      f.b.appendChild(el("div", "sw", "⊙ " + (d.pts || []).length + " point" + ((d.pts || []).length === 1 ? "" : "s") + " - where you picked the face(s)"));
      selIn("Kind", "kind", [["simple", "Simple"], ["cbore", "Counterbore"], ["csink", "Countersink"]]);
      lenIn("Diameter", "dia");
      const th = el("input"); th.type = "checkbox"; th.checked = !!d.thru; th.dataset.k = "thru"; th.onchange = () => set("thru", th.checked, true); row("Right through", th, "all the way through the solid");
      if (!d.thru) { lenIn("Depth", "depth"); selIn("Bottom", "tip", [["flat", "Flat"], ["drill", "Drill point (118°)"]]); }
      if (d.kind === "cbore") { lenIn("Bore ⌀", "cbDia", "the wider bore at the top (a bolt head sits in it)"); lenIn("Bore depth", "cbDepth"); }
      if (d.kind === "csink") { lenIn("Sink ⌀", "csDia", "the cone's top diameter (a countersunk screw's head)"); const a = el("input"); a.type = "number"; a.step = "1"; a.value = d.csAngle; a.dataset.k = "csAngle"; a.onchange = () => { const v = parseFloat(a.value); if (!(v > 0 && v < 180)) { a.value = d.csAngle; return; } set("csAngle", String(v)); }; row("Sink angle (°)", a); }
      return true;
    }
    if (T === "pattern") {
      selIn("Of", "of", ofOpts, "what is repeated: the whole solid, or one of its steps (its own material)");
      selIn("Kind", "kind", [["rect", "▦ In a row / grid"], ["circ", "◌ Round an axis"]]);
      const ax = axisOpts(so.fr);
      if (d.kind === "rect") { selIn("Direction", "dir", ax); cnt("Count", "count", "how many, the first included", 1); lenIn("Spacing", "spacing", "from one to the next (a minus = the other way)");
        selIn("Direction 2", "dir2", ax); cnt("Count 2", "count2", "1 = a single row", 1); if (+d.count2 > 1) lenIn("Spacing 2", "spacing2"); }
      else { selIn("Axis", "axis", ax, "the axis it turns round (through the Centre)"); cnt("Count", "count", "how many, the first included", 2);
        const a = el("input"); a.type = "number"; a.step = "15"; a.value = d.angle; a.dataset.k = "angle"; a.onchange = () => { const v = parseFloat(a.value); if (!Number.isFinite(v) || !v || Math.abs(v) > 360) { a.value = d.angle; return; } set("angle", String(v)); }; row("Angle (°)", a, "360 = evenly all the way round");
        ["X", "Y", "Z"].forEach((L, i) => { const c = el("input"); c.type = "number"; c.step = "10"; c.value = (d.center || [0, 0, 0])[i]; c.dataset.k = "center" + L; c.onchange = () => { const v = parseFloat(c.value); if (!Number.isFinite(v)) { c.value = d.center[i]; return; } const cc = (d.center || [0, 0, 0]).slice(); cc[i] = v; set("center", cc); }; row("Centre " + L + " (mm)", c, "the axis passes here (the solid's own millimetres)"); }); }
      return true;
    }
    if (T === "mirror") {
      selIn("Of", "of", ofOpts, "what is mirrored: the whole solid, or one of its steps");
      const opts = [["x", "A plane facing X"], ["y", "A plane facing Y"], ["z", "A plane facing Z"]].concat(d.axis === "face" ? [["face", "The picked face"]] : []);
      const pls = root.PPPlanes ? root.PPPlanes.mirrorOpts(so, f.fid || null) : [];   // 3.299.0: across a ▱ plane of the solid
      if (pls.length) {
        const s = el("select"); s.dataset.k = "axis";
        opts.concat(pls.map(([, id, lab]) => ["plane:" + id, lab])).forEach(([v, lab]) => { const o = el("option", "", lab); o.value = v; o.selected = (d.axis === "plane" ? "plane:" + d.planeId : d.axis) === v; s.appendChild(o); });
        s.onchange = () => { if (s.value.indexOf("plane:") === 0) { f.set("planeId", s.value.slice(6)); set("axis", "plane", true); } else set("axis", s.value, true); };
        row("Across", s);
      } else selIn("Across", "axis", opts);
      if (d.axis !== "face" && d.axis !== "plane") { const i = "xyz".indexOf(d.axis), c = el("input"); c.type = "number"; c.step = "10"; c.value = (d.o || [0, 0, 0])[i]; c.dataset.k = "at"; c.onchange = () => { const v = parseFloat(c.value); if (!Number.isFinite(v)) { c.value = d.o[i]; return; } const o = [0, 0, 0]; o[i] = v; set("o", o); }; row("At (mm)", c, "where the plane is along its axis (the solid's own millimetres)"); }
      return true;
    }
    return false;
  }
  /** the solid's panel buttons (ppsolid paint: the action row) */
  function panel(bb, so) {
    const ab = (txt, title, fn) => { const x = el("button", "ghost", txt); x.type = "button"; x.title = title; x.dataset.feat = txt.slice(2).toLowerCase(); x.onclick = fn; bb.appendChild(x); };
    ab("⊞ Pattern", "Copies of the solid (or one of its steps) in a row / a grid, or round an axis", () => start(so, "pattern"));
    ab("⇋ Mirror", "The solid (or one of its steps) mirrored across a plane facing X / Y / Z - or pick a face (◇ Pick ▸ Faces ▸ ⇋ Mirror)", () => start(so, "mirror"));
  }
  root.PPFeat = Object.assign({}, pure, { start, fields, panel });
})(typeof window !== "undefined" ? window : globalThis);
