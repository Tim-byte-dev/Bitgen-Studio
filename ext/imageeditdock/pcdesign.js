/* pcdesign.js — 🎨 DESIGN FROM A BRIEF (3.349.0), window.PCDesign: the image editor builds a whole designed piece - a poster, a flyer,
 * business cards, a banner, a social post - from a DESIGN SPEC a designer LLM wrote (lib/designBrief.js), layer by layer, with the
 * editor's own tools: text layers, vector shapes, gradient fills, drop shadows, strokes, glows - and an AI background.
 *
 * Tim (verbatim): "when the user is in goal mode and the user asks for a poster or business cards, can we get the llm to create the prompt
 * for the background and describe what needs to be done then python does it (like a smart macro) for example the user asks for a poster,
 * then python open image-editor if it is not open, generates a background layer, creates a new layer for the name, a new layer for the
 * title, a new layer for the text etc, new layers for footer, features etc, and then draws the text tool where it needs to be, draw shapes
 * as described by the llm on new layers, create shadows as described by the llm, use gradient fills as described by the llm etc. to make it
 * completely autonomous, it does a graphic designers job using bitgen studio tools ?"
 * (The editor lives in the page, so the macro runs here, in the page - the LLM writes WHAT, this file does it, the same every time.)
 *
 *   THE SPEC   {kind, size: "A3" | [w, h], title, background: {prompt, color, gradient}, layers: [bottom first]} - positions and sizes as
 *              SHARES of the page (x, w of its width; y, h and a text's size of its height; 0..1) or px (> 1.5); each layer named for
 *              its part (Title, Name, Date & place, Features, Footer …):
 *                text   {text, x, y, w, h?, size, font, weight, italic, color, align, leading, tracking, shadow, stroke, glow, gradient}
 *                       - wrapped to its box w, made smaller (to 55 %) until it fits h
 *                shape  {shape: rect | ellipse | line | triangle | polygon, x, y, w, h, radius, sides, fill, gradient, stroke, opacity,
 *                       shadow, glow, blend}
 *                image  {prompt, x, y, w, h, shape?: ellipse} - an AI picture generated into its box (a soft placeholder until then)
 *              3.534.0: + the editor's advanced tools on any layer (preset, clip, frame, blend, fade, path, warp, extrude, puzzle, cut …) - pccraft.js
 *              effects: shadow {color, opacity, angle, distance, size}, stroke {color, size}, glow {color, opacity, size},
 *              gradient {type: linear | radial, angle (as CSS: 180 = top to bottom, 90 = left to right), stops: ["#..", "#.."] | [[0, "#.."], [1, "#.."]]}
 *   BUILD      a new picture of the piece's size (its Background painted with the spec's gradient / colour), then every layer in ONE
 *              undo step; the AI pictures (the background's prompt, each image layer's) are queued through the prompt docker's own
 *              Generate (its image style, the picture's aspect picked for the moment - put back after) and each lands IN ITS LAYER, cover-
 *              fitted to its box, when it is done (takeGenerated - mount.js H3OnGenerated asks first).
 * 3.350.0 SIDES: "back": {background, layers} (or "pages": [...]) - a business card's back (always), an invitation's inside … each
 *              its own PAGE of the document (Front / Back, pcpages.js - the Pages panel shows them, ⤓ Export writes both to one PDF).
 * Pure (Node: scripts/test-design349.js, test-design350.js): SIZES, FONTS, normSpec, sideOf, wrapLines, fitText, gradOf, nearestAspect, sizeOf, slots.
 */
