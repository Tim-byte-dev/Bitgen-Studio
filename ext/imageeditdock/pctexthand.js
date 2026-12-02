/* pctexthand.js — TEXT BY HAND: letter nodes with the Shape tool, spacing handles, drop caps and lists (3.96.0),
 * window.PCTextHand.
 *
 * Tim (verbatim): "great lets go next... big day today" - docs/CORELDRAW-GAP.md Round A item 6 (the last of the round).
 *
 *   THE SHAPE TOOL (F10) ON A TEXT: every letter shows a node at its foot. Click a node (Shift = more, or drag a box round
 *     several) and drag - those letters move on their own (sideways = dx, up / down = baseline shift), the rest of the
 *     text stays. The bar: the picked letters' ↔ shift, ↕ baseline, ∠ angle (turned on their spot), ⟲ back to their
 *     places. The two spacing handles: ⇔ at the bottom right drags the letter spacing (tracking) wider / tighter, ⇕ at
 *     the bottom left drags the line spacing (leading). One undo step per drag; a turned text works too.
 *     (pcruns.js draws the per-letter dx / rot; its charBoxes give the nodes.)
 *   THE PROPERTY BAR on a text: ¶ Drop cap (0 / 2 - 6 lines - paragraph text) and the List (none, • bullets, – dashes,
 *     ✓ ticks, ➤ arrows, 1. numbers, a. letters) with its indent.
 *   (Text on a path: the path's Distance from the letters is in its properties - pconpath.js, path.lift.)
 * Pure (Node: scripts/test-ie39600.js): within, shiftRuns2, spacingFrom.
 */
