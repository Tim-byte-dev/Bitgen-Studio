/* pcpropbar.js — CORELDRAW'S PROPERTY BAR IN THE IMAGE EDITOR (2.439.0), window.PCPropBar.
 *
 * Tim (verbatim): "add width and height in a top toolbar in image editor - add a lock button next to the width x height
 * inputs to lock aspect ratio. when rectangle shape is drawn add border-radius inputs for each side like in coreldraw.
 * ... When user chooses subtract shape or add shape don't change the existing shape, instead add or subtract the new
 * shape to the existing shape." + "add line type/line thickness, ... properties like coreldraw".
 *   THE OBJECT BAR   at the right of the editor's top bar whenever a layer with something on it is picked: X, Y, W, H
 *                    (px, the layer's box) + 🔒 keep the proportions (W changes H and back) - one undo step each.
 *                    A RECTANGLE (a CorelDRAW live rectangle or a Shape-tool rectangle): its four corner radii ⌜ ⌝ ⌟ ⌞ +
 *                    🔗 all four together. A VECTOR SHAPE / LINE: its outline width (presets: none, hairline … 24 px, or
 *                    type any) and its LINE STYLE picked from pictures of each (solid, dashed, dotted …, the Outline
 *                    Pen for a custom one).
 *   DRAW MODE        the CorelDRAW shape tools' bar: ◻ New / ⊕ Add / ⊖ Subtract / ⊗ Intersect / ⊘ Exclude - in a mode
 *                    other than New a closed shape drawn with a vector shape picked is ADDED TO that shape as a part
 *                    of its own (subtracted, intersected, excluded): the shape it was is kept as it was, both stay
 *                    editable (the Shape tool / Pen do the same with their own path operations).
 * 3.91.0 (Tim: "the rectangle tool properties like coreldraw and the outline tool, line width, line type"): a rectangle's
 *   CORNER TYPE (◜ round / ◠ scallop / ◣ chamfer), RELATIVE CORNER SCALING (⇲ - the corners grow with the rectangle), the
 *   ROTATION ANGLE (∠ - a live rectangle keeps its corners when turned) and ⇆ / ⇅ MIRROR; a Shape-tool rectangle becomes a
 *   live one on its first change (so it stays a rectangle). The outline width in px, pt or mm (the unit at the document's
 *   dpi, presets in that unit). The outline's colour, arrowheads and the Outline Pen: pcoutline.js (extras).
 * Pure (Node: scripts/test-propbar.js, test-ie39100.js): sizeMatrix (a box + the new W / H / lock -> the scale),
 * cornersOf / setCorners, WIDTHS, combinePath (a path joined onto a target path with an operation), cornerStyleOf,
 * CORNER_STYLES, UNITS, unitFactor, widthsIn, mirrorCorners, liveRectOf.
 */
