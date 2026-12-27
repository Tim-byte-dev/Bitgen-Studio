/* bitGen Studio — ext/pushpulldock/pptools.js (2.619.0): THE PUSH/PULL TOOLS (window.PPTools) - SketchUp's way of working:
 * click - move - click, the inference marker + its words, exact sizes typed into the Measurements box (VCB) at any time.
 *
 *   Space Select   (➤ 2.648.0) click = one thing; Ctrl+click adds more (building parts too), Shift+click: in / out; a face of a group picks the group; double-click a group =
 *                  edit inside it (the rest dims; Esc leaves); Delete erases what is picked
 *   L Line         click, click … - a closed flat loop becomes a face; a line across a face from border to border splits it
 *   R Rectangle    two corners (on a face: in its plane) - VCB "3,2" = 3 m × 2 m
 *   C Circle       centre, radius - VCB "0.5" = radius, "36s" = 36 sides      N Polygon   the same, 6 sides
 *   P Push/Pull    click a face, move, click (or drag) - VCB = the distance; double-click a face = the last distance again;
 *                  a face in a face = a pocket / a boss, pushed to the far side = a hole through
 *   M Move         what is picked (or what you press on): base point, target point - Ctrl = a copy; VCB = the distance
 *                  or "x,y,z"
 *   Q Rotate       what is picked: centre, start, end - round the blue (Z) axis, 15° steps; VCB = degrees
 *   S Scale        what is picked: drag from a point - VCB = the factor (from the middle of the selection)
 *   F Offset       a face: move inside it - a loop that far inside (walls, frames) - VCB = the distance
 *   T Tape         two points: their distance          B Paint   click faces (Alt+click picks a face's colour)
 *   E Eraser       click (or drag over) lines / faces - a line that borders faces takes them with it
 *   O Orbit / H Pan (left drag); middle drag orbits, right drag pans, the wheel zooms - always
 *   ↑ ↓ ← → pan, Ctrl+↑ / ↓ zoom, Ctrl+← everything in view, Ctrl+→ to what is picked (2.986.0; Shift = bigger steps); with a
 *   tool half-way the plain arrows keep the axis instead:
 *   → ← ↑ keep the red / green / blue axis, ↓ lets it go; Shift keeps the axis the marker shows
 * create(ctx) -> {use(name), name(), cancel(), key(e), vcb(text), down / move / up / dbl(ev)}  ctx = the docker (ppdock.js)
 */
