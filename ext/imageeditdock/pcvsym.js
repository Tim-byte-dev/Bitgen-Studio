/* pcvsym.js — VECTOR SYMMETRY: live mirrored copies of a shape, a line or a text (3.94.0), window.PCVSym.
 *
 * Tim (verbatim): "great stuff, lets do next" - docs/CORELDRAW-GAP.md Round A item 4 (CorelDRAW's Symmetry drawing mode).
 *
 *   L.sym = {on, n (symmetry lines 1..12), angle (° - 90 = an upright line), cx, cy (the centre, picture px)}: the layer is
 *   drawn with its mirror copies - the dihedral set of n lines: n turns of 360 / n and n mirrors (n = 1: one mirror). The
 *   layer itself stays the one you edit (its nodes with the Shape tool, its words, its fill and outline …) - the copies follow
 *   at once (pcdoc.rasterize calls replicate). Moving / scaling / turning the layer takes its centre along.
 *   - Layer ▸ Symmetry: Create New Symmetry (the picked shape / line / text, the centre at its middle), Finish (the copies
 *     become layers of their own), Remove.
 *   - SYMMETRY DRAWING MODE (Layer ▸ Symmetry: Drawing Mode, or ⧓ on the curve / shape tools' bar): every new shape, line or
 *     text drawn while it is on is symmetric round the picture's middle (or the centre you last set).
 *   - On the canvas, a symmetric layer shows its lines (dashed), its centre ⊕ and a turn handle ◆ - drag them; the property
 *     bar: Lines, Angle, ⊙ centre on the object, ✔ Finish, ✕ Remove.
 * Pure (Node: scripts/test-ie39400.js): clean, matrices, apply, lineEnds.
 */
