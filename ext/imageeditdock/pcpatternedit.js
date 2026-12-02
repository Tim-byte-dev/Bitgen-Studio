/* bitGen Studio — 3.127.0: THE PATTERN EDITING MODE (Illustrator's Make Pattern / Pattern Options), Illustrator gap Round G item 1.
 *
 * Pick the layers to make a pattern of (or a group), Edit ▸ ▦ Make Pattern: they become the TILE's art and the editor
 * shows it repeated round itself, live, while you keep drawing and editing it (the rest of the picture dimmed and out of
 * reach; anything new you draw joins the art).
 *   The panel     Name · Tile type: Grid / Brick by Row / Brick by Column (offset 1/2 - 1/5) / Hex by Column / Hex by Row
 *                 ☑ Size tile to art + H / V spacing (negative = the copies overlap) - or the tile's Width / Height
 *                 Copies 3 x 3 / 5 x 5 / 7 x 7 · Dim copies % · ☑ Show tile edge · ☐ Then a Pattern fill layer with it
 *   ✓ Done        the seamless tile (the art wrapped round the tile's edges, the brick / hex rows in it) goes into the
 *                 Pattern Library (Edit ▸ Pattern Library…, Pattern fill layers, Layer Style ▸ Pattern Overlay); the art is
 *                 kept in a HIDDEN group "▦ Pattern: <name>" with its settings - Edit ▸ ▦ Edit Pattern opens it again
 *                 (✓ Done then saves over the same name). 💾 Save a Copy keeps working; ✕ Cancel / Esc leaves, nothing saved.
 *
 * Pure (Node: scripts/test-ie312700.js): lattice, tileBox, copyOffsets, fillOffsets, alphaBox. */
