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
    bar3d();

    /* ================= 3.137.0: THE 🧊 3D BAR (Tim: "in image-editor when a shape is selected show an additional top
       toolbar for 3d tools, extrude, revolve, fillet, chamfer. as soon as a 3d operation is done it gets put in a 3d layer
       group ... when it becomes a 3d layer use the 3d cube on the top left. and arrow keys will work the same as in sketcher
       docker. make it parametric, so it is non-destructive") - a row under the property bar:
         a SHAPE picked     ⬆ Extrude ↻ Revolve ◜ Fillet ◺ Chamfer (at once - no dialog) · ⧖ Loft ➰ Sweep (their dialogs) ·
                            Into: the last 3D layer (the default) / any 3D layer / a new one. The shape is HIDDEN, never
                            changed: the body follows it (edit its nodes - built again); Fillet / Chamfer on a shape that
                            already made a body add to that body.
         a 3D LAYER picked  Body ▾ · Feature ▾ with its values right there (Depth, Angle, Radius … - any expression, each
                            change one undo step, rebuilt) · ☑ on (suppress) · ✎ the full dialog · ◜ ◺ ▢ add a Fillet /
                            Chamfer / Shell to the picked body at once · ⊕ Combine · ⌂ the home view
       The arrow keys with a 3D layer picked: the Sketcher's - ↑ ↓ ← → pan the view (a tenth, Shift a third), Ctrl+↑ / ↓ zoom
       (×1.15, Shift ×1.15³), Ctrl+← everything in view, Ctrl+→ zoom to the picked layer. No ComfyUI / AI anywhere here. */
    function bar3d() {
      const doc = root.document, after = doc.getElementById("pcObjRow") || doc.getElementById("kxBar"); if (!after || !E.body) return;
      const U3 = { into: store.get("bar3d.into", "last"), feat: {}, key: "" };
      const css = doc.createElement("style");
      css.textContent = "#pc3dRow{display:none;position:absolute;z-index:8;margin:0;background:var(--pc-panel,#1f1c17);border:1px solid var(--pc-line,#444);border-top:0;border-radius:0 0 6px 6px;box-shadow:0 6px 16px rgba(0,0,0,.45);box-sizing:border-box}#pc3dRow.on{display:flex}#pc3dRow .pc3b{display:flex;align-items:center;gap:4px;flex-wrap:wrap;min-width:0}"
        + "#pc3dRow button.kxsm{min-width:0;padding:0 7px;white-space:nowrap}#pc3dRow label{display:flex;align-items:center;gap:3px;color:var(--pc-dim);font-size:11px;white-space:nowrap}"
        + "#pc3dRow input[type=text]{width:62px}#pc3dRow select{max-width:160px}#pc3dRow .pc3s{width:1px;height:16px;background:var(--pc-line,#444);margin:0 3px}#pc3dRow .pc3h{color:var(--pc-dim);font-size:11px;white-space:nowrap}";
      doc.head.appendChild(css);
      const row = doc.createElement("div"); row.className = "kxbar pc3drow"; row.id = "pc3dRow";
      row.innerHTML = '<span class="tn" title="3D - Fusion-style and parametric: the shape is kept (hidden), every value can be changed later">🧊 3D</span><span class="sep"></span><span class="pc3b" id="pc3dBar"></span>';
      // over the top of the canvas (not a row of the layout - the canvas never jumps when it shows / hides)
      (E.kx || after.parentNode).appendChild(row);
      const place = () => {
        if (!row.classList.contains("on") || !E.stage) return;
        const r = E.stage.getBoundingClientRect(), kr = (E.kx || row.parentNode).getBoundingClientRect(), ru = E.kx && E.kx.classList.contains("rulers") ? 30 : 0;
        row.style.left = Math.round(r.left - kr.left + ru) + "px"; row.style.top = Math.round(r.top - kr.top) + "px"; row.style.maxWidth = Math.max(200, Math.round(r.width - ru)) + "px";
      };
      root.addEventListener("resize", place);
      const box = row.querySelector("#pc3dBar"), B = () => BD();
      const SOLIDS = ["extrude", "revolve", "loft", "sweep"];
      const EDGES = [["all", "All"], ["top", "Top"], ["bottom", "Bottom"], ["vertical", "Vertical"], ["horizontal", "Horizontal"]];
      const FIELDS = {
        extrude: [["dist", "Depth", "t"], ["dir", "", [["one", "One side"], ["sym", "Symmetric"], ["two", "Two sides"]]], ["dist2", "Other side", "t", (f) => f.dir === "two"]],
        revolve: [["angle", "Angle °", "t"], ["axis", "Round", AXES, (f) => AXES.some(([v]) => v === f.axis)]],
        fillet: [["radius", "Radius", "t"], ["edges", "Edges", EDGES]], chamfer: [["dist", "Size", "t"], ["edges", "Edges", EDGES]],
        shell: [["thick", "Wall", "t"], ["face", "Open", [["top", "Top"], ["bottom", "Bottom"], ["none", "Closed"]]]],
        loft: [["ruled", "Ruled", "c"]], split: [["offset", "At", "t"]],
      };
      const ICO = { extrude: "⬆", revolve: "↻", fillet: "◜", chamfer: "◺", shell: "▢", loft: "⧖", sweep: "➰", combine: "⊕", split: "⫽" };
      const scenes = () => (E.body.scenes ? E.body.scenes() : []);
      const nextName = () => { let n = 1; const used = new Set(S.layers.map((l) => l.name)); while (used.has("🧊 3D Layer " + n)) n++; return "🧊 3D Layer " + n; };
      const usesShape = (f, id) => !!f && (String(f.sketch) === String(id) || (f.sketches || []).some((x) => String(x) === String(id)) || String(f.path) === String(id)
        || (f.type === "combine" && f.tool && (f.tool.features || []).some((g) => usesShape(g, id))));
      function bodyUsing(id) { for (const L of scenes()) for (const b of L.smart.scene3d.bodies) if ((b.features || []).some((f) => usesShape(f, id))) return { L, b }; return null; }
      function intoLayer() { if (U3.into === "new") return null; if (U3.into === "last") return (E.body.lastScene && E.body.lastScene()) || scenes().slice(-1)[0] || null; return byId(U3.into) || (E.body.lastScene && E.body.lastScene()) || null; }
      const pickLayer = (T) => { const i = S.layers.indexOf(T); if (i >= 0 && i !== S.active && E.setActive) E.setActive(i); };
      /** the shapes hidden INSIDE the undo step that made the body (undo shows them again) */
      function hideIn(shapes) {
        const e = S.undo && S.undo[S.undo.length - 1];
        for (const l of shapes) l.visible = false;
        if (e && e.t === "struct") e.after = E.snapStruct(); else E.structOp("hide the shape", () => {});
        E.refresh(); if (E.renderLayersPanel) E.renderLayersPanel();
      }
      const fillOf = (L) => { const s = L.shape; return s.fillOn !== false && typeof s.fill === "string" && /^#[0-9a-f]{6}$/i.test(s.fill) ? s.fill : null; };
      /** ⬆ ↻ ◜ ◺ with a shape picked: a body at once, in a 3D layer */
      function quick(type) {
        const L = E.layer(); if (!isShape(L)) return say("🧊 pick a closed vector shape first");
        const sk = sketchOf(L); if (!sk || !sk.shapeProfiles.length) return say(`🧊 ${L.name} has no closed outline to make a body of`);
        if (E.body.busy && E.body.busy()) return say("🧊 still building - one moment");
        if (type === "fillet" || type === "chamfer") { const u = bodyUsing(L.id); if (u) { pickLayer(u.L); E.body.pickBody(u.L, u.b.id, true); return addFeat(u.L, type); } }
        const base = type === "revolve" ? "revolve" : "extrude";
        const f = B().normFeature({ type: base, sketch: L.id, fromShape: true, mode: "new", dist: "40", dir: "one", axis: "left", angle: "360" }); f.name = base === "extrude" ? "Extrude1" : "Revolve1";
        const more = type === "fillet" ? [B().normFeature({ type: "fillet", radius: "4", edges: "all" })] : type === "chamfer" ? [B().normFeature({ type: "chamfer", dist: "4", edges: "all" })] : [];
        if (more[0]) more[0].name = more[0].type === "fillet" ? "Fillet1" : "Chamfer1";
        const body = B().newBody({ name: L.name }); body.features.push(f, ...more); const fill = fillOf(L); if (fill) body.look.color = fill;
        const at = [sk.box.x, sk.box.y + sk.box.h], inL = intoLayer(), last = (more[0] || f).id;
        const done = (T) => { if (!T) return; hideIn([L]); const ac = E.body.active(T); if (ac) U3.feat[T.id + "/" + ac.id] = last; U3.key = ""; paint3d(); say(`🧊 ${L.name} → ${T.name}: change its values in the 3D bar (the shape is hidden, not changed - the body follows it)`); };
        if (inL) return E.body.addBody(inL, body, at, "🧊 " + base + " " + L.name).then((id) => done(id ? inL : null));
        return E.body.newBodyLayer(body, nextName(), at, L, { scene: true, bodyName: L.name }).then((NL) => done(NL || null));
      }
      /** ◜ ◺ ▢ on the picked body of a 3D layer: the feature added at once (r / size 4, all edges) */
      function addFeat(T, type) {
        const b0 = E.body.active(T); if (!b0) return;
        if (!(b0.features || []).some((f) => !f.off && (SOLIDS.includes(f.type) || f.type === "combine"))) return say("🧊 the body has no solid yet");
        const b2 = clone(b0), f = B().normFeature(type === "fillet" ? { type, radius: "4", edges: "all" } : type === "chamfer" ? { type, dist: "4", edges: "all" } : { type: "shell", thick: "2", face: "top" });
        f.name = type[0].toUpperCase() + type.slice(1) + (b2.features.filter((x) => x.type === type).length + 1);
        b2.features.push(f); U3.feat[T.id + "/" + b2.id] = f.id;
        return E.body.commit(T, b2, "🧊 " + type).then(() => { U3.key = ""; paint3d(); });
      }
      /** a value of a feature changed (the combine's tool feature for a body made "Into" another) - one undo step */
      function setVal(T, fid, k, v) {
        const b2 = clone(E.body.active(T)), f = b2.features.find((x) => x.id === fid); if (!f) return;
        const one = f.type === "combine" && k !== "mode" && f.tool && f.tool.features && f.tool.features.length === 1 ? f.tool.features[0] : f;
        if (k === "off") f.off = !v; else one[k] = v;
        if (k !== "off" && k !== "mode" && typeof v === "string") { try { const vals = B().resolveParams(b2.params || []).values; if (["dir", "axis", "edges", "face"].includes(k)) throw 0; B().expr(v, vals); } catch (e) { if (e && e.message) { U3.key = ""; paint3d(); return say("🧊 " + f.name + ": " + e.message); } } }
        return E.body.commit(T, b2, "🧊 " + (one.name || f.name).toLowerCase() + " " + k).then(() => { U3.key = ""; paint3d(); });
      }
      const btn = (txt, title, fn, id) => { const b = doc.createElement("button"); b.type = "button"; b.className = "kxsm"; b.textContent = txt; b.title = title; if (id) b.id = id; b.onclick = () => { fn(); try { E.stage.focus({ preventScroll: true }); } catch (e) { /* fine */ } }; box.appendChild(b); return b; };
      const sep = () => box.appendChild(Object.assign(doc.createElement("span"), { className: "pc3s" }));
      const sel = (label, opts, cur, on, id, title) => {
        const w = doc.createElement("label"); if (label) w.appendChild(doc.createTextNode(label));
        const x = doc.createElement("select"); if (id) x.id = id; if (title) w.title = title;
        opts.forEach(([v, t]) => { const o = doc.createElement("option"); o.value = v; o.textContent = t; x.appendChild(o); }); x.value = cur; x.onchange = () => on(x.value);
        w.appendChild(x); box.appendChild(w); return x;
      };
      function paint3d() {
        place();
        const L = S.w ? E.layer() : null, shape = isShape(L), body = !shape && L && E.body.isBody && E.body.isBody(L);
        const ac = body ? E.body.active(L) : null;
        const key = JSON.stringify([shape ? "s" : body ? "b" : "", L && L.id, L && L.visible, ac && ac.id, ac && ac.features, body && L.smart.scene3d ? L.smart.scene3d.bodies.map((b) => b.id + b.name) : 0, U3.into, scenes().map((x) => x.id + x.name), U3.feat, E.multi ? E.multi.list().length : 0]);
        if (key === U3.key) return;
        if (row.contains(doc.activeElement) && doc.activeElement.tagName === "INPUT") return;        // typing: not under the pointer's feet
        U3.key = key;
        row.classList.toggle("on", !!(shape || body)); box.innerHTML = ""; place();
        if (shape) {
          btn("⬆ Extrude", "Extrude the shape into a 3D body at once (depth 40 - change it here after) - the shape is kept, hidden; the body follows it", () => quick("extrude"), "pc3dExtrude");
          btn("↻ Revolve", "Turn the shape round its left edge, 360° (change the edge / angle after) - draw half a vase, revolve it", () => quick("revolve"), "pc3dRevolve");
          btn("◜ Fillet", "Round the edges - of the body this shape already made, else extrude it with rounded edges", () => quick("fillet"), "pc3dFillet");
          btn("◺ Chamfer", "Bevel the edges - of the body this shape already made, else extrude it with bevelled edges", () => quick("chamfer"), "pc3dChamfer");
          sep();
          btn("⧖ Loft…", "Between two or more picked shapes (Ctrl / Shift + click in Layers), each at a height", () => formDialog("loft"));
          btn("➰ Sweep…", "This shape along a path (a line or a Pen curve)", () => formDialog("sweep"));
          sep();
          const sc = scenes(), ls = (E.body.lastScene && E.body.lastScene()) || sc.slice(-1)[0];
          sel("Into", [["last", ls ? "the last 3D layer (" + ls.name + ")" : "a new 3D layer"]].concat(sc.filter((x) => x !== ls).map((x) => [String(x.id), x.name]), [["new", "a new 3D layer"]]),
            U3.into === "last" || U3.into === "new" || sc.some((x) => String(x.id) === U3.into) ? U3.into : "last", (v) => { U3.into = v; store.set("bar3d.into", v); U3.key = ""; }, "pc3dInto", "The 3D layer (a group of bodies, one view) the new body goes in");
          const u = bodyUsing(L.id); if (u) box.appendChild(Object.assign(doc.createElement("span"), { className: "pc3h", textContent: "· makes " + u.b.name + " in " + u.L.name }));
          return;
        }
        if (!body || !ac) return;
        const X = L.smart.scene3d;
        if (X && X.bodies.length > 1) sel("Body", X.bodies.map((b) => [b.id, b.name || "body"]), ac.id, (v) => { E.body.pickBody(L, v); U3.key = ""; paint3d(); }, "pc3dBody");
        else box.appendChild(Object.assign(doc.createElement("span"), { className: "pc3h", textContent: ac.name || "Body" }));
        const feats = ac.features || [], fk = L.id + "/" + ac.id;
        let fid = U3.feat[fk]; if (!feats.some((f) => f.id === fid)) fid = feats.length ? feats[feats.length - 1].id : null;
        if (fid) {
          sel("", feats.map((f) => [f.id, (ICO[f.type] || "•") + " " + f.name + (f.off ? " (off)" : "")]), fid, (v) => { U3.feat[fk] = v; U3.key = ""; paint3d(); }, "pc3dFeat", "The body's features, first to last - the values of the picked one are beside it");
          const f = feats.find((x) => x.id === fid), one = f.type === "combine" && f.tool && f.tool.features && f.tool.features.length === 1 ? f.tool.features[0] : f;
          if (f.type === "combine") sel("", [["join", "Join"], ["cut", "Cut"], ["intersect", "Intersect"]], f.mode, (v) => setVal(L, f.id, "mode", v), "pc3dMode");
          for (const [k, label, kind, when] of FIELDS[one.type] || []) {
            if (when && !when(one)) continue;
            if (kind === "t") {
              const w = doc.createElement("label"); w.appendChild(doc.createTextNode(label)); const i = doc.createElement("input"); i.type = "text"; i.spellcheck = false; i.value = one[k] == null ? "" : one[k]; i.id = "pc3d_" + k;
              i.title = "A number, a sum or a parameter (40, 2 * w, 10 mm …) - Enter"; i.onchange = () => { const v = i.value.trim(); if (v && v !== String(one[k])) setVal(L, f.id, k, v); };
              i.onkeydown = (e) => { e.stopPropagation(); if (e.key === "Enter") { i.blur(); } if (e.key === "Escape") { i.value = one[k]; i.blur(); } };
              i.onblur = () => { root.setTimeout(() => { U3.key = ""; paint3d(); }, 0); };
              w.appendChild(i); box.appendChild(w);
            } else if (kind === "c") { const w = doc.createElement("label"), c = doc.createElement("input"); c.type = "checkbox"; c.checked = !!one[k]; c.onchange = () => setVal(L, f.id, k, c.checked); w.appendChild(c); w.appendChild(doc.createTextNode(label)); box.appendChild(w); }
            else sel(label, kind, one[k], (v) => setVal(L, f.id, k, v), "pc3d_" + k);
          }
          const w = doc.createElement("label"), on = doc.createElement("input"); on.type = "checkbox"; on.checked = !f.off; on.id = "pc3dOn"; w.title = "On / suppressed (kept, left out)"; on.onchange = () => setVal(L, f.id, "off", on.checked); w.appendChild(on); w.appendChild(doc.createTextNode("on")); box.appendChild(w);
          btn("✎", "Its full dialog", () => E.body.editFeature && E.body.editFeature(L, f));
        }
        sep();
        btn("◜ Fillet", "Round the picked body's edges at once (radius 4, all edges - change them here)", () => addFeat(L, "fillet"), "pc3dAddFillet");
        btn("◺ Chamfer", "Bevel the picked body's edges at once (size 4, all edges)", () => addFeat(L, "chamfer"), "pc3dAddChamfer");
        btn("▢ Shell", "Hollow the picked body (wall 2, open at the top)", () => addFeat(L, "shell"), "pc3dAddShell");
        if (X && X.bodies.length > 1 && E.body.combineDialog) btn("⊕ Combine…", "Join / Cut / Intersect other bodies of this 3D layer into the picked one", () => E.body.combineDialog(L));
        sep();
        btn("⌂", "The home view (the view cube, top left, turns it; the arrow keys move the view like the Sketcher's)", () => E.body.setView && E.body.setView({ yaw: -35, pitch: 25, roll: 0 }, L));
      }
      E.overlayHooks.push(() => paint3d());
      /* the arrow keys with a 3D layer picked: the Sketcher's navigation (not the nudge) */
      const key0 = E.ui.key;
      E.ui.key = (e) => {
        const L = S.w ? E.layer() : null;
        if (L && E.body.isBody && E.body.isBody(L) && !e.altKey && /^Arrow(Up|Down|Left|Right)$/.test(e.key)) return nav3d(e);
        return key0 ? key0(e) : false;
      };
      function nav3d(e) {
        const k = e.key, st = E.stage, w = st.clientWidth, h = st.clientHeight;
        if (e.ctrlKey || e.metaKey) {
          const m = e.shiftKey ? 3 : 1;
          if (k === "ArrowUp" || k === "ArrowDown") { E.zoomAt(Math.pow(1.15, k === "ArrowUp" ? m : -m), w / 2, h / 2); return true; }
          if (k === "ArrowLeft") { S.userView = false; E.fitView(); return true; }
          E.zoomToSel(); return true;
        }
        const d = e.shiftKey ? 1 / 3 : 0.1;
        if (k === "ArrowLeft") S.panX += d * w; else if (k === "ArrowRight") S.panX -= d * w; else if (k === "ArrowUp") S.panY += d * h; else S.panY -= d * h;
        S.userView = true; E.applyView(); return true;
      }
      /* ---- 3.138.0: ON-CANVAS MANIPULATORS (Fusion's) - the picked feature in the bar is an Extrude: a blue ARROW on its end
         face, along the extrude direction; drag it = the Depth (its value beside the pointer as you drag; Shift = steps of
         0.1), let go = rebuilt once - one undo step. Looking straight along it (the arrow would be a dot) it hides. */
      const PB = () => root.PCBody || {};
      const ARROW = 46;                                                  // screen px
      let man = null;                                                    // a drag going: {A, d0, x0, y0, cur}
      function featNow(L) {
        const ac = E.body.active(L); if (!ac) return null;
        const feats = ac.features || [], fk = L.id + "/" + ac.id; let fid = U3.feat[fk]; if (!feats.some((f) => f.id === fid)) fid = feats.length ? feats[feats.length - 1].id : null;
        const f = feats.find((x) => x.id === fid); return f ? { ac, f, one: f.type === "combine" && f.tool && f.tool.features && f.tool.features.length === 1 ? f.tool.features[0] : f } : null;
      }
      /** the arrow of the picked Extrude: {L, fid, d, a (canvas, its base on the end face), u (canvas unit dir), per (canvas px a model unit), sg} | null */
      function arrowOf() {
        const L = S.w ? E.layer() : null; if (!L || !E.body.isBody || !E.body.isBody(L) || !E.body.pointOnCanvas || S.tool !== "move") return null;
        const fn = featNow(L); if (!fn || fn.f.off || fn.one.type !== "extrude") return null;
        const { ac, f, one } = fn, shp = byId(one.sketch);
        const sk = shp && isShape(shp) ? sketchOf(shp) : (ac.snap && ac.snap[one.sketch]) || (f.tool && f.tool.snap && f.tool.snap[one.sketch]) || null;
        if (!sk || !sk.box) return null;
        let d, z; try { const vals = B().resolveParams(ac.params || []).values; d = B().expr(one.dist, vals); z = B().expr(one.z == null ? "0" : one.z, vals); } catch (e) { return null; }
        const end = one.dir === "sym" ? z + d / 2 : z + d, c = [sk.box.w / 2, sk.box.h / 2];
        const xf = PB().itemXf ? PB().itemXf(ac) : (a, b, cc) => [a, b, cc], st = f.type === "combine" && PB().applySteps ? (p) => PB().applySteps(f.steps || [], p) : (p) => p;
        const toC = (p) => { const q = st(p); return E.body.pointOnCanvas(L, xf(q[0], q[1], q[2])); };
        const a = toC([c[0], c[1], end]), a2 = toC([c[0], c[1], end + 1]), dv = [a2[0] - a[0], a2[1] - a[1]], per = Math.hypot(dv[0], dv[1]);
        if (!(per > 0.02)) return null;
        return { L, fid: f.id, d, a, u: [dv[0] / per, dv[1] / per], per, sg: d < 0 ? -1 : 1 };
      }
      const tipOf = (A, z) => [A.a[0] + A.u[0] * A.sg * ARROW / z, A.a[1] + A.u[1] * A.sg * ARROW / z];
      function nearArrow(A, p, z) {
        const t = tipOf(A, z), ab = [t[0] - A.a[0], t[1] - A.a[1]], L2 = ab[0] * ab[0] + ab[1] * ab[1] || 1, k = Math.max(0, Math.min(1, ((p[0] - A.a[0]) * ab[0] + (p[1] - A.a[1]) * ab[1]) / L2));
        return Math.hypot(p[0] - A.a[0] - ab[0] * k, p[1] - A.a[1] - ab[1] * k) * z < 9;
      }
      const niceD = (v, fine) => { const r = fine ? Math.round(v * 10) / 10 : Math.round(v); return Math.abs(r) < (fine ? 0.1 : 1) ? (v < 0 ? -1 : 1) * (fine ? 0.1 : 1) : r; };
      E.overlayHooks.push((g, px) => {
        const A = man ? man.A : arrowOf(); if (!A) return;
        const z = S.zoom || 1, p = px || 1 / z;
        let base = A.a;
        if (man && man.cur != null) { const dd = (man.cur - A.d) * A.per; base = [A.a[0] + A.u[0] * dd, A.a[1] + A.u[1] * dd]; }
        const B2 = Object.assign({}, A, { a: base, sg: man && man.cur != null ? (man.cur < 0 ? -1 : 1) : A.sg }), t = tipOf(B2, z);
        if (man && man.cur != null) { g.strokeStyle = "rgba(38,128,235,.55)"; g.setLineDash([4 * p, 3 * p]); g.lineWidth = 1.5 * p; g.beginPath(); g.moveTo(A.a[0], A.a[1]); g.lineTo(base[0], base[1]); g.stroke(); g.setLineDash([]); }
        g.strokeStyle = "#2680eb"; g.fillStyle = "#2680eb"; g.lineWidth = 3 * p; g.lineCap = "round";
        g.beginPath(); g.moveTo(base[0], base[1]); g.lineTo(t[0], t[1]); g.stroke();
        const ux = (t[0] - base[0]) / (ARROW * p), uy = (t[1] - base[1]) / (ARROW * p), hs = 11 * p;
        g.beginPath(); g.moveTo(t[0] + ux * hs * 0.6, t[1] + uy * hs * 0.6); g.lineTo(t[0] - ux * hs * 0.6 - uy * hs * 0.55, t[1] - uy * hs * 0.6 + ux * hs * 0.55); g.lineTo(t[0] - ux * hs * 0.6 + uy * hs * 0.55, t[1] - uy * hs * 0.6 - ux * hs * 0.55); g.closePath(); g.fill();
        g.beginPath(); g.arc(base[0], base[1], 4 * p, 0, Math.PI * 2); g.fillStyle = "#fff"; g.fill(); g.strokeStyle = "#2680eb"; g.lineWidth = 1.5 * p; g.stroke();
        if (man && man.cur != null) {
          const txt = "Depth " + man.cur; g.font = `600 ${12 * p}px system-ui,sans-serif`; const w = g.measureText(txt).width;
          g.fillStyle = "rgba(20,20,20,.85)"; g.fillRect(t[0] + 10 * p, t[1] - 18 * p, w + 10 * p, 18 * p); g.fillStyle = "#fff"; g.fillText(txt, t[0] + 15 * p, t[1] - 5 * p);
        }
      });
      E.stage.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 || man || !E.pos) return;
        const A = arrowOf(); if (!A) return;
        const p = E.pos(e); if (!nearArrow(A, p, S.zoom || 1)) return;
        e.stopImmediatePropagation(); e.preventDefault();
        man = { A, p0: p, cur: null }; try { E.stage.setPointerCapture(e.pointerId); } catch (er) { /* fine */ }
      }, true);
      E.stage.addEventListener("pointermove", (e) => {
        if (!man) { const A = arrowOf(); if (A && E.pos) E.stage.style.cursor = nearArrow(A, E.pos(e), S.zoom || 1) ? "grab" : ""; return; }
        e.stopImmediatePropagation();
        const p = E.pos(e), along = (p[0] - man.p0[0]) * man.A.u[0] + (p[1] - man.p0[1]) * man.A.u[1];
        man.cur = niceD(man.A.d + along / man.A.per, e.shiftKey); E.stage.style.cursor = "grabbing"; E.drawOverlay();
      }, true);
      E.stage.addEventListener("pointerup", (e) => {
        if (!man) return; e.stopImmediatePropagation();
        const m = man; man = null; E.stage.style.cursor = "";
        if (m.cur == null || m.cur === m.A.d) { E.drawOverlay(); return; }
        setVal(m.A.L, m.A.fid, "dist", String(m.cur)); E.drawOverlay();
      }, true);
      E.bar3d = { paint: () => { U3.key = ""; paint3d(); }, quick, addFeat, setVal, nav3d, bodyUsing, state: U3, arrow: arrowOf, dragging: () => !!man };
    }
  }

  const api = Object.assign({ install }, pure);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PCBodyShape = api;
})(typeof window !== "undefined" ? window : globalThis);
