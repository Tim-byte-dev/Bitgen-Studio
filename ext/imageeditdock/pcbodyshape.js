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
  /** 3.150.0: a sub-path that IS a circle (the editor's ellipse with rx = ry: 4 Béziers on one radius) -> one exact circle - a true
      cylinder / sphere for OpenCascade (its booleans on one are ~4× faster than on the Bézier surface) */
  function circleOf(sub, ox, oy) {
    const P = sub.pts; if (!sub.closed || P.length !== 4) return null;
    const c = [(P[0].x + P[1].x + P[2].x + P[3].x) / 4, (P[0].y + P[1].y + P[2].y + P[3].y) / 4], r = Math.hypot(P[0].x - c[0], P[0].y - c[1]); if (!(r > 1e-6)) return null;
    const cub = (a, b, t) => { const u = 1 - t; return [u * u * u * a.x + 3 * u * u * t * a.ox + 3 * u * t * t * b.ix + t * t * t * b.x, u * u * u * a.y + 3 * u * u * t * a.oy + 3 * u * t * t * b.iy + t * t * t * b.y]; };
    for (let i = 0; i < 4; i++) for (const t of [0, 0.25, 0.5, 0.75]) { const q = cub(P[i], P[(i + 1) % 4], t); if (Math.abs(Math.hypot(q[0] - c[0], q[1] - c[1]) - r) > r * 4e-4) return null; }
    return [{ k: "C", c: [c[0] - ox, oy - c[1]], r }];
  }
  /** 3.150.0: a Bézier piece that IS a circular arc (the editor's ellipse / rounded corners with equal radii) -> a true arc through
      its middle - a revolved half circle is then a true sphere, a rounded corner a true cylinder */
  function arcify(g) {
    if (!g || g.k !== "B") return g;
    const u3 = (t) => { const u = 1 - t; return [0, 1].map((i) => u * u * u * g.a[i] + 3 * u * u * t * g.c1[i] + 3 * u * t * t * g.c2[i] + t * t * t * g.b[i]); };
    const m = u3(0.5), [ax, ay] = g.a, [bx, by] = g.b, [mx, my] = m, d = 2 * (ax * (by - my) + bx * (my - ay) + mx * (ay - by)); if (Math.abs(d) < 1e-9) return g;
    const A2 = ax * ax + ay * ay, B2 = bx * bx + by * by, M2 = mx * mx + my * my, cx = (A2 * (by - my) + B2 * (my - ay) + M2 * (ay - by)) / d, cy = (A2 * (mx - bx) + B2 * (ax - mx) + M2 * (bx - ax)) / d, r = Math.hypot(ax - cx, ay - cy);
    if (!(r > 1e-6) || r > 1e6) return g;
    for (const t of [0.125, 0.25, 0.375, 0.625, 0.75, 0.875]) { const q = u3(t); if (Math.abs(Math.hypot(q[0] - cx, q[1] - cy) - r) > r * 4e-4) return g; }
    // its ends must leave along the circle (the handles square to the radius) - else the arc meets its neighbours at a crease (a letter's bowl)
    const sq = (p, h) => { const t = [h[0] - p[0], h[1] - p[1]], lt = Math.hypot(t[0], t[1]); return lt < 1e-9 || Math.abs((t[0] * (p[0] - cx) + t[1] * (p[1] - cy)) / (lt * r)) < 1e-4; };
    if (!sq(g.a, g.c1) || !sq(g.b, g.c2)) return g;
    return { k: "A", a: g.a, b: g.b, m };
  }
  function pathProfiles(path, box) {
    const ox = box.x, oy = box.y + box.h, loops = [];
    for (const sub of (path && path.subs) || []) {
      if (!sub || !sub.pts || sub.pts.length < 3) continue;                 // open lines / single points have no inside
      const raw = segsOfSub(sub, ox, oy), arcs = raw.map(arcify);   // all its curves arcs (a rounded rect, a half circle) - else as drawn: an arc meeting a free curve (a letter) makes a crease a fillet cannot follow
      const segs = circleOf(sub, ox, oy) || (arcs.every((g, i) => raw[i].k !== "B" || g.k === "A") ? arcs : raw); if (!segs.length) continue;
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
  /* 3.142.0 / 3.143.0: a Fillet / Chamfer's size handle - where it can sit is found by the shared core (static/body3d.js
     sizeRefs / meshDist / triDist / SIZE_K - the 📏 Sketcher's solids use it too) */
  const BDm = () => root.Body3D || (typeof require === "function" ? require("../../static/body3d.js") : null);
  const triDist = (...a) => BDm().triDist(...a), meshDist = (...a) => BDm().meshDist(...a), sizeRefs = (...a) => BDm().sizeRefs(...a);
  const pure = { segsOfSub, pathProfiles, axesOf, AXES, spineOf, triDist, meshDist, sizeRefs };
  Object.defineProperty(pure, "KF", { get: () => BDm().SIZE_K, enumerable: true });

  function install(E) {
    const S = E.S, store = E.store, say = E.say || (() => {});
    if (!E.ui || !E.ui.addCmd || !E.ui.dialog) return;
    const BD = () => root.Body3D, esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const byId = (id) => S.layers.find((L) => String(L.id) === String(id)) || null;
    const isText = (L) => !!L && L.type === "text" && !!L.text && !L.text.path && !L.text.vertical && !L.text.warp;   // 3.147.0: a TEXT layer is a profile too (its letters' outlines) - it stays editable
    const isShape = (L) => (!!L && L.type === "shape" && !!L.shape && L.shape.kind !== "line") || isText(L);
    /* 3.147.0 (Tim: "can we keep the text editable"): a text layer's outlines come from its font FILE (pctype outlinesOf -
       async), so they are kept per layer and worked out again when the text changes (the string, font, size, place …);
       until then the last outlines (or the body's own copy of the sketch) build it, and once they are in the 3D layers
       are checked again (an overlay draw -> pcbody's scheduleCheck) - so the body follows the text, quietly. */
    const textCache = new Map();                                       // layer id -> {key, path, pending}
    function textPath(L) {
      const key = JSON.stringify(L.text), c = textCache.get(L.id);
      if (c && c.key === key) return c.path;
      if (!(c && c.pending === key) && E.type && E.type.outlinesOf) {
        const was = c ? c.path : null; textCache.set(L.id, { key: c ? c.key : null, path: was, pending: key });
        Promise.resolve(E.type.outlinesOf(JSON.parse(key))).then((r) => {
          const now = textCache.get(L.id); if (!now || now.pending !== key) return;
          textCache.set(L.id, r && !r.err && r.path && r.path.subs && r.path.subs.length ? { key, path: r.path } : { key, path: was, err: r && r.err });
          if (r && r.err) say("T " + L.name + ": " + r.err);
          if (E.drawOverlay) E.drawOverlay();
        }).catch(() => { const now = textCache.get(L.id); if (now && now.pending === key) textCache.set(L.id, { key, path: was }); });
      }
      return c ? c.path : null;
    }
    const clone = (o) => JSON.parse(JSON.stringify(o));
    /** the shape layer as a sketch stand-in for a body feature (pcbody.js sketchFor -> body3d.js plan) */
    function sketchOf(L) {
      if (!PP() || !(L && ((L.type === "shape" && L.shape) || isText(L)))) return null;   // 3.132.0: a line too (a Sweep's path); 3.147.0: a text layer
      const path = isText(L) ? textPath(L) : PP().fromShape(L.shape), box = path && PP().bbox(path); if (!box || !(box.w > 0 || box.h > 0)) return null;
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
        const fill = shapeL.shape && shapeL.shape.fillOn !== false && typeof shapeL.shape.fill === "string" && /^#[0-9a-f]{6}$/i.test(shapeL.shape.fill) ? shapeL.shape.fill : null;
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
      if (E.bar3d && E.bar3d.onFace && E.bar3d.onFace()) return E.bar3d.toFace([f], shapes, f.type === "sweep" ? shapes[1] : shapes[0]);   // 3.141.0: sketched on a face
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
      U3.mode = store.get("bar3d.pick", "body"); U3.pick = null; U3.sel = []; U3.holeAdd = store.get("bar3d.holeAdd", true) !== false;   // 3.152.0   // 3.145.0: U3.sel = more picks (Shift / Alt loop / Ctrl+Alt ring)      // 3.139.0: what a click picks on a body - body | face | edge | vertex | any
      const EDGES = [["all", "All"], ["top", "Top"], ["bottom", "Bottom"], ["vertical", "Vertical"], ["horizontal", "Horizontal"]];
      const AX6 = [["x", "X"], ["y", "Y"], ["z", "Z"], ["-x", "−X"], ["-y", "−Y"], ["-z", "−Z"]];   // 3.148.0
      const DIRS = [["out", "Out (away from the body)"], ["x", "+X"], ["y", "+Y"], ["z", "+Z"], ["-x", "−X"], ["-y", "−Y"], ["-z", "−Z"], ["free", "Free (moved - drag its ring / G)"]];
      const FIELDS = {
        extrude: [["dist", "Depth", "t"], ["dir", "", [["one", "One side"], ["sym", "Symmetric"], ["two", "Two sides"]]], ["dist2", "Other side", "t", (f) => f.dir === "two"]],
        revolve: [["angle", "Angle °", "t"], ["axis", "Round", AXES, (f) => AXES.some(([v]) => v === f.axis)]],
        fillet: [["radius", "Radius", "t"], ["edges", "Edges", EDGES]], chamfer: [["dist", "Size", "t"], ["edges", "Edges", EDGES]],
        shell: [["thick", "Wall", "t"], ["face", "Open", [["top", "Top"], ["bottom", "Bottom"], ["none", "Closed"]]]],
        loft: [["ruled", "Ruled", "c"]], split: [["offset", "At", "t"]],
        pushface: [["dist", "Distance", "t"]],                       // 3.139.0: a picked face / edge / vertex extruded
        edgeface: [["dist", "Length", "t"], ["dir", "Direction", DIRS], ["vec", "Move", "v3", (f) => f.dir === "free"]], vertline: [["dist", "Length", "t"], ["dir", "Direction", DIRS], ["vec", "Move", "v3", (f) => f.dir === "free"]],   // 3.144.0: + free (X / Y / Z)
        vmove: [["vec", "Move", "vm3"]], offsetface: [["inset", "Inset", "t"], ["depth", "Depth", "t"]],   // 3.145.0
        pattern: [["of", "Of", "of"], ["kind", "", [["rect", "Rectangular"], ["circ", "Circular"]]], ["dir", "Along", AX6, (f) => f.kind === "rect"], ["count", "Count", "t"], ["spacing", "Spacing", "t", (f) => f.kind === "rect"],
          ["count2", "× rows", "t", (f) => f.kind === "rect"], ["dir2", "along", AX6, (f) => f.kind === "rect" && f.count2 !== "1"], ["spacing2", "apart", "t", (f) => f.kind === "rect" && f.count2 !== "1"],
          ["axis", "Round", AX6.slice(0, 3), (f) => f.kind === "circ"], ["angle", "Angle °", "t", (f) => f.kind === "circ"]],   // 3.148.0
        mirror: [["of", "Of", "of"], ["axis", "Across", [["x", "X (its middle)"], ["y", "Y (its middle)"], ["z", "Z (its middle)"], ["face", "the picked face"], ["plane", "a plane"]]], ["planeId", "", "plane", (f) => f.axis === "plane"]],
        dimface: [["value", "Distance", "t"], ["move", "Move", [["b", "the 2nd face"], ["a", "the 1st face"], ["sym", "both, half each"]]]],   // 3.153.0
        hole: [["kind", "", [["simple", "Simple"], ["cbore", "Counterbore"], ["csink", "Countersink"]]], ["dia", "⌀", "t"], ["thru", "Through all", "c"], ["depth", "Depth", "t", (f) => !f.thru],   // 3.151.0
          ["cbDia", "Bore ⌀", "t", (f) => f.kind === "cbore"], ["cbDepth", "Bore depth", "t", (f) => f.kind === "cbore"], ["csDia", "Sink ⌀", "t", (f) => f.kind === "csink"], ["csAngle", "Sink °", "t", (f) => f.kind === "csink"],
          ["tip", "", [["flat", "Flat bottom"], ["drill", "Drill point 118°"]], (f) => !f.thru]],
        wrap: [["map", "Wrap", [["cyl", "Round an axis"], ["sphere", "Round its middle"], ["plane", "Straight on"], ["even", "All over, evenly"]]],   // 3.150.0
          ["axis", "Axis", [["x", "X"], ["y", "Y"], ["z", "Z"]], (f) => f.map !== "even"], ["fit", "", [["around", "Stretched all round"], ["own", "Its own size"]], (f) => f.map !== "even"],
          ["prof", "", [["flat", "Flat (its outline)"], ["round", "Round (a dimple / dome)"]]], ["depth", "Depth", "t"],
          ["rep", "×", "t", (f) => f.map !== "even"], ["rep2", "× rows", "t", (f) => f.map !== "even"], ["gap", "Gap %", "t", (f) => f.map !== "even"], ["count", "Count", "t", (f) => f.map === "even"], ["size", "Size", "t", (f) => f.map === "even"]],
        plane: [["dist", "Offset", "t", (f) => f.how === "offset"], ["angle", "Angle °", "t", (f) => f.how === "angle"]],   // 3.149.0: a construction plane
      };
      const ICO = { extrude: "⬆", revolve: "↻", fillet: "◜", chamfer: "◺", shell: "▢", loft: "⧖", sweep: "➰", combine: "⊕", split: "⫽", pushface: "⬆", edgeface: "▱", vertline: "╱", vmove: "✥", offsetface: "⧈", pattern: "⊞", plane: "◇", wrap: "◍", hole: "⊙", dimface: "↔", mirror: "⇋" };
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
      const fillOf = (L) => { const s = L.shape; if (!s) return null; return s.fillOn !== false && typeof s.fill === "string" && /^#[0-9a-f]{6}$/i.test(s.fill) ? s.fill : null; };
      /** ⬆ ↻ ◜ ◺ with a shape picked: a body at once, in a 3D layer */
      function quick(type) {
        const L = E.layer(); if (!isShape(L)) return say("🧊 pick a closed vector shape first");
        const sk = sketchOf(L); if (!sk || !sk.shapeProfiles.length) return say(isText(L) ? `T ${L.name}: reading the font for its outlines - one moment` : `🧊 ${L.name} has no closed outline to make a body of`);
        if (E.body.busy && E.body.busy()) return say("🧊 still building - one moment");
        if (type === "fillet" || type === "chamfer") { const u = bodyUsing(L.id); if (u) { pickLayer(u.L); E.body.pickBody(u.L, u.b.id, true); return addFeat(u.L, type); } }
        const base = type === "revolve" ? "revolve" : "extrude";
        const tx = isText(L) || !!(L.shape && L.shape.fromText), th = Math.max(1, sk.box.h);       // 3.146.0: text from 'T Text on face': a depth and an edge for its size, the letters' top edges
        const f = B().normFeature({ type: base, sketch: L.id, fromShape: true, mode: "new", dist: tx ? String(niceOf(th * 0.3)) : "40", dir: "one", axis: "left", angle: "360" }); f.name = base === "extrude" ? "Extrude1" : "Revolve1";
        const er = tx ? String(Math.max(0.5, niceOf(th * 0.04))) : "4", ew = tx ? (U3.plane && U3.plane.mode === "cut" ? "bottom" : "top") : "all";   // engraved: its floor
        const more = type === "fillet" ? [B().normFeature({ type: "fillet", radius: er, edges: ew })] : type === "chamfer" ? [B().normFeature({ type: "chamfer", dist: er, edges: ew })] : [];
        if (more[0]) more[0].name = more[0].type === "fillet" ? "Fillet1" : "Chamfer1";
        if (planeNow()) return toFace([f].concat(more), [L], L);       // 3.141.0: sketched on a face - onto that face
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
        if (E.body.liveEnd) E.body.liveEnd(T, true);                    // 3.144.0: a live preview (a drag) ends - the commit draws it
        const b2 = clone(E.body.active(T)), f = b2.features.find((x) => x.id === fid); if (!f) { E.refresh(); return; }
        const one = withVal(b2, fid, k, v); if (!one) { E.refresh(); U3.key = ""; paint3d(); return say("🧊 " + f.name + ": the move is 0 - nothing to extrude"); }
        if (k !== "off" && k !== "mode" && typeof v === "string") { try { const vals = B().resolveParams(b2.params || []).values; if (["dir", "axis", "edges", "face", "of", "kind", "dir2", "planeId", "map", "fit", "prof", "tip", "move"].includes(k)) throw 0; B().expr(v, vals); } catch (e) { if (e && e.message) { E.refresh(); U3.key = ""; paint3d(); return say("🧊 " + f.name + ": " + e.message); } } }
        return E.body.commit(T, b2, "🧊 " + (one.name || f.name).toLowerCase() + " " + k).then(() => { U3.key = ""; paint3d(); });
      }
      /** 3.144.0: value k of feature fid set in body b (a combine's single tool feature for its values) -> the feature changed | null;
          k "vec3" = an edge / vertex extrusion moved freely ([x, y, z] from its start: dir free, vec, dist = its length) */
      function withVal(b, fid, k, v) {
        const f = b.features.find((x) => x.id === fid); if (!f) return null;
        const one = f.type === "combine" && k !== "mode" && f.tool && f.tool.features && f.tool.features.length === 1 ? f.tool.features[0] : f;
        if (k === "off") { f.off = !v; return one; }
        if (k === "vmove3") { if (!(Math.hypot(v[0], v[1], v[2]) > 1e-6) || !Array.isArray(one.moves)) return null; one.moves = one.moves.map((m) => ({ p: m.p, d: v.slice() })); return one; }   // 3.145.0
        if (k === "vec3") { const l = Math.hypot(v[0], v[1], v[2]); if (!(l > 1e-6)) return null; one.dir = "free"; one.vec = v.map((x) => Math.round(x * 1e4) / 1e4); one.dist = String(Math.round(l * 1e4) / 1e4); return one; }
        if (k === "dir" && v === "free" && one.dir !== "free") one.vec = B().dirVec(one).map((x) => Math.round(x * 1e6) / 1e6);   // free from where it points now
        if (k === "axis" && v === "plane" && one.type === "mirror" && !b.features.some((x) => x.id === one.planeId)) { const pl = b.features.slice(0, b.features.indexOf(f)).filter((x) => x.type === "plane"); one.planeId = pl.length ? pl[pl.length - 1].id : null; }   // 3.149.0
        one[k] = v; return one;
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
        if (isText(L)) textPath(L);                                       // 3.147.0: its outlines read ahead
        const ac = body ? E.body.active(L) : null;
        const key = JSON.stringify([shape ? "s" : body ? "b" : "", L && L.id, L && L.visible, ac && ac.id, ac && ac.features, body && L.smart.scene3d ? L.smart.scene3d.bodies.map((b) => b.id + b.name) : 0, U3.into, scenes().map((x) => x.id + x.name), U3.feat, E.multi ? E.multi.list().length : 0, U3.mode, U3.pick ? [U3.pick.L, U3.pick.bid, U3.pick.kind, U3.pick.ref.p] : 0, (U3.sel || []).length, U3.plane ? [U3.plane.L, U3.plane.bid, U3.plane.mode] : 0, shape && E.shapeCons ? E.shapeCons.key(L) : 0]);   // 3.155.0: + the 📐 state
        if (key === U3.key) return;
        if (row.contains(doc.activeElement) && doc.activeElement.tagName === "INPUT") return;        // typing: not under the pointer's feet
        U3.key = key;
        row.classList.toggle("on", !!(shape || body)); box.innerHTML = ""; place();
        if (shape) {
          if (E.shapeCons && !isText(L) && E.shapeCons.renderBar(box, L, btn, sep)) return;   // 3.155.0: 📐 Constraints - on: its buttons in place of the 3D ones (pcshapecons.js)
          btn("⬆ Extrude", "Extrude the shape into a 3D body at once (depth 40 - change it here after) - the shape is kept, hidden; the body follows it", () => quick("extrude"), "pc3dExtrude");
          btn("↻ Revolve", "Turn the shape round its left edge, 360° (change the edge / angle after) - draw half a vase, revolve it", () => quick("revolve"), "pc3dRevolve");
          btn("◜ Fillet", "Round the edges - of the body this shape already made, else extrude it with rounded edges", () => quick("fillet"), "pc3dFillet");
          btn("◺ Chamfer", "Bevel the edges - of the body this shape already made, else extrude it with bevelled edges", () => quick("chamfer"), "pc3dChamfer");
          sep();
          btn("⧖ Loft…", "Between two or more picked shapes (Ctrl / Shift + click in Layers), each at a height", () => formDialog("loft"));
          btn("➰ Sweep…", "This shape along a path (a line or a Pen curve)", () => formDialog("sweep"));
          sep();
          const pl = planeNow();
          if (pl) {                                                       // 3.141.0: drawn on a face - the tools put it there
            box.appendChild(Object.assign(doc.createElement("span"), { className: "pc3h", textContent: "✎ on a face of " + (pl.b.name || "the body") }));
            sel("", [["join", "Join"], ["cut", "Cut"]], U3.plane.mode || "join", (v) => { U3.plane.mode = v; U3.key = ""; }, "pc3dFaceMode", "Join it to the body (out of the face) or Cut it into the body");
            btn("✕", "Off the face (the tools make bodies of their own again)", () => { U3.plane = null; U3.key = ""; paint3d(); E.drawOverlay(); }, "pc3dFaceOff");
            return;
          }
          const sc = scenes(), ls = (E.body.lastScene && E.body.lastScene()) || sc.slice(-1)[0];
          sel("Into", [["last", ls ? "the last 3D layer (" + ls.name + ")" : "a new 3D layer"]].concat(sc.filter((x) => x !== ls).map((x) => [String(x.id), x.name]), [["new", "a new 3D layer"]]),
            U3.into === "last" || U3.into === "new" || sc.some((x) => String(x.id) === U3.into) ? U3.into : "last", (v) => { U3.into = v; store.set("bar3d.into", v); U3.key = ""; }, "pc3dInto", "The 3D layer (a group of bodies, one view) the new body goes in");
          const u = bodyUsing(L.id); if (u) box.appendChild(Object.assign(doc.createElement("span"), { className: "pc3h", textContent: "· makes " + u.b.name + " in " + u.L.name }));
          if (sc.length && !u) btn("◍ Wrap onto body", "Wrap this shape's outlines (a pattern, text, a logo …) round the picked body of the Into 3D layer - each piece pressed in (or raised) along the surface where it lands; the layer is kept, hidden - edit it and the body follows", () => wrapOnto(L), "pc3dWrap");   // 3.150.0
          return;
        }
        if (!body || !ac) return;
        const X = L.smart.scene3d;
        // 3.139.0: Pick ▾ - a click on the body picks a face / an edge / a vertex (Fusion's selection filter); then ⬆ Extrude it
        sel("Pick", [["body", "Body"], ["face", "Face"], ["edge", "Edge"], ["vertex", "Vertex"], ["any", "Face / edge / vertex"]], U3.mode, (v) => { U3.mode = v; store.set("bar3d.pick", v); if (v === "body") { U3.pick = null; U3.sel = []; } U3.key = ""; paint3d(); E.drawOverlay(); }, "pc3dPickMode", "What a click on a body picks (the Move tool): the body, or one of its faces / edges / vertices to extrude");
        const pk = U3.pick && U3.pick.L === L.id && X && X.bodies.some((b) => b.id === U3.pick.bid) ? U3.pick : null;
        const pks = pk ? allPicks(L) : [];
        if (pks.length > 1) {                                             // 3.145.0: many picked (Shift / loop / ring)
          const n = (k) => pks.filter((x) => x.kind === k).length, words = ["face", "edge", "vertex"].filter((k) => n(k)).map((k) => n(k) + " " + (k === "vertex" ? (n(k) > 1 ? "vertices" : "vertex") : k + (n(k) > 1 ? "s" : "")));
          box.appendChild(Object.assign(doc.createElement("span"), { className: "pc3h", textContent: words.join(" + ") + " picked" }));
          btn("✥ Move (G)", "Move them all by the same amount - the body's own corners (Blender's G): X / Y / Z = one axis, Shift = fine, click = done, Esc = put back", () => { const Gq = moveGq(L); if (Gq) startGrab(Gq, lastQ || Gq.c, true, true); }, "pc3dMoveSel");
          btn("⬆ Extrude all (E)", "Extrude every pick: faces pushed, edges -> new faces, vertices -> new edges (then move them together)", () => Promise.resolve(extrudePick(L)).then((ids) => { const Gq = multiGq(L, ids || []); if (Gq) startGrab(Gq, lastQ || Gq.c, true, true); }), "pc3dExtPick");
          if (n("edge")) { btn("◜ Fillet edges", "Round just the picked edges (Fusion's fillet) - then drag the handle on the edge, the body follows live", () => filletPick(L, "fillet"), "pc3dFilletPick"); btn("◺ Chamfer edges", "Bevel just the picked edges - then drag the handle", () => filletPick(L, "chamfer"), "pc3dChamferPick"); }   // 3.146.0
          if (n("face")) btn("⧈ Offset (I)", "Offset the picked faces' outlines into them (an inset) - each face split, the inner one to push", () => offsetPick(L), "pc3dOffset");
          if (n("face") === 2 && pks.length === 2) {                      // 3.153.0: two parallel faces - a driving dimension / flush
            const [B2, A2] = pks, dt = A2.ref.n[0] * B2.ref.n[0] + A2.ref.n[1] * B2.ref.n[1] + A2.ref.n[2] * B2.ref.n[2];
            if (Math.abs(dt) > 0.9999) { btn("↔ Dimension", "A driving distance between the two faces: type it (or drag its arrow) - the 2nd face moves to keep it, even when earlier features change the body", () => addDim(L, false), "pc3dDim"); if (dt > 0) btn("≡ Flush", "Make the 2nd face flush with the 1st (a distance of 0 - it stays flush)", () => addDim(L, true), "pc3dFlush"); }
          }
          if (n("face")) btn("⊙ Holes", "A hole where each face was clicked (one feature - Simple / Counterbore / Countersink, ⌀, Depth or Through all in the bar after)", () => addHole(L), "pc3dHole");   // 3.151.0
          btn("✕", "Pick nothing", () => { U3.pick = null; U3.sel = []; U3.key = ""; paint3d(); E.drawOverlay(); }, "pc3dPickNone");
          sep();
        } else if (pk && pk.kind === "plane") {                           // 3.149.0: a construction plane picked
          box.appendChild(Object.assign(doc.createElement("span"), { className: "pc3h", textContent: "◇ " + pk.name + " picked" }));
          btn("✎ Sketch on plane", "Use this plane as the drawing plane: the view looks straight at it - draw a shape, pick it, then ⬆ Extrude / ↻ Revolve / ⧖ Loft / ➰ Sweep put it on the plane", () => sketchOnFace(L, pk), "pc3dSketchFace");
          btn("⊥ Look at", "Turn the view to look straight at this plane", () => lookAtFace(L, pk.bid, pk.ref.n), "pc3dLookAt");
          btn("⇋ Mirror across it", "The feature in the bar (or the whole body) mirrored across this plane - it follows the plane", () => addPattern(L, "mirror"), "pc3dMirrorPlane");
          btn("⊙ Hole", "A hole from the plane where you clicked it, into the body along the plane's normal", () => addHole(L), "pc3dHole");   // 3.151.0
          btn("✕", "Pick nothing", () => { U3.pick = null; U3.sel = []; U3.key = ""; paint3d(); E.drawOverlay(); }, "pc3dPickNone");
          sep();
        } else if (pk) {
          const what = { face: "face", edge: "edge", vertex: "vertex" }[pk.kind];
          btn("✥ Move (G)", "Move the picked " + what + " - the body's own corners move with it (Blender's G): X / Y / Z = one axis, Shift = fine, click = done, Esc = put back", () => { const Gq = moveGq(L); if (Gq) startGrab(Gq, lastQ || Gq.c, true, true); }, "pc3dMoveSel");
          if (pk.kind === "edge") { btn("◜ Fillet edge", "Round just this edge (Fusion's fillet; Shift+click / Alt+click for more) - then drag the handle on it, the body follows live", () => filletPick(L, "fillet"), "pc3dFilletPick"); btn("◺ Chamfer edge", "Bevel just this edge - then drag the handle on it", () => filletPick(L, "chamfer"), "pc3dChamferPick"); }   // 3.146.0
          if (pk.kind === "face") btn("T Text on face…", "Type text on this face: it turns to look at the face, the text becomes a shape (its letters' outlines) on it - then ⬆ Extrude / ◜ Fillet / ◺ Chamfer put the letters on the face (Join = raised, Cut = engraved)", () => textDialog(L, pk), "pc3dTextFace");   // 3.146.0
          if (pk.kind === "face") btn("⊙ Hole", "A hole right where you clicked the face (Fusion's Hole): Simple / Counterbore / Countersink, ⌀, Depth or Through all, a drill point - in the bar after; drag its arrow for the depth; ⊞ Pattern it for a row", () => addHole(L), "pc3dHole");   // 3.151.0
          if (pk.kind === "face") btn("⧈ Offset (I)", "Offset the face's outline into it (an inset, Blender's I / SketchUp's Offset) - the face split, the inner one to push; Depth pushes / sinks it at once", () => offsetPick(L), "pc3dOffset");
          btn("⬆ Extrude " + what, { face: "Push / pull the picked face along its normal (a minus = a pocket)", edge: "Sweep the picked edge into a NEW FACE", vertex: "Pull the picked vertex into a NEW EDGE" }[pk.kind] + " - then drag its arrow or type the distance", () => extrudePick(L), "pc3dExtPick");
          if (pk.kind === "face") {                                        // 3.141.0
            btn("✎ Sketch on face", "Use this face as the drawing plane: the view turns to look straight at it - draw a shape on it (any shape tool), pick the shape, then ⬆ Extrude / ↻ Revolve / ⧖ Loft / ➰ Sweep put it ON the face (Join or Cut)", () => sketchOnFace(L, pk), "pc3dSketchFace");
            btn("⊥ Look at", "Turn the view to look straight at this face", () => lookAtFace(L, pk.bid, pk.ref.n), "pc3dLookAt");
          }
          sep();
        } else if (U3.plane && U3.plane.L === L.id) {
          btn("⊥ Look at the face", "Look straight at the face being sketched on", () => lookAtFace(L, U3.plane.bid, U3.plane.n), "pc3dLookAt");
          btn("✕ Off the face", "Stop sketching on the face", () => { U3.plane = null; U3.key = ""; paint3d(); E.drawOverlay(); }, "pc3dFaceOff"); sep();
        } else if (U3.mode !== "body") { box.appendChild(Object.assign(doc.createElement("span"), { className: "pc3h", textContent: "click a " + (U3.mode === "any" ? "face, edge or vertex" : U3.mode) + " of the body" })); sep(); }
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
            } else if (kind === "of") {                                     // 3.148.0: what a Pattern / Mirror repeats - a feature with material of its own, or the whole body
              const before = feats.slice(0, feats.findIndex((x) => x.id === f.id)).filter((x) => MAKES(x));
              sel(label, [["", "the whole body"]].concat(before.map((x) => [x.id, (ICO[x.type] || "•") + " " + x.name])), one.of || "", (v) => setVal(L, f.id, "of", v), "pc3d_of", "What it repeats: a feature that adds or cuts material (a boss, a pocket, raised text …) or the whole body so far");
            } else if (kind === "plane") {                                  // 3.149.0: a construction plane made before it
              const pls = feats.slice(0, feats.findIndex((x) => x.id === f.id)).filter((x) => x.type === "plane");
              sel(label, pls.length ? pls.map((x) => [x.id, "◇ " + x.name]) : [["", "(no plane before it - ◇ Plane first)"]], one.planeId || "", (v) => setVal(L, f.id, "planeId", v), "pc3d_planeId", "The construction plane it is mirrored across (it follows the plane)");
            } else if (kind === "v3" || kind === "vm3") {                   // 3.144.0: a free move's X / Y / Z (from the edge / vertex); 3.145.0: a Move's
              let V = [0, 0, 0];
              if (kind === "vm3") V = ((one.moves && one.moves[0] && one.moves[0].d) || [0, 0, 0]).map((x) => Math.round(x * 1000) / 1000);
              else try { const dd = B().expr(one.dist, B().resolveParams(ac.params || []).values), u = B().dirVec(one); V = u.map((x) => Math.round(x * dd * 1000) / 1000); } catch (e) { /* the length is a sum that does not work */ }
              ["x", "y", "z"].forEach((ax, j) => {
                const w = doc.createElement("label"); w.appendChild(doc.createTextNode(ax.toUpperCase())); const i = doc.createElement("input"); i.type = "text"; i.spellcheck = false; i.value = V[j]; i.id = "pc3d_v" + ax; i.style.width = "48px";
                i.title = "How far the " + (one.type === "edgeface" ? "edge" : one.type === "vmove" ? "corners" : "vertex") + " moved along the body's " + ax.toUpperCase() + " (a number) - Enter";
                i.onchange = () => { const n = parseFloat(i.value); if (!Number.isFinite(n)) { i.value = V[j]; return; } const V2 = V.slice(); V2[j] = n; setVal(L, f.id, kind === "vm3" ? "vmove3" : "vec3", V2); };
                i.onkeydown = (e) => { e.stopPropagation(); if (e.key === "Enter") i.blur(); if (e.key === "Escape") { i.value = V[j]; i.blur(); } };
                i.onblur = () => { root.setTimeout(() => { U3.key = ""; paint3d(); }, 0); };
                w.appendChild(i); box.appendChild(w);
              });
            } else if (kind === "c") { const w = doc.createElement("label"), c = doc.createElement("input"); c.type = "checkbox"; c.checked = !!one[k]; c.onchange = () => setVal(L, f.id, k, c.checked); w.appendChild(c); w.appendChild(doc.createTextNode(label)); box.appendChild(w); }
            else sel(label, k === "edges" && one.edges === "picked" ? kind.concat([["picked", "Picked (" + (one.refs || []).length + ")"]]) : kind, one[k], (v) => setVal(L, f.id, k, v), "pc3d_" + k);   // 3.146.0
          }
          const TL = one && one.sketch != null ? byId(one.sketch) : null;   // 3.147.0: its profile is a TEXT layer - edit the text here, the body follows
          if (isText(TL)) {
            const tf = (label, id, val, w, apply, title) => { const lb = doc.createElement("label"); lb.appendChild(doc.createTextNode(label)); const i = doc.createElement("input"); i.type = "text"; i.spellcheck = false; i.id = id; i.value = val; i.style.width = w; i.title = title;
              i.onchange = () => { const v = i.value; if (v.trim() !== "" && v !== String(val)) apply(v); };
              i.onkeydown = (e) => { e.stopPropagation(); if (e.key === "Enter") i.blur(); if (e.key === "Escape") { i.value = val; i.blur(); } };
              i.onblur = () => { root.setTimeout(() => { U3.key = ""; paint3d(); }, 0); }; lb.appendChild(i); box.appendChild(lb); };
            tf("Text", "pc3dText", TL.text.str, "110px", (v) => editText(TL, { str: v }), "The text (it stays editable: the letters on the body follow it)");
            tf("Font", "pc3dTextFont", TL.text.font, "90px", (v) => editText(TL, { font: v.trim() }), "The font (its file is read for the letters' outlines)");
            tf("Size", "pc3dTextSize", TL.text.size, "44px", (v) => { const n = parseFloat(v); if (n > 0) editText(TL, { size: n }); }, "The text's size (px on the canvas)");
          }
          const w = doc.createElement("label"), on = doc.createElement("input"); on.type = "checkbox"; on.checked = !f.off; on.id = "pc3dOn"; w.title = "On / suppressed (kept, left out)"; on.onchange = () => setVal(L, f.id, "off", on.checked); w.appendChild(on); w.appendChild(doc.createTextNode("on")); box.appendChild(w);
          if (f.type === "hole") {                                         // 3.152.0: more holes by clicking (any Pick mode), Alt+click one = out
            const w = doc.createElement("label"), c = doc.createElement("input"); c.type = "checkbox"; c.checked = !!U3.holeAdd; c.id = "pc3dHoleAdd";
            w.title = "On: a click on a face of the body adds another hole there; Alt+click a hole (its rim or middle) takes it out"; c.onchange = () => { U3.holeAdd = c.checked; store.set("bar3d.holeAdd", c.checked); U3.key = ""; paint3d(); E.drawOverlay(); };
            w.appendChild(c); w.appendChild(doc.createTextNode("＋ click = a hole (" + (one.pts || []).length + ")")); box.appendChild(w);
          }
          if (f.type === "plane") { const pp = planePick(L, ac, f.id); if (pp) { btn("✎ Sketch on plane", "Use this plane as the drawing plane: the view looks straight at it - draw a shape, pick it, ⬆ Extrude / ↻ Revolve … put it on the plane", () => sketchOnFace(L, pp), "pc3dSketchPlane"); btn("⊥", "Look straight at the plane", () => lookAtFace(L, ac.id, pp.ref.n), "pc3dLookPlane"); } }   // 3.149.0
          btn("✎", "Its full dialog", () => E.body.editFeature && E.body.editFeature(L, f));
        }
        sep();
        btn("◜ Fillet", "Round the picked body's edges at once (radius 4, all edges - change them here)", () => addFeat(L, "fillet"), "pc3dAddFillet");
        btn("◺ Chamfer", "Bevel the picked body's edges at once (size 4, all edges)", () => addFeat(L, "chamfer"), "pc3dAddChamfer");
        btn("▢ Shell", "Hollow the picked body (wall 2, open at the top)", () => addFeat(L, "shell"), "pc3dAddShell");
        btn("⊞ Pattern", "Copies of the feature picked here (a boss, a pocket, raised text …) - or of the whole body - in a row / grid or round an axis; drag its arrow for the spacing", () => addPattern(L, "pattern"), "pc3dPattern");   // 3.148.0
        btn("⇋ Mirror", "The feature picked here (or the whole body) mirrored - across the body's middle, a picked face or a plane", () => addPattern(L, "mirror"), "pc3dMirror");
        btn("◇ Plane", "A construction plane: offset from a picked face, midway between two picked faces, at an angle hinged on a picked edge, or through three picked vertices - sketch on it, mirror across it", () => addPlane(L), "pc3dPlane");   // 3.149.0
        sel("", [["", "◍ Texture…"], ["dimples", "Dimples (a golf ball)"], ["knurl", "Knurl (a grip)"], ["bumps", "Bumps"]], "", (v) => { if (v) addTexture(L, v); }, "pc3dTexture", "A texture all over the body: a small pattern layer (kept, hidden - edit it) wrapped round it, each piece pressed in or raised along the surface (◍ Wrap - its values in the bar after)");   // 3.150.0
        if (X && X.bodies.length > 1 && E.body.combineDialog) btn("⊕ Combine…", "Join / Cut / Intersect other bodies of this 3D layer into the picked one", () => E.body.combineDialog(L));
        sep();
        { const w = doc.createElement("label"), c = doc.createElement("input"); c.type = "checkbox"; c.checked = ac.look ? ac.look.edges !== false : true; c.id = "pc3dLines"; w.title = "Draw the body's edges as lines (off = a cleaner, more realistic look; the ✨ AI always sees it without lines)"; c.onchange = () => { if (E.body.setLook) E.body.setLook({ edges: c.checked }, L); }; w.appendChild(c); w.appendChild(doc.createTextNode("Lines")); box.appendChild(w); }   // 3.145.0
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
      /** the arrow of the picked Extrude: {L, fid, d, a (canvas, its base on the end face), u (canvas unit dir), per (canvas px a model unit), sg, k} | null;
          3.142.0: which = 2 - a "Two sides" extrude's OTHER side (its Other side value, k "dist2", pointing down the extrude) */
      function arrowOf(which) {
        const L = S.w ? E.layer() : null; if (!L || !E.body.isBody || !E.body.isBody(L) || !E.body.pointOnCanvas || S.tool !== "move") return null;
        const fn = featNow(L); if (!fn || fn.f.off || !["extrude", "pushface", "edgeface", "vertline", "offsetface", "pattern", "plane", "hole", "dimface"].includes(fn.one.type)) return null;
        if (fn.one.type === "hole" && (fn.one.thru || !fn.one.pts.length)) return null;   // 3.151.0: a blind hole's arrow = its Depth (at its first point, into the body)
        if (fn.one.type === "plane" && fn.one.how !== "offset") return null;   // 3.149.0: an offset plane's arrow = its Offset
        if (fn.one.type === "pattern") return patternArrow(L, fn, which);   // 3.148.0
        const { ac, f, one } = fn, two = which === 2;
        if (two && !(one.type === "extrude" && one.dir === "two")) return null;
        const ofs = one.type === "offsetface" || one.type === "hole";      // 3.145.0: an Offset's Depth; 3.151.0: a hole's
        const dim = one.type === "dimface";                                // 3.153.0: a dimension's arrow = its Distance, on the 2nd face
        let d; try { d = B().expr(two ? (one.dist2 == null ? "0" : one.dist2) : ofs ? one.depth : dim ? one.value : one.dist, B().resolveParams(ac.params || []).values); } catch (e) { return null; }
        let endP, dirL;
        if (one.type === "extrude") {
          const shp = byId(one.sketch), sk = shp && isShape(shp) ? sketchOf(shp) : (ac.snap && ac.snap[one.sketch]) || (f.tool && f.tool.snap && f.tool.snap[one.sketch]) || null;
          if (!sk || !sk.box) return null;
          let z; try { z = B().expr(one.z == null ? "0" : one.z, B().resolveParams(ac.params || []).values); } catch (e) { return null; }
          endP = [sk.box.w / 2, sk.box.h / 2, two ? z - d : one.dir === "sym" ? z + d / 2 : z + d]; dirL = [0, 0, two ? -1 : 1];
        } else if (dim) { const nA = v3.unit(one.a.n), s0 = v3.dot(v3.sub(one.b.p, one.a.p), nA), sg = Math.abs(s0) > 1e-9 ? Math.sign(s0) : Math.sign(v3.dot(nA, v3.unit(one.b.n))) || 1; dirL = v3.mul(nA, sg); const p0 = v3.sub(one.b.p, v3.mul(nA, s0)); endP = v3.add(p0, v3.mul(dirL, d)); }
        else if (one.type === "hole") { const q = one.pts[0]; dirL = v3.unit(q.n).map((x) => -x); endP = [0, 1, 2].map((i) => q.p[i] + dirL[i] * d); }
        else {                                                          // 3.139.0: a picked face / edge / vertex: on it, along its way
          dirL = one.type === "pushface" || one.type === "plane" || ofs ? v3.unit(one.ref.n || [0, 0, 1]) : B().dirVec(one); const p0 = one.ref.p || [0, 0, 0];
          endP = [0, 1, 2].map((i) => p0[i] + dirL[i] * d);
        }
        const xf = PB().itemXf ? PB().itemXf(ac) : (a, b, cc) => [a, b, cc], st = f.type === "combine" && PB().applySteps ? (p) => PB().applySteps(f.steps || [], p) : (p) => p;
        const toC = (p) => { const q = st(p); return E.body.pointOnCanvas(L, xf(q[0], q[1], q[2])); };
        const a = toC(endP), a2 = toC(endP.map((v, i) => v + dirL[i])), dv = [a2[0] - a[0], a2[1] - a[1]], per = Math.hypot(dv[0], dv[1]);
        if (!(per > 0.02)) return null;
        return { L, fid: f.id, d, a, u: [dv[0] / per, dv[1] / per], per, sg: d < 0 ? -1 : 1, k: two ? "dist2" : ofs ? "depth" : dim ? "value" : "dist", word: two ? "Other side" : ofs ? "Depth" : dim ? "Distance" : one.type === "extrude" ? "Depth" : one.type === "pushface" ? "Distance" : one.type === "plane" ? "Offset" : "Length" };
      }
      const arrows = () => [arrowOf(), arrowOf(2)].filter(Boolean);
      /** 3.148.0: a rectangular Pattern's arrow - on the last copy (from its 'at'), along its direction; dragging it moves every
          copy apart (1 unit of Spacing = count − 1 units of the arrow) */
      function patternArrow(L, fn, which) {
        const { ac, f } = fn; if (f.kind !== "rect" || which === 2) return null;
        let n, d; try { const vals = B().resolveParams(ac.params || []).values; n = Math.round(B().expr(f.count, vals)); d = B().expr(f.spacing, vals); } catch (e) { return null; }
        if (!(n > 1)) return null;
        const AXV = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1], "-x": [-1, 0, 0], "-y": [0, -1, 0], "-z": [0, 0, -1] }, u = AXV[f.dir] || [1, 0, 0], at = f.at || [0, 0, 0];
        const endP = [0, 1, 2].map((i) => at[i] + u[i] * d * (n - 1)), dirL = u.map((x) => x * (n - 1)), xf = PB().itemXf ? PB().itemXf(ac) : (a, b, cc) => [a, b, cc], toC = (q) => E.body.pointOnCanvas(L, xf(q[0], q[1], q[2]));
        const a = toC(endP), a2 = toC(endP.map((v, i) => v + dirL[i])), dv = [a2[0] - a[0], a2[1] - a[1]], per = Math.hypot(dv[0], dv[1]); if (!(per > 0.02)) return null;
        return { L, fid: f.id, d, a, u: [dv[0] / per, dv[1] / per], per, sg: d < 0 ? -1 : 1, k: "spacing", word: "Spacing" };
      }
      const tipOf = (A, z) => [A.a[0] + A.u[0] * A.sg * ARROW / z, A.a[1] + A.u[1] * A.sg * ARROW / z];
      function nearArrow(A, p, z) {
        const t = tipOf(A, z), ab = [t[0] - A.a[0], t[1] - A.a[1]], L2 = ab[0] * ab[0] + ab[1] * ab[1] || 1, k = Math.max(0, Math.min(1, ((p[0] - A.a[0]) * ab[0] + (p[1] - A.a[1]) * ab[1]) / L2));
        return k > 0.3 && Math.hypot(p[0] - A.a[0] - ab[0] * k, p[1] - A.a[1] - ab[1] * k) * z < 9;   // 3.139.0: its outer part - the face under its foot stays clickable
      }
      const niceD = (v, fine) => { const r = fine ? Math.round(v * 10) / 10 : Math.round(v); return Math.abs(r) < (fine ? 0.1 : 1) ? (v < 0 ? -1 : 1) * (fine ? 0.1 : 1) : r; };
      /* ---- 3.140.0: a REVOLVE's angle handle - the profile's middle carried round the axis: an arc from 0 to the angle and a
         round handle at its end; drag the handle round = the angle (1°; Shift = 15° steps), let go = rebuilt once. */
      function arcOf() {
        const L = S.w ? E.layer() : null; if (!L || !E.body.isBody || !E.body.isBody(L) || !E.body.pointOnCanvas || S.tool !== "move") return null;
        const fn = featNow(L); if (!fn || fn.f.off || fn.one.type !== "revolve") return null;
        const { ac, f, one } = fn, shp = byId(one.sketch), sk = shp && isShape(shp) ? sketchOf(shp) : (ac.snap && ac.snap[one.sketch]) || (f.tool && f.tool.snap && f.tool.snap[one.sketch]) || null;
        const ax = sk && sk.shapeAxes && sk.shapeAxes[one.axis]; if (!sk || !sk.box || !ax) return null;
        let ang, z; try { const vals = B().resolveParams(ac.params || []).values; ang = B().expr(one.angle, vals); z = B().expr(one.z == null ? "0" : one.z, vals); } catch (e) { return null; }
        const dl = Math.hypot(ax.d[0], ax.d[1]) || 1, d = [ax.d[0] / dl, ax.d[1] / dl], c = [sk.box.w / 2, sk.box.h / 2], k = (c[0] - ax.o[0]) * d[0] + (c[1] - ax.o[1]) * d[1];
        const foot = [ax.o[0] + d[0] * k, ax.o[1] + d[1] * k], rv = [c[0] - foot[0], c[1] - foot[1]], r = Math.hypot(rv[0], rv[1]); if (r < 1e-6) return null;
        const rh = [rv[0] / r, rv[1] / r], sz = d[0] * rh[1] - d[1] * rh[0];          // d × r̂ = (0, 0, sz): the right-hand turn round d
        const xf = PB().itemXf ? PB().itemXf(ac) : (a, b, cc) => [a, b, cc], st = f.type === "combine" && PB().applySteps ? (q) => PB().applySteps(f.steps || [], q) : (q) => q;
        const at = (deg) => { const t = (deg * Math.PI) / 180, q = st([foot[0] + rh[0] * r * Math.cos(t), foot[1] + rh[1] * r * Math.cos(t), z + sz * r * Math.sin(t)]); return E.body.pointOnCanvas(L, xf(q[0], q[1], q[2])); };
        return { L, fid: f.id, ang, at };
      }
      E.overlayHooks.push((g, px) => {
        const R = man && man.R ? man.R : man ? null : arcOf(); if (!R) return;
        const p = px || 1 / (S.zoom || 1), cur = man && man.R && man.cur != null ? man.cur : R.ang, n = Math.max(8, Math.ceil(Math.abs(cur) / 4));
        g.strokeStyle = "rgba(38,128,235,.8)"; g.lineWidth = 2 * p; g.setLineDash([5 * p, 3 * p]); g.beginPath();
        for (let i = 0; i <= n; i++) { const q = R.at((cur * i) / n); if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); } g.stroke(); g.setLineDash([]);
        const h = R.at(cur); g.beginPath(); g.arc(h[0], h[1], 6 * p, 0, Math.PI * 2); g.fillStyle = "#2680eb"; g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1.5 * p; g.stroke();
        if (man && man.R && man.cur != null) { const txt = "Angle " + man.cur + "°"; g.font = `600 ${12 * p}px system-ui,sans-serif`; const w = g.measureText(txt).width; g.fillStyle = "rgba(20,20,20,.85)"; g.fillRect(h[0] + 10 * p, h[1] - 18 * p, w + 10 * p, 18 * p); g.fillStyle = "#fff"; g.fillText(txt, h[0] + 15 * p, h[1] - 5 * p); }
      });
      const nearArc = (R, q, z) => { const h = R.at(R.ang); return Math.hypot(q[0] - h[0], q[1] - h[1]) * z < 10; };
      /** the angle whose handle is nearest the pointer, within half a turn of the angle the drag is at */
      function arcAngle(R, q, from, snap) {
        let best = from, bd = Infinity;
        for (let a = from - 180; a <= from + 180; a += 1) { if (Math.abs(a) > 360 || a === 0) continue; const h = R.at(a), dd = Math.hypot(q[0] - h[0], q[1] - h[1]); if (dd < bd) { bd = dd; best = a; } }
        if (snap) { best = Math.round(best / 15) * 15; if (!best) best = from > 0 ? 15 : -15; }
        return Math.max(-360, Math.min(360, best));
      }
      /* ---- 3.142.0: a FILLET / CHAMFER's size handle - on a rounded (bevelled) edge of the body, in the middle of the round
         (the bevel): the sharp edge it replaced C, its two faces' normals s and t (the body's own space); a fillet of radius r
         passes through C - r (1 - 1/√2) (s + t), a chamfer of size d through C - d/2 (s + t). Candidate edges come from the
         body's box (each side's middle at the top / bottom; the four upright corners) and the edge set; one counts only when
         that point is ON the body's mesh (so a sharp edge, a slanted side or a revolved body offer none) - the front-most is
         shown. Drag it away from the edge = bigger (0.5 steps; Shift 0.1), let go = rebuilt once - one undo step. */
      const sizeCache = new WeakMap(), KF = (BDm() && BDm().SIZE_K) || { fillet: 1 - Math.SQRT1_2, chamfer: 0.5 };
      /** the picked Fillet / Chamfer's handle: {L, fid, k, v, at(r) -> canvas, u, per, word, c (canvas of the sharp edge)} | null */
      function sizeOf() {
        const L = S.w ? E.layer() : null; if (!L || !E.body.isBody || !E.body.isBody(L) || !E.body.pointOnCanvas || !E.body.meshOf || S.tool !== "move" || !PB().itemXf) return null;
        const fn = featNow(L); if (!fn || fn.f.off || !KF[fn.f.type]) return null;
        const { ac, f } = fn, k = f.type === "fillet" ? "radius" : "dist";
        let v; try { v = B().expr(f[k], B().resolveParams(ac.params || []).values); } catch (e) { return null; }
        const m = E.body.meshOf(L, ac); if (!(v > 0) || !m) return null;
        const ck = [f.id, f.type, f.edges, v, JSON.stringify(f.refs || 0)].join("|"); let c = sizeCache.get(m);
        if (!c || c.key !== ck) { c = { key: ck, refs: f.edges === "picked" ? pickedSizeRefs(f) : sizeRefs(m, f.type, f.edges, v) }; sizeCache.set(m, c); }   // 3.146.0: + picked edges
        if (!c.refs.length) return null;
        const xf = PB().itemXf(ac), X = L.smart.scene3d || L.smart.body, kf = KF[f.type], P3 = (r, R) => (R.f ? R.f(r) : [0, 1, 2].map((i) => R.C[i] - (R.s[i] + R.t[i]) * r * kf));
        const dz = (R) => (PB().toScreen ? PB().toScreen(X.view, xf(...P3(v, R)))[2] : 0), R = c.refs.slice().sort((a, b) => dz(b) - dz(a))[0];   // the front-most
        const at = (r) => { const q = P3(r, R); return E.body.pointOnCanvas(L, xf(q[0], q[1], q[2])); };
        const a = at(v), a2 = at(v + 1), dv = [a2[0] - a[0], a2[1] - a[1]], per = Math.hypot(dv[0], dv[1]); if (!(per > 0.02)) return null;
        return { L, fid: f.id, k, v, at, u: [dv[0] / per, dv[1] / per], per, word: f.type === "fillet" ? "Radius" : "Size", kind: f.type, c: E.body.pointOnCanvas(L, xf(R.C[0], R.C[1], R.C[2])) };
      }
      /** 3.146.0: a fillet / chamfer of PICKED edges: its handle on each picked edge from the two faces' normals there -
          a fillet r passes p + r (ŝ − s / (1 + n1·n2)) (s = n1 + n2), a chamfer d through p + d (t1 + t2) / 2 (t = along each
          face, away from the edge) - any angle between the faces */
      function pickedSizeRefs(f) {
        const u = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return v.map((x) => x / l); };
        return (f.refs || []).filter((r) => r.n1 && r.n2).map((r) => {
          const n1 = u(r.n1), n2 = u(r.n2), c = n1[0] * n2[0] + n1[1] * n2[1] + n1[2] * n2[2], s = [0, 1, 2].map((i) => n1[i] + n2[i]), sl = Math.hypot(...s) || 1, p = r.p;
          if (f.type === "fillet") { if (1 + c < 1e-6) return null; return { C: p, f: (rr) => [0, 1, 2].map((i) => p[i] + rr * (s[i] / sl - s[i] / (1 + c))) }; }
          const t1 = u([0, 1, 2].map((i) => -(n2[i] - c * n1[i]))), t2 = u([0, 1, 2].map((i) => -(n1[i] - c * n2[i])));
          return { C: p, f: (d) => [0, 1, 2].map((i) => p[i] + (d * (t1[i] + t2[i])) / 2) };
        }).filter(Boolean);
      }
      const SZ_ARROW = 24;
      const nearSize = (Z, q, z) => { const h = Z.at(Z.v), t = [h[0] + Z.u[0] * SZ_ARROW / z, h[1] + Z.u[1] * SZ_ARROW / z]; return Math.hypot(q[0] - h[0], q[1] - h[1]) * z < 10 || segD(q, h, t).d * z < 7; };
      const niceR = (v, fine) => { const st = fine ? 0.1 : 0.5; return Math.max(st, Math.round(Math.round(v / st) * st * 10) / 10); };
      E.overlayHooks.push((g, px) => {
        const Z = man && man.Z ? man.Z : man ? null : sizeOf(); if (!Z) return;
        const z = S.zoom || 1, p = px || 1 / z, cur = man && man.Z && man.cur != null ? man.cur : Z.v, h = Z.at(cur), t = [h[0] + Z.u[0] * SZ_ARROW * p, h[1] + Z.u[1] * SZ_ARROW * p];
        g.save(); g.strokeStyle = "rgba(38,128,235,.6)"; g.lineWidth = 1.5 * p; g.setLineDash([4 * p, 3 * p]); g.beginPath(); g.moveTo(Z.c[0], Z.c[1]); g.lineTo(h[0], h[1]); g.stroke(); g.setLineDash([]);
        g.strokeStyle = "#2680eb"; g.fillStyle = "#2680eb"; g.lineWidth = 2.5 * p; g.lineCap = "round"; g.beginPath(); g.moveTo(h[0], h[1]); g.lineTo(t[0], t[1]); g.stroke();
        const ux = Z.u[0], uy = Z.u[1], hs = 9 * p;
        g.beginPath(); g.moveTo(t[0] + ux * hs * 0.6, t[1] + uy * hs * 0.6); g.lineTo(t[0] - ux * hs * 0.6 - uy * hs * 0.5, t[1] - uy * hs * 0.6 + ux * hs * 0.5); g.lineTo(t[0] - ux * hs * 0.6 + uy * hs * 0.5, t[1] - uy * hs * 0.6 - ux * hs * 0.5); g.closePath(); g.fill();
        g.beginPath(); if (Z.kind === "chamfer") { const r = 6.5 * p; g.moveTo(h[0], h[1] - r); g.lineTo(h[0] + r, h[1]); g.lineTo(h[0], h[1] + r); g.lineTo(h[0] - r, h[1]); g.closePath(); } else g.arc(h[0], h[1], 5.5 * p, 0, Math.PI * 2);
        g.fillStyle = "#2680eb"; g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1.5 * p; g.stroke();
        if (man && man.Z && man.cur != null) { const txt = Z.word + " " + man.cur; g.font = `600 ${12 * p}px system-ui,sans-serif`; const w = g.measureText(txt).width; g.fillStyle = "rgba(20,20,20,.85)"; g.fillRect(t[0] + 10 * p, t[1] - 18 * p, w + 10 * p, 18 * p); g.fillStyle = "#fff"; g.fillText(txt, t[0] + 15 * p, t[1] - 5 * p); }
        g.restore();
      });
      E.overlayHooks.push((g, px) => {
        const As = man && man.A ? [man.A] : man ? [] : arrows();
        for (const A of As) drawArrow(g, px, A);
      });
      function drawArrow(g, px, A) {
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
          const txt = (A.word || "Depth") + " " + man.cur; g.font = `600 ${12 * p}px system-ui,sans-serif`; const w = g.measureText(txt).width;
          g.fillStyle = "rgba(20,20,20,.85)"; g.fillRect(t[0] + 10 * p, t[1] - 18 * p, w + 10 * p, 18 * p); g.fillStyle = "#fff"; g.fillText(txt, t[0] + 15 * p, t[1] - 5 * p);
        }
      }
      /* ---- 3.144.0 (Tim: "drag faces and edges with the arrow in realtime to show exactly where it is, when user extrudes an
         edge allow the user to move the edge in all directions, extrapolate to fit, when user moves a vertex, make it more
         like the blender editor"):
         · REALTIME: every handle drag (an arrow, the angle arc, a fillet / chamfer size) shows the body built at the value
           under the pointer (E.body.livePreview - OpenCascade, no undo step, the newest value next); let go = one undo step.
         · An extruded EDGE / VERTEX (EdgeExtrude / VertexExtrude picked in the bar) has a white RING on its moved end: drag it
           = move it ANY way - in the view's plane (Blender's grab), the new face stretched from the edge to wherever it goes
           (a prism along the move: dir "free", vec = the move); while moving: X / Y / Z = only along the body's axis (again =
           free), Shift = fine (0.1), Esc / right-click = put back. Blender's keys too: G = grab the picked extrusion's end
           (move the mouse, click / Enter = done), E with an edge / vertex picked (Pick ▾) = extrude it and grab its end. */
      const AXC = { x: "#e0302c", y: "#2ca02c", z: "#2c6ce0" };
      let lastQ = null;                                                  // the pointer on the canvas (G / E start where it is)
      function liveVal(m) {                                              // the body at the value being dragged, built live
        const H = m.R || m.Z || m.A || m.Gr; if (!H || !m.b0 || !E.body.livePreview) return;
        if (m.Gr) { const b2 = grabBody(m); if (b2) E.body.livePreview(H.L, b2); return; }
        const b2 = clone(m.b0), k = m.R ? "angle" : m.Z ? m.Z.k : m.A.k || "dist", v = String(m.cur);
        if (!withVal(b2, H.fid, k, v)) return;
        E.body.livePreview(H.L, b2);
      }
      const unLive = (L) => { if (E.body.liveEnd) E.body.liveEnd(L); };
      /** 3.145.0: the body a grab makes (from the body at the press): kind ext = one extrusion moved, multi = several new
          extrusions moved together, vmove = the picked corners / edges / faces moved (a Move feature) */
      function grabBody(m) {
        const G2 = m.Gr, V = m.cur, b2 = clone(m.b0); if (!(Math.hypot(V[0], V[1], V[2]) > 1e-6)) return null;
        if (G2.kind === "vmove") { b2.features.push(B().normFeature({ type: "vmove", id: G2.vfid, name: "Move" + (b2.features.filter((x) => x.type === "vmove").length + 1), moves: G2.pts.map((p) => ({ p, d: V.slice() })) })); return b2; }
        for (const fid of G2.fids || [G2.fid]) if (!withVal(b2, fid, "vec3", V)) return null;
        return b2;
      }
      /** the picked EdgeExtrude / VertexExtrude's moved end: {L, fid, one, p (its start, the body's space), V0 (the move now), end, c (canvas)} */
      function grabOf() {
        const L = S.w ? E.layer() : null; if (!L || !E.body.isBody || !E.body.isBody(L) || !L.smart.scene3d || !E.body.pointOnCanvas || S.tool !== "move" || !PB().itemXf) return null;
        const fn = featNow(L); if (!fn || fn.f.off || fn.f !== fn.one || !["edgeface", "vertline"].includes(fn.one.type)) return null;
        const { ac, one } = fn; let d; try { d = B().expr(one.dist, B().resolveParams(ac.params || []).values); } catch (e) { return null; }
        const u = B().dirVec(one), p = (one.ref.p || [0, 0, 0]).map((x) => +x || 0), V0 = u.map((x) => x * d), end = [0, 1, 2].map((i) => p[i] + V0[i]);
        const xf = PB().itemXf(ac), toC = (q) => E.body.pointOnCanvas(L, xf(q[0], q[1], q[2]));
        return { L, kind: "ext", fid: fn.f.id, one, p, V0, end, c: toC(end), toC, ac };
      }
      /* 3.145.0 (Tim: "it would be useful to have extrude and move and move body's vertices"): G with picks = MOVE them -
         the picked corners, the ends of the picked edges, the corners of the picked faces, all by the same move (Blender's
         G): a Move feature (body3d vmove - the faces round them rebuilt flat, or in triangles where they bend). */
      function grabBase(L) {
        const ac = E.body.active(L); if (!ac || !PB().itemXf) return null;
        const xf = PB().itemXf(ac), toC = (q) => E.body.pointOnCanvas(L, xf(q[0], q[1], q[2])); return { ac, toC };
      }
      const cent = (P) => [0, 1, 2].map((i) => P.reduce((s, p) => s + p[i], 0) / (P.length || 1));
      function moveGq(L) {
        const picks = allPicks(L), gb = grabBase(L); if (!picks.length || !gb) return null;
        const m = E.body.meshOf(L, gb.ac); if (!m) return null;
        const T = topoOf(m), pts = new Map(), segs = [], put = (p) => { const q = r4(p.slice()); pts.set(q.join(","), q); };
        for (const pk of picks) {
          if (pk.kind === "vertex") put(pk.ref.p);
          else if (pk.kind === "edge") { const e = T.edges.find((x) => x.g === pk.g); if (e) { put(e.pts[0]); put(e.pts[e.pts.length - 1]); for (let k = 0; k + 1 < e.pts.length; k += 2) segs.push([e.pts[k], e.pts[k + 1]]); } else { put(pk.ref.a); put(pk.ref.b); segs.push([pk.ref.a, pk.ref.b]); } }
          else { const F = T.faces.find((x) => x.g === pk.g); if (F) for (const i of F.edges) { const e = T.edges[i]; put(e.pts[0]); put(e.pts[e.pts.length - 1]); for (let k = 0; k + 1 < e.pts.length; k += 2) segs.push([e.pts[k], e.pts[k + 1]]); } }
        }
        const P = [...pts.values()]; if (!P.length) return null; const c3 = cent(P);
        return { L, kind: "vmove", ac: gb.ac, toC: gb.toC, pts: P, segs, dots: P, p: c3, V0: [0, 0, 0], end: c3, c: gb.toC(c3), one: { type: "vmove" }, vfid: "f" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) };
      }
      /** several new edge / vertex extrusions (E on many picks) moved together */
      function multiGq(L, ids) {
        const gb = grabBase(L); if (!gb || !ids.length) return null;
        const fs = ids.map((id) => gb.ac.features.find((f) => f.id === id)).filter(Boolean); if (!fs.length) return null;
        if (fs.length === 1) { const Gq = grabOf(); return Gq && Gq.fid === fs[0].id ? Gq : null; }
        const segs = [], dots = [];
        for (const f of fs) { if (f.type === "edgeface") { const l = edgeLine(L, gb.ac, f.ref.p); if (l) segs.push(...l); else segs.push([f.ref.a, f.ref.b]); } else dots.push(f.ref.p); }
        const c3 = cent(fs.map((f) => f.ref.p));
        return { L, kind: "multi", fids: fs.map((f) => f.id), ac: gb.ac, toC: gb.toC, segs, dots, p: c3, V0: [0, 0, 0], end: c3, c: gb.toC(c3), one: { type: fs[0].type } };
      }
      /* ---- 3.146.0 (Tim: "allow interactive fillet like fusion 360"): pick edges (click, Shift, Alt loop, Ctrl+Alt ring) ▸
         ◜ Fillet edges / ◺ Chamfer edges = a fillet of just those edges (body3d edges "picked": refs = each edge's middle
         and its two faces' normals); its handle sits on the edge - drag it and the body is built live (3.144) */
      function edgeRefOf(m, T, pk) {
        const e = T.edges.find((x) => x.g === pk.g), out = { p: pk.ref.p.slice() }; if (!e || e.faces.length < 2) return out;
        const V = m.vertices, N = m.normals, Tr = m.triangles, q = pk.ref.p, nOf = (fi) => {
          const F = T.faces[fi]; let best = -1, bd = Infinity;
          for (let t = F.gr[0]; t + 2 < F.gr[0] + F.gr[1]; t += 3) { const c = [0, 1, 2].map((i) => (V[3 * Tr[t] + i] + V[3 * Tr[t + 1] + i] + V[3 * Tr[t + 2] + i]) / 3), d = Math.hypot(c[0] - q[0], c[1] - q[1], c[2] - q[2]); if (d < bd) { bd = d; best = t; } }
          if (best < 0) return null; const n = [0, 1, 2].map((i) => N[3 * Tr[best] + i] + N[3 * Tr[best + 1] + i] + N[3 * Tr[best + 2] + i]); return unit3(n);
        };
        const n1 = nOf(e.faces[0]), n2 = nOf(e.faces[1]); if (n1 && n2) Object.assign(out, { n1, n2 }); return out;
      }
      function filletPick(L, type) {
        const edges = allPicks(L).filter((k) => k.kind === "edge"); if (!edges.length) return say("🧊 pick an edge first (Pick ▾ Edge) - Shift+click / Alt+click for more");
        const b0 = L.smart.scene3d.bodies.find((b) => b.id === edges[0].bid), m = b0 && E.body.meshOf(L, b0); if (!m) return;
        if (E.body.active(L).id !== b0.id) E.body.pickBody(L, b0.id, true);
        const T = topoOf(m), refs = edges.map((pk) => edgeRefOf(m, T, pk)), b2 = clone(b0), sz = String(niceOf(sizeOfBody(L, b0) * 0.05));
        const f = B().normFeature(type === "fillet" ? { type, radius: sz, edges: "picked", refs } : { type, dist: sz, edges: "picked", refs });
        f.name = (type === "fillet" ? "Fillet" : "Chamfer") + (b2.features.filter((x) => x.type === type).length + 1);
        b2.features.push(f); U3.feat[L.id + "/" + b2.id] = f.id; U3.pick = null; U3.sel = [];
        return E.body.commit(L, b2, "🧊 " + type + " " + edges.length + " edge(s)").then(() => { U3.key = ""; paint3d(); E.drawOverlay(); say("🧊 " + f.name + " on " + edges.length + " picked edge(s) - drag its handle on the edge (the body follows live) or type the size in the bar"); });
      }
      /* ---- 3.146.0 (Tim: "allow text on a selected face, convert the text to a shape and allow extrude, fillet/chamfer"):
         T Text on face… - the face becomes the drawing plane (✎ Sketch on face, the view turned to it), the text's OUTLINES
         (pctype outlinesOf - the font's own file) a shape layer in the middle of the face, picked: the 3D bar's ⬆ Extrude /
         ◜ Fillet / ◺ Chamfer put the letters on the face (Join = raised, Cut = engraved) as a feature that follows the shape. */
      function textDialog(L, pk) {
        const fonts = Object.keys((E.D && E.D.FONT_STACK) || {}).filter((f) => !/^(serif|sans-serif|monospace)$/.test(f)), sv = JSON.parse(store.get("bar3d.text", "{}") || "{}");
        const drow = (label, inner) => `<div class="rw" style="display:flex;gap:8px;align-items:center;margin:3px 0"><span style="min-width:96px">${label}</span>${inner}</div>`;   // (row = the bar here)
        const html = drow("Text", `<input type="text" id="b3tStr" value="${esc(sv.str || "Text")}" style="width:220px">`)
          + drow("Font", `<input type="text" id="b3tFont" list="b3tFonts" value="${esc(sv.font || (E.D && E.D.TEXT_DEFAULT && E.D.TEXT_DEFAULT.font) || "Arial")}" style="width:160px"><datalist id="b3tFonts">${fonts.map((f) => `<option value="${esc(f)}">`).join("")}</datalist> <label><input type="checkbox" id="b3tBold"${sv.bold ? " checked" : ""}> Bold</label>`)
          + drow("Size", `<input type="text" id="b3tSize" value="${esc(sv.size || "")}" placeholder="fits the face" style="width:80px"> px`)
          + '<div class="hint" style="opacity:.75;margin-top:4px">The view turns to look at the face and the text\'s letters become a shape on it - then ⬆ Extrude (Join = raised, Cut = engraved), ◜ Fillet or ◺ Chamfer in the 3D bar.</div>';
        E.ui.dialog("T Text on the face", html, (d) => {
          const o = { str: d.querySelector("#b3tStr").value || "Text", font: d.querySelector("#b3tFont").value.trim() || "Arial", bold: d.querySelector("#b3tBold").checked, size: parseFloat(d.querySelector("#b3tSize").value) || 0 };
          store.set("bar3d.text", JSON.stringify(Object.assign({}, o, { size: o.size || "" })));
          textOnFace(L, pk, o); return true;
        }, { okLabel: "T Place the text" });
      }
      async function textOnFace(L, pk, o) {
        if (!E.type || !E.type.outlinesOf || !PP()) return say("T Text on face: the type engine is not loaded");
        await sketchOnFace(L, pk);                                       // the plane + the view straight at the face
        const b = L.smart.scene3d.bodies.find((x) => x.id === pk.bid), pj = b && projOf(L, b); if (!pj) return;
        const T = pj.m.triangles; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (let t = pk.gr[0]; t < pk.gr[0] + pk.gr[1] && t + 2 < T.length; t += 3) for (let s = 0; s < 3; s++) { const q = pj.P[T[t + s]]; x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
        const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, fw = x1 - x0, fh = y1 - y0;
        let size = o.size > 0 ? o.size : Math.max(8, Math.round(Math.min(fh * 0.4, (fw * 1.4) / Math.max(1, o.str.length))));
        const t = Object.assign({}, (E.D && E.D.TEXT_DEFAULT) || {}, { str: o.str, font: o.font, size, weight: o.bold ? 700 : 400, italic: false, color: "#222222", x: 0, y: 0 });
        say("T the text's outlines - reading the font file…");
        const r = await E.type.outlinesOf(t); if (!r || r.err) return say("T Text on face: " + ((r && r.err) || "no outlines"));
        const path = r.path, bb = PP().bbox(path); if (!bb || !(bb.w > 0)) return say("T Text on face: the text has nothing to outline");
        const dx = cx - (bb.x + bb.w / 2), dy = cy - (bb.y + bb.h / 2);
        for (const sub of path.subs || []) for (const q of sub.pts || []) { q.x += dx; q.y += dy; q.ix += dx; q.iy += dy; q.ox += dx; q.oy += dy; }
        t.x = (+t.x || 0) + dx; t.y = (+t.y || 0) + dy;                  // 3.147.0: a TEXT layer (it stays editable), its outlines already known
        let N = null;
        E.structOp("text on a face", () => {
          N = E.makeLayer("T " + o.str.slice(0, 24), S.w, S.h, "text"); N.text = t; E.D.rasterize(N);
          S.layers.push(N); S.active = S.layers.length - 1;
        });
        textCache.set(N.id, { key: JSON.stringify(N.text), path });
        E.refresh(); if (E.renderLayersPanel) E.renderLayersPanel(); U3.key = ""; paint3d(); E.drawOverlay();
        say("T \"" + o.str + "\" on the face (" + (r.font || o.font) + ") - ⬆ Extrude / ◜ Fillet / ◺ Chamfer in the 3D bar put the letters on it (Join = raised, Cut = engraved); the text stays editable - its Text / Font / Size are in the 3D bar");
        return N;
      }
      /* ---- 3.148.0 (Tim: "yes start there" - patterns + mirror first; no sketch mode): ⊞ Pattern / ⇋ Mirror of the feature
         picked in the bar when it has material of its own (body3docc keeps each such feature's tool), else of the whole body.
         Pattern: 3 along X, a spacing of a quarter of the body (a feature's) - its arrow drags the spacing (live); circular:
         round Z through the body's middle. Mirror: across X through the body's middle (a feature) / its +X side (the whole
         body), or across a picked face. All values in the bar - any of them, any time. */
      const MAKES = (f) => !!f && !f.off && (["extrude", "revolve", "loft", "sweep", "combine", "pushface", "pattern", "mirror", "hole"].includes(f.type) || (f.type === "offsetface" && String(f.depth).trim() !== "0"));
      function addPattern(L, type) {
        const b0 = E.body.active(L); if (!b0) return;
        if (!(b0.features || []).some((f) => MAKES(f))) return say("🧊 the body has no solid yet");
        const fn = featNow(L), of = fn && MAKES(fn.f) && b0.features.indexOf(fn.f) > 0 ? fn.f : null;
        const m = E.body.meshOf(L, b0), bb = m ? B().meshInfo(m).bbox : [[0, 0, 0], [100, 100, 100]], mid = [0, 1, 2].map((i) => Math.round(((bb[0][i] + bb[1][i]) / 2) * 1000) / 1000), size = sizeOfBody(L, b0);
        const at = of && of.ref && Array.isArray(of.ref.p) ? of.ref.p.slice() : mid, fc = allPicks(L).find((k) => (k.kind === "face" || k.kind === "plane") && k.bid === b0.id), b2 = clone(b0);
        const barPl = !fc && fn && fn.f.type === "plane" && !fn.f.off ? fn.f : null;   // 3.149.0: a plane in the bar = across it
        const f = type === "pattern"
          ? B().normFeature({ type, of: of ? of.id : null, kind: "rect", dir: "x", count: "3", spacing: String(niceOf(size * (of ? 0.25 : 1.2))), center: mid, at, axis: "z", angle: "360" })
          : B().normFeature(Object.assign({ type, of: of ? of.id : null }, fc && fc.kind === "plane" ? { axis: "plane", planeId: fc.fid } : barPl ? { axis: "plane", planeId: barPl.id } : fc ? { axis: "face", n: fc.ref.n, o: fc.ref.p } : { axis: "x", o: of ? mid : [bb[1][0], mid[1], mid[2]] }));
        f.name = (type === "pattern" ? "Pattern" : "Mirror") + (b2.features.filter((x) => x.type === type).length + 1);
        b2.features.push(f); U3.feat[L.id + "/" + b2.id] = f.id; if (fc) { U3.pick = null; U3.sel = []; }
        return E.body.commit(L, b2, "🧊 " + type + " " + (of ? of.name : "the body")).then(() => { U3.key = ""; paint3d(); E.drawOverlay(); say("🧊 " + f.name + " of " + (of ? of.name : "the whole body") + (type === "pattern" ? " - Count / Spacing / Rectangular · Circular in the bar, drag its arrow for the spacing" : fc && fc.kind === "plane" ? " across " + fc.name : barPl ? " across " + barPl.name : fc ? " across the picked face" : " - Across X / Y / Z or a picked face in the bar")); });
      }
      /* ---- 3.153.0 CONSTRAINTS without a sketch mode (Tim: "i would like constraints but i prefer our workstyle without the need to go
         into a sketch mode"): pick two parallel faces (Shift) ▸ ↔ Dimension - a driving distance between them, a feature of the
         body (body3docc dimFaces measures them again where it sits in the history and pushes the 2nd face / the 1st / both to
         keep it) - or ≡ Flush (0, faces facing the same way). Its arrow on the 2nd face drags the distance; a dimension line with
         its value is drawn while it is the bar's feature. The 1st face = the one clicked first. */
      function addDim(L, flush) {
        const b0 = E.body.active(L); if (!b0) return;
        const F = allPicks(L).filter((k) => k.kind === "face" && k.bid === b0.id); if (F.length !== 2) return say("↔ pick two faces (Pick ▾ Face, Shift+click the second)");
        const A = F[1], Bf = F[0], nA = v3.unit(A.ref.n), dt = v3.dot(nA, v3.unit(Bf.ref.n)); if (Math.abs(dt) < 0.9999) return say("↔ the two faces are not parallel");
        if (flush && dt < 0) return say("≡ Flush: two faces facing the same way (two tops, two sides …)");
        const sv = v3.dot(v3.sub(Bf.ref.p, A.ref.p), nA), b2 = clone(b0);
        const f = B().normFeature({ type: "dimface", a: { p: A.ref.p, n: A.ref.n }, b: { p: Bf.ref.p, n: Bf.ref.n }, value: flush ? "0" : String(Math.round(Math.abs(sv) * 1e4) / 1e4), move: "b" });
        f.name = (flush ? "Flush" : "Dim") + (b2.features.filter((x) => x.type === "dimface").length + 1); b2.features.push(f); U3.feat[L.id + "/" + b2.id] = f.id; U3.pick = null; U3.sel = [];
        return E.body.commit(L, b2, flush ? "🧊 flush" : "🧊 a dimension").then(() => { U3.key = ""; paint3d(); E.drawOverlay(); say(flush ? "≡ " + f.name + ": the 2nd face is flush with the 1st - it stays so" : "↔ " + f.name + " = " + f.value + " - type a Distance (or drag its arrow): the 2nd face moves to keep it; Move picks which face goes"); });
      }
      E.overlayHooks.push((g, px) => {                                    // the bar's dimension: a line between the faces + its value
        const L = S.w ? E.layer() : null; if (!L || !L.smart || !L.smart.scene3d || !PB().itemXf) return; const fn = featNow(L); if (!fn || fn.f.type !== "dimface" || fn.f.off) return;
        const A = arrowOf(); if (!A || A.k !== "value") return;
        const one = fn.one, nA = v3.unit(one.a.n), s0 = v3.dot(v3.sub(one.b.p, one.a.p), nA), xf = PB().itemXf(fn.ac), p0 = v3.sub(one.b.p, v3.mul(nA, s0)), c0 = E.body.pointOnCanvas(L, xf(p0[0], p0[1], p0[2])), c1 = A.a;
        const p = px || 1 / (S.zoom || 1), dx = c1[0] - c0[0], dy = c1[1] - c0[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * 5 * p, ny = dx / l * 5 * p;
        g.save(); g.strokeStyle = "#2680eb"; g.fillStyle = "#2680eb"; g.lineWidth = 1.5 * p; g.setLineDash([4 * p, 3 * p]);
        g.beginPath(); g.moveTo(c0[0], c0[1]); g.lineTo(c1[0], c1[1]); g.stroke(); g.setLineDash([]);
        g.beginPath(); g.moveTo(c0[0] - nx, c0[1] - ny); g.lineTo(c0[0] + nx, c0[1] + ny); g.moveTo(c1[0] - nx, c1[1] - ny); g.lineTo(c1[0] + nx, c1[1] + ny); g.stroke();
        const t = "↔ " + (Math.round(A.d * 1000) / 1000), mx = (c0[0] + c1[0]) / 2 + nx * 2, my = (c0[1] + c1[1]) / 2 + ny * 2; g.font = "bold " + Math.round(12 * p) + "px sans-serif";
        const w = g.measureText(t).width; g.fillStyle = "rgba(255,255,255,.9)"; g.fillRect(mx - 3 * p, my - 12 * p, w + 6 * p, 16 * p); g.fillStyle = "#2680eb"; g.fillText(t, mx, my); g.restore();
      });
      /* ---- 3.152.0 (Tim: "allow user to put several holes on a face, click will add a new hole alt+click on the hole or hole center
         will remove the hole"): while a Hole is the bar's feature (and ＋ click = a hole is on), a click on a face / plane of its
         body adds a spot to it (one undo step); Alt+click on a hole's rim or middle takes that spot out (the last one = the Hole
         feature goes). The holes are marked on the canvas (their rims, a cross in the middle) while it is so. */
      function holeNow(L) { if (!U3.holeAdd || !L || !L.smart || !L.smart.scene3d) return null; const fn = featNow(L); return fn && fn.f.type === "hole" && !fn.f.off ? fn : null; }
      /** the holes of hole feature f on the canvas: [{c (middle), ring [canvas points], rad (px)}] */
      function holeMarks(L, ac, f) {
        let r = 3; try { r = B().expr(f.dia, B().resolveParams(ac.params || []).values) / 2; } catch (e) { /* the ⌀ is a sum that does not work - a small mark */ }
        const xf = PB().itemXf(ac), toC = (p) => E.body.pointOnCanvas(L, xf(p[0], p[1], p[2]));
        return (f.pts || []).map((q) => {
          const n = v3.unit(q.n), X = v3.unit(v3.cross(n, Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0])), Y = v3.cross(n, X), c = toC(q.p), ring = [];
          for (let k = 0; k <= 24; k++) { const a = (k / 24) * 2 * Math.PI; ring.push(toC(v3.add(q.p, v3.add(v3.mul(X, r * Math.cos(a)), v3.mul(Y, r * Math.sin(a)))))); }
          return { c, ring, rad: Math.max(...ring.map((pt) => Math.hypot(pt[0] - c[0], pt[1] - c[1]))) };
        });
      }
      /** the hole under canvas point q (inside its rim, or within 8 px of its middle) -> its index | −1 */
      function holeAt(L, fn, q) {
        const z = S.zoom || 1; let best = -1, bd = Infinity;
        holeMarks(L, fn.ac, fn.f).forEach((m, i) => { const d = Math.hypot(q[0] - m.c[0], q[1] - m.c[1]); if (d <= Math.max(m.rad, 8 / z) && d < bd) { bd = d; best = i; } });
        return best;
      }
      function setHolePts(L, fid, pts, label, msg) {
        const b2 = clone(E.body.active(L)), f = b2.features.find((x) => x.id === fid); if (!f) return;
        if (pts.length) f.pts = pts; else b2.features = b2.features.filter((x) => x !== f);
        return E.body.commit(L, b2, label).then(() => { U3.key = ""; paint3d(); E.drawOverlay(); say(msg); });
      }
      function holePress(e) {
        const L = S.w ? E.layer() : null, fn = holeNow(L); if (!fn) return false;
        if (E.body.busy && E.body.busy()) return false;
        const q = E.pos(e), at = holeAt(L, fn, q), f = fn.f;
        if (e.altKey) {
          if (at < 0) return false; e.stopImmediatePropagation(); e.preventDefault();
          const pts = f.pts.filter((_, i) => i !== at);
          setHolePts(L, f.id, pts, "🧊 take a hole out", pts.length ? "⊙ " + f.name + ": that hole is out (" + pts.length + " left) - Ctrl+Z puts it back" : "⊙ " + f.name + ": its last hole is out - the feature is gone (Ctrl+Z puts it back)");
          return true;
        }
        if (e.shiftKey || e.ctrlKey || e.metaKey) return false;
        const hit = pickAt(L, q, "face"); if (!hit || hit.bid !== fn.ac.id) return false;
        e.stopImmediatePropagation(); e.preventDefault();
        if (at >= 0) { say("⊙ there is a hole there already - Alt+click it to take it out"); return true; }
        let p3 = null; try { p3 = canvasToFace(L, fn.ac, q, hit.ref.p, hit.ref.n); } catch (er) { p3 = null; }
        const pts = f.pts.concat([{ p: (p3 || hit.ref.p).map((x) => Math.round(x * 1e4) / 1e4), n: hit.ref.n.slice() }]);
        setHolePts(L, f.id, pts, "🧊 another hole", "⊙ " + f.name + ": " + pts.length + " holes - click a face for another, Alt+click one to take it out");
        return true;
      }
      E.overlayHooks.push((g, px) => {                                    // the holes of the Hole in the bar: rims + a cross, orange
        const L = S.w ? E.layer() : null, fn = holeNow(L); if (!fn || man || !PB().itemXf) return;
        const p = px || 1 / (S.zoom || 1); g.save(); g.strokeStyle = "rgba(245,158,44,.95)"; g.lineWidth = 1.5 * p;
        for (const m of holeMarks(L, fn.ac, fn.f)) { g.beginPath(); m.ring.forEach((pt, k) => (k ? g.lineTo(pt[0], pt[1]) : g.moveTo(pt[0], pt[1]))); g.stroke(); const s = 4 * p; g.beginPath(); g.moveTo(m.c[0] - s, m.c[1]); g.lineTo(m.c[0] + s, m.c[1]); g.moveTo(m.c[0], m.c[1] - s); g.lineTo(m.c[0], m.c[1] + s); g.stroke(); }
        g.restore();
      });
      /* ---- 3.151.0 ⊙ HOLE (Fusion's; Tim: "go for next"): a hole at each picked face / plane spot - the canvas point clicked carried
         along the line of sight onto that face's plane (canvasToFace), drilled along its normal. One feature for all the spots;
         sizes from the body (⌀ 6 %, depth 2.5 × ⌀). Its tool is kept, so ⊞ Pattern / ⇋ Mirror of a hole make more holes. */
      function addHole(L) {
        const b0 = E.body.active(L); if (!b0) return; if (!(b0.features || []).some((f) => MAKES(f))) return say("⊙ the body has no solid yet");
        const picks = allPicks(L).filter((k) => (k.kind === "face" || k.kind === "plane") && k.bid === b0.id);
        if (!picks.length) return say("⊙ Hole: pick the face (or a plane) where it goes - Pick ▾ Face, click the spot (Shift+click other faces for more; ⊞ Pattern a hole for a row)");
        const pts = picks.map((pk) => { let q = null; try { q = pk.at ? canvasToFace(L, b0, pk.at, pk.ref.p, pk.ref.n) : null; } catch (e) { q = null; } return { p: (q || pk.ref.p).map((x) => Math.round(x * 1e4) / 1e4), n: pk.ref.n.slice() }; });
        const dia = r2(sizeOfBody(L, b0) * 0.06), b2 = clone(b0);
        const f = B().normFeature({ type: "hole", pts, dia: String(dia), depth: String(r2(dia * 2.5)), cbDia: String(r2(dia * 1.8)), cbDepth: String(r2(dia * 0.6)), csDia: String(r2(dia * 2)), csAngle: "90" });
        f.name = "Hole" + (b2.features.filter((x) => x.type === "hole").length + 1); b2.features.push(f); U3.feat[L.id + "/" + b2.id] = f.id; U3.pick = null; U3.sel = [];
        return E.body.commit(L, b2, "🧊 hole" + (pts.length > 1 ? "s" : "")).then(() => { U3.key = ""; paint3d(); E.drawOverlay(); say("⊙ " + f.name + (pts.length > 1 ? " (" + pts.length + " holes)" : "") + " - click the face again for more holes (Alt+click one = out); Simple / Counterbore / Countersink, ⌀, Depth or Through all in the bar; drag its arrow for the depth"); });
      }
      /* ---- 3.150.0 ◍ WRAP (Tim: "can we add a shrink wrap (a layer with a pattern that can be wrapped around a body and extruded
         along each individual part in the patterns normal?) like if we want a golfball or a knurled handle or a textured surface"):
         a "wrap" feature of the body whose pattern is a shape / text layer (its closed outlines = the pieces; kept hidden, the
         body follows it). How it wraps comes from the body's box: three sides alike = round its middle, two alike = round the
         third axis, else straight on from its thinnest side. ◍ Texture makes the pattern layer too (Dimples / Knurl / Bumps). */
      const r2 = (x) => +Number(x).toPrecision(2);
      function wrapAuto(L, b) {
        const m = E.body.meshOf(L, b), bb = m ? B().meshInfo(m).bbox : [[0, 0, 0], [100, 100, 100]], d = [0, 1, 2].map((i) => bb[1][i] - bb[0][i]), al = (a, c) => Math.abs(a - c) <= 0.15 * Math.max(a, c);
        let area = 0; if (m) { const V = m.vertices, T = m.triangles; for (let t = 0; t + 2 < T.length; t += 3) { const A = [V[3 * T[t]], V[3 * T[t] + 1], V[3 * T[t] + 2]], u = [0, 1, 2].map((k) => V[3 * T[t + 1] + k] - A[k]), w = [0, 1, 2].map((k) => V[3 * T[t + 2] + k] - A[k]); area += Math.hypot(...v3.cross(u, w)) / 2; } }
        const o = al(d[0], d[1]) && al(d[1], d[2]) ? { map: "sphere", axis: "z" } : al(d[0], d[1]) ? { map: "cyl", axis: "z" } : al(d[0], d[2]) ? { map: "cyl", axis: "y" } : al(d[1], d[2]) ? { map: "cyl", axis: "x" } : { map: "plane", axis: ["x", "y", "z"][d.indexOf(Math.min(...d))] };
        const ai = { x: 0, y: 1, z: 2 }[o.axis], r = o.map === "cyl" ? (d[0] + d[1] + d[2] - d[ai]) / 4 : (d[0] + d[1] + d[2]) / 6;
        const span = o.map === "cyl" ? [2 * Math.PI * r, d[ai]] : o.map === "sphere" ? [2 * Math.PI * r, 2 * r] : o.axis === "z" ? [d[0], d[1]] : o.axis === "y" ? [d[0], d[2]] : [d[1], d[2]];
        return Object.assign(o, { size: Math.max(d[0], d[1], d[2]) || 100, area: area || 1, span });
      }
      /** the pattern layer picked ▸ a wrap feature of the Into 3D layer's picked body (one undo step; the layer hidden in it) */
      function wrapOnto(PL) {
        const T = intoLayer(); if (!T) return say("◍ Wrap: no 3D layer to wrap onto yet - ⬆ Extrude a body first (Into picks which 3D layer)");
        const b0 = E.body.active(T), sk = sketchOf(PL); if (!b0) return; if (!sk || !sk.shapeProfiles.length) return say("◍ " + PL.name + " has no closed outline to wrap");
        if (E.body.busy && E.body.busy()) return say("🧊 still building - one moment");
        const a = wrapAuto(T, b0), b2 = clone(b0);
        const f = B().normFeature({ type: "wrap", sketch: PL.id, map: a.map, axis: a.axis, fit: "around", prof: "flat", depth: String(-r2(a.size * 0.02)), rep: "1", rep2: "1" });
        f.name = "Wrap" + (b2.features.filter((x) => x.type === "wrap").length + 1); b2.features.push(f); U3.feat[T.id + "/" + b2.id] = f.id;
        const i = S.layers.indexOf(T);
        return E.body.commit(T, b2, "🧊 wrap " + PL.name).then((ok) => { if (!ok) return; hideIn([PL]); if (i >= 0 && E.setActive) E.setActive(S.layers.indexOf(T)); U3.key = ""; paint3d(); E.drawOverlay(); say("◍ " + PL.name + " wrapped " + ({ cyl: "round the " + a.axis.toUpperCase() + " axis", sphere: "round the middle", plane: "on from the " + { x: "right", y: "front", z: "top" }[a.axis] })[a.map] + " of " + b0.name + " - Wrap / Depth (minus = pressed in) / Flat · Round / × repeats in the bar; the layer is kept, hidden - edit it and the body follows"); });
      }
      /** ◍ Texture: a pattern layer made for it (hidden) + its wrap feature, sized from the body */
      function addTexture(L, kind) {
        const b0 = E.body.active(L); if (!b0) return; if (!(b0.features || []).some((f) => MAKES(f))) return say("◍ the body has no solid yet");
        if (E.body.busy && E.body.busy()) return say("🧊 still building - one moment");
        const PP0 = PP(), D = E.D, a = wrapAuto(L, b0), round = kind !== "knurl";
        const sub = kind === "knurl" ? { closed: true, op: "add", pts: [[50, 4], [96, 50], [50, 96], [4, 50]].map(([x, y]) => PP0.anchor(x, y, x, y, x, y, false)) } : PP0.ellipseSub(50, 50, kind === "bumps" ? 35 : 45, kind === "bumps" ? 35 : 45);
        let o;
        if (kind === "dimples") { const size = r2(a.size * 0.08); o = { map: "even", axis: "z", prof: "round", size: String(size), count: String(Math.max(12, Math.min(800, Math.round((0.62 * a.area) / (size * size))))), depth: String(-r2(size * 0.07)) }; }
        else { const pitch = a.size * (kind === "knurl" ? 0.08 : 0.12); o = { map: a.map, axis: a.axis, fit: "around", prof: round ? "round" : "flat", gap: kind === "knurl" ? "9" : "40", rep: String(Math.max(1, Math.round(a.span[0] / pitch))), rep2: String(Math.max(1, Math.round(a.span[1] / pitch))), depth: String(r2(pitch * (kind === "knurl" ? 0.15 : 0.25))) }; }
        let PL = null;
        E.structOp("◍ texture layer", () => {
          PL = E.makeLayer("◍ " + { dimples: "Dimple", knurl: "Knurl", bumps: "Bump" }[kind], S.w, S.h, "shape");
          PL.shape = Object.assign({}, D.SHAPE_DEFAULT, { fillOn: true, strokeOn: false, fill: "#808890" }, { kind: "path", path: { subs: [sub] }, x: 0, y: 0, w: 100, h: 100 });
          D.rasterize(PL); PL.visible = false; S.layers.splice(Math.max(0, S.layers.indexOf(L)), 0, PL);
        });
        const b2 = clone(b0), f = B().normFeature(Object.assign({ type: "wrap", sketch: PL.id }, o));
        f.name = { dimples: "Dimples", knurl: "Knurl", bumps: "Bumps" }[kind] + (b2.features.filter((x) => x.type === "wrap").length + 1); b2.features.push(f); U3.feat[L.id + "/" + b2.id] = f.id;
        if (E.setActive) E.setActive(S.layers.indexOf(L));
        say("◍ " + f.name + ": building - " + (o.count || +o.rep * +o.rep2) + " pieces, it can take a few seconds");
        return E.body.commit(L, b2, "🧊 " + kind).then(() => { U3.key = ""; paint3d(); E.drawOverlay(); say("◍ " + f.name + " - Depth / Count · Size / × repeats in the bar; its pattern layer '" + PL.name + "' is kept, hidden - edit it and the body follows"); });
      }
      /* ---- 3.149.0 (Fusion's construction planes; Tim: no sketch mode - a plane is just a feature of the body, picked like a
         face): ◇ Plane from the picks - a face = offset from it (a quarter of the body; its arrow drags it), two parallel faces =
         midway, an edge = at an angle hinged on it (45° from one of its faces towards the other), three vertices = through them.
         Drawn as a square round the body's middle (orange; the bar's one brighter), picked by its border (or inside it off the
         body) - ✎ Sketch on plane / ⊥ Look at / ⇋ Mirror across it (Mirror follows it: axis "plane", planeId). */
      function addPlane(L) {
        const b0 = E.body.active(L); if (!b0) return;
        if (!(b0.features || []).some((f) => MAKES(f))) return say("◇ the body has no solid yet");
        const picks = allPicks(L).filter((k) => k.bid === b0.id), of = (k) => picks.filter((x) => x.kind === k), F = of("face"), Ed = of("edge"), Vx = of("vertex"), size = sizeOfBody(L, b0);
        let o = null;
        if (Vx.length === 3 && picks.length === 3) o = { how: "three", pts: Vx.map((k) => k.ref.p.slice()) };
        else if (F.length === 2 && picks.length === 2) o = { how: "mid", ref: { p: F[0].ref.p, n: F[0].ref.n }, ref2: { p: F[1].ref.p, n: F[1].ref.n } };
        else if (F.length === 1 && picks.length === 1) o = { how: "offset", ref: { p: F[0].ref.p, n: F[0].ref.n }, dist: String(niceOf(size * 0.25)) };
        else if (Ed.length === 1 && picks.length === 1) {
          const m = E.body.meshOf(L, b0), r = m ? edgeRefOf(m, topoOf(m), Ed[0]) : null; if (!r || !r.n1) return say("◇ that edge has one face only - pick another");
          const hx = v3.cross(r.n1, r.n2); if (!(Math.hypot(...hx) > 1e-6)) return say("◇ that edge is flat (its two faces are one plane) - pick another");
          o = { how: "angle", ref: { p: r.p, n: r.n1 }, hinge: { p: r.p, d: v3.unit(hx) }, angle: "45" };
        } else return say("◇ Plane: pick a face (offset from it), two parallel faces (midway), an edge (at an angle, hinged on it) or three vertices (through them) - Pick ▾ Face / Edge / Vertex, Shift+click for more");
        const f = B().normFeature(Object.assign({ type: "plane" }, o));
        try { B().planeOf(f, B().resolveParams(b0.params || []).values); } catch (e) { return say("◇ " + e.message); }
        const b2 = clone(b0); f.name = "Plane" + (b2.features.filter((x) => x.type === "plane").length + 1);
        b2.features.push(f); U3.feat[L.id + "/" + b2.id] = f.id; U3.pick = null; U3.sel = [];
        return E.body.commit(L, b2, "🧊 a construction plane").then(() => { U3.key = ""; paint3d(); E.drawOverlay(); say("◇ " + f.name + ({ offset: " - Offset in the bar (or drag its arrow)", angle: " - Angle in the bar", mid: " - midway between the faces", three: " - through the three vertices" })[f.how] + "; ✎ Sketch on plane / ⇋ Mirror across it"); });
      }
      /** a body's construction planes on the canvas: [{fid, f, o, n, c3 (the body's space), C (4 canvas corners), c}] - a square
          round the body's middle (its size 1.2 × the body's), the body's own space -> canvas like a pick */
      function planesOf(L, b) {
        const feats = (b.features || []).filter((f) => f.type === "plane" && !f.off); if (!feats.length || !PB().itemXf) return [];
        let vals = {}; try { vals = B().resolveParams(b.params || []).values; } catch (e) { /* the planes that need no parameter still draw */ }
        const m = E.body.meshOf(L, b), bb = m ? B().meshInfo(m).bbox : [[0, 0, 0], [100, 100, 100]], mid = [0, 1, 2].map((i) => (bb[0][i] + bb[1][i]) / 2);
        const h = (Math.max(bb[1][0] - bb[0][0], bb[1][1] - bb[0][1], bb[1][2] - bb[0][2]) || 100) * 0.6, xf = PB().itemXf(b), toC = (p) => E.body.pointOnCanvas(L, xf(p[0], p[1], p[2])), out = [];
        for (const f of feats) {
          let P; try { P = B().planeOf(f, vals); } catch (e) { continue; }
          const n = P.n, c3 = v3.sub(mid, v3.mul(n, v3.dot(v3.sub(mid, P.o), n))), u = v3.unit(v3.cross(n, Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0])), w = v3.cross(n, u);
          out.push({ fid: f.id, f, o: P.o, n, c3: c3.map((x) => Math.round(x * 1e4) / 1e4), c: toC(c3), C: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, d]) => toC(v3.add(c3, v3.add(v3.mul(u, a * h), v3.mul(w, d * h))))) });
        }
        return out;
      }
      function planePick(L, b, fid) { const P = planesOf(L, b).find((x) => x.fid === fid); return P ? { L: L.id, bid: b.id, kind: "plane", fid, name: P.f.name, ref: { p: P.c3, n: P.n } } : null; }
      function quadPath(g, C) { g.beginPath(); g.moveTo(C[0][0], C[0][1]); for (let i = 1; i < 4; i++) g.lineTo(C[i][0], C[i][1]); g.closePath(); }
      E.overlayHooks.push((g, px) => {                                    // every plane of the 3D layer: orange; the bar's / the face being sketched on brighter
        const L = S.w ? E.layer() : null; if (!L || L.visible === false || !L.smart || !L.smart.scene3d || !PB().itemXf) return;
        const p = px || 1 / (S.zoom || 1), fn = featNow(L);
        for (const b of L.smart.scene3d.bodies) { if (b.hidden) continue; for (const P of planesOf(L, b)) {
          const on = (fn && fn.f.id === P.fid) || (U3.plane && U3.plane.fid === P.fid);
          g.save(); quadPath(g, P.C); g.fillStyle = "rgba(245,158,44," + (on ? 0.18 : 0.07) + ")"; g.fill(); g.strokeStyle = "rgba(245,158,44," + (on ? 0.95 : 0.6) + ")"; g.lineWidth = (on ? 2 : 1.25) * p; g.stroke();
          g.font = Math.round(11 * p) + "px sans-serif"; g.fillStyle = "rgba(245,158,44,.95)"; const lo = P.C.reduce((a, c) => (c[1] > a[1] ? c : a)); g.fillText("◇ " + P.f.name, lo[0] + 4 * p, lo[1] - 4 * p); g.restore();
        } }
      });
      function drawPlanePick(g, px, L, pk, hover) {
        const b = L.smart.scene3d.bodies.find((x) => x.id === pk.bid), P = b && planesOf(L, b).find((x) => x.fid === pk.fid); if (!P) return;
        const p = px || 1 / (S.zoom || 1); g.save(); quadPath(g, P.C); g.fillStyle = hover ? "rgba(38,128,235,.12)" : "rgba(38,128,235,.25)"; g.fill(); g.strokeStyle = "#2680eb"; g.lineWidth = (hover ? 2 : 3) * p; if (hover) g.setLineDash([5 * p, 3 * p]); g.stroke(); g.restore();
      }
      /** the plane under canvas point q: {border (its edge within 6 px - wins over the body), inside (in the square)} */
      function planeAt(L, q) {
        const tol = 6 / (S.zoom || 1); let border = null, inside = null;
        for (const b of L.smart.scene3d.bodies) { if (b.hidden) continue; for (const P of planesOf(L, b)) {
          let dm = Infinity; for (let i = 0; i < 4; i++) dm = Math.min(dm, segD(q, P.C[i], P.C[(i + 1) % 4]).d);
          const pk = () => ({ L: L.id, bid: b.id, kind: "plane", fid: P.fid, name: P.f.name, ref: { p: P.c3, n: P.n }, at: [q[0], q[1]] });
          if (dm < tol) { if (!border || dm < border.d) border = { d: dm, pk: pk() }; } else if (!inside && (bary(q, P.C[0], P.C[1], P.C[2]) || bary(q, P.C[0], P.C[2], P.C[3]))) inside = pk();
        } }
        return { border: border && border.pk, inside };
      }
      /** 3.147.0: the text of a 3D text feature changed - one undo step; its outlines are read again and the body follows */
      function editText(TL, o) {
        E.structOp("edit the 3D text", () => { Object.assign(TL.text, o); if (o.str != null && /^T /.test(TL.name)) TL.name = "T " + String(o.str).slice(0, 24); E.D.rasterize(TL); });
        textPath(TL); E.refresh(); U3.key = ""; paint3d();
        say("T " + TL.name + ": the letters are made again from the text - the body follows");
      }
      /** ⧈ OFFSET the picked face(s) (Tim: "add an offset tool to offset a face") - the outline offset into the face (Blender's
          Inset, SketchUp's Offset): the face split in two, the inner one to pick and push; its Depth pushes / sinks it at once */
      function offsetPick(L) {
        const faces = allPicks(L).filter((k) => k.kind === "face"); if (!faces.length) return say("🧊 ⧈ Offset: pick a face first (Pick ▾ Face)");
        const b0 = L.smart.scene3d.bodies.find((b) => b.id === faces[0].bid); if (!b0) return;
        if (E.body.active(L).id !== b0.id) E.body.pickBody(L, b0.id, true);
        const b2 = clone(b0), ins = String(niceOf(sizeOfBody(L, b0) * 0.08));
        for (const pk of faces) { const f = B().normFeature({ type: "offsetface", ref: { p: pk.ref.p, n: pk.ref.n }, inset: ins, depth: "0" }); f.name = "Offset" + (b2.features.filter((x) => x.type === "offsetface").length + 1); b2.features.push(f); U3.feat[L.id + "/" + b2.id] = f.id; }
        U3.pick = null; U3.sel = [];
        return E.body.commit(L, b2, "🧊 offset " + (faces.length > 1 ? faces.length + " faces" : "the face")).then(() => { U3.key = ""; paint3d(); E.drawOverlay(); say("🧊 ⧈ offset - change Inset / Depth in the bar (or drag its depth arrow); the inner face can be picked and pushed"); });
      }
      const nearRing = (Gq, q, z) => Math.hypot(q[0] - Gq.c[0], q[1] - Gq.c[1]) * z < 9;
      /** the source edge's polyline (the body's space) from the mesh: the edge group running through ref.p */
      function edgeLine(L, ac, p) {
        const m = E.body.meshOf(L, ac); if (!m || !m.edgeGroups) return null;
        const EL = m.edgeLines, at = (k) => [EL[3 * k], EL[3 * k + 1], EL[3 * k + 2]]; let best = null, bd = Infinity;
        for (const g of m.edgeGroups) for (let k = g[0]; k + 1 < g[0] + g[1]; k += 2) {
          const a = at(k), b2 = at(k + 1), ab = [b2[0] - a[0], b2[1] - a[1], b2[2] - a[2]], L2 = ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2] || 1e-12;
          const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1] + (p[2] - a[2]) * ab[2]) / L2)), dd = Math.hypot(p[0] - a[0] - ab[0] * t, p[1] - a[1] - ab[1] * t, p[2] - a[2] - ab[2] * t);
          if (dd < bd) { bd = dd; best = g; }
        }
        if (!best) return null; const out = []; for (let k = best[0]; k + 1 < best[0] + best[1]; k += 2) out.push([at(k), at(k + 1)]); return out;
      }
      /** a grab starts at canvas point q: the canvas move of a unit along the body's X / Y / Z there (orthographic: the same everywhere) */
      function startGrab(Gq, q, modal, zero) {                          // zero: from the edge / vertex itself (after E - it follows the pointer from there)
        const J = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((e) => { const c2 = Gq.toC([Gq.end[0] + e[0], Gq.end[1] + e[1], Gq.end[2] + e[2]]); return [c2[0] - Gq.c[0], c2[1] - Gq.c[1]]; });
        const r1 = J.map((c) => c[0]), r2 = J.map((c) => c[1]), dv = v3.cross(r1, r2);
        if (!(Math.hypot(...dv) > 1e-12)) return say("🧊 the view is flat on - turn it a little");
        const base = zero ? [0, 0, 0] : Gq.V0.slice();
        const segs = Gq.segs || (Gq.one.type === "edgeface" ? edgeLine(Gq.L, Gq.ac, Gq.p) : null), dots = Gq.dots || (Gq.one.type === "vertline" ? [Gq.p] : null);
        man = { Gr: Object.assign({}, Gq, { J, r1, r2, dv, base, segs, dots }), m0: q.slice(), cur: base.slice(), axis: null, modal: !!modal, b0: clone(E.body.active(Gq.L)), q: q.slice() };
        U3.hover = null; E.stage.style.cursor = "move"; E.drawOverlay();
        say("🧊 move " + (Gq.kind === "vmove" ? "the picked corners" : Gq.kind === "multi" ? "the new edges / corners" : "the " + (Gq.one.type === "edgeface" ? "edge" : "vertex")) + " any way · X / Y / Z = along one axis (again = free) · Shift = fine · " + (modal ? "click / Enter = done" : "let go = done") + " · Esc / right-click = put back");
      }
      /** the pointer at q while grabbing: the move in the view's plane (or along the axis), rounded (1; Shift 0.1) */
      function moveGrab(q, fine) {
        const m = man, G2 = m.Gr, d = [q[0] - m.m0[0], q[1] - m.m0[1]], st = fine ? 0.1 : 1; m.q = q.slice(); let D;
        if (m.axis) { const j = { x: 0, y: 1, z: 2 }[m.axis], c = G2.J[j], cc = c[0] * c[0] + c[1] * c[1]; if (cc < 1e-12) return; const t = (d[0] * c[0] + d[1] * c[1]) / cc; D = [0, 0, 0]; D[j] = t; }
        else {                                                           // J·D = d with D square to the line of sight (r1 × r2)
          const M3 = [G2.r1, G2.r2, G2.dv], det = (A) => A[0][0] * (A[1][1] * A[2][2] - A[1][2] * A[2][1]) - A[0][1] * (A[1][0] * A[2][2] - A[1][2] * A[2][0]) + A[0][2] * (A[1][0] * A[2][1] - A[1][1] * A[2][0]);
          const dt = det(M3), rhs = [d[0], d[1], 0]; if (Math.abs(dt) < 1e-12) return;
          D = [0, 1, 2].map((c) => det(M3.map((row, i) => row.map((x, j) => (j === c ? rhs[i] : x)))) / dt);
        }
        const V = [0, 1, 2].map((i) => Math.round((G2.base[i] + D[i]) / st) * st).map((x) => Math.round(x * 1e4) / 1e4);
        if (JSON.stringify(V) === JSON.stringify(m.cur)) { E.drawOverlay(); return; }
        m.cur = V; E.drawOverlay(); if (Math.hypot(...V) > 1e-6) liveVal(m);
      }
      function endGrab(ok) {
        const m = man; if (!m || !m.Gr) return; man = null; E.stage.style.cursor = "";
        const same = JSON.stringify(m.cur.map((x) => Math.round(x * 1e4) / 1e4)) === JSON.stringify(m.Gr.V0.map((x) => Math.round(x * 1e4) / 1e4));
        if (!ok || same || !(Math.hypot(...m.cur) > 1e-6)) { unLive(m.Gr.L); E.drawOverlay(); if (!ok) say("🧊 put back"); return; }
        if (E.body.liveEnd) E.body.liveEnd(m.Gr.L, true);
        const b2 = grabBody(m), G2 = m.Gr; if (!b2) { E.refresh(); return; }
        if (G2.kind === "vmove") { U3.feat[G2.L.id + "/" + b2.id] = G2.vfid; U3.pick = null; U3.sel = []; }
        E.body.commit(G2.L, b2, G2.kind === "vmove" ? "🧊 move " + G2.pts.length + " corner(s)" : "🧊 move the extrusion").then(() => { U3.key = ""; paint3d(); E.drawOverlay(); });
      }
      /* 3.148.0: is this press on one of the bar's handles? (a pattern's arrow sits past the last copy - off the body's pixels - so the Move tool's "a click on nothing" must leave it) */
      const wants = (p, z) => { if (man || !E.pos) return false; const Gq = grabOf(), R = arcOf(), Z = sizeOf(); return !!((Gq && nearRing(Gq, p, z)) || (R && nearArc(R, p, z)) || (Z && nearSize(Z, p, z)) || arrows().some((x) => nearArrow(x, p, z)) || planeWants(p)); };
      /* 3.149.0: a construction plane under the pointer (Pick ▾ Face / any) - off the body's pixels too */
      const planeWants = (p) => { if (S.tool !== "move" || (U3.mode !== "face" && U3.mode !== "any")) return false; const L = S.w ? E.layer() : null; if (!L || !L.smart || !L.smart.scene3d) return false; const pl = planeAt(L, p); return !!(pl.border || pl.inside); };
      E.stage.addEventListener("pointerdown", (e) => {
        if (man && man.Gr && man.modal) { e.stopImmediatePropagation(); e.preventDefault(); endGrab(e.button === 0); return; }   // 3.144.0: G / E - a click = done, right = put back
        if (e.button !== 0 || man || !E.pos) return;
        const p = E.pos(e), z = S.zoom || 1, R = arcOf(), grab = (m) => { e.stopImmediatePropagation(); e.preventDefault(); const L = (m.R || m.Z || m.A).L; man = Object.assign(m, { b0: clone(E.body.active(L)) }); U3.hover = null; try { E.stage.setPointerCapture(e.pointerId); } catch (er) { /* fine */ } };
        const Gq = grabOf(); if (Gq && nearRing(Gq, p, z)) { e.stopImmediatePropagation(); e.preventDefault(); try { E.stage.setPointerCapture(e.pointerId); } catch (er) { /* fine */ } return startGrab(Gq, p, false); }   // 3.144.0
        if (R && nearArc(R, p, z)) return grab({ R, cur: null });                       // 3.140.0
        const Z = sizeOf(); if (Z && nearSize(Z, p, z)) return grab({ Z, p0: p, cur: null });   // 3.142.0
        const A = arrows().find((x) => nearArrow(x, p, z)); if (!A) return;             // 3.142.0: + a two sides extrude's other arrow
        grab({ A, p0: p, cur: null });
      }, true);
      E.stage.addEventListener("contextmenu", (e) => { if (man && man.Gr) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
      E.stage.addEventListener("pointermove", (e) => {
        if (E.pos) lastQ = E.pos(e);
        if (!man) { if (!E.pos) return; const q = E.pos(e), z = S.zoom || 1, R = arcOf(), Z = sizeOf(), As = arrows(), Gq = grabOf(); const on = As.some((A) => nearArrow(A, q, z)) || (R && nearArc(R, q, z)) || (Z && nearSize(Z, q, z)); E.stage.style.cursor = Gq && nearRing(Gq, q, z) ? "move" : on ? "grab" : U3.hover ? "pointer" : ""; return; }
        e.stopImmediatePropagation();
        if (man.Gr) { moveGrab(E.pos(e), e.shiftKey); return; }
        if (man.R) { const was = man.cur; man.cur = arcAngle(man.R, E.pos(e), man.cur == null ? man.R.ang : man.cur, e.shiftKey); E.stage.style.cursor = "grabbing"; E.drawOverlay(); if (man.cur !== was) liveVal(man); return; }
        const M = man.Z || man.A, p = E.pos(e), along = (p[0] - man.p0[0]) * M.u[0] + (p[1] - man.p0[1]) * M.u[1], was = man.cur;
        man.cur = man.Z ? niceR(M.v + along / M.per, e.shiftKey) : niceD(M.d + along / M.per, e.shiftKey); E.stage.style.cursor = "grabbing"; E.drawOverlay();
        if (man.cur !== was) liveVal(man);
      }, true);
      E.stage.addEventListener("pointerup", (e) => {
        if (!man) return; e.stopImmediatePropagation();
        if (man.Gr) { if (!man.modal) endGrab(true); return; }
        const m = man; man = null; E.stage.style.cursor = "";
        if (m.R) { if (m.cur != null && m.cur !== m.R.ang) setVal(m.R.L, m.R.fid, "angle", String(m.cur)); else unLive(m.R.L); E.drawOverlay(); return; }
        if (m.Z) { if (m.cur != null && m.cur !== m.Z.v) setVal(m.Z.L, m.Z.fid, m.Z.k, String(m.cur)); else unLive(m.Z.L); E.drawOverlay(); return; }
        if (m.cur == null || m.cur === m.A.d) { unLive(m.A.L); E.drawOverlay(); return; }
        setVal(m.A.L, m.A.fid, m.A.k || "dist", String(m.cur)); E.drawOverlay();
      }, true);
      /* the keys while grabbing (before the tools) and Blender's G / E to start one */
      doc.addEventListener("keydown", (e) => {
        if (man && man.Gr) {
          const k = e.key.toLowerCase();
          if (["x", "y", "z"].includes(k) && !e.ctrlKey && !e.metaKey && !e.altKey) { man.axis = man.axis === k ? null : k; moveGrab(man.q, e.shiftKey); }
          else if (e.key === "Escape") endGrab(false);
          else if (e.key === "Enter") endGrab(true);
          else if (e.key === "Shift") return;
          else return;
          e.preventDefault(); e.stopImmediatePropagation(); return;
        }
        if (man || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
        const k = e.key.toLowerCase(); if (k !== "g" && k !== "e" && k !== "i") return;
        const t = e.target, tag = (t && t.tagName) || ""; if (/INPUT|TEXTAREA|SELECT/.test(tag) || (t && t.isContentEditable)) return;
        const host = E.stage.parentNode; if (!(t === E.stage || (host && host.contains(t)) || (E.kx && E.kx.contains(t)))) return;
        const L = S.w ? E.layer() : null; if (!L || !L.smart || !L.smart.scene3d || S.tool !== "move") return;
        const q = lastQ || null;
        const picks = allPicks(L); if (picks.some((x) => x.kind === "plane")) return;   // 3.149.0
        if (k === "g") {                                                  // 3.145.0: picks = move them (the body's own corners); else the picked extrusion's end
          if (picks.length) { const Gq = moveGq(L); if (!Gq) return; e.preventDefault(); e.stopImmediatePropagation(); startGrab(Gq, q || Gq.c, true, true); return; }
          const Gq = grabOf(); if (!Gq) return; e.preventDefault(); e.stopImmediatePropagation(); startGrab(Gq, q || Gq.c, true); return;
        }
        if (k === "i") { if (!picks.some((x) => x.kind === "face")) return; e.preventDefault(); e.stopImmediatePropagation(); offsetPick(L); return; }
        if (!picks.length) return;
        e.preventDefault(); e.stopImmediatePropagation();
        const at = lastQ;                                                 // where the pointer is - the edge / vertex under it
        Promise.resolve(extrudePick(L)).then((ids) => { const Gq = multiGq(L, ids || []); if (Gq) startGrab(Gq, at || Gq.c, true, true); });
      }, true);
      E.overlayHooks.push((g, px) => {                                   // 3.144.0: the ring; while grabbing the moved edge / vertex + its new face
        const p = px || 1 / (S.zoom || 1);
        if (!man) { const Gq = grabOf(); if (!Gq) return; g.save(); g.beginPath(); g.arc(Gq.c[0], Gq.c[1], 7 * p, 0, Math.PI * 2); g.lineWidth = 3 * p; g.strokeStyle = "rgba(20,20,20,.75)"; g.stroke(); g.lineWidth = 1.6 * p; g.strokeStyle = "#fff"; g.stroke(); g.restore(); return; }
        if (!man.Gr) return;
        const G2 = man.Gr, V = man.cur, mvd = (q) => G2.toC([q[0] + V[0], q[1] + V[1], q[2] + V[2]]), c = G2.toC([G2.p[0] + V[0], G2.p[1] + V[1], G2.p[2] + V[2]]), mv = G2.kind === "vmove";
        g.save();
        if (man.axis) { const j = { x: 0, y: 1, z: 2 }[man.axis], u = G2.J[j], l = Math.hypot(u[0], u[1]) || 1, far = 4000; g.strokeStyle = AXC[man.axis]; g.lineWidth = 1.5 * p; g.beginPath(); g.moveTo(G2.c[0] - (u[0] / l) * far, G2.c[1] - (u[1] / l) * far); g.lineTo(G2.c[0] + (u[0] / l) * far, G2.c[1] + (u[1] / l) * far); g.stroke(); }
        g.fillStyle = "rgba(245,158,44,.28)"; g.strokeStyle = "#f59e2c"; g.lineWidth = 2.5 * p; g.lineCap = "round";
        if (G2.segs && G2.segs.length) {                                 // the new face: from the edge to where it is moved (3.145.0: a Move - the edges where they go)
          if (!mv) { g.beginPath(); for (const [a, b2] of G2.segs) { const A0 = G2.toC(a), B0 = G2.toC(b2), A1 = mvd(a), B1 = mvd(b2); g.moveTo(A0[0], A0[1]); g.lineTo(B0[0], B0[1]); g.lineTo(B1[0], B1[1]); g.lineTo(A1[0], A1[1]); g.closePath(); } g.fill(); }
          g.beginPath(); for (const [a, b2] of G2.segs) { const A1 = mvd(a), B1 = mvd(b2); g.moveTo(A1[0], A1[1]); g.lineTo(B1[0], B1[1]); } g.stroke();
        }
        for (const q of G2.dots || []) { const s0 = G2.toC(q), s1 = mvd(q); if (!mv) { g.beginPath(); g.moveTo(s0[0], s0[1]); g.lineTo(s1[0], s1[1]); g.stroke(); } g.beginPath(); g.arc(s1[0], s1[1], 3.5 * p, 0, Math.PI * 2); g.fillStyle = "#f59e2c"; g.fill(); g.fillStyle = "rgba(245,158,44,.28)"; }
        g.beginPath(); g.arc(c[0], c[1], 5 * p, 0, Math.PI * 2); g.fillStyle = "#f59e2c"; g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1.5 * p; g.stroke();
        const r1 = (x) => (Math.abs(x) < 1e-9 ? 0 : x), txt = "Dx " + r1(+(V[0] - G2.base[0]).toFixed(1)) + "   Dy " + r1(+(V[1] - G2.base[1]).toFixed(1)) + "   Dz " + r1(+(V[2] - G2.base[2]).toFixed(1)) + (man.axis ? "   along " + man.axis.toUpperCase() : "   (free)"), at = man.q || c;
        g.font = `600 ${12 * p}px system-ui,sans-serif`; const w = g.measureText(txt).width; g.fillStyle = "rgba(20,20,20,.85)"; g.fillRect(at[0] + 14 * p, at[1] + 10 * p, w + 10 * p, 18 * p); g.fillStyle = "#fff"; g.fillText(txt, at[0] + 19 * p, at[1] + 23 * p);
        g.restore();
      });
      /* ---- 3.139.0 (Tim: "allow user to select edge or face or vertex on a body and extrude that face or edge (will create
         a new face) or vertex (will create a new edge)"): Pick ▾ Face / Edge / Vertex / any - a click on a body (the Move
         tool) picks one (its mesh's faceGroups / edgeGroups from OpenCascade, projected; the front-most; vertex > edge > face
         within 8 px); it lights up blue; ⬆ Extrude it adds a parametric feature (body3d pushface / edgeface / vertline -
         found again by its point when the body is rebuilt) and picks it, so its arrow drags the distance. */
      const projCache = new WeakMap();
      function projOf(L, b) {
        const m = E.body.meshOf && E.body.meshOf(L, b); if (!m || !PB().itemXf) return null;
        const X = L.smart.scene3d || L.smart.body, sm = L.smart, key = JSON.stringify([X.view, X.k, X.anchor, sm.t && sm.t.quad, b.pos, b.rot, b.piv, b.scl]);
        const c = projCache.get(m); if (c && c.key === key) return c;
        const xf = PB().itemXf(b), pr = (x, y, z) => { const w = xf(x, y, z), q = E.body.pointOnCanvas(L, w); return [q[0], q[1], PB().toScreen(X.view, w)[2]]; };
        const V = m.vertices, P = []; for (let i = 0; i + 2 < V.length; i += 3) P.push(pr(V[i], V[i + 1], V[i + 2]));
        const EL = m.edgeLines || [], Q = []; for (let i = 0; i + 2 < EL.length; i += 3) Q.push(pr(EL[i], EL[i + 1], EL[i + 2]));
        const out = { key, m, P, Q }; projCache.set(m, out); return out;
      }
      const bary = (q, a, b, c) => { const d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(d) < 1e-12) return null; const l1 = ((b[1] - c[1]) * (q[0] - c[0]) + (c[0] - b[0]) * (q[1] - c[1])) / d, l2 = ((c[1] - a[1]) * (q[0] - c[0]) + (a[0] - c[0]) * (q[1] - c[1])) / d, l3 = 1 - l1 - l2; return l1 >= -1e-6 && l2 >= -1e-6 && l3 >= -1e-6 ? [l1, l2, l3] : null; };
      const segD = (q, a, b) => { const ab = [b[0] - a[0], b[1] - a[1]], L2 = ab[0] * ab[0] + ab[1] * ab[1] || 1e-12, t = Math.max(0, Math.min(1, ((q[0] - a[0]) * ab[0] + (q[1] - a[1]) * ab[1]) / L2)); return { d: Math.hypot(q[0] - a[0] - ab[0] * t, q[1] - a[1] - ab[1] * t), t }; };
      /** what is under canvas point q on the 3D layer's bodies -> {L, bid, kind, ref, vo, ...} | null */
      function pickAt(L, q, mode) {                                      // 3.149.0: a plane's border wins; inside a plane = when no body is there
        if (!L.smart.scene3d) return null; const md = mode || U3.mode, pl = md === "face" || md === "any" ? planeAt(L, q) : null;
        return (pl && pl.border) || pickMesh(L, q, mode) || (pl && pl.inside) || null;
      }
      function pickMesh(L, q, mode) {
        const X = L.smart.scene3d; if (!X) return null;
        const z = S.zoom || 1, tolV = 8 / z, tolE = 6 / z;
        let face = null, edge = null, vert = null;
        for (const b of X.bodies) {
          if (b.hidden) continue; const pj = projOf(L, b); if (!pj) continue;
          const { m, P, Q } = pj, T = m.triangles, info = B().meshInfo(m), bb = info.bbox, size = Math.hypot(bb[1][0] - bb[0][0], bb[1][1] - bb[0][1], bb[1][2] - bb[0][2]) || 1;
          let fz = -Infinity, ft = -1;
          for (let t = 0; t + 2 < T.length; t += 3) { const w = bary(q, P[T[t]], P[T[t + 1]], P[T[t + 2]]); if (!w) continue; const dz = w[0] * P[T[t]][2] + w[1] * P[T[t + 1]][2] + w[2] * P[T[t + 2]][2]; if (dz > fz) { fz = dz; ft = t; } }
          const eps = size * 0.02 + 0.5, front = (dz) => ft < 0 || dz >= fz - eps;
          if (ft >= 0 && (!face || fz > face.z)) face = { b, m, t: ft, z: fz, size };
          for (const g of m.edgeGroups || []) {
            const s0 = g[0], n = g[1];
            for (let k = s0; k + 1 < s0 + n; k += 2) { const r = segD(q, Q[k], Q[k + 1]), dz = Q[k][2] + (Q[k + 1][2] - Q[k][2]) * r.t; if (r.d < tolE && front(dz) && (!edge || r.d < edge.d - 1e-9 || (Math.abs(r.d - edge.d) < 1e-9 && dz > edge.z))) edge = { b, m, g, d: r.d, z: dz, size }; }
            for (const k of [s0, s0 + n - 1]) { const dd = Math.hypot(q[0] - Q[k][0], q[1] - Q[k][1]); if (dd < tolV && front(Q[k][2]) && (!vert || dd < vert.d)) vert = { b, m, k, d: dd, z: Q[k][2], size }; }
          }
        }
        const md = mode || U3.mode, V = (x) => [x[0], x[1], x[2]];
        const mid = (m) => { const bb = B().meshInfo(m).bbox; return [0, 1, 2].map((i) => (bb[0][i] + bb[1][i]) / 2); };
        const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return v.map((x) => Math.round((x / l) * 1e6) / 1e6); };
        const r6 = (v) => v.map((x) => Math.round(x * 1e4) / 1e4);
        if (vert && (md === "vertex" || md === "any")) {
          const EL = vert.m.edgeLines, p = r6([EL[3 * vert.k], EL[3 * vert.k + 1], EL[3 * vert.k + 2]]), c = mid(vert.m);
          return { L: L.id, bid: vert.b.id, kind: "vertex", ref: { p }, vo: unit([p[0] - c[0], p[1] - c[1], p[2] - c[2]]) };
        }
        if (edge && (md === "edge" || md === "any")) {
          const EL = edge.m.edgeLines, pts = []; for (let k = edge.g[0]; k < edge.g[0] + edge.g[1]; k++) pts.push([EL[3 * k], EL[3 * k + 1], EL[3 * k + 2]]);
          const segs = []; let tot = 0; for (let k = 0; k + 1 < pts.length; k += 2) { const l = Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1], pts[k + 1][2] - pts[k][2]); segs.push([pts[k], pts[k + 1], l]); tot += l; }
          let acc = 0, p = pts[0]; for (const [a, b2, l] of segs) { if (acc + l >= tot / 2) { const t = l ? (tot / 2 - acc) / l : 0; p = [0, 1, 2].map((i) => a[i] + (b2[i] - a[i]) * t); break; } acc += l; }
          const a = pts[0], b2 = pts[pts.length - 1], c = mid(edge.m), dv = unit([b2[0] - a[0], b2[1] - a[1], b2[2] - a[2]]), w = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], k = w[0] * dv[0] + w[1] * dv[1] + w[2] * dv[2];
          let vo = [w[0] - dv[0] * k, w[1] - dv[1] * k, w[2] - dv[2] * k]; if (Math.hypot(...vo) < 1e-9) vo = [0, 0, 1];
          return { L: L.id, bid: edge.b.id, kind: "edge", ref: { p: r6(p), a: r6(V(a)), b: r6(V(b2)) }, vo: unit(vo), g: edge.g[2] };
        }
        if (face && (md === "face" || md === "any")) {
          const m = face.m, T = m.triangles, Vv = m.vertices, Nn = m.normals, t = face.t, ids = [T[t], T[t + 1], T[t + 2]];
          const p = [0, 1, 2].map((i) => (Vv[3 * ids[0] + i] + Vv[3 * ids[1] + i] + Vv[3 * ids[2] + i]) / 3);
          let n = [0, 1, 2].map((i) => Nn[3 * ids[0] + i] + Nn[3 * ids[1] + i] + Nn[3 * ids[2] + i]);
          if (!(Math.hypot(...n) > 1e-9)) { const A = ids.map((j) => [Vv[3 * j], Vv[3 * j + 1], Vv[3 * j + 2]]), u = [A[1][0] - A[0][0], A[1][1] - A[0][1], A[1][2] - A[0][2]], v = [A[2][0] - A[0][0], A[2][1] - A[0][1], A[2][2] - A[0][2]]; n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; }
          const grp = (m.faceGroups || []).find((g) => t >= g[0] && t < g[0] + g[1]);
          return { L: L.id, bid: face.b.id, kind: "face", ref: { p: r6(p), n: unit(n) }, g: grp ? grp[2] : null, gr: grp ? [grp[0], grp[1]] : [t, 3], at: [q[0], q[1]] };   // 3.151.0: at = the canvas spot clicked (a hole goes there)
        }
        return null;
      }
      const niceOf = (x) => { const p = Math.pow(10, Math.floor(Math.log10(x))), q = x / p; return (q < 1.5 ? 1 : q < 3.5 ? 2 : q < 7.5 ? 5 : 10) * p; };
      function sizeOfBody(L, b0) { const m = E.body.meshOf(L, b0), bb = m ? B().meshInfo(m).bbox : [[0, 0, 0], [100, 100, 100]]; return Math.max(bb[1][0] - bb[0][0], bb[1][1] - bb[0][1], bb[1][2] - bb[0][2]) || 100; }
      /** ⬆ every pick extruded (3.145.0: one or many - Shift / loop / ring): a face pushed, an edge -> a new face, a vertex -> a
          new edge; one undo step; the last picked in the bar -> Promise [ids of the edge / vertex ones] */
      function extrudePick(L) {
        const picks = allPicks(L); if (!picks.length) return Promise.resolve([]);
        const X = L.smart.scene3d, b0 = X.bodies.find((b) => b.id === picks[0].bid); if (!b0) return Promise.resolve([]);
        if (E.body.active(L).id !== b0.id) E.body.pickBody(L, b0.id, true);
        const size = sizeOfBody(L, b0), b2 = clone(b0), ids = [];
        for (const pk of picks) {
          const type = { face: "pushface", edge: "edgeface", vertex: "vertline" }[pk.kind];
          const f = B().normFeature(Object.assign({ type, ref: pk.ref, dist: String(niceOf(size * 0.25)) }, pk.kind === "face" ? {} : { dir: "out", vo: pk.vo }));
          f.name = { pushface: "FaceExtrude", edgeface: "EdgeExtrude", vertline: "VertexExtrude" }[type] + (b2.features.filter((x) => x.type === type).length + 1);
          b2.features.push(f); U3.feat[L.id + "/" + b2.id] = f.id; if (type !== "pushface") ids.push(f.id);
        }
        const what = picks.length > 1 ? picks.length + " picks" : "the " + picks[0].kind;
        U3.pick = null; U3.sel = [];
        return E.body.commit(L, b2, "🧊 extrude " + what).then(() => { U3.key = ""; paint3d(); E.drawOverlay(); return ids; });
      }
      /* ---- 3.145.0 (Tim: "allow user to select multiple vertices or edges and do a ring or loop selection"): Shift+click adds
         to / takes out of the picks; Alt+click an edge = its LOOP (Blender: across each 4-edge corner; at a 3-edge corner the
         outline of the face facing you), Ctrl+Alt+click = its RING (the edges facing it across each 4-sided face); in Vertex
         mode a loop / ring picks its corners. The topology comes from the mesh: faceGroups / edgeGroups, an edge's faces =
         the faces whose outline it lies on, its corners = its ends. */
      const allPicks = (L) => [U3.pick].concat(U3.sel || []).filter((k) => k && (!L || k.L === L.id));
      const topoCache = new WeakMap();
      function topoOf(m) {
        let T = topoCache.get(m); if (T) return T;
        const EL = m.edgeLines, at = (k) => [EL[3 * k], EL[3 * k + 1], EL[3 * k + 2]], bb = B().meshInfo(m).bbox, size = Math.hypot(bb[1][0] - bb[0][0], bb[1][1] - bb[0][1], bb[1][2] - bb[0][2]) || 1, tol = size * 2e-3 + 1e-4;
        const vk = (p) => p.map((x) => Math.round(x * 100) / 100).join(","), vmap = new Map(), verts = [];
        const vid = (p) => { const k = vk(p); if (!vmap.has(k)) { vmap.set(k, verts.length); verts.push({ id: verts.length, p, edges: [] }); } return vmap.get(k); };
        const edges = (m.edgeGroups || []).map((g, i) => { const pts = []; for (let k = g[0]; k < g[0] + g[1]; k++) pts.push(at(k)); const a = vid(pts[0]), b = vid(pts[pts.length - 1]); verts[a].edges.push(i); if (b !== a) verts[b].edges.push(i); return { i, g: g[2], pts, a, b, faces: [] }; });
        const V = m.vertices, Tr = m.triangles, P = (j) => [V[3 * j], V[3 * j + 1], V[3 * j + 2]];
        const faces = (m.faceGroups || []).map((g, i) => {
          const cnt = new Map(); for (let t = g[0]; t + 2 < g[0] + g[1]; t += 3) { const ids = [Tr[t], Tr[t + 1], Tr[t + 2]]; for (let s = 0; s < 3; s++) { const a = ids[s], b = ids[(s + 1) % 3], k = a < b ? a + "_" + b : b + "_" + a; cnt.set(k, (cnt.get(k) || 0) + 1); } }
          const segs = []; for (const [k, n] of cnt) if (n === 1) { const [a, b] = k.split("_").map(Number); segs.push([P(a), P(b)]); }
          return { i, g: g[2], gr: [g[0], g[1]], segs, edges: [] };
        });
        const d3 = (q, a, b) => { const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L2 = ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2] || 1e-12, t = Math.max(0, Math.min(1, ((q[0] - a[0]) * ab[0] + (q[1] - a[1]) * ab[1] + (q[2] - a[2]) * ab[2]) / L2)); return Math.hypot(q[0] - a[0] - ab[0] * t, q[1] - a[1] - ab[1] * t, q[2] - a[2] - ab[2] * t); };
        for (const e of edges) { const j = Math.floor(e.pts.length / 4) * 2, q = e.pts[j + 1] ? e.pts[j].map((x, k) => (x + e.pts[j + 1][k]) / 2) : e.pts[0]; for (const f of faces) if (f.segs.some(([a, b]) => d3(q, a, b) < tol)) { e.faces.push(f.i); f.edges.push(e.i); } }
        T = { verts, edges, faces }; topoCache.set(m, T); return T;
      }
      function loopOf(T, e0, faceZ) {
        const out = [e0.i];
        const walk = (v0) => { let cur = e0, v = v0; for (let k = 0; k < 1000; k++) { const c = T.verts[v].edges.filter((j) => j !== cur.i && !T.edges[j].faces.some((f) => cur.faces.includes(f))); if (c.length !== 1) return; const nx = T.edges[c[0]]; if (out.includes(nx.i)) return; out.push(nx.i); v = nx.a === v ? nx.b : nx.a; cur = nx; } };
        walk(e0.a); walk(e0.b);
        if (out.length > 1) return out;
        const f = e0.faces.slice().sort((x, y) => faceZ(y) - faceZ(x))[0];                       // poles: the outline of the face facing you
        return f != null ? T.faces[f].edges.slice() : out;
      }
      function ringOf(T, e0) {
        const out = [e0.i];
        for (const f0 of e0.faces) { let e = e0, f = f0; for (let k = 0; k < 1000; k++) { const F = T.faces[f]; if (F.edges.length !== 4) break; const opp = F.edges.map((j) => T.edges[j]).find((x) => x.i !== e.i && x.a !== e.a && x.a !== e.b && x.b !== e.a && x.b !== e.b); if (!opp || out.includes(opp.i)) break; out.push(opp.i); const nf = opp.faces.find((q) => q !== f); if (nf == null) break; e = opp; f = nf; } }
        return out;
      }
      const midOf = (m) => { const bb = B().meshInfo(m).bbox; return [0, 1, 2].map((i) => (bb[0][i] + bb[1][i]) / 2); };
      const unit3 = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return v.map((x) => Math.round((x / l) * 1e6) / 1e6); };
      const r4 = (v) => v.map((x) => Math.round(x * 1e4) / 1e4);
      /** a topology edge as a pick (as pickAt makes one) */
      function edgePick(L, b, m, e) {
        const pts = e.pts, segs = []; let tot = 0; for (let k = 0; k + 1 < pts.length; k += 2) { const l = Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1], pts[k + 1][2] - pts[k][2]); segs.push([pts[k], pts[k + 1], l]); tot += l; }
        let acc = 0, p = pts[0]; for (const [a, b2, l] of segs) { if (acc + l >= tot / 2) { const t = l ? (tot / 2 - acc) / l : 0; p = [0, 1, 2].map((i) => a[i] + (b2[i] - a[i]) * t); break; } acc += l; }
        const a = pts[0], z = pts[pts.length - 1], c = midOf(m), dv = unit3([z[0] - a[0], z[1] - a[1], z[2] - a[2]]), w = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], k = w[0] * dv[0] + w[1] * dv[1] + w[2] * dv[2];
        let vo = [w[0] - dv[0] * k, w[1] - dv[1] * k, w[2] - dv[2] * k]; if (Math.hypot(...vo) < 1e-9) vo = [0, 0, 1];
        return { L: L.id, bid: b.id, kind: "edge", ref: { p: r4(p), a: r4(a.slice()), b: r4(z.slice()) }, vo: unit3(vo), g: e.g };
      }
      const vertPick = (L, b, m, p) => { const c = midOf(m), q = r4(p.slice()); return { L: L.id, bid: b.id, kind: "vertex", ref: { p: q }, vo: unit3([q[0] - c[0], q[1] - c[1], q[2] - c[2]]) }; };
      /** Alt (+ Ctrl) on an edge: its loop / ring as picks (edges, or their corners in Vertex mode) */
      function loopPicks(L, eh, ring, asVerts) {
        const b = L.smart.scene3d.bodies.find((x) => x.id === eh.bid), m = b && E.body.meshOf(L, b); if (!m) return [];
        const T = topoOf(m), e0 = T.edges.find((x) => x.g === eh.g); if (!e0) return [];
        const pj = projOf(L, b), faceZ = (fi) => { const F = T.faces[fi], Tr = m.triangles; let s = 0, n = 0; for (let t = F.gr[0]; t + 2 < F.gr[0] + F.gr[1]; t += 3) { s += pj.P[Tr[t]][2]; n++; } return n ? s / n : -Infinity; };
        const list = (ring ? ringOf(T, e0) : loopOf(T, e0, faceZ)).map((i) => T.edges[i]);
        if (!asVerts) return list.map((e) => edgePick(L, b, m, e));
        const seen = new Set(), out = []; for (const e of list) for (const v of [e.a, e.b]) if (!seen.has(v)) { seen.add(v); out.push(vertPick(L, b, m, T.verts[v].p)); }
        return out;
      }
      function addPick(h, toggle) {
        if (h.kind === "plane" || (U3.pick && U3.pick.kind === "plane")) { U3.pick = null; U3.sel = []; }   // 3.149.0: a plane is picked alone
        if (U3.pick && U3.pick.bid !== h.bid) { U3.pick = null; U3.sel = []; }
        const all = allPicks(), i = all.findIndex((x) => hovSig(x) === hovSig(h));
        if (i >= 0) { if (!toggle) return; if (all[i] === U3.pick) U3.pick = U3.sel.pop() || null; else U3.sel.splice(U3.sel.indexOf(all[i]), 1); return; }
        if (U3.pick) U3.sel.push(U3.pick); U3.pick = h;
      }
      /* a press with Shift / Alt / Ctrl is taken at the DOCUMENT's capture phase - the editor's own Shift / Ctrl clicks (its
         add-to-selection) sit higher up and would get it first; a plain press stays on the stage (after the handles) */
      const modsOf = (e) => e.shiftKey || e.altKey || e.ctrlKey || e.metaKey;
      E.stage.addEventListener("pointerdown", (e) => { if (!modsOf(e)) pickPress(e); }, true);
      doc.addEventListener("pointerdown", (e) => { if (modsOf(e) && (e.target === E.stage || E.stage.contains(e.target))) pickPress(e); }, true);
      function pickPress(e) {
        if (e.button === 0 && !man && S.tool === "move" && E.pos && holePress(e)) return;   // 3.152.0: a Hole in the bar - click adds one, Alt+click takes one out
        if (e.button !== 0 || man || U3.mode === "body" || S.tool !== "move" || !E.pos) return;
        const L = S.w ? E.layer() : null; if (!L || !L.smart || !L.smart.scene3d) return;
        const q = E.pos(e), hit = pickAt(L, q), add = e.shiftKey;
        if (!hit) { if (!add && (U3.pick || U3.sel.length)) { U3.pick = null; U3.sel = []; U3.key = ""; paint3d(); E.drawOverlay(); } return; }
        e.stopImmediatePropagation(); e.preventDefault();
        const eh = e.altKey ? (hit.kind === "edge" ? hit : pickAt(L, q, "edge")) : null;            // 3.145.0: Alt = loop, Ctrl+Alt = ring
        const list = eh ? loopPicks(L, eh, e.ctrlKey || e.metaKey, U3.mode === "vertex") : null;
        if (!add) { U3.pick = null; U3.sel = []; }
        if (list && list.length) list.forEach((h) => addPick(h, false)); else addPick(hit, add);
        if (U3.pick && E.body.active(L).id !== U3.pick.bid) E.body.pickBody(L, U3.pick.bid, true);
        U3.key = ""; paint3d(); E.drawOverlay();
        const n = allPicks(L).length; if (n > 1) say("🧊 " + n + " picked · Shift+click adds / takes out · Alt+click an edge = its loop, Ctrl+Alt = its ring · G moves them, E extrudes them" + (allPicks(L).some((k) => k.kind === "face") ? ", I offsets the faces" : ""));
      }
      /* 3.142.0: a HOVER highlight - with Pick ▾ Face / Edge / Vertex / any, what a click would pick lights up faintly under
         the pointer (the Move tool, no button held; once a frame at most); a dashed edge, a ring for a vertex. */
      U3.hover = null; let hovQ = null, hovRaf = 0;
      const hovSig = (h) => (h ? [h.L, h.bid, h.kind, h.kind === "plane" ? h.fid : h.kind === "face" ? h.gr.join(",") : h.kind === "edge" ? h.g : h.ref.p.join(",")].join("|") : "");
      function hoverNow() {
        hovRaf = 0; const q = hovQ; if (!q) return;
        const L = S.w ? E.layer() : null, ok = !man && U3.mode !== "body" && S.tool === "move" && L && L.smart && L.smart.scene3d;
        let h = ok ? pickAt(L, q) : null;
        if (h && allPicks().some((k) => hovSig(k) === hovSig(h))) h = null;   // already picked: its own blue shows
        if (hovSig(h) === hovSig(U3.hover)) return;
        U3.hover = h; E.stage.style.cursor = h ? "pointer" : ""; E.drawOverlay();
      }
      E.stage.addEventListener("pointermove", (e) => {
        if (man || e.buttons || !E.pos) return;
        if (U3.mode === "body" && !U3.hover) return;
        hovQ = E.pos(e); if (!hovRaf) hovRaf = (root.requestAnimationFrame || ((f) => root.setTimeout(f, 16)))(hoverNow);
      });
      E.stage.addEventListener("pointerleave", () => { hovQ = null; if (U3.hover) { U3.hover = null; E.drawOverlay(); } });
      E.stage.addEventListener("pointerdown", () => { if (U3.hover) { U3.hover = null; E.drawOverlay(); } });
      E.overlayHooks.push((g, px) => {
        const hv = U3.hover, L = S.w ? E.layer() : null; if (!hv || !L || L.id !== hv.L || !L.smart.scene3d || U3.mode === "body" || man) return;
        if (hv.kind === "plane") return drawPlanePick(g, px, L, hv, true);   // 3.149.0
        const b = L.smart.scene3d.bodies.find((x) => x.id === hv.bid); if (!b) return; const pj = projOf(L, b); if (!pj) return;
        const p = px || 1 / (S.zoom || 1), { m, P, Q } = pj; g.save();
        g.fillStyle = "rgba(38,128,235,.16)"; g.strokeStyle = "rgba(38,128,235,.85)"; g.lineWidth = 2 * p; g.lineCap = "round";
        if (hv.kind === "face") { const T = m.triangles; g.beginPath(); for (let t = hv.gr[0]; t < hv.gr[0] + hv.gr[1] && t + 2 < T.length; t += 3) { const a = P[T[t]], c = P[T[t + 1]], d = P[T[t + 2]]; g.moveTo(a[0], a[1]); g.lineTo(c[0], c[1]); g.lineTo(d[0], d[1]); g.closePath(); } g.fill(); }
        else if (hv.kind === "edge") { const gr = (m.edgeGroups || []).find((x) => x[2] === hv.g); if (gr) { g.setLineDash([5 * p, 3 * p]); g.beginPath(); for (let k = gr[0]; k + 1 < gr[0] + gr[1]; k += 2) { g.moveTo(Q[k][0], Q[k][1]); g.lineTo(Q[k + 1][0], Q[k + 1][1]); } g.stroke(); } }
        else { const c = E.body.pointOnCanvas(L, PB().itemXf(b)(hv.ref.p[0], hv.ref.p[1], hv.ref.p[2])); g.beginPath(); g.arc(c[0], c[1], 6 * p, 0, Math.PI * 2); g.stroke(); }
        g.restore();
      });
      E.overlayHooks.push((g, px) => { const L = S.w ? E.layer() : null; if (!L) return; for (const pk of allPicks(L)) drawPick(g, px, L, pk); });   // 3.145.0: every pick
      function drawPick(g, px, L, pk) {                                  // the picked face / edge / vertex, blue
        if (!L.smart.scene3d) return; if (pk.kind === "plane") return drawPlanePick(g, px, L, pk, false);   // 3.149.0
        const b = L.smart.scene3d.bodies.find((x) => x.id === pk.bid); if (!b) return; const pj = projOf(L, b); if (!pj) return;
        const p = px || 1 / (S.zoom || 1), { m, P, Q } = pj;
        g.fillStyle = "rgba(38,128,235,.38)"; g.strokeStyle = "#2680eb"; g.lineWidth = 3 * p; g.lineCap = "round";
        if (pk.kind === "face") { const T = m.triangles; g.beginPath(); for (let t = pk.gr[0]; t < pk.gr[0] + pk.gr[1] && t + 2 < T.length; t += 3) { const a = P[T[t]], c = P[T[t + 1]], d = P[T[t + 2]]; g.moveTo(a[0], a[1]); g.lineTo(c[0], c[1]); g.lineTo(d[0], d[1]); g.closePath(); } g.fill(); }
        else if (pk.kind === "edge") { const gr = (m.edgeGroups || []).find((x) => x[2] === pk.g); if (gr) { g.beginPath(); for (let k = gr[0]; k + 1 < gr[0] + gr[1]; k += 2) { g.moveTo(Q[k][0], Q[k][1]); g.lineTo(Q[k + 1][0], Q[k + 1][1]); } g.stroke(); } }
        else { const xf = PB().itemXf(b), c = E.body.pointOnCanvas(L, xf(pk.ref.p[0], pk.ref.p[1], pk.ref.p[2])); g.beginPath(); g.arc(c[0], c[1], 5 * p, 0, Math.PI * 2); g.fill(); g.stroke(); }
      }
      /* ---- 3.141.0 (Tim: "allow user to create a new shape on a face of the selected object (use that face as a plane.
         allow user to drag extrude/revolve/loft/sweep from the new shape. add a look at button to look at that face"):
         U3.plane = {L, bid, o, n (the body's own space), mode: join | cut, mesh, gr}. ✎ Sketch on face sets it and looks at
         the face; a shape drawn then is put ON the face by the tools: a combine feature of the body (Join / Cut) whose tool
         is the shape's extrude / revolve / loft / sweep and whose steps take the shape's sketch space (its box's bottom-left,
         Y up, canvas px) onto the face plane - each canvas point carried along the view's line of sight onto the plane. The
         shape stays (hidden) and the body follows it; the depth arrow / angle handle drag it like any feature. */
      const I3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
      const mv = (M, v) => [0, 1, 2].map((i) => M[i][0] * v[0] + M[i][1] * v[1] + M[i][2] * v[2]);
      const mtv = (M, v) => [0, 1, 2].map((i) => M[0][i] * v[0] + M[1][i] * v[1] + M[2][i] * v[2]);
      const v3 = { sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul: (a, k) => a.map((x) => x * k), dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
        cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return a.map((x) => x / l); } };
      const bodyRot = (b) => { const r = b.rot; return r && (+r[0] || +r[1] || +r[2]) && PB().rotM ? PB().rotM({ pitch: +r[0] || 0, yaw: +r[1] || 0, roll: +r[2] || 0 }) : I3; };
      function planeNow() {
        const P = U3.plane; if (!P) return null; const L = byId(P.L); const b = L && L.smart && L.smart.scene3d && L.smart.scene3d.bodies.find((x) => x.id === P.bid);
        return b ? { L, b } : null;
      }
      /** the view that looks straight at a face (its outward normal n, the body's space): the screen's z = the normal */
      function lookView(L, bid, n) {
        const b = L.smart.scene3d.bodies.find((x) => x.id === bid), N = v3.unit(mv(bodyRot(b), n));
        let up = v3.sub([0, 1, 0], v3.mul(N, N[1])); if (Math.hypot(...up) < 1e-6) up = N[1] > 0 ? [0, 0, -1] : [0, 0, 1];
        up = v3.unit(up); const right = v3.cross(up, N), e = PB().eulerOf([right, up, N]);
        return { pitch: e[0], yaw: e[1], roll: e[2] };
      }
      function lookAtFace(L, bid, n) { if (!PB().eulerOf || !E.body.setView) return; return E.body.setView(lookView(L, bid, n), L); }
      function sketchOnFace(L, pk) {
        const m = E.body.meshOf(L, L.smart.scene3d.bodies.find((x) => x.id === pk.bid));
        U3.plane = { L: L.id, bid: pk.bid, o: pk.ref.p, n: pk.ref.n, mode: "join", mesh: m, gr: pk.gr, fid: pk.fid || null }; U3.pick = null; U3.sel = []; U3.key = "";
        say("✎ Sketch on the face: draw a shape on it (any shape tool), pick it, then ⬆ Extrude / ↻ Revolve / ⧖ Loft / ➰ Sweep in the 3D bar - it goes onto the face (Join or Cut)");
        return Promise.resolve(lookAtFace(L, pk.bid, pk.ref.n)).then(() => { paint3d(); E.drawOverlay(); });
      }
      /** a canvas point -> the body's own space, carried along the view's line of sight onto the face plane (o, n) */
      function canvasToFace(L, b, c, o, n) {
        const sm = L.smart, X = sm.scene3d, k = X.k || 2, a = X.anchor || [sm.w / 2, sm.h / 2], pp = PB().quadInv(sm.t.quad, sm.w, sm.h, c);
        const V = PB().rotM(X.view), P0 = mtv(V, [(pp[0] - a[0]) / k, (a[1] - pp[1]) / k, 0]), D = mtv(V, [0, 0, 1]);
        const Mb = bodyRot(b), xf = PB().itemXf(b), O = xf(o[0], o[1], o[2]), Ns = mv(Mb, n), den = v3.dot(D, Ns);
        if (Math.abs(den) < 1e-6) return null;
        const P = v3.add(P0, v3.mul(D, v3.dot(v3.sub(O, P0), Ns) / den)), piv = (b.piv || [0, 0, 0]).map((x) => +x || 0), pos = (b.pos || [0, 0, 0]).map((x) => +x || 0);
        return v3.add(v3.mul(mtv(Mb, v3.sub(v3.sub(P, pos), piv)), 1 / PB().sclOf(b)), piv);   // 3.245.0: / the body's scale
      }
      /** the steps (scale, turns X / Y / Z, move) from a shape's sketch space onto the face plane */
      function faceSteps(L, b, shapeL) {
        const sk = sketchOf(shapeL), bx = sk && sk.box; if (!bx) return null;
        const P = U3.plane, at = (sx, sy) => canvasToFace(L, b, [bx.x + sx, bx.y + bx.h - sy], P.o, P.n);
        const B0 = at(0, 0), Bx = at(100, 0), By = at(0, 100); if (!B0 || !Bx || !By) return null;
        const ex = v3.mul(v3.sub(Bx, B0), 0.01), ey = v3.mul(v3.sub(By, B0), 0.01), sc = Math.hypot(...ex); if (!(sc > 1e-9)) return null;
        U3.skew = Math.abs(Math.hypot(...ey) - sc) / sc > 0.02 || Math.abs(v3.dot(v3.unit(ex), v3.unit(ey))) > 0.02;   // drawn at a slant: its true shape is lost
        const u = v3.unit(ex), w = v3.unit(v3.sub(ey, v3.mul(u, v3.dot(u, ey)))), zz = v3.cross(u, w), R = [0, 1, 2].map((i) => [u[i], w[i], zz[i]]);
        const bb = Math.asin(Math.max(-1, Math.min(1, -R[2][0]))), cb = Math.cos(bb);
        let aa, cc; if (Math.abs(cb) > 1e-6) { aa = Math.atan2(R[2][1], R[2][2]); cc = Math.atan2(R[1][0], R[0][0]); } else { aa = 0; cc = Math.atan2(-R[0][1], R[1][1]); }
        const dg = (x) => Math.round((x * 180) / Math.PI * 1e6) / 1e6, out = [];
        if (Math.abs(sc - 1) > 1e-6) out.push(["s", Math.round(sc * 1e6) / 1e6]);
        if (Math.abs(aa) > 1e-9) out.push(["r", "x", dg(aa)]); if (Math.abs(bb) > 1e-9) out.push(["r", "y", dg(bb)]); if (Math.abs(cc) > 1e-9) out.push(["r", "z", dg(cc)]);
        out.push(["t", B0.map((x) => Math.round(x * 1e4) / 1e4)]);
        return out;
      }
      /** feats (the first a solid: extrude / revolve / loft / sweep) made from `shapes` -> a combine feature of the face's body;
          mapShape = the shape whose sketch space the feature uses (a sweep: its path) */
      function toFace(feats, shapes, mapShape) {
        const pn = planeNow(); if (!pn) return say("✎ the face's body is gone");
        const { L, b } = pn, st = faceSteps(L, b, mapShape); if (!st) return say("✎ that face is edge-on in this view - ⊥ Look at it first");
        const mode = U3.plane.mode || "join", f0 = feats[0];
        f0.mode = "new"; if (mode === "cut" && f0.type === "extrude" && !String(f0.dist).trim().startsWith("-")) f0.dist = "-" + f0.dist;   // a cut goes INTO the body
        const b2 = clone(b), n = b2.features.filter((x) => x.type === "combine").length + 1;
        const cf = B().normFeature({ type: "combine", mode, name: f0.name.replace(/\d+$/, "") + " on face " + n, tool: { name: shapes[0].name, params: [], features: feats, snap: {} }, steps: st });
        b2.features.push(cf); U3.feat[L.id + "/" + b2.id] = cf.id;
        const i = S.layers.indexOf(L);
        return E.body.commit(L, b2, "🧊 " + f0.type + " on the face").then((ok) => { if (!ok) return; hideIn(shapes); if (i >= 0 && i !== S.active && E.setActive) E.setActive(i); U3.key = ""; paint3d(); E.drawOverlay(); say("🧊 " + shapes[0].name + " → on the face of " + b.name + " (" + mode + ") - drag its arrow / handle, or change it in the bar" + (U3.skew ? " · ⚠ it was drawn with the face at a slant - ⊥ Look at the face and draw it again for its true shape" : "")); });
      }
      E.overlayHooks.push((g, px) => {                                    // the face being sketched on: a dashed outline (when its mesh is the same)
        const pn = planeNow(); if (!pn) return; const { L, b } = pn, pj = projOf(L, b); if (!pj || pj.m !== U3.plane.mesh || !U3.plane.gr) return;
        const p = px || 1 / (S.zoom || 1), T = pj.m.triangles, P = pj.P; g.save(); g.fillStyle = "rgba(245,158,44,.12)"; g.strokeStyle = "rgba(245,158,44,.9)"; g.lineWidth = 1.5 * p; g.setLineDash([6 * p, 4 * p]);
        g.beginPath(); for (let t = U3.plane.gr[0]; t < U3.plane.gr[0] + U3.plane.gr[1] && t + 2 < T.length; t += 3) { const a = P[T[t]], c = P[T[t + 1]], d = P[T[t + 2]]; g.moveTo(a[0], a[1]); g.lineTo(c[0], c[1]); g.lineTo(d[0], d[1]); g.closePath(); } g.fill(); g.restore();
      });
      E.bar3d = { paint: () => { U3.key = ""; paint3d(); }, wants: (e) => { try { return wants(E.pos(e), S.zoom || 1); } catch (er) { return false; } }, quick, addFeat, setVal, withVal, grab: grabOf, grabbing: () => !!(man && man.Gr), grabState: () => (man && man.Gr ? { cur: man.cur.slice(), axis: man.axis, modal: man.modal } : null), nav3d, bodyUsing, state: U3, arrow: arrowOf, arrows, arc: arcOf, size: sizeOf, hover: () => U3.hover, dragging: () => !!man, pickAt, extrudePick, filletPick, textOnFace, editText, addPattern, textPath: (L) => textPath(L),
        onFace: () => !!planeNow(), toFace, addPlane, planesOf, planePick, wrapOnto, addTexture, wrapAuto, addHole, addDim, holeAt: (e) => { const L = E.layer(), fn = holeNow(L); return fn ? holeAt(L, fn, E.pos(e)) : -1; }, lookView, lookAtFace, sketchOnFace, faceSteps };
    }
  }

  const api = Object.assign({ install }, pure);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PCBodyShape = api;
})(typeof window !== "undefined" ? window : globalThis);