(function (root) {
  "use strict";
  /* ================================ pure ================================ */
  const WIDTHS = [["0", "none"], ["0.5", "hairline"], ["1", "1 px"], ["1.5", "1.5 px"], ["2", "2 px"], ["3", "3 px"], ["4", "4 px"], ["6", "6 px"], ["8", "8 px"], ["10", "10 px"], ["12", "12 px"], ["16", "16 px"], ["24", "24 px"]];
  const MODES = [["new", "◻", "New: each shape a layer of its own"], ["add", "⊕", "Add: the shape is added to the picked vector shape"], ["subtract", "⊖", "Subtract: the shape is cut out of the picked vector shape"],
    ["intersect", "⊗", "Intersect: only where the shape and the picked one overlap"], ["exclude", "⊘", "Exclude: the picked shape minus where they overlap, plus the rest of the new one"]];
  /** the scale for a box {x, y, w, h} given a new W / H (one may be null), lock = keep the proportions: {sx, sy} */
  function sizeMatrix(b, W, H, lock) {
    let sx = W != null && b.w > 0 ? W / b.w : null, sy = H != null && b.h > 0 ? H / b.h : null;
    if (lock) { const k = sx != null ? sx : sy != null ? sy : 1; sx = k; sy = k; }
    return { sx: sx == null ? 1 : sx, sy: sy == null ? 1 : sy };
  }
  /** a layer's rectangle corners [tl, tr, br, bl] | null when it is no rectangle */
  function cornersOf(L) {
    const s = L && L.shape; if (!s) return null;
    if (s.gen && s.gen.type === "rect") return (s.gen.corners || [0, 0, 0, 0]).map((v) => +v || 0);
    if (s.kind === "rect") return Array.isArray(s.radii) && s.radii.length === 4 ? s.radii.map((v) => +v || 0) : [0, 0, 0, 0].map(() => +s.radius || 0);
    return null;
  }
  const CORNER_STYLES = [["round", "◜", "Round corners"], ["scallop", "◠", "Scalloped corners (cut in as a quarter circle)"], ["chamfer", "◣", "Chamfered corners (cut off straight)"]];
  function cornerStyleOf(L) { const s = L && L.shape; return s && s.gen && s.gen.type === "rect" ? s.gen.style || "round" : s && s.kind === "rect" ? "round" : null; }
  const UNITS = [["px", "px"], ["pt", "pt"], ["mm", "mm"]];
  /** px per unit at a dpi */
  function unitFactor(u, dpi) { const d = +dpi > 0 ? +dpi : 96; return u === "pt" ? d / 72 : u === "mm" ? d / 25.4 : 1; }
  /** the outline presets [value in the unit, label] */
  function widthsIn(u) {
    if (u === "pt") return [["0", "none"], ["0.25", "hairline"], ["0.5", "0.5 pt"], ["0.75", "0.75 pt"], ["1", "1 pt"], ["1.5", "1.5 pt"], ["2", "2 pt"], ["3", "3 pt"], ["4", "4 pt"], ["8", "8 pt"], ["12", "12 pt"], ["16", "16 pt"], ["24", "24 pt"]];
    if (u === "mm") return [["0", "none"], ["0.1", "hairline"], ["0.2", "0.2 mm"], ["0.25", "0.25 mm"], ["0.35", "0.35 mm"], ["0.5", "0.5 mm"], ["0.75", "0.75 mm"], ["1", "1 mm"], ["1.5", "1.5 mm"], ["2", "2 mm"], ["3", "3 mm"], ["5", "5 mm"]];
    return WIDTHS;
  }
  /** the corners [tl, tr, br, bl] after a mirror: h = left <-> right, v = top <-> bottom */
  function mirrorCorners(c, axis) { return axis === "h" ? [c[1], c[0], c[3], c[2]] : [c[3], c[2], c[1], c[0]]; }
  /** a Shape-tool rectangle (kind rect) as a live rectangle (kind path + gen rect: corners, style, frame) - genPath from pcdraw */
  function liveRectOf(s, genPath, toPathShape) {
    const x = Math.min(s.x, s.x + s.w), y = Math.min(s.y, s.y + s.h), w = Math.abs(s.w), h = Math.abs(s.h);
    const corners = Array.isArray(s.radii) && s.radii.length === 4 ? s.radii.map((v) => +v || 0) : [0, 0, 0, 0].map(() => +s.radius || 0);
    const gen = { type: "rect", frame: { cx: x + w / 2, cy: y + h / 2, w, h, rot: 0 }, corners, style: "round" };
    const o = toPathShape(s); o.gen = gen; o.path = genPath(gen); delete o.radii; o.radius = 0;
    return o;
  }
  /** corner i (0..3) to v; link = all four */
  function setCorners(c, i, v, link) { const n = Math.max(0, +v || 0); return link ? [n, n, n, n] : c.map((x, k) => (k === i ? n : x)); }
  /** path `add` joined onto `base` (both {subs}) with op: the base's own parts untouched */
  function combinePath(base, add, op) {
    const o = op === "subtract" || op === "intersect" || op === "exclude" ? op : "add";
    const subs = ((add && add.subs) || []).filter((s) => s && s.pts && s.pts.length > 1).map((s) => Object.assign(JSON.parse(JSON.stringify(s)), { closed: true, op: o }));
    return { subs: JSON.parse(JSON.stringify((base && base.subs) || [])).concat(subs) };
  }

  /* ================================ the editor ================================ */
  function install(E) {
    const S = E.S, D = E.D, doc = E.doc || root.document, say = E.say, store = E.store;
    const Q = root.PCPath, B = root.PCBez, DK = root.PCDockers;
    const bar = doc.getElementById("kxBar"); if (!bar || !E.dockers || !DK) return;
    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const css = doc.createElement("style");
    css.textContent = ".pcobj{display:flex;align-items:center;gap:4px;flex:none}.pcobj label{display:flex;align-items:center;gap:2px;color:var(--pc-dim);font-size:11px}"
      + ".pcobj input[type=number]{width:54px}.pcobj .pcc input{width:40px}.pcobj .on{color:var(--pc-accent,#f59e2c);border-color:var(--pc-accent,#f59e2c)}.pcobj .pclock{min-width:24px}"
      + ".pcls{display:inline-flex;align-items:center;gap:4px;min-width:74px;height:22px;padding:0 6px;cursor:pointer}.pcls svg{width:48px;height:8px}"
      + ".pclspop{position:fixed;z-index:10070;background:var(--pc-panel);border:1px solid var(--pc-line);border-radius:4px;padding:4px 0;box-shadow:0 8px 24px rgba(0,0,0,.5)}"
      + ".pclspop div{display:flex;align-items:center;gap:8px;padding:4px 10px;cursor:pointer;font-size:11px;color:var(--pc-text)}.pclspop div:hover,.pclspop div.on{background:var(--pc-bg)}.pclspop svg{width:90px;height:8px}"
      + ".kxsm.pcmode{min-width:22px}";
    doc.head.appendChild(css);
    // its own row under the tool's options (CorelDRAW's property bar), shown while something is picked
    const row = doc.createElement("div"); row.className = "kxbar pcobjrow"; row.id = "pcObjRow";   // always there (the canvas does not jump when something is picked)
    row.innerHTML = '<span class="tn" title="The picked layer">Object</span><span class="sep"></span>';
    const ob = doc.createElement("span"); ob.className = "pcobj"; ob.id = "pcObjBar"; row.appendChild(ob);
    bar.parentNode.insertBefore(row, bar.nextSibling);
    const st = Object.assign({ lock: true, rlink: true, rscale: true, ounit: "px" }, store.get("pb", {}));
    const dpi = () => (S.cd && +S.cd.dpi > 0 ? +S.cd.dpi : 96);
    /** 3.91.0: a Shape-tool rectangle becomes a live one (inside the caller's undo step) */
    function liveRect(L) {
      if (!L || !L.shape || L.shape.kind !== "rect" || L.shape.gen || !E.cdraw || !Q) return false;
      L.shape = liveRectOf(L.shape, E.cdraw.genPath, Q.toPathShape); Q.syncShape(L.shape); D.rasterize(L); return true;
    }
    /** a live rectangle's gen changed by f(g) (its frame taken as it is now) */
    function regen(L, f) { const s = L.shape, g = JSON.parse(JSON.stringify(s.gen)); g.frame = E.cdraw.frameNow(s.gen, s.path); f(g); s.gen = g; s.path = E.cdraw.genPath(g); Q.syncShape(s); D.rasterize(L); }
    const isLiveRect = (L) => !!(L && L.shape && L.shape.gen && L.shape.gen.type === "rect" && E.cdraw);
    const keep = () => store.set("pb", st);
    let boxCache = { key: "", box: null };
    function boxOf(L) {
      const key = L.id + ":" + (L.ver || 0) + ":" + (L.shape ? JSON.stringify(L.shape.path || [L.shape.x, L.shape.y, L.shape.w, L.shape.h]).length : 0) + ":" + (L.text ? L.text.x + "," + L.text.y + "," + L.text.size : "");
      if (boxCache.key !== key) boxCache = { key, box: E.dockers.boxOf(L) };
      return boxCache.box;
    }
    const svgDash = (style) => { const d = (B && B.DASHES && B.DASHES[style]) || []; return `<svg viewBox="0 0 90 8" preserveAspectRatio="none"><line x1="1" y1="4" x2="89" y2="4" stroke="currentColor" stroke-width="2"${d.length ? ` stroke-dasharray="${d.map((v) => v * 2).join(" ")}"` : ""}/></svg>`; };
    const isVec = (L) => !!(L && L.type === "shape" && L.shape);
    /* ---- one undo step: a matrix on the layer */
    function xform(L, m, label, post) {
      const before = E.snapStruct(), list = [];
      try { liveRect(L); E.dockers.xformLayer(L, m, list); if (post) post(L); } catch (e) { E.putStruct(before); return say(label + ": " + e.message); }
      list.push({ t: "struct", before, after: E.snapStruct() });
      E.push({ t: "multi", list, label }); E.refresh(); E.renderLayersPanel();
    }
    function setSize(which, v) {
      const L = E.layer(); if (!L) return; const b = boxOf(L); if (!b || !(+v > 0)) return render();
      const r = sizeMatrix(b, which === "w" ? +v : null, which === "h" ? +v : null, st.lock);
      // 3.91.0: relative corner scaling - a rectangle's corners grow / shrink with it
      const k = Math.min(Math.abs(r.sx), Math.abs(r.sy));
      xform(L, DK.about(DK.mScale(r.sx, r.sy), b.x, b.y), "size", st.rscale && cornersOf(L) ? (X) => { if (isLiveRect(X)) regen(X, (g) => { g.corners = (g.corners || [0, 0, 0, 0]).map((c) => Math.round(c * k * 100) / 100); }); } : null);
    }
    function setPos(which, v) {
      const L = E.layer(); if (!L) return; const b = boxOf(L); if (!b || !isFinite(+v)) return render();
      xform(L, DK.mTranslate(which === "x" ? +v - b.x : 0, which === "y" ? +v - b.y : 0), "position");
    }
    function setRadii(i, v) {
      const L = E.layer(), c = cornersOf(L); if (!c) return;
      const n = setCorners(c, i, v, st.rlink), s = L.shape;
      if (s.gen && s.gen.type === "rect" && E.cdraw && E.vline) {
        E.vline.once("corner radius", () => {
          const g = JSON.parse(JSON.stringify(s.gen)); g.frame = E.cdraw.frameNow(s.gen, s.path); g.corners = n;
          L.shape.gen = g; L.shape.path = E.cdraw.genPath(g); Q.syncShape(L.shape); D.rasterize(L);
        });
      } else E.setLayer(L, "corner radius", (x) => { x.shape.radii = n; x.shape.radius = Math.max(...n); });
      E.refresh(); render();
    }
    /** 3.91.0: ◜ round / ◠ scallop / ◣ chamfer */
    function setCornerStyle(style) {
      const L = E.layer(); if (!cornersOf(L) || !E.vline || !E.cdraw) return;
      E.vline.once("corner type", () => { liveRect(L); regen(L, (g) => { g.style = style; }); });
      E.refresh(); render(); say(`${L.name}: ${style} corners`);
    }
    /** 3.91.0: the rotation angle (°) - a live rectangle turns in its frame (its corners stay live); anything else turns
     *  by the difference about its middle (the angle kept on the layer) */
    const angleOf = (L) => (isLiveRect(L) ? Math.round(-(L.shape.gen.frame.rot || 0) * 180 / Math.PI * 100) / 100 : +L.pbAngle || 0);
    function setAngle(v) {
      const L = E.layer(); if (!L || !isFinite(+v)) return render();
      let a = ((+v % 360) + 540) % 360 - 180; if (a === -180) a = 180;
      if (cornersOf(L) && E.vline && E.cdraw) { E.vline.once("rotation", () => { liveRect(L); regen(L, (g) => { g.frame.rot = -a * Math.PI / 180; }); }); E.refresh(); return render(); }
      const b = boxOf(L); if (!b) return;
      const d = angleOf(L) - a; if (Math.abs(d) < 1e-9) return render();
      xform(L, DK.about(DK.mRotate(d), b.x + b.w / 2, b.y + b.h / 2), "rotation", (X) => { X.pbAngle = a; });
    }
    /** 3.91.0: ⇆ / ⇅ mirror about the middle (a live rectangle: its frame and corners mirrored, it stays live) */
    function mirror(axis) {
      const L = E.layer(); if (!L) return; const b = boxOf(L); if (!b) return;
      if (cornersOf(L) && E.vline && E.cdraw) {
        E.vline.once(axis === "h" ? "mirror horizontally" : "mirror vertically", () => { liveRect(L); regen(L, (g) => { g.corners = mirrorCorners(g.corners || [0, 0, 0, 0], axis); g.frame.rot = -(g.frame.rot || 0); }); });
        E.refresh(); return render();
      }
      xform(L, DK.about(axis === "h" ? DK.mScale(-1, 1) : DK.mScale(1, -1), b.x + b.w / 2, b.y + b.h / 2), axis === "h" ? "mirror horizontally" : "mirror vertically", (X) => { if (X.pbAngle) X.pbAngle = -X.pbAngle; });
    }
    function setWidth(v) { const L = E.layer(); if (!isVec(L)) return; const w = Math.max(0, (+v || 0) * unitFactor(st.ounit, dpi())); E.setLayer(L, "outline width", (x) => { x.shape.strokeW = w; x.shape.strokeOn = w > 0; }); render(); }
    function setStyle(style) {
      const L = E.layer(); if (!isVec(L)) return;
      if (style === "custom") { if (E.vline && E.vline.dlgOutline) E.vline.dlgOutline(); return; }
      E.setLayer(L, "line style", (x) => { x.shape.line = Object.assign({}, x.shape.line || {}, { style }); if (!x.shape.strokeOn) { x.shape.strokeOn = true; x.shape.strokeW = x.shape.strokeW || 2; } }); render();
    }
    function stylePop(btn) {
      doc.querySelectorAll(".pclspop").forEach((x) => x.remove());
      const L = E.layer(), cur = (L && L.shape && L.shape.line && L.shape.line.style) || "solid";
      const p = doc.createElement("div"); p.className = "pclspop";
      p.innerHTML = ((B && B.STYLES) || [["solid", "Solid"]]).map(([v, n]) => `<div data-v="${v}"${v === cur ? ' class="on"' : ""}>${v === "custom" ? "" : svgDash(v)}<span>${esc(n)}</span></div>`).join("");
      (E.kx || doc.body).appendChild(p);
      const r = btn.getBoundingClientRect(); p.style.left = r.left + "px"; p.style.top = r.bottom + 2 + "px";
      p.onclick = (e) => { const d = e.target.closest("[data-v]"); if (!d) return; p.remove(); setStyle(d.dataset.v); };
      setTimeout(() => doc.addEventListener("pointerdown", function off(e) { if (!p.contains(e.target)) { p.remove(); doc.removeEventListener("pointerdown", off, true); } }, true), 0);
    }
    /* ---- the bar */
    function render() {
      const L = S.w ? E.layer() : null, b = L && L.type !== "adjust" && L.type !== "fill" && L.type !== "group" ? boxOf(L) : null;
      if (!b && L && L.type === "group" && L.dimg) {   // 2.457.0: a dimension group - its size + unit (pcdims.js)
        if (ob.contains(doc.activeElement) && doc.activeElement.tagName === "INPUT" && ob.dataset.lid === String(L.id)) return;
        ob.dataset.lid = String(L.id); ob.innerHTML = `<span style="color:var(--pc-dim);font-size:11px">${esc(L.name)}</span>`;
        for (const f of extras) { try { f(L, ob); } catch (e) { /* a module's part */ } }
        return;
      }
      if (!b) { ob.innerHTML = `<span style="color:var(--pc-dim);font-size:11px">${S.w ? "nothing on this layer" : "open a picture"}</span>`; return; }
      if (ob.contains(doc.activeElement) && doc.activeElement.tagName === "INPUT" && ob.dataset.lid === String(L.id)) return;   // typing in it (another layer picked: drawn again)
      ob.dataset.lid = String(L.id);
      const n = (v) => Math.round(v * 100) / 100;
      let h = `<label title="Left (px)">X <input type="number" id="pbX" value="${n(b.x)}" step="1"></label><label title="Top (px)">Y <input type="number" id="pbY" value="${n(b.y)}" step="1"></label>`
        + `<label title="Width (px)">W <input type="number" id="pbW" value="${n(b.w)}" min="1" step="1"></label>`
        + `<button type="button" class="ghost pclock${st.lock ? " on" : ""}" id="pbLock" title="Keep the proportions: a new width changes the height with it (and back)">${st.lock ? "🔒" : "🔓"}</button>`
        + `<label title="Height (px)">H <input type="number" id="pbH" value="${n(b.h)}" min="1" step="1"></label>`
        + `<label title="Rotation angle (°) - a rectangle keeps its corners when turned">∠ <input type="number" id="pbA" value="${n(angleOf(L))}" step="1" style="width:48px"></label>`
        + `<button type="button" class="ghost kxsm" id="pbMH" title="Mirror horizontally">⇆</button><button type="button" class="ghost kxsm" id="pbMV" title="Mirror vertically">⇅</button>`;
      const c = cornersOf(L);
      const cs = cornerStyleOf(L);
      if (c) h += `<span class="sep"></span>` + CORNER_STYLES.map(([k, g, t]) => `<button type="button" class="ghost kxsm${cs === k ? " on" : ""}" data-pbcs="${k}" title="${t}">${g}</button>`).join("")
        + `<button type="button" class="ghost kxsm${st.rscale ? " on" : ""}" id="pbRS" title="Relative corner scaling: the corners grow and shrink with the rectangle">⇲</button><span class="pcc" style="display:flex;gap:2px;align-items:center" title="Corner radius of each corner (px)">${["⌜", "⌝", "⌟", "⌞"].map((g, i) => `<label title="${["Top left", "Top right", "Bottom right", "Bottom left"][i]} corner radius">${g}<input type="number" id="pbC${i}" min="0" step="1" value="${n(c[i])}"></label>`).join("")}`
        + `<button type="button" class="ghost${st.rlink ? " on" : ""}" id="pbRL" title="${st.rlink ? "Locked: all four corners the same - click to set each corner on its own" : "Unlocked: each corner its own radius - click to lock all four to one value"}">${st.rlink ? "🔗" : "⛓️‍💥"}</button></span>`;
      if (isVec(L)) {
        const s = L.shape, w = s.strokeOn ? s.strokeW : 0, style = (s.line && s.line.style) || "solid";
        const f = unitFactor(st.ounit, dpi());
        h += `<span class="sep"></span><label title="Outline width (${st.ounit}) - pick or type">✒ <input type="number" id="pbOW" list="pbWList" min="0" step="${st.ounit === "px" ? 0.5 : st.ounit === "pt" ? 0.25 : 0.05}" value="${Math.round(w / f * 1000) / 1000}"></label><datalist id="pbWList">${widthsIn(st.ounit).map(([v, l]) => `<option value="${v}" label="${l}">`).join("")}</datalist>`
          + `<select id="pbOU" title="The outline width's unit (at ${dpi()} dpi)">${UNITS.map(([u, l]) => `<option value="${u}"${st.ounit === u ? " selected" : ""}>${l}</option>`).join("")}</select>`
          + `<button type="button" class="ghost pcls" id="pbLS" title="Line style">${style === "custom" ? "custom" : svgDash(style)}▾</button>`;
      }
      ob.innerHTML = h;
      const q = (id) => ob.querySelector("#" + id);
      q("pbX").onchange = (e) => setPos("x", e.target.value); q("pbY").onchange = (e) => setPos("y", e.target.value);
      q("pbW").onchange = (e) => setSize("w", e.target.value); q("pbH").onchange = (e) => setSize("h", e.target.value);
      q("pbLock").onclick = () => { st.lock = !st.lock; keep(); render(); };
      // 3.134.0 (Tim: "lock should show all the same value, unlock values can be different for each corner"): locked, a corner
      // typed shows in all four as you type, and locking makes the four one value (the top left's); unlocked, each its own
      if (c) {
        for (let i = 0; i < 4; i++) {
          q("pbC" + i).onchange = (e) => setRadii(i, e.target.value);
          q("pbC" + i).oninput = (e) => { if (st.rlink) for (let k = 0; k < 4; k++) if (k !== i) q("pbC" + k).value = e.target.value; };
        }
        q("pbRL").onclick = () => { st.rlink = !st.rlink; keep(); const cc = cornersOf(E.layer()) || c;   // read NOW (this render's c can be stale)
          if (st.rlink && cc.some((v) => v !== cc[0])) setRadii(0, cc[0]); else render(); };
      }
      ob.querySelectorAll("[data-pbcs]").forEach((x) => { x.onclick = () => setCornerStyle(x.dataset.pbcs); });
      if (q("pbRS")) q("pbRS").onclick = () => { st.rscale = !st.rscale; keep(); render(); say(st.rscale ? "relative corner scaling: the corners grow with the rectangle" : "the corners keep their size when the rectangle is resized"); };
      q("pbA").onchange = (e) => setAngle(e.target.value); q("pbMH").onclick = () => mirror("h"); q("pbMV").onclick = () => mirror("v");
      if (q("pbOU")) q("pbOU").onchange = (e) => { st.ounit = e.target.value; keep(); ob.dataset.lid = ""; render(); };
      if (q("pbOW")) { q("pbOW").onchange = (e) => setWidth(e.target.value); q("pbLS").onclick = (e) => stylePop(e.currentTarget); }
      ob.querySelectorAll("input").forEach((x) => x.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") x.dispatchEvent(new Event("change")); }));
      for (const f of extras) { try { f(L, ob); } catch (e) { /* a module's part */ } }   // 2.441.0: modules add their part (pcdims.js: a dimension's size + unit)
    }
    const extras = [];
    let raf = 0; const soon = () => { if (!raf) raf = root.requestAnimationFrame(() => { raf = 0; render(); }); };
    for (const k of ["refresh", "renderLayersPanel", "setActive"]) { const f = E[k]; if (typeof f === "function") E[k] = function () { const r = f.apply(this, arguments); soon(); return r; }; }
    // the editor's own steps call its functions directly (not E.*): a light look every 400 ms too (the box is cached by
    // the layer's version, so nothing is measured again unless it changed)
    let lastKey = "";
    setInterval(() => { const A = S.w ? E.layer() : null, k = A ? A.id + ":" + (A.ver || 0) + ":" + S.layers.length + ":" + JSON.stringify(A.shape ? [A.shape.radii, A.shape.gen && A.shape.gen.corners, A.shape.gen && A.shape.gen.style, A.shape.gen && A.shape.gen.frame && A.shape.gen.frame.rot, A.shape.gen && [A.shape.gen.points, A.shape.gen.sides, A.shape.gen.sharp], A.vblend && [A.vblend.steps, A.vblend.mode, A.vblend.space], A.pbAngle, A.shape.stroke, A.shape.strokeOn, A.shape.line && [A.shape.line.start, A.shape.line.end], A.shape.strokeW, A.shape.line && A.shape.line.style] : 0) : "none"; if (k !== lastKey) { lastKey = k; soon(); } }, 400);

    /* ---- the CorelDRAW shape tools' draw mode (◻ ⊕ ⊖ ⊗ ⊘) */
    S.drawOp = store.get("pb.op", "new");
    if (E.vline && E.vline.lineBar) {
      const lb = E.vline.lineBar, bl = E.vline.bindLineBar;
      E.vline.lineBar = function () { return `<span class="pcmodes" title="Draw mode">${MODES.map(([m, g, t]) => `<button type="button" class="ghost kxsm pcmode${S.drawOp === m ? " on" : ""}" data-dop="${m}" title="${esc(t)}">${g}</button>`).join("")}</span>` + lb.apply(this, arguments); };
      E.vline.bindLineBar = function (o) { o.querySelectorAll("[data-dop]").forEach((b) => { b.onclick = () => { S.drawOp = b.dataset.dop; store.set("pb.op", S.drawOp); o.querySelectorAll("[data-dop]").forEach((x) => x.classList.toggle("on", x === b)); }; }); return bl.apply(this, arguments); };
    }
    /** pcdraw's newShape asks first: a closed shape in Add / Subtract / … mode with a vector shape picked joins it */
    E.drawCombine = function (path, name) {
      const op = S.drawOp, T = E.layer();
      if (!op || op === "new" || !isVec(T) || !path || !(path.subs || []).some((s) => s.closed)) return null;
      if (T.shape.kind !== "path") T.shape = Q.toPathShape(T.shape);
      const n0 = T.shape.path.subs.length;
      T.shape.path = combinePath(T.shape.path, path, op);
      delete T.shape.gen;                                  // a compound shape now (both parts editable as nodes)
      Q.syncShape(T.shape); D.rasterize(T);
      if (E.bakeShape) E.bakeShape(T, { fresh: T.shape.path.subs.length - n0 });   // 2.821.0: a REAL cut / join - one outline (pcdockers.js); 3.209.0: exact, by the new part's op
      say(`${name}: ${op === "add" ? "added to" : op === "subtract" ? "cut out of" : op === "intersect" ? "intersected with" : "excluded from"} ${T.name}`);
      // what the caller does to "its new layer" next lands on a stand-in, not the shape
      return { id: -1, name, shape: Object.assign({}, D.SHAPE_DEFAULT, { kind: "path", path: { subs: [] }, line: {} }) };
    };
    E.propbar = { render, setSize, setPos, setRadii, setWidth, setStyle, setCornerStyle, setAngle, mirror, extras, unit: () => st.ounit, dpi };
    soon();
  }

  const PCPropBar = { WIDTHS, MODES, sizeMatrix, cornersOf, setCorners, combinePath, CORNER_STYLES, cornerStyleOf, UNITS, unitFactor, widthsIn, mirrorCorners, liveRectOf, install };
  if (typeof module !== "undefined" && module.exports) module.exports = PCPropBar;
  else root.PCPropBar = PCPropBar;
})(typeof window !== "undefined" ? window : globalThis);