(function (root) {
  "use strict";
  const TYPES = ["grid", "brickrow", "brickcol", "hexcol", "hexrow"];
  const TYPE_NAMES = { grid: "Grid", brickrow: "Brick by Row", brickcol: "Brick by Column", hexcol: "Hex by Column", hexrow: "Hex by Row" };
  const DEF = { type: "grid", f: 2, toArt: true, hsp: 0, vsp: 0, w: 100, h: 100, copies: 5, dim: 70, edge: true, fill: false };
  /** the repeat: two steps a, b between copies and the rectangle that repeats seamlessly (pw x ph) for a W x H tile.
   *  f = the brick offset's 1/f (2 = half a tile) */
  function lattice(type, W, H, f) {
    f = Math.max(2, Math.min(5, Math.round(+f || 2)));
    switch (type) {
      case "brickrow": return { a: [W, 0], b: [W / f, H], pw: W, ph: H * f };
      case "brickcol": return { a: [W, H / f], b: [0, H], pw: W * f, ph: H };
      case "hexcol": return { a: [W * 0.75, H / 2], b: [0, H], pw: W * 1.5, ph: H };
      case "hexrow": return { a: [W, 0], b: [W / 2, H * 0.75], pw: W, ph: H * 1.5 };
      default: return { a: [W, 0], b: [0, H], pw: W, ph: H };
    }
  }
  /** the tile (x, y, w, h) round the art's box: sized to it + spacing, or w x h - centred on the art either way */
  function tileBox(art, o) {
    const w = o.toArt ? Math.max(1, art.w + (+o.hsp || 0)) : Math.max(1, +o.w || 1), h = o.toArt ? Math.max(1, art.h + (+o.vsp || 0)) : Math.max(1, +o.h || 1);
    return { x: art.x + art.w / 2 - w / 2, y: art.y + art.h / 2 - h / 2, w, h };
  }
  /** where the copies round the tile go (n = copies across: 3 / 5 / 7) - not the tile itself */
  function copyOffsets(lat, n) {
    const k = Math.max(1, Math.floor((+n || 5) / 2)), out = [];
    for (let i = -k; i <= k; i++) for (let j = -k; j <= k; j++) if (i || j) out.push([i * lat.a[0] + j * lat.b[0], i * lat.a[1] + j * lat.b[1]]);
    return out;
  }
  /** the shifts that cover the repeating rectangle [0, pw) x [0, ph) with the art (its box `box` relative to the tile's
   *  corner) - the art crossing the tile's edge comes in on the other side, so the tile is seamless */
  function fillOffsets(lat, box, pw, ph) {
    const out = [], step = Math.max(1, Math.min(Math.hypot(lat.a[0], lat.a[1]), Math.hypot(lat.b[0], lat.b[1])));
    const K = Math.ceil((Math.max(pw, ph) + Math.max(box.w, box.h) + Math.hypot(box.x, box.y)) / step) + 2;
    for (let i = -K; i <= K; i++) for (let j = -K; j <= K; j++) {
      const dx = i * lat.a[0] + j * lat.b[0], dy = i * lat.a[1] + j * lat.b[1];
      if (box.x + dx < pw && box.x + box.w + dx > 0 && box.y + dy < ph && box.y + box.h + dy > 0) out.push([dx, dy]);
    }
    return out;
  }
  /** the box of what is drawn (alpha > 8) in RGBA pixels w x h; null = nothing */
  function alphaBox(d, w, h) {
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) { const r = y * w * 4; for (let x = 0; x < w; x++) if (d[r + x * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; } }
    return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }
  const pure = { TYPES, TYPE_NAMES, DEF, lattice, tileBox, copyOffsets, fillOffsets, alphaBox };

  function install(E) {
    const S = E.S, D = E.D, say = E.say || (() => {}), store = E.store, doc = E.doc || root.document;
    if (!E.ui || !E.ui.addCmd || !D || !D.render || !E.stage || !E.docEnv) return;
    const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    let pm = null, panel = null;            // pm = {ids: Set, startIds: Set, name, opt, group: id | null, docKey, art: {sig, c, box}}
    const byId = (id) => S.layers.find((L) => L.id === id);
    const usable = (L) => !!L && L.type !== "adjust" && !L.control && !(L.type === "pixel" && S.layers.indexOf(L) === 0);
    function partOf(ids) {
      return S.layers.filter((L) => ids.has(L.id)).map((L) => (L.parent != null && !ids.has(L.parent) ? Object.assign({}, L, { parent: null }) : L));   // roots as parentless COPIES (pcdoc toTree)
    }
    /** the art as it looks, alone, on a canvas the picture's size + its box (cached until a part changes) */
    function art() {
      const part = partOf(pm.ids), sig = part.map((L) => L.id + ":" + (L.ver || 0) + ":" + (L.visible !== false)).join(",") + "|" + S.w + "x" + S.h;
      if (pm.art && pm.art.sig === sig) return pm.art;
      const c = D.render({ w: S.w, h: S.h, layers: part }, E.docEnv({}));
      const box = alphaBox(c.getContext("2d").getImageData(0, 0, S.w, S.h).data, S.w, S.h);
      pm.art = { sig, c, box };
      return pm.art;
    }
    function geometry() {
      const A = art(); if (!A.box) return null;
      const t = tileBox(A.box, pm.opt), lat = lattice(pm.opt.type, t.w, t.h, pm.opt.f);
      return { A, t, lat };
    }
    function start(ids, o) {
      if (!S.w) return say("open a picture first");
      if (!ids || !ids.size) return say("▦ Make Pattern: pick the layers to make a pattern of (Shift-click several, or a group)");
      for (const id of [...ids]) { const L = byId(id); if (L && L.type === "group") for (const k of D.descendants(S.layers, id)) ids.add(k.id); }
      pm = { ids, startIds: new Set(S.layers.map((L) => L.id)), name: o.name || "Pattern " + ((E.patterns && E.patterns.names ? E.patterns.names().length : 0) + 1),
        opt: Object.assign({}, DEF, store.get("patternedit", {}) || {}, o.opt || {}), group: o.group || null, docKey: S.undo, art: null };
      if (!geometry()) { pm = null; return say("▦ Make Pattern: the picked layers draw nothing"); }
      if (E.isolate && E.isolate.on()) E.isolate.leave(true);
      showPanel(); E.refresh();
      say(`▦ Pattern editing: ${pm.name} - edit the art, the copies follow; ✓ Done saves it to the Pattern Library (Esc cancels)`);
    }
    function picked() {
      const ids = new Set();
      if (E.multi && E.multi.count && E.multi.count() > 1 && E.multi.list) for (const L of E.multi.list()) ids.add(L && L.id != null ? L.id : L);
      if (!ids.size && Array.isArray(S.picks) && S.picks.length > 1) for (const id of S.picks) ids.add(id);
      const A = E.layer(); if (!ids.size && usable(A)) ids.add(A.id);
      for (const id of [...ids]) if (!usable(byId(id))) ids.delete(id);
      return ids;
    }
    function make() { start(picked(), {}); }
    function groupOfPattern(L) { let p = L; while (p) { if (p.type === "group" && p.patternDef) return p; p = p.parent != null ? byId(p.parent) : null; } return null; }
    function editPattern() {
      const G = groupOfPattern(E.layer()); if (!G) return say("▦ Edit Pattern: pick a ▦ Pattern group (Done keeps the art in one, hidden - the Layers panel shows it)");
      const def = G.patternDef;
      G.visible = true;                                       // shown while it is edited (✕ Cancel hides it again)
      start(new Set([G.id]), { name: def.name, opt: def.opt, group: G.id });
      if (!pm) G.visible = false;
    }
    function leave(msg) { const G = pm && pm.group != null ? byId(pm.group) : null; if (G && G.patternDef) G.visible = false; pm = null; if (panel) panel.style.display = "none"; E.refresh(); if (E.renderLayersPanel) E.renderLayersPanel(); if (msg) say(msg); }
    /** the seamless tile: the repeating rectangle with the art (and its copies wrapping round) */
    function tileCanvas() {
      const g0 = geometry(); if (!g0) return null;
      const { A, t, lat } = g0, pw = Math.max(1, Math.round(lat.pw)), ph = Math.max(1, Math.round(lat.ph));
      if (pw * ph > 4096 * 4096) { say("▦ the tile is too big (over 4096 x 4096) - smaller spacing / tile size"); return null; }
      const c = E.newCanvas(pw, ph), g = c.getContext("2d");
      const box = { x: A.box.x - t.x, y: A.box.y - t.y, w: A.box.w, h: A.box.h };
      for (const [dx, dy] of fillOffsets(lat, box, pw, ph)) g.drawImage(A.c, -t.x + dx, -t.y + dy);
      return c;
    }
    async function save(name) {
      const c = tileCanvas(); if (!c) return null;
      if (!E.patterns || !E.patterns.define) { say("the Pattern Library is not loaded (reload the page)"); return null; }
      try { return await E.patterns.define(name, c); } catch (e) { say("▦ the pattern was not saved: " + e.message); return null; }
    }
    async function done() {
      if (!pm) return;
      const P = pm, j = await save(P.name); if (!j) return;
      const name = j.name || P.name, def = { name, opt: Object.assign({}, P.opt) };
      store.set("patternedit", { type: P.opt.type, f: P.opt.f, toArt: P.opt.toArt, copies: P.opt.copies, dim: P.opt.dim, edge: P.opt.edge, fill: P.opt.fill });
      E.structOp("Make Pattern", () => {
        let G = P.group != null ? byId(P.group) : null;
        if (G) { G.patternDef = def; G.visible = false; G.name = "▦ Pattern: " + name; return; }
        G = E.makeLayer("▦ Pattern: " + name, S.w, S.h); G.type = "group"; G.open = false; G.visible = false; G.patternDef = def;
        const rootsIds = S.layers.filter((L) => P.ids.has(L.id) && !(L.parent != null && P.ids.has(L.parent))).map((L) => L.id);
        S.layers = D.group(S.layers, rootsIds, G);
        S.active = Math.max(0, S.layers.indexOf(G));
      });
      leave(`▦ ${name} saved to the Pattern Library - its art is kept, hidden, in "▦ Pattern: ${name}" (Edit ▸ ▦ Edit Pattern opens it again)`);
      if (P.opt.fill && E.patterns.newPatternFill) E.patterns.newPatternFill(name);
    }
    async function saveCopy() { if (!pm) return; const j = await save(pm.name + " copy"); if (j) say(`▦ saved a copy: ${j.name || pm.name + " copy"} - still editing ${pm.name}`); }

    /* ---- on the canvas: the rest dimmed, the art, its copies round it (screen renders only) */
    const prevRender = D.render;
    let inside = false;
    D.render = function (d, env) {
      const out = prevRender.apply(this, arguments);
      if (!pm || inside || !env || !env.screen || !d || d.layers !== S.layers || !out || !out.getContext) return out;
      if (S.undo !== pm.docKey) { root.setTimeout(() => leave("▦ Pattern editing ended - another document"), 0); return out; }
      for (const L of S.layers) if (!pm.startIds.has(L.id)) { pm.startIds.add(L.id); if (usable(L)) pm.ids.add(L.id); }   // drawn while editing = part of the art
      for (const id of [...pm.ids]) if (!byId(id)) pm.ids.delete(id);
      inside = true;
      try {
        const g0 = geometry(); if (!g0) return out;
        const g = out.getContext("2d");
        g.save(); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
        g.fillStyle = "rgba(255,255,255,0.7)"; g.fillRect(0, 0, d.w, d.h);
        g.globalAlpha = Math.max(0.05, Math.min(1, (100 - (+pm.opt.dim || 0)) / 100 + 0.0001));
        for (const [dx, dy] of copyOffsets(g0.lat, pm.opt.copies)) g.drawImage(g0.A.c, dx, dy);
        g.globalAlpha = 1; g.drawImage(g0.A.c, 0, 0);
        g.restore();
      } finally { inside = false; }
      return out;
    };
    (E.overlayHooks = E.overlayHooks || []).push((g, px) => {
      if (!pm || !pm.opt.edge) return;
      const g0 = pm.art && pm.art.box ? geometry() : null; if (!g0) return;
      const z = px || 1 / Math.max(0.05, S.zoom || 1), t = g0.t;
      g.save(); g.strokeStyle = "#2680eb"; g.lineWidth = 1.5 * z; g.setLineDash([5 * z, 3 * z]);
      if (pm.opt.type === "hexcol" || pm.opt.type === "hexrow") {
        const cx = t.x + t.w / 2, cy = t.y + t.h / 2, rx = t.w / 2, ry = t.h / 2;
        const P = pm.opt.type === "hexcol" ? [[-1, 0], [-0.5, -1], [0.5, -1], [1, 0], [0.5, 1], [-0.5, 1]] : [[0, -1], [1, -0.5], [1, 0.5], [0, 1], [-1, 0.5], [-1, -0.5]];
        g.beginPath(); P.forEach(([a, b], k) => (k ? g.lineTo(cx + a * rx, cy + b * ry) : g.moveTo(cx + a * rx, cy + b * ry))); g.closePath(); g.stroke();
      } else g.strokeRect(t.x, t.y, t.w, t.h);
      g.restore();
    });
    // only the art can be picked while editing
    const prevHit = E.hitLayer;
    E.hitLayer = function (L, x, y) {
      if (pm && !pm.ids.has(L.id)) return false;
      const r = prevHit ? prevHit.apply(this, arguments) : null;
      if (pm && r && typeof r === "object" && !pm.ids.has(r.id)) return false;
      return r;
    };
    const host = E.host || E.stage.parentNode || E.stage;
    host.addEventListener("keydown", (e) => {
      if (!pm || e.key !== "Escape" || e.ctrlKey || e.metaKey || e.altKey || S.drag) return;
      const t = e.target, tag = (t && t.tagName) || "";
      if ((/INPUT|TEXTAREA|SELECT/.test(tag) && t.type !== "range") || (t && t.isContentEditable)) return;
      e.preventDefault(); e.stopImmediatePropagation(); leave("▦ Pattern editing cancelled - nothing saved");
    }, true);

    /* ---- the panel */
    function showPanel() {
      if (!panel) {
        panel = doc.createElement("div"); panel.id = "pcPatEd"; panel.className = "pcpated";
        if (!doc.getElementById("pcPatEdCss")) {
          const st = doc.createElement("style"); st.id = "pcPatEdCss";
          st.textContent = ".kx .pcpated{position:absolute;right:10px;top:10px;z-index:32;width:290px;display:flex;flex-direction:column;gap:5px;padding:8px 10px;border:1px solid var(--pc-accent,#2680eb);border-radius:6px;background:var(--pc-panel,#2b2b2b);color:var(--pc-text,#ddd);font-size:12px;box-shadow:0 2px 10px rgba(0,0,0,.4)}"
            + ".kx .pcpated .r{display:flex;gap:6px;align-items:center;justify-content:space-between}.kx .pcpated .r>span{flex:none;min-width:84px}.kx .pcpated input[type=number]{width:64px}.kx .pcpated input[type=text],.kx .pcpated select{flex:1;min-width:0}"
            + ".kx .pcpated .t{font-weight:600}.kx .pcpated .b{display:flex;gap:6px;justify-content:flex-end;margin-top:4px}.kx .pcpated .b button{padding:2px 8px;white-space:nowrap}"
            + ".kx .pcpated input[type=range]{flex:1;min-width:0}.kx .pcpated #ppDimV{flex:none;width:36px;text-align:right;font-weight:400}";
          doc.head.appendChild(st);
        }
        E.stage.appendChild(panel);
        panel.onpointerdown = (e) => e.stopPropagation(); panel.ondblclick = (e) => e.stopPropagation(); panel.onkeydown = (e) => e.stopPropagation();
      }
      const o = pm.opt, brick = o.type === "brickrow" || o.type === "brickcol";
      panel.innerHTML = `<div class="t">▦ Pattern Options</div>
        <div class="r"><span>Name</span><input type="text" id="ppName" value="${esc(pm.name)}"></div>
        <div class="r"><span>Tile type</span><select id="ppType">${TYPES.map((t) => `<option value="${t}"${t === o.type ? " selected" : ""}>${TYPE_NAMES[t]}</option>`).join("")}</select></div>
        <div class="r" style="${brick ? "" : "display:none"}"><span>Brick offset</span><select id="ppF">${[2, 3, 4, 5].map((f) => `<option value="${f}"${+o.f === f ? " selected" : ""}>1/${f}</option>`).join("")}</select></div>
        <label class="r" style="justify-content:flex-start"><input type="checkbox" id="ppToArt"${o.toArt ? " checked" : ""}> Size tile to art</label>
        <div class="r" style="${o.toArt ? "" : "display:none"}"><span>H / V spacing</span><input type="number" id="ppHs" value="${+o.hsp || 0}" step="1"><input type="number" id="ppVs" value="${+o.vsp || 0}" step="1"></div>
        <div class="r" style="${o.toArt ? "display:none" : ""}"><span>Width / Height</span><input type="number" id="ppW" value="${Math.round(+o.w || 100)}" min="1"><input type="number" id="ppH" value="${Math.round(+o.h || 100)}" min="1"></div>
        <div class="r"><span>Copies</span><select id="ppN">${[3, 5, 7].map((n) => `<option value="${n}"${+o.copies === n ? " selected" : ""}>${n} x ${n}</option>`).join("")}</select></div>
        <div class="r"><span>Dim copies</span><input type="range" id="ppDim" min="0" max="90" value="${+o.dim || 0}"><b id="ppDimV">${+o.dim || 0} %</b></div>
        <label class="r" style="justify-content:flex-start"><input type="checkbox" id="ppEdge"${o.edge ? " checked" : ""}> Show tile edge</label>
        <label class="r" style="justify-content:flex-start" title="After ✓ Done: Layer ▸ New Fill Layer ▸ Pattern with it"><input type="checkbox" id="ppFill"${o.fill ? " checked" : ""}> Then a Pattern fill layer with it</label>
        <div class="b"><button type="button" id="ppCancel" title="Leave - nothing saved (Esc)">✕ Cancel</button><button type="button" id="ppCopy" title="Save it under '… copy' and keep editing">💾 Copy</button><button type="button" id="ppDone">✓ Done</button></div>`;
      panel.style.display = "";
      const $p = (id) => panel.querySelector("#" + id);
      const set = (k, v, repaint) => { o[k] = v; if (k === "toArt" && !v) { const A = art(); if (A.box) { const t = tileBox(A.box, Object.assign({}, o, { toArt: true })); o.w = Math.round(t.w); o.h = Math.round(t.h); } } if (repaint) showPanel(); E.refresh(); };
      $p("ppName").oninput = (e) => { pm.name = e.target.value.trim() || pm.name; };
      $p("ppType").onchange = (e) => set("type", e.target.value, true);
      $p("ppF").onchange = (e) => set("f", +e.target.value);
      $p("ppToArt").onchange = (e) => set("toArt", e.target.checked, true);
      $p("ppHs").oninput = (e) => set("hsp", +e.target.value || 0); $p("ppVs").oninput = (e) => set("vsp", +e.target.value || 0);
      $p("ppW").oninput = (e) => set("w", Math.max(1, +e.target.value || 1)); $p("ppH").oninput = (e) => set("h", Math.max(1, +e.target.value || 1));
      $p("ppN").onchange = (e) => set("copies", +e.target.value);
      $p("ppDim").oninput = (e) => { $p("ppDimV").textContent = e.target.value + " %"; set("dim", +e.target.value); };
      $p("ppEdge").onchange = (e) => set("edge", e.target.checked);
      $p("ppFill").onchange = (e) => { o.fill = e.target.checked; };
      $p("ppCancel").onclick = () => leave("▦ Pattern editing cancelled - nothing saved");
      $p("ppCopy").onclick = () => saveCopy();
      $p("ppDone").onclick = () => done();
    }

    E.ui.addCmd("edit.makepattern", "▦ Make Pattern", "", make, { enabled: () => !!S.w && !pm }, ["Edit", "edit.patterns"]);
    E.ui.addCmd("edit.editpattern", "▦ Edit Pattern", "", editPattern, { enabled: () => !!S.w && !pm && !!groupOfPattern(E.layer()) }, ["Edit", "edit.makepattern"]);
    E.patternEdit = { start, make, editPattern, done, saveCopy, cancel: () => leave("▦ Pattern editing cancelled - nothing saved"), on: () => !!pm, state: () => pm, tileCanvas };
  }

  const api = Object.assign({ install }, pure);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PCPatternEdit = api;
})(typeof window !== "undefined" ? window : globalThis);
