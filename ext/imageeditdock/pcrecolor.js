/* pcrecolor.js — 🎨 RECOLOR ARTWORK (3.118.0), window.PCRecolor.
 *
 * Tim (verbatim): "then move on to next" - docs/ILLUSTRATOR-GAP.md Round E item 4 (Recolor Artwork + palettes from words).
 *
 *   EDIT ▸ 🎨 RECOLOR ARTWORK…: every colour of the picked layers (a group = everything in it; nothing picked = the whole
 *   picture) in one window - shapes' fills, outlines and gradient stops, appearance items, type, Live Paint fills and
 *   edges, fill layers. Each colour is a row (old -> new, how often it is used) and a dot on the COLOUR WHEEL.
 *     - drag a dot: that colour's hue / saturation; with 🔗 Link on, ALL the dots turn and spread together
 *     - Hue / Saturation / Lightness sliders: every colour at once
 *     - Reduce to N: the colours merged into N (k-means in Lab, weighted by use)
 *     - Harmony (complementary, analogous, triad, split, tetrad, monochrome): new hues from the most used colour, each
 *       colour keeping its own saturation and lightness
 *     - Your swatches: each colour snapped to the nearest of your swatches
 *     - ✨ Palettes from words ("sunset over the sea"): the LOCAL LLM writes 4 palettes (POST /api/palette/words); a
 *       click maps the picture's colours onto one, darkest to darkest, lightest to lightest. No LLM yet = the ⬇
 *       Download / Cancel box (static/needinstall.js "llm"); the busy pill while it thinks.
 *     - a row: ⊘ keeps that colour as it is; its new swatch can be picked; tick two rows and ⇄ Swap
 *   The picture shows the change LIVE; ✔ Apply = one undo step; Cancel / ✕ = as it was.
 * Pure (Node: scripts/test-ie311800.js): hexRgb, rgbHex, rgbHsl, hslRgb, rgbLab, labDist, collect, setAt, adjust,
 *   reduce, harmonyHues, applyHarmony, byLightness, snap.
 */
