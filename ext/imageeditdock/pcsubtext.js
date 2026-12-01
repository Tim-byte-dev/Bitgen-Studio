/* pcsubtext.js — SUBTEXT ON THE OTHER SIDE OF A PATH (3.67.0), window.PCSubText.
 *
 * Tim (verbatim): "can we add a subtext dropdown to text properties. when text is on a path subtext will be on the other
 * side of the path, allow user to choose start position of subtext ,input for subtext, font and style of subtext."
 *
 * A text on a path (pctext.js t.path - a curve from ↝ Add Text to Path / the Type on a Path tool, or a circle) can carry
 * a second line of its own on the OTHER side of the same path: t.sub = {str, font, weight, italic, size, color, start %,
 * align left | center | right, mode, gap px}. It moves, turns, undoes and saves with the text; the path's letter effect
 * (Rainbow, Skew …) and Mirror apply to it too.
 *   mode "flip"  round the other way - its letters on the far side reading back along the path (on a circle: the bottom
 *                line of a badge that reads the right way up)
 *   mode "hang"  the same way as the text, its letters hanging on the far side (under an arch, still upright)
 *   start        where it begins (% of the path in its own reading direction; on a circle the angle: 50 % = the bottom)
 *   gap          how far from the path (px), on top of the room the main text's own letters take on that side
 * 3.75.0 (Tim: "when subtext is assigned middle, left or right alignment, the start point will be the start point of the main
 * text and end point will be the end point of the main text. reposition the subtext as the main text changes. for absolute
 * position use a slider"): align left | center | right = lined up with the MAIN text's start / middle / end (path.rel - pctext
 * pathPlaces works it out from where the main text is, every time); "abs" = at start % (a Position slider). angle / twist =
 * the subtext's own (pctext turnLetter). E.ui.slider / bindSlider: a live slider row (liveSet, one undo step on let go).
 * Properties panel ▸ ▾ Subtext (a text on a path picked): Text, Font + Style, Size, Colour, Start %, Align, Reads, Gap,
 * ✕ Remove. pctext.js draws it (drawFace), boxes it (box) and hits it (hit) through subText(t).
 * Pure (Node: scripts/test-ie36700.js): clean(s, t), on(t), defaults(t), subText(t).
 */
