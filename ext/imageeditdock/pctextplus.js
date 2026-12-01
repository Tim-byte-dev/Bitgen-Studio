/* pctextplus.js — 3.47.0: TEXT LAYER RIGHT-CLICK, ☐ HIDE PATHS, TEXT PROPERTIES (kerning, tracking, leading, alignment),
 * PATH TEXT SIDE + MIRROR. window.PCTextPlus.
 *
 * Tim (verbatim): "in image-editor if a text layer is selected and the user right clicks anywhere open the context menu
 * for that layer. add a checkbox in the top toolbar to hide all paths. add kerning and leading and horizontal alignment
 * and vertical alignment to text properties. when text is on a path show side of path and mirror checkboxes. mirror will
 * stay on the path but mirror the text"
 *
 *   - A text layer picked: a right-click anywhere on the canvas or the grey around it opens THAT layer's menu (the Layers
 *     panel's, with the text items first: ✎ Edit Text, Rasterize Text, Shape / 3D, orientation, Add to Path, Glyphs,
 *     character style …) - it no longer picks whatever is under the pointer. In the typing box itself the browser's own
 *     menu stays (spelling suggestions).
 *   - The top bar: ☐ Hide paths (also View ▸ Hide Paths) - the pen paths are not drawn over the picture (the path tools
 *     still show them while you edit with them); remembered.
 *   - Properties of a text layer: Kerning (Metrics / Optical / 0), Tracking, Leading (px; empty = Auto), horizontal
 *     alignment (left / centre / right / justify for paragraph text) and vertical alignment (top / middle / bottom:
 *     paragraph text inside its box, point text round its anchor - the text stays where it is when you change it; text
 *     on a path: which part of the letters sits on the path). On a path: ☐ Other side of the path, ☐ Mirror (the text
 *     stays on its side, mirrored - pctext.js).
 *   - 3.49.0: ☐ Dynamic text (fit the box) on paragraph text - the size follows the box and the words (pctype.js fitSize,
 *     applied as the layer is drawn - pcdoc.js paint).
 * Pure (Node: scripts/test-ie34700.js): VALIGNS, HALIGNS, KERNS, leadingPx(t), leadingFrom(px, size), anchorKeep(box, to, axis),
 * textMenuIds(t).
 */