(function (root) {
  "use strict";
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  /* ---- colour */
  function hexRgb(h) { const m = /^#?([0-9a-f]{6})$/i.exec(String(h || "").trim()); if (!m) return null; const n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  const rgbHex = (r, g, b) => "#" + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0")).join("");
  function rgbHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0;
    if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
    return [h, s * 100, l * 100];
  }
  function hslRgb(h, s, l) {
    h = ((h % 360) + 360) % 360; s = clamp(s, 0, 100) / 100; l = clamp(l, 0, 100) / 100;
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
    const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
  }
  const hexHsl = (h) => { const c = hexRgb(h) || [0, 0, 0]; return rgbHsl(c[0], c[1], c[2]); };
  const hslHex = (h, s, l) => rgbHex(...hslRgb(h, s, l));
  function rgbLab(r, g, b) {
    const f = (v) => { v /= 255; return v > 0.04045 ? Math.pow((v + 0.055) / 1.055, 2.4) : v / 12.92; };
    const R = f(r), G = f(g), B = f(b);
    const X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047, Y = R * 0.2126 + G * 0.7152 + B * 0.0722, Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
    const q = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    return [116 * q(Y) - 16, 500 * (q(X) - q(Y)), 200 * (q(Y) - q(Z))];
  }
  function labRgb(L, a, b) {
    const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200, iq = (t) => (t * t * t > 0.008856 ? t * t * t : (t - 16 / 116) / 7.787);
    const X = iq(fx) * 0.95047, Y = iq(fy), Z = iq(fz) * 1.08883;
    const g = (v) => 255 * (v > 0.0031308 ? 1.055 * Math.pow(v, 1 / 2.4) - 0.055 : 12.92 * v);
    return [g(X * 3.2406 + Y * -1.5372 + Z * -0.4986), g(X * -0.9689 + Y * 1.8758 + Z * 0.0415), g(X * 0.0557 + Y * -0.2040 + Z * 1.0570)];
  }
  const hexLab = (h) => { const c = hexRgb(h) || [0, 0, 0]; return rgbLab(c[0], c[1], c[2]); };
  const labDist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  /** 3.119.0: CIEDE2000 - how different two Lab colours LOOK (hue errors weigh more than plain Lab distance gives them) */
  function de2000(x, y) {
    const [L1, a1, b1] = x, [L2, a2, b2] = y, rad = Math.PI / 180, C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2), Cb = (C1 + C2) / 2;
    const G = 0.5 * (1 - Math.sqrt(Math.pow(Cb, 7) / (Math.pow(Cb, 7) + Math.pow(25, 7)))), a1p = (1 + G) * a1, a2p = (1 + G) * a2;
    const C1p = Math.hypot(a1p, b1), C2p = Math.hypot(a2p, b2), hp = (b, a) => (a === 0 && b === 0 ? 0 : (Math.atan2(b, a) / rad + 360) % 360), h1 = hp(b1, a1p), h2 = hp(b2, a2p);
    const dL = L2 - L1, dC = C2p - C1p; let dh = h2 - h1; if (C1p * C2p === 0) dh = 0; else if (dh > 180) dh -= 360; else if (dh < -180) dh += 360;
    const dH = 2 * Math.sqrt(C1p * C2p) * Math.sin((dh / 2) * rad), Lb = (L1 + L2) / 2, Cbp = (C1p + C2p) / 2;
    let hb = h1 + h2; if (C1p * C2p !== 0) hb = Math.abs(h1 - h2) <= 180 ? hb / 2 : (h1 + h2 < 360 ? (hb + 360) / 2 : (hb - 360) / 2);
    const T = 1 - 0.17 * Math.cos((hb - 30) * rad) + 0.24 * Math.cos(2 * hb * rad) + 0.32 * Math.cos((3 * hb + 6) * rad) - 0.2 * Math.cos((4 * hb - 63) * rad);
    const dTh = 30 * Math.exp(-Math.pow((hb - 275) / 25, 2)), Rc = 2 * Math.sqrt(Math.pow(Cbp, 7) / (Math.pow(Cbp, 7) + Math.pow(25, 7)));
    const Sl = 1 + (0.015 * Math.pow(Lb - 50, 2)) / Math.sqrt(20 + Math.pow(Lb - 50, 2)), Sc = 1 + 0.045 * Cbp, Sh = 1 + 0.015 * Cbp * T, Rt = -Math.sin(2 * dTh * rad) * Rc;
    return Math.sqrt(Math.pow(dL / Sl, 2) + Math.pow(dC / Sc, 2) + Math.pow(dH / Sh, 2) + Rt * (dC / Sc) * (dH / Sh));
  }

  /* ---- where colours live in a layer */
  const isHex = (c) => /^#[0-9a-f]{6}$/i.test(String(c || ""));
  /** "#abc" -> "#aabbcc" (a short colour is the same colour) */
  const long = (c) => { const m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(String(c || "").trim()); return m ? "#" + m[1] + m[1] + m[2] + m[2] + m[3] + m[3] : c; };
  /** every colour of the layers: [{hex, count, refs: [{id, path}]}] most used first; path = keys from the layer down */
  function collect(layers) {
    const map = new Map(), add = (L, path, c) => { c = long(c); if (!isHex(c)) return; const k = c.toLowerCase(); const e = map.get(k) || { hex: k, count: 0, refs: [] }; e.count++; e.refs.push({ id: L.id, path }); map.set(k, e); };
    const grad = (L, base, g) => { if (!g) return; if (Array.isArray(g.stops) && g.stops.length > 1) g.stops.forEach((s, i) => add(L, base.concat(["stops", i, "c"]), s.c)); else { add(L, base.concat(["c1"]), g.c1); add(L, base.concat(["c2"]), g.c2); } };
    const stack = (L, top, ap) => (Array.isArray(ap) ? ap : []).forEach((it, i) => { if (it.k === "fill" || it.k === "stroke") add(L, [top, "appear", i, "c"], it.c); grad(L, [top, "appear", i, "g"], it.g); });
    for (const L of layers || []) {
      if (!L) continue;
      if (L.type === "shape" && L.shape) {
        const s = L.shape;
        if (s.fill && (s.fillOn !== false || s.kind === "line")) add(L, ["shape", "fill"], s.fill);
        if (s.stroke && (s.strokeOn || s.line)) add(L, ["shape", "stroke"], s.stroke);
        grad(L, ["shape", "fillGrad"], s.fillGrad); stack(L, "shape", s.appear);
      }
      if (L.lpaint) {
        (L.lpaint.fills || []).forEach((f, i) => { if (!f.off) { add(L, ["lpaint", "fills", i, "c"], f.c); grad(L, ["lpaint", "fills", i, "g"], f.g); } });
        (L.lpaint.edges || []).forEach((o, i) => { if (o.c) add(L, ["lpaint", "edges", i, "c"], o.c); });
      }
      if (L.type === "text" && L.text) { add(L, ["text", "color"], L.text.color); stack(L, "text", L.text.appear); }
      if (L.type === "fill" && L.fill) { add(L, ["fill", "color"], L.fill.color); add(L, ["fill", "c1"], L.fill.c1); add(L, ["fill", "c2"], L.fill.c2); }
    }
    return [...map.values()].sort((a, b) => b.count - a.count || (a.hex < b.hex ? -1 : 1));
  }
  /** a colour put at path on a layer (the top object copied, so undo snapshots keep the old one) */
  function setAt(L, path, v) {
    const top = path[0]; if (!L[top]) return false;
    L[top] = clone(L[top]); let o = L[top];
    for (let i = 1; i < path.length - 1; i++) { o = o[path[i]]; if (o == null) return false; }
    o[path[path.length - 1]] = v; return true;
  }
  /* ---- the mapping */
  /** a colour turned / spread / lightened: h degrees, s and l in points (-100..100) */
  function adjust(hex, a) { if (!a || (!a.h && !a.s && !a.l)) return hex; const [h, s, l] = hexHsl(hex); return hslHex(h + (+a.h || 0), s + (+a.s || 0), l + (+a.l || 0)); }
  /** k-means in Lab, weighted by use: colours [{hex, count}] -> Map old hex -> the centre's hex (n centres) */
  function reduce(cols, n) {
    const P = cols.map((c) => ({ hex: c.hex, w: c.count || 1, lab: hexLab(c.hex) })), k = Math.max(1, Math.min(n | 0, P.length));
    if (!P.length) return new Map();
    const C = [P[0].lab.slice()];   // the most used first, then each time the farthest (weighted) - the same answer every time
    while (C.length < k) { let best = -1, at = 0; P.forEach((p, i) => { const d = Math.min(...C.map((c) => labDist(c, p.lab))) * Math.sqrt(p.w); if (d > best) { best = d; at = i; } }); C.push(P[at].lab.slice()); }
    let own = P.map(() => 0);
    for (let it = 0; it < 30; it++) {
      own = P.map((p) => { let b = 0, bd = Infinity; C.forEach((c, j) => { const d = labDist(c, p.lab); if (d < bd) { bd = d; b = j; } }); return b; });
      let moved = 0;
      C.forEach((c, j) => { let w = 0, s = [0, 0, 0]; P.forEach((p, i) => { if (own[i] === j) { w += p.w; s = s.map((v, q) => v + p.lab[q] * p.w); } }); if (w) { const nc = s.map((v) => v / w); moved += labDist(nc, c); C[j] = nc; } });
      if (moved < 0.01) break;
    }
    const out = new Map(); P.forEach((p, i) => out.set(p.hex, rgbHex(...labRgb(...C[own[i]])))); return out;
  }
  const HARMONIES = { complementary: [0, 180], analogous: [-30, 0, 30], triad: [0, 120, 240], split: [0, 150, 210], tetrad: [0, 90, 180, 270], monochrome: [0] };
  const harmonyHues = (base, kind) => (HARMONIES[kind] || HARMONIES.complementary).map((d) => (((base + d) % 360) + 360) % 360);
  /** new hues from the most used colour's: colours in hue order (from it) take the harmony's hues in turn; each keeps its
   *  own saturation and lightness (greys stay grey) */
  function applyHarmony(cols, kind) {
    const out = new Map(); if (!cols.length) return out;
    const first = cols.find((c) => hexHsl(c.hex)[1] >= 4) || cols[0], base = hexHsl(first.hex)[0], H = harmonyHues(base, kind);   // the most used COLOUR (not a grey)
    const all = cols.map((c) => ({ c, hsl: hexHsl(c.hex) })), grey = (o) => o.hsl[1] < 4;
    for (const o of all) if (grey(o)) out.set(o.c.hex, o.c.hex);   // greys stay grey (and take no hue)
    all.filter((o) => !grey(o)).sort((a, b) => ((a.hsl[0] - base + 360) % 360) - ((b.hsl[0] - base + 360) % 360))
      .forEach((o, i) => { const [, s, l] = o.hsl; out.set(o.c.hex, hslHex(H[i % H.length], s, l)); });
    return out;
  }
  /** a palette onto the colours by lightness: the darkest takes the palette's darkest … the lightest its lightest */
  function byLightness(cols, palette) {
    const out = new Map(), pal = (palette || []).filter(isHex).map((h) => ({ h: h.toLowerCase(), L: hexLab(h)[0] })).sort((a, b) => a.L - b.L);
    if (!pal.length) return out;
    const old = cols.map((c) => ({ hex: c.hex, L: hexLab(c.hex)[0] })).sort((a, b) => a.L - b.L), n = old.length, m = pal.length;
    old.forEach((o, i) => out.set(o.hex, pal[n === 1 ? Math.floor((m - 1) / 2) : Math.round((i * (m - 1)) / (n - 1))].h));
    return out;
  }
  /** each colour to the nearest swatch (Lab) */
  function snap(cols, swatches) {
    const out = new Map(), sw = (swatches || []).filter(isHex).map((h) => ({ h: h.toLowerCase(), lab: hexLab(h) }));
    if (!sw.length) return out;
    for (const c of cols) { const lab = hexLab(c.hex); let b = sw[0], bd = Infinity; for (const s of sw) { const d = de2000(lab, s.lab); if (d < bd) { bd = d; b = s; } } out.set(c.hex, b.h); }
    return out;
  }


  /* ---- 3.119.0: COLOUR LIBRARIES - named colours a picture's colours can be mapped onto (the nearest, by eye: Lab) */
  const CSS_NAMES = "aliceblue f0f8ff antiquewhite faebd7 aqua 00ffff aquamarine 7fffd4 azure f0ffff beige f5f5dc bisque ffe4c4 black 000000 blanchedalmond ffebcd blue 0000ff blueviolet 8a2be2 brown a52a2a burlywood deb887 cadetblue 5f9ea0 chartreuse 7fff00 chocolate d2691e coral ff7f50 cornflowerblue 6495ed cornsilk fff8dc crimson dc143c darkblue 00008b darkcyan 008b8b darkgoldenrod b8860b darkgray a9a9a9 darkgreen 006400 darkkhaki bdb76b darkmagenta 8b008b darkolivegreen 556b2f darkorange ff8c00 darkorchid 9932cc darkred 8b0000 darksalmon e9967a darkseagreen 8fbc8f darkslateblue 483d8b darkslategray 2f4f4f darkturquoise 00ced1 darkviolet 9400d3 deeppink ff1493 deepskyblue 00bfff dimgray 696969 dodgerblue 1e90ff firebrick b22222 floralwhite fffaf0 forestgreen 228b22 fuchsia ff00ff gainsboro dcdcdc ghostwhite f8f8ff gold ffd700 goldenrod daa520 gray 808080 green 008000 greenyellow adff2f honeydew f0fff0 hotpink ff69b4 indianred cd5c5c indigo 4b0082 ivory fffff0 khaki f0e68c lavender e6e6fa lavenderblush fff0f5 lawngreen 7cfc00 lemonchiffon fffacd lightblue add8e6 lightcoral f08080 lightcyan e0ffff lightgoldenrodyellow fafad2 lightgray d3d3d3 lightgreen 90ee90 lightpink ffb6c1 lightsalmon ffa07a lightseagreen 20b2aa lightskyblue 87cefa lightslategray 778899 lightsteelblue b0c4de lightyellow ffffe0 lime 00ff00 limegreen 32cd32 linen faf0e6 maroon 800000 mediumaquamarine 66cdaa mediumblue 0000cd mediumorchid ba55d3 mediumpurple 9370db mediumseagreen 3cb371 mediumslateblue 7b68ee mediumspringgreen 00fa9a mediumturquoise 48d1cc mediumvioletred c71585 midnightblue 191970 mintcream f5fffa mistyrose ffe4e1 moccasin ffe4b5 navajowhite ffdead navy 000080 oldlace fdf5e6 olive 808000 olivedrab 6b8e23 orange ffa500 orangered ff4500 orchid da70d6 palegoldenrod eee8aa palegreen 98fb98 paleturquoise afeeee palevioletred db7093 papayawhip ffefd5 peachpuff ffdab9 peru cd853f pink ffc0cb plum dda0dd powderblue b0e0e6 purple 800080 rebeccapurple 663399 red ff0000 rosybrown bc8f8f royalblue 4169e1 saddlebrown 8b4513 salmon fa8072 sandybrown f4a460 seagreen 2e8b57 seashell fff5ee sienna a0522d silver c0c0c0 skyblue 87ceeb slateblue 6a5acd slategray 708090 snow fffafa springgreen 00ff7f steelblue 4682b4 tan d2b48c teal 008080 thistle d8bfd8 tomato ff6347 turquoise 40e0d0 violet ee82ee wheat f5deb3 white ffffff whitesmoke f5f5f5 yellow ffff00 yellowgreen 9acd32".split(" ");
  const LIBS = {
    web: { name: "Web colours (named)", list: (() => { const o = []; for (let i = 0; i < CSS_NAMES.length; i += 2) o.push([CSS_NAMES[i], "#" + CSS_NAMES[i + 1]]); return o; })() },
    pastel: { name: "Pastels", list: [["Blush", "#f6c1c7"], ["Peach", "#fbd5b5"], ["Butter", "#fbf0b5"], ["Mint", "#c7ecd5"], ["Sky", "#c4e1f6"], ["Lilac", "#d9c8f0"], ["Rose", "#efb6d0"], ["Sand", "#ecdcc2"], ["Fog", "#e4e7ea"], ["Ink", "#5a6270"]] },
    earth: { name: "Earth tones", list: [["Bark", "#4a3426"], ["Umber", "#6f4e37"], ["Clay", "#b5651d"], ["Terracotta", "#c8553d"], ["Ochre", "#cc8e35"], ["Wheat", "#e4c99b"], ["Moss", "#6b7c3a"], ["Sage", "#a3b18a"], ["Slate", "#5e6b73"], ["Bone", "#f1ead8"]] },
    bright: { name: "Brights", list: [["Ink", "#14141f"], ["Cherry", "#e4002b"], ["Tangerine", "#ff8200"], ["Sunshine", "#ffd100"], ["Lime", "#78be20"], ["Jade", "#00a376"], ["Azure", "#0085ca"], ["Violet", "#7b2d8e"], ["Magenta", "#e0218a"], ["Paper", "#ffffff"]] },
  };
  /** each colour to the nearest colour of a library [[name, hex]] -> {map: old -> hex, names: hex -> name} */
  function mapToLibrary(cols, list) {
    const lib = (list || []).filter((e) => isHex(String(e[1]).toLowerCase())).map(([n, h]) => ({ n, h: h.toLowerCase(), lab: hexLab(h) })), map = new Map(), names = new Map();
    if (!lib.length) return { map, names };
    for (const c of cols) { const lab = hexLab(c.hex); let b = lib[0], bd = Infinity; for (const e of lib) { const d = de2000(lab, e.lab); if (d < bd) { bd = d; b = e; } } map.set(c.hex, b.h); names.set(b.h, b.n); }
    return { map, names };
  }
  /* ================================ the editor ================================ */
  function install(E) {
    const S = E.S, D = E.D, doc = E.doc || root.document, say = E.say, store = E.store;
    if (!D || !E.ui || !E.ui.addCmd) return;
    const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    let st = null;   // {layers, cols, base: Map old -> new, adj {h, s, l}, off: Set, sel: Set, orig: Map id -> {key: copy}, palettes}
    /** the layers it works on: the picked (a group = all in it); nothing picked = the whole picture */
    function scope() {
      const ids = new Set((S.picks || []).concat(E.layer() && E.layer().type !== "pixel" ? [E.layer().id] : []));
      let Ls = S.layers.filter((L) => ids.has(L.id));
      const out = new Set();
      for (const L of Ls) { out.add(L); if (L.type === "group") for (const k of D.descendants(S.layers, L.id)) out.add(k); }
      Ls = [...out].filter((L) => D.shown(S.layers, L));
      return Ls.length && collect(Ls).length ? { Ls, all: false } : { Ls: S.layers.filter((L) => D.shown(S.layers, L)), all: true };
    }
    const KEYS = ["shape", "text", "lpaint", "fill"];
    const finalOf = (hex) => (st.off.has(hex) ? hex : adjust(st.base.get(hex) || hex, st.adj));
    /** the picture as the mapping says (live - no undo step) */
    function preview() {
      if (!st) return;
      restore(false);
      for (const c of st.cols) { const to = finalOf(c.hex); if (to === c.hex) continue; for (const r of c.refs) { const L = S.layers.find((x) => x.id === r.id); if (L) setAt(L, r.path, to); } }
      for (const L of st.layers) if (D.isLive(L) || L.lpaint) D.rasterize(L);
      E.drawOverlay(); if (E.renderLayers) E.renderLayers();
    }
    /** the layers as they were (draw = redraw them now) */
    function restore(draw) {
      if (!st) return;
      for (const L of st.layers) { const o = st.orig.get(L.id); if (!o) continue; for (const k of KEYS) if (k in o) L[k] = clone(o[k]); }
      if (draw !== false) { for (const L of st.layers) if (D.isLive(L) || L.lpaint) D.rasterize(L); E.drawOverlay(); if (E.renderLayers) E.renderLayers(); }
    }
    /** the live changes made one undo step */
    function apply() {
      if (!st) return;
      const n = st.cols.filter((c) => finalOf(c.hex) !== c.hex).length;
      const map = new Map(st.cols.map((c) => [c.hex, finalOf(c.hex)])), cols = st.cols, layers = st.layers;
      restore(false);
      E.structOp("recolor artwork", () => {
        for (const c of cols) { const to = map.get(c.hex); if (to === c.hex) continue; for (const r of c.refs) { const L = S.layers.find((x) => x.id === r.id); if (L) setAt(L, r.path, to); } }
        for (const L of layers) if (D.isLive(L) || L.lpaint) D.rasterize(L);
      });
      st = null; close(true);
      say(`🎨 Recolor Artwork: ${n} colour(s) changed - one undo step`);
    }
    /** the current mapping baked in (sliders back to 0), so a new edit starts from what is shown */
    function bake() { for (const c of st.cols) if (!st.off.has(c.hex)) st.base.set(c.hex, finalOf(c.hex)); st.adj = { h: 0, s: 0, l: 0 }; }
    function setMap(m, label) { st.names = null; st.adj = { h: 0, s: 0, l: 0 }; for (const c of st.cols) st.base.set(c.hex, m.get(c.hex) || c.hex); refresh(); preview(); if (label) say("🎨 " + label); }
    /* ---- the window */
    const WHEEL = 210;
    function drawWheel(cv) {
      const g = cv.getContext("2d"), R = WHEEL / 2, id = g.createImageData(WHEEL, WHEEL);
      for (let y = 0; y < WHEEL; y++) for (let x = 0; x < WHEEL; x++) {
        const dx = x - R, dy = y - R, r = Math.hypot(dx, dy); if (r > R - 1) continue;
        const [rr, gg, bb] = hslRgb((Math.atan2(-dy, dx) * 180 / Math.PI + 360) % 360, (r / R) * 100, 50), o = (y * WHEEL + x) * 4;
        id.data[o] = rr; id.data[o + 1] = gg; id.data[o + 2] = bb; id.data[o + 3] = 255;
      }
      g.putImageData(id, 0, 0);
      const max = Math.max(...st.cols.map((c) => c.count));
      st.dots = st.cols.map((c) => { const to = finalOf(c.hex), [h, s] = hexHsl(to), a = h * Math.PI / 180, r = (s / 100) * (R - 8); return { hex: c.hex, x: R + Math.cos(a) * r, y: R - Math.sin(a) * r, to, size: 4 + 6 * Math.sqrt(c.count / max) }; });
      for (const d of st.dots) { g.beginPath(); g.arc(d.x, d.y, d.size, 0, Math.PI * 2); g.fillStyle = d.to; g.fill(); g.lineWidth = 2; g.strokeStyle = st.off.has(d.hex) ? "#888" : "#fff"; g.stroke(); g.lineWidth = 1; g.strokeStyle = "#000"; g.stroke(); }
    }
    function refresh() {
      const d = doc.getElementById("pcRcDlg"); if (!d || !st) return;
      drawWheel(d.querySelector("#rcWheel"));
      d.querySelector("#rcN").textContent = `${st.cols.length} colour${st.cols.length === 1 ? "" : "s"} in ${st.layers.length} layer${st.layers.length === 1 ? "" : "s"}${st.all ? " (the whole picture - pick layers to recolour only them)" : ""}`;
      d.querySelector("#rcRows").innerHTML = st.cols.map((c, i) => {
        const to = finalOf(c.hex);
        return `<div class="kxrow" data-ri="${i}" style="gap:6px;align-items:center;padding:2px 0">
          <input type="checkbox" data-rc="sel" ${st.sel.has(c.hex) ? "checked" : ""} title="Tick two rows, then ⇄ Swap">
          <span title="${c.hex}" style="display:inline-block;width:26px;height:18px;border:1px solid #666;background:${c.hex}"></span>→
          <input type="color" data-rc="to" value="${to}" title="The new colour" style="width:34px;height:22px;padding:0" ${st.off.has(c.hex) ? "disabled" : ""}>
          <span style="width:5.5em;color:var(--pc-dim,#aaa)" title="${st.names && st.names.get(to) ? esc(st.names.get(to)) : ""}">${st.names && st.names.get(to) ? esc(st.names.get(to)).slice(0, 14) : c.hex}</span><span style="flex:1;color:var(--pc-dim,#aaa)">× ${c.count}</span>
          <button class="ghost kxsm" data-rc="off" title="${st.off.has(c.hex) ? "Change this colour again" : "Keep this colour as it is"}">${st.off.has(c.hex) ? "↺" : "⊘"}</button></div>`;
      }).join("");
      d.querySelectorAll("[data-ri]").forEach((r) => {
        const c = st.cols[+r.dataset.ri];
        r.querySelector("[data-rc=sel]").onchange = (e) => { if (e.target.checked) st.sel.add(c.hex); else st.sel.delete(c.hex); };
        r.querySelector("[data-rc=to]").onchange = (e) => { bake(); st.base.set(c.hex, e.target.value.toLowerCase()); refresh(); preview(); };
        r.querySelector("[data-rc=off]").onclick = () => { if (st.off.has(c.hex)) st.off.delete(c.hex); else st.off.add(c.hex); refresh(); preview(); };
      });
      for (const k of ["h", "s", "l"]) { const el = d.querySelector("#rc" + k.toUpperCase()); if (el && +el.value !== st.adj[k]) el.value = st.adj[k]; }
      const P = d.querySelector("#rcPals");
      P.innerHTML = (st.palettes || []).map((p, i) => `<div class="kxrow" data-pi="${i}" style="gap:4px;cursor:pointer;padding:2px 0" title="Put this palette on the picture (darkest to darkest)"><span style="width:9em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.name)}</span>${p.colors.map((c) => `<span style="display:inline-block;width:20px;height:16px;background:${c};border:1px solid #555"></span>`).join("")}</div>`).join("");
      P.querySelectorAll("[data-pi]").forEach((r) => { r.onclick = () => usePalette(st.palettes[+r.dataset.pi]); });
    }
    function usePalette(p) { if (!st || !p) return; setMap(byLightness(st.cols, p.colors), `“${p.name}” on the picture - darkest to darkest, lightest to lightest`); }
    /** ✨ the local LLM: palettes from words (no LLM yet = the Download / Cancel box; the busy pill while it thinks) */
    async function ask(words, n) {
      words = String(words || "").trim(); if (!words) return say("✨ say what the colours should feel like, e.g. “sunset over the sea”");
      const NI = root.H3NeedInstall;
      if (NI && NI.ensure) { let ok = true; try { ok = await NI.ensure("llm", "✨ palettes from your words (Recolor Artwork)"); } catch (e) { ok = true; } if (!ok) return say("✨ palettes from words need the local LLM - not downloaded"); }
      const run = async () => {
        const r = await root.fetch("/api/palette/words", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ words, n: n || Math.min(8, Math.max(3, st ? st.cols.length : 5)), count: 4 }) });
        const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "HTTP " + r.status); return j.palettes || [];
      };
      try {
        const ps = await (root.H3Busy && root.H3Busy.task ? root.H3Busy.task("✨ The LLM is making palettes", run) : run());
        if (!st) return ps; st.palettes = ps; refresh(); say(`✨ ${ps.length} palette(s) for “${words}” - click one to put it on the picture`); return ps;
      } catch (e) { say("✨ " + e.message); return null; }
    }
    function open() {
      if (!S.w) return say("open a picture first");
      if (doc.getElementById("pcRcDlg")) close(false);
      const sc = scope(), cols = collect(sc.Ls);
      if (!cols.length) return say("🎨 Recolor Artwork: no colours to change here - shapes, type, Live Paint and fill layers have them (pixels: Image ▸ Adjustments)");
      const touched = new Set(cols.flatMap((c) => c.refs.map((r) => r.id))), layers = S.layers.filter((L) => touched.has(L.id));
      st = { layers, cols, all: sc.all, base: new Map(cols.map((c) => [c.hex, c.hex])), adj: { h: 0, s: 0, l: 0 }, off: new Set(), sel: new Set(), orig: new Map(layers.map((L) => [L.id, Object.fromEntries(KEYS.filter((k) => L[k] != null).map((k) => [k, clone(L[k])]))])), palettes: [] };
      const d = doc.createElement("div"); d.id = "pcRcDlg"; d.className = "pcdlg";
      d.style.cssText = "position:fixed;right:330px;top:110px;z-index:8990;background:var(--pc-panel,#222);color:var(--pc-text,#eee);border:1px solid var(--pc-line,#444);border-radius:6px;padding:10px 12px;width:620px;max-width:94vw;font-size:12px;box-shadow:0 8px 30px rgba(0,0,0,.5);max-height:80vh;overflow:auto";
      const sl = (id, lab, min, max) => `<label style="display:flex;gap:6px;align-items:center">${lab}<input id="${id}" type="range" min="${min}" max="${max}" step="1" value="0" style="flex:1"></label>`;
      d.innerHTML = `<div class="kxrow" style="font-weight:600"><span style="flex:1">🎨 Recolor Artwork</span><button class="ghost kxsm" id="rcX" title="Close - the picture as it was">✕</button></div>
        <div id="rcN" style="color:var(--pc-dim,#999);margin:2px 0 6px"></div>
        <div style="display:flex;gap:12px">
          <div style="width:${WHEEL}px;flex:none"><canvas id="rcWheel" width="${WHEEL}" height="${WHEEL}" style="cursor:pointer;border-radius:50%" title="Drag a dot: that colour's hue and saturation (🔗 Link: all of them together)"></canvas>
            <label style="display:block;margin:4px 0" title="Dragging one dot turns and spreads all of them together"><input type="checkbox" id="rcLink" checked> 🔗 Link the colours</label>
            ${sl("rcH", "Hue", -180, 180)}${sl("rcS", "Saturation", -100, 100)}${sl("rcL", "Lightness", -100, 100)}</div>
          <div style="flex:1;min-width:0"><div id="rcRows" style="max-height:260px;overflow:auto"></div>
            <div class="kxrow" style="gap:4px;flex-wrap:wrap;margin-top:6px"><button class="ghost kxsm" id="rcSwap" title="Swap the new colours of the two ticked rows">⇄ Swap</button><button class="ghost kxsm" id="rcReset" title="Every colour back to what it was">↺ Reset</button></div></div>
        </div>
        <div class="kxrow" style="gap:6px;flex-wrap:wrap;margin-top:8px;align-items:center">
          <button class="ghost kxsm" id="rcRed" title="Merge the colours into this many">Reduce to</button><input id="rcRN" type="number" min="1" max="24" value="${Math.max(1, Math.min(cols.length, 3))}" style="width:46px">
          <span class="sep"></span><select id="rcHk" title="A colour harmony from the most used colour">${Object.keys(HARMONIES).map((k) => `<option value="${k}">${k}</option>`).join("")}</select><button class="ghost kxsm" id="rcHar">Harmony</button>
          <span class="sep"></span><select id="rcLib" title="A colour library: each colour goes to its nearest colour there (and shows its name)"><option value="mine">Your swatches</option><option value="spot">Your spot inks</option>${Object.entries(LIBS).map(([k, v]) => `<option value="${k}">${v.name}</option>`).join("")}</select><button class="ghost kxsm" id="rcSw" title="Each colour to the nearest colour of the library">Map to library</button>
        </div>
        <div class="kxrow" style="gap:6px;margin-top:8px;align-items:center"><span>✨</span><input id="rcWords" type="text" placeholder="palettes from words - e.g. sunset over the sea" style="flex:1"><input id="rcWN" type="number" min="2" max="12" value="${Math.min(8, Math.max(3, cols.length))}" style="width:46px" title="Colours in each palette"><button class="ghost kxsm" id="rcAsk" title="The local LLM writes 4 palettes">✨ Ask</button></div>
        <div id="rcPals" style="margin:4px 0"></div>
        <div class="kxrow" style="gap:6px;margin-top:8px"><span style="flex:1;color:var(--pc-dim,#999)">The picture shows the change as you go.</span><button class="ghost" id="rcCancel">Cancel</button><button id="rcApply">✔ Apply</button></div>`;
      doc.body.appendChild(d);
      const $ = (id) => d.querySelector("#" + id);
      $("rcX").onclick = () => close(false); $("rcCancel").onclick = () => close(false); $("rcApply").onclick = () => apply();
      $("rcReset").onclick = () => { st.off.clear(); setMap(new Map(), "every colour back to what it was"); };
      $("rcSwap").onclick = () => { const t = [...st.sel]; if (t.length !== 2) return say("🎨 tick exactly two rows to swap"); bake(); const a = st.base.get(t[0]), b = st.base.get(t[1]); st.base.set(t[0], b); st.base.set(t[1], a); st.sel.clear(); refresh(); preview(); };
      $("rcRed").onclick = () => { const n = clamp(+$("rcRN").value || 1, 1, 24); setMap(reduce(st.cols, n), `the colours reduced to ${n}`); };
      $("rcHar").onclick = () => setMap(applyHarmony(st.cols, $("rcHk").value), `a ${$("rcHk").value} harmony`);
      $("rcSw").onclick = () => {
        const k = $("rcLib").value, list = k === "mine" ? (store.get("swatches", []) || []).filter(isHex).map((h, i) => ["swatch " + (i + 1), h]) : k === "spot" ? (store.get("spotInks", []) || []).filter((x) => x && isHex(x.color)).map((x) => [x.name, x.color]) : (LIBS[k] || LIBS.web).list;
        if (!list.length) return say(k === "spot" ? "🎨 you have no spot inks yet - the property bar's ◉ ink ▸ ＋ New ink" : "🎨 you have no swatches yet - Color Palette ▸ Your Swatches");
        const r = mapToLibrary(st.cols, list); setMap(r.map, `each colour mapped to its nearest in ${$("rcLib").selectedOptions[0].textContent}`); st.names = r.names; refresh();
      };
      $("rcAsk").onclick = () => ask($("rcWords").value, +$("rcWN").value);
      $("rcWords").onkeydown = (e) => { if (e.key === "Enter") ask($("rcWords").value, +$("rcWN").value); };
      for (const k of ["h", "s", "l"]) $("rc" + k.toUpperCase()).oninput = (e) => { st.adj[k] = +e.target.value; drawWheel($("rcWheel")); d.querySelectorAll("[data-ri]").forEach((r) => { const c = st.cols[+r.dataset.ri]; r.querySelector("[data-rc=to]").value = finalOf(c.hex); }); preview(); };
      // the wheel: drag a dot
      const wv = $("rcWheel"); let drag = null;
      const at = (e) => { const b = wv.getBoundingClientRect(); return [(e.clientX - b.left) * (WHEEL / b.width), (e.clientY - b.top) * (WHEEL / b.height)]; };
      wv.onpointerdown = (e) => { const [x, y] = at(e); let best = null, bd = 14; for (const dt of st.dots || []) { const dd = Math.hypot(dt.x - x, dt.y - y); if (dd < bd) { bd = dd; best = dt; } } if (!best) return; bake(); drag = { hex: best.hex, from: hexHsl(st.base.get(best.hex)), start: new Map(st.cols.map((c) => [c.hex, st.base.get(c.hex)])) }; wv.setPointerCapture && wv.setPointerCapture(e.pointerId); };
      wv.onpointermove = (e) => {
        if (!drag) return; const [x, y] = at(e), R = WHEEL / 2, h = (Math.atan2(-(y - R), x - R) * 180 / Math.PI + 360) % 360, s = clamp(Math.hypot(x - R, y - R) / (R - 8) * 100, 0, 100);
        const dh = h - drag.from[0], ks = drag.from[1] > 1 ? s / drag.from[1] : 1;
        if ($("rcLink").checked) for (const c of st.cols) { if (st.off.has(c.hex)) continue; const [h0, s0, l0] = hexHsl(drag.start.get(c.hex)); st.base.set(c.hex, s0 < 1 ? drag.start.get(c.hex) : hslHex(h0 + dh, s0 * ks, l0)); }
        else st.base.set(drag.hex, hslHex(h, s, drag.from[2]));
        refresh(); preview();
      };
      wv.onpointerup = () => { drag = null; };
      refresh();
      return d;
    }
    function close(applied) {
      const d = doc.getElementById("pcRcDlg"); if (d) d.remove();
      if (!applied && st) { restore(true); say("🎨 Recolor Artwork: the picture as it was"); }
      st = null;
    }
    E.ui.addCmd("edit.recolor", "🎨 Recolor Artwork…", "", open, {}, ["Edit", "edit.stroke"]);
    E.recolor = { open, close, apply, ask, usePalette, setMap, state: () => st, preview };
  }

  const api = { hexRgb, rgbHex, rgbHsl, hslRgb, hexHsl, hslHex, rgbLab, labRgb, labDist, collect, setAt, adjust, reduce, HARMONIES, harmonyHues, applyHarmony, byLightness, snap, LIBS, mapToLibrary, de2000, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.document) root.PCRecolor = api;
})(typeof window !== "undefined" ? window : globalThis);