(function (root) {
  "use strict";
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  /** the pieces and their pages (px at print resolution: 150 dpi for posters / flyers, 300 dpi for cards) */
  // 3.528.0: the 4th = its dpi - the page of the document gets it, so a card proofs and prints at 90 × 55 mm (it was read at 150 dpi: a print PDF
  // of 180 × 110 mm, and 5 pt type passed as 10 pt); none = a piece for a screen
  const SIZES = {
    poster: [1754, 2480, "A3 poster", 150], a3: [1754, 2480, "A3", 150], a4: [1240, 1754, "A4", 150], a2: [2480, 3508, "A2", 150], a5: [874, 1240, "A5", 150],
    postcard: [1748, 1240, "Postcard 148 × 105 mm", 300], "greeting card": [1240, 1748, "Greeting card 105 × 148 mm", 300], letterhead: [1654, 2339, "A4 letterhead", 200], logo: [2000, 2000, "Logo"], sticker: [886, 886, "Sticker 75 × 75 mm", 300], label: [1181, 827, "Label 100 × 70 mm", 300], signage: [2480, 1754, "A3 sign", 150], sign: [2480, 1754, "A3 sign", 150],
    flyer: [1748, 2480, "A5 flyer", 300], "business card": [1063, 650, "Business card 90 × 55 mm", 300], card: [1063, 650, "Business card", 300],
    banner: [1920, 600, "Banner"], social: [1080, 1080, "Social post"], story: [1080, 1920, "Story"], thumbnail: [1280, 720, "Thumbnail"],
    invitation: [1240, 1748, "Invitation (A6)", 300], certificate: [2339, 1654, "Certificate (A4)", 200], menu: [1240, 1754, "Menu (A4)", 150], cover: [1500, 1500, "Cover"],
  };
  const FONTS = ["Arial", "Helvetica", "Georgia", "Times New Roman", "Verdana", "Impact", "Trebuchet MS", "Segoe UI", "Courier New", "Comic Sans MS"];
  const SHAPES = ["rect", "ellipse", "line", "triangle", "polygon"];
  // 3.534.0: 🎨 the editor's advanced tools on a layer (clip, frame, path text, presets, puzzle, planes, light …) - pccraft.js
  const CR = () => root.PCCraft || (typeof module !== "undefined" && module.exports && !(root.document && root.document.getElementById) ? require("./pccraft.js") : null);
  const isHex = (c) => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(c || "").trim());
  const col = (c, d) => { const s = String(c || "").trim(); if (isHex(s)) return s.length === 4 ? "#" + s.slice(1).split("").map((x) => x + x).join("") : s.toLowerCase(); if (/^rgba?\([\d\s.,%]+\)$/i.test(s)) return s; return d; };
  const num = (v, d) => (Number.isFinite(+v) ? +v : d);
  /** a share of the side (0..1.5) or px */
  const px = (v, side, d) => { if (typeof v === "string" && /%$/.test(v.trim())) return (parseFloat(v) / 100) * side; const n = num(v, d); return n == null ? n : Math.abs(n) <= 1.5 ? n * side : n; };
  /** the entry of SIZES a kind / size word means ("A3 landscape", "birthday card" …; whole words - a "design" is no sign) */
  const sizeName = (k) => (SIZES[k] ? k : Object.keys(SIZES).find((n) => new RegExp("(?:^|[^a-z0-9])" + n + "(?:s|$|[^a-z0-9])").test(k)) || "");
  /** the page size of a spec: [w, h] */
  function sizeOf(spec) {
    const s = spec || {}, z = s.size;
    if (Array.isArray(z) && z.length === 2 && z.every((v) => +v >= 16)) return [Math.round(clamp(+z[0], 16, 8000)), Math.round(clamp(+z[1], 16, 8000))];
    if (z && typeof z === "object" && +z.w >= 16 && +z.h >= 16) return [Math.round(clamp(+z.w, 16, 8000)), Math.round(clamp(+z.h, 16, 8000))];
    const k = String(z || s.kind || "poster").toLowerCase().trim(), hit = SIZES[sizeName(k) || "poster"];
    const land = /landscape/.test(String(s.orientation || "")) && hit[1] > hit[0], port = /portrait/.test(String(s.orientation || "")) && hit[0] > hit[1];
    return land || port ? [hit[1], hit[0]] : [hit[0], hit[1]];
  }
  /** 3.528.0: the page's resolution - what the brief's paper size says (spec.page.dpi), else the piece's own; 0 = a piece for a screen (pure) */
  function dpiOf(spec) {
    const s = spec || {}, d = s.page && +s.page.dpi; if (d >= 20 && d <= 600) return d;
    const named = String(typeof s.size === "string" ? s.size : "").toLowerCase().trim() || String(s.kind || "poster").toLowerCase().trim();
    const hit = SIZES[sizeName(named) || (typeof s.size === "string" ? "" : "poster")];
    return (hit && hit[3]) || 0;
  }
  /** a gradient as the shape's fillGrad {type, angle, css [[t, colour]]} (null = none) */
  function gradOf(g) {
    if (!g || typeof g !== "object") return null;
    let st = Array.isArray(g.stops) ? g.stops : Array.isArray(g.colors) ? g.colors : [g.from || g.c1, g.to || g.c2].filter(Boolean);
    st = st.map((q, i, a) => (Array.isArray(q) ? [clamp(num(q[0], i / Math.max(1, a.length - 1)), 0, 1), col(q[1], null)] : q && typeof q === "object" ? [clamp(num(q.t != null ? q.t : q.at, i / Math.max(1, a.length - 1)), 0, 1), col(q.color || q.c, null)] : [i / Math.max(1, a.length - 1), col(q, null)])).filter((q) => q[1]);
    if (st.length < 2) return null;
    return { type: g.type === "radial" ? "radial" : "linear", angle: 90 - num(g.angle, 180), css: st.slice(0, 8) };   // the spec's angle is CSS's (180 = top to bottom, 90 = left to right); the editor's is maths' (0 = to the right, 90 = up)
  }
  const effect = (e, H, kind) => {
    if (!e || typeof e !== "object") return null;
    if (kind === "shadow") return { color: col(e.color, "#000000"), opacity: clamp(num(e.opacity, 0.55), 0, 1), angle: num(e.angle, 120), distance: Math.round(clamp(px(e.distance, H, H * 0.006), 0, H * 0.1)), size: Math.round(clamp(px(e.size != null ? e.size : e.blur, H, H * 0.012), 0, H * 0.1)) };
    if (kind === "stroke") return { color: col(e.color, "#000000"), size: Math.round(clamp(px(e.size != null ? e.size : e.width, H, 2), 1, H * 0.03)), opacity: clamp(num(e.opacity, 1), 0, 1) };
    if (kind === "glow") return { color: col(e.color, "#ffffff"), opacity: clamp(num(e.opacity, 0.7), 0, 1), size: Math.round(clamp(px(e.size, H, H * 0.015), 1, H * 0.08)) };
    return null;
  };
  /** 3.457.0: a real picture for a layer / the background - only one bitGen serves (the site's pictures the designer gathered,
   *  /api/design/source - lib/designSources.js) or a data: picture; never an address on the internet (pure) */
  const srcOf = (v) => { const t = String(v || "").trim(); return /^\/api\/design\/source\?f=[^\s"'<>]+$/.test(t) || /^\/projrefs\/images\/[^\s"'<>]+$/.test(t) ||   /* 3.490.0: the reference docker's */ /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(t) ? t : ""; };
  /** a spec with sane values, in px (pure) */
  function normSpec(spec) {
    const s = spec && typeof spec === "object" ? spec : {};
    const [W, H] = sizeOf(s);
    // 3.350.0 (Tim: "business cards get a front but no back ... fix this"): a piece of several SIDES - "back": {background, layers} or
    // "pages": [{name, background, layers}] - each its own page of the document (pcpages.js); the top-level background / layers = the front
    const sides = Array.isArray(s.pages) && s.pages.length ? s.pages.slice(0, 8).map((pg, i) => Object.assign({ name: pg && pg.name ? pg.name : i ? "Page " + (i + 1) : "Front" }, pg))
      : [{ name: "Front", background: s.background, layers: s.layers, planes: s.planes, lighting: s.lighting || s.lights }].concat(s.back && typeof s.back === "object" ? [Object.assign({ name: "Back" }, s.back)] : []);
    const pages = sides.map((pg) => Object.assign({ name: String(pg.name || "Page").slice(0, 40) }, sideOf(pg, W, H)));
    if (pages.length > 1 && !pages.slice(1).some((pg) => pg.layers.length || pg.background.prompt || pg.background.src)) pages.length = 1;
    return { kind: String(s.kind || "poster").slice(0, 30), title: String(s.title || s.name || s.kind || "Design").slice(0, 80), w: W, h: H, dpi: dpiOf(s), background: pages[0].background, layers: pages[0].layers, pages };
  }
  /** one side: its background and layers in px */
  function sideOf(pg, W, H) {
    const bgi = pg.background && typeof pg.background === "object" ? pg.background : { color: pg.background };
    const bg = { prompt: String(bgi.prompt || "").trim().slice(0, 1500), color: col(bgi.color, "#1e2230"), gradient: gradOf(bgi.gradient), src: srcOf(bgi.src) };
    if (bg.src) bg.prompt = "";
    const C = CR(); if (C) { const k = C.clean(bgi, W, H, "image"); if (k && (k.puzzle || k.pattern)) bg.craft = { puzzle: k.puzzle || undefined, pattern: k.pattern || undefined }; if (bg.craft) for (const q of ["puzzle", "pattern"]) if (!bg.craft[q]) delete bg.craft[q]; }
    const layers = [];
    for (const l of (Array.isArray(pg.layers) ? pg.layers : []).slice(0, 40)) {
      if (!l || typeof l !== "object") continue;
      const type = l.type === "text" || l.text != null ? (l.type === "shape" ? "shape" : l.type === "image" ? "image" : "text") : l.type === "image" || (l.prompt && l.type !== "shape") ? "image" : "shape";
      const base = { type, name: String(l.name || (type === "text" ? String(l.text || "Text").slice(0, 24) : type === "image" ? "Picture" : "Shape")).slice(0, 60), opacity: clamp(num(l.opacity, 1), 0, 1), blend: (C ? C.blendOf(l.blend) : String(l.blend || "").slice(0, 20)) || "normal",
        x: px(l.x, W, 0), y: px(l.y, H, 0), w: px(l.w != null ? l.w : l.width, W, type === "text" ? W * 0.84 : W * 0.3), h: px(l.h != null ? l.h : l.height, H, type === "text" ? 0 : H * 0.1),
        shadow: effect(l.shadow, H, "shadow"), stroke: effect(l.outline || (type !== "shape" ? l.stroke : null), H, "stroke"), glow: effect(l.glow, H, "glow") };
      if (C) { const k = C.clean(l, W, H, type); if (k) { for (const q of Object.keys(k)) if (k[q] === null) delete k[q]; if (Object.keys(k).length) base.craft = k; } }
      if (type === "text") {
        const str = String(l.text == null ? "" : l.text).replace(/\\n/g, "\n").slice(0, 800); if (!str.trim()) continue;
        layers.push(Object.assign(base, { text: str, size: Math.round(clamp(px(l.size, H, H * 0.04), 6, H * 0.5)), font: String(l.font || "Arial").slice(0, 40), weight: Math.round(clamp(num(l.weight, l.bold ? 700 : 400), 100, 900) / 100) * 100,
          italic: !!l.italic, color: col(l.color, "#ffffff"), align: ["left", "center", "right"].includes(l.align) ? l.align : "left", leading: clamp(num(l.leading, 1.2), 0.8, 2.5), tracking: Math.round(clamp(num(l.tracking, 0), -100, 600)),
          upper: !!l.uppercase, gradient: gradOf(l.gradient) }));
      } else if (type === "image") {
        const src = srcOf(l.src), prompt = src ? "" : String(l.prompt || "").trim().slice(0, 1500); if (!prompt && !src) continue;
        layers.push(Object.assign(base, { prompt, src, shape: l.shape === "ellipse" || l.shape === "circle" ? "ellipse" : "rect", radius: px(l.radius, Math.min(base.w, base.h), 0) }));
      } else {
        const shape = l.shape === "circle" ? "ellipse" : SHAPES.includes(l.shape) ? l.shape : C && C.shapeName(l.shape) ? C.shapeName(l.shape) : l.shape === "rectangle" || l.shape === "box" ? "rect" : "rect";
        const sk = l.stroke && typeof l.stroke === "object" ? l.stroke : l.stroke ? { color: l.stroke, width: l.strokeW || l.strokeWidth } : null;
        layers.push(Object.assign(base, { shape, fill: col(l.fill || l.color, l.gradient ? "#ffffff" : "#3d7bd9"), fillOn: l.fill !== "none" && l.fill !== false, gradient: gradOf(l.gradient),
          radius: px(l.radius, Math.min(Math.abs(base.w), Math.abs(base.h)), 0), sides: Math.round(clamp(num(l.sides, 6), 3, 12)), points: l.points,
          line: sk ? { color: col(sk.color, "#000000"), width: Math.round(clamp(px(sk.width != null ? sk.width : sk.size, H, 2), 1, H * 0.05)) } : null, stroke: null }));
      }
    }
    // pieces taken out of the background's puzzle show a ground, not a hole in the paper: the picture is a layer of its own over it
    if (bg.craft && bg.craft.puzzle && bg.craft.puzzle.missing && (bg.src || bg.prompt)) { layers.unshift({ type: "image", name: "Puzzle picture", opacity: 1, blend: "normal", x: 0, y: 0, w: W, h: H, shadow: null, stroke: null, glow: null, prompt: bg.prompt, src: bg.src, shape: "rect", radius: 0, craft: { puzzle: bg.craft.puzzle } }); bg.prompt = bg.src = ""; delete bg.craft; }
    const page = C ? C.cleanPage(pg, W, H) : null;
    return Object.assign({ background: bg, layers }, page && (page.planes.length || page.lighting) ? { craft: page } : {});
  }
  /** a text broken into lines that fit maxW (measure(text) -> width; a word too long for the line stays on its own) (pure) */
  function wrapLines(str, maxW, measure) {
    const out = [];
    for (const para of String(str || "").split("\n")) {
      const words = para.split(/\s+/).filter(Boolean); if (!words.length) { out.push(""); continue; }
      let line = words[0];
      for (const w of words.slice(1)) { const t = line + " " + w; if (measure(t) <= maxW) line = t; else { out.push(line); line = w; } }
      out.push(line);
    }
    return out;
  }
  /** the size that fits: wrapped to w, at most h tall (0 = any), no word wider than w - shrinking to 55 % (pure) -> {size, lines} */
  function fitText(t, measureAt) {
    let size = t.size, lines = [];
    // a short line (a title, a name - up to 4 words, no line breaks) stays ONE line: smaller first (to 70 %), wrapped only if that is not enough
    if (!/\n/.test(t.text) && t.text.trim().split(/\s+/).length <= 4) {
      for (let k = 0; k < 6 && measureAt(t.text, size) > t.w && size > t.size * 0.7; k++) size = Math.max(6, Math.round(size * 0.94));
      if (measureAt(t.text, size) <= t.w) return { size, lines: [t.text] };
      size = t.size;
    }
    for (let k = 0; k < 14; k++) {
      const m = (s) => measureAt(s, size);
      lines = wrapLines(t.text, Math.max(10, t.w), m);
      const wide = lines.some((l) => m(l) > t.w * 1.02), tall = t.h > 0 && lines.length * size * t.leading > t.h * 1.02;
      if ((!wide && !tall) || size <= t.size * 0.55) break;
      size = Math.max(6, Math.round(size * 0.92));
    }
    return { size, lines };
  }
  /** a text with no h: its room is down to the next text below it that it overlaps sideways (else the bottom margin) - so a title that wraps
   *  or a long paragraph is made smaller instead of running over the next part (pure, in place) */
  function slots(layers, H) {
    const T = layers.filter((l) => l.type === "text");
    for (const t of T) {
      if (t.h > 0) { t.boxH = t.h; continue; }
      const below = T.filter((u) => u !== t && u.y > t.y + 1 && u.x < t.x + t.w && u.x + u.w > t.x).map((u) => u.y);
      t.h = Math.max(t.size * t.leading, (below.length ? Math.min(...below) - H * 0.008 : H * 0.97) - t.y);
    }
    return layers;
  }
  /** the generate aspect nearest a box's shape */
  function nearestAspect(w, h) {
    const r = w / Math.max(1, h), L = [["1:1", 1], ["16:9", 16 / 9], ["9:16", 9 / 16], ["4:3", 4 / 3], ["3:4", 3 / 4], ["21:9", 21 / 9]];
    return L.reduce((b, a) => (Math.abs(Math.log(a[1] / r)) < Math.abs(Math.log(b[1] / r)) ? a : b))[0];
  }
  const pure = { SIZES, FONTS, normSpec, sideOf, wrapLines, fitText, gradOf, nearestAspect, sizeOf, dpiOf, slots };
  if (typeof module !== "undefined" && module.exports && !(root.document && root.document.getElementById)) { module.exports = pure; return; }

  /* ================================ the page ================================ */
  const pending = [];                                                        // the AI pictures waiting for their layers
  const say = (E, t) => { try { if (E && E.say) E.say(t); } catch (e) { /* fine */ } };
  const cssFont = (D, t, size) => `${t.italic ? "italic " : ""}${t.weight} ${size}px ${(D && D.FONT_STACK && D.FONT_STACK[t.font]) || `"${t.font}", Arial, sans-serif`}`;
  function styleOf(D, l, textGrad) {
    const S0 = (D && D.STYLE_DEFAULTS) || {}, st = {};
    if (l.shadow) st.shadow = Object.assign({}, S0.shadow, l.shadow, { on: true });
    if (l.stroke) st.stroke = Object.assign({}, S0.stroke, l.stroke, { on: true, position: "outside" });
    if (l.glow) st.outerGlow = Object.assign({}, S0.outerGlow, l.glow, { on: true });
    if (textGrad) { const c = textGrad.css; st.gradientOverlay = Object.assign({}, S0.gradientOverlay, { on: true, c1: c[0][1], c2: c[c.length - 1][1], angle: textGrad.angle, style: textGrad.type }); }
    return Object.keys(st).length ? st : null;
  }
  /** the page's Background: the gradient (else the colour) */
  function paintBg(g, bg, W, H) {
    const gr = bg.gradient;
    if (gr) {
      let grad;
      if (gr.type === "radial") grad = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.hypot(W, H) / 2);
      else { const a = (gr.angle * Math.PI) / 180, r = Math.abs(W * Math.cos(a)) / 2 + Math.abs(H * Math.sin(a)) / 2; grad = g.createLinearGradient(W / 2 - Math.cos(a) * r, H / 2 + Math.sin(a) * r, W / 2 + Math.cos(a) * r, H / 2 - Math.sin(a) * r); }
      for (const [t, c] of gr.css) grad.addColorStop(t, c);
      g.fillStyle = grad;
    } else g.fillStyle = bg.color;
    g.fillRect(0, 0, W, H);
  }
  /** BUILD: a new picture + every layer (one undo step) + the AI pictures queued; 3.350.0: each further side (a business card's back) its own
   *  page of the document (Front / Back - pcpages.js), built the same way, then the front shown -> {did, size, pages, layers, generating} */
  const build = (E, specIn, opts) => alone(() => buildNow(E, specIn, opts));   // 3.529.0: never while the piece before it is being saved page by page (its state came back over the new one)
  async function buildNow(E, specIn, opts) {
    if (!E || !E.openDoc) throw new Error("the image editor is not loaded");
    const o = opts || {}, S = E.S, s = normSpec(o.into && S.w ? Object.assign({}, specIn, { size: [S.w, S.h] }) : specIn), W = s.w, H = s.h;
    if (!s.layers.length && !s.background.prompt && !s.background.src) throw new Error("the design has no layers");
    // 3.539.0 (Tim: "work on the open document unless i ask for a new design"): on the empty page that is open - its size, its tab, one undo step
    const into = o.into && S.w && S.h ? { sx: S.w / W, sy: S.h / H } : null;
    if (into) { if (Math.abs(into.sx - 1) > 0.001 || Math.abs(into.sy - 1) > 0.001) throw new Error(`the page is ${S.w} × ${S.h} px, the design was laid out for ${W} × ${H}`);
      const L = S.layers[0], c = E.newCanvas(W, H); paintBg(c.getContext("2d"), s.background, W, H); E.structOp("🎨 " + s.title + " (background)", () => { L.canvas = c; L.ver = (L.ver || 0) + 1; }); if (!S.name || /^(?:untitled|new|document|\d+\s*[x×])/i.test(S.name)) S.name = s.title; s.title = S.name; }
    else E.openDoc(W, H, s.title, (g) => paintBg(g, s.background, W, H));
    // 3.528.0: the page knows its resolution, so its millimetres (the proof, the print PDF, the Pages panel) are the real ones
    if (!into && s.dpi && s.dpi !== 150 && E.pages && E.pages.ensure && root.PCPages && root.PCPages.guess) { const pp = E.pages.ensure(); if (pp && pp.list[0]) { const g = root.PCPages.guess(W, H, s.dpi); Object.assign(pp.list[0], { preset: g.preset, wmm: g.wmm, hmm: g.hmm, orient: g.orient, dpi: g.dpi }); } }
    const sides = s.pages.length > 1 && E.pages && E.pages.ensure && E.pages.add ? s.pages : s.pages.slice(0, 1);
    if (s.pages.length > 1 && sides.length === 1) say(E, "🎨 the pages part of the editor is not loaded - only the front was made");
    const all = [], waits = [], out = [], srcs = [], notes = [];
    for (let i = 0; i < sides.length; i++) {
      const pg = sides[i];
      if (i > 0) { E.pages.add({ name: pg.name }); const g = S.layers[0].canvas.getContext("2d"); paintBg(g, pg.background, W, H); S.layers[0].ver = (S.layers[0].ver || 0) + 1; }
      else if (sides.length > 1) { const pp = E.pages.ensure(); if (pp && pp.list[0]) pp.list[0].name = pg.name; }
      const pageId = sides.length > 1 && E.pages.current ? (E.pages.current() || {}).id : null;
      const r = buildSide(E, pg, W, H, `🎨 ${s.title}${sides.length > 1 ? " - " + pg.name : ""}`, pageId);
      all.push(...r.made); waits.push(...r.waits); srcs.push(...r.srcs); notes.push(...r.notes); out.push({ page: pg.name, layers: r.made.map((L) => ({ name: L.name, type: L.type })) });
    }
    if (sides.length > 1) { E.pages.go(0); if (E.pages.showPanel) try { E.pages.showPanel(); } catch (e) { /* fine */ } }
    // 3.528.0: an earlier piece's pictures still being made are not forgotten (they were thrown onto the NEW piece as loose layers) - each knows its layer
    for (const w of waits) { w.E = E; w.doc = s.title; w.at = Date.now(); pending.push(w); }
    if (waits.length && o.generate !== false) queueAll(E, waits.slice());
    const placed = srcs.length ? await placeAll(E, srcs) : [];               // 3.457.0: the real pictures (a site's, gathered) - in place now
    // 3.458.0 (Tim: "when designer creates something save as .bgi file if working in image editor so i can work on it later"): kept as an
    // image editor project in the project's bgi folder (a name of its own - never over an earlier piece); saved again when its AI pictures are in
    const kept = o.keep === false ? null : await keepNow(E, s.title, !(into && S.bgiName));
    say(E, `🎨 ${s.title} (${W} × ${H})${sides.length > 1 ? ` - ${sides.map((p) => p.name).join(" + ")} pages` : ""}: ${all.length} layers${waits.length ? ` - ${waits.length} AI picture${waits.length > 1 ? "s" : ""} on the way (${waits.map((w) => w.name).join(", ")})` : ""}`);
    return { did: `designed ${s.title}`, size: [W, H], pages: out.map((p) => p.page), layers: out.length > 1 ? out : out[0].layers, generating: waits.map((w) => ({ layer: w.name, page: w.pageName, prompt: w.prompt.slice(0, 160) })),
      placed: placed.map((p) => (p.ok ? p.name : p.name + " (its picture did not load)")), bgi: kept ? kept.name : undefined, notes: notes.length ? notes : undefined };
  }
  /** 3.458.0: the piece in front kept as a .bgi (pcbgi.js E.bgi.save - the project's bgi folder, Gallery ▸ Documents / File ▸ Open Project).
   *  fresh = a new name from the title (title 2, title 3 … when taken); else the name it was kept as -> {name, size} | null */
  /** 3.528.0: one at a time - a save, a proof and a print PDF each walk through the pages; two at once left the BACK of a card in front (and its texts
   *  written over the front's) */
  let line = Promise.resolve();
  function alone(fn) { const p = line.then(fn, fn); line = p.catch(() => null); return p; }
  const keep = (E, title, fresh) => alone(() => keepNow(E, title, fresh));
  async function keepNow(E, title, fresh) {
    if (!E || !E.bgi || !E.bgi.save || !E.S || !E.S.w) return null;
    // a document of pages is saved page by page (pcpages.js eachPage): a page asked for meanwhile is shown when the save is done
    const PG = E.pages, go0 = PG && PG.go; let asked = null;
    if (go0 && PG.count && PG.count() > 1) PG.go = (i) => { asked = i; return true; };
    try {
      if (fresh || !E.S.bgiName) {
        let have = []; try { have = (((await (await root.fetch("/api/bgfile/bgi/list")).json()) || {}).files || []).map((f) => String(f.name || f).toLowerCase()); } catch (e) { have = []; }
        const stem = String(title || E.S.name || "design").replace(/\.bgi$/i, "").replace(/[\\/:*?"<>|]+/g, "_").trim().slice(0, 80) || "design";
        let nm = stem; for (let k = 2; have.includes((nm + ".bgi").toLowerCase()) && k < 500; k++) nm = stem + " " + k;
        return await E.bgi.save(nm);
      }
      return await E.bgi.save();
    } catch (e) { say(E, "🎨 the design was not kept as a .bgi: " + (e.message || e)); return null; }
    finally { if (go0 && PG.go !== go0) { PG.go = go0; if (asked != null) go0(asked); } }
  }
  /** 3.457.0: load each real picture and put it in its layer, cover-fitted to its box -> [{name, ok}] */
  async function placeAll(E, list) {
    const out = [];
    for (const p of list) {
      let ok = false;
      try {
        const img = new (root.Image)(); img.src = p.src;
        await Promise.race([img.decode ? img.decode() : new Promise((r, n) => { img.onload = r; img.onerror = n; }), new Promise((r, n) => setTimeout(() => n(new Error("too slow")), 20000))]);
        ok = landIn(E, p, img, "🎨 " + p.name + " (picture)");
      } catch (e) { say(E, "🎨 the picture for " + p.name + " did not load: " + (e.message || e)); }
      out.push({ name: p.name, ok });
    }
    return out;
  }
  /** 3.529.0: one layer of a design made as an editor layer (not in the document yet) - a design's build and a change to it (pcpieceedit.js) use the same */
  function layerOf(E, l, W, H, tag, waits, srcs) {
      const D = E.D || root.PCDoc, meas = E.newCanvas ? E.newCanvas(8, 8) : root.document.createElement("canvas"), mg = meas.getContext("2d");
      let L;
      if (l.type === "text") {
        const t0 = Object.assign({}, l, { text: l.upper ? l.text.toUpperCase() : l.text });
        const fit = l.craft && l.craft.path ? { size: l.size, lines: [t0.text.replace(/\s*\n\s*/g, " ")] } : fitText(t0, (str, size) => { mg.font = cssFont(D, t0, size); if ("letterSpacing" in mg) mg.letterSpacing = ((t0.tracking / 1000) * size).toFixed(2) + "px"; return mg.measureText(str).width; });
        L = E.makeLayer(l.name, W, H, "text");
        const ax = l.align === "center" ? l.x + l.w / 2 : l.align === "right" ? l.x + l.w : l.x;
        L.text = Object.assign({}, D.TEXT_DEFAULT, { str: fit.lines.join("\n"), x: Math.round(ax), y: Math.round(l.y), size: fit.size, font: l.font, weight: l.weight, italic: l.italic, color: l.color, align: l.align, leading: l.leading, tracking: l.tracking });
        const st = styleOf(D, l, l.gradient); if (st) L.styles = st;
      } else if (l.type === "image") {
        L = E.makeLayer(l.name, W, H, "pixel");
        const g = L.canvas.getContext("2d"); g.save(); clipBox(g, l); g.fillStyle = "rgba(255,255,255,0.12)"; g.fillRect(l.x, l.y, l.w, l.h); g.restore();   // a soft place-holder until its picture comes
        const st = styleOf(D, l); if (st) L.styles = st;
        (l.src ? srcs : waits).push(Object.assign({ id: L.id, prompt: l.prompt, src: l.src, box: { x: l.x, y: l.y, w: l.w, h: l.h }, shape: l.shape, radius: l.radius, name: l.name }, l.craft && (l.craft.cutout || l.craft.recolor || (l.craft.preset && l.src)) ? { px: { cutout: l.craft.cutout, recolor: l.craft.recolor, preset: l.craft.preset }, whole: !!l.src } : {}, l.craft && l.craft.rotate ? { rot: l.craft.rotate, lw: l.w, lh: l.h } : {}, tag));
      } else {
        L = E.makeLayer(l.name, W, H, "shape");
        const sh = { kind: SHAPES.includes(l.shape) ? l.shape : "rect", x: Math.round(l.x), y: Math.round(l.y), w: Math.round(l.w), h: Math.round(l.h), radius: Math.round(Math.max(0, l.radius)), sides: l.sides, fill: l.fill, fillOn: l.fillOn,
          stroke: l.line ? l.line.color : "#000000", strokeW: l.line ? l.line.width : 0, strokeOn: !!l.line || l.shape === "line", dash: false };
        if (l.shape === "line") { sh.strokeW = l.line ? l.line.width : Math.max(2, Math.round(H * 0.003)); sh.stroke = l.line ? l.line.color : l.fill; }
        if (l.gradient) sh.fillGrad = l.gradient;
        L.shape = Object.assign({}, D.SHAPE_DEFAULT, sh);
        const st = styleOf(D, l); if (st) L.styles = st;
      }
      L.opacity = l.opacity; if (l.blend && l.blend !== "normal") L.blend = l.blend;
      const C = CR();
      if (C && C.inLayer && (l.craft || (l.type === "shape" && !SHAPES.includes(l.shape)))) L.craftNotes = C.inLayer(E, L, l.craft || {}, { x: l.x, y: l.y, w: l.w, h: l.type === "text" ? l.boxH || 0 : l.h }, { shape: l.type === "shape" ? l : null, shadow: !!l.shadow });
      else if (D.rasterize && L.type !== "pixel") D.rasterize(L);
      return L;
  }
  /** one side's layers on the page in front (one undo step) -> {made, waits} */
  function buildSide(E, side, W, H, label, pageId) {
    const S = E.S, bgL = S.layers[0]; bgL.name = "Background";
    slots(side.layers, H);
    const made = [], waits = [], srcs = [], tag = { page: pageId, pageName: side.name };
    if (side.background.src) srcs.push(Object.assign({ id: bgL.id, src: side.background.src, box: { x: 0, y: 0, w: W, h: H }, shape: "rect", name: "Background" }, tag));
    if (side.background.prompt) waits.push(Object.assign({ id: bgL.id, prompt: side.background.prompt, box: { x: 0, y: 0, w: W, h: H }, shape: "rect", name: "Background" }, tag));
    for (const l of side.layers) made.push(layerOf(E, l, W, H, tag, waits, srcs));
    const C = CR(), notes = []; for (const L of made) { for (const t of L.craftNotes || []) notes.push(L.name + ": " + t); delete L.craftNotes; }
    const ok = E.structOp ? E.structOp(`${label}: ${made.length} layers`, () => { S.layers.push(...made); S.active = S.layers.length - 1;
      if (C && C.arrange && (side.craft || side.layers.some((l) => l.craft))) notes.push(...C.arrange(E, made.map((L, i) => [L, side.layers[i].craft]), side.craft, waits.concat(srcs)));
      if (C && C.inLayer && side.background.craft) notes.push(...C.inLayer(E, bgL, side.background.craft, { x: 0, y: 0, w: W, h: H })); }) : (S.layers.push(...made), true);
    if (!ok) throw new Error("the layers could not be added");
    return { made, waits, srcs, notes };
  }
  /** a picture cover-fitted into its box, clipped to its shape; 3.360.0: p.rot (a box panel turned a quarter-turn - pcboxdesign.js) =
   *  the picture laid out upright in the panel (lw × lh) and turned with it, so it reads upright when the box is folded */
  function drawCover(g, img, p) {
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, rot = +p.rot || 0;
    const w = rot ? +p.lw || p.box.w : p.box.w, h = rot ? +p.lh || p.box.h : p.box.h, k = p.whole ? Math.min(w / iw, h / ih) : Math.max(w / iw, h / ih), dw = iw * k, dh = ih * k;
    g.save();
    if (rot) { g.translate(p.box.x + p.box.w / 2, p.box.y + p.box.h / 2); g.rotate(rot * Math.PI / 180); clipBox(g, { x: -w / 2, y: -h / 2, w, h, shape: p.shape, radius: p.radius }); g.drawImage(img, -dw / 2, -dh / 2, dw, dh); }
    else { clipBox(g, Object.assign({}, p.box, { shape: p.shape, radius: p.radius })); g.drawImage(img, p.box.x + (p.box.w - dw) / 2, p.box.y + (p.box.h - dh) / 2, dw, dh); }
    g.restore();
  }
  /** 3.360.0: pictures another builder queued (a box's panels - pcboxdesign.js) - they land like a design's own */
  function expect(list, docName) { for (const w of list || []) { w.doc = docName || ""; w.at = Date.now(); pending.push(w); } return pending.length; }
  function clipBox(g, b) {
    g.beginPath();
    if (b.shape === "ellipse") g.ellipse(b.x + b.w / 2, b.y + b.h / 2, Math.max(1, b.w / 2), Math.max(1, b.h / 2), 0, 0, Math.PI * 2);
    else if (b.radius > 0 && g.roundRect) g.roundRect(b.x, b.y, b.w, b.h, b.radius); else g.rect(b.x, b.y, b.w, b.h);
    g.clip();
  }
  /** the AI pictures through the prompt docker's own Generate, into the queue one behind the other (its image aspect set to the box's for each, then
   *  put back). 3.528.0: each rides with its own ticket (window.H3GenOnce {design, width, height} - index.html startImageJob): one picture, its box's
   *  shape, never your reference pictures blended in, never taken by the ✨ AI panel as an edit of the piece; and it waits its turn in the queue -
   *  before, a render of more than 2 minutes ahead of it and it was dropped without a word */
  async function queueAll(E, list) {
    const doc = root.document;
    for (const p of list) p.E = E;
    for (const p of list) {
      if (typeof root.generateFrom !== "function") { say(E, "🎨 the prompt docker's Generate is not here - the layout is done, the AI pictures were not made"); for (const q of list) drop(q, "the prompt docker's Generate is not here"); return; }
      const sel = doc.getElementById("imgAr"), was = sel ? sel.value : null, ar = nearestAspect(p.box.w, p.box.h);
      const mode = doc.getElementById("genModeSel");
      try {
        if (sel && [...sel.options].some((x) => x.value === ar) && sel.value !== ar) { sel.value = ar; sel.dispatchEvent(new Event("change", { bubbles: true })); }
        p.asked = ar; p.tries = (p.tries || 0) + 1; p.sent = Date.now(); root.H3GenOnce = Object.assign({ design: p.name, shape: p.box.w / Math.max(1, p.box.h) }, p.ticket || {});
        await root.generateFrom("image", p.prompt, { queue: true });
      } catch (e) { say(E, "🎨 the picture for " + p.name + " was not made: " + (e.message || e)); drop(p, String((e && e.message) || e)); }
      finally { root.H3GenOnce = null; if (sel && was != null && sel.value !== was) { sel.value = was; sel.dispatchEvent(new Event("change", { bubbles: true })); } void mode; }
    }
  }
  const same = (a, b) => { const x = String(a || "").replace(/\s+/g, " ").trim().toLowerCase(), y = String(b || "").replace(/\s+/g, " ").trim().toLowerCase(); return !!x && !!y && (x === y || x.includes(y.slice(0, 80)) || y.includes(x.slice(0, 80))); };
  /** 3.528.0: pictures that will not come (the render failed or was taken out of the queue) -> `lost`, said in the proof; a waiting one never blocks for ever */
  const lost = [];
  function drop(p, why) { const i = pending.indexOf(p); if (i >= 0) pending.splice(i, 1); if (!lost.includes(p)) { p.why = String(why || "it was not made").slice(0, 160); lost.push(p); if (lost.length > 40) lost.shift(); } }
  const docOf = (E) => { const S = E.S, ids = new Set((S.layers || []).map((l) => l.id)); try { for (const pg of (E.pages && E.pages.list ? E.pages.list() : [])) for (const l of (pg && pg.st && pg.st.layers) || []) ids.add(l.id); } catch (e) { /* one page */ } return ids; };
  /** the pictures still coming / lost for the piece in front (another piece's do not count) */
  function waiting(E) { const ids = docOf(E); return { on: pending.filter((p) => ids.has(p.id)), lost: lost.filter((p) => ids.has(p.id)) }; }
  const queued = (p) => { try { return typeof GQ !== "undefined" && GQ.items.some((it) => it && it.mode === "image" && (it.status === "waiting" || it.status === "running") && same(it.text, p.prompt)); } catch (e) { return false; } };   // eslint-disable-line no-undef
  if (root.document && root.document.addEventListener) root.document.addEventListener("h3:generated", (ev) => {
    const d = (ev && ev.detail) || {}; if (d.mode !== "image" || d.status === "done" || !d.status) return;
    const p = pending.find((q) => same(q.prompt, d.text)); if (!p) return;
    p.failed = d.status;
    if (d.status === "cancelled" || (p.tries || 1) >= 2) drop(p, d.status === "cancelled" ? "taken out of the queue" : "its render failed"); else if (p.E) queueAll(p.E, [p]);   // tried once more
  });
  /** wait until every AI picture of the piece in front is in (or will not come) -> {left, lost} - a proof or a print PDF before that would be of
   *  the bare layout: the AI background takes minutes, the design tool answers at once (3.528.0) */
  async function settled(E, o) {
    const x = o || {}, till = Date.now() + (x.ms || 45 * 60000), G = root.H3Goal, inGoal = !!(G && G.running && G.running()); let quiet = 0;
    for (;;) {
      const w = waiting(E); if (!w.on.length) return { left: [], lost: w.lost };
      if (Date.now() > till || (inGoal && !G.running())) return { left: w.on, lost: w.lost };
      if (w.on.some(queued)) quiet = 0;
      else if (!quiet) quiet = Date.now();
      else if (Date.now() - quiet > (x.quietMs || 12000)) { for (const p of w.on) drop(p, "its render is no longer in the queue"); continue; }
      await new Promise((r) => setTimeout(r, 400));
    }
  }
  /** a finished render: is it one of ours? then it goes INTO its layer, cover-fitted to its box (one undo step) -> true */
  function takeGenerated(E, info, img) {
    if (!E || !img || !pending.length) return false;
    const i = pending.findIndex((p) => same(p.prompt, info && info.text)); if (i < 0) return false;
    const p = pending[i]; pending.splice(i, 1);
    const ok = landIn(E, p, img, "🎨 " + p.name + " (AI picture)", true);
    if (ok && (p.hide || []).length && E.structOp) { const H = E.S.layers.filter((l) => p.hide.includes(l.id) && l.visible !== false); if (H.length) { E.structOp("hide the layout shapes", () => { for (const l of H) l.visible = false; }); if (E.refresh) E.refresh(); if (E.renderLayersPanel) E.renderLayersPanel(); } }   // 3.536.0
    // 3.458.0: its last AI picture in -> the .bgi saved again, complete (only while that piece is the one in front)
    // a moment later (not in the middle of what comes next - a page shown, a proof), and only while that piece is still the one open
    if (ok && p.doc && !pending.some((q) => q.doc === p.doc)) setTimeout(() => { if (E.S && E.S.name === p.doc && E.S.bgiName && !pending.some((q) => q.doc === p.doc)) keep(E, null, false); }, 1500);
    return ok;
  }
  /** a picture into its layer (this page or another - a card's back), cover-fitted to its box - one undo step on this page (3.457.0: shared
   *  by the AI pictures and the real ones) -> true */
  function landIn(E, p, img, label, ai) {
    const S = E.S, L = S.layers.find((x) => x.id === p.id);
    if (!L) {                                                                // 3.350.0: its layer is on another page (a card's back) - drawn there, in place
      let pg = E.pages && E.pages.list ? E.pages.list().find((x) => x && x.st && x.st.layers && x.st.layers.some((y) => y.id === p.id)) : null, away = null;
      // 3.528.0: or in a piece that is not in front now (another picture opened meanwhile) - into its own layer there, marked changed so it is saved
      if (!pg && E.docs && E.docs.stateOf) for (const d of E.docs.list()) {
        const st = d.live ? null : E.docs.stateOf(d.id); if (!st) continue;
        const pages = [{ st, name: st.name || d.name }].concat(((st.pages && st.pages.list) || []).filter((x) => x && x.st));
        const hit = pages.find((x) => (x.st.layers || []).some((y) => y.id === p.id)); if (hit) { pg = hit; away = st; break; }
      }
      const PL = pg ? pg.st.layers.find((y) => y.id === p.id) : null;
      if (!PL || !PL.canvas) return false;
      if (away) away.savedTop = {};
      const g = PL.canvas.getContext("2d");
      if (p.id !== pg.st.layers[0].id) g.clearRect(0, 0, PL.canvas.width, PL.canvas.height);
      drawCover(g, img, p);
      PL.ver = (PL.ver || 0) + 1; pg.thumb = null;
      if (ai) say(E, `🎨 the AI picture is in "${p.name}" on ${pg.name}${pending.length ? ` - ${pending.length} more on the way` : " - the design is complete"}`);
      return true;
    }
    // 3.534.0: a picture on a perspective plane - its flat pixels, then onto the plane (still movable on its grid)
    if (L.vpPic && p.plane && CR() && CR().landFlat) { CR().landFlat(E, L, (g) => drawCover(g, img, p)); if (E.refresh) E.refresh(); if (E.renderSoon) E.renderSoon(); if (ai) say(E, `🎨 the AI picture is in "${p.name}", on its plane`); return true; }
    const was = S.active; S.active = S.layers.indexOf(L);
    const ok = E.pxOp(label, (c, g) => { if (p.id !== S.layers[0].id) g.clearRect(0, 0, c.width, c.height); drawCover(g, img, p);
      if (p.px && CR() && CR().pixels) { const t = { type: "pixel", canvas: c, styles: L.styles }, k = CR().pixels(E, t, p.px); if (t.canvas !== c) { g.clearRect(0, 0, c.width, c.height); g.drawImage(t.canvas, 0, 0); } L.styles = p.px.preset && k.length ? null : t.styles; } });   // 3.535.0: its plain ground away, its colour
    if (ok && p.src && p.id !== S.layers[0].id) L.from = String(p.src).slice(0, 300);          // 3.535.0: Tim's own picture (kept in the .bgi) - a colour change never has it drawn again by the AI
    S.active = Math.min(was, S.layers.length - 1); if (E.refresh) E.refresh(); if (E.renderLayersPanel) E.renderLayersPanel();
    if (ok && ai) say(E, `🎨 the AI picture is in "${p.name}"${pending.length ? ` - ${pending.length} more on the way` : " - the design is complete"}`);
    return !!ok;
  }
  /** File ▸ 🎨 Design from a Brief… - the same designer without a 🎯 goal: your brief -> POST /api/design/brief -> build */
  async function fromBrief(E, brief) {
    const b = String(brief || "").trim(); if (!b) return null;
    const llm = root.document.getElementById("llmSel"), go = async () => {
      const r = await root.fetch("/api/design/brief", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ brief: b, llm_file: (llm && llm.value) || "" }) });
      const j = await r.json().catch(() => ({ ok: false, error: "HTTP " + r.status })); if (!j.ok) throw new Error(j.error || "the designer did not answer");
      return build(E, j.spec);
    };
    try { return root.H3Busy && root.H3Busy.task ? await root.H3Busy.task("🎨 Designing - the LLM lays it out", go) : await go(); }
    catch (e) { say(E, "🎨 " + (e.message || e)); return null; }
  }
  function install(E) {
    if (!E || !E.ui || !E.ui.addCmd || E.design) return;
    E.ui.addCmd("file.designbrief", "🎨 Design from a Brief…", "", () => {
      const w = (E.doc && E.doc.defaultView) || root; (w.H3Ask ? w.H3Ask.text("🎨 Design from a brief", "🎨 What should I design? (a poster, a flyer, business cards, a banner, a social post …) - say what it is for and every detail to put on it", "A poster for our jazz night on Friday 14 March, 8 pm, at The Blue Room - $20 at the door") : Promise.resolve(null)).then((b) => { if (b) fromBrief(E, b); });
    }, null, ["File", "file.new"]);
    E.design = { build: (s, o) => build(E, s, o), fromBrief: (b) => fromBrief(E, b), takeGenerated: (i, img) => takeGenerated(E, i, img) };
  }
  root.PCDesign = Object.assign({ build, takeGenerated, fromBrief, install, keep, alone, layerOf, placeAll, pending: () => pending.slice(), queueAll, expect, waiting, settled, wants: (info) => pending.some((p) => same(p.prompt, info && info.text)), drawCover, styleOf, cssFont, clipBox, paintBg }, pure);   // 3.360.0: + expect / drawCover / the builders' helpers (pcboxdesign.js)
})(typeof window !== "undefined" ? window : globalThis);
