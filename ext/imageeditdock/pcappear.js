/* pcappear.js — THE APPEARANCE STACK (3.116.0), window.PCAppear.
 *
 * Tim (verbatim): "yes please" / "then move on to next please" - docs/ILLUSTRATOR-GAP.md Round E item 3.
 *
 *   WINDOW ▸ APPEARANCE: a shape (rectangle, ellipse, polygon, curve, line) can have SEVERAL fills and SEVERAL outlines,
 *   stacked: a double outline, a pattern of colours, a soft glow under a crisp edge. Each item has its own colour (fills:
 *   or a gradient, foreground -> background), outline width and dash, opacity, blend mode, and effects: OFFSET (a fill
 *   grows / shrinks; an outline moves out / in from the edge), SHIFT (dx, dy) and BLUR. ↑ / ↓ reorders, 👁 hides, ✖
 *   deletes, ⧉ duplicates. The shape's own fill and outline are items too ("Fill" / "Outline" - their colour is the
 *   shape's, set as before), so anything can go above or below them. ↺ Clear = the shape's plain fill + outline again.
 *   GRAPHIC STYLES: the Object Styles (Window ▸ Symbols & Styles) keep the whole stack - a style made from a shape with an
 *   appearance puts all of it on the shapes it is applied to.
 *   L.shape.appear = [items, bottom first]: {k: "base-fill" | "base-stroke" | "fill" | "stroke", on, c, g (a gradient), w,
 *   dash, a (opacity 0..1), b (blend), off, dx, dy, blur}. No appear (or only the two base items, plain) = drawn as before.
 *   Drawing (pcdoc.drawShape, a new line): each item is the shape drawn with that item's look; an item with effects /
 *   opacity / a blend goes through a canvas of its own. On a context that cannot (the vector PDF export's recorder) the
 *   items are drawn one after another as vectors - effects make that export use a picture of the shape instead.
 * Pure (Node: scripts/test-ie311600.js): items, extra, plain, vectorOK, itemShape, add, move, remove, dup, compOf,
 *   ringWidths.
 */