(function (root) {
  "use strict";
  const MODES = [["flip", "Round the other way"], ["hang", "Hanging, the same way"]];
  // 3.75.0: Start / Middle / End = lined up with the MAIN text's own start, middle, end on the path (it follows the main
  // text); Absolute = at the Start slider's place on the path
  const ALIGNS = [["left", "Start of the text"], ["center", "Middle of the text"], ["right", "End of the text"], ["abs", "Absolute position"]];
  const STYLES = [["r", "Regular", 400, false], ["b", "Bold", 700, false], ["i", "Italic", 400, true], ["bi", "Bold Italic", 700, true]];
  const num = (v, lo, hi, d) => { const x = Number(v); return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };
  const isCircle = (t) => !!(t && t.path && t.path.kind === "circle");
  /** a fresh subtext for t (the text's own look, a little smaller) */
  function defaults(t) {
    const c = isCircle(t), sz = +(t && t.size) || 48;
    return { str: "", font: (t && t.font) || "Arial", weight: +(t && t.weight) || 400, italic: !!(t && t.italic), size: Math.max(4, Math.round(sz * 0.8)),
      color: (t && t.color) || "#000000", start: c ? 50 : 0, align: c ? "abs" : "center", mode: c ? "flip" : "hang", gap: Math.round(sz * 0.12), angle: 0, twist: 0 };
  }
  /** t.sub made safe (missing values from defaults(t)) */
  function clean(s, t) {
    const d = defaults(t), o = Object.assign({}, d, s && typeof s === "object" ? s : {});
    return {
      str: String(o.str == null ? "" : o.str).replace(/\r/g, ""), font: String(o.font || d.font), weight: Math.round(num(o.weight, 1, 1000, d.weight)), italic: !!o.italic,
      size: num(o.size, 1, 2000, d.size), color: /^#[0-9a-f]{6}$/i.test(String(o.color)) ? String(o.color) : d.color,
      start: num(o.start, -100, 200, d.start), align: ALIGNS.some(([v]) => v === o.align) ? o.align : d.align,
      mode: MODES.some(([v]) => v === o.mode) ? o.mode : d.mode, gap: num(o.gap, -500, 2000, d.gap),
      angle: num(o.angle, -180, 180, 0), twist: num(o.twist, -720, 720, 0),
    };
  }
  /** does t draw a subtext? (on a path, words in it) */
  function on(t) { return !!(t && t.path && (t.path.kind === "curve" || t.path.kind === "circle") && t.sub && String(t.sub.str || "").trim()); }
  /** how far the main text's baseline sits off the path towards the far side (pctext alignShift) */
  function mainReach(t) {
    const a = t.path && t.path.align, s = +t.size || 48, asc = s * 0.72, desc = s * 0.22;
    const v = a === "ascender" ? asc : a === "descender" ? -desc : a === "center" ? (asc - desc) / 2 : 0;
    return Math.max(0, v);
  }
  /** the subtext as a text of its own on the same path (other side) - pctext.js draws / boxes / hits it - or null */
  function subText(t) {
    if (!on(t)) return null;
    const s = clean(t.sub, t), p = t.path, c = isCircle(t), reach = mainReach(t);
    const path = Object.assign({}, p, { pat: null, angle: s.angle, twist: s.twist, rel: null });
    if (s.mode === "flip") { path.flip = !p.flip; path.align = "baseline"; path.lift = s.gap + reach; }
    else { path.align = "ascender"; path.lift = -(s.gap + reach); }
    if (s.align === "abs") { if (c) path.start = (+p.start || 0) + s.start * 3.6; else path.offset = s.start; }
    else path.rel = { align: s.align, main: t };           // pctext.js pathPlaces lines it up with the main text
    const q = Object.assign({}, t, {
      str: s.str.replace(/\n/g, " "), font: s.font, weight: s.weight, italic: s.italic, size: s.size, color: s.color,
      align: c ? "center" : s.align === "abs" ? "left" : s.align, path, sub: null, warp: null, env: null, vertical: false, underline: false, strike: false,
    });
    if (s.font !== t.font) delete q.axes;
    if (s.font !== t.font || s.weight !== (+t.weight || 400)) delete q.ot;
    return q;
  }
  const pure = { MODES, ALIGNS, STYLES, defaults, clean, on, subText, mainReach };
  if (!root.document) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  /* ================================ the editor ================================ */
  function install(E) {
    const S = E.S, D = E.D, doc = root.document;
    const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    let openWanted = null;                          // the section folded / unfolded by hand (kept while picking other texts)
    const onPath = (A) => !!(A && A.type === "text" && A.text && A.text.path && (A.text.path.kind === "curve" || A.text.path.kind === "circle"));
    /** 3.75.0: a slider row (live while dragging - one undo step when let go) - html; bindSlider wires it */
    function slider(id, label, v, lo, hi, step, unit, tip) {
      const val = Math.round((+v || 0) * 100) / 100;
      return `<div class="kxrow" title="${esc(tip || "")}"><span style="min-width:52px">${esc(label)}</span><input type="range" id="${id}" min="${lo}" max="${hi}" step="${step}" value="${val}" style="flex:1;min-width:90px"><span id="${id}V" style="min-width:42px;text-align:right">${val}${unit}</span></div>`;
    }
    function bindSlider(A, id, label, apply) {
      const el = doc.getElementById(id); if (!el) return;
      const lab = doc.getElementById(id + "V"), unit = lab ? lab.textContent.replace(/^[-\d.]+/, "") : "";
      el.oninput = () => { const v = +el.value; if (lab) lab.textContent = v + unit; E.liveSet(A, (x) => apply(x, v)); };
      el.onchange = () => { E.commitLive(label); };
      el.ondblclick = () => { const v = Math.max(+el.min, Math.min(+el.max, 0)); el.value = v; el.oninput(); el.onchange(); };   // a double-click = 0
    }
    E.ui.slider = slider; E.ui.bindSlider = bindSlider;
    function set(A, label, patch) {
      E.setLayer(A, label, (x) => { x.text.sub = Object.assign(clean(x.text.sub, x.text), patch); });
      if (E.ui.props) E.ui.props();
    }
    E.ui.propsExtra = (E.ui.propsExtra || []).concat([(A, box) => {
      if (!onPath(A)) return;
      const t = A.text, has = !!(t.sub && typeof t.sub === "object"), s = clean(t.sub, t), $ = (id) => doc.getElementById(id);
      const fonts = Object.keys(D.FONT_STACK || {}).filter((f) => !/^(serif|sans-serif|monospace)$/.test(f));
      if (!fonts.includes(s.font)) fonts.unshift(s.font);
      const style = (STYLES.find(([, , w, i]) => (s.weight >= 600) === (w >= 600) && s.italic === i) || STYLES[0])[0];
      const n = (id, v, lo, hi, w, tip) => `<input type="number" id="${id}" min="${lo}" max="${hi}" step="any" value="${Math.round((+v || 0) * 100) / 100}" style="width:${w || 56}px" title="${esc(tip)}">`;
      const d = doc.createElement("details"); d.id = "ppSub"; d.style.marginTop = "6px";
      d.open = openWanted == null ? has && !!String(s.str).trim() : openWanted;
      d.innerHTML = `<summary style="cursor:pointer" title="A second line of words on the other side of the path"><b>Subtext</b> <span style="color:var(--pc-dim)">${String(s.str).trim() ? esc(String(s.str).slice(0, 24)) + (s.str.length > 24 ? "…" : "") : "on the other side of the path"}</span></summary>
        <div class="kxrow"><input type="text" id="ppSubT" value="${esc(s.str)}" placeholder="the subtext's words" style="flex:1;min-width:120px" title="The subtext - Enter or leaving the box puts it on the path"></div>
        <div class="kxrow"><select id="ppSubF" data-h3fonts title="The subtext's font">${fonts.map((f) => `<option${f === s.font ? " selected" : ""}>${esc(f)}</option>`).join("")}</select>
          <select id="ppSubS" title="The subtext's style">${STYLES.map(([v, l]) => `<option value="${v}"${v === style ? " selected" : ""}>${l}</option>`).join("")}</select></div>
        <div class="kxrow"><span>Size</span>${n("ppSubZ", s.size, 1, 2000, 56, "The subtext's size (px)")}<span>px</span>
          <input type="color" id="ppSubC" value="${esc(s.color)}" title="The subtext's colour"></div>
        <div class="kxrow"><span title="Start / Middle / End: lined up with the main text's own start, middle or end on the path (it follows the main text). Absolute: at a place of its own on the path">Align</span><select id="ppSubL">${ALIGNS.map(([v, l]) => `<option value="${v}"${v === s.align ? " selected" : ""}>${l}</option>`).join("")}</select></div>
        ${s.align === "abs" ? slider("ppSubA", "Position", s.start, 0, 100, 0.5, "%", "Where the subtext begins: % of the path in its own reading direction (on a circle: 0 = the top, 50 = the bottom)") : ""}
        ${slider("ppSubAn", "Angle", s.angle, -180, 180, 1, "°", "Each subtext letter turned on its spot")}
        ${slider("ppSubTw", "Twist", s.twist, -720, 720, 1, "°", "The subtext's letters turned round the path's direction - 0 at the first letter, this much at the last")}
        <div class="kxrow"><span>Reads</span><select id="ppSubM" title="Round the other way: its letters on the far side reading back along the path (a badge's bottom line). Hanging: the same way as the text, hanging on the far side">${MODES.map(([v, l]) => `<option value="${v}"${v === s.mode ? " selected" : ""}>${l}</option>`).join("")}</select>
          <span title="How far from the path (px)">Gap</span>${n("ppSubG", s.gap, -500, 2000, 48, "Gap from the path (px)")}</div>
        <div class="kxrow"><button class="ghost" id="ppSubX" title="Take the subtext off"${has ? "" : " disabled"}>✕ Remove subtext</button></div>`;
      box.appendChild(d);
      d.addEventListener("toggle", () => { openWanted = d.open; });
      $("ppSubT").onchange = () => set(A, "subtext", { str: $("ppSubT").value });
      $("ppSubT").onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); $("ppSubT").blur(); } e.stopPropagation(); };
      $("ppSubF").onchange = () => set(A, "subtext font", { font: $("ppSubF").value });
      $("ppSubS").onchange = () => { const st = STYLES.find(([v]) => v === $("ppSubS").value) || STYLES[0]; set(A, "subtext style", { weight: st[2], italic: st[3] }); };
      $("ppSubZ").onchange = () => set(A, "subtext size", { size: +$("ppSubZ").value });
      $("ppSubC").onchange = () => set(A, "subtext colour", { color: $("ppSubC").value });
      bindSlider(A, "ppSubA", "subtext position", (x, v) => { x.text.sub = Object.assign(clean(x.text.sub, x.text), { start: v }); });
      bindSlider(A, "ppSubAn", "subtext angle", (x, v) => { x.text.sub = Object.assign(clean(x.text.sub, x.text), { angle: v }); });
      bindSlider(A, "ppSubTw", "subtext twist", (x, v) => { x.text.sub = Object.assign(clean(x.text.sub, x.text), { twist: v }); });
      $("ppSubL").onchange = () => set(A, "subtext align", { align: $("ppSubL").value });
      $("ppSubM").onchange = () => set(A, "subtext reads", { mode: $("ppSubM").value });
      $("ppSubG").onchange = () => set(A, "subtext gap", { gap: +$("ppSubG").value });
      $("ppSubX").onclick = () => { E.setLayer(A, "subtext off", (x) => { delete x.text.sub; }); if (E.ui.props) E.ui.props(); };
    }]);
    E.subtext = { clean, subText, set: (A, patch) => set(A, "subtext", patch) };
  }

  const api = Object.assign({ install }, pure);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PCSubText = api;
})(typeof window !== "undefined" ? window : globalThis);