(function (root) {
  "use strict";
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const r2 = (v) => Math.round(v * 100) / 100;
  /** letter boxes inside a rectangle (x0..x1, y0..y1 - picture px) - the indices */
  function within(boxes, x0, y0, x1, y1) { const a = Math.min(x0, x1), b = Math.max(x0, x1), c = Math.min(y0, y1), d = Math.max(y0, y1); return boxes.filter((q) => q.px >= a && q.px <= b && q.py >= c && q.py <= d).map((q) => q.i); }
  /** the runs with letters `idx` shifted by (ddx, ddy) and / or turned to rot - from their own values in `t` (one per letter) */
  function shiftRuns2(R, t, idx, ddx, ddy, rot) {
    let runs = t.runs || [];
    const len = String(t.str || "").length;
    for (const i of idx) {
      const st = R.styleAt(t, i), p = {};
      if (ddx || ddy) { p.dx = r2((+st.dx || 0) + ddx); p.baseline = r2((+st.baseline || 0) - ddy); }
      if (rot != null) p.rot = r2(rot);
      for (const k of Object.keys(p)) if (!p[k]) p[k] = null;      // 0 = back to the layer's (no range for it)
      runs = R.applyRun(runs, i, i + 1, p, len, t);
    }
    return runs;
  }
  /** tracking (1/1000 em) / leading from a handle's drag: tracking by dx over the letters of the longest line, leading by dy
   *  over the lines */
  function spacingFrom(kind, t, d, letters, lines) {
    const em = Math.max(1, +t.size || 48);
    if (kind === "track") return Math.round((+t.tracking || 0) + d / Math.max(1, letters - 1) / em * 1000);
    return Math.round(clamp((+t.leading || 1.2) + d / Math.max(1, lines - 1 || 1) / em, 0.5, 5) * 100) / 100;
  }

  function install(E) {
    const S = E.S, D = E.D, doc = E.doc || root.document, say = E.say, R = root.PCRuns, T = E.tools && E.tools.shapetool;
    if (!R || !T || !D) return;
    const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const isText = (L) => !!(L && L.type === "text" && L.text);
    const handOk = (t) => !t.fx && !(root.PCType && root.PCType.pctextOnly && root.PCType.pctextOnly(t));
    let sel = new Set(), dr = null;
    const ctxOf = (L) => L.canvas.getContext("2d");
    /** the letters' nodes in picture px (the text's turn / skew applied): [{i, px, py, ...charBox}] + the spacing handles */
    function nodes(L) {
      const t = L.text, g = ctxOf(L), bs = R.charBoxes(t, g), M = D.textMat ? D.textMat(t) : null;
      const b = D.textBox0 ? D.textBox0(t, g) : null, cx = b ? b.x + b.w / 2 : 0, cy = b ? b.y + b.h / 2 : 0;
      const fw = (x, y) => (M ? [cx + M[0] * (x - cx) + M[2] * (y - cy), cy + M[1] * (x - cx) + M[3] * (y - cy)] : [x, y]);
      const out = bs.map((q) => { const st = R.styleAt(t, q.i), [px, py] = fw(q.x + (+st.dx || 0), q.base - (+st.baseline || 0)); return Object.assign({}, q, { px, py }); });
      let hT = null, hL = null;
      if (b) { const [tx, ty] = fw(b.x + b.w + 10, b.y + b.h + 8), [lx, ly] = fw(b.x - 10, b.y + b.h + 8); hT = { x: tx, y: ty }; hL = { x: lx, y: ly }; }
      return { list: out, hT, hL, M, letters: Math.max(...String(t.str || "").split("\n").map((l) => l.length), 1), lines: String(t.str || "").split("\n").length };
    }
    /** a drag in picture px as the text's own (unturned) direction */
    const unturn = (M, dx, dy) => { if (!M) return [dx, dy]; const det = M[0] * M[3] - M[1] * M[2] || 1; return [(M[3] * dx - M[2] * dy) / det, (-M[1] * dx + M[0] * dy) / det]; };
    const R0 = () => 7 / (S.zoom || 1);
    const pickedVals = (L) => { const i = [...sel][0]; if (i == null) return null; const st = R.styleAt(L.text, i); return { dx: +st.dx || 0, base: +st.baseline || 0, rot: +st.rot || 0, size: +st.size || +L.text.size || 0 }; };   // 3.112.0: + size

    /* ---- the Shape tool on a text */
    const d0 = T.down, m0 = T.move, u0 = T.up, o0 = T.options, b0 = T.bindOptions, k0 = T.key, l0 = T.leave;
    T.down = function (e, fx, fy) {
      const L = E.layer();
      if (!isText(L)) return d0.apply(this, arguments);
      if (!handOk(L.text)) { say("Shape tool: a text on a path, vertical, warped or with a text effect keeps its letters together - take it off first"); return false; }
      const N = nodes(L), r = R0();
      if (N.hT && Math.hypot(fx - N.hT.x, fy - N.hT.y) <= r * 1.4) { dr = { L, kind: "track", x0: fx, y0: fy, N }; return; }
      if (N.hL && Math.hypot(fx - N.hL.x, fy - N.hL.y) <= r * 1.4) { dr = { L, kind: "lead", x0: fx, y0: fy, N }; return; }
      const hit = N.list.find((q) => Math.hypot(fx - q.px, fy - q.py) <= r);
      if (hit) {
        if (e.shiftKey) { if (sel.has(hit.i)) sel.delete(hit.i); else sel.add(hit.i); } else if (!sel.has(hit.i)) sel = new Set([hit.i]);
        dr = { L, kind: "letters", x0: fx, y0: fy, t: JSON.parse(JSON.stringify(L.text)), idx: [...sel], M: N.M };
        E.renderOptions(); E.drawOverlay(); return;
      }
      const b = D.textBox0(L.text, ctxOf(L));
      if (b && fx >= b.x - 20 && fx <= b.x + b.w + 20 && fy >= b.y - 20 && fy <= b.y + b.h + 20) { dr = { L, kind: "box", x0: fx, y0: fy, x1: fx, y1: fy, add: e.shiftKey, N }; return; }
      sel.clear(); E.renderOptions(); E.drawOverlay();
      return d0.apply(this, arguments);                    // another object under the pointer: the Shape tool's own pick
    };
    T.move = function (e, fx, fy) {
      if (!dr) return m0.apply(this, arguments);
      const d = dr;
      if (d.kind === "box") { d.x1 = fx; d.y1 = fy; E.drawOverlay(); return; }
      let [dx, dy] = unturn(d.kind === "letters" ? d.M : d.N.M, fx - d.x0, fy - d.y0);
      if (d.kind === "letters") {
        if (e.ctrlKey || e.metaKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
        d.moved = d.moved || Math.hypot(dx, dy) > 0.5;
        E.liveSet(d.L, (x) => { const runs = shiftRuns2(R, d.t, d.idx, dx, dy, null); x.text.runs = runs; if (!runs.length) delete x.text.runs; });
      } else if (d.kind === "track") { d.moved = true; E.liveSet(d.L, (x) => { x.text.tracking = spacingFrom("track", d.N.t0 || (d.N.t0 = JSON.parse(JSON.stringify(d.L.text))), dx, d.N.letters, d.N.lines); }); }
      else { d.moved = true; E.liveSet(d.L, (x) => { x.text.leading = spacingFrom("lead", d.N.t0 || (d.N.t0 = JSON.parse(JSON.stringify(d.L.text))), dy, d.N.letters, d.N.lines); }); }
      E.drawOverlay();
    };
    T.up = function () {
      const d = dr; dr = null; if (!d) return u0.apply(this, arguments);
      if (d.kind === "box") {
        const ids = within(d.N.list, d.x0, d.y0, d.x1, d.y1); if (!d.add) sel = new Set(); ids.forEach((i) => sel.add(i));
        E.renderOptions(); E.drawOverlay(); say(sel.size ? `${sel.size} letter(s) picked - drag one of their nodes; the bar turns them` : "no letters picked"); return;
      }
      if (!d.moved) { E.drawOverlay(); return; }
      E.commitLive(d.kind === "letters" ? "move letters" : d.kind === "track" ? "letter spacing" : "line spacing");
      E.renderOptions(); E.drawOverlay();
      if (d.kind === "track") say(`letter spacing ${d.L.text.tracking || 0} (1/1000 em) - the ⇔ handle`);
      else if (d.kind === "lead") say(`line spacing × ${d.L.text.leading} - the ⇕ handle`);
    };
    T.key = function (ev) {
      const L = E.layer();
      if (isText(L) && sel.size && /^Arrow/.test(ev.key)) {
        const n = ev.shiftKey ? 10 : 1, dx = ev.key === "ArrowLeft" ? -n : ev.key === "ArrowRight" ? n : 0, dy = ev.key === "ArrowUp" ? -n : ev.key === "ArrowDown" ? n : 0;
        E.setLayer(L, "nudge letters", (x) => { const runs = shiftRuns2(R, x.text, [...sel], dx, dy, null); x.text.runs = runs; if (!runs.length) delete x.text.runs; }); E.drawOverlay(); E.renderOptions(); return true;
      }
      if (isText(L) && ev.key === "Escape" && (sel.size || dr)) { if (dr && dr.moved) E.cancelLive(); dr = null; sel.clear(); E.drawOverlay(); E.renderOptions(); return true; }
      return k0 ? k0.apply(this, arguments) : false;
    };
    T.leave = function () { if (dr) { if (dr.moved) E.cancelLive(); dr = null; } return l0 ? l0.apply(this, arguments) : undefined; };
    T.options = function () {
      const L = E.layer(); if (!isText(L)) return o0.apply(this, arguments);
      const v = pickedVals(L);
      return `<span style="color:var(--pc-dim)">${sel.size ? `${sel.size} letter(s)` : "Click a letter's node (Shift = more, or drag a box) and drag it; ⇔ / ⇕ = letter / line spacing"}</span><span class="sep"></span>`
        + (v ? `<label title="The picked letters moved sideways (px)">↔ <input type="number" id="thDx" value="${r2(v.dx)}" style="width:52px"></label><label title="Baseline shift (px, + = up)">↕ <input type="number" id="thBl" value="${r2(v.base)}" style="width:52px"></label>`
          + `<label title="The picked letters turned on their spot (°)">∠ <input type="number" id="thRot" value="${r2(v.rot)}" style="width:52px"></label><label title="The picked letters' own size (3.112.0) - the rest of the text keeps its size">A <input type="number" id="thSz" min="1" max="2000" value="${r2(v.size)}" style="width:52px"></label><button type="button" class="ghost" id="thReset" title="The picked letters back to their places (straight)">⟲</button>` : "")
        + `<span class="sep"></span><button type="button" class="ghost" id="thAll" title="Every letter back to its place (no shifts - baseline shifts too - no turns)">⟲ All letters</button>`;
    };
    T.bindOptions = function (o) {
      const L = E.layer(); if (!isText(L)) return b0.apply(this, arguments);
      const q = (id) => o.querySelector("#" + id);
      const setAll = (label, f) => { E.setLayer(L, label, (x) => { let runs = x.text.runs || []; const len = String(x.text.str || "").length; for (const i of sel) runs = R.applyRun(runs, i, i + 1, f(R.styleAt(x.text, i)), len, x.text); x.text.runs = runs; if (!runs.length) delete x.text.runs; }); E.drawOverlay(); E.renderOptions(); };
      o.querySelectorAll("input").forEach((x) => x.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") x.dispatchEvent(new Event("change")); }));
      if (q("thDx")) q("thDx").onchange = (e) => setAll("letters ↔", () => ({ dx: +e.target.value || null }));
      if (q("thBl")) q("thBl").onchange = (e) => setAll("letters ↕", () => ({ baseline: +e.target.value || null }));
      if (q("thRot")) q("thRot").onchange = (e) => setAll("turn letters", () => ({ rot: +e.target.value || null }));
      if (q("thSz")) q("thSz").onchange = (e) => { const v = Math.max(1, Math.min(2000, +e.target.value || 0)); setAll("letter size", () => ({ size: v === +L.text.size ? null : v })); };   // 3.112.0: a letter's own size
      if (q("thReset")) q("thReset").onclick = () => setAll("letters back", () => ({ dx: null, baseline: null, rot: null }));
      q("thAll").onclick = () => { E.setLayer(L, "all letters back", (x) => { const len = String(x.text.str || "").length; x.text.runs = R.applyRun(x.text.runs || [], 0, len, { dx: null, rot: null, baseline: null }, len, x.text); if (!x.text.runs.length) delete x.text.runs; }); E.drawOverlay(); };
    };
    (E.overlayHooks = E.overlayHooks || []).push((g, px) => {
      if (S.tool !== "shapetool") return;
      const L = S.w ? E.layer() : null; if (!isText(L) || !handOk(L.text)) return;
      const N = nodes(L);
      g.save();
      for (const q of N.list) { const on = sel.has(q.i), r = (on ? 4 : 3) * px; g.fillStyle = on ? "#2680eb" : "#fff"; g.fillRect(q.px - r, q.py - r, 2 * r, 2 * r); g.strokeStyle = on ? "#fff" : "#2680eb"; g.lineWidth = px; g.strokeRect(q.px - r, q.py - r, 2 * r, 2 * r); }
      g.font = `${14 * px}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
      for (const [h, ch] of [[N.hT, "⇔"], [N.hL, "⇕"]]) { if (!h) continue; g.fillStyle = "#fff"; g.strokeStyle = "#2680eb"; g.beginPath(); g.arc(h.x, h.y, 8 * px, 0, Math.PI * 2); g.fill(); g.stroke(); g.fillStyle = "#2680eb"; g.fillText(ch, h.x, h.y + px); }
      if (dr && dr.kind === "box") { g.setLineDash([4 * px, 3 * px]); g.strokeStyle = "#2680eb"; g.strokeRect(Math.min(dr.x0, dr.x1), Math.min(dr.y0, dr.y1), Math.abs(dr.x1 - dr.x0), Math.abs(dr.y1 - dr.y0)); }
      g.restore();
    });
    // a different layer / tool: the letter pick goes
    const sa = E.setActive; if (typeof sa === "function") E.setActive = function () { sel.clear(); return sa.apply(this, arguments); };

    /* ---- the property bar: drop cap + list (a text layer) */
    if (E.propbar && E.propbar.extras) E.propbar.extras.push((L, ob) => {
      if (!isText(L) || !handOk(L.text)) return;
      const t = L.text, para = !!(t.box && t.box.w > 0), lk = (t.list && t.list.kind) || "none", dl = t.dropcap && +t.dropcap.lines >= 2 ? +t.dropcap.lines : 0;
      const span = doc.createElement("span"); span.style.cssText = "display:inline-flex;align-items:center;gap:3px"; span.id = "pcTextHandBar";
      span.innerHTML = `<span class="sep"></span><label title="${para ? "Drop cap: the first letter as tall as this many lines (0 = none)" : "A drop cap needs paragraph text (drag a box with the Type tool)"}">¶ Drop cap <select id="thDrop"${para ? "" : " disabled"}>${[0, 2, 3, 4, 5, 6].map((n) => `<option value="${n}"${dl === n ? " selected" : ""}>${n ? n + " lines" : "none"}</option>`).join("")}</select></label>`
        + `<label title="A mark before each paragraph (the wrapped lines hang under the words)">List <select id="thList">${R.LISTS.map(([k, n]) => `<option value="${k}"${lk === k ? " selected" : ""}>${esc(n)}</option>`).join("")}</select></label>`
        + (lk !== "none" ? `<label title="How far the words sit from the mark (px)">⇥ <input type="number" id="thInd" min="0" max="1000" value="${Math.round(t.list.indent != null ? t.list.indent : (+t.size || 48) * 1.3)}" style="width:50px"></label>` : "");
      ob.appendChild(span);
      const q = (id) => span.querySelector("#" + id);
      span.querySelectorAll("input").forEach((x) => x.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") x.dispatchEvent(new Event("change")); }));
      q("thDrop").onchange = (e) => { const n = +e.target.value; E.setLayer(L, n ? `drop cap ${n} lines` : "no drop cap", (x) => { if (n) x.text.dropcap = Object.assign({}, x.text.dropcap || {}, { lines: n }); else delete x.text.dropcap; }); };
      q("thList").onchange = (e) => { const k = e.target.value; E.setLayer(L, k === "none" ? "no list" : "list", (x) => { if (k === "none") delete x.text.list; else x.text.list = Object.assign({}, x.text.list || {}, { kind: k }); }); ob.dataset.lid = ""; E.propbar.render(); };
      if (q("thInd")) q("thInd").onchange = (e) => { E.setLayer(L, "list indent", (x) => { x.text.list = Object.assign({}, x.text.list, { indent: Math.max(0, +e.target.value || 0) }); }); };
    });
    E.textHand = { nodes, select: (ids) => { sel = new Set(ids); E.drawOverlay(); E.renderOptions(); }, picked: () => [...sel] };
  }

  const api = { within, shiftRuns2, spacingFrom, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.document) root.PCTextHand = api;
})(typeof window !== "undefined" ? window : globalThis);
