/* bitGen Studio — 3.129.0: A VECTOR SHAPE THROUGH 3D (Illustrator's 3D and Materials ▸ Extrude / Revolve), Illustrator
 * gap Round H, window.PCBodyShape. Tim: "please go round h, we have all the drawing tools, extrude and revolve, fillet and
 * chamfer would be great. with a uv unwrapper/creator".
 *
 * Pick a vector shape layer (a rectangle, an ellipse, a polygon, a Pen path, a Shape Builder / Blob Brush result - holes
 * and all) and Layer ▸ 🧊 Extrude Shape… / 🧊 Revolve Shape… (or Extrude… / Revolve… with the shape picked):
 *   Extrude    Depth (numbers / sums / the body's parameters), One side / Symmetric
 *   Revolve    round the shape's Left / Right / Bottom / Top edge, an Angle (360 = all the way round - a vase from its
 *              half outline)
 *   Edges      None / Fillet (round) / Chamfer (cut) - a size, which edges (all / top / bottom / vertical / horizontal)
 *   3.132.0: Layer ▸ 🧊 Loft Shapes… (2+ picked closed shapes, each at a height, ☐ ruled - each stays where it is on the canvas)
 *            and 🧊 Sweep Shape… (the picked closed shape along a path = any other shape layer, a Pen line too: sketchOf().shapePath);
 *            both follow their shapes, OpenCascade (replicad loftWith / sweepSketch) builds them.
 *   Into       a new body (coloured like the shape's fill) in a NEW 3D layer or in a 3D layer there is (3.130.0: a 3D layer
 *              = a group of bodies in one scene - the last one used is offered), or Join / Cut / Intersect into any body
 *   ☑ Hide the shape
 * The result is an ordinary parametric 3D BODY (pcbody.js, OpenCascade in the page or Blender): the 🧊 Body tab lists its
 * features (edit / suppress / reorder), Fillet… / Chamfer… / Shell… / Split… add more, the view cube turns it, and STL /
 * glTF / STEP / → Timeline export it. The body follows its shape: edit the shape's nodes and the body is built again
 * (the shape's outline is kept in the body, so it still builds if the shape is deleted).
 * Model space: the shape's box's bottom-left corner = (0, 0), X right, Y up; 1 unit = 1 picture px.
 *
 * Pure (Node: scripts/test-ie312900.js): pathProfiles(path, box) -> [{outer, holes, area}] (segments L / B in model space;
 * holes found by containment, a hole in a hole = a profile again), axesOf(box), segsOfSub(sub, ox, oy). */