(function (root) {
  "use strict";
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const num = (v, d) => (v == null || v === "" || isNaN(+v) ? d : +v);
  function clean(s) { const t = s || {}; return { on: t.on !== false, n: clamp(Math.round(num(t.n, 1)), 1, 12), angle: ((num(t.angle, 90) % 360) + 360) % 360, cx: num(t.cx, 0), cy: num(t.cy, 0) }; }
  /** about the centre: [a, b, c, d, e, f] (canvas order) */
  const about = (a, b, c, d, cx, cy) => [a, b, c, d, cx - (a * cx + c * cy), cy - (b * cx + d * cy)];
  /** every copy's matrix - the dihedral set without the layer itself: n - 1 turns and n mirrors */
  function matrices(sym) {
    const s = clean(sym), out = [], phi = s.angle * Math.PI / 180;
    for (let k = 1; k < s.n; k++) { const a = k * 2 * Math.PI / s.n, c = Math.cos(a), si = Math.sin(a); out.push(about(c, si, -si, c, s.cx, s.cy)); }
    for (let k = 0; k < s.n; k++) {                       // a mirror in the line at phi + k·π/n (y down: the line's angle measured as the canvas draws it)
      const t = 2 * (phi + k * Math.PI / s.n), c = Math.cos(t), si = Math.sin(t);
      out.push(about(c, si, si, -c, s.cx, s.cy));
    }
    return out;
  }
  const apply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  /** the symmetry lines across the picture (for the overlay): [[x0, y0, x1, y1] …] */
  function lineEnds(sym, R) {
    const s = clean(sym), out = [], r = R || 1e4;
    for (let k = 0; k < s.n; k++) { const a = s.angle * Math.PI / 180 + k * Math.PI / s.n, dx = Math.cos(a) * r, dy = Math.sin(a) * r; out.push([s.cx - dx, s.cy - dy, s.cx + dx, s.cy + dy]); }
    return out;
  }
  /** the layer's canvas with its copies drawn in (pcdoc.rasterize, after the layer is painted) */
  function replicate(L, c) {
    const s = L && L.sym; if (!s || s.on === false || !c || !c.getContext) return;
    const doc = root.document; if (!doc) return;
    const t = doc.createElement("canvas"); t.width = c.width; t.height = c.height; t.getContext("2d").drawImage(c, 0, 0);
    const g = c.getContext("2d");
    for (const m of matrices(s)) { g.save(); g.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]); g.drawImage(t, 0, 0); g.restore(); }
  }

  const DRAW_TOOLS = ["bezier", "freehand", "line2", "polyline", "curve3", "bspline", "cpen", "cmedia", "crect", "crect3", "cellipse", "cellipse3", "cpolygon", "cstar", "ccstar", "cspiral", "cgraph", "ccommon", "shape", "customshape", "type", "vtype"];
  function install(E) {
    const S = E.S, D = E.D, doc = E.doc || root.document, say = E.say, store = E.store;
    const st = Object.assign({ mode: false, n: 1, angle: 90, cx: null, cy: null }, store.get("vsym", {}));
    st.mode = false;                                       // the mode starts off with each session
    const keep = () => store.set("vsym", { n: st.n, angle: st.angle });
    const symOf = (L) => (L && L.sym && L.sym.on !== false ? clean(L.sym) : null);
    const can = (L) => !!(L && ((L.type === "shape" && L.shape && !L.shape.dim) || (L.type === "text" && L.text)));
    /** the middle of what the layer draws itself (its copies left out) */
    function middleOf(L) {
      const s = L.sym; L.sym = null; D.rasterize(L);
      let b = null; try { b = E.dockers ? E.dockers.boxOf(L) : null; } catch (e) { b = null; }
      L.sym = s; D.rasterize(L);
      return b && b.w > 0 ? { x: b.x + b.w / 2, y: b.y + b.h / 2 } : { x: S.w / 2, y: S.h / 2 };
    }
    function create(L) {
      L = L || E.layer(); if (!can(L)) return say("Symmetry: pick a vector shape, a line or a text first");
      if (symOf(L)) return say(`${L.name} is symmetric already - Lines and Angle are on the property bar`);
      const m = middleOf(L);
      E.setLayer(L, "create symmetry", (x) => { x.sym = { on: true, n: st.n, angle: st.angle, cx: Math.round(m.x * 100) / 100, cy: Math.round(m.y * 100) / 100 }; });
      E.drawOverlay(); say(`${L.name}: symmetric (${st.n} line${st.n > 1 ? "s" : ""}) - edit it and the copies follow; drag ⊕ / ◆ on the canvas`);
    }
    function set(patch, label) { const L = E.layer(); if (!symOf(L)) return; E.setLayer(L, label || "symmetry", (x) => { x.sym = Object.assign(clean(x.sym), patch); }); E.drawOverlay(); }
    function remove() { const L = E.layer(); if (!symOf(L)) return; E.setLayer(L, "remove symmetry", (x) => { delete x.sym; }); E.drawOverlay(); say(`${L.name}: symmetry removed (the copies are gone, the layer stays)`); }
    /** ✔ Finish: each copy a layer of its own (the matrix put on a clone), the original without symmetry - one undo step */
    function finish() {
      const L = E.layer(), s = symOf(L); if (!s) return;
      const before = E.snapStruct(), list = [], ms = matrices(s), made = [];
      delete L.sym; D.rasterize(L);
      ms.forEach((m, k) => {
        const c = E.makeLayer(`${L.name} ${k + 2}`, S.w, S.h, L.type);
        for (const key of ["opacity", "fillOpacity", "blend", "label"]) c[key] = L[key];
        for (const key of ["styles", "transp", "text", "shape", "locks"]) if (L[key] != null) c[key] = D.clone(L[key]);
        delete c.sym; D.rasterize(c);
        E.dockers.xformLayer(c, m, list); made.push(c);
      });
      const i = S.layers.indexOf(L); S.layers.splice(i + 1, 0, ...made);
      list.push({ t: "struct", before, after: E.snapStruct() });
      E.push({ t: "multi", list, label: "finish symmetry" }); E.refresh(); E.renderLayersPanel(); E.drawOverlay();
      say(`${L.name}: symmetry finished - ${made.length} cop${made.length > 1 ? "ies" : "y"} as layers of their own`);
    }
    function setMode(on) {
      st.mode = on == null ? !st.mode : !!on;
      E.renderOptions(); E.drawOverlay();
      say(st.mode ? `Symmetry drawing mode ON - new shapes, lines and texts are drawn with ${st.n} symmetry line${st.n > 1 ? "s" : ""} round ${st.cx == null ? "the picture's middle" : "the centre set"}` : "Symmetry drawing mode off");
    }
    // new shapes / lines / texts drawn in the mode are born symmetric (E.makeLayer - the creating step records it)
    const mk = E.makeLayer;
    E.makeLayer = function (name, w, h, type) {
      const L = mk.apply(this, arguments);
      if (st.mode && (type === "shape" || type === "text") && DRAW_TOOLS.includes(S.tool)) L.sym = { on: true, n: st.n, angle: st.angle, cx: st.cx == null ? S.w / 2 : st.cx, cy: st.cy == null ? S.h / 2 : st.cy };
      return L;
    };
    // moves / transforms take the centre along
    const sv = E.shiftVmask;
    E.shiftVmask = function (L, dx, dy) { if (L && L.sym && (dx || dy)) { L.sym = Object.assign({}, L.sym, { cx: (+L.sym.cx || 0) + dx, cy: (+L.sym.cy || 0) + dy }); D.rasterize(L); } return sv ? sv.apply(this, arguments) : undefined; };
    if (E.dockers && E.dockers.xformLayer) {
      const xf = E.dockers.xformLayer;
      E.dockers.xformLayer = function (L, m, list) {
        const all = [L].concat(L && L.type === "group" && D.descendants ? D.descendants(S.layers, L.id) : []);
        for (const x of all) if (x && x.sym && !(Math.abs(m[0] - 1) < 1e-9 && Math.abs(m[3] - 1) < 1e-9 && Math.abs(m[1]) < 1e-9 && Math.abs(m[2]) < 1e-9)) { const p = apply(m, +x.sym.cx || 0, +x.sym.cy || 0); x.sym = Object.assign({}, x.sym, { cx: p[0], cy: p[1] }); }
        return xf.apply(this, arguments);
      };
    }

    /* ---- the menu + the curve / shape tools' bar */
    const C = (id, label, fn, en, after) => E.ui.addCmd(id, label, "", fn, { enabled: en }, ["Layer", after]);
    C("layer.vsym.new", "Symmetry: ⧓ Create New Symmetry", () => create(), () => !!S.w && can(E.layer()) && !symOf(E.layer()), "type.matchfont");
    C("layer.vsym.finish", "Symmetry: ✔ Finish (Copies as Layers)", () => finish(), () => !!S.w && !!symOf(E.layer()), "layer.vsym.new");
    C("layer.vsym.remove", "Symmetry: ✕ Remove", () => remove(), () => !!S.w && !!symOf(E.layer()), "layer.vsym.finish");
    C("layer.vsym.mode", "Symmetry: Drawing Mode (on / off)", () => setMode(), () => !!S.w, "layer.vsym.remove");
    if (E.vline && E.vline.lineBar) {
      const lb = E.vline.lineBar, bl = E.vline.bindLineBar;
      E.vline.lineBar = function () { return `<button type="button" class="ghost kxsm${st.mode ? " on" : ""}" id="pcVsymMode" title="Symmetry drawing mode: what you draw now gets its mirror copies (${st.n} line${st.n > 1 ? "s" : ""} at ${st.angle}°)">⧓</button>` + (st.mode ? `<label title="Symmetry lines for the drawing mode">Lines <input type="number" id="pcVsymN" min="1" max="12" value="${st.n}" style="width:40px"></label>` : "") + lb.apply(this, arguments); };
      E.vline.bindLineBar = function (o) {
        const b = o.querySelector("#pcVsymMode"); if (b) b.onclick = () => setMode();
        const n = o.querySelector("#pcVsymN"); if (n) { n.addEventListener("keydown", (e) => e.stopPropagation()); n.onchange = () => { st.n = clamp(Math.round(+n.value || 1), 1, 12); keep(); }; }
        return bl.apply(this, arguments);
      };
    }
    /* ---- the property bar: Lines, Angle, ⊙, ✔, ✕ */
    if (E.propbar && E.propbar.extras) E.propbar.extras.push((L, ob) => {
      const s = symOf(L); if (!s) return;
      const span = doc.createElement("span"); span.style.cssText = "display:inline-flex;align-items:center;gap:3px"; span.id = "pcVsymBar";
      span.innerHTML = `<span class="sep"></span><span class="tn" title="This layer is symmetric">⧓</span><label title="Symmetry lines (1 = one mirror)">Lines <input type="number" id="pcVsN" min="1" max="12" value="${s.n}" style="width:40px"></label>`
        + `<label title="The first line's angle (° - 90 = upright)">∠ <input type="number" id="pcVsA" min="0" max="359" value="${Math.round(s.angle * 10) / 10}" style="width:48px"></label>`
        + `<button type="button" class="ghost kxsm" id="pcVsC" title="The centre on the object's middle">⊙</button><button type="button" class="ghost kxsm" id="pcVsF" title="Finish: the copies become layers of their own">✔</button><button type="button" class="ghost kxsm" id="pcVsX" title="Remove the symmetry">✕</button>`;
      ob.appendChild(span);
      const q = (id) => span.querySelector("#" + id);
      span.querySelectorAll("input").forEach((x) => x.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") x.dispatchEvent(new Event("change")); }));
      q("pcVsN").onchange = (e) => { st.n = clamp(Math.round(+e.target.value || 1), 1, 12); keep(); set({ n: st.n }, "symmetry lines"); };
      q("pcVsA").onchange = (e) => { st.angle = ((+e.target.value || 0) % 360 + 360) % 360; keep(); set({ angle: st.angle }, "symmetry angle"); };
      q("pcVsC").onclick = () => { const m = middleOf(L); set({ cx: m.x, cy: m.y }, "symmetry centre"); };
      q("pcVsF").onclick = () => finish(); q("pcVsX").onclick = () => remove();
    });

    /* ---- the canvas: the lines, ⊕ the centre, ◆ the turn handle - dragged (before any tool sees the press) */
    const R = () => 70 / (S.zoom || 1);
    const knob = (s) => { const a = s.angle * Math.PI / 180; return { x: s.cx + Math.cos(a) * R(), y: s.cy + Math.sin(a) * R() }; };
    (E.overlayHooks = E.overlayHooks || []).push((g, px) => {
      const L = S.w ? E.layer() : null, s = symOf(L) || (st.mode ? clean({ n: st.n, angle: st.angle, cx: st.cx == null ? S.w / 2 : st.cx, cy: st.cy == null ? S.h / 2 : st.cy }) : null);
      if (!s) return;
      g.save(); g.strokeStyle = "#d946ef"; g.lineWidth = px; g.setLineDash([6 * px, 4 * px]);
      for (const [x0, y0, x1, y1] of lineEnds(s, Math.hypot(S.w, S.h))) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
      g.setLineDash([]);
      if (symOf(L)) {
        const k = knob(s);
        g.beginPath(); g.arc(s.cx, s.cy, 6 * px, 0, Math.PI * 2); g.fillStyle = "#fff"; g.fill(); g.stroke();
        g.beginPath(); g.moveTo(s.cx - 4 * px, s.cy); g.lineTo(s.cx + 4 * px, s.cy); g.moveTo(s.cx, s.cy - 4 * px); g.lineTo(s.cx, s.cy + 4 * px); g.stroke();
        const r = 5 * px; g.beginPath(); g.moveTo(k.x, k.y - r); g.lineTo(k.x + r, k.y); g.lineTo(k.x, k.y + r); g.lineTo(k.x - r, k.y); g.closePath(); g.fillStyle = "#d946ef"; g.fill(); g.strokeStyle = "#fff"; g.stroke();
      }
      g.restore();
    });
    let drag = null;
    const stage = E.stage;
    const picPt = (e) => { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left - S.panX) / S.zoom, y: (e.clientY - r.top - S.panY) / S.zoom }; };
    doc.addEventListener("pointerdown", (e) => {
      if (!stage || e.button !== 0 || !stage.contains(e.target)) return;
      const L = S.w ? E.layer() : null, s = symOf(L); if (!s) return;
      const p = picPt(e), k = knob(s), hit = 9 / (S.zoom || 1);
      const part = Math.hypot(p.x - s.cx, p.y - s.cy) <= hit ? "c" : Math.hypot(p.x - k.x, p.y - k.y) <= hit ? "a" : null;
      if (!part) return;
      e.preventDefault(); e.stopImmediatePropagation();
      drag = { L, part, moved: false };
    }, true);
    doc.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const p = picPt(e); drag.moved = true;
      E.liveSet(drag.L, (x) => {
        const s = clean(x.sym);
        if (drag.part === "c") { s.cx = Math.round(p.x * 100) / 100; s.cy = Math.round(p.y * 100) / 100; }
        else { let a = Math.atan2(p.y - s.cy, p.x - s.cx) * 180 / Math.PI; if (e.shiftKey) a = Math.round(a / 15) * 15; s.angle = (Math.round(a * 10) / 10 + 360) % 360; }
        x.sym = s;
      });
      E.drawOverlay();
    }, true);
    doc.addEventListener("pointerup", (e) => {
      const d = drag; drag = null; if (!d) return;
      e.stopImmediatePropagation();
      if (d.moved) { E.commitLive(d.part === "c" ? "symmetry centre" : "symmetry angle"); const s = symOf(d.L); st.angle = s.angle; keep(); E.renderOptions(); if (E.propbar) { const ob = doc.getElementById("pcObjBar"); if (ob) ob.dataset.lid = ""; E.propbar.render(); } say(d.part === "c" ? `symmetry centre at ${Math.round(s.cx)}, ${Math.round(s.cy)}` : `symmetry angle ${s.angle}°`); }
    }, true);
    E.vsym = { create, finish, remove, set, setMode, mode: () => st.mode, state: () => Object.assign({}, st), matrices };
  }

  const api = { clean, matrices, apply, lineEnds, replicate, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.document) root.PCVSym = api;
})(typeof window !== "undefined" ? window : globalThis);
