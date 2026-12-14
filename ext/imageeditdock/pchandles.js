/* pchandles.js — THE MOVE TOOL'S SCALE / ROTATE HANDLES AND TRANSFORM OPTIONS (2.452.0), window.PCHandles.
 *
 * Tim (verbatim): "add transform options, rotate and scale. add handles to the selected object to rotate and scale
 * when move tool is selected.single click on the layer scales(shift scales uniform), double click rotates."
 *
 * Like CorelDRAW's Pick tool, on the Move tool:
 *   SCALE      (a single click on the canvas) eight square handles round the active layer: a corner scales both ways
 *              from the opposite corner (Shift = keeps its proportions, Alt = from the centre), a side handle one way.
 *   2.819.0 (Tim: "double click on a shape or layer will put it in move transform mode, don't show the bounding box,
 *              only show the handles. when user clicks on the same shape again, change the transform resize/skew handles
 *              to rotate handles"): no box round it - the handles alone; a double-click (any tool, pcpickmodes.js) = the
 *              Move tool + the scale handles; a click on the picked object again = the rotate / skew handles (again =
 *              scale) - CorelDRAW's Pick tool. nextMode(mode, same) is the rule.
 *   ROTATE     (was: a double click) curved corner handles turn it round its centre (Shift = 15° steps); the side handles
 *              skew it (↔ / ↕) - 2.604.0: the opposite side stays put (Alt = round the centre); type skews too (t.xm).
 *   While dragging, the layer is shown where it will go; letting go applies it - ONE undo step. Pixel layers are redrawn
 *   once (smooth), shapes / lines stay vector, type stays editable (turned - pcdoc t.rot), smart objects keep their
 *   contents (their quad), a group = all of its layers. A drag anywhere else still MOVES the layer, as before.
 *   TRANSFORM OPTIONS in the Move tool's options bar: Angle ° + ↻ (turn by it), ⟲ 90 / ⟳ 90, ⇋ / ⇵ flips, W % x H %
 *   (🔗 together) + ⤡ scale - all round the layer's centre.
 *
 * 3.232.0 (Tim: "selecting a group of objects will allow the group to be rotated/moved or skewed all together"): with several
 *   layers picked (pcmultisel.js) the handles go round ALL of them - scale / rotate / skew / the options bar's turns, flips and
 *   scales act on every picked layer round the set's middle, ONE undo step (targets(), boxSet()); the preview carries them all.
 *   Each finished transform tells E.xformDone (Ctrl+D repeats it - pcmultisel.js smart duplicate).
 * Pure (Node: scripts/test-handles.js): HANDLES, handlePoints, hitHandle, matrixFor, mul, about, turnAbout, scaleAbout.
 */
