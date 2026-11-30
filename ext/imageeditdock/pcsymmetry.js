/* ext/imageeditdock/pcsymmetry.js — 🦋 PAINT SYMMETRY (3.44.0): the Brush, Pencil and Eraser paint their mirror images as
 * you paint - vertical, horizontal, both, radial (2..12 copies) or mandala (radial + mirrored). window.PCSymmetry; the
 * pure transforms are required in Node (scripts/test-ie34400.js).
 *
 * Tim: "lets start with round 1" (docs/IMAGE-EDITOR-GAP.md Round 1 item 1: Quick Compare + paint symmetry).
 * Every DAB is copied (brushes.js Stroke: o.symmetry), so the copies keep the stroke's spacing, pressure, texture and
 * the selection clip; they are part of the same stroke (one undo step). The centre is the picture's middle unless
 * moved (Symmetry ▾ ▸ Centre: X / Y in %). Only the painting tools use it - clone / heal / smudge stay single.
 *   PCSymmetry.transforms(set, x, y, angle, w, h) -> [[x, y, angle], ...] (the original first)
 *   PCSymmetry.MODES                              off | vertical | horizontal | both | radial | mandala
 *   PCSymmetry.install(E)                         E.symmetry = {button(), bind(o), forStroke(canvas), get(), set(s)}
 */