(function (root) {
  "use strict";
  const BLENDS = ["normal", "multiply", "screen", "overlay", "darken", "lighten", "color-dodge", "color-burn", "hard-light", "soft-light", "difference", "exclusion", "hue", "saturation", "color", "luminosity"];
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const BASE = () => [{ k: "base-fill", on: true }, { k: "base-stroke", on: true }];
  /** the stack as drawn (bottom first) - a shape without one has its fill under its outline */
  const items = (s) => (s && Array.isArray(s.appear) && s.appear.length ? s.appear : BASE());
  const isBase = (it) => it.k === "base-fill" || it.k === "base-stroke";
  /** an item drawn straight onto the shape's canvas (no opacity / blend / effect) */
  const plainItem = (it) => (it.a == null || +it.a >= 1) && (!it.b || it.b === "normal") && !+it.off && !+it.dx && !+it.dy && !+it.blur;
  /** true = the stack changes how the shape looks (anything but the plain fill under the plain outline) */
  function extra(s) {
    const L = items(s);
    if (!s || !Array.isArray(s.appear) || !s.appear.length) return false;
    if (L.length !== 2 || L[0].k !== "base-fill" || L[1].k !== "base-stroke") return true;
    return L.some((it) => it.on === false || !plainItem(it));
  }
  /** the stack drawn plainly (each item one after another) is the same as with effects - so a vector export can keep it */
  const vectorOK = (s) => items(s).every((it) => it.on === false || ((!it.b || it.b === "normal") && !+it.dx && !+it.dy && !+it.blur && !(it.k === "stroke" && +it.off) && !(it.k === "base-stroke" && +it.off) && !(+it.off < 0)));
  /** the canvas composite operation for a blend name */
  const compOf = (b) => (!b || b === "normal" ? "source-over" : BLENDS.includes(b) ? b : "source-over");
  /** the shape drawn as ONE item: its own look (base items) or the item's (no appear - so drawShape draws it plainly) */
  function itemShape(s, it) {
    const o = Object.assign({}, s, { appear: null });
    if (it.k === "base-fill") { if (s.fillOn === false || s.kind === "line" || s.line) return null; Object.assign(o, { strokeOn: false }); }
    else if (it.k === "base-stroke") Object.assign(o, { fillOn: false, fillGrad: null, meshFill: null, tfill: null });
    else if (it.k === "fill") { if (s.kind === "line" || s.line) return null; Object.assign(o, { fill: it.c || "#000000", fillGrad: it.g ? clone(it.g) : null, meshFill: null, fillOn: true, strokeOn: false, tfill: null, spot: null }); }
    else if (it.k === "stroke") Object.assign(o, { fillOn: false, fillGrad: null, meshFill: null, tfill: null, strokeOn: true, stroke: it.c || "#000000", strokeW: Math.max(0.1, +it.w || 1), dash: !!it.dash, spot: null, sspot: null });
    else return null;
    // a fill offset outward: the fill + an outline of its own colour, twice the offset wide (round corners)
    if ((it.k === "fill" || it.k === "base-fill") && +it.off > 0) Object.assign(o, { strokeOn: true, stroke: it.k === "fill" ? it.c || "#000000" : s.fill || "#000000", strokeW: 2 * +it.off, dash: false });
    return o;
  }
  /** an outline moved off the edge: the ring between these two widths (a wide stroke minus a narrower one) */
  function ringWidths(w, off) { const d = Math.abs(+off || 0), h = Math.max(0.1, +w || 1) / 2; return { outer: 2 * (d + h), inner: Math.max(0, 2 * (d - h)) }; }
  /* the stack edits (pure: a new list each time) */
  function add(list, k, look) {
    const L = clone(list && list.length ? list : BASE());
    const it = Object.assign(k === "stroke" ? { k: "stroke", on: true, c: "#000000", w: 4, a: 1, b: "normal" } : { k: "fill", on: true, c: "#808080", a: 1, b: "normal" }, look || {});
    L.push(it); return L;
  }
  function move(list, i, dir) { const L = clone(list), j = i + dir; if (i < 0 || i >= L.length || j < 0 || j >= L.length) return L; const t = L[i]; L[i] = L[j]; L[j] = t; return L; }
  function remove(list, i) { const L = clone(list); if (L[i] && !isBase(L[i])) L.splice(i, 1); return L; }
  function dup(list, i) { const L = clone(list); if (!L[i]) return L; const c = clone(L[i]); if (isBase(c)) { c.k = c.k === "base-fill" ? "fill" : "stroke"; } L.splice(i + 1, 0, c); return L; }

  /* ================================ drawing ================================ */
  /** pcdoc.drawShape: the shape drawn item by item (true = drawn; false = no stack - drawn as before) */
  function draw(g, s, draw0) {
    if (!s || !Array.isArray(s.appear) || !s.appear.length) return false;
    const canFx = !!(g.canvas && g.canvas.getContext && g.getTransform);
    for (const it of items(s)) {
      if (it.on === false) continue;
      const o = itemShape(s, it); if (!o) continue;
      if (!canFx) {   // a recorder (the vector PDF export): plainly, one after another
        g.save(); g.globalAlpha = (g.globalAlpha == null ? 1 : g.globalAlpha) * (it.a == null ? 1 : +it.a); if (it.b && it.b !== "normal") g.globalCompositeOperation = compOf(it.b);
        if (+it.dx || +it.dy) g.translate(+it.dx || 0, +it.dy || 0); if (+it.blur) g.filter = `blur(${+it.blur}px)`;
        if ((it.k === "stroke" || it.k === "base-stroke") && +it.off) g.globalCompositeOperation = "destination-out";   // not a vector - the export uses a picture
        drawPlain(g, o, draw0); g.restore(); continue;
      }
      if (plainItem(it)) { draw0(g, o); continue; }
      const W = g.canvas.width, H = g.canvas.height, M = g.getTransform(), t = mk(g.canvas, W, H), tg = t.getContext("2d");
      tg.setTransform(M);
      if ((it.k === "stroke" || it.k === "base-stroke") && +it.off) ring(tg, s, o, it, draw0, W, H, M);
      else if ((it.k === "fill" || it.k === "base-fill") && +it.off < 0) {   // a fill shrunk: the fill minus an outline twice the offset wide
        draw0(tg, o); tg.globalCompositeOperation = "destination-out"; draw0(tg, Object.assign({}, s, { appear: null, fillOn: false, fillGrad: null, meshFill: null, tfill: null, strokeOn: true, stroke: "#000000", strokeW: -2 * +it.off, dash: false })); tg.globalCompositeOperation = "source-over";
      } else draw0(tg, o);
      const sc = Math.sqrt(Math.abs(M.a * M.d - M.b * M.c)) || 1, ddx = M.a * (+it.dx || 0) + M.c * (+it.dy || 0), ddy = M.b * (+it.dx || 0) + M.d * (+it.dy || 0);
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = it.a == null ? 1 : Math.max(0, Math.min(1, +it.a)); g.globalCompositeOperation = compOf(it.b);
      if (+it.blur > 0) g.filter = `blur(${+it.blur * sc}px)`;
      g.drawImage(t, ddx, ddy); g.restore();
    }
    return true;
  }
  /** a path shape drawn the vector export's way (trace, fill nonzero, stroke) - other kinds through drawShape */
  function drawPlain(g, o, draw0) {
    const Q = root.PCPath;
    if (o.kind === "path" && Q && Q.traceAll && !o.line) {
      Q.traceAll(g, o.path);
      if (o.fillOn !== false) { g.fillStyle = o.fill || "#000"; g.fill("nonzero"); }
      const sw = o.strokeOn ? o.strokeW || 0 : 0;
      if (sw > 0) { g.lineWidth = sw; g.strokeStyle = o.stroke || "#000"; g.lineJoin = "round"; g.lineCap = "round"; if (o.dash && g.setLineDash) g.setLineDash([sw * 3, sw * 2]); g.stroke(); }
      return;
    }
    draw0(g, o);
  }
  /** an outline moved off the edge (it.off > 0: outside, < 0: inside): a ring, cut to the outside / inside of the shape */
  function ring(tg, s, o, it, draw0, W, H, M) {
    const r = ringWidths(it.w || (it.k === "base-stroke" ? s.strokeW : 1), it.off), col = it.k === "base-stroke" ? s.stroke || "#000000" : it.c || "#000000";
    const geo = (extraLook) => Object.assign({}, s, { appear: null, fillOn: false, fillGrad: null, meshFill: null, tfill: null, strokeOn: true, stroke: "#000000", dash: false }, extraLook);
    draw0(tg, geo({ strokeW: r.outer }));
    tg.globalCompositeOperation = "destination-out"; if (r.inner > 0) draw0(tg, geo({ strokeW: r.inner }));
    const closed = s.kind !== "line" && !s.line;
    if (closed) {   // outside: the shape's inside taken away; inside: only the inside kept
      tg.globalCompositeOperation = +it.off > 0 ? "destination-out" : "destination-in";
      draw0(tg, Object.assign({}, s, { appear: null, fill: "#000000", fillOn: true, fillGrad: null, meshFill: null, tfill: null, strokeOn: false }));
    }
    tg.globalCompositeOperation = "source-in"; tg.save(); tg.setTransform(1, 0, 0, 1, 0, 0); tg.fillStyle = col; tg.fillRect(0, 0, W, H); tg.restore();
    tg.globalCompositeOperation = "source-over";
  }
  function mk(like, W, H) {
    const d = like && like.ownerDocument;
    if (d && d.createElement) { const c = d.createElement("canvas"); c.width = W; c.height = H; return c; }
    if (root.OffscreenCanvas) return new root.OffscreenCanvas(W, H);
    const c = root.document.createElement("canvas"); c.width = W; c.height = H; return c;
  }

  /* ================================ the editor ================================ */
  function install(E) {
    const S = E.S, D = E.D, doc = E.doc || root.document, say = E.say;
    if (!D || !E.ui || !E.ui.addCmd) return;
    const ok = (L) => !!(L && L.type === "shape" && L.shape && !L.shape.dim && !L.vblend && !L.lpaint);
    const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const target = () => (ok(E.layer()) ? E.layer() : null);
    /** the active shape's stack changed (one undo step) */
    function setList(L, label, list) {
      E.setLayer(L, label, (x) => { x.shape = Object.assign({}, x.shape, { appear: list && list.length ? list : null }); });
      refreshPanel();
    }
    const listOf = (L) => clone(items(L.shape));
    const NAMES = { "base-fill": "Fill (the shape's)", "base-stroke": "Outline (the shape's)", fill: "Fill", stroke: "Outline" };
    function row(L, it, i) {
      const s = L.shape, base = isBase(it), fillish = it.k === "fill" || it.k === "base-fill", col = it.k === "base-fill" ? s.fill : it.k === "base-stroke" ? s.stroke : it.c;
      const IN = "width:58px;min-width:0;padding:2px 4px;box-sizing:border-box";
      const num = (f, v, step, t, lab) => `<label title="${t}" style="display:inline-flex;align-items:center;gap:3px;white-space:nowrap">${lab}<input data-ap="${f}" type="number" step="${step}" value="${v == null ? "" : v}" style="${IN}"></label>`;
      return `<div data-ai="${i}" style="border-top:1px solid var(--pc-line,#444);padding:4px 0">
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
          <input type="checkbox" data-ap="on" ${it.on === false ? "" : "checked"} title="Shown">
          <span style="width:9.5em;${base ? "font-style:italic" : "font-weight:600"}">${fillish ? "▧" : "▢"} ${NAMES[it.k]}</span>
          <input type="color" data-ap="c" value="${/^#[0-9a-f]{6}$/i.test(col || "") ? col : "#000000"}" title="${base ? "The shape's own colour" : "The colour"}" style="width:34px;height:22px;padding:0">
          ${it.k === "fill" ? `<label title="A gradient from this colour to the background colour" style="white-space:nowrap"><input type="checkbox" data-ap="grad" ${it.g ? "checked" : ""}> Gradient</label>` : ""}
          ${it.k === "stroke" ? num("w", it.w, 0.5, "Width (px)", "Width") + `<label title="Dashed" style="white-space:nowrap"><input type="checkbox" data-ap="dash" ${it.dash ? "checked" : ""}> Dashed</label>` : it.k === "base-stroke" ? num("bw", s.strokeOn ? s.strokeW : 0, 0.5, "The shape's outline width (0 = none)", "Width") : ""}
          ${num("a", Math.round((it.a == null ? 1 : it.a) * 100), 5, "Opacity %", "Opacity")}
          <select data-ap="b" title="Blend mode" style="max-width:8em">${BLENDS.map((b) => `<option value="${b}"${(it.b || "normal") === b ? " selected" : ""}>${b}</option>`).join("")}</select>
          <span style="flex:1"></span>
          <button class="ghost kxsm" data-aa="up" title="Up (over the item above)">↑</button><button class="ghost kxsm" data-aa="down" title="Down">↓</button><button class="ghost kxsm" data-aa="dup" title="Duplicate">⧉</button>${base ? "" : `<button class="ghost kxsm" data-aa="del" title="Delete">✖</button>`}
        </div>
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:3px 0 0 26px;color:var(--pc-dim,#aaa)">
          ${num("off", it.off || 0, 1, fillish ? "The fill grows (+) or shrinks (-) by this many px" : "The outline moves out (+) or in (-) from the edge", "Offset")}
          ${num("dx", it.dx || 0, 1, "Shift right (px)", "Shift x")}${num("dy", it.dy || 0, 1, "Shift down (px)", "y")}${num("blur", it.blur || 0, 1, "Blur (px)", "Blur")}
        </div>
      </div>`;
    }
    let seen = "", timer = null;
    function refreshPanel() {
      const d = doc.getElementById("pcApDlg"); if (!d) return;
      const L = target(), box = d.querySelector("#apList");
      seen = L ? L.id + ":" + JSON.stringify(L.shape.appear || null) + JSON.stringify([L.shape.fill, L.shape.stroke, L.shape.strokeW, L.shape.strokeOn]) : "";
      if (!L) { box.innerHTML = `<div style="color:var(--pc-dim,#999);padding:6px 0">Pick a shape (a rectangle, an ellipse, a curve, a line …) to see its appearance.</div>`; return; }
      const list = listOf(L);
      // the top of the stack first, as it is seen
      box.innerHTML = `<div style="color:var(--pc-dim,#999);margin:2px 0">${esc(L.name)} - top first</div>` + list.map((it, i) => [it, i]).reverse().map(([it, i]) => row(L, it, i)).join("");
      box.querySelectorAll("[data-ai]").forEach((r) => {
        const i = +r.dataset.ai;
        r.querySelectorAll("[data-ap]").forEach((inp) => {
          inp.onchange = () => {
            const T = target(); if (!T) return; const l = listOf(T), it = l[i], f = inp.dataset.ap, v = inp.type === "checkbox" ? inp.checked : inp.value;
            if (f === "c" && it.k === "base-fill") return E.setLayer(T, "fill colour", (x) => { x.shape = Object.assign({}, x.shape, { fill: v, fillOn: true }); }), refreshPanel();
            if (f === "c" && it.k === "base-stroke") return E.setLayer(T, "outline colour", (x) => { x.shape = Object.assign({}, x.shape, { stroke: v }); }), refreshPanel();
            if (f === "bw") return E.setLayer(T, "outline width", (x) => { const w = Math.max(0, +v || 0); x.shape = Object.assign({}, x.shape, { strokeW: w || x.shape.strokeW, strokeOn: w > 0 }); }), refreshPanel();
            if (f === "on") it.on = !!v; else if (f === "c") { it.c = v; if (it.g) it.g = Object.assign({}, it.g, { c1: v }); } else if (f === "grad") it.g = v ? { type: "linear", angle: 90, c1: it.c || S.fg || "#000000", c2: S.bg || "#ffffff" } : null;
            else if (f === "dash") it.dash = !!v; else if (f === "b") it.b = v; else if (f === "a") it.a = Math.max(0, Math.min(100, +v || 0)) / 100;
            else it[f] = +v || 0;
            if (it.g === null) delete it.g;
            setList(T, "appearance", l);
          };
        });
        r.querySelectorAll("[data-aa]").forEach((b) => { b.onclick = () => {
          const T = target(); if (!T) return; const l = listOf(T), a = b.dataset.aa;
          setList(T, a === "del" ? "appearance: delete" : a === "dup" ? "appearance: duplicate" : "appearance: order", a === "up" ? move(l, i, 1) : a === "down" ? move(l, i, -1) : a === "dup" ? dup(l, i) : remove(l, i));
        }; });
      });
    }
    function addItem(k) {
      const L = target(); if (!L) return say("Appearance: pick a shape first");
      const look = k === "stroke" ? { c: S.fg || "#000000", w: Math.max(2, (+L.shape.strokeW || 2) * 2) } : { c: S.fg || "#808080" };
      setList(L, k === "stroke" ? "appearance: new outline" : "appearance: new fill", add(L.shape.appear, k, look));
      say(k === "stroke" ? "Appearance: a new outline on top - ↓ moves it under the shape's own" : "Appearance: a new fill on top");
    }
    function clear() { const L = target(); if (!L || !L.shape.appear) return; setList(L, "appearance: clear", null); say("Appearance: the shape's plain fill and outline again"); }
    function panel() {
      const old = doc.getElementById("pcApDlg"); if (old) { old.remove(); if (timer) clearInterval(timer); timer = null; return null; }
      const d = doc.createElement("div"); d.id = "pcApDlg"; d.className = "pcdlg";
      d.style.cssText = "position:fixed;right:330px;top:120px;z-index:8990;background:var(--pc-panel,#222);color:var(--pc-text,#eee);border:1px solid var(--pc-line,#444);border-radius:6px;padding:10px 12px;width:740px;max-width:94vw;font-size:12px;box-shadow:0 8px 30px rgba(0,0,0,.5);max-height:70vh;overflow:auto";
      d.innerHTML = `<div class="kxrow" style="font-weight:600"><span style="flex:1">◈ Appearance</span><button class="ghost kxsm" id="apClose">✕</button></div>
        <div style="color:var(--pc-dim,#999);margin:2px 0 4px">Several fills and outlines on one shape. Opacity %, blend, Offset (px), Shift (dx, dy), Blur for each.</div>
        <div id="apList"></div>
        <div class="kxrow" style="gap:4px;margin-top:6px;flex-wrap:wrap"><button class="ghost kxsm" id="apFill" title="A new fill (the foreground colour) on top">＋ Fill</button><button class="ghost kxsm" id="apStroke" title="A new outline (the foreground colour) on top">＋ Outline</button><button class="ghost kxsm" id="apClear" title="Back to the shape's plain fill and outline">↺ Clear</button><span style="flex:1"></span><button class="ghost kxsm" id="apStyle" title="Keep this appearance as a graphic style (Window ▸ Symbols & Styles)">◆ Save as style</button></div>`;
      doc.body.appendChild(d);
      const $ = (id) => d.querySelector("#" + id);
      $("apClose").onclick = () => panel(); $("apFill").onclick = () => addItem("fill"); $("apStroke").onclick = () => addItem("stroke"); $("apClear").onclick = () => clear();
      $("apStyle").onclick = () => { if (!target()) return say("Appearance: pick a shape first"); if (E.symbols && E.symbols.newStyle) E.symbols.newStyle(); };
      refreshPanel();
      // another shape picked, an undo, the property bar: the panel follows (only while it is open)
      timer = setInterval(() => { if (!doc.getElementById("pcApDlg")) { clearInterval(timer); timer = null; return; } const L = target(), k = L ? L.id + ":" + JSON.stringify(L.shape.appear || null) + JSON.stringify([L.shape.fill, L.shape.stroke, L.shape.strokeW, L.shape.strokeOn]) : ""; if (k !== seen && !d.contains(doc.activeElement)) refreshPanel(); }, 400);
      return d;
    }
    E.ui.addCmd("win.appearance", "◈ Appearance…", "", panel, {});
    const Wm = E.ui.MENUS.find(([x]) => x === "Window"); if (Wm) { const at = Wm[1].indexOf("win.symbols"); Wm[1].splice(at >= 0 ? at + 1 : Wm[1].length, 0, "win.appearance"); }
    E.appearance = { panel, refreshPanel, addItem, clear, setList, target };
  }

  const api = { BLENDS, items, extra, plainItem, vectorOK, compOf, itemShape, ringWidths, add, move, remove, dup, draw, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.document) root.PCAppear = api;
})(typeof window !== "undefined" ? window : globalThis);