(function (root) {
  "use strict";
  const HANDLES = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
  const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  /** m applied about (cx, cy) */
  const about = (m, cx, cy) => mul([1, 0, 0, 1, cx, cy], mul(m, [1, 0, 0, 1, -cx, -cy]));
  const turnAbout = (deg, cx, cy) => { const r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); return about([c, s, -s, c, 0, 0], cx, cy); };
  const scaleAbout = (sx, sy, cx, cy) => about([sx, 0, 0, sy, 0, 0], cx, cy);
  /** where each handle sits on box b */
  function handlePoints(b) {
    const x0 = b.x, y0 = b.y, x1 = b.x + b.w, y1 = b.y + b.h, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    return { nw: [x0, y0], n: [cx, y0], ne: [x1, y0], e: [x1, cy], se: [x1, y1], s: [cx, y1], sw: [x0, y1], w: [x0, cy] };
  }
  /** the handle within r of (x, y), else null (corners first) */
  function hitHandle(b, x, y, r) {
    const P = handlePoints(b);
    for (const h of ["nw", "ne", "se", "sw", "n", "e", "s", "w"]) if (Math.hypot(P[h][0] - x, P[h][1] - y) <= r) return h;
    return null;
  }
  /** 2.836.0 (Tim: "change the curser to match the handle the cursor is over but highlight the cursor when performing the
   *  transform"): the pointer for a handle - scale: the corner / side's two-way arrow; rotate mode: a turning arrow on a
   *  corner, a skew arrow on a side. hot = while it is dragged: the same shape filled in the accent colour, bigger. */
  function cursorKind(mode, h) {
    if (!h) return null;
    if (mode === "rotate") return h.length === 2 ? "rot" : h === "n" || h === "s" ? "skewx" : "skewy";
    return { nw: "nwse", se: "nwse", ne: "nesw", sw: "nesw", n: "ns", s: "ns", e: "ew", w: "ew" }[h];
  }
  const CSS_CUR = { nwse: "nwse-resize", nesw: "nesw-resize", ns: "ns-resize", ew: "ew-resize" };
  const ARROW = "M3 16L9 10V13.5H23V10L29 16L23 22V18.5H9V22Z";                                   // a two-way arrow along x
  const ROT = "M16 6A10 10 0 1 1 6.3 13.4L2.5 14.4L6.6 7.2L12.9 12.3L9.3 13.1A6.8 6.8 0 1 0 16 9.2Z";   // a turning arrow
  function cursorCss(kind, hot, accent) {
    if (!kind) return "";
    if (!hot && CSS_CUR[kind]) return CSS_CUR[kind];
    const fill = hot ? accent || "#ff8a1f" : "#111111", stroke = "#ffffff", size = hot ? 32 : 26;
    const turn = { nwse: 45, nesw: -45, ns: 90, ew: 0, skewx: 0, skewy: 90, rot: 0 }[kind] || 0;
    const shape = kind === "rot" ? ROT : ARROW;
    const extra = kind === "skewx" || kind === "skewy" ? '<path d="M6 25H26" stroke="' + stroke + '" stroke-width="3"/><path d="M6 25H26" stroke="' + fill + '" stroke-width="1.5"/>' : "";
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 32 32"><g transform="rotate(${turn} 16 16)">${extra}<path d="${shape}" fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/></g></svg>`;
    const c = size / 2;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${c} ${c}, ${CSS_CUR[kind] || (kind === "rot" ? "grab" : "move")}`;
  }
  /** the matrix a drag of handle h on box b from p0 to p gives. mode "scale" | "rotate"; o = {shift, alt} */
  function matrixFor(mode, h, b, p0, p, o) {
    const opt = o || {}, cx = b.x + b.w / 2, cy = b.y + b.h / 2, P = handlePoints(b);
    if (mode === "rotate") {
      if (h.length === 2) {                                                   // a corner: turn round the centre
        let a = (Math.atan2(p[1] - cy, p[0] - cx) - Math.atan2(p0[1] - cy, p0[0] - cx)) * 180 / Math.PI;
        if (opt.shift) a = Math.round(a / 15) * 15;
        return turnAbout(a, cx, cy);
      }
      // a side: SKEW. 2.604.0 (Tim: "fix the skew tool"): the dragged side slides and the OPPOSITE side stays put (as in
      // Photoshop / CorelDRAW) - it used to turn round the centre, so the far side ran the other way. Alt = round the centre
      if (h === "n" || h === "s") {
        const ay = opt.alt ? cy : (h === "n" ? b.y + b.h : b.y), k = (p[0] - p0[0]) / ((P[h][1] - ay) || 1);
        return about([1, 0, k, 1, 0, 0], cx, ay);
      }
      const ax = opt.alt ? cx : (h === "w" ? b.x + b.w : b.x), k = (p[1] - p0[1]) / ((P[h][0] - ax) || 1);
      return about([1, k, 0, 1, 0, 0], ax, cy);
    }
    const H = P[h], anchor = opt.alt ? [cx, cy] : P[{ nw: "se", n: "s", ne: "sw", e: "w", se: "nw", s: "n", sw: "ne", w: "e" }[h]];
    const ax = anchor[0], ay = anchor[1], useX = h !== "n" && h !== "s", useY = h !== "e" && h !== "w";
    let sx = useX ? (p[0] - ax) / ((H[0] - ax) || 1) : 1, sy = useY ? (p[1] - ay) / ((H[1] - ay) || 1) : 1;
    // tiny = not flipped through zero
    const clamp = (s) => (Math.abs(s) < 0.01 ? (s < 0 ? -0.01 : 0.01) : s);
    sx = clamp(sx); sy = clamp(sy);
    if (opt.shift) {
      if (useX && useY) { const s = Math.abs(sx) >= Math.abs(sy) ? sx : sy; sx = s; sy = s; }
      else if (useX) sy = Math.abs(sx); else sx = Math.abs(sy);
    }
    return scaleAbout(sx, sy, ax, ay);
  }
  /** 2.819.0: the handles after a plain click - on the object already picked: the other ones, elsewhere: scale */
  const nextMode = (mode, same) => (same ? (mode === "rotate" ? "scale" : "rotate") : "scale");
  const isIdentity = (m) => Math.abs(m[0] - 1) < 1e-6 && Math.abs(m[1]) < 1e-6 && Math.abs(m[2]) < 1e-6 && Math.abs(m[3] - 1) < 1e-6 && Math.abs(m[4]) < 1e-3 && Math.abs(m[5]) < 1e-3;

  function install(E) {
    const { S, doc, say, store } = E;
    if (!E.stage || !E.overlayHooks || !E.dockers || !E.dockers.xformLayer) return;
    const st = { mode: "scale", drag: null, click: null, cache: null };
    const ctx = (c) => c.getContext("2d");
    const D = E.D || root.PCDoc;
    const leavesOf = (L) => (L.type === "group" && D ? D.descendants(S.layers, L.id).filter((x) => x.type !== "group") : E.linkedLayers ? (E.linkedLayers(L) || []).concat([L]) : [L]);   // 3.225.0: a blend turns with its ends (pcblend.js)
    function target() {
      let L = E.layer();
      if (L && E.frames && E.frames.owner) { const o = E.frames.owner(L); if (o) L = o; }   // 2.453.0: contents locked to their frame
      if (!L || !S.w || L.control || L.type === "adjust" || (L.type === "fill" && !L.mask)) return null;
      if (L.locks && (L.locks.pos || L.locks.all)) return null;
      if (E.xf3d && E.xf3d.owns(L)) return null;                                   // 3.245.0: a 3D layer - its 3D gizmo instead (pcxf3d.js)
      return L;
    }
    /** 3.232.0: what the handles act on - every picked layer (a picked group's own layers come with it), else the active one */
    function targets() {
      const L = target(), M = E.multi && E.multi.list ? E.multi.list() : [];
      if (M.length < 2) return L ? [L] : [];
      const ok = M.filter((x) => !x.control && x.type !== "adjust" && !(x.type === "fill" && !x.mask) && !(x.locks && (x.locks.pos || x.locks.all)));
      const ids = new Set(ok.map((x) => x.id)), under = (x) => { let p = x.parent; while (p != null) { if (ids.has(p)) return true; const P = S.layers.find((q) => q.id === p); p = P ? P.parent : null; } return false; };
      const top = ok.filter((x) => !under(x));
      return top.length ? top : L ? [L] : [];
    }
    /** the box round them all */
    function boxSet(Ls) {
      if (!Ls || !Ls.length) return null;
      if (Ls.length === 1) return boxNow(Ls[0]);
      const key = "M" + S.layers.length + ":" + Ls.map((L) => L.id + "." + (L.ver || 0) + (L.type === "group" || L.vblend ? "(" + leavesOf(L).map((x) => x.id + "." + (x.ver || 0)).join(",") + ")" : "") + (L.text ? JSON.stringify([L.text.x, L.text.y, L.text.size, L.text.rot, L.text.xm]) : "")).join("|");
      if (st.mcache && st.mcache.key === key) return st.mcache.b;
      const bs = Ls.map((L) => E.dockers.boxOf(L)).filter((b) => b && b.w > 0 && b.h > 0);
      let b = null;
      if (bs.length) { const x0 = Math.min(...bs.map((q) => q.x)), y0 = Math.min(...bs.map((q) => q.y)), x1 = Math.max(...bs.map((q) => q.x + q.w)), y1 = Math.max(...bs.map((q) => q.y + q.h)); b = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; }
      st.mcache = { key, b };
      return b;
    }
    function boxNow(L) {
      const key = L.id + ":" + (L.ver || 0) + ":" + S.layers.length + ":" + (L.type === "group" || L.vblend ? leavesOf(L).map((x) => x.id + "." + (x.ver || 0)).join(",") : "") + ":" + S.w + "x" + S.h + ":" + (L.text ? JSON.stringify([L.text.x, L.text.y, L.text.size, L.text.rot, L.text.xm]) : "");
      if (st.cache && st.cache.key === key) return st.cache.b;
      const b = E.dockers.boxOf(L);
      st.cache = { key, b };
      return b;
    }
    const shown = () => S.tool === "move" && !S.drag && S.objSel !== false && !!target() && !(target().vp && target().vp.item) && !(E.vanish && E.vanish.state && E.vanish.state());   /* 3.374.0: a layer on a ⊞ plane has the grid's handles */   // 3.86.0: not on the Vanishing Point grid   // 2.470.0: nothing picked (pcselhl.js) = no handles
    const R = () => 7 / (S.zoom || 1);

    /* ---- the overlay: the box, its handles, and the layer where it will go while dragging */
    E.overlayHooks.push((g, px) => {
      if (S.tool !== "move") return;
      const d = st.drag;
      if (d) {
        g.save(); g.transform(d.m[0], d.m[1], d.m[2], d.m[3], d.m[4], d.m[5]);
        for (const x of d.leaves) if (x.canvas) { g.globalAlpha = x.opacity == null ? 1 : x.opacity; g.drawImage(x.canvas, 0, 0); }
        if (d.frame && d.kids.length) {                                    // 2.453.0: the frame's contents, clipped to it
          const s = d.frame.shape; g.beginPath();
          if (s.kind === "path" && root.PCPath) root.PCPath.traceAll(g, s.path); else if (D && D.shapePath) D.shapePath(g, s);
          g.clip("evenodd"); g.globalAlpha = 1;
          for (const x of d.kids) g.drawImage(x.canvas, 0, 0);
        }
        g.restore();
        const q = [[d.b.x, d.b.y], [d.b.x + d.b.w, d.b.y], [d.b.x + d.b.w, d.b.y + d.b.h], [d.b.x, d.b.y + d.b.h]].map(([x, y]) => [d.m[0] * x + d.m[2] * y + d.m[4], d.m[1] * x + d.m[3] * y + d.m[5]]);
        g.save(); g.strokeStyle = "#2680eb"; g.lineWidth = 1.2 * px; g.setLineDash([5 * px, 3 * px]); g.beginPath(); q.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.stroke(); g.restore();
        return;
      }
      if (!shown()) return;
      const b = boxSet(targets()); if (!b || b.w <= 0 || b.h <= 0) return;
      const P = handlePoints(b);
      // 2.819.0 (Tim: "don't show the bounding box, only show the handles"): no dashed box round it any more
      g.save(); g.strokeStyle = "#2680eb"; g.setLineDash([]);
      g.fillStyle = "#fff"; g.lineWidth = 1.2 * px;
      if (st.mode === "rotate") {
        const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
        g.beginPath(); g.arc(cx, cy, 4 * px, 0, Math.PI * 2); g.moveTo(cx - 7 * px, cy); g.lineTo(cx + 7 * px, cy); g.moveTo(cx, cy - 7 * px); g.lineTo(cx, cy + 7 * px); g.stroke();
        for (const h of ["nw", "ne", "se", "sw"]) {                       // curved arrows
          const [x, y] = P[h], a0 = Math.atan2(y - cy, x - cx);
          g.beginPath(); g.arc(x, y, 6 * px, a0 - 1.2, a0 + 1.2); g.lineWidth = 2.4 * px; g.strokeStyle = "#fff"; g.stroke(); g.lineWidth = 1.2 * px; g.strokeStyle = "#2680eb"; g.stroke();
          g.beginPath(); g.arc(x, y, 2.5 * px, 0, Math.PI * 2); g.fill(); g.stroke();
        }
        for (const h of ["n", "e", "s", "w"]) {                           // skew: a small double arrow
          const [x, y] = P[h], horiz = h === "n" || h === "s", s = 6 * px;
          g.beginPath(); if (horiz) { g.moveTo(x - s, y); g.lineTo(x + s, y); } else { g.moveTo(x, y - s); g.lineTo(x, y + s); }
          g.lineWidth = 3 * px; g.strokeStyle = "#fff"; g.stroke(); g.lineWidth = 1.4 * px; g.strokeStyle = "#2680eb"; g.stroke();
        }
      } else {
        for (const h of HANDLES) { const [x, y] = P[h], s = (h.length === 2 ? 4 : 3.2) * px; g.fillRect(x - s, y - s, 2 * s, 2 * s); g.strokeRect(x - s, y - s, 2 * s, 2 * s); }
      }
      g.restore();
    });

    /* ---- the pointer: a handle grabbed before the Move tool sees it (capture) */
    const stage = E.stage;
    // 2.836.0: the pointer over a handle shows that handle's arrow; while dragging it the arrow is filled in the accent
    if (!doc.getElementById("pchCurCss")) { const st0 = doc.createElement("style"); st0.id = "pchCurCss"; st0.textContent = ".pchcur, .pchcur * { cursor: var(--pch-cur) !important; }"; doc.head.appendChild(st0); }
    const accent = () => { try { return (getComputedStyle(stage).getPropertyValue("--pc-accent") || "").trim() || "#ff8a1f"; } catch (e) { return "#ff8a1f"; } };
    function showCursor(kind, hot) {
      const v = cursorCss(kind, hot, accent());
      stage.classList.toggle("pchcur", !!v); stage.classList.toggle("pchhot", !!(v && hot));
      if (v) stage.style.setProperty("--pch-cur", v); else stage.style.removeProperty("--pch-cur");
      st.cursor = v ? kind + (hot ? "*" : "") : null;
    }
    (E.win || root).addEventListener("pointermove", (e) => {               // the window's capture: before the tools' own (they stop it)
      if (st.drag) return;
      if (!stage.contains(e.target)) { if (st.cursor) showCursor(null); return; }
      if (S.tool !== "move" || !S.w || S.space || !shown()) { if (st.cursor) showCursor(null); return; }
      const b = boxSet(targets()); if (!b) { if (st.cursor) showCursor(null); return; }
      const [fx, fy] = E.pos(e), k = cursorKind(st.mode, hitHandle(b, fx, fy, R()));
      if ((k || null) !== (st.cursor || null)) showCursor(k, false);
    }, true);
    stage.addEventListener("pointerleave", () => { if (!st.drag && st.cursor) showCursor(null); });
    stage.addEventListener("pointerdown", (e) => {
      st.click = null;
      if (S.tool !== "move" || !S.w || e.button !== 0 || S.space || !shown()) return;
      if (E.pathArrow && E.pathArrow()) return;          // 3.82.0: the black arrow is showing - the path under it is what is clicked (pcpen.js)
      if (E.path3dWants) { const [wx, wy] = E.pos(e); if (E.path3dWants(wx, wy, e)) return; }   // 3.84.0: the view cube, a node, Alt on the path (pcpath3d.js)
      if (E.bar3d && E.bar3d.wants && E.bar3d.wants(e)) return;   // 3.148.0: a 3D handle (an arrow, a ring) over a box handle - the 🧊 bar takes it (pcbodyshape.js)
      const Ls = targets(), L = Ls[0], b = boxSet(Ls); if (!b) return;
      const [fx, fy] = E.pos(e), h = hitHandle(b, fx, fy, R());
      // 2.819.0: a press on the object that is ALREADY picked - a click there (no drag) switches the handles (CorelDRAW)
      if (!h) { const o = E.selHl && E.selHl.objectAt ? E.selHl.objectAt(fx, fy) : null; st.click = { x: e.clientX, y: e.clientY, same: !!o && Ls.some((x) => sameObj(o, x)) }; return; }
      e.stopImmediatePropagation(); e.preventDefault();
      const leaves = [], kids = []; let frame = null;
      for (const T of Ls) {
        for (const x of leavesOf(T)) if (x.visible !== false && x.canvas && !leaves.includes(x)) leaves.push(x);
        // 2.453.0: a frame locked to its contents - they go with it (drawn clipped to it while dragging; several picked: unclipped)
        const isFr = !!(E.frames && E.frames.isFrame(T) && T.frame.lock !== false && E.frames.editing() !== T.id);
        if (isFr) { if (Ls.length === 1) frame = T; for (const x of E.frames.kidsOf(T)) if (x.type !== "group" && x.visible !== false && x.canvas && !kids.includes(x) && !leaves.includes(x)) kids.push(x); }
      }
      if (!frame) { leaves.push(...kids); kids.length = 0; }
      const hide = leaves.concat(kids);
      st.drag = { L, Ls, b, h, p0: [fx, fy], m: [1, 0, 0, 1, 0, 0], leaves, kids, frame, hide, was: hide.map((x) => x.visible) };
      for (const x of hide) x.visible = false;                         // shown on the overlay where it goes instead
      E.renderSoon();
      showCursor(cursorKind(st.mode, h), true);                       // 2.836.0: the arrow filled in the accent while it drags
      try { stage.setPointerCapture(e.pointerId); } catch (er) { /* fine */ }
    }, true);
    stage.addEventListener("pointermove", (e) => {
      const d = st.drag; if (!d) return;
      e.stopImmediatePropagation();
      // 2.847.0: the dragged handle snaps (guidelines / objects / WP frames - pcguides.js) while scaling / skewing
      const hp = E.snapPoint && st.mode !== "rotate" && !e.ctrlKey ? E.snapPoint(E.pos(e), d.L) : E.pos(e);
      d.m = matrixFor(st.mode, d.h, d.b, d.p0, hp, { shift: e.shiftKey, alt: e.altKey });
      E.drawOverlay();
    }, true);
    const finish = (e) => {
      const d = st.drag;
      if (!d) {
        // 2.819.0 (Tim: "when user clicks on the same shape again, change the transform resize/skew handles to rotate
        // handles"): a plain click on the picked object = the other handles (scale <-> rotate / skew); a click anywhere
        // else (another object is picked) = the scale handles
        if (st.click && e && Math.hypot(e.clientX - st.click.x, e.clientY - st.click.y) < 4 && S.tool === "move") setMode(nextMode(st.mode, st.click.same));
        st.click = null; return;
      }
      if (e) e.stopImmediatePropagation();
      st.drag = null;
      showCursor(cursorKind(st.mode, d.h), false);                    // 2.836.0: back to the plain arrow (still over the handle)
      d.hide.forEach((x, i) => { x.visible = d.was[i]; });
      if (isIdentity(d.m)) { E.renderSoon(); E.drawOverlay(); return; }
      apply(d.Ls, d.m, st.mode === "rotate" ? (d.h.length === 2 ? "rotate" : "skew") : "scale");
    };
    stage.addEventListener("pointerup", finish, true);
    stage.addEventListener("pointercancel", () => finish(null), true);
    // 2.819.0 (Tim: "double click on a shape or layer will put it in move transform mode"): a double-click = the scale
    // handles (its two clicks switched them twice already); pcpickmodes.js brings the Move tool from the other tools
    const sameObj = (o, L) => o === L || (E.frames && E.frames.owner && E.frames.owner(o) === L) || (L.type === "group" && D && D.descendants(S.layers, L.id).includes(o));
    function setMode(m, quiet) {
      const was = st.mode; st.mode = m === "rotate" ? "rotate" : "scale"; E.drawOverlay();
      { const mb = doc.getElementById("xhMode"); if (mb) { mb.classList.toggle("on", st.mode === "rotate"); mb.textContent = st.mode === "rotate" ? "↻ Rotate / skew" : "⤡ Scale"; } }
      if (!quiet && was !== st.mode) say(st.mode === "rotate" ? "rotate: drag a corner to turn (Shift = 15° steps), a side to skew - click it again for the scale handles" : "scale: drag a handle (Shift keeps the proportions, Alt from the centre) - click it again to rotate");
    }
    stage.addEventListener("dblclick", () => {
      if (S.tool !== "move" || !shown()) return;
      setMode("scale");
    });

    /** the matrix onto the layer (all of a group's layers) - one undo step */
    function apply(L, m, label) {
      const Ls = Array.isArray(L) ? L : [L];                            // 3.232.0: several picked = all of them, one step
      const before = E.snapStruct(), list = [];
      try { for (const x of Ls) E.dockers.xformLayer(x, m, list); }
      catch (er) { E.putStruct(before); say(label + ": " + er.message); E.refresh(); return false; }
      list.push({ t: "struct", before, after: E.snapStruct() });
      E.push({ t: "multi", list, label: Ls.length > 1 ? label + " " + Ls.length + " layers" : label }); st.cache = null; st.mcache = null;
      if (E.xformDone) { try { E.xformDone(Ls, m); } catch (er) { /* a listener */ } }
      E.refresh(); E.renderLayersPanel(); E.drawOverlay();
      return true;
    }
    /** the options bar's transform options, round the layer's centre */
    function byOptions(kind, a, b2) {
      const Ls = targets(); if (!Ls.length) return say("pick a layer to transform (its position is not locked)");
      const b = boxSet(Ls); if (!b) return say("nothing to transform there (empty layer?)");
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      const m = kind === "rotate" ? turnAbout(a, cx, cy) : kind === "flipH" ? scaleAbout(-1, 1, cx, cy) : kind === "flipV" ? scaleAbout(1, -1, cx, cy) : scaleAbout(a / 100, b2 / 100, cx, cy);
      if (isIdentity(m)) return;
      return apply(Ls, m, kind === "scale" ? "scale" : kind === "rotate" ? "rotate" : "flip");
    }
    const opt = Object.assign({ ang: 15, sw: 100, sh: 100, link: true }, store.get("xh.opt", {}) || {});
    function addOptions() {
      const o = doc.getElementById("kxOpts"); if (!o || S.tool !== "move" || o.querySelector("#xhBox")) return;
      const box = doc.createElement("span"); box.id = "xhBox"; box.style.cssText = "display:contents";
      box.innerHTML = `<span class="sep"></span><span title="Transform options (round the layer's centre)" style="color:var(--pc-dim)">Transform</span>`
        + `<label title="Angle (degrees, + = clockwise)">∠ <input type="number" id="xhAng" step="1" value="${opt.ang}" style="width:52px">°</label><button class="ghost" id="xhRot" title="Rotate by the angle">↻</button>`
        + `<button class="ghost" id="xhL90" title="Rotate 90° anticlockwise">⟲90</button><button class="ghost" id="xhR90" title="Rotate 90° clockwise">⟳90</button>`
        + `<button class="ghost" id="xhFH" title="Flip horizontal">⇋</button><button class="ghost" id="xhFV" title="Flip vertical">⇵</button>`
        + `<label title="Scale width (%)">W <input type="number" id="xhSW" min="1" max="1000" value="${opt.sw}" style="width:52px">%</label>`
        + `<button class="ghost${opt.link ? " on" : ""}" id="xhLink" title="Width and height together">🔗</button>`
        + `<label title="Scale height (%)">H <input type="number" id="xhSH" min="1" max="1000" value="${opt.sh}" style="width:52px">%</label><button class="ghost" id="xhSc" title="Scale by W % x H %">⤡</button>`
        // 2.606.0: a double-click INSIDE a text edits it now (pctools.js) - this switches the handles too, for any layer
        + `<button class="ghost${st.mode === "rotate" ? " on" : ""}" id="xhMode" title="The handles: scale (square) or rotate / skew (curved corners, sides skew) - a double-click on the canvas (on a text: on one of its handles) switches them too">${st.mode === "rotate" ? "↻ Rotate / skew" : "⤡ Scale"}</button>`
        + `<span style="color:var(--pc-dim);font-size:11px" title="On the canvas">· handles: click = scale, double-click = rotate / skew (a text: double-click a handle; inside it edits)</span>`;
      o.appendChild(box);
      const q = (id) => box.querySelector("#" + id), keep = () => store.set("xh.opt", opt);
      q("xhAng").onchange = () => { opt.ang = +q("xhAng").value || 0; keep(); };
      q("xhRot").onclick = () => byOptions("rotate", +q("xhAng").value || 0);
      q("xhL90").onclick = () => byOptions("rotate", -90); q("xhR90").onclick = () => byOptions("rotate", 90);
      q("xhFH").onclick = () => byOptions("flipH"); q("xhFV").onclick = () => byOptions("flipV");
      q("xhLink").onclick = () => { opt.link = !opt.link; q("xhLink").classList.toggle("on", opt.link); if (opt.link) { q("xhSH").value = q("xhSW").value; opt.sh = opt.sw; } keep(); };
      q("xhSW").onchange = () => { opt.sw = Math.max(1, +q("xhSW").value || 100); if (opt.link) { opt.sh = opt.sw; q("xhSH").value = opt.sw; } keep(); };
      q("xhSH").onchange = () => { opt.sh = Math.max(1, +q("xhSH").value || 100); if (opt.link) { opt.sw = opt.sh; q("xhSW").value = opt.sh; } keep(); };
      q("xhSc").onclick = () => byOptions("scale", opt.sw, opt.sh);
      q("xhMode").onclick = () => setMode(st.mode === "rotate" ? "scale" : "rotate");
      box.querySelectorAll("input").forEach((x) => x.addEventListener("keydown", (ev) => ev.stopPropagation()));
    }
    const ob = doc.getElementById("kxOpts");
    if (ob && root.MutationObserver) new root.MutationObserver(() => addOptions()).observe(ob, { childList: true });
    addOptions();
    E.handles = { state: () => ({ mode: st.mode, dragging: !!st.drag }), setMode: (m, quiet) => setMode(m, quiet !== false), apply, byOptions, targets, box: () => boxSet(targets()) };
  }

  const PCHandles = { HANDLES, cursorKind, cursorCss, nextMode, mul, about, turnAbout, scaleAbout, handlePoints, hitHandle, matrixFor, isIdentity, install };
  if (typeof module !== "undefined" && module.exports) module.exports = PCHandles;
  if (root && root.document) root.PCHandles = PCHandles;
})(typeof window !== "undefined" ? window : globalThis);