(function (root) {
  "use strict";
  const VALIGNS = [["top", "Top"], ["middle", "Middle"], ["bottom", "Bottom"]];
  const HALIGNS = [["left", "⯇ Left"], ["center", "≡ Centre"], ["right", "⯈ Right"], ["justify", "☰ Justify"]];
  const KERNS = [["metrics", "Metrics"], ["optical", "Optical"], ["none", "0"]];
  const K = { top: 0, left: 0, middle: 0.5, center: 0.5, bottom: 1, right: 1 };

  /** the leading in px (size x the multiple; 1.2 = Auto) */
  function leadingPx(t) { return Math.round((+t.size || 48) * (+t.leading || 1.2) * 10) / 10; }
  /** px -> the multiple t.leading keeps (empty / 0 = Auto: null) */
  function leadingFrom(px, size) { const v = +px; return v > 0 ? Math.max(0.1, Math.min(20, v / Math.max(1, +size || 48))) : null; }
  /** where the anchor goes so the text stays put when its alignment changes to `to`: box {x, y, w, h} = where it is drawn
   *  now; axis "x" (left / center / right) or "y" (top / middle / bottom) -> the new t.x / t.y */
  function anchorKeep(box, to, axis) {
    const p = axis === "x" ? box.x : box.y, len = axis === "x" ? box.w : box.h;
    return p + len * (K[to] || 0);
  }
  /** the text items at the top of a text layer's menu */
  function textMenuIds(t) {
    const ids = ["type.edittext", "layer.rasterizetext", "type.shape", "type.vertical"];
    if (!(t && t.path)) ids.push("layer.addtexttopath");
    ids.push("-", "type.glyphs", "type.copystyle", "type.pastestyle", "type.clearruns", "-", "edit.copy", "edit.paste", "-");
    return ids;
  }

  function install(E) {
    const S = E.S, doc = E.doc || root.document, win = doc.defaultView || root, D = root.PCDoc;
    const store = E.store || { get: (k, d) => d, set: () => {} };
    const isText = (L) => !!(L && L.type === "text" && L.text);
    const kx = () => (E.stage && E.stage.closest ? E.stage.closest(".kx") : null);
    const area = () => (E.stage && E.stage.closest ? E.stage.closest(".kxstage") || E.stage : E.stage);
    const has = (id) => !!(E.ui && E.ui.CMD && E.ui.CMD.has(id));
    const boxOf = (L) => { try { return D.textBox0(L.text, L.canvas.getContext("2d")); } catch (e) { return null; } };

    /* ---------------- ✎ Edit Text + the text items on top of the layer menu ---------------- */
    if (E.ui && E.ui.addCmd) E.ui.addCmd("type.edittext", "✎ Edit Text", "", () => {
      const L = E.layer(); if (!isText(L)) return;
      if (E.setTool) E.setTool(L.text.vertical ? "vtype" : "type"); if (E.renderOptions) E.renderOptions();
      if (E.editText) E.editText(L);
    }, { enabled: () => isText(E.layer && E.layer()) });
    if (E.ui) {
      const prevTop = E.ui.layerMenuTop;
      E.ui.layerMenuTop = () => {
        const base = prevTop ? prevTop() : [], L = E.layer && E.layer();
        if (!isText(L)) return base;
        const ids = textMenuIds(L.text).filter((x) => x === "-" || has(x));
        return base.concat(ids.filter((x, i) => !(x === "-" && (i === 0 || ids[i - 1] === "-"))));
      };
    }
    /** a text layer picked: a right-click anywhere on the canvas / the grey round it = that layer's menu */
    function onContext(e) {
      if (!S.w || !E.ui || !E.ui.menuAt || !E.ui.layerMenuItems) return;
      const L = E.layer && E.layer(); if (!isText(L)) return;
      if (E.vanish && E.vanish.state && E.vanish.state()) return;   // 3.81.0: Vanishing Point open - the grid's own menu (pcvanish.js)
      const A = area(); if (!A || !A.contains(e.target)) return;
      // the typing box (any text field): the browser's own menu - spelling suggestions - and no editor menu over it
      if (e.target.closest && e.target.closest("textarea, input, select, [contenteditable='true']")) { e.stopPropagation(); return; }
      e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      const items = E.ui.layerMenuItems().concat(["-", "layer.front", "layer.forward", "layer.backward", "layer.back"].filter((x) => x === "-" || has(x)));
      const host = kx() || E.stage, r = host.getBoundingClientRect();
      E.ui.menuAt(items, e.clientX - r.left, e.clientY - r.top, 0);
    }
    win.addEventListener("contextmenu", onContext, true);

    /* ---------------- ☐ Hide paths (the top bar + View) ---------------- */
    let hidden = !!store.get("hidePaths", false);
    E.pathsHidden = () => hidden;
    E.setPathsHidden = (v) => setHidden(v);       // 3.82.0: the Paths tab's 👁 Show all paths turns it off too
    function setHidden(v) {
      hidden = !!v; store.set("hidePaths", hidden);
      const cb = doc.getElementById("pcHidePaths"); if (cb) cb.checked = hidden;
      if (E.drawOverlay) E.drawOverlay();
      return hidden;
    }
    const mr = doc.querySelector("#pcMenu .mr");
    if (mr && !doc.getElementById("pcHidePaths")) {
      const lab = doc.createElement("label");
      lab.title = "Hide all paths - the pen paths are not drawn over the picture (the path tools still show them while you use them)";
      lab.style.cssText = "display:inline-flex;align-items:center;gap:3px;font-size:11px;color:var(--pc-dim);margin:0 4px;cursor:pointer;white-space:nowrap";
      lab.innerHTML = `<input type="checkbox" id="pcHidePaths"${hidden ? " checked" : ""}> Hide paths`;
      mr.insertBefore(lab, mr.firstChild);
      lab.querySelector("input").onchange = (e) => setHidden(e.target.checked);
    }
    if (E.ui && E.ui.addCmd) E.ui.addCmd("view.hidepaths", "Hide Paths", "", () => setHidden(!hidden), { checked: () => hidden }, ["View", "view.compare"]);

    /* ---------------- Properties: kerning, tracking, leading, alignment; path side + mirror ---------------- */
    const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    E.ui.propsExtra = (E.ui.propsExtra || []).concat([(A, box) => {
      if (!isText(A)) return;
      const t = A.text, onPath = !!t.path, para = !!t.box;
      const kern = t.kern === "optical" || t.kern === "none" ? t.kern : "metrics";
      const hal = para && t.justify ? "justify" : t.align || "left";
      const PA = root.PCText && root.PCText.PATH_ALIGNS ? root.PCText.PATH_ALIGNS : [["baseline", "Baseline"], ["ascender", "Ascender"], ["descender", "Descender"], ["center", "Centre"]];
      const row = doc.createElement("div"); row.id = "ppTPlus"; row.style.marginTop = "6px";
      // 3.82.0 (Tim: "add a rotate slider in text properties"): the text turned round its own middle (t.rot - as the Move tool's
      // rotate handles), live while dragging, one undo step on letting go; double-click = 0
      const rot = E.ui.slider ? E.ui.slider("ppTRot", "Rotate", Math.round((+t.rot || 0) * 10) / 10, -180, 180, 1, "°", "The text turned round its middle (double-click = 0)") : "";
      row.innerHTML = rot + `<div class="kxrow"><span title="Kerning: Metrics = the font's own pairs; Optical = from the letters' shapes; 0 = none">Kerning</span>
          <select id="ppTKern">${KERNS.map(([v, l]) => `<option value="${v}"${v === kern ? " selected" : ""}>${l}</option>`).join("")}</select>
          <span title="Tracking: the space between all the letters (1/1000 em)">Tracking</span><input type="number" id="ppTTrk" min="-1000" max="5000" step="5" value="${Math.round(+t.tracking || 0)}" style="width:56px"></div>
        <div class="kxrow"><span title="Leading: the distance from one line to the next (px); empty = Auto (1.2 × the size)">Leading</span>
          <input type="number" id="ppTLead" min="0" step="0.5" placeholder="Auto" value="${t.leading ? leadingPx(t) : ""}" style="width:62px"><span style="color:var(--pc-dim)">px</span></div>
        <div class="kxrow"><label title="${para ? "Dynamic Text: the size changes so the text always fills its box (type more = smaller, a bigger box = bigger)" : "Dynamic Text needs paragraph text (a box) - drag a box with the Type tool, or Paragraph ▸ paragraph text"}"><input type="checkbox" id="ppTDyn"${t.dyn && para ? " checked" : ""}${para ? "" : " disabled"}> Dynamic text (fit the box)</label></div>
        <div class="kxrow"><span>Align</span><span id="ppTHal" style="display:inline-flex;gap:2px">${HALIGNS.map(([v, l]) => `<button type="button" class="ghost${v === hal ? " on" : ""}" data-hal="${v}"${v === "justify" && !para ? " disabled title=\"Justify: paragraph text only (a box)\"" : ` title="${l.slice(2)}"`}>${l.split(" ")[0]}</button>`).join("")}</span></div>
        <div class="kxrow">${onPath
          ? `<span title="Which part of the letters sits on the path">Vertical (on the path)</span><select id="ppTVal">${PA.map(([v, l]) => `<option value="${v}"${v === (t.path.align || "baseline") ? " selected" : ""}>${esc(l)}</option>`).join("")}</select>`
          : `<span title="${para ? "Where the lines sit in the box" : "Point text: which edge stays at the anchor as lines are added"}">Vertical</span><select id="ppTVal">${VALIGNS.map(([v, l]) => `<option value="${v}"${v === (t.valign || "top") ? " selected" : ""}>${l}</option>`).join("")}</select>`}</div>
        ${onPath && t.path.kind === "circle" ? `<div class="kxrow"><label title="The text on the other side of the circle (it reads the other way round)"><input type="checkbox" id="ppTFlip"${t.path.flip ? " checked" : ""}> Other side of the path</label>
          <label title="The text stays on its side of the path, mirrored (reads back to front)"><input type="checkbox" id="ppTMir"${t.path.mirror ? " checked" : ""}> Mirror</label></div>` : ""}`;
      box.appendChild(row);
      const $ = (id) => row.querySelector("#" + id);
      const set = (label, f) => { E.setLayer(A, label, (x) => f(x.text, x)); if (E.ui.props) E.ui.props(); };
      if (E.ui.bindSlider) E.ui.bindSlider(A, "ppTRot", "text: rotate", (x, v) => { if (v) x.text.rot = v; else delete x.text.rot; });
      $("ppTKern").onchange = (e) => set("kerning", (x) => { const v = e.target.value; if (v === "metrics") delete x.kern; else x.kern = v; });
      $("ppTTrk").onchange = (e) => set("tracking", (x) => { const v = Math.max(-1000, Math.min(5000, Math.round(+e.target.value || 0))); if (v) x.tracking = v; else delete x.tracking; });
      $("ppTLead").onchange = (e) => set("leading", (x) => { const m = leadingFrom(e.target.value, x.size); if (m == null) delete x.leading; else x.leading = m; });
      row.querySelector("#ppTHal").onclick = (e) => {
        const b = e.target.closest("[data-hal]"); if (!b || b.disabled) return;
        const v = b.dataset.hal;
        set("text alignment", (x, Lx) => {
          if (v === "justify") { x.justify = "left"; x.align = "left"; return; }
          delete x.justify;
          if (!x.box && !x.path && x.align !== v) { const bx = boxOf(Lx); if (bx) x.x = Math.round(anchorKeep(bx, v, "x")); }   // point text: it stays where it is
          x.align = v;
        });
      };
      $("ppTVal").onchange = (e) => set("vertical alignment", (x, Lx) => {
        const v = e.target.value;
        if (x.path) { x.path.align = v; return; }
        if (!x.box) {                                                           // point text: the anchor moves, the text does not
          const bx = boxOf(Lx); if (bx) x.y = Math.round(anchorKeep(bx, v, "y"));
        }
        if (v === "top") delete x.valign; else x.valign = v;
      });
      $("ppTDyn").onchange = (e) => set(e.target.checked ? "dynamic text on" : "dynamic text off", (x) => { if (e.target.checked && x.box) x.dyn = true; else delete x.dyn; });
      if ($("ppTFlip")) $("ppTFlip").onchange = (e) => set("path text: other side", (x) => { x.path.flip = e.target.checked; });
      if ($("ppTMir")) $("ppTMir").onchange = (e) => set("path text: mirror", (x) => { x.path.mirror = e.target.checked; });
    }]);
  }

  const api = { VALIGNS, HALIGNS, KERNS, leadingPx, leadingFrom, anchorKeep, textMenuIds, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PCTextPlus = api;
})(typeof window !== "undefined" ? window : globalThis);