(function (root) {
  "use strict";
  const G = () => root.PPGeo;
  const TOOLS = [
    ["select", "⬚", "Select", " "], ["line", "╱", "Line", "l"], ["rect", "▭", "Rectangle", "r"], ["circle", "◯", "Circle", "c"], ["polygon", "⬠", "Polygon", "n"],
    ["pushpull", "⇧", "Push/Pull", "p"], ["move", "✥", "Move", "m"], ["rotate", "⟳", "Rotate", "q"], ["tilt", "◿", "Tilt", ""], ["scale", "⤡", "Scale", "s"], ["offset", "⧈", "Offset", "f"],
    ["tape", "📏", "Tape measure", "t"], ["paint", "🪣", "Paint", "b"], ["eraser", "⌫", "Eraser", "e"], ["orbit", "🔄", "Orbit", "o"], ["pan", "✋", "Pan", "h"], ["zoom", "🔍", "Zoom", ""], ["separate", "✂", "Separate into parts", ""],   // 2.985.0: 🔍 Zoom (Z is 📷 Camera)
  ];
  const HINT = {
    select: "➤ Click one thing to pick it · Ctrl+click adds more (Shift+click: in / out) · drag a face: along its normal · Alt+drag a face: turn it on its normal · Ctrl+drag a face: scale it · double-click a group to edit inside it · Delete erases",
    line: "Click where the line starts, click where it ends … close the loop for a face · Esc ends · type a length · Alt held: no snapping",
    rect: "Click a corner, click the opposite corner · type  width,depth  (e.g. 3,2) · Alt held: no snapping",
    circle: "Click the centre, click the radius · type the radius, or  36s  for 36 sides · Alt held: no snapping",
    polygon: "Click the centre, click the radius · type the radius, or  8s  for 8 sides · Alt held: no snapping",
    pushpull: "Click a face, move, click · type the distance · double-click a face = the last distance again",
    move: "Click a base point, click where it goes (Ctrl = a copy) · type the distance, or  x,y,z · Alt held: no snapping",
    rotate: "Click the centre, the start, the end · round blue (up); in a Front / Right view round the way you look; after the centre → red, ← green, ↑ blue · type the angle, or 30x / 30y / 30z",
    tilt: "Click the hinge: an edge, or two points one after the other · then move and click, or type the angle (+ = up, - = down)",
    scale: "Click a point and move away from / toward the middle, click · type the factor",
    offset: "Click a face, move inside it, click · type the distance",
    tape: "Click a point, click another - their distance · hold Ctrl on the second click: a construction line through both (in the objects panel's Construction)",
    paint: "Click faces to paint them (Alt+click: take a face's colour) - the colour is in the bar",
    eraser: "Click (or drag over) lines and faces to erase them",
    orbit: "Drag to orbit (the middle button orbits in any tool)", pan: "Drag to pan (the right button pans in any tool)",
    separate: "Click a group (an imported model, a group you made) - it becomes a group per part: its meshes by name, else its loose pieces · with a group picked, ✂ does it at once",
    zoom: "Drag up to zoom in, down to zoom out · a click zooms in there (Shift+click: out) · the wheel and ↑ ↓ zoom in any tool",
  };
  const VCB = { line: "Length", rect: "Dimensions", circle: "Radius", polygon: "Radius", pushpull: "Distance", move: "Distance", rotate: "Angle", tilt: "Angle", scale: "Scale", offset: "Distance", tape: "Length" };

  /* 2.632.0 (Tim: "when in orbit mode use orbit icon not a hand"): two arrows round a dot - its middle is the hot spot */
  const ORBIT_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><g fill="none" stroke-linecap="round" stroke-linejoin="round">'
    + '<path d="M4.5 9.5A8 8 0 0 1 18 6.5" stroke="#fff" stroke-width="4"/><path d="M19.5 14.5A8 8 0 0 1 6 17.5" stroke="#fff" stroke-width="4"/>'
    + '<path d="M4.5 9.5A8 8 0 0 1 18 6.5" stroke="#111" stroke-width="1.8"/><path d="M19.5 14.5A8 8 0 0 1 6 17.5" stroke="#111" stroke-width="1.8"/>'
    + '<path d="M14.5 4.5 18.5 6.5 17 10.5" stroke="#111" stroke-width="1.8"/><path d="M9.5 19.5 5.5 17.5 7 13.5" stroke="#111" stroke-width="1.8"/></g>'
    + '<circle cx="12" cy="12" r="2.2" fill="#111" stroke="#fff" stroke-width="1"/></svg>';
  const ORBIT_CURSOR = "url(\"data:image/svg+xml;utf8," + encodeURIComponent(ORBIT_SVG) + "\") 12 12, move";
  function create(ctx) {
    const V = ctx.V, g = G(), v3 = g.v3;
    // 2.620.0: the architecture tools (pparchtools.js) - Room, Wall, Door, Window, Floor, Ceiling, Roof, Light, Stairs
    const ED = root.PPEdit ? root.PPEdit.create(ctx) : null; ctx.edit = () => ED;      // 2.625.0: faces / edges / corners edited (ppedit.js)
    const AT = root.PPArchTools && ctx.archView ? root.PPArchTools.create(ctx) : null;
    // 2.653.0: ⛰ the ground (ppterraintools.js) - its own panel when its tool is on
    const TT = root.PPTerrainTools && ctx.terrainView ? root.PPTerrainTools.create(ctx) : null;
    if (TT) ctx.otherPanel = () => (TT.active() ? (TT.props(), true) : false);
    ctx.arch = () => AT;                                                  // 2.657.0: the Pool tool picks the pool it made
    const ALL = (AT ? TOOLS.concat(AT.TOOLS) : TOOLS).concat(TT ? TT.TOOLS : []);
    let pressSel = null, autoSel = false;                                // 3.199.0: autoSel = ✥ / ⟳ came on by themselves (a pick, Esc, a click on the part) - M / the button = the classic tool                                                 // 3.199.0: a Select press (a click that picks something = ✥ Move)
    let tool = "select", st = {}, lock = null, lastPP = null, lastSnap = null, sides = { circle: 24, polygon: 6 };
    // 3.217.0 (L2 - ppdims.js): the last ✥ move / ⟳ turn, while nothing changed since (the undo count) - Space shows it, a value redoes it
    let lastMv = null;
    let FD = null, fdSkip = false, FW = null, fwSkip = false;          // FW: a press on ONE picked face in the auto ✥ (its drag = the Push/Pull)                                      // 3.371.0: a face Alt+dragged (tilt) / Ctrl+dragged (scale) - ppfacedrag.js
    const undoN = () => { const S = root.H3PushPull && root.H3PushPull.state; return S && S.undo ? S.undo.length : -1; };
    const freshLast = () => !!(lastMv && lastMv.n === undoN() && lastMv.M === M());
    const M = () => ctx.model();
    const grpOpt = () => (ctx.group() ? { grp: ctx.group() } : {});
    function reset() { FW = null; rAx = null; if (FD && root.PPFaceDrag) { root.PPFaceDrag.cancel(FD); FD = null; } if (st.PM && root.PPMoveParts) root.PPMoveParts.back(st.PM); if (st.live) liveBack(); if (((st.erasing && st.n) || (st.node != null && st.moved)) && st.before) ctx.restore(st.before); if (root.PPBoxSel) root.PPBoxSel.cancel(); if (st.SF && st.before) ctx.restore(st.before); st = {}; lock = null; V.preview({}); V.setHover(null); ctx.vcbValue(""); }   // 3.196.0: a solid's face half pushed goes back
    function use(name) {
      if (TT && TT.owns(name)) {                                         // 2.653.0
        reset(); tool = name; if (AT) AT.use(null); V.leftDrag(""); V.canvas.style.cursor = "crosshair";
        ctx.vcbLabel(TT.VCB[name] || ""); ctx.toolChanged(name); TT.use(name); return;
      }
      if (TT) TT.use(null);
      if (AT && AT.owns(name)) {
        reset(); tool = name; V.leftDrag(""); V.canvas.style.cursor = "crosshair";
        ctx.status(AT.HINT[name]); ctx.vcbLabel(AT.VCB[name] || ""); ctx.toolChanged(name); AT.use(name); return;
      }
      if (!HINT[name]) return;
      autoSel = false;
      if (name !== tool) lastShape = null;
      reset(); tool = name; if (AT) AT.use(null);
      V.leftDrag(name === "orbit" ? "orbit" : name === "pan" ? "pan" : name === "zoom" ? "zoom" : "");
      V.canvas.style.cursor = name === "orbit" ? ORBIT_CURSOR : name === "pan" ? "grab" : name === "zoom" ? "zoom-in" : name === "select" ? "default" : "crosshair";   // 2.632.0: Orbit = an orbit cursor, not the hand
      ctx.status(HINT[name]); ctx.vcbLabel(VCB[name] || "");
      ctx.toolChanged(name);
      if ((name === "move" || name === "rotate" || name === "tilt" || name === "scale") && !hasSel()) ctx.status(HINT[name] + " - nothing is picked: press on what to " + name);
      if (name === "separate" && hasSel() && ctx.separate) { const s0 = ctx.sel(); if ((s0.f || []).length && ctx.separate(s0.f)) sepDone(); }   // 2.986.0: ✂ on what is picked
    }
    const hasSel = () => { const s = ctx.sel(); return !!((s.f && s.f.length) || (s.e && s.e.length) || (s.k && s.k.length) || (s.p && s.p.length)); };
    /** 2.663.0: ✎ the sketch plane (ppplane.js - a face clicked with Select): the drawing tools draw in it */
    const SP = () => (root.PPSketchPlane && root.PPSketchPlane.get && /^(line|rect|circle|polygon)$/.test(tool) ? root.PPSketchPlane.get() : null);
    /** 3.222.0 (🔗 ppweld.js): a welded boss / pocket's drag follows its face's plane through the press (it slides in it) */
    const wSnap = (ev, o) => { const W = st.PM && st.PM.weld, q = W && root.PPWeld ? root.PPWeld.planePt(W, V.ray(ev)) : null; return q ? { p: q, label: "🔗 on its " + W.f.weld.face, kind: "On Face", color: "#2563eb" } : snapAt(ev, o); };
    /** 3.557.0: what ⟳ Rotate turns round: an arrow's axis (→ red, ← green, ↑ blue), else the one you look along (Front / Back = green, Left /
     *  Right = red), else blue. It was always blue: nothing could be tilted */
    let rAx = null; const AXN = ["the red axis (X)", "the green axis (Y)", "the blue axis (Z)"];
    const axNow = () => { if (rAx != null) return rAx; const L = V.levelPlane && V.levelPlane(); return L && Math.abs(L.n[0]) > 0.999 ? 0 : L && Math.abs(L.n[1]) > 0.999 ? 1 : 2; };
    const axN = (k) => (Array.isArray(k) ? k : [0, 1, 2].map((i) => (i === k ? 1 : 0))), axW = (k) => (Array.isArray(k) ? "the hinge" : AXN[k]);
    const axA = (p, c, k) => { if (!Array.isArray(k)) return axB(p, c, k); const B = g.basis(k), d = v3.sub(p, c); return Math.atan2(v3.dot(d, B.w), v3.dot(d, B.u)); };
    const axB = (p, c, k) => Math.atan2(p[(k + 2) % 3] - c[(k + 2) % 3], p[(k + 1) % 3] - c[(k + 1) % 3]);
    function snapAt(ev, o) {
      const sp = o && o.noPlane ? null : SP(), oo = Object.assign({ group: ctx.group(), lock, free: !!(ev && ev.altKey) }, o || {}); if (sp && !oo.plane) oo.plane = { n: sp.n, p: sp.p };   // 3.198.0: noPlane - a solid's parts move in 3D
      if (!oo.skip && (st.PM || st.live)) oo.skip = new Set(st.PM ? [].concat(...st.PM.vs) : st.live.vs);   // 3.198.0: never onto what moves
      const s = V.snap(ev, oo);
      // 3.176.0: with a sketch plane a snap OFF it (an endpoint / edge of the solid behind it) is brought onto the plane along its
      // normal - the shape was drawn on a parallel plane through that point (95 mm off a ✏ surface sketch's tangent plane)
      if (sp && s && s.p) { const d = v3.dot(v3.sub(s.p, sp.p), sp.n); if (Math.abs(d) > 1e-9) { s.p = v3.sub(s.p, v3.mul(sp.n, d)); s.label = s.label + " (on the plane)"; } }
      lastSnap = s; return s;
    }
    function show(s, o) {
      const p = o || {};
      const dashed = [];
      if (p.from && s.axis != null) dashed.push({ seg: [p.from, s.p], color: s.color });
      V.preview({ lines: p.lines || [], dashed: dashed.concat(p.dashed || []), faces: p.faces, marker: { p: s.p, color: s.color }, tip: (p.tip ? p.tip + "  ·  " : "") + s.label, tipAt: s.p, color: p.color });
    }
    const loopLines = (P) => P.map((p, i) => [p, P[(i + 1) % P.length]]);
    const fan = (P) => { const t = []; for (let i = 1; i < P.length - 1; i++) t.push([P[0], P[i], P[i + 1]]); return t; };
    function commit(label, before) { ctx.commit(label, before); }

    /* ---- the selection */
    function pickSel(ev, add, only) {     // add: to what is picked (Shift: in / out); only: Ctrl - only adds (2.648.0)
      const p = V.pick(ev, { group: ctx.group() });
      const s = add ? Object.assign({ f: [], e: [], k: [] }, JSON.parse(JSON.stringify(ctx.sel()))) : { f: [], e: [], k: [] };
      if (!p) { if (!add) { ctx.setSel(s); if (root.PPSketchPlane) root.PPSketchPlane.clear(); } return null; }
      if (p.face && p.n && root.PPSketchPlane) root.PPSketchPlane.set(p.n, p.point, (root.PPSolid && root.PPSolid.faceLabel && root.PPSolid.faceLabel(V.M, p.face)) || "a face of the model");   // 2.663.0: the clicked face = the sketch plane (3.143.0: a solid's named)
      const grp = p.grp && p.grp !== ctx.group() ? p.grp : null;
      const tog = (arr, x) => { const i = arr.indexOf(x); if (i >= 0) { if (!only) arr.splice(i, 1); } else arr.push(x); };
      if (grp) { M().f.forEach((F) => { if (F.grp === grp) tog(s.f, F.id); }); M().e.forEach((E) => { if (E.grp === grp) tog(s.e, E.id); }); }
      else if (p.face) tog(s.f, p.face);
      else if (p.line) tog(s.e, p.line);
      else if (p.edge) tog(s.k, p.edge);
      ctx.setSel(s); return p;
    }
    function selVerts() {
      const s = ctx.sel(), vs = new Set(g.selVerts(M(), s));
      (s.k || []).forEach((k) => k.split("_").forEach((i) => vs.add(+i)));
      (s.p || []).forEach((i) => { if (M().v[i]) vs.add(+i); });          // 3.556.0: picked corners too - a typed x,y,z stopped with an error
      return [...vs];
    }

    /* ---- the pointer */
    function down(ev) {
      if (ev.button !== 0) return;
      const m = M();
      if (TT && TT.owns(tool)) { TT.down(ev); return; }
      if (AT && AT.owns(tool)) { AT.down(ev); return; }
      if (tool === "select") {
        // 3.371.0 (Tim: "if user alt+drag on face then rotate face, if user ctrl+drag face then scale"): on a solid's face the press
        // waits - a drag tilts / scales the face, a click (no drag) is replayed as the usual Alt / Ctrl+click
        if (!fdSkip && root.PPFaceDrag && (ev.altKey || ev.ctrlKey || ev.metaKey) && !ev.shiftKey && ev.detail < 2 && !ctx.group()) {
          const fd = root.PPFaceDrag.pending(ev, V, ev.altKey ? "twist" : "scale"); if (fd) { FD = fd; pressSel = null; return; }
        }
        if (AT && AT.selectDown(ev)) return;
        pressSel = ev.detail >= 2 ? null : { x: ev.clientX, y: ev.clientY };
        if (ED && ED.down(ev)) return;
        const hit = pickSel(ev, ev.shiftKey || ev.ctrlKey || ev.metaKey, (ev.ctrlKey || ev.metaKey) && !ev.shiftKey);   // 2.648.0: Ctrl+click adds
        if (!hit && root.PPBoxSel) root.PPBoxSel.start(ev);                // 3.197.0: on empty space - a window (→) / crossing (←) box may follow
        return;
      }
      if (tool === "orbit" || tool === "pan") return;
      if (tool === "zoom") { zd = [ev.clientX, ev.clientY]; return; }
      if (tool === "separate") { const p = V.pick(ev, { group: ctx.group() }); if (p && p.face != null && ctx.separate) { if (ctx.separate([p.face])) sepDone(); } else ctx.status("✂ click a group's face - or pick some loose faces first, then ✂"); return; }
      if (tool === "tilt") { tiltDown(ev); return; }
      if (tool === "line") {
        const s = snapAt(ev, { from: st.pts && st.pts[st.pts.length - 1] }); const p = s.p;
        // 3.208.0 (Tim: "... click on the node selects it, click and drag moves it" - ppnodes.js): a press on a node you drew
        if (!st.pts && root.PPNodes) { const vi = root.PPNodes.nodeAt(m, p, ctx.group()); if (vi >= 0) { st = { node: vi, p0: m.v[vi].slice(), pl: root.PPNodes.planeOf(m, vi, ctx.group()), before: ctx.snapshot(), x0: ev.clientX, y0: ev.clientY }; ctx.setSel({ f: [], e: [], k: [], p: [vi] }); return; } }
        if (!st.pts) { const sp = SP(); st.pts = [p]; st.fn = sp ? sp.n : (s.n && s.kind === "On Face" ? s.n : faceUnder(ev, p)) || levelN(ev); return; }
        const last = st.pts[st.pts.length - 1]; if (v3.len(v3.sub(p, last)) < 1e-6) return;
        lineTo(p);
        return;
      }
      if (tool === "rect" || tool === "circle" || tool === "polygon") {
        const s = snapAt(ev, st.a ? { from: st.a, plane: st.plane } : {});
        if (!st.a) { const sp = SP(); st.a = s.p; st.plane = sp ? { n: sp.n, p: sp.p } : { n: s.n && s.kind === "On Face" ? s.n : faceUnder(ev, s.p) || levelN(ev) || [0, 0, 1], p: s.p }; st.face = sp ? null : s.face || null; return; }
        finishShape(onPlane(s.p)); return;
      }
      if (tool === "pushpull") {
        if (st.F) { finishPP(); return; }
        const p = V.pick(ev, { group: ctx.group() }); if (!p || !p.face) { ctx.status("Push/Pull: press on a face"); return; }
        const F = g.face(m, p.face), SF = root.PPSolFace, h = SF ? SF.begin(p) : null;
        if (h && h.curved) { ctx.status("Push/Pull: " + SF.curvedMsg); return; }                // 3.196.0: a solid's / an import's flat face = its whole face
        if (h) { st = { F, SF: h, before: ctx.snapshot(), p0: p.point, d: 0, x0: ev.clientX, y0: ev.clientY, pressed: true }; ctx.status("⇧ " + (h.so ? h.so.name + "'s face" : "the mesh's face") + " - move, click (or type a distance)"); return; }
        if (p.grp && p.grp !== ctx.group()) { ctx.status("that face is in a group - double-click the group (Select) to edit inside it"); return; }
        st = { F, n: g.faceNormal(m, F), p0: p.point, d: 0, x0: ev.clientX, y0: ev.clientY, pressed: true };
        return;
      }
      if (tool === "move" || tool === "rotate" || tool === "scale") {
        const PM = root.PPMoveParts && tool !== "scale" && root.PPMoveParts.active() ? root.PPMoveParts : null;   // 3.198.0: a solid's picked face / edge / corner
        const GC = !PM && root.PPComps && hasSel() ? root.PPComps.blocked(M(), ctx.sel()) : null;   // 3.309.0: 📌 a grounded component stays put
        if (GC && (!autoSel || onSel(ev))) { ctx.status("📌 " + GC.name + " is grounded - it stays put (🗂 Outline ▸ 🧩 ▸ 📌 frees it)"); return; }
        // 3.199.0 (Tim: "click and drag moves a selected face, edge or vertex. second click changes from move to rotate"): with
        // something picked, a press ON it = drag it (✥ moves / ⟳ turns it round blue through its middle), a click on it = the
        // other one of ✥ / ⟳; a press on anything else = ➤ Select's (it picks that - then ✥ again; on empty space: a box)
        const auto = autoSel && tool !== "scale" && !st.base && !st.c;
        if (auto && (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey)) { use("select"); down(ev); return; }   // 3.199.0: with a key held - ➤ Select's press (add, turn …)
        if (auto && !hasSel() && !PM) { use("select"); down(ev); return; }   // 3.199.0: nothing picked - the press picks (➤), then ✥
        if (auto && (hasSel() || PM)) {
          if (ev.detail >= 2) return;                                        // the 2nd press of a double-click: dbl() has it
          if (!onSel(ev)) { use("select"); down(ev); return; }
          // 3.371.0 (Tim: "when user clicks a face and drags move in the direction of the face normal, no scale no rotate"): ONE picked
          // face of a solid dragged = its ⇧ Push/Pull along its normal (➤ Select's drag), not the free ✥ move that sheared the solid
          // - only once the pointer MOVES (FW): a click on it still toggles ✥ ⇄ ⟳ (3.199.0)
          if (!fwSkip && PM && tool === "move" && root.PPBrep) { const pk = root.PPBrep.picked(); if (pk.length === 1 && pk[0].kind === "face") { FW = { ev0: ev, x0: ev.clientX, y0: ev.clientY }; return; } }
          const ps = PM ? PM.begin() : null; if (PM && !ps) { ctx.status("the picked part has no corners to move (a curved face?) - pick a flat face, an edge or a corner"); return; }
          if (tool === "move") { st.PM = ps; st.live = ps ? null : liveBegin(); const s0 = wSnap(ev, { noPlane: !!ps }); st.base = s0.p; }
          else {
            st.PM = ps; st.live = ps ? null : liveBegin(); st.c = ps ? root.PPMoveParts.centre(ps) : g.bbox(m, selVerts()).center;
            st.ax = axNow(); const q = V.snap(ev, { plane: { n: axN(st.ax), p: st.c }, skip: new Set(ps ? [].concat(...ps.vs) : selVerts()) }).p; st.a0 = axA(q, st.c, st.ax); st.r = v3.len(v3.sub(q, st.c));
          }
          st.press = [ev.clientX, ev.clientY]; st.pressed = true; st.onSel = true; return;
        }
        if (!PM && !hasSel()) { const p = pickSel(ev, false); if (!p) return; }
        const s = (st.base && st.PM && st.PM.weld ? wSnap : snapAt)(ev, st.base ? { from: st.base, noPlane: !!st.PM } : { noPlane: !!PM });
        if (tool === "move") {
          if (!st.base) {
            st.base = s.p; st.copy = !PM && !!(ev.ctrlKey || ev.metaKey); st.press = [ev.clientX, ev.clientY]; st.pressed = true;
            if (PM) { st.PM = PM.begin(); if (!st.PM) { st = {}; ctx.status("✥ the picked part has no corners to move (a curved face?) - pick a flat face, an edge or a corner"); return; } ctx.status("✥ move the picked " + st.PM.kinds[0] + (st.PM.kinds.length > 1 ? "s" : "") + " - live; click (or let go) where it goes · type a distance / x,y,z"); }
            else if (!st.copy) st.live = liveBegin();                          // 3.198.0: the picked geometry follows the pointer for real
            return;
          }
          finishMove(v3.sub(s.p, st.base)); return;
        }
        if (tool === "rotate") {
          if (!st.c) { st.c = s.p; st.ax = axNow(); if (PM) { st.PM = PM.begin(); if (!st.PM) { st = {}; ctx.status("⟳ the picked part has no corners to turn"); return; } } else st.live = liveBegin(); return; }
          if (st.a0 == null) { st.a0 = axA(s.p, st.c, st.ax); st.r = v3.len(v3.sub(s.p, st.c)); return; }
          finishRotate(angleTo(s.p)); return;
        }
        if (!st.h) { const b = g.bbox(m, selVerts()); st.c = b.center; st.h = s.p; st.r0 = v3.len(v3.sub(s.p, b.center)) || 1; return; }
        finishScale(v3.len(v3.sub(s.p, st.c)) / st.r0); return;
      }
      if (tool === "offset") {
        if (st.F) { finishOffset(st.d); return; }
        const p = V.pick(ev, { group: ctx.group() }); if (!p || !p.face) { ctx.status("Offset: press on a face"); return; }
        if (softFace(p.face) && root.PPSolFace.offset(p)) { st = {}; V.preview({}); use("select"); return; }   // 3.196.0: a solid's face = its ⧈ Offset (not a triangle's)
        st = { F: g.face(m, p.face), d: 0 }; return;
      }
      if (tool === "tape") {
        const s = snapAt(ev, st.a ? { from: st.a } : {});
        if (!st.a) { st.a = s.p; return; }
        if ((ev.ctrlKey || ev.metaKey) && root.PPCons && v3.len(v3.sub(s.p, st.a)) > 1e-6) { root.PPCons.addGuide(st.a, s.p); st = {}; V.preview({}); return; }   // 2.667.0: Ctrl = a construction line
        const d = v3.len(v3.sub(s.p, st.a)); ctx.status("📏 " + g.fmtLen(d) + "  (Δx " + g.fmtLen(s.p[0] - st.a[0]) + ", Δy " + g.fmtLen(s.p[1] - st.a[1]) + ", Δz " + g.fmtLen(s.p[2] - st.a[2]) + ")"); ctx.vcbValue(g.fmtLen(d));
        st = {}; V.preview({}); return;
      }
      if (tool === "paint") {
        if (AT) { const c = AT.paintAt(ev, ctx.color(), ev.altKey); if (c) { if (ev.altKey) ctx.setColor(c); return; } }
        const p = V.pick(ev, { group: ctx.group() }); if (!p || !p.face) return;
        const F = g.face(m, p.face);
        if (ev.altKey) { if (F.mat) ctx.setColor(F.mat); return; }
        const before = ctx.snapshot(), col = ctx.color();
        const grp = p.grp && p.grp !== ctx.group() ? p.grp : null;
        const so = grp && root.PPSolid && root.PPSolid.solidByGroup ? root.PPSolid.solidByGroup(m, grp) : null; if (so) so.col = col;   // 3.196.0: a solid keeps its colour when built again
        const ids = new Set(grp ? [] : V.region ? V.region(F.id) : [F.id]);                                     // 3.196.0: inside a solid / an import: the whole face
        m.f.forEach((x) => { if (grp ? x.grp === grp : ids.has(x.id)) x.mat = col; });
        commit("paint", before); return;
      }
      if (tool === "eraser") { if (AT && AT.eraseAt(ev)) return; st = { before: ctx.snapshot(), n: 0, erasing: true }; eraseAt(ev); return; }
    }
    function eraseAt(ev) {
      const p = V.pick(ev, { group: ctx.group() }); if (!p) return;
      const sel = p.line ? { e: [p.line] } : p.edge ? { edgeKeys: [p.edge] } : p.face ? { f: [p.face] } : null; if (!sel) return;
      if (p.grp && p.grp !== ctx.group()) { const s = { f: M().f.filter((F) => F.grp === p.grp).map((F) => F.id), e: M().e.filter((E) => E.grp === p.grp).map((E) => E.id) }; st.n += g.remove(M(), s); }
      else st.n += g.remove(M(), sel);
      ctx.redraw();
    }
    function move(ev) {
      const m = M();
      if (FD) { faceDragMove(ev); return; }
      if (FW) {                                                        // 3.371.0: the picked face's press became a drag = ➤ Select's Push/Pull (kept picked, ✥ after)
        if (!(ev.buttons & 1)) { FW = null; return; }
        if (Math.hypot(ev.clientX - FW.x0, ev.clientY - FW.y0) < 4) return;
        const e0 = FW.ev0; FW = null; ctx.keepPickOnce = true; try { use("select"); down(e0); } finally { ctx.keepPickOnce = false; }
        move(ev); return;
      }
      if (TT && TT.owns(tool)) { TT.move(ev); return; }
      if (AT && AT.owns(tool)) { AT.move(ev); return; }
      if (tool === "select") { if (root.PPBoxSel && root.PPBoxSel.active()) { if (ev.buttons & 1) root.PPBoxSel.move(ev); else root.PPBoxSel.end(); return; } if (AT && AT.selectMove(ev)) return; if (ED && ED.move(ev)) return; const p = V.pick(ev, { group: ctx.group() }), so = p && p.grp && p.grp !== ctx.group() && !ev.altKey && root.PPSolid ? root.PPSolid.solidByGroup(M(), p.grp) : null;
        if (root.PPBrep && (so || root.PPBrep.state.hover) && root.PPBrep.hoverAt(ev, so)) { V.setHover(null); return; }   // 3.197.0: over a solid - what a click picks lights up (its corner / edge / face)
        V.setHover(p ? { face: p.face && (!(p.grp && p.grp !== ctx.group()) || softFace(p.face)) ? p.face : null, edge: p.edge || null } : null); return; }   // 3.196.0: a solid's face lights up whole (a drag pushes it)
      if (tool === "orbit" || tool === "pan" || tool === "zoom") return;
      if (tool === "eraser") { if (st.erasing && ev.buttons & 1) eraseAt(ev); else { const p = V.pick(ev, { group: ctx.group() }); V.setHover(p ? { face: p.face || null, edge: p.edge || null } : null); } return; }
      if (tool === "paint") { const p = V.pick(ev, { group: ctx.group() }); V.setHover(p && p.face ? { face: p.face } : null); return; }
      if (tool === "line" && st.node != null) {                        // 3.208.0: a node dragged - live (the lines / faces on it follow)
        if (!(ev.buttons & 1) || (!st.moved && Math.hypot(ev.clientX - st.x0, ev.clientY - st.y0) < 5)) return;
        st.moved = true;
        const sp = snapAt(ev, { from: st.p0, skip: new Set([st.node]) }), q = root.PPNodes.dragTo(st.pl, V.ray(ev), sp.p);
        if (q) { m.v[st.node] = q.slice(); V.rebuild(); V.preview({ marker: { p: q, color: sp.color }, tip: sp.label, tipAt: q }); }
        return;
      }
      if (tool === "line") {
        const from = st.pts && st.pts[st.pts.length - 1];
        const s = snapAt(ev, from ? { from } : {});
        if (!from) { show(s); return; }
        const close = st.pts.length >= 3 && v3.len(v3.sub(s.p, st.pts[0])) < 1e-6;
        show(s, { from, lines: st.pts.slice(1).map((p, i) => [st.pts[i], p]).concat([[from, s.p]]), tip: g.fmtLen(v3.len(v3.sub(s.p, from))) + (close ? " · closes the loop" : "") });
        ctx.vcbValue(g.fmtLen(v3.len(v3.sub(s.p, from)))); st.cur = s.p; return;
      }
      if (tool === "rect" || tool === "circle" || tool === "polygon") {
        const s = snapAt(ev, st.a ? { from: st.a, plane: st.plane } : {});
        if (!st.a) { show(s); return; }
        const q = onPlane(s.p), P = shapePts(st.a, q); st.cur = q;
        if (!P) { show(s); return; }
        const dims = tool === "rect" ? rectDims(st.a, q) : null;
        show(s, { lines: loopLines(P), faces: fan(P), tip: tool === "rect" ? g.fmtLen(Math.abs(dims[0])) + " × " + g.fmtLen(Math.abs(dims[1])) : "r " + g.fmtLen(v3.len(v3.sub(q, st.a))) });
        ctx.vcbValue(tool === "rect" ? (+Math.abs(dims[0]).toFixed(3)) + "," + (+Math.abs(dims[1]).toFixed(3)) : g.fmtLen(v3.len(v3.sub(q, st.a))));
        return;
      }
      if (tool === "pushpull") {
        if (!st.F) { const p = V.pick(ev, { group: ctx.group() }); V.setHover(p && p.face ? { face: p.face } : null); return; }
        if (st.SF) { const d = root.PPSolFace.dist(st.SF, ev); st.d = d; root.PPSolFace.show(st.SF, d); ctx.vcbValue(g.fmtLen(d)); return; }   // 3.196.0: live - the face moves, its sides stretch
        const r = V.ray(ev), c = g.linesClosest(st.p0, st.n, r.o, r.d);
        let d = c.t, label = "";
        const s = V.snap(ev, { group: ctx.group() });
        if ((s.kind === "Endpoint" || s.kind === "Midpoint" || s.kind === "On Edge" || (s.kind === "On Face" && s.face !== st.F.id))) {
          const sd = v3.dot(v3.sub(s.p, st.p0), st.n), sp = v3.add(st.p0, v3.mul(st.n, sd));
          if (Math.abs(sd - d) < Math.max(0.25, Math.abs(d) * 0.4) || V.screen && Math.hypot(V.screen(sp)[0] - V.screen(v3.add(st.p0, v3.mul(st.n, d)))[0], V.screen(sp)[1] - V.screen(v3.add(st.p0, v3.mul(st.n, d)))[1]) < 14) { d = sd; label = " · to the " + s.kind.toLowerCase(); }
        }
        st.d = d; previewPP(d, label); return;
      }
      if (tool === "tilt") { tiltMove(ev); return; }
      if (tool === "move" || tool === "rotate" || tool === "scale") {
        if (tool === "move") {
          const s = (st.base && st.PM && st.PM.weld ? wSnap : snapAt)(ev, st.base ? { from: st.base, noPlane: !!st.PM } : { noPlane: !!(root.PPMoveParts && root.PPMoveParts.active()) });
          if (!st.base) { show(s); return; }
          const t = v3.sub(s.p, st.base); st.cur = s.p;
          if (st.PM) root.PPMoveParts.show(st.PM, t); else if (st.live) liveSet((q) => v3.add(q, t));   // 3.198.0: live - the real geometry moves
          show(s, { from: st.base, lines: st.PM || st.live ? [] : ghost(t), dashed: [{ seg: [st.base, s.p], color: "#555" }], tip: (st.copy || ev.ctrlKey ? "copy · " : "") + g.fmtLen(v3.len(t)) });
          ctx.vcbValue(g.fmtLen(v3.len(t))); return;
        }
        if (tool === "rotate") {
          const s = snapAt(ev, st.c ? { plane: { n: axN(st.ax == null ? 2 : st.ax), p: st.c }, noPlane: !!st.PM } : { noPlane: !!(root.PPMoveParts && root.PPMoveParts.active()) });
          if (!st.c) { show(s); return; }
          if (st.a0 == null) { show(s, { dashed: [{ seg: [st.c, s.p], color: "#555" }], tip: "the start · round " + AXN[st.ax] }); return; }
          const a = angleTo(s.p); st.ang = a;
          if (st.PM) { root.PPMoveParts.showTurn(st.PM, st.c, a, st.ax); show(s, { dashed: [{ seg: [st.c, s.p], color: "#555" }], tip: (+a.toFixed(1)) + "°" }); ctx.vcbValue((+a.toFixed(1)) + "°"); return; }   // 3.198.0
          const vs = selVerts(), copy = JSON.parse(JSON.stringify(m.v)), tmp = { v: copy }; g.rotate(tmp, vs, st.c, st.ax, a);
          if (st.live) liveSet((q) => g.turnPt(q, st.c, st.ax, a));      // 3.198.0: live (turned from where they were)
          show(s, { lines: st.live ? [] : ghostWith(tmp.v), dashed: [{ seg: [st.c, s.p], color: "#555" }], tip: (+a.toFixed(1)) + "°" }); ctx.vcbValue((+a.toFixed(1)) + "°"); return;
        }
        const s = snapAt(ev, {});
        if (!st.h) { show(s); return; }
        const k = v3.len(v3.sub(s.p, st.c)) / st.r0; st.k = k;
        const vs = selVerts(), tmp = { v: JSON.parse(JSON.stringify(m.v)) }; g.scale(tmp, vs, st.c, k);
        show(s, { lines: ghostWith(tmp.v), dashed: [{ seg: [st.c, s.p], color: "#555" }], tip: "× " + (+k.toFixed(3)) }); ctx.vcbValue(String(+k.toFixed(3))); return;
      }
      if (tool === "offset") {
        if (!st.F) { const p = V.pick(ev, { group: ctx.group() }); V.setHover(p && p.face ? { face: p.face } : null); return; }
        const P = g.facePlane(m, st.F), B = g.basis(P.n), r = V.ray(ev);
        const den = v3.dot(P.n, r.d); if (Math.abs(den) < 1e-9) return;
        const hit = v3.add(r.o, v3.mul(r.d, v3.dot(v3.sub(P.p, r.o), P.n) / den)), h2 = g.to2(hit, P.p, B);
        const outer = g.loopPts(m, st.F.loops[0]).map((q) => g.to2(q, P.p, B));
        let dmin = Infinity; outer.forEach((a, i) => { const b = outer[(i + 1) % outer.length], ab = [b[0] - a[0], b[1] - a[1]], L = ab[0] * ab[0] + ab[1] * ab[1]; let t = L ? ((h2[0] - a[0]) * ab[0] + (h2[1] - a[1]) * ab[1]) / L : 0; t = Math.max(0, Math.min(1, t)); dmin = Math.min(dmin, Math.hypot(h2[0] - a[0] - ab[0] * t, h2[1] - a[1] - ab[1] * t)); });
        const inside = g.inPoly2(h2, outer); if (!inside) { V.preview({ tip: "move inside the face", tipAt: hit }); return; }
        st.d = dmin; previewOffset(dmin); return;
      }
      if (tool === "tape") {
        const s = snapAt(ev, st.a ? { from: st.a } : {});
        if (!st.a) { show(s); return; }
        show(s, { from: st.a, dashed: [{ seg: [st.a, s.p], color: "#222" }], tip: g.fmtLen(v3.len(v3.sub(s.p, st.a))) }); return;
      }
    }
    function sepDone() { const t = ctx.statusText ? ctx.statusText() : ""; use("select"); if (t) ctx.status(t); }   // 2.986.0: ✂'s words stay
    /** 3.371.0: the Alt / Ctrl+drag of a solid's face, live (ppfacedrag.js) */
    function faceDragMove(ev) {
      const FDm = root.PPFaceDrag;
      if (!(ev.buttons & 1)) { FDm.cancel(FD); FD = null; V.preview({}); return; }
      if (!FD.started) {
        if (Math.hypot(ev.clientX - FD.x0, ev.clientY - FD.y0) < 4) return;
        const ok = FDm.start(FD, V); if (ok !== true) { FDm.cancel(FD); FD = null; ctx.status(typeof ok === "string" ? ok : "⟳ / ⤡ a face: Alt+drag turns, Ctrl+drag scales a solid's flat face"); if (root.H3PushPull && root.H3PushPull.msg && typeof ok === "string") root.H3PushPull.msg(ok); return; }
      }
      const s = FDm.show(FD, V, ev);
      V.preview({ marker: { p: FD.c, color: "#2563eb" }, tip: s.tip + (FD.kind === "scale" ? " (1 % steps - Shift: free)" : " (1° steps - Shift: free)") + (FD.cap ? " - the extrusion follows" : ""), tipAt: FD.c });
      ctx.vcbValue(s.vcb); ctx.status(s.tip + " - let go for one step (Esc: back)");
    }
    let zd = null;                                                       // 2.985.0: 🔍 a click (not a drag) zooms at the pointer
    function up(ev) {
      if (FW) { const e0 = FW.ev0; FW = null; fwSkip = true; try { down(e0); up(ev); } finally { fwSkip = false; } return; }   // 3.371.0: a click on the picked face - as before (✥ ⇄ ⟳)
      if (FD) {                                                        // 3.371.0: a tilt / scale = one step; a click = the usual Alt / Ctrl+click
        const d = FD; FD = null;
        if (d.started) { V.preview({}); root.PPFaceDrag.commit(d); return; }
        fdSkip = true; try { down(d.ev0); up(ev); } finally { fdSkip = false; } return;
      }
      if (tool === "zoom") { const z = zd; zd = null; if (z && Math.hypot(ev.clientX - z[0], ev.clientY - z[1]) < 4 && V.zoomAt) { const r = V.canvas.getBoundingClientRect(); V.zoomAt(ev.shiftKey ? 1 / 1.5 : 1.5, ev.clientX - r.left, ev.clientY - r.top); } return; }
      if (TT && TT.owns(tool)) { TT.up(ev); return; }
      if (AT && AT.owns(tool)) { AT.up(ev); return; }
      if (tool === "line" && st.node != null) {                        // 3.208.0: the node let go - moved = one step; a click = picked + the line starts there
        const n = st; V.preview({});
        if (n.moved) { st = {}; commit("move node", n.before); ctx.setSel({ f: [], e: [], k: [], p: [n.node] }); ctx.status("╱ the node moved - double-click a node deletes it"); return; }
        st = { pts: [M().v[n.node]] }; ctx.status("╱ node picked - click on to draw a line from it · drag a node to move it · double-click deletes it · Esc ends"); return;
      }
      if (tool === "select") {
        const ps = pressSel; pressSel = null;
        if (root.PPBoxSel && root.PPBoxSel.active()) { root.PPBoxSel.end(); return; }   // 3.197.0: the box's picks
        if (AT && AT.selectUp(ev)) return;
        const edUp = ED && ED.up(ev);
        // 3.199.0 (Tim: "the move tool should be selected automatically when something is selected"): a click that picked
        // something (not a drag, not a box) = ✥ Move on it
        if (ps && Math.hypot(ev.clientX - ps.x, ev.clientY - ps.y) < 5 && !ctx.group() && (hasSel() || (root.PPBrep && root.PPBrep.picked().length))) toMove();
        if (edUp) return;
      }
      if (tool === "eraser" && st.erasing) { const n = st.n; if (n) commit("erase", st.before); st = {}; if (n) ctx.status("⌫ erased " + n); return; }
      if ((tool === "move" || tool === "rotate") && st.onSel && st.pressed) {   // 3.199.0: a press that began ON the picked thing
        st.pressed = false; const dragged = Math.hypot(ev.clientX - st.press[0], ev.clientY - st.press[1]) > 6;
        if (dragged && tool === "move") { const sp = wSnap(ev, { from: st.base, noPlane: !!st.PM }); finishMove(v3.sub(sp.p, st.base)); return; }
        if (dragged) { finishRotate(st.ang || 0); return; }
        const was = tool; reset(); use(was === "move" ? "rotate" : "move"); autoSel = true;   // a click on it: ✥ ⇄ ⟳
        ctx.status(was === "move" ? "⟳ Rotate - drag the picked part to turn it round the blue axis · click it: ✥ Move · type an angle" : HINT_SEL);
        return;
      }
      if (tool === "move" && st.base && st.pressed) { st.pressed = false; if (Math.hypot(ev.clientX - st.press[0], ev.clientY - st.press[1]) > 6) { const sp = wSnap(ev, { from: st.base, noPlane: !!st.PM }); finishMove(v3.sub(sp.p, st.base)); return; } }   // 3.198.0: press, drag, let go = moved
      if (tool === "pushpull" && st.F && st.pressed) { st.pressed = false; if (Math.hypot(ev.clientX - st.x0, ev.clientY - st.y0) > 4) finishPP(); }
    }
    function dbl(ev) {
      // 3.208.0 (Tim: "double click on a node deletes it"): ╱ Line, no line drawn yet past it - the node under the pointer goes
      if (tool === "line" && root.PPNodes && st.node == null && (!st.pts || st.pts.length <= 1)) {
        const vi = root.PPNodes.nodeAt(M(), snapAt(ev, {}).p, ctx.group());
        if (vi >= 0) { const before = ctx.snapshot(); st = {}; V.preview({}); const r = root.PPNodes.removeNode(M(), vi, ctx.group()); commit("delete node", before); ctx.setSel({ f: [], e: [], k: [], p: [] }); ctx.status("╱ node deleted" + (r.faces ? " - " + r.faces + " face" + (r.faces > 1 ? "s" : "") + " one corner less" : "") + (r.lines === 1 ? " - its two lines joined" : "")); return; }
      }
      // 3.488.0 (Tim: "double click on an edge will add a vertex to that edge on the point the mouse cursor is pointing"): ➤ Select or ╱ Line
      // (no line started) - a drawn line / a face's border under the pointer gets a node there (ppgeo insertOnEdge: every face and line on it)
      if ((tool === "select" || (tool === "line" && st.node == null && (!st.pts || st.pts.length <= 1))) && !Object.keys(st).filter((k) => k !== "node" && k !== "pts").length) {
        const pe = V.pick(ev, { group: ctx.group() });
        if (pe && pe.edge && pe.point && (pe.grp || null) === (ctx.group() || null) && !(pe.grp && root.PPSolid && root.PPSolid.solidByGroup && root.PPSolid.solidByGroup(M(), pe.grp))) {
          const before = ctx.snapshot(), n0 = M().v.length, vi = g.insertOnEdge(M(), pe.point);
          if (vi >= 0 && M().v.length > n0) { commit("add vertex", before); ctx.setSel({ f: [], e: [], k: [], p: [] }); V.preview({ pts: [M().v[vi]] }); ctx.status("• a vertex added on the line - ╱ Line: drag it to move it, double-click it to delete it"); return; }
        }
      }
      // 2.624.0 (Tim: "when user double clicks empty space deselect everything ang go into orbit mode")
      if (TT && TT.owns(tool)) { TT.dbl(ev); return; }                  // 2.653.0: a contour line ends (never Orbit)
      if ((tool === "move" || tool === "rotate") && autoSel && !st.base && !st.c) { use("select"); dbl(ev); if (tool === "select" && hasSel()) toMove(true); return; }   // 3.199.0: a double-click = ➤ Select's (the whole solid, inside a group …)
      const busy = Object.keys(st).length || (AT && AT.owns(tool) && Object.keys(AT.state()).filter((k) => k !== "roof" && k !== "last").length);
      if (!busy && !V.pick(ev, {}) && !(AT && ctx.archView && ctx.archView() && ctx.archView().pick(ev))) {
        ctx.setSel({ f: [], e: [], k: [] }); if (AT) AT.setSel(null); if (ctx.group()) ctx.enterGroup(null, true);
        use("orbit"); ctx.status("🔄 Orbit - nothing picked · drag to turn the view · Space = Select"); return;
      }
      if (AT && AT.owns(tool)) { AT.dbl(ev); return; }
      if (tool === "select" && AT && AT.selectDbl(ev)) return;            // 2.624.0: the top of a wall = a cut
      if (tool === "select") {
        const p = V.pick(ev, { group: ctx.group() });
        const so = p && p.grp && p.grp !== ctx.group() && !ev.altKey && root.PPSolid ? root.PPSolid.solidByGroup(M(), p.grp) : null;   // 3.197.0: double-click a solid = the whole solid (Alt+double-click: inside it)
        if (so) { if (root.PPBrep) root.PPBrep.clearAuto(); ctx.setSel({ f: M().f.filter((F) => F.grp === p.grp).map((F) => F.id), e: M().e.filter((E) => E.grp === p.grp).map((E) => E.id), k: [] }); ctx.status("🧊 " + so.name + " - the whole solid · ✥ Move / ⟳ Rotate / ⤡ Scale it as one · Alt+double-click edits its triangles"); return; }
        if (p && p.grp && p.grp !== ctx.group()) { ctx.enterGroup(p.grp); return; }
        if (p && p.face) { const F = g.face(M(), p.face); ctx.setSel({ f: [F.id], e: [], k: [...g.faceEdgeKeys(F)] }); }
        return;
      }
      if (tool === "pushpull" && lastPP) {
        const p = V.pick(ev, { group: ctx.group() }); if (!p || !p.face) return;
        st = {}; V.preview({});
        const before = ctx.snapshot(); const r = g.pushPull(M(), p.face, lastPP.d); lastPP = { face0: p.face, face: r.face, d: lastPP.d, before };
        commit("push/pull " + g.fmtLen(lastPP.d), before); ctx.status("⇧ the same distance again: " + g.fmtLen(lastPP.d) + " (" + r.mode + ")");
      }
    }

    /* ---- the tools' work */
    /** 3.516.0: a face whose corners no longer lie on one plane is folded into flat ones (as when a corner is dragged - ppmesh.js) */
    const fold = (vs) => { if (root.PPMesh && root.PPMesh.splitBent) root.PPMesh.splitBent(M(), vs); };
    function lineTo(p) {
      const m = M(), before = ctx.snapshot(), from = st.pts[st.pts.length - 1];
      if (st.pts.length >= 3 && v3.len(v3.sub(p, st.pts[0])) < 1e-6) {
        const F = g.addFace(m, st.pts, Object.assign({ face: st.fn || null }, grpOpt()));
        if (F) { commit("face", before); ctx.status("a face (" + g.fmtLen(Math.sqrt(g.faceArea(m, F))) + "²-ish) - Push/Pull (P) it"); st = {}; V.preview({}); return; }
        g.addEdge(m, from, p, grpOpt()); commit("line", before); st = {}; V.preview({}); ctx.status("the loop is not flat - lines only"); return;
      }
      const r = g.addEdge(m, from, p, grpOpt());
      commit(r && r.split ? "split" : "line", before);
      if (r && r.split) { ctx.status("the face is split in two"); st = {}; V.preview({}); return; }
      st.pts.push(p);
    }
    function rectDims(a, b) {
      const P = g.rectPts(a, b, st.plane ? st.plane.n : [0, 0, 1]);
      return [v3.len(v3.sub(P[1], P[0])), v3.len(v3.sub(P[3], P[0]))];
    }
    function shapePts(a, b) {
      const n = st.plane ? st.plane.n : [0, 0, 1];
      if (tool === "rect") { const P = g.rectPts(a, b, n); return v3.len(v3.sub(P[1], P[0])) < 1e-6 || v3.len(v3.sub(P[3], P[0])) < 1e-6 ? null : P; }
      const r = v3.len(v3.sub(b, a)); if (r < 1e-6) return null;
      const B = g.basis(g.v3.norm(n)), d = v3.sub(b, a), start = Math.atan2(v3.dot(d, B.w), v3.dot(d, B.u));
      return g.circlePts(a, r, n, sides[tool], start);
    }
    /** 3.180.0: a corner / an edge snapped on a face: the shape is drawn on THAT face (it was always flat on the ground's
     *  direction - a rect started at a side face's corner had no size) */
    function faceUnder(ev, p) {
      const h = V.pick(ev, { group: ctx.group() }); if (!h || !h.face || !h.n || !h.point) return null;
      const n = g.v3.norm(h.n), d = v3.dot(v3.sub(p, h.point), n); return Math.abs(d) < 1e-4 * (1 + v3.len(p)) ? n : null;
    }
    /** 3.556.0: seen level from the front / the side a shape stands upright, facing you (it lay on the ground, edge-on - a line) */
    function levelN(ev) { const L = V.levelPlane && V.levelPlane(); if (!L) return null; return V.isOrtho || Math.abs(V.ray(ev).d[2]) < 1e-3 || V.ray(ev).d[2] > 0 ? L.n : null; }
    /** 3.180.0: the second corner on the first one's plane (a snap to a point off it - a far edge - made a zero-size shape) */
    function onPlane(p) {
      if (!st.plane || !p) return p; const n = g.v3.norm(st.plane.n), d = v3.dot(v3.sub(p, st.plane.p), n);
      return Math.abs(d) > 1e-9 ? v3.sub(p, v3.mul(n, d)) : p;
    }
    function finishShape(b) {
      const P = shapePts(st.a, b); if (!P) { ctx.status((tool === "rect" ? "▭ that rectangle has no width on its plane" : "that shape has no size") + " - click the opposite corner somewhere else (Esc: start again)"); return; }
      const before = ctx.snapshot(), F = g.addFace(M(), P, Object.assign({ face: st.plane ? st.plane.n : null }, grpOpt()));
      if (!F) { ctx.status("that shape is too small"); return; }
      if (tool !== "rect") F.circ = tool;                                // 3.180.0: its Segments in ⚙ Properties (ppgeo circleOf)
      lastShape = { tool, face: F.id };
      commit(tool, before); ctx.status((tool === "rect" ? "▭" : tool === "circle" ? "◯" : "⬠") + " a face - Push/Pull (P) it" + (tool !== "rect" ? " · ⚙ Properties: its Segments" : "")); st = {}; V.preview({});
      if (AT && AT.props) AT.props();
    }
    let lastShape = null;
    /** 3.180.0 (Tim: "when circles are drawn add segments to properties"): ◯ / ⬠ on - ⚙ Properties shows the Segments of the
     *  circle just drawn (changed = redrawn, and the next ones too) or of the next one */
    function shapePanel() {
      if (tool !== "circle" && tool !== "polygon") return null;
      const F = lastShape && lastShape.tool === tool ? g.face(M(), lastShape.face) : null, C = F ? g.circleOf(M(), F) : null;
      return { tool, sides: sides[tool], last: C && C.free ? { id: F.id, sides: C.sides, r: C.r } : null,
        set(k, r) {
          const n = Math.max(3, Math.min(360, Math.round(+k) || sides[tool])); sides[tool] = n;
          const L = this.last; if (!L) { ctx.status((tool === "circle" ? "◯" : "⬠") + " the next ones: " + n + " segments"); return; }
          const before = ctx.snapshot(), N = g.recircle(M(), L.id, n, r);
          if (!N) { ctx.restore(before); ctx.status("that circle cannot be redrawn - something is built on it"); return; }
          lastShape = { tool, face: N.id }; commit((tool === "circle" ? "circle" : "polygon") + " segments", before);
          ctx.status((tool === "circle" ? "◯" : "⬠") + " " + n + " segments" + (r ? ", r " + g.fmtLen(r) : ""));
        } };
    }
    ctx.shapeTool = shapePanel;
    /** 3.199.0: is the press on what is picked - a solid's picked part (what ◇ would pick there), a picked face / line / edge,
        within 10 px of a picked vertex, or a face of a picked group / solid */
    function onSel(ev) {
      const BR = root.PPBrep, picks = BR ? BR.picked() : [];
      if (picks.length) {
        const so = root.PPSolid && root.PPSolid.solidOf(M(), BR.state.sid), h = so ? BR.at(ev, so) : null;
        return !!(h && picks.some((x) => x.kind === h.kind && String(x.g) === String(h.g)));
      }
      const s = ctx.sel(), p = V.pick(ev, { group: ctx.group() });
      if (p && p.face != null && (s.f || []).includes(p.face)) return true;
      if (p && p.line != null && (s.e || []).includes(p.line)) return true;
      if (p && p.edge != null && (s.k || []).includes(p.edge)) return true;
      const r = V.canvas.getBoundingClientRect(), m = M();
      return selVerts().some((i) => { const q = V.screen(m.v[i]); return q[2] <= 1 && Math.hypot(r.left + q[0] - ev.clientX, r.top + q[1] - ev.clientY) < 10; });
    }
    const HINT_SEL = "✥ Move - drag what is picked to move it · click it: ⟳ Rotate · type x,y,z to move it by that · Esc: nothing picked";
    /** ✥ on what is picked; the status says WHAT is picked first (keep = the words already there, e.g. "the whole solid") */
    ctx.toMove = () => toMove();                                        // 3.371.0: ppedit - back to ✥ after a picked face's Push/Pull
    function toMove(keep) {
      const prev = keep && ctx.statusText ? ctx.statusText() : "", BR = root.PPBrep, pk = BR ? BR.picked() : [], so = pk.length && root.PPSolid ? root.PPSolid.solidOf(M(), BR.state.sid) : null;
      use("move"); autoSel = true;
      const what = so ? "◇ " + pk.length + " " + { face: "face", edge: "edge", vertex: "corner" }[pk[0].kind] + (pk.length > 1 ? "s" : "") + " of " + so.name + " picked · " : "";
      ctx.status(prev ? prev + " · ✥ drag it to move it · click it: ⟳ Rotate" : what + HINT_SEL);
    }
    /** 3.198.0: live Move / Rotate of plain geometry - the picked vertices really move while the pointer moves (no undo step);
        liveBack() puts them back before the one commit */
    function liveBegin() { const m = M(), vs = selVerts(); return vs.length ? { vs, orig: vs.map((i) => m.v[i].slice()) } : null; }
    function liveSet(f) { const m = M(), L = st.live; if (!L) return; L.vs.forEach((i, j) => { m.v[i] = f(L.orig[j], i); }); V.rebuild(); }
    function liveBack() { const m = M(), L = st.live; if (!L) return; L.vs.forEach((i, j) => { m.v[i] = L.orig[j].slice(); }); st.live = null; V.rebuild(); }
    const softFace = (fid) => !!(root.PPSolFace && root.PPSolFace.info(fid));   // 3.196.0: a face of a solid / an imported mesh (its whole face counts)
    function previewPP(d, label) {
      const m = M(), F = st.F, off = v3.mul(st.n, d), lines = [], faces = [];
      F.loops.forEach((l) => { const P = g.loopPts(m, l), Q = P.map((p) => v3.add(p, off)); loopLines(Q).forEach((x) => lines.push(x)); P.forEach((p, i) => lines.push([p, Q[i]])); });
      V.preview({ lines, faces: V.tri(F).map((t) => t.map((p) => v3.add(p, off))), tip: g.fmtLen(d) + label, tipAt: v3.add(st.p0, off), color: 0x2563eb });
      ctx.vcbValue(g.fmtLen(d));
    }
    function finishPP(d) {
      if (st.SF) { const h = st.SF, b = st.before; st = {}; V.preview({}); root.PPSolFace.commit(h, d != null ? d : h.d || 0, b, ctx.restore); lastPP = null; return; }   // 3.196.0: one step (a solid: its Push/Pull feature)
      const dist = d != null ? d : st.d, F = st.F; if (!F || Math.abs(dist) < 1e-6) { st = {}; V.preview({}); return; }
      const before = ctx.snapshot(); const r = g.pushPull(M(), F.id, dist);
      lastPP = { face0: F.id, face: r.face, d: dist, before };
      commit("push/pull " + g.fmtLen(dist), before);
      ctx.status("⇧ " + g.fmtLen(dist) + (r.mode === "through" ? " - a hole through" : r.mode === "move" ? " - the sides stretched" : r.mode === "solid" ? " - a solid" : "") + " · type a distance to change it");
      st = {}; V.preview({});
    }
    function ghostWith(vs) {
      const s = ctx.sel(), m = M(), out = [];
      (s.f || []).forEach((id) => { const F = g.face(m, id); if (F) F.loops.forEach((l) => g.loopEdges(l).forEach(([a, b]) => out.push([vs[a], vs[b]]))); });
      (s.e || []).forEach((id) => { const E = m.e.find((x) => x.id === id); if (E) out.push([vs[E.a], vs[E.b]]); });
      (s.k || []).forEach((k) => { const [a, b] = k.split("_").map(Number); out.push([vs[a], vs[b]]); });
      return out;
    }
    function ghost(t) { const m = M(), vs = m.v.map((p) => p); selVerts().forEach((i) => { vs[i] = v3.add(m.v[i], t); }); return ghostWith(vs); }
    function finishMove(t) {
      if (st.PM) { const h = st.PM; h.t = t; st = {}; V.preview({}); lastMv = null; Promise.resolve(root.PPMoveParts.commit(h)).then((ok) => { if (ok && h.fid) lastMv = { kind: "move", PM: h, t: t.slice(), at: v3.add(root.PPMoveParts.centre(h), t), n: undoN(), M: M() }; }); return; }   // 3.198.0: one ✥ Move corners feature
      if (st.live) liveBack();
      const before = ctx.snapshot(), m = M();
      let sel = ctx.sel(); const sel0 = JSON.parse(JSON.stringify(sel || {}));
      if (st.copy) { sel = g.copyOf(m, sel, ctx.group()); ctx.setSel(Object.assign({ k: [] }, sel)); }
      const vs = st.copy ? g.selVerts(m, sel) : selVerts();
      if (!vs.length) { st = {}; V.preview({}); ctx.setSel(sel0); ctx.status(sel0 && (sel0.p || []).length ? "✥ a corner alone cannot be copied - pick a face, a line or an object" : "✥ nothing is picked - click what to move first (➤ Select)"); return; }
      g.move(m, vs, t); fold(vs); commit(st.copy ? "copy" : "move", before);
      if (!st.copy && (sel0.p || []).length) ctx.setSel(sel0);
      lastMv = { kind: "move", before, vs: vs.slice(), sel0, copy: !!st.copy, t: t.slice(), at: v3.add(g.bbox(M(), vs).center, [0, 0, 0]), n: undoN(), M: M() };
      ctx.status("✥ " + (st.copy ? "copied " : "moved ") + g.fmtLen(v3.len(t)));
      st = {}; V.preview({});
    }
    function angleTo(p) {
      let a = (axA(p, st.c, st.ax) - st.a0) * 180 / Math.PI;
      while (a > 180) a -= 360; while (a < -180) a += 360;
      const s = Math.round(a / 15) * 15; if (Math.abs(a - s) < 2.5) a = s;
      return a;
    }
    /* ---- ◿ 3.557.0 (Tim: "can you add the tilt tool to sketcher"): what is picked turns round a hinge - an edge you click, or two points -
     * like a lid or a ramp; + = up. The picked face / edge of a solid tilts too (the solid's own step, as with ⟳) */
    const PMon = () => (root.PPMoveParts && root.PPMoveParts.active() ? root.PPMoveParts : null);
    function setHinge(a, b) {
      let n = v3.sub(b, a); if (v3.len(n) < 1e-6) { ctx.status("◿ those two points are the same - click the hinge's other end somewhere else"); return; } n = v3.norm(n);
      const PM = PMon(), h = PM ? PM.begin() : null; if (PM && !h) { st = {}; ctx.status("◿ the picked part has no corners to turn (a curved face?) - pick a flat face or an edge"); return; }
      const mid = h ? PM.centre(h) : g.bbox(M(), selVerts()).center, d = v3.sub(mid, a);
      if (v3.cross(n, d)[2] < -1e-9) n = v3.mul(n, -1);                    // + = the picked thing goes up
      st = { hinge: [a, b], c: a, ax: n, a0: axA(mid, a, n), PM: h || undefined }; if (!h) st.live = liveBegin();
      ctx.status("◿ the hinge is set - move and click, or type the angle (+ = up, - = down) · Esc: another hinge");
    }
    function tiltDown(ev) {
      const PM = PMon(), GC = !PM && root.PPComps && hasSel() ? root.PPComps.blocked(M(), ctx.sel()) : null;
      if (GC) { ctx.status("📌 " + GC.name + " is grounded - it stays put (🗂 Outline ▸ 🧩 ▸ 📌 frees it)"); return; }
      if (st.hinge) { const s = snapAt(ev, { plane: { n: st.ax, p: st.c }, noPlane: !!st.PM }); finishRotate(angleTo(s.p)); return; }
      if (!PM && !hasSel()) { if (pickSel(ev, false)) ctx.status("◿ picked - now its hinge: click an edge, or two points"); return; }
      const s = snapAt(ev, { noPlane: true, from: st.h1 });
      if (!st.h1) {
        const p = V.pick(ev, { group: ctx.group() }), k = p && p.edge && !/^Endpoint/.test(s.kind || "") ? String(p.edge).split("_").map(Number) : null, m = M();
        if (k && m.v[k[0]] && m.v[k[1]]) { setHinge(m.v[k[0]].slice(), m.v[k[1]].slice()); return; }
        st.h1 = s.p; ctx.status("◿ the hinge starts here - click its other end"); return;
      }
      setHinge(st.h1, s.p);
    }
    function tiltMove(ev) {
      const s = snapAt(ev, st.hinge ? { plane: { n: st.ax, p: st.c }, noPlane: !!st.PM } : { noPlane: true, from: st.h1 });
      if (!st.hinge) { show(s, st.h1 ? { dashed: [{ seg: [st.h1, s.p], color: "#f59e2c" }], tip: "the hinge" } : { tip: hasSel() || PMon() ? "the hinge: an edge or a point" : "click what to tilt" }); return; }
      const a = angleTo(s.p); st.ang = a;
      if (st.PM) root.PPMoveParts.showTurn(st.PM, st.c, a, st.ax); else if (st.live) liveSet((q) => g.turnPt(q, st.c, st.ax, a));
      show(s, { dashed: [{ seg: st.hinge, color: "#f59e2c" }], tip: (+a.toFixed(1)) + "°" }); ctx.vcbValue((+a.toFixed(1)) + "°");
    }
    function finishRotate(a) {
      const k = st.ax == null ? axNow() : st.ax; rAx = null;
      if (st.PM) { const h = st.PM, c = st.c; st = {}; V.preview({}); lastMv = null; Promise.resolve(root.PPMoveParts.commit(h, { c, deg: a, k })).then((ok) => { if (ok && h.fid) lastMv = { kind: "rotate", PM: h, c, deg: a, ax: k, at: c, n: undoN(), M: M() }; }); return; }   // 3.198.0
      if (st.live) liveBack();
      const before = ctx.snapshot(), vs0 = selVerts(); g.rotate(M(), vs0, st.c, k, a); fold(vs0); commit("rotate", before);
      lastMv = { kind: "rotate", before, vs: vs0.slice(), c: st.c.slice(), deg: a, ax: k, at: st.c.slice(), n: undoN(), M: M() };
      ctx.status((tool === "tilt" ? "◿ " : "⟳ ") + (+a.toFixed(2)) + "° round " + axW(k)); st = {}; V.preview({});
    }
    function finishScale(k) {
      if (!(k > 1e-4)) return;
      const before = ctx.snapshot(), vs = selVerts(), c = st.c || g.bbox(M(), vs).center; g.scale(M(), vs, c, k); fold(vs); commit("scale", before);
      ctx.status("⤡ × " + (+k.toFixed(3))); st = {}; V.preview({});
    }
    function previewOffset(d) {
      const m = M(), F = st.F, P = g.facePlane(m, F), B = g.basis(P.n), outer = g.loopPts(m, F.loops[0]).map((q) => g.to2(q, P.p, B));
      const inn = g.offsetLoop2(outer, d).map((q) => v3.add(P.p, v3.add(v3.mul(B.u, q[0]), v3.mul(B.w, q[1]))));
      V.preview({ lines: loopLines(inn), tip: g.fmtLen(d), tipAt: inn[0], color: 0x2563eb }); ctx.vcbValue(g.fmtLen(d));
    }
    function finishOffset(d) {
      const before = ctx.snapshot();
      try { g.offset(M(), st.F.id, d); commit("offset", before); ctx.status("⧈ offset " + g.fmtLen(d) + " - Push/Pull (P) the ring for walls"); }
      catch (e) { ctx.status("⧈ " + e.message); }
      st = {}; V.preview({});
    }

    /** 3.217.0 (L2): the last move / turn done again with o = {t} (a vector, metres) | {deg} - its step taken back first (ONE step
        in all); a solid's picked part: its ✥ Move corners step made again -> boolean | Promise<boolean> */
    function redoLast(o) {
      if (!freshLast()) return false;
      const L = lastMv, S = root.H3PushPull.state;
      if (L.PM) {
        const h = L.PM, so = h.so, PMs = root.PPMoveParts, SO = root.PPSolid; if (!PMs || !SO) return false;
        if (h.weld && root.PPWeld) return root.PPWeld.redo(h, L.kind, o).then((ok) => { if (ok) lastMv = Object.assign({}, L, L.kind === "rotate" ? { deg: o.deg } : { t: o.t.slice(), at: v3.add(PMs.centre(h), o.t) }, { n: undoN(), M: M() }); return ok; });   // 3.222.0: 🔗 a slide made again
        const moves = L.kind === "rotate" ? PMs.turnMoves(so.fr, h.pts, (p) => SO.toWorld(so.fr, p), L.c, o.deg, L.ax) : PMs.movesFor(so.fr, h.pts, o.t);
        root.H3PushPull.undo();
        return SO.moveCorners(so.id, moves, L.kind === "rotate" ? "solid turn" : "solid move").then((fid) => {
          if (!fid) return false;
          h.fid = fid; PMs.repick(h, moves);
          lastMv = Object.assign({}, L, L.kind === "rotate" ? { deg: o.deg } : { t: o.t.slice(), at: v3.add(PMs.centre(h), o.t) }, { n: undoN(), M: M() });
          return true;
        });
      }
      if (S.undo[S.undo.length - 1] === L.before) S.undo.pop();
      ctx.restore(L.before);
      const m = M();
      let vs = L.vs;
      if (L.copy) { const sel = g.copyOf(m, L.sel0, ctx.group()); ctx.setSel(Object.assign({ k: [] }, sel)); vs = g.selVerts(m, sel); }
      if (L.kind === "rotate") { g.rotate(m, vs, L.c, L.ax == null ? 2 : L.ax, o.deg); fold(vs); commit("rotate", L.before); ctx.status("⟳ changed to " + (+o.deg.toFixed(2)) + "°"); }
      else { g.move(m, vs, o.t); fold(vs); commit(L.copy ? "copy" : "move", L.before); ctx.status("✥ changed to " + g.fmtLen(v3.len(o.t))); }
      lastMv = Object.assign({}, L, L.kind === "rotate" ? { deg: o.deg } : { t: o.t.slice(), at: g.bbox(M(), vs).center }, { vs, n: undoN(), M: M() });
      return true;
    }

    /* ---- the Measurements box */
    function vcb(text) {
      if (root.PPDims && root.PPDims.isOpen && root.PPDims.isOpen() && (tool === "move" || tool === "rotate")) return root.PPDims.vcb(text);   // 3.217.0: typed into the open dimensions
      if ((tool === "select" || tool === "move" || tool === "rotate") && root.PPCorner && root.PPCorner.vcb && root.PPCorner.vcb(text)) return true;   // 3.379.0: ◎ a radius typed right after a corner drag
      if (TT && TT.owns(tool)) { const ok = TT.vcb(text); if (!ok) ctx.status("the Measurements box takes the brush size in metres, or a contour's elevation"); return ok; }
      if (AT && AT.owns(tool)) { const ok = AT.vcb(text); if (!ok) ctx.status("the Measurements box takes " + (AT.VCB[tool] || "a length").toLowerCase() + " here"); return ok; }
      if (tool === "tilt") {
        const d = /^\s*(-?\d*\.?\d+)\s*(?:°|deg)?\s*$/i.exec(String(text || "")); if (!st.hinge && d && freshLast() && lastMv.kind === "rotate") { redoLast({ deg: +d[1] }); return true; }   // another angle right after: the same tilt, changed
        if (!st.hinge) { ctx.status("◿ click the hinge first - an edge, or two points - then type the angle"); return false; }
        if (d) { finishRotate(+d[1]); return true; } ctx.status("◿ type an angle in degrees: 15, or -15"); return false;
      }
      // 3.557.0: ⟳ an angle, with the axis to turn round if you like: 30 · -90x · 15y
      const RT = tool === "rotate" && /^\s*(-?\d*\.?\d+)\s*(?:°|deg)?\s*([xyz])?\s*$/i.exec(String(text || ""));
      if (RT && (st.c || hasSel() || (root.PPMoveParts && root.PPMoveParts.active()))) {
        const k = RT[2] ? "xyz".indexOf(RT[2].toLowerCase()) : st.ax == null ? axNow() : st.ax;
        if (!st.c) { const PM = root.PPMoveParts && root.PPMoveParts.active() ? root.PPMoveParts.begin() : null; st.PM = PM; st.c = PM ? root.PPMoveParts.centre(PM) : g.bbox(M(), selVerts()).center; }
        st.ax = k; finishRotate(+RT[1]); return true;
      }
      const P = g.parseVcb(text);
      if (!P) { ctx.status("the Measurements box takes a length (1.5, 150cm, 1500mm, 5'), two (3,2), a count of sides (24s)" + (tool === "rotate" ? " or degrees" : "")); return false; }
      const m = M();
      if ((tool === "select" || (tool === "pushpull" && !st.F)) && !P.sides && root.PPSolFace && root.PPSolFace.vcb(text)) return true;   // 3.196.0: right after a solid's face was pushed - that Push/Pull changed
      if (tool === "select" && !P.sides && ED && ED.vcb(P)) return true;                // 2.625.0: a face picked - its extrusion
      if (P.sides) { if (tool === "circle" || tool === "polygon") { sides[tool] = P.sides; ctx.status((tool === "circle" ? "◯" : "⬠") + " " + P.sides + " sides"); if (AT && AT.props) AT.props(); return true; } return false; }
      const L = P.vals[0];
      if (tool === "line" && st.pts) {
        const from = st.pts[st.pts.length - 1], dir = v3.norm(v3.sub(st.cur || v3.add(from, [1, 0, 0]), from));
        lineTo(v3.add(from, v3.mul(dir, L))); return true;
      }
      if ((tool === "rect") && st.a) {
        const n = st.plane.n, P2 = g.rectPts(st.a, st.cur || v3.add(st.a, [1, 1, 0]), n);
        const u = v3.norm(v3.sub(P2[1], P2[0])), w = v3.norm(v3.sub(P2[3], P2[0]));
        const uu = Number.isFinite(u[0]) && v3.len(v3.sub(P2[1], P2[0])) > 1e-9 ? u : (Math.abs(n[2]) > 0.999 ? [1, 0, 0] : v3.norm(v3.cross([0, 0, 1], n)));
        const ww = v3.len(v3.sub(P2[3], P2[0])) > 1e-9 ? w : v3.cross(n, uu);
        const b = v3.add(v3.add(st.a, v3.mul(uu, L)), v3.mul(ww, P.vals[1] != null ? P.vals[1] : L));
        finishShape(b); return true;
      }
      if ((tool === "circle" || tool === "polygon") && st.a) {
        const dir = v3.norm(v3.sub(st.cur || v3.add(st.a, [1, 0, 0]), st.a)); finishShape(v3.add(st.a, v3.mul(v3.len(dir) > 0 ? dir : [1, 0, 0], L))); return true;
      }
      if (tool === "pushpull") {
        if (st.F) { finishPP(L * (st.d < 0 ? -1 : 1)); return true; }
        if (lastPP && lastPP.before) {                     // the push just made, with this distance instead
          const sign = lastPP.d < 0 ? -1 : 1; ctx.restore(lastPP.before);
          const r = g.pushPull(M(), lastPP.face0, L * sign); lastPP = Object.assign({}, lastPP, { face: r.face, d: L * sign });
          commit("push/pull " + g.fmtLen(L * sign), lastPP.before); ctx.status("⇧ changed to " + g.fmtLen(L * sign)); return true;
        }
      }
      if (tool === "move" && !st.base && P.vals.length >= 3 && (hasSel() || (root.PPMoveParts && root.PPMoveParts.active()))) {   // 3.199.0: picked + typed x,y,z = moved by it
        const PM = root.PPMoveParts && root.PPMoveParts.active() ? root.PPMoveParts.begin() : null; st.PM = PM; st.base = [0, 0, 0];
        finishMove([P.vals[0], P.vals[1], P.vals[2]]); return true;
      }
      if (tool === "rotate" && !st.c && (hasSel() || (root.PPMoveParts && root.PPMoveParts.active()))) {   // 3.199.0: picked + typed angle = turned round its middle
        const deg = parseFloat(String(text).replace(/[^\d.+-]/g, "")); if (!Number.isFinite(deg)) return false;
        const PM = root.PPMoveParts && root.PPMoveParts.active() ? root.PPMoveParts.begin() : null; st.PM = PM; st.c = PM ? root.PPMoveParts.centre(PM) : g.bbox(M(), selVerts()).center;
        finishRotate(deg); return true;
      }
      if (tool === "move" && st.base) {
        const t = P.vals.length >= 3 ? [P.vals[0], P.vals[1], P.vals[2]] : v3.mul(v3.norm(v3.sub(st.cur || v3.add(st.base, [1, 0, 0]), st.base)), L);
        finishMove(t); return true;
      }
      if (tool === "rotate" && st.c && st.a0 != null) {
        const deg = parseFloat(String(text).replace(/[^\d.+-]/g, "")); if (Number.isFinite(deg)) { finishRotate(deg); return true; }
      }
      if (tool === "scale" && st.h) { const k = parseFloat(text); if (k > 0) { finishScale(k); return true; } }
      if (tool === "offset" && st.F) { finishOffset(L); return true; }
      ctx.status("start the tool first, then type"); return false;
    }

    /* 2.647.0 (Tim: "esc deselects all tools and changes to orbit mode in all views"): ONE Esc - the tool's step ends (a wall
       run of 2+ points is kept), the group edit is left, nothing is picked, the tool is 🔄 Orbit - in the 3D view, the
       floorplan and a camera's view alike. Already in Orbit with nothing to drop: not ours (a maximized docker is restored). */
    /* 2.648.0 (Tim: "if in orbit mode and the user press esc go to select, esc any other time will go to orbit mode - do
       not dock the maximized docker when esc is pressed"): in 🔄 Orbit, Esc = ➤ Select; any other time = 🔄 Orbit - and
       always ours (a maximized Sketcher is never docked by Esc) */
    /** 3.516.0: Ctrl+Z in the middle of a step takes back THAT step (the drag went on over the model the undo had just put back) -> true = done;
     *  a line run: its last point goes with the line that is undone */
    function dropStep() {
      if (root.PPSolid && root.PPSolid.sess && root.PPSolid.sess()) { root.PPSolid.cancel(); return true; }   // a fillet / shell … being set up: Ctrl+Z took the step BEFORE it
      if (ED && ED.cancel && ED.cancel()) { ctx.status("↶ the drag taken back"); return true; }
      if (AT && AT.dropStep && AT.dropStep(tool)) return true;
      if (AT && AT.owns(tool)) return false;
      if (tool === "line" && st.pts && st.pts.length > 1) { st.pts.pop(); V.preview({}); return false; }
      if (!Object.keys(st).filter((k) => k !== "copy").length && !FD && !FW) return false;
      reset(); ctx.status("↶ that step taken back"); return true;
    }
    function escape() {
      if (root.PPSolid && root.PPSolid.sess && root.PPSolid.sess()) { root.PPSolid.cancel(); return true; }   // 3.516.0: Esc over the view = the panel's ✕ Cancel (it went on, half made)
      const wasOrbit = tool === "orbit";
      // 3.199.0 (Tim: "when in rotate or orbit mode esc changes back to move if something is selected")
      if ((tool === "rotate" || tool === "orbit") && (hasSel() || (root.PPBrep && root.PPBrep.picked().length))) { reset(); toMove(); return true; }
      if (root.PPBrep) root.PPBrep.clearAuto();
      // 3.180.0 (Tim: "check drawing tools they fail after first use"): Esc ENDS a line run / drops a half-drawn shape and the
      // tool stays on (the hint said "Esc ends" - but the same Esc also left the tool for 🔄 Orbit, so the next click turned the
      // view instead of drawing); Esc again = 🔄 Orbit as before
      if (/^(line|rect|circle|polygon)$/.test(tool) && Object.keys(st).length && (st.pts || st.a)) {
        const was = tool === "line" && st.pts && st.pts.length > 1 ? "the line ended" : "dropped";
        reset(); ctx.status((tool === "line" ? "╱ " : tool === "rect" ? "▭ " : tool === "circle" ? "◯ " : "⬠ ") + was + " - still drawing (Esc again: 🔄 Orbit)"); return true;
      }
      if (root.PPSketchPlane && root.PPSketchPlane.get() && !Object.keys(st).length) root.PPSketchPlane.clear();   // 2.663.0: Esc ends the sketch plane
      let kept = "";
      if (TT) TT.escape();                                                // 2.653.0: a contour line being drawn is dropped
      const r = AT && AT.escape ? AT.escape(tool) : false; if (r === "kept" && ctx.statusText) kept = ctx.statusText();   // a wall run kept: its own words first
      if (Object.keys(st).length) reset();
      if (ED && ED.cancel) ED.cancel();
      if (ctx.group()) ctx.enterGroup(null);
      if (hasSel()) ctx.setSel({ f: [], e: [], k: [] });
      if (wasOrbit) { use("select"); ctx.status((kept ? kept + " · " : "") + "➤ Select (Esc in Orbit) · Esc again: 🔄 Orbit"); }
      else { use("orbit"); ctx.status((kept ? kept + " · " : "") + "🔄 Orbit - no tool, nothing picked (Esc) · drag to turn the view" + (V.planOn && V.planOn() ? " (the floorplan turns flat)" : "") + " · Esc again: ➤ Select"); }
      return true;
    }
    function key(e) {
      const k = e.key;
      if (k === "Escape") return escape();
      if (TT && TT.owns(tool) && TT.key(e)) return true;
      if (AT && AT.key(e, tool)) return true;
      // 2.986.0 (Tim): ↑ ↓ ← → pan; Ctrl+↑ / ↓ zoom in / out, Ctrl+← everything in view, Ctrl+→ to what is picked; a tool half-way: plain arrows keep an axis
      const nav = arrowNav(k, Object.keys(st).length > 0, e.shiftKey, e.ctrlKey || e.metaKey);
      if (nav && nav.zoom && V.zoomAt) { V.zoomAt(nav.zoom); return true; }
      if (nav && nav.pan && V.panBy) { V.panBy(nav.pan[0], nav.pan[1]); return true; }
      if (nav && nav.reset) { V.extents(); ctx.status("⤢ everything in view (Ctrl+←)"); return true; }
      if (nav && nav.toSel) { if (root.H3PushPull && root.H3PushPull.zoomSel) root.H3PushPull.zoomSel(); return true; }
      if (tool === "rotate" && /^Arrow(Right|Left|Up|Down)$/.test(k) && st.c) {   // 3.557.0: → red, ← green, ↑ blue, ↓ by the view
        rAx = { ArrowRight: 0, ArrowLeft: 1, ArrowUp: 2 }[k]; if (rAx === undefined) rAx = null;
        const live = !!st.live; if (live) liveBack(); st.ax = axNow(); st.a0 = null; if (live) st.live = liveBegin();
        ctx.status("⟳ round " + AXN[st.ax] + " - click the start, click the end · or type the angle"); return true;
      }
      if (k === "ArrowRight" || k === "ArrowLeft" || k === "ArrowUp") { lock = k === "ArrowRight" ? 0 : k === "ArrowLeft" ? 1 : 2; ctx.status("keeping the " + ["red", "green", "blue"][lock] + " axis (↓ lets it go)"); return true; }
      if (k === "ArrowDown") { lock = null; ctx.status(HINT[tool]); return true; }
      if (k === "Shift" && lastSnap && lastSnap.axis != null && !e.repeat) { lock = lastSnap.axis; return true; }
      if (k === "Delete" || k === "Backspace") {                       // 2.985.0: + a picked DAZ character (ppdaztools.js) goes too
        let did = false;
        if ((tool === "select" || !Object.keys(st).length) && root.H3DazTools && root.H3DazTools.deleteSel && root.H3DazTools.deleteSel()) did = true;
        // 3.556.0: a pick turns ✥ Move on by itself (3.199.0) - Delete must still delete what was picked (it did nothing)
        if (hasSel() && (tool === "select" || ((tool === "move" || tool === "rotate") && !st.base && !st.c))) { ctx.erase(); if (tool !== "select" && !hasSel()) use("select"); did = true; }
        return did;
      }
      if (k === "Control" && tool === "move" && st.base) {            // 3.556.0: only while something is being moved - Ctrl+Z / Ctrl+A made the next typed move a copy
        st.copy = !st.copy; ctx.status(st.copy ? "✥ Move - a COPY (Ctrl again: move)" : HINT.move); return true; }
      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        const t = ALL.find((x) => x[3] === k.toLowerCase());
        if (k === " " && (tool === "move" || tool === "rotate") && !st.base && !st.c && freshLast() && root.PPDims && root.PPDims.open()) return true;   // 3.217.0 (L2): Space after a move = its dimensions
        if (t && !(k === " " && tool === "select")) { use(t[0]); return true; }
      }
      return false;
    }
    function keyUp(e) { if (e.key === "Shift" && lock != null && lastSnap && lastSnap.axis === lock) { lock = null; } }
    use("select");
    return { last: () => (freshLast() ? lastMv : null), redoLast, escape, dropStep, state: () => st, use, name: () => tool, cancel: reset, key, keyUp, vcb, down, move, up, dbl, TOOLS: ALL, HINT, sides: () => sides, arch: AT, edit: ED, terrain: TT };
  }
  // 2.986.0 (pure): what an arrow key does - ↑ ↓ ← → pan (a tenth of the view, Shift: a third); Ctrl+↑ / Ctrl+↓ zoom in / out
  // (×1.15, Shift ×1.15³), Ctrl+← everything in view (reset), Ctrl+→ zoom to what is picked. While a tool is half-way (a line
  // started, a face being pushed) the plain arrows keep their SketchUp meaning (→ red, ← green, ↑ blue, ↓ free); Ctrl+arrows
  // still move the view. (2.984.0's ← / → orbit is gone - the middle button / 🔄 Orbit turn the view.)
  function arrowNav(k, busy, shift, ctrl) {
    if (!/^Arrow(Up|Down|Left|Right)$/.test(k)) return null;
    if (ctrl) {
      const m = shift ? 3 : 1;
      if (k === "ArrowUp") return { zoom: Math.pow(1.15, m) };
      if (k === "ArrowDown") return { zoom: 1 / Math.pow(1.15, m) };
      if (k === "ArrowLeft") return { reset: true };
      return { toSel: true };
    }
    if (busy) return null;
    const d = shift ? 1 / 3 : 0.1;
    return { pan: k === "ArrowUp" ? [0, d] : k === "ArrowDown" ? [0, -d] : k === "ArrowLeft" ? [-d, 0] : [d, 0] };
  }
  root.PPTools = { create, TOOLS, HINT, VCB, arrowNav };
})(typeof window !== "undefined" ? window : globalThis);
