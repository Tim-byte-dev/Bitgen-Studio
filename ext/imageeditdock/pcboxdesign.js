/* pcboxdesign.js — 🎯 A BOX DESIGNED FROM A BRIEF (3.360.0), window.PCBoxDesign / E.boxDesign.
 *
 * Step 4 of claude/PROPOSAL-PACKAGING.md (Tim: "continue please" - the road's next step): "a box for 6 soaps, eco brand, green" ->
 * a designer LLM (lib/boxBrief.js) picks the box style and its inside size and writes the copy and layout of every panel -> THIS file:
 *   1. the 📐 box generator makes the flat blank in the Sketcher (ppboxgen.js make),
 *   2. its 📦 Net & mockup sends it to the image editor (ppnet.js designInEditor -> pcboxview.js design: Outside / Inside pages, the
 *      ▦ Panels guides, the ✂ dieline, the folding preview),
 *   3. each panel is filled IN ITS OWN UPRIGHT FRAME (the 3.359.0 panel names + up directions): text, shapes, gradient fills, shadows,
 *      AI pictures - a lid that reads toward the back is laid out turned 180°, a tray's end wall 90° - so everything reads upright when
 *      folded, and stays inside the 3 mm safe band,
 *   4. the AI pictures (a hero picture on the Front, a panel's background) go through the prompt docker's Generate (pcdesign.js queueAll)
 *      and land in their layers, turned with their panel.
 *
 *   THE SPEC   {box: {style rte | ste | tray | sleeve, L, W, H (inside, mm), stock, lid}, title, palette,
 *               background: {color, gradient} (the whole outside), inside: {color},
 *               panels: {Front: {background: {color | gradient | prompt}, layers: [...]}, Back, Left, Right, Top, Bottom}}
 *              A panel's layers are pcdesign.js layers (text / shape / image, bottom first) with:
 *                x, y, w, h  SHARES of the panel's SAFE area as it reads upright (0, 0 = its top-left, already inside the 3 mm band);
 *                            a number over 1.5 = millimetres
 *                size        a text's letter height in MILLIMETRES (a real box: a brand 8-20 mm, body 2.5-3.5, small print 1.8 or more)
 *              Everything else (fonts, colours, gradients, shadows, glows, outlines) as in pcdesign.js.
 * 3.414.0 (Tim: "go next" - packaging step 5, the rest):
 *   File ▸ ✔ Check the box (safe zone) - every layer that sits on a panel but reaches into its 3 mm safe band (too near a cut or a
 *     fold - it may be cut off or cracked by the crease) is listed with how near it is; backgrounds are left out.
 *     safeIssues(frames [{name, f}], items [{name, b {x, y, w, h}}], safeMm) -> [{layer, panel, mm}]  (pure)
 *   File ▸ ▥ Barcode into the box… - your EAN-13 number (12 / 13 digits) or a QR's text: the code made by pcbarcode.js and fitted
 *     into every panel's "Barcode area"; the "[Barcode]" placeholder text hidden. barcodeKind(text) -> "ean13" | "qr" (pure)
 * Pure (Node: scripts/test-boxdesign360.js, test-boxcheck414.js): PANELS, STYLE_WORDS, panelsFor, canon, normBox, sizesOf, frameOf, ptOf,
 * boxOf, prepLayers, placeSide, safeIssues, barcodeKind.
 */