(function (root) {
  "use strict";
  const MODES = [["off", "Off"], ["vertical", "Vertical (left | right)"], ["horizontal", "Horizontal (top / bottom)"], ["both", "Both (four quarters)"],
    ["radial", "Radial"], ["mandala", "Mandala (radial + mirrored)"]];
  const clampN = (n) => Math.max(2, Math.min(12, Math.round(+n || 6)));
  /** the copies of one dab; set = {mode, n, cx, cy (0..1 of the picture)} */
  function transforms(set, x, y, angle, w, h) {
    const s = set || {}, a = angle || 0, out = [[x, y, a]];
    if (!s.mode || s.mode === "off") return out;
    const cx = (s.cx == null ? 0.5 : s.cx) * w, cy = (s.cy == null ? 0.5 : s.cy) * h, dx = x - cx, dy = y - cy;
    const mx = [cx - dx, y, Math.PI - a], my = [x, cy - dy, -a];
    if (s.mode === "vertical") out.push(mx);
    else if (s.mode === "horizontal") out.push(my);
    else if (s.mode === "both") out.push(mx, my, [cx - dx, cy - dy, a + Math.PI]);
    else {
      const n = clampN(s.n);
      for (let k = 1; k < n; k++) {
        const t = (2 * Math.PI * k) / n, c = Math.cos(t), si = Math.sin(t);
        out.push([cx + dx * c - dy * si, cy + dx * si + dy * c, a + t]);
      }
      if (s.mode === "mandala") {                       // each spoke mirrored across its own axis too
        for (let k = 0; k < n; k++) {
          const t = (2 * Math.PI * k) / n, c = Math.cos(t), si = Math.sin(t), rx = dx, ry = -dy;   // mirrored across the first axis, then turned
          out.push([cx + rx * c - ry * si, cy + rx * si + ry * c, -a + t]);
        }
      }
    }
    return out;
  }
  /** the axes to draw over the picture: [[x1, y1, x2, y2], ...] */
  function axes(set, w, h) {
    const s = set || {}; if (!s.mode || s.mode === "off") return [];
    const cx = (s.cx == null ? 0.5 : s.cx) * w, cy = (s.cy == null ? 0.5 : s.cy) * h, R = Math.hypot(w, h);
    if (s.mode === "vertical") return [[cx, 0, cx, h]];
    if (s.mode === "horizontal") return [[0, cy, w, cy]];
    if (s.mode === "both") return [[cx, 0, cx, h], [0, cy, w, cy]];
    const n = clampN(s.n), out = [];
    for (let k = 0; k < n; k++) { const t = (2 * Math.PI * k) / n - Math.PI / 2; out.push([cx, cy, cx + Math.cos(t) * R, cy + Math.sin(t) * R]); }
    return out;
  }

  function install(E) {
    const doc = E.doc || root.document, store = E.store;
    let set = { mode: "off", n: 6, cx: 0.5, cy: 0.5 };
    try { const s = JSON.parse((store && store.get("symmetry")) || "null"); if (s && s.mode) set = Object.assign(set, s); } catch (e) { /* default */ }
    const save = () => { try { store && store.set("symmetry", JSON.stringify(set)); } catch (e) { /* fine */ } };
    const on = () => set.mode && set.mode !== "off";
    function label() { const m = MODES.find((x) => x[0] === set.mode); return on() ? "🦋 " + (m ? m[1].split(" (")[0] : set.mode) + (set.mode === "radial" || set.mode === "mandala" ? " " + clampN(set.n) : "") : "🦋"; }
    function menu(btn) {
      const old = doc.getElementById("pcSymMenu"); if (old) { old.remove(); return; }
      const m = doc.createElement("div"); m.id = "pcSymMenu"; m.className = "kxpop";
      m.style.cssText = "position:fixed;z-index:10050;background:var(--pc-panel,#222);border:1px solid var(--pc-line,#444);padding:6px;font-size:12px;min-width:220px;box-shadow:0 6px 18px #0008";
      m.innerHTML = MODES.map(([k, n]) => `<label style="display:block;padding:2px 4px;cursor:pointer"><input type="radio" name="pcsym" value="${k}"${set.mode === k ? " checked" : ""}> ${n}</label>`).join("")
        + `<div style="margin-top:6px">Copies <input type="number" id="pcSymN" min="2" max="12" value="${clampN(set.n)}" style="width:48px"> (radial / mandala)</div>`
        + `<div style="margin-top:4px">Centre X <input type="number" id="pcSymX" min="0" max="100" value="${Math.round(set.cx * 100)}" style="width:48px">% Y <input type="number" id="pcSymY" min="0" max="100" value="${Math.round(set.cy * 100)}" style="width:48px">%</div>`;
      doc.body.appendChild(m);
      const r = btn.getBoundingClientRect(); m.style.left = Math.round(r.left) + "px"; m.style.top = Math.round(r.bottom + 2) + "px";
      const apply = () => {
        const pick = m.querySelector('input[name="pcsym"]:checked'); set.mode = pick ? pick.value : "off";
        set.n = clampN(m.querySelector("#pcSymN").value);
        set.cx = Math.max(0, Math.min(1, (+m.querySelector("#pcSymX").value || 0) / 100)); set.cy = Math.max(0, Math.min(1, (+m.querySelector("#pcSymY").value || 0) / 100));
        save(); btn.textContent = label(); btn.classList.toggle("on", on()); E.drawOverlay();
      };
      m.addEventListener("change", apply); m.addEventListener("input", (e) => { if (e.target.type === "number") apply(); });
      setTimeout(() => doc.addEventListener("pointerdown", function off(e) { if (!m.contains(e.target) && e.target !== btn) { m.remove(); doc.removeEventListener("pointerdown", off, true); } }, true), 0);
    }
    E.symmetry = {
      get: () => Object.assign({}, set),
      set: (s) => { set = Object.assign(set, s || {}); set.n = clampN(set.n); save(); if (E.renderOptions) E.renderOptions(); E.drawOverlay(); },
      button: () => `<span class="sep"></span><button type="button" class="ghost${on() ? " on" : ""}" id="pcSymBtn" title="Paint symmetry: the brush paints its mirror images too (vertical, horizontal, both, radial, mandala)">${label()}</button>`,
      bind: (o) => { const b = o.querySelector("#pcSymBtn"); if (b) b.onclick = (e) => { e.stopPropagation(); menu(b); }; },
      /** the Stroke's copier for a layer canvas, or null when symmetry is off */
      forStroke: (canvas) => (on() && canvas ? (x, y, a) => transforms(set, x, y, a, canvas.width, canvas.height) : null),
    };
    // the axes while a painting tool is picked
    if (E.overlayHooks) E.overlayHooks.push((g, px) => {
      const S = E.S; if (!on() || !S.w || !["paint", "erase", "pencil"].includes(S.tool)) return;
      g.lineWidth = px; g.setLineDash([6 * px, 4 * px]); g.strokeStyle = "rgba(80,190,255,.75)";
      g.beginPath(); for (const [a, b, c, d] of axes(set, S.w, S.h)) { g.moveTo(a, b); g.lineTo(c, d); } g.stroke(); g.setLineDash([]);
    });
  }

  const api = { MODES, transforms, axes, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PCSymmetry = api;
})(typeof window !== "undefined" ? window : globalThis);