(function (root) {
  "use strict";
  const PP = () => root.PCPath || (typeof require === "function" ? require("./pcpath.js") : null);
  const same = (a, b) => Math.abs(a - b) < 1e-9;
  /** one closed sub-path -> segments in model space (x - ox, oy - y): straight where both handles sit on their nodes */
  function segsOfSub(sub, ox, oy) {
    const P = sub.pts || [], n = P.length, out = [], M = (x, y) => [x - ox, oy - y];
    if (n < 2) return out;
    for (let i = 0; i < n; i++) {
      const a = P[i], b = P[(i + 1) % n];
      if (i === n - 1 && same(a.x, b.x) && same(a.y, b.y)) continue;
      const straight = same(a.ox, a.x) && same(a.oy, a.y) && same(b.ix, b.x) && same(b.iy, b.y);
      if (same(a.x, b.x) && same(a.y, b.y) && straight) continue;           // a zero-length piece
      if (straight) out.push({ k: "L", a: M(a.x, a.y), b: M(b.x, b.y) });
      else out.push({ k: "B", a: M(a.x, a.y), c1: M(a.ox, a.oy), c2: M(b.ix, b.iy), b: M(b.x, b.y) });
    }
    return out;
  }
  /** 3.132.0: a path's first piece as a SPINE (a Sweep follows it): open stays open (the closing piece left out), model space */
  function spineOf(path, box) {
    const sub = ((path && path.subs) || []).find((x) => x && x.pts && x.pts.length >= 2); if (!sub) return [];
    const segs = segsOfSub(sub, box.x, box.y + box.h);
    if (!sub.closed) { const a = sub.pts[sub.pts.length - 1], b = sub.pts[0]; if (!(same(a.x, b.x) && same(a.y, b.y))) return segs.slice(0, -1); }   // open: no closing piece
    return segs;
  }
  function polyArea(p) { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }
  function inside(pt, poly) {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < ((b[0] - a[0]) * (pt[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }
  /** a path (picture px) -> the profiles to extrude / revolve, in model space (box = the shape's box) */
  function pathProfiles(path, box) {
    const ox = box.x, oy = box.y + box.h, loops = [];
    for (const sub of (path && path.subs) || []) {
      if (!sub || !sub.pts || sub.pts.length < 3) continue;                 // open lines / single points have no inside
      const segs = segsOfSub(sub, ox, oy); if (!segs.length) continue;
      const poly = PP().flatten(Object.assign({}, sub, { closed: true }), 0.5).map(([x, y]) => [x - ox, oy - y]);
      const area = Math.abs(polyArea(poly)); if (poly.length < 3 || area < 0.5) continue;
      loops.push({ segs, poly, area });
    }
    // depth = how many other loops it lies in: even = an outline of its own, odd = a hole of the smallest one round it
    for (const L of loops) {
      const probe = L.poly[0];
      L.within = loops.filter((M) => M !== L && M.area > L.area && inside(probe, M.poly));
      L.depth = L.within.length;
    }
    const out = [];
    for (const L of loops) if (L.depth % 2 === 0) out.push({ L, outer: L.segs, holes: [], area: L.area });
    for (const H of loops) if (H.depth % 2 === 1) {
      const host = H.within.filter((M) => M.depth === H.depth - 1).sort((a, b) => a.area - b.area)[0];
      const pr = host && out.find((p) => p.L === host); if (pr) { pr.holes.push(H.segs); pr.area -= H.area; }
    }
    return out.map((p) => ({ outer: p.outer, holes: p.holes, area: p.area }));
  }
  /** the four edges of the shape's box as revolve axes (model space) */
  function axesOf(box) {
    return { left: { o: [0, 0], d: [0, 1] }, right: { o: [box.w, 0], d: [0, 1] }, bottom: { o: [0, 0], d: [1, 0] }, top: { o: [0, box.h], d: [1, 0] } };
  }
  const AXES = [["left", "Left edge"], ["right", "Right edge"], ["bottom", "Bottom edge"], ["top", "Top edge"]];
  const pure = { segsOfSub, pathProfiles, axesOf, AXES, spineOf };

  function install(E) {
    const S = E.S, store = E.store, say = E.say || (() => {});
    if (!E.ui || !E.ui.addCmd || !E.ui.dialog) return;
    const BD = () => root.Body3D, esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const byId = (id) => S.layers.find((L) => String(L.id) === String(id)) || null;
    const isShape = (L) => !!L && L.type === "shape" && !!L.shape && L.shape.kind !== "line";
    const clone = (o) => JSON.parse(JSON.stringify(o));
    /** the shape layer as a sketch stand-in for a body feature (pcbody.js sketchFor -> body3d.js plan) */
    function sketchOf(L) {
      if (!(L && L.type === "shape" && L.shape) || !PP()) return null;              // 3.132.0: a line too (a Sweep's path)
      const path = PP().fromShape(L.shape), box = PP().bbox(path); if (!box || !(box.w > 0 || box.h > 0)) return null;
      const prof = box.w > 0 && box.h > 0 ? pathProfiles(path, box) : [], sp = spineOf(path, box);   // 3.132.0: + the path (a Sweep's spine)
      if (!prof.length && !sp.length) return null;
      return { from: "shape", shapeProfiles: prof, shapeAxes: axesOf(box), box, shapePath: sp };
    }
    const opt = (v, cur, label) => `<option value="${esc(v)}"${String(v) === String(cur) ? " selected" : ""}>${esc(label)}</option>`;
    const row = (label, inner) => `<div class="rw" style="display:flex;gap:8px;align-items:center;margin:3px 0"><span style="min-width:96px">${label}</span>${inner}</div>`;
    /** Extrude / Revolve a shape: a new body, into a body there is, or the feature edited (L0 = its body, f0 = the feature) */
    function dialog(type, L0, f0) {
      const B = BD(); if (!B || !E.body) return say("3D: the body engine (static/body3d.js) is not loaded");
      const A = E.layer(), shapeL = f0 ? byId(f0.sketch) : isShape(A) ? A : null;
      if (!f0 && !shapeL) return say(`🧊 ${type === "extrude" ? "Extrude" : "Revolve"} Shape: pick a vector shape layer first (a closed one)`);
      if (!f0 && !sketchOf(shapeL)) return say(`🧊 ${shapeL.name} has no closed outline to make a body of`);
      const f = f0 ? clone(f0) : B.normFeature({ type, sketch: shapeL.id, fromShape: true, mode: "new", dist: "40", axis: "left", angle: "360" });
      const sv = JSON.parse(store.get("bodyshape.o", "{}") || "{}"), bodies = E.body.bodies(), scenes = E.body.scenes ? E.body.scenes() : [];
      // 3.130.0: every body there is (a 3D layer's bodies one by one) for Join / Cut / Intersect, and the 3D layers a new body can go in
      const targets = []; for (const L of bodies) { if (E.body.isScene && E.body.isScene(L)) for (const b of L.smart.scene3d.bodies) targets.push([L.id + "|" + b.id, L.name + " ▸ " + (b.name || "body")]); else targets.push([L.id + "|", L.name]); }
      const ls = E.body.lastScene ? E.body.lastScene() : null, inDef = ls ? String(ls.id) : "new";
      const html = (f0 ? "" : row("Shape", `<b>${esc(shapeL.name)}</b>`))
        + (type === "extrude"
          ? row("Depth", `<input type="text" id="bsD" value="${esc(f.dist)}" style="width:110px" spellcheck="false"> <select id="bsDir">${opt("one", f.dir, "One side")}${opt("sym", f.dir, "Symmetric")}</select>`)
          : row("Round", `<select id="bsAx">${AXES.map(([v, l]) => opt(v, f.axis, l)).join("")}</select> <input type="text" id="bsA" value="${esc(f.angle)}" style="width:70px" spellcheck="false"> °`))
        + (f0 ? "" : row("Edges", `<select id="bsEdge">${opt("none", sv.edge || "none", "None")}${opt("fillet", sv.edge, "Fillet (round)")}${opt("chamfer", sv.edge, "Chamfer (cut)")}</select>
            <input type="text" id="bsR" value="${esc(sv.r || "4")}" style="width:56px" title="The fillet's radius / the chamfer's size"> <select id="bsWhich">${B.EDGE_SETS.map((e) => opt(e, sv.which || "all", e === "all" ? "all edges" : e + " edges")).join("")}</select>`)
          + row("Into", `<select id="bsOp">${opt("new", "new", "A new body")}${targets.length ? opt("join", "", "Join") + opt("cut", "", "Cut") + opt("intersect", "", "Intersect") : ""}</select>`
            + ` <select id="bsIn" title="The 3D layer the new body goes in (a 3D layer = a group of bodies, one view)">${opt("new", inDef, "in a new 3D layer")}${scenes.map((L) => opt(L.id, inDef, "in " + L.name)).join("")}</select>`
            + (targets.length ? ` <select id="bsTgt" style="display:none" title="Into which body">${targets.map(([v, l]) => opt(v, targets[targets.length - 1][0], l)).join("")}</select>` : ""))
          + `<label style="display:flex;gap:6px;margin:4px 0"><input type="checkbox" id="bsHide"${sv.hide !== false ? " checked" : ""}> Hide the shape</label>`)
        + `<div class="hint" style="opacity:.75;margin-top:4px">${type === "revolve" ? "Revolve turns the outline round one of its box's edges - draw half a vase, revolve round its left edge. " : ""}The body follows the shape: edit its nodes and it is built again.</div>`;
      E.ui.dialog(f0 ? `Edit ${f.name}` : type === "extrude" ? "🧊 Extrude Shape" : "🧊 Revolve Shape", html, (d) => {
        const q = (id) => d.querySelector("#" + id);
        if (type === "extrude") { f.dist = q("bsD").value.trim() || "40"; f.dir = q("bsDir").value; }
        else { f.axis = q("bsAx").value; f.angle = q("bsA").value.trim() || "360"; }
        if (f0) { const b2 = clone(E.body.active ? E.body.active(L0) : L0.smart.body), i = b2.features.findIndex((x) => x.id === f.id); b2.features[i] = f; E.body.commit(L0, b2, "edit " + f.name.toLowerCase()); return true; }
        const edge = q("bsEdge").value, r = q("bsR").value.trim() || "4", which = q("bsWhich").value, op = q("bsOp").value, hide = q("bsHide").checked;
        store.set("bodyshape.o", JSON.stringify({ edge, r, which, hide }));
        const more = edge === "none" ? [] : [B.normFeature(edge === "fillet" ? { type: "fillet", radius: r, edges: which } : { type: "chamfer", dist: r, edges: which })];
        const after = (ok) => { if (ok && hide) { shapeL.visible = false; E.refresh(); if (E.renderLayersPanel) E.renderLayersPanel(); } };
        const fill = shapeL.shape.fillOn !== false && typeof shapeL.shape.fill === "string" && /^#[0-9a-f]{6}$/i.test(shapeL.shape.fill) ? shapeL.shape.fill : null;
        if (op === "new" || !targets.length) {
          const body = B.newBody({ name: shapeL.name }); f.mode = "new"; f.name = type === "extrude" ? "Extrude1" : "Revolve1"; body.features.push(f, ...more);
          if (fill) body.look.color = fill;                                       // the body takes the shape's colour
          const sk = sketchOf(shapeL), at = [sk.box.x, sk.box.y + sk.box.h], inL = q("bsIn") && q("bsIn").value !== "new" ? byId(q("bsIn").value) : null;
          if (inL && E.body.addBody) { E.body.addBody(inL, body, at, "add " + shapeL.name + " to " + inL.name).then((id) => after(!!id)); return true; }   // 3.130.0: into a 3D layer
          E.body.newBodyLayer(body, "🧊 " + shapeL.name, at, shapeL, { scene: true, bodyName: shapeL.name }).then((L) => after(!!L));
          return true;
        }
        const [tl, tb] = String(q("bsTgt").value).split("|"), T = byId(tl) || bodies[bodies.length - 1];
        const mem = E.body.isScene && E.body.isScene(T) ? T.smart.scene3d.bodies.find((x) => x.id === tb) || E.body.active(T) : E.body.active ? E.body.active(T) : T.smart.body, b2 = clone(mem);
        const n = b2.features.filter((x) => x.type === type).length + 1;
        f.mode = op; f.name = (type === "extrude" ? "Extrude" : "Revolve") + n; b2.features.push(f, ...more);
        E.body.commit(T, b2, `${type} ${op}`).then((ok) => after(ok));
        return true;
      }, { okLabel: f0 ? "OK" : type === "extrude" ? "🧊 Extrude" : "🧊 Revolve", init: (d) => {
        const op = d.querySelector("#bsOp"), inS = d.querySelector("#bsIn"), tg = d.querySelector("#bsTgt");
        if (!op) return; const sync = () => { const nw = op.value === "new"; if (inS) inS.style.display = nw ? "" : "none"; if (tg) tg.style.display = nw ? "none" : ""; };
        op.addEventListener("change", sync); sync();
      } });
    }
    /* ---- 3.132.0: LOFT (between two or more shapes, each at a height) and SWEEP (a shape along a path) ---- */
    function intoParts() {
      const bodies = E.body.bodies(), scenes = E.body.scenes ? E.body.scenes() : [], targets = [];
      for (const L of bodies) { if (E.body.isScene && E.body.isScene(L)) for (const b of L.smart.scene3d.bodies) targets.push([L.id + "|" + b.id, L.name + " ▸ " + (b.name || "body")]); else targets.push([L.id + "|", L.name]); }
      const ls = E.body.lastScene ? E.body.lastScene() : null;
      return { bodies, scenes, targets, inDef: ls ? String(ls.id) : "new" };
    }
    const intoHtml = (P, I) => row("Into", `<select id="${P}Op">${opt("new", "new", "A new body")}${I.targets.length ? opt("join", "", "Join") + opt("cut", "", "Cut") + opt("intersect", "", "Intersect") : ""}</select>`
        + ` <select id="${P}In">${opt("new", I.inDef, "in a new 3D layer")}${I.scenes.map((L) => opt(L.id, I.inDef, "in " + L.name)).join("")}</select>`
        + (I.targets.length ? ` <select id="${P}Tgt" style="display:none">${I.targets.map(([v, l]) => opt(v, I.targets[I.targets.length - 1][0], l)).join("")}</select>` : ""))
      + `<label style="display:flex;gap:6px;margin:4px 0"><input type="checkbox" id="${P}Hide" checked> Hide the shapes</label>`;
    const intoInit = (P) => (d) => { const op = d.querySelector(`#${P}Op`), inS = d.querySelector(`#${P}In`), tg = d.querySelector(`#${P}Tgt`); if (!op) return;
      const sync = () => { const nw = op.value === "new"; if (inS) inS.style.display = nw ? "" : "none"; if (tg) tg.style.display = nw ? "none" : ""; }; op.addEventListener("change", sync); sync(); };
    /** the new feature f as a new body (in a new / that 3D layer) or into a body there is */
    function intoCommit(d, P, I, f, shapes, at, name) {
      const B = BD(), q = (id) => d.querySelector("#" + P + id), op = q("Op").value, hide = q("Hide").checked;
      const after = (ok) => { if (ok && hide) { for (const l of shapes) l.visible = false; E.refresh(); if (E.renderLayersPanel) E.renderLayersPanel(); } };
      const s0 = shapes[0].shape, fill = s0.fillOn !== false && typeof s0.fill === "string" && /^#[0-9a-f]{6}$/i.test(s0.fill) ? s0.fill : null;
      if (op === "new" || !I.targets.length) {
        const body = B.newBody({ name }); f.mode = "new"; body.features.push(f); if (fill) body.look.color = fill;
        const inL = q("In") && q("In").value !== "new" ? byId(q("In").value) : null;
        if (inL && E.body.addBody) return E.body.addBody(inL, body, at, "add " + name + " to " + inL.name).then((id) => after(!!id));
        return E.body.newBodyLayer(body, "🧊 " + name, at, shapes[shapes.length - 1], { scene: true, bodyName: name }).then((L) => after(!!L));
      }
      const [tl, tb] = String(q("Tgt").value).split("|"), T = byId(tl);
      const mem = E.body.isScene(T) ? T.smart.scene3d.bodies.find((x) => x.id === tb) || E.body.active(T) : E.body.active(T), b2 = clone(mem);
      f.mode = op; b2.features.push(f); return E.body.commit(T, b2, `${f.type} ${op}`).then((ok) => after(ok));
    }
    const shapesPicked = () => { const ids = E.multi ? E.multi.list().map((L) => L.id) : []; return S.layers.filter((L) => ids.includes(L.id) && isShape(L) && sketchOf(L)); };
    /** kind = "loft" | "sweep"; L0 / f0 = a feature to edit */
    function formDialog(kind, L0, f0) {
      const B = BD(); if (!B || !E.body) return say("3D: the body engine (static/body3d.js) is not loaded");
      const I = intoParts(), P = kind === "loft" ? "bl" : "bw";
      if (kind === "loft") {
        const shapes = f0 ? f0.sketches.map(byId).filter(Boolean) : shapesPicked().filter((L) => sketchOf(L).shapeProfiles.length);
        if (shapes.length < 2) return say("🧊 Loft Shapes: pick two closed shapes or more (Ctrl / Shift + click in the Layers panel) - the first is the bottom");
        const zs = f0 ? f0.zs : shapes.map((_, i) => String(i * 60));
        const html = shapes.map((L, i) => row(i ? "then" : "Profiles", `<b style="min-width:110px">${esc(L.name)}</b> at height <input type="text" id="blZ${i}" value="${esc(zs[i] || String(i * 60))}" style="width:70px" spellcheck="false">`)).join("")
          + row("Sides", `<label><input type="checkbox" id="blRuled"${f0 && f0.ruled ? " checked" : ""}> Ruled (straight between the profiles)</label>`)
          + (f0 ? "" : intoHtml(P, I))
          + '<div class="hint" style="opacity:.75;margin-top:4px">Each profile stays where it is on the canvas, lifted to its height. The body follows the shapes.</div>';
        return E.ui.dialog(f0 ? "Edit " + f0.name : "🧊 Loft Shapes", html, (d) => {
          const f = f0 ? clone(f0) : B.normFeature({ type: "loft", sketches: shapes.map((L) => L.id) });
          f.zs = shapes.map((_, i) => d.querySelector("#blZ" + i).value.trim() || "0"); f.ruled = d.querySelector("#blRuled").checked;
          if (f0) { const b2 = clone(E.body.active(L0)), i = b2.features.findIndex((x) => x.id === f.id); b2.features[i] = f; E.body.commit(L0, b2, "edit " + f.name.toLowerCase()); return true; }
          f.name = "Loft1"; const sk = sketchOf(shapes[0]); intoCommit(d, P, I, f, shapes, [sk.box.x, sk.box.y + sk.box.h], shapes[0].name + " loft"); return true;
        }, { okLabel: f0 ? "OK" : "🧊 Loft", init: f0 ? null : intoInit(P) });
      }
      const prof = f0 ? byId(f0.sketch) : isShape(E.layer()) ? E.layer() : null;
      if (!prof || !sketchOf(prof) || !sketchOf(prof).shapeProfiles.length) return say("🧊 Sweep Shape: pick the closed shape to sweep (the profile) - then choose the path");
      const paths = S.layers.filter((L) => L !== prof && L.type === "shape" && L.shape && sketchOf(L) && sketchOf(L).shapePath.length);   // a line or any shape
      if (!paths.length) return say("🧊 Sweep Shape: draw the path first (a line or a curve with the Pen - any shape layer)");
      const pk = shapesPicked().find((L) => L !== prof && paths.includes(L)), pDef = f0 ? f0.path : (pk || paths[paths.length - 1]).id;
      const html = row("Profile", `<b>${esc(prof.name)}</b>`) + row("Path", `<select id="bwPath">${paths.map((L) => opt(L.id, pDef, L.name)).join("")}</select>`)
        + (f0 ? "" : intoHtml(P, I))
        + '<div class="hint" style="opacity:.75;margin-top:4px">The profile is centred on the path\'s start, square to it, and follows it. The body follows both shapes.</div>';
      return E.ui.dialog(f0 ? "Edit " + f0.name : "🧊 Sweep Shape", html, (d) => {
        const f = f0 ? clone(f0) : B.normFeature({ type: "sweep", sketch: prof.id }); f.path = d.querySelector("#bwPath").value;
        const pth = byId(f.path); if (pth && !isNaN(+f.path) && typeof pth.id === "number") f.path = pth.id;
        if (f0) { const b2 = clone(E.body.active(L0)), i = b2.features.findIndex((x) => x.id === f.id); b2.features[i] = f; E.body.commit(L0, b2, "edit " + f.name.toLowerCase()); return true; }
        f.name = "Sweep1"; const sp = sketchOf(pth); intoCommit(d, P, I, f, [prof, pth], [sp.box.x, sp.box.y + sp.box.h], prof.name + " sweep"); return true;
      }, { okLabel: f0 ? "OK" : "🧊 Sweep", init: f0 ? null : intoInit(P) });
    }
    E.ui.addCmd("solid.shapeextrude", "🧊 Extrude Shape…", "", () => dialog("extrude"), { enabled: () => isShape(E.layer()) }, ["Layer", "solid.totimeline"]);
    E.ui.addCmd("solid.shaperevolve", "🧊 Revolve Shape…", "", () => dialog("revolve"), { enabled: () => isShape(E.layer()) }, ["Layer", "solid.shapeextrude"]);
    E.ui.addCmd("solid.shapeloft", "🧊 Loft Shapes…", "", () => formDialog("loft"), { enabled: () => shapesPicked().length > 1 }, ["Layer", "solid.shaperevolve"]);
    E.ui.addCmd("solid.shapesweep", "🧊 Sweep Shape…", "", () => formDialog("sweep"), { enabled: () => isShape(E.layer()) }, ["Layer", "solid.shapeloft"]);
    E.ui.layerCtxItems = (E.ui.layerCtxItems || []).concat(["solid.shapeextrude", "solid.shaperevolve", "solid.shapeloft", "solid.shapesweep"]);
    E.bodyShape = { sketchOf, dialog, isShape, formDialog, spineOf };
  }

  const api = Object.assign({ install }, pure);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PCBodyShape = api;
})(typeof window !== "undefined" ? window : globalThis);
