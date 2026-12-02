/* pcoutline.js — THE OUTLINE TOOL AND THE OUTLINE ON THE PROPERTY BAR (3.91.0), window.PCOutline.
 *
 * Tim (verbatim): "and the rectangle tool properties like coreldraw and the outline tool, line width, line type".
 *
 *   ✒ THE OUTLINE TOOL   a button on the tool column (above the colours) with CorelDRAW's Outline flyout: 🖋 Outline Pen…
 *                        (F12), 🎨 Outline Colour…, ⊘ No outline, then the widths Hairline, 0.5, 1, 2, 4, 8, 16, 24 pt - for
 *                        the picked vector shapes / lines (Ctrl-click in Layers) or the active one; one undo step. Right-
 *                        click (or hold) opens the flyout, a click opens it too (it is not a tool you draw with).
 *   THE PROPERTY BAR     a vector shape / line picked: its outline COLOUR (a swatch - and ⊘ no outline), an open line's
 *                        START and END ARROWHEADS, and 🖋 the Outline Pen (corners, caps, position, dashes, behind fill,
 *                        scale with object) - next to pcpropbar.js's width (px / pt / mm) and line style.
 * Pure (Node: scripts/test-ie39100.js): PRESETS_PT, ptToPx, applyWidth, isOpen.
 */
