/* bitGen Studio — ext/pushpulldock/ppsection.js (3.164.0): ✂ THE SECTION SLIDER on the right of the 📏 Sketcher's view
 * (window.PPSection / require()).
 *
 * Tim (verbatim): "add a collapsible slider to the right of the docker - this slider will act like the slicer preview in bambu
 * labs studio allowing user to create section views , the model will be able to orbit and the section will be shown
 * automatically" - asked: one way or a box? "i think both ways would be ideal".
 *
 *   ⇕ One way  two handles on one direction (Z = height, X, Y, or ◪ square to a picked face): the top handle cuts away what is
 *              above it, the bottom one what is below; drag the band between them to move both
 *   ⬚ Box      a pair of handles for each of X, Y and Z - the model cut down to a box
 * The cut is a VIEW (the model is not changed): orbit, zoom and pan as usual and it follows. A CLOSED solid or group shows its
 * cut faces filled (stencil caps, the theme's colour), every face gets a dark section outline, what is cut away cannot be
 * clicked or snapped to (ppview kept()). The handles snap to the model's levels - the heights (positions) of its flat faces
 * square to the direction (floors, a solid's top, a step) - within 6 px; Shift = free; ↑ / ↓ on a focused handle = the next
 * level; double-click a handle = back to its end. ↺ puts the whole model back; ■ fills or not. » folds the panel to a tab
 * (the cut stays - the tab shows ✂ in orange while it cuts).
 *
 * 3.180.0 (Tim: "add cap top, cap bottom, cap both dropdown - slider to cut works"): ■ is a dropdown - Caps: ■ Both /
 *   ▀ Top (the cut from above: the top handle, each box's high side) / ▄ Bottom (the low handles) / ☐ None. The same choice
 *   shows in a 🧊 solid's panel while the section cuts (ppsolid.js -> capsRow).
 * Pure (Node: scripts/test-pp316400.js): AXES, extentAlong, levelsAlong, snapTo, planesFor, sliceTris, closedSets, stepLevel,
 *   CAPS, capsOf (true / false / a word -> "both" | "top" | "bottom" | "none"), capped(caps, side).
 */