(function (root) {
  "use strict";
  const PANELS = ["Front", "Back", "Left", "Right", "Top", "Bottom"];
  const STYLE_WORDS = [["rte", /reverse|rte|carton|tuck/i], ["ste", /straight|ste|display/i], ["tray", /tray|lid|gift/i], ["sleeve", /sleeve|wrap|band/i]];
  const STOCK_WORDS = [["bflute", /b[- ]?flute|3\s*mm|heavy|shipping/i], ["eflute", /e[- ]?flute|corrugat|kraft board/i], ["card80", /0\.8|board|rigid|thick/i], ["card35", /0\.35|thin|light/i], ["card50", /card|0\.5/i]];
  const STOCK_IDS = ["card35", "card50", "card80", "eflute", "bflute"];
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), num = (v, d) => (Number.isFinite(+v) ? +v : d);
  const GEN = () => root.PPBoxGen || (typeof require === "function" ? (() => { try { return require("../pushpulldock/ppboxgen.js"); } catch (e) { return null; } })() : null);
  const DES = () => root.PCDesign || (typeof require === "function" ? (() => { try { return require("./pcdesign.js"); } catch (e) { return null; } })() : null);
  const VIEW = () => root.PCBoxView || (typeof require === "function" ? (() => { try { return require("./pcboxview.js"); } catch (e) { return null; } })() : null);
  /** the panels a style shows outside (the names ppboxgen.js gives them) */
  const panelsFor = (style) => (style === "tray" ? ["Bottom", "Front", "Back", "Left", "Right"] : style === "sleeve" ? ["Front", "Right", "Back", "Left"] : PANELS.slice());
  /** a panel's name in the LLM's words -> the box's own (Front, Back, Left, Right, Top, Bottom) | "" */
  function canon(n) {
    const s = String(n || "").toLowerCase().replace(/panel|side|face|wall|the\s+/g, " ").trim();
    if (/^front|^main/.test(s)) return "Front"; if (/^back|^rear/.test(s)) return "Back";
    if (/^left/.test(s)) return "Left"; if (/^right/.test(s)) return "Right";
    if (/^top|^lid/.test(s)) return "Top"; if (/^bottom|^base|^under/.test(s)) return "Bottom";
    return "";
  }
  const isHex = (c) => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(c || "").trim()) || /^rgba?\([\d\s.,%]+\)$/i.test(String(c || "").trim());
  /** a box spec with sane values (pure): the box checked by the generator, panels named as the box names them -> spec | throws */
  function normBox(spec) {
    const s = spec && typeof spec === "object" ? spec : {}, b0 = s.box && typeof s.box === "object" ? s.box : s;
    let style = String(b0.style || "").toLowerCase().trim();
    if (!["rte", "ste", "tray", "sleeve"].includes(style)) style = (STYLE_WORDS.find(([, re]) => re.test(style)) || ["rte"])[0];
    let stock = String(b0.stock || "").toLowerCase().trim();
    if (!STOCK_IDS.includes(stock)) stock = (STOCK_WORDS.find(([, re]) => re.test(stock)) || ["card50"])[0];
    const mm = (v, d) => Math.round(clamp(num(v, d), 10, 600) * 2) / 2;
    const box = { style, L: mm(b0.L != null ? b0.L : b0.length, 80), W: mm(b0.W != null ? b0.W : b0.width != null ? b0.width : b0.depth, 50), H: mm(b0.H != null ? b0.H : b0.height, 120), stock, lid: style === "tray" && !!b0.lid };
    const G = GEN(), why = G && G.check ? G.check(box) : ""; if (why) throw new Error("the box: " + why);
    const want = panelsFor(style), panels = {};
    const list = Array.isArray(s.panels) ? s.panels.map((p) => [p && (p.panel || p.name), p]) : s.panels && typeof s.panels === "object" ? Object.entries(s.panels) : [];
    for (const [k, v] of list) {
      const n = canon(k); if (!n || !want.includes(n) || !v || typeof v !== "object") continue;
      const layers = (Array.isArray(v.layers) ? v.layers : []).filter((l) => l && typeof l === "object").slice(0, 24);
      const bg = v.background && typeof v.background === "object" ? v.background : isHex(v.background) ? { color: v.background } : null;
      panels[n] = { background: bg, layers: (panels[n] ? panels[n].layers : []).concat(layers).slice(0, 24) };
    }
    const bgi = s.background && typeof s.background === "object" ? s.background : isHex(s.background) ? { color: s.background } : {};
    const ins = s.inside && typeof s.inside === "object" ? s.inside : isHex(s.inside) ? { color: s.inside } : {};
    return { box, title: String(s.title || s.name || "Box").slice(0, 80), palette: Array.isArray(s.palette) ? s.palette.filter(isHex).slice(0, 6) : [],
      background: { color: isHex(bgi.color) ? bgi.color : "", gradient: bgi.gradient && typeof bgi.gradient === "object" ? bgi.gradient : null },
      inside: { color: isHex(ins.color) ? ins.color : "" }, panels };
  }
  /** each outside panel's size as it reads upright, w × h mm (what the fold adds: one stock thickness) (pure) */
  function sizesOf(box) {
    const G = GEN(), t = G && G.stockOf ? G.stockOf(box.stock).t : 0.5, PL = box.L + t, PW = box.W + t, PH = box.H + t, r = (v) => Math.round(v * 10) / 10, o = {};
    if (box.style === "sleeve") { o.Front = o.Back = [r(PL), r(box.H)]; o.Left = o.Right = [r(PW), r(box.H)]; return o; }
    o.Front = o.Back = [r(PL), r(PH)]; o.Left = o.Right = [r(PW), r(PH)];
    if (box.style === "tray") o.Bottom = [r(PL), r(PW)]; else o.Top = o.Bottom = [r(PL), r(PW)];
    return o;
  }

  /* ---- a panel's upright frame on a page: its turn (a quarter-turn - a generated box's panels all are), its size, its safe area */
  /** bx = {net, pg, kx, ky} (S.boxNet), p = a panel {r, c, up}, face "top" | "under", safeMm -> the frame (page px):
   *  {o: the upright top-left, right, down (unit vectors), rot (degrees, clockwise), w, h, safe: [x, y, w, h] in the frame} (pure) */
  function frameOf(bx, p, face, safeMm) {
    const V = VIEW(), P = (q) => V.toPx(q, face, bx.pg, bx.kx, bx.ky), c = P(p.c);
    const deg = Math.round((V.upAngle(p, face, bx.pg) * 180 / Math.PI) / 90) * 90, rot = ((deg % 360) + 360) % 360, a = rot * Math.PI / 180;
    const right = [Math.round(Math.cos(a)), Math.round(Math.sin(a))], down = [-right[1], right[0]];
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    V.regionTris(bx.net, p.r).forEach((t) => t.forEach((q) => { const z = P(q), d = [z[0] - c[0], z[1] - c[1]], u = d[0] * right[0] + d[1] * right[1], v = d[0] * down[0] + d[1] * down[1];
      u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }));
    if (!Number.isFinite(u0)) return null;
    const w = u1 - u0, h = v1 - v0, s = Math.min((safeMm == null ? 3 : safeMm) * bx.kx, w / 4, h / 4);
    return { o: [c[0] + u0 * right[0] + v0 * down[0], c[1] + u0 * right[1] + v0 * down[1]], right, down, rot, w, h, kx: bx.kx, safe: [s, s, w - 2 * s, h - 2 * s] };
  }
  /** a point of the frame (px from its upright top-left) -> page px (pure) */
  const ptOf = (f, x, y) => [f.o[0] + x * f.right[0] + y * f.down[0], f.o[1] + x * f.right[1] + y * f.down[1]];
  /** a box of the frame -> its box on the page (a quarter-turn keeps it square to the page) {x, y, w, h} (pure) */
  function boxOf(f, x, y, w, h) {
    const P = [ptOf(f, x, y), ptOf(f, x + w, y), ptOf(f, x, y + h), ptOf(f, x + w, y + h)], xs = P.map((q) => q[0]), ys = P.map((q) => q[1]);
    const x0 = Math.min(...xs), y0 = Math.min(...ys); return { x: x0, y: y0, w: Math.max(...xs) - x0, h: Math.max(...ys) - y0 };
  }
  /** the LLM's panel layers -> pcdesign.js layers in the frame's SAFE area: millimetres (a size, a number over 1.5) to px (pure) */
  function prepLayers(layers, f) {
    const mm = (v) => (typeof v === "number" && Math.abs(v) > 1.5 ? v * f.kx : v);
    return (layers || []).map((l0) => {
      const l = Object.assign({}, l0), isText = l.type === "text" || (l.text != null && l.type !== "shape" && l.type !== "image");
      for (const k of ["x", "y", "w", "h", "width", "height"]) if (l[k] != null) l[k] = mm(+l[k]);
      if (isText) { const sz = num(l.size, 3.5); l.size = sz >= 0.5 ? sz * f.kx : sz; if (l.w == null && l.width == null) { l.w = 1; if (l.x == null) l.x = 0; } }
      const px = (v) => Math.max(1.6, num(v, 0.4) * f.kx);   // a stroke / outline width in mm (over 1.5 px, so pcdesign reads it as px)
      if (l.stroke && typeof l.stroke === "object" && !isText) l.stroke = Object.assign({}, l.stroke, { width: px(l.stroke.width != null ? l.stroke.width : l.stroke.size) });
      if (l.outline && typeof l.outline === "object") l.outline = Object.assign({}, l.outline, { size: px(l.outline.size != null ? l.outline.size : l.outline.width) });
      return l;
    });
  }
  const turnGrad = (g, rot) => (g ? Object.assign({}, g, { angle: g.angle - rot }) : g);
  const turnFx = (e, rot) => (e && e.angle != null ? Object.assign({}, e, { angle: e.angle - rot }) : e);
  /** one panel's side -> its layers on the PAGE (pure): {name, background, layers} with each layer placed, turned with the panel.
   *  measureAt(text layer, str, size) -> width px (the editor measures in the layer's font) */
  function placeSide(side, f, measureAt, panelName) {
    const D = DES(); if (!D || !D.sideOf) throw new Error("the designer (pcdesign.js) is not loaded");
    const [sx, sy, sw, sh] = f.safe, rot = f.rot, out = [], waits = [], tag = (n) => panelName + " · " + n;
    const bg = side.background;
    if (bg && (bg.prompt || bg.color || bg.gradient)) {
      const pb = boxOf(f, 0, 0, f.w, f.h);
      if (bg.prompt) out.push({ type: "image", name: tag("Background picture"), prompt: String(bg.prompt).slice(0, 1500), box: pb, shape: "rect", radius: 0, rot, lw: f.w, lh: f.h, opacity: 1, blend: "normal" });
      else { const gr = D.gradOf(bg.gradient); out.push({ type: "shape", name: tag("Background"), shape: "rect", box: pb, fill: isHex(bg.color) ? bg.color : "#ffffff", fillOn: true, gradient: turnGrad(gr, rot), radius: 0, line: null, opacity: 1, blend: "normal" }); }
    }
    const n = D.sideOf({ layers: prepLayers(side.layers, f) }, sw, sh), layers = D.slots(n.layers, sh);
    for (const l of layers) {
      const lx = l.x + sx, ly = l.y + sy, fx = { shadow: turnFx(l.shadow, rot), stroke: l.stroke, glow: l.glow };
      const base = Object.assign({ name: tag(l.name), opacity: l.opacity, blend: l.blend }, fx);
      if (l.type === "text") {
        const t0 = Object.assign({}, l, { text: l.upper ? l.text.toUpperCase() : l.text, x: lx, y: ly }), fit = D.fitText(t0, (s, z) => measureAt(t0, s, z));
        const mw = Math.max(1, ...fit.lines.map((s) => measureAt(t0, s, fit.size))), hh = fit.lines.length * fit.size * l.leading;
        const x0 = l.align === "center" ? lx + l.w / 2 - mw / 2 : l.align === "right" ? lx + l.w - mw : lx, c = ptOf(f, x0 + mw / 2, ly + hh / 2);
        const ax = l.align === "center" ? c[0] : l.align === "right" ? c[0] + mw / 2 : c[0] - mw / 2;
        out.push(Object.assign(base, { type: "text", str: fit.lines.join("\n"), x: Math.round(ax), y: Math.round(c[1] - hh / 2), size: fit.size, font: l.font, weight: l.weight, italic: l.italic, color: l.color, align: l.align, leading: l.leading, tracking: l.tracking, rot, gradient: turnGrad(l.gradient, rot) }));
      } else if (l.type === "image") {
        const pb = boxOf(f, lx, ly, l.w, l.h);
        out.push(Object.assign(base, { type: "image", prompt: l.prompt, box: pb, shape: l.shape, radius: l.radius, rot, lw: l.w, lh: l.h }));
      } else {
        const sh0 = { type: "shape", shape: l.shape, fill: l.fill, fillOn: l.fillOn, gradient: turnGrad(l.gradient, rot), radius: l.radius, sides: l.sides, line: l.line };
        if (l.shape === "line") { const a = ptOf(f, lx, ly), b = ptOf(f, lx + l.w, ly + l.h); sh0.box = { x: a[0], y: a[1], w: b[0] - a[0], h: b[1] - a[1] }; }
        else if ((l.shape === "triangle" || l.shape === "polygon") && rot) {   // a pointed shape turns with its panel: its corners as a path
          const k = l.shape === "triangle" ? 3 : Math.max(3, Math.min(64, l.sides || 5)), x = Math.min(lx, lx + l.w), y = Math.min(ly, ly + l.h), w = Math.abs(l.w), h = Math.abs(l.h), pts = [];
          for (let i = 0; i < k; i++) { const an = -Math.PI / 2 + i * 2 * Math.PI / k, q = ptOf(f, x + w / 2 + Math.cos(an) * w / 2, y + h / 2 + Math.sin(an) * h / 2); pts.push({ x: q[0], y: q[1], ix: q[0], iy: q[1], ox: q[0], oy: q[1], smooth: false }); }
          sh0.path = { subs: [{ closed: true, op: "add", pts }] }; sh0.box = boxOf(f, x, y, w, h);
        } else sh0.box = boxOf(f, lx, ly, l.w, l.h);
        out.push(Object.assign(base, sh0));
      }
    }
    out.filter((l) => l.type === "image").forEach((l) => waits.push({ name: l.name, prompt: l.prompt, box: l.box, shape: l.shape, radius: l.radius, rot: l.rot, lw: l.lw, lh: l.lh }));
    return { layers: out, waits };
  }
  /** 3.414.0: the frame's own coordinates of a page point */
  const inFrame = (f, q) => { const d = [q[0] - f.o[0], q[1] - f.o[1]]; return [d[0] * f.right[0] + d[1] * f.right[1], d[0] * f.down[0] + d[1] * f.down[1]]; };
  function safeIssues(frames, items, safeMm) {
    const out = [], sm = safeMm == null ? 3 : +safeMm;
    for (const it of items || []) {
      if (/background/i.test(it.name || "") || !it.b || !(it.b.w > 0 && it.b.h > 0)) continue;
      const c = [it.b.x + it.b.w / 2, it.b.y + it.b.h / 2];
      const fr = (frames || []).find(({ f }) => { const u = inFrame(f, c); return u[0] >= 0 && u[0] <= f.w && u[1] >= 0 && u[1] <= f.h; });
      if (!fr) continue;
      const f = fr.f, P = [[it.b.x, it.b.y], [it.b.x + it.b.w, it.b.y], [it.b.x, it.b.y + it.b.h], [it.b.x + it.b.w, it.b.y + it.b.h]].map((q) => inFrame(f, q));
      const u0 = Math.min(...P.map((q) => q[0])), u1 = Math.max(...P.map((q) => q[0])), v0 = Math.min(...P.map((q) => q[1])), v1 = Math.max(...P.map((q) => q[1]));
      if ((u1 - u0) * (v1 - v0) > 0.9 * f.w * f.h) continue;                   // a panel-sized fill - not something to keep in
      const near = Math.min(u0, v0, f.w - u1, f.h - v1) / f.kx;                   // mm from the panel's nearest edge (a cut or a fold)
      if (near < sm - 0.05) out.push({ layer: it.name, panel: fr.name, mm: Math.round(near * 10) / 10 });
    }
    return out.sort((a, b) => a.mm - b.mm);
  }
  const barcodeKind = (t) => (/^\s*\d{12,13}\s*$/.test(String(t || "")) ? "ean13" : "qr");
  const pure = { PANELS, STYLE_WORDS, panelsFor, canon, normBox, sizesOf, frameOf, ptOf, boxOf, prepLayers, placeSide, safeIssues, barcodeKind, inFrame };
  if (typeof module !== "undefined" && module.exports && !(root.document && root.document.getElementById)) { module.exports = pure; return; }

  /* ================================ the page ================================ */
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const say = (E, t) => { try { if (E && E.say) E.say(t); } catch (e) { /* fine */ } };
  const busy = (label, fn) => (root.H3Busy && root.H3Busy.task ? root.H3Busy.task(label, fn) : fn());
  /** the 📏 Sketcher docker shown and started (it starts the first time it is seen) */
  async function sketcher() {
    const P = root.H3PushPull; if (!P || !root.PPBoxGen || !root.PPNet) throw new Error("the 📏 Sketcher is not installed (its extension) - it makes the box's flat blank");
    if (P.state.booted && P.state.M && P.state.T) return P;
    const d = root.document.getElementById("pushpulldock");
    try { if (d && d.classList.contains("dockgone") && typeof root.toggleDockGone === "function") root.toggleDockGone("pushpulldock", "tX_pushpulldock"); } catch (e) { /* fine */ }
    try { if (d && d.classList.contains("collapsed") && typeof root.toggleCollapse === "function") root.toggleCollapse("pushpulldock"); } catch (e) { /* fine */ }
    try { if (d) d.scrollIntoView({ block: "start" }); } catch (e) { /* fine */ }
    for (let i = 0; i < 60 && !(P.state.booted && P.state.M && P.state.T); i++) { try { await P.boot(); } catch (e) { /* again */ } await wait(400); }
    if (!(P.state.booted && P.state.M)) throw new Error("the 📏 Sketcher did not start - show its docker once (it starts when it is seen), then ask again");
    return P;
  }
  const idle = async () => { for (let i = 0; i < 300 && root.PPSolid && root.PPSolid.busy && root.PPSolid.busy(); i++) await wait(200); };
  /** the editor's own measure: the layer's font and tracking (as pcdesign.js) */
  function measurer(E) {
    const D = E.D || root.PCDoc, PD = root.PCDesign, c = E.newCanvas ? E.newCanvas(8, 8) : root.document.createElement("canvas"), g = c.getContext("2d");
    return (t, str, size) => { g.font = PD.cssFont(D, t, size); if ("letterSpacing" in g) g.letterSpacing = ((t.tracking / 1000) * size).toFixed(2) + "px"; return g.measureText(str).width; };
  }
  /** the placed layers -> editor layers (one undo step, above the artwork, under the ▦ guide and ✂ dieline) -> {made, waits} */
  function addLayers(E, placed, label) {
    const D = E.D || root.PCDoc, PD = root.PCDesign, S = E.S, made = [], waits = [];
    for (const l of placed) {
      let L;
      if (l.type === "text") {
        L = E.makeLayer(l.name, S.w, S.h, "text");
        L.text = Object.assign({}, D.TEXT_DEFAULT, { str: l.str, x: l.x, y: l.y, size: l.size, font: l.font, weight: l.weight, italic: l.italic, color: l.color, align: l.align, leading: l.leading, tracking: l.tracking }, l.rot ? { rot: l.rot } : {});
        const st = PD.styleOf(D, l, l.gradient); if (st) L.styles = st;
      } else if (l.type === "image") {
        L = E.makeLayer(l.name, S.w, S.h, "pixel");
        const g = L.canvas.getContext("2d"); g.save(); PD.clipBox(g, Object.assign({}, l.box, { shape: l.shape, radius: l.radius })); g.fillStyle = "rgba(255,255,255,0.18)"; g.fillRect(l.box.x, l.box.y, l.box.w, l.box.h); g.restore();
        const st = PD.styleOf(D, l); if (st) L.styles = st;
        waits.push({ id: L.id, prompt: l.prompt, box: l.box, shape: l.shape, radius: l.radius, name: l.name, rot: l.rot, lw: l.lw, lh: l.lh });
      } else {
        L = E.makeLayer(l.name, S.w, S.h, "shape");
        const b = l.box, sh = l.path ? { kind: "path", path: l.path, x: b.x, y: b.y, w: b.w, h: b.h } : { kind: l.shape, x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.w), h: Math.round(b.h), radius: Math.round(Math.max(0, l.radius || 0)), sides: l.sides };
        Object.assign(sh, { fill: l.fill, fillOn: l.fillOn, stroke: l.line ? l.line.color : "#000000", strokeW: l.line ? l.line.width : 0, strokeOn: !!l.line || l.shape === "line", dash: false });
        if (l.shape === "line") { sh.strokeW = l.line ? l.line.width : Math.max(2, Math.round(E.S.h * 0.002)); sh.stroke = l.line ? l.line.color : l.fill; }
        if (l.gradient) sh.fillGrad = l.gradient;
        L.shape = Object.assign({}, D.SHAPE_DEFAULT, sh);
        if (sh.kind === "path" && root.PCPath && root.PCPath.fitShape) root.PCPath.fitShape(L.shape);
        const st = PD.styleOf(D, l); if (st) L.styles = st;
      }
      L.opacity = l.opacity == null ? 1 : l.opacity; if (l.blend && l.blend !== "normal") L.blend = l.blend;
      if (D.rasterize && L.type !== "pixel") D.rasterize(L);
      made.push(L);
    }
    if (!made.length) return { made, waits };
    const ok = E.structOp(label, () => { S.layers.splice(1, 0, ...made); S.active = made.length; });
    if (!ok) throw new Error("the panels' layers could not be added");
    return { made, waits };
  }
  /** the page's artwork layer (its Background) painted with a colour / gradient - one undo step */
  function paintArt(E, bg, label) {
    const PD = root.PCDesign, S = E.S, gr = PD.gradOf(bg.gradient); if (!gr && !bg.color) return false;
    const was = S.active; S.active = 0;
    const ok = E.pxOp(label, (c, g) => PD.paintBg(g, { gradient: gr, color: bg.color }, c.width, c.height));
    S.active = Math.min(was, S.layers.length - 1); return ok;
  }
  /** the spec's panels onto the box document open now (S.boxNet) -> {panels: [{panel, layers}], skipped, waits} */
  function fill(E, s) {
    const S = E.S, bx = S.boxNet; if (!bx) throw new Error("the picture open is not a box from the Sketcher");
    const V = root.PCBoxView, idx = (face) => S.pages.list.findIndex((p) => p.id === bx.pageIds[face]), io = idx(bx.outside), ii = idx(bx.outside === "top" ? "under" : "top");
    if (io < 0) throw new Error("the box's Outside page is gone");
    if (ii >= 0 && s.inside.color) { E.pages.go(ii); paintArt(E, { color: s.inside.color }, "📦 inside colour"); }
    E.pages.go(io);
    if (s.background.color || s.background.gradient) paintArt(E, s.background, "📦 outside colour");
    const meas = measurer(E), placed = [], rep = [], skipped = [];
    for (const name of Object.keys(s.panels)) {
      const p = (bx.panels || []).find((q) => q.name === name && !q.hidden); if (!p) { skipped.push(name); continue; }
      const f = frameOf(bx, p, bx.outside, 3.5); if (!f) { skipped.push(name); continue; }
      const r = placeSide(s.panels[name], f, meas, name); placed.push(...r.layers);
      rep.push({ panel: name, turned: f.rot, size_mm: [Math.round(f.w / bx.kx), Math.round(f.h / bx.kx)], layers: r.layers.map((l) => l.name.replace(name + " · ", "")) });
    }
    const pid = (S.pages.list[io] || {}).id, pname = (S.pages.list[io] || {}).name;
    const r = addLayers(E, placed, `🎯 ${s.title}: ${placed.length} layers on ${rep.length} panels`);
    if (V && E.boxView && E.boxView.refreshAll) E.boxView.refreshAll().catch(() => null);
    return { panels: rep, skipped, waits: r.waits.map((w) => Object.assign({ page: pid, pageName: pname }, w)), layers: r.made.length };
  }
  /** THE RUN: the blank in the Sketcher -> the image editor -> every panel filled -> the AI pictures queued */
  async function run(E, specIn, opts) {
    const o = opts || {}, s = normBox(specIn);
    if (!Object.keys(s.panels).length) throw new Error("the box design has no panels");
    return busy("🎯 Designing the box - " + s.title, async () => {
      const P = await sketcher();
      const sid = await root.PPBoxGen.make(s.box); await idle(); await wait(300);
      const so = sid != null && P.state.M.solids.find((x) => x.id === sid); if (!so) throw new Error("the box generator did not make the blank");
      await root.PPNet.open(so); for (let i = 0; i < 60 && !(root.PPNet.state.net && root.PPNet.state.so && root.PPNet.state.so.id === sid); i++) await wait(150);
      const d = await root.PPNet.designInEditor(); if (!d) throw new Error("the box did not reach the image editor");
      const r = fill(E, s), PD = root.PCDesign;
      if (r.waits.length && PD && PD.expect) { PD.expect(r.waits, s.title); if (o.generate !== false) PD.queueAll(E, r.waits.slice()); }
      const G = root.PPBoxGen, n = G.netOf(s.box), style = (G.STYLES.find((x) => x[0] === s.box.style) || [0, s.box.style])[1];
      say(E, `🎯 ${s.title}: a ${style} ${s.box.L} × ${s.box.W} × ${s.box.H} mm (${n.stock.label}) - ${r.layers} layers on ${r.panels.map((p) => p.panel).join(", ")}${r.waits.length ? ` - ${r.waits.length} AI picture${r.waits.length > 1 ? "s" : ""} on the way` : ""}; 📤 Put on the box when you like it`);
      return { did: "designed the box " + s.title, box: Object.assign({}, s.box, { flat_mm: [Math.round(n.size.w), Math.round(n.size.h)], solid: so.name }), page: { w: E.S.w, h: E.S.h, dpi: d.dpi },
        panels: r.panels, skipped: r.skipped, generating: r.waits.map((w) => ({ layer: w.name, prompt: String(w.prompt).slice(0, 160) })) };
    });
  }
  /** File ▸ 📦 Design a Box from a Brief… - the same without a 🎯 goal: your brief -> POST /api/design/box -> run */
  async function fromBrief(E, brief) {
    const b = String(brief || "").trim(); if (!b) return null;
    const llm = root.document.getElementById("llmSel");
    try {
      const j = await busy("📦 Designing the box - the LLM picks the box and writes its panels", async () => {
        const r = await root.fetch("/api/design/box", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ brief: b, llm_file: (llm && llm.value) || "" }) });
        return r.json().catch(() => ({ ok: false, error: "HTTP " + r.status }));
      });
      if (!j.ok) throw new Error(j.error || "the designer did not answer");
      return await run(E, j.spec);
    } catch (e) { say(E, "📦 " + (e.message || e)); return null; }
  }
  /* ---- 3.414.0: ✔ the safe-zone check, ▥ the barcode into the box */
  /** every layer (groups opened) with what it shows on the page: {L, name, b} - b from its pixels (alpha > 8, every 3rd px) */
  function pageItems(E) {
    const S = E.S, out = [], walk = (ls) => (ls || []).forEach((L) => {
      if (!L || L.visible === false) return;
      if (L.type === "group" || L.kids || L.layers) return walk(L.kids || L.layers);
      const cv = L.canvas; if (!cv || !cv.width) return;
      const g = cv.getContext("2d"), W = cv.width, H = cv.height, d = g.getImageData(0, 0, W, H).data, ox = +L.x || 0, oy = +L.y || 0;
      let x0 = W, y0 = H, x1 = -1, y1 = -1;
      for (let y = 0; y < H; y += 3) for (let x = 0; x < W; x += 3) if (d[(y * W + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 >= 0) out.push({ L, name: L.name || "layer", b: { x: ox + x0, y: oy + y0, w: x1 - x0 + 3, h: y1 - y0 + 3 } });
    });
    walk(S.layers);
    return out;
  }
  function outsidePage(E) {
    const S = E.S, bx = S.boxNet; if (!bx) throw new Error("the picture open is not a box from the Sketcher (📦 Net & mockup ▸ 🎨 Design in the editor)");
    const io = S.pages.list.findIndex((p) => p.id === bx.pageIds[bx.outside]); if (io < 0) throw new Error("the box's Outside page is gone");
    if (S.pages.index !== io && E.pages.go) E.pages.go(io);
    return bx;
  }
  function check(E) {
    let bx; try { bx = outsidePage(E); } catch (e) { say(E, "✔ " + e.message); return null; }
    const frames = (bx.panels || []).filter((p) => !p.hidden).map((p) => ({ name: p.name, f: frameOf(bx, p, bx.outside, 0) })).filter((x) => x.f);
    const issues = safeIssues(frames, pageItems(E), 3);
    const W = (E.doc && E.doc.defaultView) || root, msg = issues.length
      ? "✔ " + issues.length + " layer(s) too near a cut or a fold (keep 3 mm inside each panel):\n" + issues.slice(0, 25).map((x) => "• " + x.layer + " - " + x.panel + ", " + (x.mm < 0 ? "over the edge" : x.mm + " mm in")).join("\n")
      : "✔ every layer sits at least 3 mm inside its panel - nothing too near a cut or a fold";
    say(E, msg.split("\n")[0]);
    if (W.appNote) W.appNote(msg, "✔ The box's safe zone");
    return issues;
  }
  async function barcode(E, text) {
    let bx; try { bx = outsidePage(E); } catch (e) { say(E, "▥ " + e.message); return 0; }
    if (!E.barcode || !E.barcode.make) { say(E, "▥ the barcode tool is not loaded"); return 0; }
    const t = String(text || "").trim(); if (!t) return 0;
    const areas = pageItems(E).filter((x) => /barcode area$/i.test(x.name)), kind = barcodeKind(t);
    if (!areas.length) { say(E, "▥ no \"Barcode area\" on this box - draw a white box, select it and use ▥ Barcode / QR Code ▸ ⬚ Into the selection"); return 0; }
    let n = 0;
    for (const a of areas) {
      const inset = Math.min(a.b.w, a.b.h) * 0.08;
      try { await E.barcode.make({ kind, text: t.replace(/\s/g, kind === "ean13" ? "" : " "), box: { x: a.b.x + inset, y: a.b.y + inset, w: a.b.w - 2 * inset, h: a.b.h - 2 * inset }, color: "#000000" }); n++; }
      catch (e) { say(E, "▥ " + e.message); return n; }
    }
    pageItems(E).filter((x) => /· barcode$/i.test(x.name) && x.L.text && /\[barcode\]/i.test(x.L.text.str || "")).forEach((x) => { x.L.visible = false; });   // the placeholder
    if (E.render) E.render(); if (E.renderLayersPanel) E.renderLayersPanel();
    say(E, "▥ " + (kind === "ean13" ? "EAN-13 " : "a QR code ") + "in " + n + " barcode area(s) - the [Barcode] placeholder hidden");
    if (root.H3TestEvent) root.H3TestEvent("box_barcode", n);
    return n;
  }
  function askBarcode(E) {
    const W = (E.doc && E.doc.defaultView) || root;
    return (W.H3Ask ? W.H3Ask.text("▥ The box's barcode", "Your EAN-13 number (12 or 13 digits - from GS1) or, for a QR code, a web address or text", "") : Promise.resolve(null)).then((t) => (t ? barcode(E, t) : 0));
  }
  function install(E) {
    if (!E || !E.ui || !E.ui.addCmd || E.boxDesign) return;
    E.ui.addCmd("file.boxbrief", "📦 Design a Box from a Brief…", "", () => {
      const w = (E.doc && E.doc.defaultView) || root; (w.H3Ask ? w.H3Ask.text("📦 Design a box", "📦 What box should I design? Say what goes in it, the brand and its look - I pick the box style and size, make the dieline and design every panel", "A box for 6 handmade soaps, eco brand \"Fern & Stone\", greens and kraft") : Promise.resolve(null)).then((b) => { if (b) fromBrief(E, b); });
    }, null, ["File", "file.designbrief"]);
    // 3.414.0: ✔ the safe-zone check and ▥ the barcode into the box
    E.ui.addCmd("file.boxcheck", "✔ Check the box (safe zone)", "", () => check(E), { enabled: () => !!(E.S && E.S.boxNet) }, ["File", "file.boxbrief"]);
    E.ui.addCmd("file.boxbarcode", "▥ Barcode into the box…", "", () => askBarcode(E), { enabled: () => !!(E.S && E.S.boxNet) }, ["File", "file.boxcheck"]);
    E.boxDesign = { run: (s, o) => run(E, s, o), fill: (s) => fill(E, normBox(s)), fromBrief: (b) => fromBrief(E, b), check: () => check(E), barcode: (t) => barcode(E, t) };
  }
  root.PCBoxDesign = Object.assign({ install, run, fill, fromBrief, sketcher }, pure);
})(typeof window !== "undefined" ? window : globalThis);
