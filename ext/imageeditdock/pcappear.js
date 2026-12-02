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
  /** 3.117.0: the gradient (or mesh) a fill item paints with, or null (a flat colour) */
  const gradOf = (s, it) => (it.k === "fill" ? (it.g ? { fill: it.c || "#000000", fillGrad: it.g } : null) : it.k === "base-fill" && (s.fillGrad || s.meshFill) ? { fill: s.fill, fillGrad: s.fillGrad || null, meshFill: s.meshFill || null } : null);
  /** the box a shape's gradient spans (what drawShape uses: the path's box, else x / y / w / h) */
  function boxOf(s) {
    const Q = root.PCPath;
    if (s.kind === "path" && Q && Q.bbox) { const t = JSON.parse(JSON.stringify(s)); if (Q.fitShape) Q.fitShape(t); const b = Q.bbox(t.path); if (b) return b; }
    return { x: Math.min(s.x, s.x + s.w), y: Math.min(s.y, s.y + s.h), w: Math.abs(s.w), h: Math.abs(s.h) };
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
      } else if ((it.k === "fill" || it.k === "base-fill") && +it.off > 0 && gradOf(s, it) && root.PCDoc && root.PCDoc.gradStyle) {
        // 3.117.0: a grown GRADIENT fill - the grown shape as a mask, the gradient over the shape's box through it (no flat ring)
        draw0(tg, Object.assign({}, o, { fill: "#000000", stroke: "#000000", fillGrad: null, meshFill: null }));
        tg.globalCompositeOperation = "source-in"; const b = boxOf(s), pad = +it.off + 2;
        tg.fillStyle = root.PCDoc.gradStyle(tg, gradOf(s, it), b); tg.fillRect(b.x - pad, b.y - pad, b.w + 2 * pad, b.h + 2 * pad); tg.globalCompositeOperation = "source-over";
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

  /* ================================ SVG (3.117.0) ================================ */
  let uid = 0;
  const r3 = (v) => Math.round(v * 1000) / 1000, xa = (t) => String(t == null ? "" : t).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  /** a gradient as an SVG paint server over the box (userSpaceOnUse - the same coordinates as on the canvas) -> {def, url} */
  function svgGrad(gr, fill, b) {
    const id = "apg" + (++uid);
    const stops = Array.isArray(gr.stops) && gr.stops.length > 1 ? gr.stops.map((q) => `<stop offset="${r3(+q.t || 0)}" stop-color="${xa(q.c || "#000000")}"${q.a != null && q.a < 1 ? ` stop-opacity="${r3(+q.a)}"` : ""}/>`).join("")
      : Array.isArray(gr.css) && gr.css.length > 1 ? gr.css.map(([t, c]) => `<stop offset="${r3(+t)}" stop-color="${xa(c)}"/>`).join("")
      : `<stop offset="0" stop-color="${xa(gr.c1 || fill || "#000000")}"/><stop offset="1" stop-color="${xa(gr.c2 || "#ffffff")}"/>`;
    if (gr.type === "radial" || gr.type === "diamond") {
      const cx = gr.x0 != null ? +gr.x0 : b.x + b.w / 2, cy = gr.y0 != null ? +gr.y0 : b.y + b.h / 2, r = gr.x1 != null ? Math.hypot(+gr.x1 - cx, +gr.y1 - cy) : Math.max(b.w, b.h) / 2;
      return { def: `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${r3(cx)}" cy="${r3(cy)}" r="${r3(Math.max(0.5, r))}">${stops}</radialGradient>`, url: `url(#${id})` };
    }
    let x0, y0, x1, y1;
    if (gr.x0 != null && gr.x1 != null) { x0 = +gr.x0; y0 = +gr.y0; x1 = +gr.x1; y1 = +gr.y1; }
    else { const a = (+gr.angle || 0) * Math.PI / 180, cx = b.x + b.w / 2, cy = b.y + b.h / 2, r = Math.abs(b.w * Math.cos(a)) / 2 + Math.abs(b.h * Math.sin(a)) / 2; x0 = cx - Math.cos(a) * r; y0 = cy + Math.sin(a) * r; x1 = cx + Math.cos(a) * r; y1 = cy - Math.sin(a) * r; }
    return { def: `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${r3(x0)}" y1="${r3(y0)}" x2="${r3(x1)}" y2="${r3(y1)}">${stops}</linearGradient>`, url: `url(#${id})` };
  }
  /** the shape's outline as SVG path data: the whole path (outlines) and its closed parts (fills) */
  function pathsOf(s) {
    const Q = root.PCPath; if (!Q || !Q.toSvg) return null;
    const t = JSON.parse(JSON.stringify(s)); let p;
    if (t.kind === "path") { if (Q.fitShape) Q.fitShape(t); p = t.path; } else p = Q.fromShape(t);
    if (!p || !p.subs || !p.subs.length) return null;
    return { all: Q.toSvg(p), fill: Q.toSvg(Q.fillPathOf ? Q.fillPathOf(p) : { subs: p.subs.filter((q) => q.closed) }) };
  }
  /** the stack as SVG markup (a <g>): every item in order, each in a <g> with its opacity, blend, shift and blur; grown /
   *  shrunk fills and moved outlines through masks - so a stack with effects stays vector in an SVG */
  function svgShape(s) {
    const P = pathsOf(s); if (!P) return "";
    const B = root.PCBez, b = boxOf(s), defs = [], out = [];
    for (const it of items(s)) {
      if (it.on === false) continue;
      const o = itemShape(s, it); if (!o) continue;
      const fillish = it.k === "fill" || it.k === "base-fill", off = +it.off || 0;
      let body = "";
      if (fillish) {
        const gr = gradOf(s, it), G = gr && gr.fillGrad ? svgGrad(gr.fillGrad, gr.fill, b) : null; if (G) defs.push(G.def);
        const paint = G ? G.url : xa(it.k === "fill" ? it.c || "#000000" : s.fill || "#000000");
        if (off < 0) { const m = "apm" + (++uid); defs.push(`<mask id="${m}" maskUnits="userSpaceOnUse"><path d="${P.fill}" fill="#fff"/><path d="${P.all}" fill="none" stroke="#000" stroke-width="${r3(-2 * off)}" stroke-linejoin="round"/></mask>`); body = `<path d="${P.fill}" fill="${paint}" mask="url(#${m})"/>`; }
        else body = `<path d="${P.fill}" fill="${paint}"${off > 0 ? ` stroke="${paint}" stroke-width="${r3(2 * off)}" stroke-linejoin="round"` : ""}/>`;
      } else {
        const w = it.k === "stroke" ? Math.max(0.1, +it.w || 1) : (s.kind === "line" ? Math.max(1, s.strokeW || 4) : s.strokeOn ? +s.strokeW || 0 : 0);
        const col = it.k === "stroke" ? it.c || "#000000" : s.kind === "line" ? (s.strokeOn ? s.stroke : s.fill) || "#000000" : s.stroke || "#000000";
        if (!(w > 0)) continue;
        if (off) {   // a moved outline: a ring - the wide stroke minus the narrow one, cut to the outside / inside
          const r = ringWidths(w, off), m = "apm" + (++uid), closed = s.kind !== "line" && !s.line;
          defs.push(`<mask id="${m}" maskUnits="userSpaceOnUse"><path d="${P.all}" fill="none" stroke="#fff" stroke-width="${r3(r.outer)}" stroke-linejoin="round" stroke-linecap="round"/>${r.inner > 0 ? `<path d="${P.all}" fill="none" stroke="#000" stroke-width="${r3(r.inner)}" stroke-linejoin="round" stroke-linecap="round"/>` : ""}${closed && off > 0 ? `<path d="${P.fill}" fill="#000"/>` : ""}</mask>`);
          let clip = "";
          if (closed && off < 0) { const c = "apc" + (++uid); defs.push(`<clipPath id="${c}"><path d="${P.fill}"/></clipPath>`); clip = ` clip-path="url(#${c})"`; }
          const pad = r.outer;
          body = `<rect x="${r3(b.x - pad)}" y="${r3(b.y - pad)}" width="${r3(b.w + 2 * pad)}" height="${r3(b.h + 2 * pad)}" fill="${xa(col)}" mask="url(#${m})"${clip}/>`;
        } else if (o.line && B && B.svgLine) body = B.svgLine(Object.assign({}, o, { appear: null })).replace(/ data-bitgen-vline="[^"]*"/, "");   // a vector line: its arrowheads, dashes, profile
        else body = `<path d="${P.all}" fill="none" stroke="${xa(col)}" stroke-width="${r3(w)}" stroke-linejoin="round" stroke-linecap="round"${o.dash ? ` stroke-dasharray="${r3(w * 3)} ${r3(w * 2)}"` : ""}/>`;
      }
      const at = [];
      if (it.a != null && +it.a < 1) at.push(`opacity="${r3(Math.max(0, +it.a))}"`);
      if (it.b && it.b !== "normal") at.push(`style="mix-blend-mode:${it.b}"`);
      if (+it.dx || +it.dy) at.push(`transform="translate(${r3(+it.dx || 0)} ${r3(+it.dy || 0)})"`);
      if (+it.blur > 0) { const f = "apf" + (++uid); defs.push(`<filter id="${f}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${r3(+it.blur)}"/></filter>`); at.push(`filter="url(#${f})"`); }
      out.push(at.length ? `<g ${at.join(" ")}>${body}</g>` : body);
    }
    // a vector line keeps its settings for coming back in (data-bitgen-vline, + the stack)
    let data = "";
    if (s.line && B && B.svgLine) { const m = /data-bitgen-vline="([^"]*)"/.exec(B.svgLine(Object.assign({}, s, { appear: null }))); if (m) { try { const j = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&amp;/g, "&")); j.appear = s.appear; data = ` data-bitgen-vline="${xa(JSON.stringify(j))}"`; } catch (e) { /* plain */ } } }
    return `<g${data}>${defs.length ? `<defs>${defs.join("")}</defs>` : ""}${out.join("")}</g>`;
  }
  /** a layer with an appearance as SVG (its opacity too) - null when it has no stack of its own */
  function svgFor(L) {
    if (!L || L.type !== "shape" || !L.shape || !extra(L.shape)) return null;
    const a = L.opacity == null ? 1 : +L.opacity, m = svgShape(L.shape);
    return m ? (a < 1 ? `<g opacity="${r3(a)}">${m}</g>` : m) : null;
  }

  /* ================================ TYPE (3.117.0) ================================ */
  /** a type layer's stack: the type as it is drawn ("base-fill") + fills and outlines worked out from its letters' shape */
  const textItems = (t) => (t && Array.isArray(t.appear) && t.appear.length ? t.appear : [{ k: "base-fill", on: true }]);
  const textExtra = (t) => !!(t && Array.isArray(t.appear) && t.appear.length && !(t.appear.length === 1 && t.appear[0].k === "base-fill" && t.appear[0].on !== false && plainItem(t.appear[0])));
  /** signed distance to the letters' edge (px; < 0 inside) from an inside mask - edt = PCBlend.edt (distance to set pixels) */
  function sdOf(inside, W, H, edt) {
    const dIn = edt(inside, W, H), out = new Uint8Array(W * H); for (let i = 0; i < out.length; i++) out[i] = inside[i] ? 0 : 1;
    const dOut = edt(out, W, H), sd = new Float32Array(W * H);
    for (let i = 0; i < sd.length; i++) sd[i] = inside[i] ? -(dOut[i] - 0.5) : dIn[i] - 0.5;
    return sd;
  }
  /** how much of a pixel a fill grown by `off` covers / an outline `w` wide, `off` from the edge (anti-aliased, 0..1) */
  const coverFill = (sd, off) => Math.max(0, Math.min(1, 0.5 - (sd - (+off || 0))));
  const coverStroke = (sd, w, off) => Math.max(0, Math.min(1, Math.max(0.1, +w || 1) / 2 + 0.5 - Math.abs(sd - (+off || 0))));
  /** pcdoc.rasterize: a type layer with a stack - its letters as drawn, then each item worked out from their shape */
  function textStack(L, c) {
    const t = L && L.text; if (!textExtra(t) || !c || !c.getContext) return false;
    const edt = root.PCBlend && root.PCBlend.edt; if (!edt) return false;
    const W = c.width, H = c.height, g = c.getContext("2d"), all = g.getImageData(0, 0, W, H).data;
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (all[(y * W + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return false;
    const list = textItems(t), m = 2 + Math.max(0, ...list.map((it) => Math.abs(+it.off || 0) + (it.k === "stroke" ? +it.w || 1 : 0) + 3 * (+it.blur || 0) + Math.abs(+it.dx || 0) + Math.abs(+it.dy || 0)));
    const bx = Math.max(0, Math.floor(x0 - m)), by = Math.max(0, Math.floor(y0 - m)), bw = Math.min(W, Math.ceil(x1 + m + 1)) - bx, bh = Math.min(H, Math.ceil(y1 + m + 1)) - by;
    const base = g.getImageData(bx, by, bw, bh), inside = new Uint8Array(bw * bh);
    for (let i = 0; i < inside.length; i++) inside[i] = base.data[i * 4 + 3] > 127 ? 1 : 0;
    const sd = sdOf(inside, bw, bh, edt), res = mk(c, bw, bh), rg = res.getContext("2d");
    const box = { x: x0 - bx, y: y0 - by, w: x1 - x0 + 1, h: y1 - y0 + 1 };
    for (const it of list) {
      if (it.on === false) continue;
      const tc = mk(c, bw, bh), tg = tc.getContext("2d");
      if (it.k === "base-fill" && !+it.off) tg.putImageData(base, 0, 0);
      else {
        const id = tg.createImageData(bw, bh), st = it.k === "stroke" || it.k === "base-stroke";
        for (let i = 0; i < sd.length; i++) id.data[i * 4 + 3] = Math.round(255 * (st ? coverStroke(sd[i], it.w, it.off) : coverFill(sd[i], it.off)));
        tg.putImageData(id, 0, 0); tg.globalCompositeOperation = "source-in";
        const col = it.k === "base-fill" ? t.color || "#000000" : it.c || "#000000";
        tg.fillStyle = it.k === "fill" && it.g && root.PCDoc && root.PCDoc.gradStyle ? root.PCDoc.gradStyle(tg, { fill: col, fillGrad: it.g }, box) : col;
        tg.fillRect(0, 0, bw, bh); tg.globalCompositeOperation = "source-over";
      }
      rg.save(); rg.globalAlpha = it.a == null ? 1 : Math.max(0, Math.min(1, +it.a)); rg.globalCompositeOperation = compOf(it.b);
      if (+it.blur > 0) rg.filter = `blur(${+it.blur}px)`;
      rg.drawImage(tc, +it.dx || 0, +it.dy || 0); rg.restore();
    }
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.drawImage(res, bx, by); g.restore();
    return true;
  }

  /* ================================ print PDF (3.119.0) ================================ */
  const PDF_BM = { multiply: "Multiply", screen: "Screen", overlay: "Overlay", darken: "Darken", lighten: "Lighten", "color-dodge": "ColorDodge", "color-burn": "ColorBurn", "hard-light": "HardLight", "soft-light": "SoftLight", difference: "Difference", exclusion: "Exclusion", hue: "Hue", saturation: "Saturation", color: "Color", luminosity: "Luminosity" };
  /** a blend name -> the PDF's /BM name (normal / unknown = null) */
  const pdfBM = (b) => PDF_BM[b] || null;
  /** two offset outlines as ONE path for an even-odd fill (the ring between them) */
  const ringPath = (outer, inner) => ({ subs: (outer ? outer.subs : []).concat(inner ? inner.subs : []) });
  /** the stack for a print PDF, in order: vector pieces {t: "vec", items (the recorder's), with v.bm for a blend} and,
   *  only for an item that cannot be a vector (a blur, a gradient), {t: "pic", it} for the export to draw as a picture.
   *  A shrunk fill = the outline offset inward (offsetPath); a moved outline = the ring between two offsets, filled
   *  even-odd; a shift = the recorder's transform; opacity = its alpha. rec(fn) -> a recorder fn drew on ({items, bad});
   *  draw0 = pcdoc.drawShape; offsetPath = PCShapeOps.offsetPath */
  function pdfPieces(s, rec, draw0, offsetPath) {
    const Q = root.PCPath, out = [], P0 = pathsOfObj(s);
    const vec = (items) => { const last = out[out.length - 1]; if (last && last.t === "vec") last.items.push(...items); else out.push({ t: "vec", items: items.slice() }); };
    for (const it of items(s)) {
      if (it.on === false) continue;
      const o = itemShape(s, it); if (!o) continue;
      if (+it.blur > 0) { out.push({ t: "pic", it }); continue; }
      const fillish = it.k === "fill" || it.k === "base-fill", off = +it.off || 0, closed = s.kind !== "line" && !s.line;
      let geo = null;
      if (fillish && off < 0) { const p = P0 && offsetPath ? offsetPath(P0.fill, off) : null; if (!p) continue; geo = { path: p, rule: "nonzero", col: it.k === "fill" ? it.c : s.fill }; }
      else if (!fillish && off) {
        const w = it.k === "stroke" ? Math.max(0.1, +it.w || 1) : s.strokeOn ? +s.strokeW || 0 : 0; if (!(w > 0)) continue;
        if (!closed || !P0 || !offsetPath) { out.push({ t: "pic", it }); continue; }
        const d = Math.abs(off), h = w / 2, oP = (v) => (Math.abs(v) < 1e-6 ? P0.fill : offsetPath(P0.fill, v));
        const outer = off > 0 ? oP(d + h) : (d - h > 0 ? oP(-(d - h)) : P0.fill), inner = off > 0 ? (d - h > 0 ? oP(d - h) : P0.fill) : oP(-(d + h));
        if (!outer) continue;
        geo = { path: ringPath(outer, inner), rule: "evenodd", col: it.k === "stroke" ? it.c : s.stroke };
      }
      const R = rec((g) => {
        g.globalAlpha = it.a == null ? 1 : Math.max(0, Math.min(1, +it.a));
        if (+it.dx || +it.dy) g.translate(+it.dx || 0, +it.dy || 0);
        if (geo) { Q.traceAll(g, geo.path); g.fillStyle = geo.col || "#000000"; g.fill(geo.rule); }
        else drawPlain(g, o, draw0);
      });
      if (!R || R.bad || !R.items.length) { out.push({ t: "pic", it }); continue; }
      const bm = pdfBM(it.b); if (bm) R.items.forEach((v) => { v.bm = bm; });
      vec(R.items);
    }
    return out;
  }
  /** the shape's outline as a path object (the whole path + its closed parts) */
  function pathsOfObj(s) {
    const Q = root.PCPath; if (!Q) return null;
    const t = JSON.parse(JSON.stringify(s)); let p;
    if (t.kind === "path") { if (Q.fitShape) Q.fitShape(t); p = t.path; } else p = Q.fromShape(t);
    if (!p || !p.subs || !p.subs.length) return null;
    return { all: p, fill: Q.fillPathOf ? Q.fillPathOf(p) : { subs: p.subs.filter((q) => q.closed) } };
  }
  /** a type layer's stack as a shape stack over its letters' outlines (path from PCType.outlinesOf): the type's own look
   *  = a fill in its colour - so type with a stack exports as vectors too */
  function textAsShape(t, path) {
    return { kind: "path", path, fill: t.color || "#000000", fillOn: true, stroke: "#000000", strokeW: 0, strokeOn: false, appear: clone(textItems(t)) };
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
    const ok = (L) => !!(L && ((L.type === "shape" && L.shape && !L.shape.dim && !L.vblend && !L.lpaint) || (L.type === "text" && L.text)));   // 3.117.0: + type
    const isT = (L) => L.type === "text";
    const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const target = () => (ok(E.layer()) ? E.layer() : null);
    /** the active shape's stack changed (one undo step) */
    function setList(L, label, list) {
      E.setLayer(L, label, (x) => { if (isT(x)) x.text = Object.assign({}, x.text, { appear: list && list.length ? list : null }); else x.shape = Object.assign({}, x.shape, { appear: list && list.length ? list : null }); });
      refreshPanel();
    }
    const listOf = (L) => clone(isT(L) ? textItems(L.text) : items(L.shape));
    const apOf = (L) => (isT(L) ? L.text.appear : L.shape.appear);
    const NAMES = { "base-fill": "Fill (the shape's)", "base-stroke": "Outline (the shape's)", fill: "Fill", stroke: "Outline" };
    function row(L, it, i) {
      const s = isT(L) ? { fill: L.text.color, stroke: "#000000", strokeW: 0 } : L.shape, base = isBase(it), fillish = it.k === "fill" || it.k === "base-fill", col = it.k === "base-fill" ? s.fill : it.k === "base-stroke" ? s.stroke : it.c;
      const IN = "width:58px;min-width:0;padding:2px 4px;box-sizing:border-box";
      const num = (f, v, step, t, lab) => `<label title="${t}" style="display:inline-flex;align-items:center;gap:3px;white-space:nowrap">${lab}<input data-ap="${f}" type="number" step="${step}" value="${v == null ? "" : v}" style="${IN}"></label>`;
      return `<div data-ai="${i}" style="border-top:1px solid var(--pc-line,#444);padding:4px 0">
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
          <input type="checkbox" data-ap="on" ${it.on === false ? "" : "checked"} title="Shown">
          <span style="width:9.5em;${base ? "font-style:italic" : "font-weight:600"}">${fillish ? "▧" : "▢"} ${isT(L) && it.k === "base-fill" ? "Type (as it is)" : NAMES[it.k]}</span>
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
    const sig = (L) => (!L ? "" : isT(L) ? L.id + ":" + JSON.stringify(L.text.appear || null) + L.text.color : L.id + ":" + JSON.stringify(L.shape.appear || null) + JSON.stringify([L.shape.fill, L.shape.stroke, L.shape.strokeW, L.shape.strokeOn]));
    function refreshPanel() {
      const d = doc.getElementById("pcApDlg"); if (!d) return;
      const L = target(), box = d.querySelector("#apList");
      seen = sig(L);
      if (!L) { box.innerHTML = `<div style="color:var(--pc-dim,#999);padding:6px 0">Pick a shape (a rectangle, an ellipse, a curve, a line …) or a type layer to see its appearance.</div>`; return; }
      const list = listOf(L);
      // the top of the stack first, as it is seen
      box.innerHTML = `<div style="color:var(--pc-dim,#999);margin:2px 0">${esc(L.name)} - top first</div>` + list.map((it, i) => [it, i]).reverse().map(([it, i]) => row(L, it, i)).join("");
      box.querySelectorAll("[data-ai]").forEach((r) => {
        const i = +r.dataset.ai;
        r.querySelectorAll("[data-ap]").forEach((inp) => {
          inp.onchange = () => {
            const T = target(); if (!T) return; const l = listOf(T), it = l[i], f = inp.dataset.ap, v = inp.type === "checkbox" ? inp.checked : inp.value;
            if (f === "c" && it.k === "base-fill" && isT(T)) return E.setLayer(T, "type colour", (x) => { x.text = Object.assign({}, x.text, { color: v }); }), refreshPanel();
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
      const look = k === "stroke" ? { c: S.fg || "#000000", w: isT(L) ? 3 : Math.max(2, (+L.shape.strokeW || 2) * 2) } : { c: S.fg || "#808080" };
      setList(L, k === "stroke" ? "appearance: new outline" : "appearance: new fill", isT(L) ? clone(textItems(L.text)).concat([add([], k, look).pop()]) : add(L.shape.appear, k, look));
      say(k === "stroke" ? "Appearance: a new outline on top - ↓ moves it under the shape's own" : "Appearance: a new fill on top");
    }
    function clear() { const L = target(); if (!L || !apOf(L)) return; setList(L, "appearance: clear", null); say("Appearance: the shape's plain fill and outline again"); }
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
      timer = setInterval(() => { if (!doc.getElementById("pcApDlg")) { clearInterval(timer); timer = null; return; } if (sig(target()) !== seen && !d.contains(doc.activeElement)) refreshPanel(); }, 400);
      return d;
    }
    E.ui.addCmd("win.appearance", "◈ Appearance…", "", panel, {});
    const Wm = E.ui.MENUS.find(([x]) => x === "Window"); if (Wm) { const at = Wm[1].indexOf("win.symbols"); Wm[1].splice(at >= 0 ? at + 1 : Wm[1].length, 0, "win.appearance"); }
    E.appearance = { panel, refreshPanel, addItem, clear, setList, target };
  }

  const api = { BLENDS, items, extra, plainItem, vectorOK, compOf, itemShape, ringWidths, add, move, remove, dup, draw, gradOf, boxOf, svgGrad, svgShape, svgFor, textItems, textExtra, sdOf, coverFill, coverStroke, textStack, pdfBM, ringPath, pdfPieces, textAsShape, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.document) root.PCAppear = api;
})(typeof window !== "undefined" ? window : globalThis);