(function (root) {
  "use strict";
  const AXES = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  /** [min, max] of the model's points along a direction (null when it has none) */
  function extentAlong(pts, dir) {
    let lo = Infinity, hi = -Infinity;
    for (const p of pts) { if (!p) continue; const d = dot(p, dir); if (d < lo) lo = d; if (d > hi) hi = d; }
    return lo <= hi ? [lo, hi] : null;
  }
  /** the levels along a direction: where the flat faces square to it sit (sorted, 0.1 mm apart at least) + the two ends */
  function levelsAlong(faces, dir, ext) {
    const L = [];
    for (const f of faces) { if (Math.abs(dot(f.n, dir)) > 0.9995) L.push(dot(f.p, dir)); }
    if (ext) L.push(ext[0], ext[1]);
    L.sort((a, b) => a - b);
    const out = []; for (const v of L) if (!out.length || v - out[out.length - 1] > 1e-4) out.push(v);
    return out.slice(0, 400);
  }
  /** a value pulled to the nearest level within tol */
  function snapTo(v, levels, tol) {
    let best = v, bd = tol;
    for (const l of levels) { const d = Math.abs(l - v); if (d <= bd) { bd = d; best = l; } }
    return best;
  }
  /** the next level above (+1) or below (-1) a value */
  function stepLevel(v, levels, sign) {
    if (sign > 0) { for (const l of levels) if (l > v + 1e-6) return l; return levels.length ? levels[levels.length - 1] : v; }
    for (let i = levels.length - 1; i >= 0; i--) if (levels[i] < v - 1e-6) return levels[i];
    return levels.length ? levels[0] : v;
  }
  /** the cutting planes {n, c} (kept where n·p + c ≥ 0) for the cuts [{dir, lo, hi}] - an end at (or past) the model's end cuts
   *  nothing; ext per cut = its [min, max] */
  /** 3.180.0: which cut faces are filled */
  const CAPS = [["both", "■ Both"], ["top", "▀ Top"], ["bottom", "▄ Bottom"], ["none", "☐ None"]];
  const capsOf = (v) => (v === true || v == null ? "both" : v === false ? "none" : CAPS.some((c) => c[0] === v) ? v : "both");
  const capped = (caps, side) => { const c = capsOf(caps); return c === "both" || (c === "top" && side === "hi") || (c === "bottom" && side === "lo"); };
  function planesFor(cuts) {
    const out = [];
    for (const k of cuts || []) {
      const d = k.dir, e = k.ext || [-Infinity, Infinity], eps = Math.max(1e-6, (e[1] - e[0]) * 1e-6);
      if (k.lo != null && k.lo > e[0] + eps) out.push({ n: d.slice(), c: -k.lo, at: k.lo, side: "lo", axis: k.axis });
      if (k.hi != null && k.hi < e[1] - eps) out.push({ n: d.map((x) => -x), c: k.hi, at: k.hi, side: "hi", axis: k.axis });
    }
    return out;
  }
  /** where a plane cuts triangles (a flat array x y z × 3 per triangle) - the section's line segments (flat x y z × 2) */
  function sliceTris(pos, n, c) {
    const out = [];
    for (let i = 0; i + 8 < pos.length; i += 9) {
      const P = [[pos[i], pos[i + 1], pos[i + 2]], [pos[i + 3], pos[i + 4], pos[i + 5]], [pos[i + 6], pos[i + 7], pos[i + 8]]];
      const s = P.map((p) => dot(n, p) + c);
      const pts = [];
      for (let k = 0; k < 3; k++) {
        const a = P[k], b = P[(k + 1) % 3], sa = s[k], sb = s[(k + 1) % 3];
        if ((sa > 0 && sb < 0) || (sa < 0 && sb > 0)) { const t = sa / (sa - sb); pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); }
        else if (sa === 0) pts.push(a);
      }
      if (pts.length >= 2) out.push(...pts[0], ...pts[1]);
    }
    return out;
  }
  /** the face sets that close up (every edge of the set used by exactly two of its faces) - those get filled cut faces:
   *  each group, and the faces in no group as one set. faces = [{id, grp, edges: [key …]}] -> [[id …] …] */
  function closedSets(faces) {
    const by = new Map();
    for (const f of faces) { const k = f.grp == null ? "_" : f.grp; (by.get(k) || by.set(k, []).get(k)).push(f); }
    const out = [];
    by.forEach((L) => {
      const use = new Map(); L.forEach((f) => f.edges.forEach((e) => use.set(e, (use.get(e) || 0) + 1)));
      if (L.length >= 4 && [...use.values()].every((n) => n === 2)) out.push(L.map((f) => f.id));
    });
    return out;
  }

  const pure = { AXES, extentAlong, levelsAlong, snapTo, stepLevel, planesFor, sliceTris, closedSets, CAPS, capsOf, capped };
  const doc = root.document;
  if (!doc || !doc.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  /* ================================ the panel (the browser) ================================ */
  const P = () => root.H3PushPull, ST = () => (P() ? P().state : null), G = () => root.PPGeo;
  const $ = (id) => doc.getElementById(id);
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } return null; };
  const SEC = { open: ls("h3.pp.section.open") === "1", mode: "one", axis: "z", one: { lo: null, hi: null }, box: { x: [null, null], y: [null, null], z: [null, null] }, caps: "both", face: null, V: null, cache: null, group: null, drag: null };
  const el = (tag, cls, txt) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const fmt = (v) => (G() && G().fmtLen ? G().fmtLen(v) : (+v).toFixed(3) + " m");

  function css() {
    if ($("ppSectionCss")) return;
    const s = doc.createElement("style"); s.id = "ppSectionCss";
    s.textContent = "#ppSection{position:absolute;right:8px;top:8px;bottom:8px;z-index:6;display:flex;flex-direction:column;gap:4px;background:var(--panel,#1f1c17);border:1px solid var(--line,#444);border-radius:6px;padding:5px;font-size:11px;box-shadow:0 4px 16px #0007;user-select:none;box-sizing:border-box}"
      + "#ppSection.fold{top:auto;bottom:auto;top:50%;transform:translateY(-50%);padding:4px 2px;cursor:pointer;writing-mode:vertical-rl;text-orientation:mixed;width:24px;align-items:center}#ppSection.fold.on{border-color:var(--tiger,#f59e2c);color:var(--tiger,#f59e2c)}"
      + "#ppSection .sh{display:flex;align-items:center;justify-content:space-between;gap:4px;font-weight:600;color:var(--tiger,#f59e2c)}#ppSection button{font-size:11px;padding:1px 5px;min-width:22px}"
      + "#ppSection .sm{display:flex;gap:2px}#ppSection .sm button{flex:1}#ppSection select.caps{font-size:11px;min-width:0;flex:1;max-width:100%}#ppSection button.on{background:var(--tiger,#f59e2c);color:#111;border-color:var(--tiger,#f59e2c)}"
      + "#ppSection .sr{flex:1;display:flex;gap:6px;justify-content:center;min-height:120px}#ppSection .rg{display:flex;flex-direction:column;align-items:center;gap:2px;width:30px}"
      + "#ppSection .tr{position:relative;flex:1;width:8px;border-radius:4px;background:var(--line,#444);cursor:pointer}#ppSection .bd{position:absolute;left:0;right:0;border-radius:4px;background:#2680eb;cursor:grab}"
      + "#ppSection .hd{position:absolute;left:-7px;width:22px;height:12px;margin-top:-6px;border-radius:3px;background:var(--tiger,#f59e2c);border:1px solid #0008;cursor:ns-resize;outline:none}#ppSection .hd:focus{box-shadow:0 0 0 2px #fff8}"
      + "#ppSection .lb{font-size:10px;color:var(--dim,#999);white-space:nowrap;text-align:center}#ppSection .ax{font-weight:600}#ppSection .vt{font-size:10px;text-align:center;color:var(--text,#ddd);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"
      + "#ppSection .tipv{position:absolute;right:22px;transform:translateY(-50%);background:var(--panel-2,#26221b);border:1px solid var(--tiger,#f59e2c);border-radius:3px;padding:0 4px;font-size:10px;white-space:nowrap;pointer-events:none}";
    doc.head.appendChild(s);
  }

  /* ---------------- the model's points / faces, cached per model */
  function model() {
    const st = ST(), V = SEC.V; if (!st || !V || !st.M) return null;
    const M = st.M;
    const ok = V.only ? [...V.only].join() : "", A = !V.only && st.A && st.A.built ? st.A : null, bd = A && A.built;   // 3.570.0: + the building
    if (SEC.cache && SEC.cache.M === M && SEC.cache.n === M.f.length && SEC.cache.only === ok && SEC.cache.bd === bd) return SEC.cache;
    const g = G(), hg = g.hiddenGroups ? g.hiddenGroups(M, null) : new Set(), gone = (x) => (g.isHidden ? g.isHidden(M, x, hg) : false);
    const faces = M.f.filter((F) => !gone(F) && !(V.only && !V.only.has(F.grp)));   // 3.167.0: 👁 isolated - only that solid is cut / measured
    const used = new Set(); faces.forEach((F) => F.loops.forEach((l) => l.forEach((i) => used.add(i)))); M.e.forEach((E) => { if (!gone(E) && !(V.only && !V.only.has(E.grp))) { used.add(E.a); used.add(E.b); } });
    const pts = [...used].map((i) => M.v[i]);
    const info = faces.map((F) => { const pl = g.facePlane(M, F); return { id: F.id, grp: F.grp, n: pl.n, p: pl.p, edges: F.loops.flatMap((l) => g.loopEdges(l).map(([a, b]) => g.edgeKey(a, b))) }; });
    const thin = new Set((M.solids || []).filter((x) => x.sheet).map((x) => x.gid)), closedIds = new Set(closedSets(thin.size ? info.filter((q) => !thin.has(q.grp)) : info).flat());   // 3.570.0: linings, seats and trims are skins: cut, not filled (one row of seats was, the others not)
    const all = [], shut = [];
    faces.forEach((F) => { let t; try { t = V.tri(F); } catch (e) { t = []; } const into = closedIds.has(F.id); t.forEach((tr) => tr.forEach((p) => { all.push(p[0], p[1], p[2]); if (into) shut.push(p[0], p[1], p[2]); })); });
    const lev = [], house = A ? buildingTris(A) : []; if (bd) bd.polys.forEach((pl) => { pl.rings[0].forEach((p) => pts.push(p)); if (/^(wall|room|roof|slab|op)$/.test((pl.tag || {}).ak) && !/skirt|cornice|frame|gutter|downpipe/.test((pl.tag || {}).part || "") && areaOf(pl.rings[0]) > 0.25) lev.push({ n: pl.n, p: pl.rings[0][0] }); });
    for (const v of house) all.push(v);
    SEC.cache = { M, n: M.f.length, only: ok, bd, pts, info, lev: info.concat(lev), all: new Float32Array(all), shut: new Float32Array(shut), house: house.length ? new Float32Array(house) : null };
    return SEC.cache;
  }
  const areaOf = (r) => { const v = [0, 0, 0]; r.forEach((a, i) => { const b = r[(i + 1) % r.length]; v[0] += a[1] * b[2] - a[2] * b[1]; v[1] += a[2] * b[0] - a[0] * b[2]; v[2] += a[0] * b[1] - a[1] * b[0]; }); return Math.hypot(v[0], v[1], v[2]) / 2; };
  /** 3.570.0: the building's closed bodies as triangles (walls, doors, frames, roof, slabs …). A room's floor and ceiling are sheets: cut, but nothing to fill */
  function buildingTris(A) {
    const out = []; (A.meshes || []).forEach((m) => { if (!m.visible || m.userData.alpha < 1) return; const p = m.geometry.getAttribute("position").array, t2 = m.userData.t2; for (let i = 0; i < t2.length; i++) { const t = A.tags[t2[i]] || {}; if (t.ak === "room" && (t.part === "floor" || t.part === "ceil")) continue; for (let k = i * 9; k < i * 9 + 9; k++) out.push(p[k]); } }); return out;
  }
  /** the directions in use: one way = one, box = three */
  function dirs() {
    if (SEC.mode === "box") return ["x", "y", "z"].map((k) => ({ key: k, dir: AXES[k] }));
    if (SEC.axis === "face") return SEC.face ? [{ key: "face", dir: SEC.face.n }] : [];
    return [{ key: SEC.axis, dir: AXES[SEC.axis] }];
  }
  /** 3.556.0: nothing is cut (as nearly always) - then the model need not be measured at every step (a big one: 1 s each) */
  const uncut = () => (SEC.mode === "box" ? ["x", "y", "z"].every((k) => SEC.box[k][0] == null && SEC.box[k][1] == null) : SEC.one.lo == null && SEC.one.hi == null);
  function cuts() {
    const c = model(); if (!c) return [];
    return dirs().map((d) => {
      const ext = extentAlong(c.pts, d.dir) || [0, 0], r = SEC.mode === "box" ? SEC.box[d.key] : [SEC.one.lo, SEC.one.hi];
      return { axis: d.key, dir: d.dir, ext, lo: r[0], hi: r[1], levels: levelsAlong(c.lev, d.dir, ext) };
    });
  }
  const active = () => !uncut() && planesFor(cuts()).length > 0;

  /* ---------------- the cut in the view: clip planes, filled cut faces, outlines */
  function apply() {
    const V = SEC.V; if (!V) return;
    const T = V.T, list = uncut() ? [] : planesFor(cuts());
    const planes = list.map((q) => new T.Plane(new T.Vector3(q.n[0], q.n[1], q.n[2]), q.c));
    if (planes.length || V.clip) V.setClip(planes);
    if (SEC.group) { SEC.group.traverse((o) => { if (o.geometry && o.userData.own) o.geometry.dispose(); if (o.material) o.material.dispose(); }); V.scene.remove(SEC.group); SEC.group = null; }
    const c = planes.length ? model() : null;
    if (planes.length && c) {
      const g = new T.Group(); g.name = "pp-section"; SEC.group = g;
      /* 3.570.0: the building's cut faces. Looking into a cut wall one sees its other faces from behind: those are drawn in one plain dark tone, so that the wall is filled, as on an architect's section.
         (The solids' way - counting in the stencil - needs one closed body after another; a house has hundreds that touch.) */
      if (c.house && capsOf(SEC.caps) !== "none") { const hg = c.houseGeo || (c.houseGeo = (() => { const x = new T.BufferGeometry(); x.setAttribute("position", new T.BufferAttribute(c.house, 3)); return x; })()); const f = new T.Mesh(hg, new T.MeshBasicMaterial({ color: V.nightOn ? 0x15181b : 0x33383d, side: T.BackSide, clippingPlanes: planes, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); f.renderOrder = 1; f.raycast = () => {}; f.userData.house = true; g.add(f); }
      const accent = new T.Color(V.theme && V.theme.accent ? V.theme.accent : "#f59e2c");
      const shut = c.shut.length ? (c.shutGeo || (c.shutGeo = (() => { const x = new T.BufferGeometry(); x.setAttribute("position", new T.BufferAttribute(c.shut, 3)); return x; })())) : null;
      let size = 10; if (c.pts.length) { const e = ["x", "y", "z"].map((k) => extentAlong(c.pts, AXES[k])); size = Math.max(1, Math.hypot(...e.map((x) => x[1] - x[0]))) * 3; }
      planes.forEach((pl, i) => {
        const others = planes.filter((_, j) => j !== i);
        if (capped(SEC.caps, list[i].side) && shut) {
          // the stencil counts how many closed surfaces lie behind each pixel of the cut: back faces +1, front faces −1
          const base = { depthWrite: false, depthTest: false, colorWrite: false, stencilWrite: true, stencilFunc: T.AlwaysStencilFunc, clippingPlanes: [pl] };
          const back = new T.MeshBasicMaterial(Object.assign({}, base, { side: T.BackSide, stencilFail: T.IncrementWrapStencilOp, stencilZFail: T.IncrementWrapStencilOp, stencilZPass: T.IncrementWrapStencilOp }));
          const front = new T.MeshBasicMaterial(Object.assign({}, base, { side: T.FrontSide, stencilFail: T.DecrementWrapStencilOp, stencilZFail: T.DecrementWrapStencilOp, stencilZPass: T.DecrementWrapStencilOp }));
          const m0 = new T.Mesh(shut, back), m1 = new T.Mesh(shut, front); m0.renderOrder = m1.renderOrder = 20 + i * 3; g.add(m0); g.add(m1);
          const capM = new T.MeshStandardMaterial({ color: accent, roughness: 0.8, metalness: 0, side: T.DoubleSide, clippingPlanes: others, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
            stencilWrite: true, stencilRef: 0, stencilFunc: T.NotEqualStencilFunc, stencilFail: T.ReplaceStencilOp, stencilZFail: T.ReplaceStencilOp, stencilZPass: T.ReplaceStencilOp });
          const cap = new T.Mesh(new T.PlaneGeometry(size, size), capM); cap.userData.own = true; cap.userData.cap = true;
          const o = pl.coplanarPoint(new T.Vector3()); cap.position.copy(o); cap.lookAt(o.x - pl.normal.x, o.y - pl.normal.y, o.z - pl.normal.z);
          cap.renderOrder = 21 + i * 3; cap.onAfterRender = (r) => r.clearStencil(); g.add(cap);
        }
        const segs = sliceTris(c.all, [pl.normal.x, pl.normal.y, pl.normal.z], pl.constant);
        if (segs.length) {
          const lg = new T.BufferGeometry(); lg.setAttribute("position", new T.Float32BufferAttribute(segs, 3));
          const ln = new T.LineSegments(lg, new T.LineBasicMaterial({ color: 0x15171a, clippingPlanes: others })); ln.userData.own = true; ln.userData.outline = true; ln.renderOrder = 22 + i * 3; g.add(ln);
        }
      });
      V.scene.add(g);
    }
    V.draw(); paint();
    const on = planes.length > 0; if (on !== SEC.was) { SEC.was = on; try { if (root.PPSolid && root.PPSolid.paint) root.PPSolid.paint(); } catch (e) { /* fine */ } }   // 3.180.0: its ✂ Caps row comes / goes
  }

  /* ---------------- the panel */
  function host() { return $("ppView"); }
  function panel() {
    let b = $("ppSection");
    if (!b) {
      const v = host(); if (!v) return null; css();
      b = el("div"); b.id = "ppSection"; b.dataset.ownkeys = "1"; b.setAttribute("role", "group"); b.setAttribute("aria-label", "Section"); v.appendChild(b);
      ["pointerdown", "pointerup", "pointermove", "dblclick", "wheel", "contextmenu", "click", "keydown"].forEach((t) => b.addEventListener(t, (e) => e.stopPropagation()));
    }
    return b;
  }
  function setOpen(on) { SEC.open = !!on; ls("h3.pp.section.open", on ? "1" : "0"); paint(); }
  function set(o) {                                                  // the test / API door: {mode, axis, lo, hi, box: {x: [lo, hi]}, caps}
    if (o.mode) SEC.mode = o.mode === "box" ? "box" : "one";
    if (o.axis) { SEC.axis = o.axis; if (o.axis === "face") pickFace(); SEC.one = { lo: null, hi: null }; }
    if ("lo" in o) SEC.one.lo = o.lo; if ("hi" in o) SEC.one.hi = o.hi;
    if (o.box) Object.keys(o.box).forEach((k) => { SEC.box[k] = o.box[k].slice(); });
    if ("caps" in o) SEC.caps = capsOf(o.caps);
    apply();
  }
  function reset() { SEC.one = { lo: null, hi: null }; SEC.box = { x: [null, null], y: [null, null], z: [null, null] }; apply(); }
  function pickFace() {
    const st = ST(), fid = st && st.sel && st.sel.f && st.sel.f[0], F = fid != null ? G().face(st.M, fid) : null;
    if (!F) { SEC.face = null; if (P() && P().msg) P().msg("✂ pick a face first (➤ Select) - the cut goes square to it"); return; }
    const pl = G().facePlane(st.M, F); SEC.face = { n: pl.n.slice(), p: pl.p.slice() };
  }
  function paint() {
    const b = panel(), V = SEC.V; if (!b || !V) return;
    if (SEC.drag) return;
    const on = active(), v = host();
    if (!SEC.open) {
      b.className = "fold" + (on ? " on" : ""); b.innerHTML = ""; b.textContent = on ? "✂ Section ‹" : "✂ Section";
      b.title = (on ? "The model is cut (a section) - " : "") + "click: the section slider (cut the model open to see inside, like a slicer's layer view)";
      b.onclick = () => setOpen(true); if (v) v.style.setProperty("--ppSecW", "30px"); return;
    }
    b.className = ""; b.onclick = null; b.innerHTML = ""; b.title = "";
    const box = SEC.mode === "box";
    b.style.width = box ? "128px" : "100px"; if (v) v.style.setProperty("--ppSecW", (box ? 134 : 106) + "px");
    const h = el("div", "sh"); h.appendChild(el("span", "", "✂ Section"));
    const fb = el("button", "ghost", "»"); fb.type = "button"; fb.title = "Fold the slider away (the cut stays)"; fb.onclick = () => setOpen(false); h.appendChild(fb); b.appendChild(h);
    const mode = el("div", "sm");
    [["one", "⇕", "One way - two handles on one direction (like a slicer's layer slider)"], ["box", "⬚", "Box - a pair of handles for each of X, Y and Z"]].forEach(([k, t, tt]) => {
      const x = el("button", "ghost" + (SEC.mode === k ? " on" : ""), t); x.type = "button"; x.title = tt; x.onclick = () => { SEC.mode = k; apply(); }; mode.appendChild(x);
    });
    b.appendChild(mode);
    if (!box) {
      const ax = el("div", "sm");
      [["z", "Z", "Height - cut from the top and the bottom"], ["x", "X", "Left to right"], ["y", "Y", "Front to back"], ["face", "◪", "Square to the picked face"]].forEach(([k, t, tt]) => {
        const x = el("button", "ghost" + (SEC.axis === k ? " on" : ""), t); x.type = "button"; x.title = tt; x.onclick = () => set({ axis: k }); ax.appendChild(x);
      });
      b.appendChild(ax);
    }
    const row = el("div", "sr"); b.appendChild(row);
    const C = cuts();
    if (!C.length) row.appendChild(el("div", "lb", SEC.axis === "face" ? "pick a face, then ◪" : "no model"));
    C.forEach((k) => row.appendChild(range(k)));
    // 3.168.0: ◎ a station where the cut crosses a swept solid's path (its size / turn set in the solid's panel)
    const X = root.PPPath && on ? root.PPPath.crossings(planesFor(C)) : [];
    if (X.length) {
      const sb = el("button", "ghost", "◎ Station"); sb.type = "button"; sb.dataset.station = "1";
      sb.title = "Add a station where this cut crosses " + X.map((x) => x.name + " (" + Math.round(x.t * 100) + " %)").join(", ") + " - then set its size / turn in the solid's panel";
      sb.onclick = () => { X.reduce((p, x) => p.then(() => root.PPPath.addStation(x.sid, x.t)), Promise.resolve()); };
      b.appendChild(sb);
    }
    if (root.PPFlex && on) root.PPFlex.sectionButtons(b, planesFor(C));   // 3.169.0: ⌿ Keep / ⌿ Split - the cut made real (ppflex.js)
    const ft = el("div", "sm");
    const rb = el("button", "ghost", "↺"); rb.type = "button"; rb.title = "The whole model again (no cut)"; rb.disabled = !on; rb.onclick = reset; ft.appendChild(rb);
    ft.appendChild(capsSel());
    b.appendChild(ft);
  }
  /** 3.180.0: the Caps dropdown (here, and in a 🧊 solid's panel) */
  function capsSel() {
    const x = el("select", "caps"); x.dataset.caps = "1"; x.title = "Fill the cut faces of closed solids: both cuts, only the top one (from above), only the bottom one - or none (see into them)";
    CAPS.forEach(([v, t]) => { const o = el("option", "", t); o.value = v; x.appendChild(o); }); x.value = capsOf(SEC.caps);
    x.onchange = () => { SEC.caps = capsOf(x.value); apply(); try { if (root.PPSolid) root.PPSolid.paint(); } catch (e) { /* fine */ } };
    return x;
  }
  /** a 🧊 solid's panel: "✂ Caps" while the section cuts */
  function capsRow(b) {
    if (!active()) return;
    const r = el("label", "sr"); r.dataset.seccaps = "1"; r.appendChild(el("span", "", "✂ Caps")); r.appendChild(capsSel()); b.appendChild(r);
  }
  /** one double slider (top = the far end) for a cut */
  function range(k) {
    const g = el("div", "rg"), [e0, e1] = k.ext, span = Math.max(1e-9, e1 - e0);
    const lo = k.lo == null ? e0 : Math.max(e0, Math.min(e1, k.lo)), hi = k.hi == null ? e1 : Math.max(e0, Math.min(e1, k.hi));
    g.appendChild(el("div", "vt", fmt(hi)));
    const tr = el("div", "tr"); g.appendChild(tr);
    g.appendChild(el("div", "vt", fmt(lo)));
    g.appendChild(el("div", "lb ax", k.axis === "face" ? "◪" : k.axis.toUpperCase()));
    const y = (v) => (1 - (v - e0) / span) * 100;
    const band = el("div", "bd"); band.style.top = y(hi) + "%"; band.style.bottom = (100 - y(lo)) + "%"; band.title = "Drag: move the cut, keeping its size"; tr.appendChild(band);
    const store = (a, b2) => { const A = a <= e0 + span * 1e-6 ? null : a, B = b2 >= e1 - span * 1e-6 ? null : b2; if (SEC.mode === "box") SEC.box[k.axis] = [A, B]; else SEC.one = { lo: A, hi: B }; };
    const handle = (which) => {
      const d = el("div", "hd"); d.tabIndex = 0; d.dataset.h = which; d.style.top = y(which === "hi" ? hi : lo) + "%";
      d.title = (which === "hi" ? "Top" : "Bottom") + " cut - drag (snaps to the model's levels; Shift: free) · ↑ ↓ the next level · double-click: back to the end";
      d.setAttribute("role", "slider"); d.setAttribute("aria-label", (which === "hi" ? "Upper" : "Lower") + " cut " + k.axis);
      d.addEventListener("pointerdown", (ev) => drag(ev, tr, k, which, lo, hi, store));
      d.ondblclick = () => { store(which === "lo" ? e0 : lo, which === "hi" ? e1 : hi); apply(); };
      d._key = (ev) => {                                               // called from the document's capture phase (the Sketcher's own keys come later)
        const cur = which === "hi" ? hi : lo, nv = stepLevel(cur, k.levels, ev.key === "ArrowUp" ? 1 : -1);
        if (which === "hi") store(lo, Math.max(nv, lo)); else store(Math.min(nv, hi), hi);
        apply(); const again = $("ppSection") && $("ppSection").querySelector('.rg:nth-child(' + (C_index(k) + 1) + ') .hd[data-h="' + which + '"]'); if (again) again.focus();
      };
      tr.appendChild(d);
    };
    handle("hi"); handle("lo");
    band.addEventListener("pointerdown", (ev) => drag(ev, tr, k, "band", lo, hi, store));
    tr.addEventListener("pointerdown", (ev) => { if (ev.target !== tr) return; const r = tr.getBoundingClientRect(), v = e1 - ((ev.clientY - r.top) / r.height) * span; (Math.abs(v - hi) < Math.abs(v - lo) ? store(lo, Math.max(v, lo)) : store(Math.min(v, hi), hi)); apply(); });
    return g;
  }
  const C_index = (k) => Math.max(0, dirs().findIndex((d) => d.key === k.axis));
  function drag(ev, tr, k, which, lo0, hi0, store) {
    ev.preventDefault();
    const r = tr.getBoundingClientRect(), [e0, e1] = k.ext, span = Math.max(1e-9, e1 - e0), tol = (6 / Math.max(20, r.height)) * span;
    const at = (cy) => e1 - ((cy - r.top) / r.height) * span, start = at(ev.clientY);
    let tip = null;
    SEC.drag = true;
    const mv = (e) => {
      let a = lo0, b2 = hi0;
      if (which === "band") { let d = at(e.clientY) - start; d = Math.max(e0 - lo0, Math.min(e1 - hi0, d)); a = lo0 + d; b2 = hi0 + d; if (!e.shiftKey) { const s1 = snapTo(a, k.levels, tol); if (s1 !== a) { b2 += s1 - a; a = s1; } } }
      else { let v = Math.max(e0, Math.min(e1, at(e.clientY))); if (!e.shiftKey) v = snapTo(v, k.levels, tol); if (which === "hi") b2 = Math.max(v, lo0); else a = Math.min(v, hi0); }
      store(a, b2); apply();                                             // SEC.drag set: the panel is moved here, not redrawn
      const y = (v) => (1 - (v - e0) / span) * 100;
      const hh = tr.querySelector('.hd[data-h="hi"]'), hl = tr.querySelector('.hd[data-h="lo"]'), bd = tr.querySelector(".bd");
      if (hh) hh.style.top = y(b2) + "%"; if (hl) hl.style.top = y(a) + "%"; if (bd) { bd.style.top = y(b2) + "%"; bd.style.bottom = (100 - y(a)) + "%"; }
      if (!tip) { tip = el("div", "tipv"); tr.appendChild(tip); }
      const v = which === "lo" ? a : b2; tip.style.top = y(v) + "%"; tip.textContent = which === "band" ? fmt(a) + " – " + fmt(b2) : fmt(v);
    };
    const up = () => { doc.removeEventListener("pointermove", mv, true); doc.removeEventListener("pointerup", up, true); SEC.drag = false; if (tip) tip.remove(); apply(); };
    doc.addEventListener("pointermove", mv, true); doc.addEventListener("pointerup", up, true);
  }

  /* ---------------- wiring: wait for the view, follow the model */
  function hook() { const old = SEC.cache; SEC.cache = null; apply(); if (old && old.shutGeo) old.shutGeo.dispose(); if (old && old.houseGeo) old.houseGeo.dispose(); }
  function again(V) { if (V && V === SEC.V) hook(); }
  function boot() {
    const st = ST(), V = st && st.V;
    if (V && V !== SEC.V && V.setClip) { SEC.V = V; SEC.group = null; V.hooks.push(hook); apply(); }
    else if (V && !$("ppSection")) paint();
  }
  setInterval(boot, 700);
  doc.addEventListener("keydown", (ev) => {                          // ↑ / ↓ on a focused handle: the next level (the Sketcher leaves [data-ownkeys] alone)
    const a = doc.activeElement;
    if (!a || !a._key || !a.closest || !a.closest("#ppSection") || (ev.key !== "ArrowUp" && ev.key !== "ArrowDown")) return;
    ev.preventDefault(); a._key(ev);
  }, true);
  root.PPSection = Object.assign({}, pure, { state: SEC, capsRow, set, reset, apply, again, open: setOpen, paint, active, cuts: () => cuts(), planes: () => planesFor(cuts()) });
})(typeof window !== "undefined" ? window : globalThis);