(function (root) {
  "use strict";
  const PRESETS_PT = [["hair", "Hairline", 0.25], ["0.5", "0.5 pt", 0.5], ["1", "1 pt", 1], ["2", "2 pt", 2], ["4", "4 pt", 4], ["8", "8 pt", 8], ["16", "16 pt", 16], ["24", "24 pt", 24]];
  const ptToPx = (pt, dpi) => Math.round(pt * (+dpi > 0 ? +dpi : 96) / 72 * 100) / 100;
  /** a shape's outline set to w px (0 = none) */
  function applyWidth(shape, w) { const n = Math.max(0, +w || 0); shape.strokeW = n > 0 ? n : shape.strokeW; shape.strokeOn = n > 0; if (n > 0 && !shape.stroke) shape.stroke = "#000000"; return shape; }
  /** an open line (arrowheads make sense): a vector path with no closed part, or a straight line */
  function isOpen(shape) { if (!shape) return false; if (shape.kind === "line") return true; const subs = shape.path && shape.path.subs; return !!(subs && subs.length && subs.every((q) => !q.closed)); }

  function install(E) {
    const S = E.S, D = E.D, doc = E.doc || root.document, say = E.say;
    const B = root.PCBez, kx = E.kx || doc.querySelector(".kx");
    const box = doc.getElementById("kxTools"); if (!box) return;
    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const isVec = (L) => !!(L && L.type === "shape" && L.shape && !L.shape.dim);
    const targets = () => { const p = E.picked ? E.picked().filter(isVec) : []; if (p.length) return p; const L = E.layer(); return isVec(L) ? [L] : []; };
    const dpi = () => (E.propbar && E.propbar.dpi ? E.propbar.dpi() : 96);
    /** one undo step over the picked vector layers */
    function each(label, f) {
      const Ls = targets(); if (!Ls.length) { say("✒ Outline: pick a vector shape or line first"); return false; }
      const before = E.snapStruct();
      for (const L of Ls) { f(L.shape, L); if (L.shape.kind === "path" && root.PCPath) root.PCPath.syncShape(L.shape); D.rasterize(L); }
      E.push({ t: "struct", before, after: E.snapStruct(), label }); E.refresh(); E.renderLayersPanel(); E.renderOptions();
      if (E.ui.dockers) E.ui.dockers(); if (E.propbar) { const ob = doc.getElementById("pcObjBar"); if (ob) ob.dataset.lid = ""; E.propbar.render(); }
      return Ls.length;
    }
    function width(pt) {
      const w = pt ? ptToPx(pt, dpi()) : 0;
      const n = each(pt ? "outline width" : "no outline", (s) => applyWidth(s, w));
      if (n) say(pt ? `outline: ${pt} pt (${w} px) on ${n} object(s)` : `no outline on ${n} object(s)`);
    }
    function colour(c) { const n = each("outline colour", (s) => { s.stroke = c; if (!s.strokeOn) { s.strokeOn = true; s.strokeW = s.strokeW > 0 ? s.strokeW : 1; } }); if (n) say(`outline colour ${c}`); }
    function arrow(which, a) { each(which === "start" ? "start arrowhead" : "end arrowhead", (s) => { s.line = Object.assign({}, B ? B.LINE_DEFAULT : {}, s.line || {}, { [which]: a }); if (!s.strokeOn) { s.strokeOn = true; s.strokeW = s.strokeW > 0 ? s.strokeW : 2; } }); }
    function pickColour() {
      const L = targets()[0], inp = doc.createElement("input"); inp.type = "color"; inp.value = (L && /^#[0-9a-f]{6}$/i.test(L.shape.stroke || "") && L.shape.stroke) || "#000000";
      inp.style.cssText = "position:fixed;left:-40px;top:-40px;opacity:0"; doc.body.appendChild(inp);
      inp.onchange = () => { colour(inp.value); inp.remove(); }; inp.onblur = () => setTimeout(() => inp.remove(), 300); inp.click();
    }
    const pen = () => { if (E.vline && E.vline.dlgOutline) E.vline.dlgOutline(); };

    /* ---- ✒ the Outline tool's flyout on the tool column */
    const css = doc.createElement("style");
    css.textContent = ".pcofly{position:absolute;z-index:10060;background:var(--pc-panel);border:1px solid var(--pc-line);border-radius:4px;padding:4px 0;box-shadow:0 8px 24px rgba(0,0,0,.5);min-width:170px}"
      + ".pcofly div{display:flex;align-items:center;gap:8px;padding:4px 10px;cursor:pointer;font-size:12px;color:var(--pc-text)}.pcofly div:hover{background:var(--pc-bg)}.pcofly hr{border:0;border-top:1px solid var(--pc-line);margin:3px 0}"
      + ".pcofly i{display:inline-block;width:40px;border-top:1px solid currentColor}.pcofly .k{margin-left:auto;color:var(--pc-dim);font-size:10px}"
      + ".pcobj .pcosw{width:22px;height:18px;padding:0;border:1px solid var(--pc-line);border-radius:3px;cursor:pointer}";
    doc.head.appendChild(css);
    const btn = doc.createElement("button"); btn.type = "button"; btn.className = "ghost ietool grp"; btn.id = "pcOutlineTool";
    btn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 20l3-1 11-11-2-2L5 17z"/><path d="M14 6l2 2"/><path d="M3 22h18" stroke-width="2.4"/></svg>';
    btn.title = "Outline (F12 = Outline Pen) - click: the outline's width, colour, none, the Outline Pen for the picked vector shapes / lines";
    btn.setAttribute("aria-label", "Outline");
    // 3.134.0 (Tim: "in image-editor remove outline pen from left toolbox"): the button is no longer put on the tool column -
    // the Outline Pen stays on F12, the property bar's 🖋 and the menus
    void box;
    let fly = null;
    const close = () => { if (fly) { fly.remove(); fly = null; } };
    function open() {
      close(); fly = doc.createElement("div"); fly.className = "pcofly"; fly.id = "pcOutlineFly";
      const rows = [["pen", "🖋 Outline Pen…", "F12"], ["colour", "🎨 Outline Colour…", ""], ["none", "⊘ No outline", ""], null]
        .concat(PRESETS_PT.map(([k, n, pt]) => ["w" + k, `<i style="border-top-width:${Math.max(1, Math.min(10, pt / 2))}px"></i>${esc(n)}`, ""]));
      fly.innerHTML = rows.map((r) => (r ? `<div data-o="${r[0]}">${r[1]}${r[2] ? `<span class="k">${r[2]}</span>` : ""}</div>` : "<hr>")).join("");
      fly.onclick = (e) => {
        const d = e.target.closest("[data-o]"); if (!d) return; close();
        const o = d.dataset.o;
        if (o === "pen") pen(); else if (o === "colour") pickColour(); else if (o === "none") width(0);
        else { const p = PRESETS_PT.find(([k]) => "w" + k === o); if (p) width(p[2]); }
      };
      const host = kx || doc.body, r = btn.getBoundingClientRect(), kr = host.getBoundingClientRect();
      fly.style.left = (r.right - kr.left + 2) + "px"; fly.style.top = (r.top - kr.top) + "px"; host.appendChild(fly);
    }
    btn.onclick = (e) => { e.stopPropagation(); if (fly) close(); else open(); };
    btn.oncontextmenu = (e) => { e.preventDefault(); open(); };
    doc.addEventListener("pointerdown", (e) => { if (fly && !fly.contains(e.target) && e.target !== btn && !btn.contains(e.target)) close(); });

    /* ---- the property bar: colour, arrowheads, the pen */
    if (E.propbar && E.propbar.extras) E.propbar.extras.push((L, ob) => {
      if (!isVec(L)) return;
      const s = L.shape, ln = Object.assign({}, B ? B.LINE_DEFAULT : {}, s.line || {}), arrows = (B && B.ARROWS) || [["none", "None"]];
      const span = doc.createElement("span"); span.style.cssText = "display:inline-flex;align-items:center;gap:3px";
      let h = `<input type="color" class="pcosw" id="pbOC" title="Outline colour" value="${/^#[0-9a-f]{6}$/i.test(s.stroke || "") ? s.stroke : "#000000"}">`
        + `<button type="button" class="ghost kxsm${s.strokeOn ? "" : " on"}" id="pbON" title="No outline">⊘</button>`;
      if (isOpen(s)) {
        const sel = (id, v, t) => `<select id="${id}" title="${t}" style="max-width:86px">${arrows.map(([k, n]) => `<option value="${k}"${v === k ? " selected" : ""}>${esc(n)}</option>`).join("")}</select>`;
        h += sel("pbAS", ln.start, "Start arrowhead") + sel("pbAE", ln.end, "End arrowhead");
      }
      h += `<button type="button" class="ghost kxsm" id="pbPen" title="Outline Pen (F12): colour, width, style, corners, caps, position, arrowheads, behind fill, scale with object">🖋</button>`;
      span.innerHTML = h;
      const ls = ob.querySelector("#pbLS"); if (ls && ls.nextSibling) ob.insertBefore(span, ls.nextSibling); else ob.appendChild(span);
      const q = (id) => span.querySelector("#" + id);
      q("pbOC").onchange = (e) => colour(e.target.value);
      q("pbON").onclick = () => width(0);
      if (q("pbAS")) { q("pbAS").onchange = (e) => arrow("start", e.target.value); q("pbAE").onchange = (e) => arrow("end", e.target.value); }
      q("pbPen").onclick = pen;
    });
    E.outline = { width, colour, arrow, open, close, targets };
  }

  const api = { PRESETS_PT, ptToPx, applyWidth, isOpen, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.document) root.PCOutline = api;
})(typeof window !== "undefined" ? window : globalThis);
