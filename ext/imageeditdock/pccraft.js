/* pccraft.js — 🎨 THE DESIGNER'S ADVANCED TOOLS (3.534.0), window.PCCraft: what a design (pcdesign.js) or a change to a piece (pcpieceedit.js) may ask of a layer
 * beyond words, shapes and shadows - done with the editor's OWN live features, so every one of them can be changed by hand afterwards.
 * Tim (24 Dec, verbatim): "can we get kevin to use image-editors advanced features like clipping mask, blend modes, text on path, insert in frame, shaping
 * tools, drop shadows, gradient fills, puzzle pieces, lighting, vanishing point, perspective planes, preset text options etc?"
 *   On a layer of the spec (sizes = shares of the page's height, places = shares of the page):
 *     preset     a ready look: gold | chrome | neon | embossed | glass | 3d pop | retro | fire | ice | letterpress (Layer Style, scaled to the letters / the shape), or a
 *                text effect preset by its name (yours too - static/textfx.js)
 *     clip       true = shows only where the layer right below it is; "Title" = where that layer is (a picture inside the letters)
 *     frame      "Badge" = inserted in that closed shape (pcframes.js)
 *     blend      16 modes · fade {from, to, angle | radial} (pctransp.js) · rotate °
 *     bevel, inner_shadow, inner_glow, satin, pattern {pattern, color, ground, scale, opacity, blend}
 *     path       text on a path: arc | smile | wave | rise | fall | circle, or {kind, bend 0..1, side}   warp {style, bend}   extrude {depth, angle, color}
 *     puzzle     {look, pieces, missing, at [x, y], depth}  (pcpuzzle.js)
 *     cut / add / intersect   [{shape, x, y, w, h, radius}] - shaping: other shapes taken out of / joined to / kept from a shape (exact curves, pcbool.js)
 *     shape      + star, burst, heart, arrow, chevron, plus, cross, check, bolt, bubble, drop, moon, house, cloud, ring, frame, ribbon, shield, wave, arch, tag, leaf
 *     plane      "wall" (a plane of the page) | {name, x, y, w} | perspective [[x, y] x 4] - on a vanishing point plane (pcvanish.js), still editable
 *     cutout     true = a picture's plain ground taken away (a logo on white / black: only the mark is left)   3.535.0
 *     recolor    "#hex" = the picture in that colour: a mark all of it, a photo toned (its own shapes and light stay)   3.535.0
 *     backlight  true | {mode halo | lightbox | neon, color}
 *   On the page: planes [{name, corners [[x, y] x 4 clockwise from the top left]}] · lighting {dim, sun {height, horizon, kelvin}, lights [{kind, x, y, kelvin, lumens, aim}]}
 *                (a live 💡 Lighting layer over the pictures, under the words - pclights.js)
 * Pure (Node: scripts/test-craft534.js): clean, cleanPage, KEYS, PRESETS, SHAPES, BLENDS, WARPS, pathOf, fadeOf, stylesOf, shapeOf, missingOf.
 * On the page: inLayer(E, L, c, l) before a layer goes in, arrange(E, made, page, waits) once they are all in, change(E, L, c), describe(L).
 */
(function (root) {
  "use strict";
  const isNode = typeof module !== "undefined" && module.exports && !(root.document && root.document.getElementById), req = (n, f) => root[n] || (isNode ? require(f) : null);
  const P_ = () => req("PCPath", "./pcpath.js"), ST_ = () => req("PCStyles", "./pcstyles.js"), D_ = () => req("PCDoc", "./pcdoc.js");
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), num = (v, d) => (v != null && v !== "" && typeof v !== "boolean" && Number.isFinite(+v) ? +v : d), low = (t) => String(t == null ? "" : t).toLowerCase().replace(/[_\s]+/g, " ").trim(), r1 = (v) => Math.round(v * 10) / 10;
  const isOff = (v) => v === false || v === null || /^(?:none|off|no|false|remove|plain)$/i.test(String(v)), HEX = (c, d) => { const s = String(c || "").trim(); return /^#[0-9a-f]{6}$/i.test(s) ? s.toLowerCase() : /^#[0-9a-f]{3}$/i.test(s) ? "#" + s.slice(1).split("").map((x) => x + x).join("").toLowerCase() : d; };
  const BLENDS = ["normal", "multiply", "screen", "overlay", "darken", "lighten", "color-dodge", "color-burn", "hard-light", "soft-light", "difference", "exclusion", "hue", "saturation", "color", "luminosity"];
  const blendOf = (b) => { const s = low(b).replace(/colour/g, "color").replace(/ /g, "-").replace(/^(?:linear-dodge|add|lighter)$/, "color-dodge"); return BLENDS.includes(s) ? s : ""; };
  const PRESETS = ["Gold", "Chrome", "Neon", "Embossed", "Glass", "3D Pop", "Retro", "Fire", "Ice", "Letterpress"];
  const presetOf = (v) => { const s = low(v).replace(/\b(?:text|letters?|effect|style|look|foil|metal(?:lic)?)\b/g, " ").replace(/\s+/g, " ").trim(); if (!s) return ""; const A = { golden: "Gold", silver: "Chrome", steel: "Chrome", emboss: "Embossed", "3d": "3D Pop", "pop": "3D Pop", flames: "Fire", flame: "Fire", frozen: "Ice", frost: "Ice", "letter press": "Letterpress", debossed: "Letterpress", vintage: "Retro" }; return PRESETS.find((p) => low(p) === s) || A[s] || ""; };
  const PATTERNS = ["checker", "stripes", "diagonal", "dots", "grid", "bricks", "waves", "carbon", "noise", "halftone", "glitter"];
  const WARPS = ["arc", "arcLower", "arcUpper", "arch", "bulge", "shellLower", "shellUpper", "flag", "wave", "fish", "rise", "fisheye", "inflate", "squeeze", "twist", "wedge"];
  const CURVES = ["arc", "smile", "wave", "rise", "fall", "circle"];
  const LOOKS = { jigsaw: { style: "classic" }, wonky: { style: "wonky" }, square: { style: "square" }, unique: { style: "unique" }, broken: { style: "broken", knob: 25 }, "stained glass": { look: "glass", lead: 6, reflect: 25 }, stone: { look: "stone", texture: "granite" }, shattered: { look: "shatter", holeSize: 16, rows: 7, cols: 26, knob: 36, hole: "clear" }, cobweb: { look: "cobweb", holeSize: 3, rows: 10, cols: 20, knob: 12, hole: "picture" } };
  const lookOf = (v) => { const s = low(v); return LOOKS[s] ? s : /glass/.test(s) && /stain|church|window/.test(s) ? "stained glass" : /shatter|smash|crack/.test(s) ? "shattered" : /web/.test(s) ? "cobweb" : /stone|rock|brick/.test(s) ? "stone" : /broken|tile|mosaic/.test(s) ? "broken" : /square/.test(s) ? "square" : /wonky|hand/.test(s) ? "wonky" : "jigsaw"; };
  const LIGHTS = ["bulb", "down", "street", "lamppost", "stadium", "hanging", "wall", "tube"];
  const lightOf = (v) => { const s = low(v).replace(/ /g, ""); return LIGHTS.includes(s) ? s : /stadium|flood/.test(s) ? "stadium" : /spot|down/.test(s) ? "down" : /street/.test(s) ? "street" : /post|lantern/.test(s) ? "lamppost" : /hang|pendant|chandelier/.test(s) ? "hanging" : /wall/.test(s) ? "wall" : /tube|neon|strip|fluor/.test(s) ? "tube" : "bulb"; };
  /* ---- shapes: the editor's own custom shapes + a few of a designer's (each in a 100 x 100 box) */
  const MORE = {
    ribbon: "M0 18 L14 18 L14 8 L86 8 L86 18 L100 18 L90 46 L100 74 L80 74 L80 84 L20 84 L20 74 L0 74 L10 46 Z", shield: "M50 0 C66 9 82 13 100 13 C101 56 84 85 50 100 C16 85 -1 56 0 13 C18 13 34 9 50 0 Z", wave: "M0 30 C18 0 33 0 50 25 C67 50 82 50 100 20 L100 100 L0 100 Z",
    arch: "M0 100 L0 50 C0 22 22 0 50 0 C78 0 100 22 100 50 L100 100 Z", tag: "M0 50 L24 0 L100 0 L100 100 L24 100 Z", leaf: "M0 100 C0 40 40 0 100 0 C100 60 60 100 0 100 Z" };
  const NAMES = { heart: "heart", arrow: "arrow", chevron: "chevron", plus: "plus", cross: "cross", check: "check", tick: "check", bolt: "bolt", lightning: "bolt", bubble: "bubble", "speech bubble": "bubble", drop: "drop", moon: "moon", house: "house", cloud: "cloud", ring: "ring", donut: "ring", frame: "frame", border: "frame" };
  const SHAPES = ["star", "burst", "heart", "arrow", "chevron", "plus", "cross", "check", "bolt", "bubble", "drop", "moon", "house", "cloud", "ring", "frame"].concat(Object.keys(MORE));
  /** the special shape a word means, "" = one of the plain ones (rect, ellipse, line, triangle, polygon) (pure) */
  const shapeName = (v) => { const s = low(v); return /^stars?$/.test(s) ? "star" : /burst|badge|seal|sunburst|splat/.test(s) ? "burst" : MORE[s] ? s : NAMES[s] || (/ribbon|banner/.test(s) ? "ribbon" : /label/.test(s) ? "tag" : /window/.test(s) ? "arch" : ""); };
  function starD(n, inner) { const p = []; for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + (i * Math.PI) / n, r = i % 2 ? 50 * inner : 50; p.push(`${r1(50 + Math.cos(a) * r)} ${r1(50 + Math.sin(a) * r)}`); } return "M" + p.join(" L") + " Z"; }
  /** a shape {shape, x, y, w, h, radius, points, sides} in px as a path (pure) */
  function pathFor(s, op) {
    const Q = P_(), n = shapeName(s.shape), o = op || "add";
    if (n === "star" || n === "burst") return Q.custom({ d: starD(clamp(Math.round(num(s.points, n === "star" ? 5 : 16)), 3, 60), n === "star" ? 0.42 : 0.8) }, s.x, s.y, s.w, s.h, o);
    if (n) return Q.custom(MORE[n] ? { d: MORE[n] } : n, s.x, s.y, s.w, s.h, o);
    return Q.fromShape({ kind: ["ellipse", "line", "triangle", "polygon"].includes(s.shape) ? s.shape : s.shape === "circle" ? "ellipse" : "rect", x: s.x, y: s.y, w: s.w, h: s.h, radius: s.radius || 0, sides: s.sides || 6 }, o);
  }
  /** a shape layer's path when it needs one: a special shape, or shapes cut out / added / intersected (pure) -> path | null */
  function shapeOf(l, c) {
    const parts = (c && c.parts) || []; if (!shapeName(l.shape) && !parts.length) return null;
    const p = pathFor(l); for (const q of parts) { const k = pathFor(q, q.op); p.subs.push(...k.subs.map((s, i) => (i === 0 || q.op !== "subtract" ? Object.assign({}, s, { op: q.op }) : Object.assign({}, s, { op: "add" })))); }
    return p;
  }

  /* ---- a layer's asks, tidied (px) */
  const KEYS = ["cutout", "recolor", "preset", "clip", "frame", "fade", "rotate", "bevel", "inner_shadow", "inner_glow", "satin", "pattern", "path", "warp", "extrude", "puzzle", "plane", "perspective", "backlight", "cut", "add", "intersect"];
  const ALIAS = { cut_out: "cutout", remove_background: "cutout", recolour: "recolor", tint: "recolor", innerShadow: "inner_shadow", innerGlow: "inner_glow", inside: "frame", in_frame: "frame", mask: "clip", clip_to: "clip", clipping_mask: "clip", text_path: "path", on_path: "path", rotation: "rotate", angle: "rotate", three_d: "extrude", "3d": "extrude", subtract: "cut", union: "add", effect: "preset", style_preset: "preset", text_effect: "preset", transparency: "fade", corners: "perspective" };
  const side = (v, S, d) => { if (typeof v === "string" && /%\s*$/.test(v)) return (parseFloat(v) / 100) * S; const n = num(v, d); return n == null ? n : Math.abs(n) <= 1.5 ? n * S : n; };
  const quad = (c, W, H) => { const q = Array.isArray(c) && c.length === 4 ? c.map((p) => (Array.isArray(p) ? p : p && typeof p === "object" ? [p.x, p.y] : [])).map((p) => [side(p[0], W, NaN), side(p[1], H, NaN)]) : null; if (!q || q.some((p) => !Number.isFinite(p[0]) || !Number.isFinite(p[1]))) return null;
    const X = (a, b, d) => (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]), s = [0, 1, 2, 3].map((i) => X(q[i], q[(i + 1) % 4], q[(i + 2) % 4])); return s.every((t) => t > 0) || s.every((t) => t < 0) ? q : null; };
  /** what a layer asks for beyond the plain spec -> {…} | null; an ask taken away (false / "none") stays as null (pure) */
  function clean(l0, W, H, type) {
    if (!l0 || typeof l0 !== "object") return null; const l = {}, c = {}; for (const [k, v] of Object.entries(l0)) { const q = KEYS.includes(k) ? k : ALIAS[k]; if (q && v !== undefined && !(q !== k && l[q] !== undefined)) l[q] = v; }
    const text = type === "text", set = (k, v) => { if (v !== undefined) c[k] = v; };
    for (const k of Object.keys(l)) if (isOff(l[k]) && !(k === "clip" && l[k] === "none")) c[k] = null; else if (k === "clip" && l[k] === "none") c[k] = null;
    const on = (k) => l[k] !== undefined && c[k] === undefined, obj = (k) => (l[k] && typeof l[k] === "object" && !Array.isArray(l[k]) ? l[k] : {});
    if (on("preset")) { const n = typeof l.preset === "object" ? l.preset.name : l.preset, p = presetOf(n); if (p) set("preset", p); else if (text && String(n || "").trim() && n !== true) set("fx", String(n).trim().slice(0, 60)); }
    if (on("clip")) set("clip", l.clip === true || /^(?:true|yes|below|the layer below)$/i.test(String(l.clip)) ? true : String((l.clip && l.clip.to) || l.clip).slice(0, 60));
    if (on("frame")) { const n = String((l.frame && l.frame.name) || l.frame); if (n && n !== "true") set("frame", n.slice(0, 60)); }
    if (on("fade")) { const f = obj("fade"); set("fade", { from: clamp(num(f.from, 1), 0, 1), to: clamp(num(f.to, 0), 0, 1), angle: num(f.angle, typeof l.fade === "number" ? l.fade : 180), type: f.type === "radial" || l.fade === "radial" ? "radial" : "linear", mid: clamp(num(f.mid, 0.5), 0.05, 0.95) }); }
    if (on("rotate")) { const a = ((num(l.rotate, 0) + 180) % 360 + 360) % 360 - 180; if (Math.abs(a) > 0.2 || l0.rotate === 0) set("rotate", r1(a)); }
    if (on("bevel")) { const b = obj("bevel"); set("bevel", { style: /outer/.test(low(b.style || l.bevel)) ? "outer bevel" : /pillow/.test(low(b.style || l.bevel)) ? "pillow emboss" : /emboss/.test(low(b.style || l.bevel)) ? "emboss" : "inner bevel", size: Math.max(1, Math.round(clamp(side(b.size, H, H * 0.004), 1, H * 0.03))), depth: clamp(num(b.depth, 140), 10, 500), angle: num(b.angle, 120) }); }
    if (on("inner_shadow")) { const b = obj("inner_shadow"); set("inner_shadow", { color: HEX(b.color, "#000000"), opacity: clamp(num(b.opacity, 0.6), 0, 1), angle: num(b.angle, 120), distance: Math.round(clamp(side(b.distance, H, H * 0.003), 0, H * 0.05)), size: Math.round(clamp(side(b.size, H, H * 0.006), 0, H * 0.06)) }); }
    if (on("inner_glow")) { const b = obj("inner_glow"); set("inner_glow", { color: HEX(b.color, "#ffffff"), opacity: clamp(num(b.opacity, 0.7), 0, 1), size: Math.round(clamp(side(b.size, H, H * 0.008), 1, H * 0.06)) }); }
    if (on("satin")) { const b = obj("satin"); set("satin", { color: HEX(b.color, "#000000"), opacity: clamp(num(b.opacity, 0.4), 0, 1), distance: Math.max(1, Math.round(H * 0.006)), size: Math.max(1, Math.round(H * 0.008)) }); }
    if (on("pattern")) { const b = typeof l.pattern === "string" ? { pattern: l.pattern } : obj("pattern"), s = low(b.pattern || b.name || b.type), k = PATTERNS.find((p) => s === p || s.replace(/s$/, "") === p.replace(/s$/, "")) || (/polka|dot/.test(s) ? "dots" : /diagonal/.test(s) ? "diagonal" : /stripe|line/.test(s) ? "stripes" : /check/.test(s) ? "checker" : /brick/.test(s) ? "bricks" : /wave/.test(s) ? "waves" : /grid/.test(s) ? "grid" : /half/.test(s) ? "halftone" : /glit|spark/.test(s) ? "glitter" : /noise|grain/.test(s) ? "noise" : ""); if (k) set("pattern", { pattern: k, c1: HEX(b.color || b.c1, "#ffffff"), c2: HEX(b.ground || b.background || b.c2, "#000000"), scale: clamp(num(b.scale, Math.max(100, H / 12)), 10, 1000), opacity: clamp(num(b.opacity, 0.25), 0, 1), blend: blendOf(b.blend) || "overlay" }); }
    if (on("puzzle")) { const b = typeof l.puzzle === "string" ? { look: l.puzzle } : obj("puzzle"); set("puzzle", { look: lookOf(b.look || b.style || b.kind), pieces: clamp(Math.round(num(b.pieces, num(b.count, 24))), 2, 300), missing: clamp(Math.round(num(b.missing, num(b.remove, num(b.removed, 0)))), 0, 60), at: Array.isArray(b.at) && b.at.length === 2 ? b.at.map((q) => clamp(num(q, 0.8), 0, 1)) : null, depth: clamp(num(b.depth, 55), 0, 100), seed: clamp(Math.round(num(b.seed, 7)), 1, 99999) }); }
    if (on("perspective")) { const q = quad(l.perspective, W, H); if (q) set("plane", { q, fill: true }); }
    if (on("plane") && !c.plane) { const b = typeof l.plane === "string" ? { name: l.plane } : obj("plane"), q = b.corners ? quad(b.corners, W, H) : null; if (b.name || q) set("plane", Object.assign({ name: String(b.name || "").slice(0, 40), x: clamp(num(b.x, 0.5), 0, 1), y: clamp(num(b.y, 0.5), 0, 1), w: clamp(num(b.w != null ? b.w : b.size, 0.85), 0.02, 3), fill: b.fill === true }, b.stretch === true ? { stretch: true } : {}, q ? { q } : {})); }
    if (on("backlight")) { const b = obj("backlight"), m = low(b.mode || (typeof l.backlight === "string" ? l.backlight : "")); set("backlight", { mode: /box/.test(m) ? "lightbox" : /neon|edge|tube/.test(m) ? "edge" : "halo", color: HEX(b.color || (typeof l.backlight === "string" ? l.backlight : ""), ""), kelvin: clamp(num(b.kelvin, 3000), 1500, 12000), lumens: clamp(num(b.lumens, 3500), 100, 60000) }); }
    if (type === "image") {
      if (on("cutout")) set("cutout", true);
      if (on("recolor")) { const p = presetOf(l.recolor), h = HEX(l.recolor, ""); if (h) set("recolor", h); else if (p && !c.preset) set("preset", p); }
    }
    if (text) {
      if (on("path")) { const b = typeof l.path === "string" ? { kind: l.path } : l.path === true ? {} : obj("path"), s = low(b.kind || b.shape || b.type || b.style), k = CURVES.includes(s) ? s : /circle|round|ring/.test(s) ? "circle" : /wav|s curve/.test(s) ? "wave" : /smile|down|valley|bottom|lower/.test(s) ? "smile" : /fall|descend/.test(s) ? "fall" : /rise|diagonal|ascend|slope/.test(s) ? "rise" : "arc"; set("path", { kind: k, bend: clamp(num(b.bend, num(b.amount, 0.3)), 0.03, 1) > 1 ? 1 : clamp(Math.abs(num(b.bend, num(b.amount, 0.3))) > 1 ? Math.abs(num(b.bend, num(b.amount, 0.3))) / 100 : Math.abs(num(b.bend, num(b.amount, 0.3))), 0.03, 1), side: /bottom|inside|lower/.test(low(b.side)) ? "bottom" : "top" }); }
      if (on("warp")) { const b = typeof l.warp === "string" ? { style: l.warp } : obj("warp"), s = low(b.style || b.kind).replace(/ /g, ""), k = WARPS.find((q) => q.toLowerCase() === s); if (k) { const n = num(b.bend, 35); set("warp", { style: k, bend: clamp(Math.abs(n) <= 1 && n !== 0 ? n * 100 : n, -100, 100) }); } }
      if (on("extrude")) { const b = obj("extrude"); set("extrude", { on: true, depth: Math.max(2, Math.round(clamp(side(b.depth, H, H * 0.012), 2, H * 0.08))), angle: num(b.angle, 135), color: HEX(b.color, null), shade: clamp(num(b.shade, 0.5), 0, 1) }); }
    }
    if (type === "shape") {
      const parts = []; for (const [k, op] of [["cut", "subtract"], ["add", "add"], ["intersect", "intersect"]]) if (on(k)) for (const q of (Array.isArray(l[k]) ? l[k] : [l[k]]).slice(0, 12)) { if (!q || typeof q !== "object") continue; const w = side(q.w != null ? q.w : q.width, W, 0), h = side(q.h != null ? q.h : q.height, H, 0); if (!(w > 0 && h > 0)) continue; parts.push({ op, shape: low(q.shape || q.kind || "rect"), x: side(q.x, W, 0), y: side(q.y, H, 0), w, h, radius: side(q.radius, Math.min(w, h), 0), points: q.points, sides: q.sides }); }
      if (parts.length) set("parts", parts);
    }
    for (const k of ["cut", "add", "intersect"]) delete c[k]; if (c.perspective === null) { delete c.perspective; if (c.plane === undefined) c.plane = null; }
    return Object.keys(c).length ? c : null;
  }
  /** the page's own asks: planes and lighting (pure) */
  function cleanPage(pg, W, H) {
    const out = { planes: [], lighting: null }, L = Array.isArray(pg && pg.planes) ? pg.planes : pg && pg.planes && typeof pg.planes === "object" ? Object.entries(pg.planes).map(([name, c]) => ({ name, corners: Array.isArray(c) ? c : c && c.corners })) : [];
    L.slice(0, 6).forEach((p, i) => { const q = p && quad(p.corners || p.q || p.points, W, H); if (q) out.planes.push({ name: String(p.name || "plane " + (i + 1)).slice(0, 40), q }); });
    const li = pg && (pg.lighting || pg.lights); if (li && !isOff(li)) out.lighting = cleanLight(Array.isArray(li) ? { lights: li } : li);
    return out;
  }
  function cleanLight(x) {
    if (!x || typeof x !== "object") return x === true ? cleanLight({ sun: {} }) : null; const s = x.sun, K = (v, d) => { const w = low(v); return Number.isFinite(+v) ? clamp(+v, 1000, 20000) : /golden|candle|very warm/.test(w) ? 2200 : /warm/.test(w) ? 2900 : /cool|cold|blue/.test(w) ? 7500 : /neutral|day|white/.test(w) ? 5200 : d; };
    const sun = s && !isOff(s) ? { type: "sun", height: clamp(num(s.height, 30), 0, 90), horizon: clamp(num(s.horizon, /right/.test(low(s.from || s.side)) ? 45 : -45), -100, 100), kelvin: K(s.kelvin || s.color, 4200), lumens: clamp(num(s.lumens, 2500), 100, 20000), sky: clamp(num(s.sky, 40), 0, 100), byTime: false, time: 15 } : null;
    const lights = (Array.isArray(x.lights) ? x.lights : []).slice(0, 8).filter((q) => q && typeof q === "object").map((q) => { const o = { kind: lightOf(q.kind || q.type || "bulb"), x: clamp(num(q.x, 0.5), 0, 1), y: clamp(num(q.y, 0.3), 0, 1), kelvin: K(q.kelvin || q.color, 0) }; if (num(q.lumens, 0) > 0) o.lumens = clamp(+q.lumens, 50, 120000); if (num(q.reach, 0) > 0) o.reach = clamp(+q.reach <= 1.5 ? +q.reach * 100 : +q.reach, 5, 200); if (Array.isArray(q.aim) && q.aim.length === 2) o.aim = q.aim.map((v) => clamp(num(v, 0), -1, 1)); if (Array.isArray(q.at) && q.at.length === 2) { o.tx = clamp(num(q.at[0], 0.5), 0, 1); o.ty = clamp(num(q.at[1], 0.6), 0, 1); } return o; });
    return sun || lights.length ? { sun, lights, dim: clamp(num(x.dim, lights.length ? 45 : 20), 0, 90), shine: clamp(num(x.shine, 20), 0, 100) } : null;
  }

  /* ---- the values the editor keeps (pure) */
  /** a text's path inside its box, the letters `size` high and `len` long -> {x, y, path, align} */
  function pathOf(p, b, size, len) {
    if (p.kind === "circle") { const r = Math.max(size * 0.8, Math.min(b.w, b.h > size * 3 ? b.h : b.w) / 2 - size); return { x: Math.round(b.x + b.w / 2), y: Math.round(b.y + (b.h > size * 3 ? b.h / 2 : r + size)), align: "center", path: { kind: "circle", r: Math.round(r), start: p.side === "bottom" ? 180 : 0, side: p.side } }; }
    const w = Math.min(b.w, Math.max(len * 1.04, size * 2)), x0 = b.x + (b.w - w) / 2, n = 9, sag = p.bend * w * 0.5, pts = [];
    for (let i = 0; i < n; i++) { const u = i / (n - 1), k = p.kind, y = k === "arc" ? -sag * 4 * u * (1 - u) : k === "smile" ? sag * 4 * u * (1 - u) : k === "wave" ? -Math.sin(u * Math.PI * 2) * sag * 0.5 : k === "rise" ? -u * sag : u * sag; pts.push([u * w, y]); }
    const top = Math.min(...pts.map((q) => q[1])), y0 = b.y + size - top;                                                     // the letters stand on it: their tops at the box's top
    return { x: Math.round(x0), y: Math.round(y0), align: "center", path: { kind: "curve", pts: pts.map((q) => [r1(q[0]), r1(q[1])]), offset: 50, flip: false } };
  }
  /** how long a path in a box of width w is */
  const pathLen = (p, b, size) => { if (p.kind === "circle") return 2 * Math.PI * Math.max(size * 0.8, Math.min(b.w, b.h > size * 3 ? b.h : b.w) / 2 - size) * 0.92; const q = pathOf(p, b, size, b.w).path.pts; let L = 0; for (let i = 1; i < q.length; i++) L += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); return L * 0.96; };
  function fadeOf(f) { if (f.type === "radial") return { on: true, type: "radial", u0: 0.5, v0: 0.5, u1: 1, v1: 0.5, a0: f.from, a1: f.to, mid: f.mid }; const a = (f.angle * Math.PI) / 180, dx = Math.sin(a) / 2, dy = -Math.cos(a) / 2; return { on: true, type: "linear", u0: r1((0.5 - dx) * 100) / 100, v0: r1((0.5 - dy) * 100) / 100, u1: r1((0.5 + dx) * 100) / 100, v1: r1((0.5 + dy) * 100) / 100, a0: f.from, a1: f.to, mid: f.mid }; }
  const PXS = { shadow: ["distance", "size"], innerShadow: ["distance", "size"], outerGlow: ["size"], innerGlow: ["size"], stroke: ["size"], bevel: ["size", "soften"], satin: ["distance", "size"] };
  const grey = (h) => { const n = parseInt(String(h || "#ffffff").slice(1), 16), a = [n >> 16, (n >> 8) & 255, n & 255]; return Math.max(...a) - Math.min(...a) < 40; };
  /** the layer styles an ask makes over the ones there; u = the letters' (or the shape's) size in px, color = the layer's own (pure) */
  function stylesOf(c, cur, u, color) {
    const D = (D_() || {}).STYLE_DEFAULTS || {}, S = ST_(); let st = Object.assign({}, cur || {});
    if (c.preset === null) { for (const k of Object.keys(PXS).concat(["colorOverlay", "gradientOverlay"])) delete st[k]; }
    else if (c.preset && S) { const P = S.presetStyles(c.preset, D), k = Math.max(0.4, u / 50), own = {}; for (const [n, s] of Object.entries(P || {})) if (s.on) { own[n] = Object.assign({}, s); for (const f of PXS[n] || []) if (own[n][f] != null) own[n][f] = Math.max(f === "size" ? 1 : 0, Math.round(own[n][f] * k)); }
      if (c.preset === "Neon" && color && !grey(color)) { own.innerGlow.color = color; own.outerGlow.color = color; }
      const keep = {}; for (const n of ["puzzle"]) if (st[n]) keep[n] = st[n]; if (cur && cur.shadow && c.keepShadow) keep.shadow = cur.shadow; st = Object.assign(own, keep); }
    const put = (k, v) => { if (v === null) delete st[k]; else if (v) st[k] = Object.assign({}, D[k], v, { on: true }); };
    if ("bevel" in c) put("bevel", c.bevel); if ("inner_shadow" in c) put("innerShadow", c.inner_shadow); if ("inner_glow" in c) put("innerGlow", c.inner_glow); if ("satin" in c) put("satin", c.satin); if ("pattern" in c) put("patternOverlay", c.pattern); if (c.puzzle === null) delete st.puzzle;
    return Object.keys(st).length ? st : null;
  }
  /** which pieces are out: n of them, near `at` (0..1 of the box) when said (pure) */
  function missingOf(p, rows, cols, total) {
    const n = Math.min(p.missing || 0, Math.max(0, total - 1)); if (!n) return []; const ids = Array.from({ length: total }, (_, i) => i);
    if (p.at && total === rows * cols) return ids.map((i) => [i, Math.hypot(((i % cols) + 0.5) / cols - p.at[0], (Math.floor(i / cols) + 0.5) / rows - p.at[1])]).sort((a, b) => a[1] - b[1]).slice(0, n).map((q) => q[0]);
    let s = p.seed * 7919 + 13; const out = []; while (out.length < n) { s = (s * 48271) % 2147483647; out.push(ids.splice(s % ids.length, 1)[0]); } return out;
  }
  /* ---- 3.535.0: a logo is a PICTURE of a mark on a plain ground (Tim's: white glowing lines on black). d = RGBA pixels of its box, in place (pure) */
  /** the ground's colour when the box's edge is one plain colour, null = it is not (a photo), "clear" = there is none (a cut-out picture) */
  function groundOf(d, w, h) {
    const P = [], at = (x, y) => { const i = (y * w + x) * 4; P.push([d[i], d[i + 1], d[i + 2], d[i + 3]]); }, sx = Math.max(1, Math.floor(w / 60)), sy = Math.max(1, Math.floor(h / 60)), k = Math.min(2, w - 1, h - 1);
    for (let x = 0; x < w; x += sx) { at(x, k); at(x, h - 1 - k); } for (let y = 0; y < h; y += sy) { at(k, y); at(w - 1 - k, y); }
    const see = P.filter((p) => p[3] > 200); if (see.length < P.length * 0.5) return "clear";
    const mid = [0, 1, 2].map((c) => see.map((p) => p[c]).sort((a, b) => a - b)[see.length >> 1]), near = see.filter((p) => Math.max(...[0, 1, 2].map((c) => Math.abs(p[c] - mid[c]))) < 34).length; return near >= see.length * 0.8 ? mid : null;
  }
  /** the ground taken away: what differs from it stays, its soft edges half there; hard = without the glow round it -> true | false (no plain ground) */
  function knock(d, w, h, hard) {
    const G = groundOf(d, w, h); if (!G) return false; if (G === "clear") { if (hard) for (let i = 3; i < d.length; i += 4) { const a = d[i] / 255, t = clamp((a - 0.3) / 0.4, 0, 1); d[i] = Math.round(255 * t * t * (3 - 2 * t)); } return true; }
    const n = w * h, D = new Uint8Array(n), H = new Uint32Array(256); for (let i = 0; i < n; i++) { const q = i * 4, v = d[q + 3] ? Math.max(Math.abs(d[q] - G[0]), Math.abs(d[q + 1] - G[1]), Math.abs(d[q + 2] - G[2])) : 0; D[i] = v; H[v]++; }
    let far = 0, seen = 0; for (let v = 255; v > 24; v--) far += H[v]; if (far < n * 0.001) return false; let top = 255; for (let v = 255; v > 24; v--) { seen += H[v]; if (seen >= far * 0.12) { top = v; break; } }
    const lo = hard ? top * 0.42 : Math.max(10, top * 0.08), hi = hard ? top * 0.72 : top * 0.85;
    for (let i = 0; i < n; i++) { const q = i * 4, t = clamp((D[i] - lo) / Math.max(1, hi - lo), 0, 1), a = hard ? t * t * (3 - 2 * t) : t; if (a > 0 && a < 1) for (let c = 0; c < 3; c++) d[q + c] = clamp(Math.round((d[q + c] - G[c] * (1 - a)) / a), 0, 255); d[q + 3] = Math.round(d[q + 3] * a); }
    return true;
  }
  /** a photo toned: its light and dark kept, dark - the colour - light (pure) */
  function tone(d, hex) { const n = parseInt(String(hex).slice(1), 16), C = [n >> 16, (n >> 8) & 255, n & 255]; for (let i = 0; i < d.length; i += 4) { const v = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255; for (let c = 0; c < 3; c++) d[i + c] = Math.round(v < 0.55 ? C[c] * (v / 0.55) : C[c] + (255 - C[c]) * ((v - 0.55) / 0.45) * 0.9); } }
  const MARK = { Gold: "#d9a520", Chrome: "#b8c0cc" };
  const pure = { groundOf, knock, tone, KEYS, ALIAS, PRESETS, BLENDS, SHAPES, WARPS, CURVES, PATTERNS, LOOKS, LIGHTS, blendOf, presetOf, shapeName, lookOf, clean, cleanPage, cleanLight, pathOf, pathLen, fadeOf, stylesOf, shapeOf, missingOf, quad };
  if (isNode) { module.exports = pure; return; }

  /* ================================ the page ================================ */
  const DD = (E) => E.D || root.PCDoc, boxOf = (L) => (L && L.canvas && root.PCProof ? root.PCProof.alphaBox(L.canvas, 2) : null), draw = (E, L) => { const D = DD(E); if (L.type !== "pixel" && D.rasterize) D.rasterize(L); L.ver = (L.ver || 0) + 1; };
  const measure = (E, t, size) => { const g = (E.newCanvas ? E.newCanvas(8, 8) : root.document.createElement("canvas")).getContext("2d"); g.font = DD(E).fontCss ? DD(E).fontCss(Object.assign({}, t, { size })) : `${t.weight || 400} ${size}px ${t.font}`; return g.measureText(String(t.str).replace(/\n/g, " ")).width + ((t.tracking || 0) / 1000) * size * String(t.str).length; };
  /** the text effect preset a name means (built in from PSDs, your imports) -> its id | "" */
  function fxOf(name) { const L = root.H3TextFx && root.H3TextFx.list ? root.H3TextFx.list() : [], n = low(name), hit = L.find((p) => low(p.name) === n) || L.find((p) => low(p.name).includes(n) || n.includes(low(p.name))); return hit ? hit.id : ""; }
  /** what needs only the layer itself; b = the box the design gave it -> notes */
  function inLayer(E, L, c, b, extra) {
    const notes = [], W = L.canvas.width, H = L.canvas.height; if (!c) return notes;
    if (L.type === "text" && L.text) {
      const t = L.text;
      if ("path" in c || "warp" in c || "extrude" in c || "fx" in c || c.preset === null) L.text = Object.assign({}, t);
      if (c.path === null && L.text.path) { const o = boxOf(L) || b; delete L.text.path; L.text.align = "center"; L.text.x = Math.round(o.x + o.w / 2); L.text.y = Math.round(o.y + Math.max(0, o.h - L.text.size * 1.2) / 2); }
      if (c.path) { L.text.str = String(L.text.str).replace(/\s*\n\s*/g, " "); if (L.text.path && !extra) { const o = boxOf(L); if (o) b = o; } let size = L.text.size; const room = { x: b.x, y: b.y, w: Math.max(b.w, size * 2), h: b.h || 0 }; for (let k = 0; k < 24 && size > 8 && measure(E, L.text, size) > pathLen(c.path, room, size); k++) size = Math.round(size * 0.94); L.text.size = size; const p = pathOf(c.path, room, size, measure(E, L.text, size)); Object.assign(L.text, p); delete L.text.warp; }
      if (c.warp !== undefined && !(c.path)) { if (c.warp) L.text.warp = c.warp; else delete L.text.warp; }
      if (c.extrude !== undefined) { if (c.extrude) L.text.extrude = Object.assign({}, c.extrude, { depth: Math.min(c.extrude.depth, Math.round(L.text.size * 0.4)) }); else delete L.text.extrude; }
      if (c.fx) { const id = fxOf(c.fx); if (id) L.text.fx = id; else notes.push(`no text preset called "${c.fx}"`); } else if (c.fx === null || c.preset !== undefined) delete L.text.fx;
    }
    if (L.type === "shape" && L.shape && extra && extra.shape) { const p = shapeOf(extra.shape, c); if (p) { L.shape = Object.assign({}, L.shape, { kind: "path", path: p }); delete L.shape._bb; root.PCPath.syncShape(L.shape); } }
    if (L.type !== "adjust") {
      const u = L.type === "text" ? L.text.size * 0.72 : (L.type === "pixel" && b && b.w > 0 ? Math.min(b.w, b.h) * 0.3 : Math.min(W, H) * 0.06), keepShadow = !!(extra && extra.shadow), st = stylesOf(Object.assign({ keepShadow }, c), L.styles, u, L.text ? L.text.color : L.shape ? L.shape.fill : ""); if (st) L.styles = st; else delete L.styles;
      if (c.fade !== undefined) { if (c.fade) L.transp = fadeOf(c.fade); else delete L.transp; }
      if (c.rotate !== undefined && L.type !== "pixel") { const a = c.rotate || 0; if (L.type === "text") { if (a) L.text = Object.assign({}, L.text, { rot: a }); else { L.text = Object.assign({}, L.text); delete L.text.rot; } } else if (a) { const Q = root.PCPath; if (L.shape.kind !== "path") L.shape = Q.toPathShape(L.shape); const r = (a * Math.PI) / 180, x = L.shape.x + L.shape.w / 2, y = L.shape.y + L.shape.h / 2, k = Math.cos(r), s = Math.sin(r); L.shape.path = Q.transform(L.shape.path, [k, s, -s, k, x - k * x + s * y, y - s * x - k * y]); Q.syncShape(L.shape); } }
    }
    if (L.type !== "pixel") draw(E, L);
    if (c.puzzle) { const o = L.type === "pixel" && b && b.w > 0 ? { x: Math.max(0, b.x), y: Math.max(0, b.y), w: Math.min(W, b.x + b.w) - Math.max(0, b.x), h: Math.min(H, b.y + b.h) - Math.max(0, b.y) } : boxOf(L); if (o && root.PCPuzzle) { L.styles = Object.assign({}, L.styles || {}, { puzzle: puzzleOf(c.puzzle, o, H) }); L.ver = (L.ver || 0) + 1; } else notes.push("the puzzle could not be cut"); }
    return notes;
  }
  function puzzleOf(p, b, H) {
    const PZ = root.PCPuzzle, set = LOOKS[p.look] || LOOKS.jigsaw, fit = set.look === "shatter" || set.look === "cobweb" ? { rows: set.rows, cols: set.cols } : root.PCPuzzlePresets ? root.PCPuzzlePresets.fitCount(p.pieces, b.w, b.h) : { rows: 4, cols: 6 }, k = Math.max(1, H / 1200);
    const o = PZ.norm(Object.assign({ on: true, seed: p.seed, depth: p.depth, fillet: Math.round(Math.min(40, 5 * k)), seam: Math.min(10, Math.max(1, Math.round(k))), box: [Math.round(b.x), Math.round(b.y), Math.round(b.w), Math.round(b.h)] }, set, fit, set.lead ? { lead: Math.min(40, Math.round(set.lead * k)) } : {}));
    if (p.missing) { let n = o.rows * o.cols; try { n = PZ.generate(o).pieces.length; } catch (e) { /* the grid's */ } o.removed = missingOf(p, o.rows, o.cols, n); }
    return o;
  }
  const find = (S, name, not) => { const n = low(name), L = S.layers.filter((x) => x !== not && x.type !== "adjust"); return L.find((x) => low(x.name) === n) || L.find((x) => low(x.name).startsWith(n)) || L.find((x) => n.length > 2 && low(x.name).includes(n)) || L.find((x) => n.length > 3 && n.includes(low(x.name))) || null; };
  const closed = (L) => !!(L && L.type === "shape" && root.PCFrames && root.PCFrames.isClosedShape(L));
  /** a waiting / placed picture given another box: its place-holder drawn again there */
  function rebox(w, L, b) { if (!w) return; w.box = { x: b.x, y: b.y, w: b.w, h: b.h }; w.shape = "rect"; w.radius = 0; if (L.type === "pixel") { const g = L.canvas.getContext("2d"); g.clearRect(0, 0, L.canvas.width, L.canvas.height); g.fillStyle = "rgba(255,255,255,0.12)"; g.fillRect(b.x, b.y, b.w, b.h); L.ver = (L.ver || 0) + 1; } }
  const covers = (a, b) => a.x <= b.x + b.w * 0.05 && a.y <= b.y + b.h * 0.05 && a.x + a.w >= b.x + b.w * 0.95 && a.y + a.h >= b.y + b.h * 0.95;
  const pad = (b, k) => ({ x: Math.round(b.x - k), y: Math.round(b.y - k), w: Math.round(b.w + 2 * k), h: Math.round(b.h + 2 * k) });
  function moveOver(S, L, base) { S.layers.splice(S.layers.indexOf(L), 1); let i = S.layers.indexOf(base) + 1; while (S.layers[i] && S.layers[i].clip) i++; S.layers.splice(i, 0, L); }
  /** the layers in a new order, in the page's own list (a page of several keeps it) */
  const inPlace = (S, L) => { const n = L.slice(); S.layers.splice(0, S.layers.length, ...n); };
  function clipTo(E, L, to, w) {
    const S = E.S, i = S.layers.indexOf(L), base = to === true ? (() => { let k = i - 1; while (k > 0 && S.layers[k].clip) k--; return k > 0 ? S.layers[k] : null; })() : find(S, to, L);
    if (!base || base === S.layers[0]) return to === true ? "there is no layer under it to clip it to" : `no layer called "${to}" to clip it to`;
    if (to !== true && S.layers[i - 1] !== base) moveOver(S, L, base); L.clip = true; if (base.styles && ["colorOverlay", "gradientOverlay", "patternOverlay", "innerGlow", "satin"].some((k) => base.styles[k] && base.styles[k].on)) { base.styles = Object.assign({}, base.styles); for (const k of ["colorOverlay", "gradientOverlay", "patternOverlay", "innerGlow", "satin"]) delete base.styles[k]; base.ver = (base.ver || 0) + 1; }   /* what covers the letters would cover the picture in them */ L.parent = base.parent != null ? base.parent : null;
    const b = boxOf(base); if (w && b && !covers(w.box, b)) rebox(w, L, pad(b, Math.round(E.S.h * 0.004))); return "";
  }
  function frameIn(E, L, name, w) {
    const S = E.S, F = find(S, name, L); if (!F) return `no shape called "${name}" to insert it in`; if (!closed(F)) return `"${F.name}" is not a closed shape - it cannot be a frame`;
    const b = boxOf(F); if (w && b && !covers(w.box, b)) rebox(w, L, pad(b, Math.round(E.S.h * 0.004)));
    F.frame = { geo: root.PCFrames.geoOf(F.shape), lock: true }; inPlace(S, root.PCFrames.moveInto(DD(E), S.layers, [L.id], F.id)); F.open = false; return "";
  }
  /** a layer onto a vanishing point plane, live (text / shape: L.vp; a picture: its flat pixels kept too) */
  function planeOn(E, L, p, w) {
    const S = E.S, VP = root.PCVanish; if (!VP || !E.vanish) return "the vanishing point is not loaded";
    if (!S.vp || !Array.isArray(S.vp.planes)) S.vp = { planes: [] }; let pl = p.name ? S.vp.planes.find((q) => low(q.name) === low(p.name)) : null;
    if (!pl && p.q) { pl = { id: S.vp.planes.reduce((a, q) => Math.max(a, q.id | 0), 0) + 1, q: p.q.map((q) => q.slice()), name: p.name || L.name }; S.vp.planes.push(pl); }
    if (!pl) return `no plane called "${p.name}"`; const G = VP.planeOf(pl.q, pl.W, pl.H); if (!G) return `the corners of "${pl.name || p.name}" make no plane`;
    if (w) { const a = p.fill ? 1 : p.w, ar = p.fill ? G.W / G.H : Math.max(0.1, w.box.w / Math.max(1, w.box.h)), bw = Math.min(S.w, S.h * ar), box = { x: (S.w - bw) / 2, y: (S.h - bw / ar) / 2, w: bw, h: bw / ar }; rebox(w, L, box); w.plane = true; void a; }
    // a shape's pattern or puzzle is drawn over the finished layer: on a plane it has to lie IN the plane, so that shape becomes its picture there
    if (L.type === "shape" && L.styles && ((L.styles.patternOverlay && L.styles.patternOverlay.on) || (L.styles.puzzle && L.styles.puzzle.on))) {
      if (p.fill) { const ar = G.W / G.H, w1 = Math.min(S.w, S.h * ar), s = L.shape; const m = { x: (S.w - w1) / 2, y: (S.h - w1 / ar) / 2, w: w1, h: w1 / ar }; if (s.kind === "path") { root.PCPath.fitShape(s); } L.shape = Object.assign({}, s, m); draw(E, L); }
      const D = DD(E), c = D.renderLayer({ w: S.w, h: S.h, layers: S.layers }, E.docEnv ? E.docEnv() : { newCanvas: E.newCanvas, srcFor: (x) => x.canvas, compositeOf: () => "source-over" }, Object.assign({}, L, { transp: null, clip: false, opacity: 1 }));
      if (c) { const g = L.canvas.getContext("2d"); g.clearRect(0, 0, L.canvas.width, L.canvas.height); g.drawImage(c, 0, 0); L.type = "pixel"; delete L.shape; L.styles = Object.assign({}, L.styles); delete L.styles.patternOverlay; delete L.styles.puzzle; if (!Object.keys(L.styles).length) delete L.styles; }
    }
    const flat = L.type === "pixel" ? (() => { const c = E.newCanvas(L.canvas.width, L.canvas.height); c.getContext("2d").drawImage(L.canvas, 0, 0); return c; })() : null; if (L.vp) { delete L.vp; draw(E, L); }
    const b = boxOf(L); if (!b) return "there is nothing on it to put on a plane";
    const it = { pl: pl.id, u: G.W * (p.fill ? 0.5 : p.x), v: G.H * (p.fill ? 0.5 : p.y), k: 1, rot: 0 };
    if (p.fill && L.type !== "text") { it.sx = G.W / b.w; it.sy = G.H / b.h; } else it.k = Math.min((G.W * (p.fill ? 0.94 : p.w)) / b.w, (G.H * 0.96) / b.h);
    if (p.stretch && !p.fill) { const h = Math.min(4, (G.H * 0.92) / (b.h * it.k)); if (h > 1.05) { it.sy = h; if (p.y === 0.5) it.v = G.H * 0.5; } }   // 3.539.0: letters laid long on the floor, the way vanishing point words are
    if (flat) { E.vanish.adopt(L, { pic: flat, vp: { item: it } }); L._vpSig = ""; E.vanish.drawPix(L); } else { L.vp = { item: it }; draw(E, L); }
    return "";
  }
  /** the 💡 Lighting layer: over the pictures at the bottom of the page, under everything set on them (null = taken off) */
  function light(E, x, signs) {
    const S = E.S, was = S.layers.find((L) => L.type === "adjust" && L.adj && L.adj.kind === "lights"); if (x === null) { if (was) S.layers.splice(S.layers.indexOf(was), 1); return ""; }
    if (!root.PCLights) return "the lights are not loaded"; const PR = root.PCLights.PRESETS;
    const P = was ? Object.assign({}, was.adj.params) : { lights: [], sun: null, opts: { depth: "quick", dim: 0, shine: 20, shape: 60, shadows: true, wb: 5200, bounce: 30, diffuse: 70 }, env: null, scope: "below" };
    if (x) { P.lights = (P.lights || []).filter((q) => q.type === "sign").concat(x.lights.map((q) => { const o = Object.assign({}, PR[q.kind], q); delete o.kind; delete o.label; if (!q.kelvin) o.kelvin = PR[q.kind].kelvin; return o; })); P.sun = x.sun ? Object.assign({}, PR.sun, x.sun) : null; if (P.sun) delete P.sun.label; P.opts = Object.assign({}, P.opts, { dim: x.dim, shine: x.shine }); }
    for (const [L, b] of signs || []) { P.lights = (P.lights || []).filter((q) => !(q.type === "sign" && q.layer === L.id)); const o = Object.assign({}, PR.sign, { layer: L.id, x: 0.5, y: 0.5, mode: b.mode, kelvin: b.kelvin, lumens: b.lumens }); delete o.label; if (b.color) o.color = b.color; P.lights.push(o); }
    if (was) { was.adj = { kind: "lights", params: P }; was.ver = (was.ver || 0) + 1; const k = S.layers.indexOf(was), t = Math.min(...(signs || []).map(([q]) => S.layers.indexOf(q)).filter((n) => n > 0), S.layers.length); if (signs && signs.length && t > k + 1) { S.layers.splice(k, 1); S.layers.splice(t - 1, 0, was); } return ""; }
    const L = E.makeLayer("💡 Lighting", S.w, S.h, "adjust"); L.adj = { kind: "lights", params: P }; let i = 1; while (S.layers[i] && S.layers[i].type === "pixel" && !S.layers[i].clip && !S.layers.some((q) => q.type === "shape" && q.id === S.layers[i].parent)) i++;
    const low1 = Math.min(...(signs || []).map(([q]) => S.layers.indexOf(q)).filter((k) => k > 0), S.layers.length); S.layers.splice(signs && signs.length ? low1 : Math.min(i, low1), 0, L); return "";                      // a lit sign lights what is right behind it
  }
  /** once every layer of a page is in: what one layer has to do with another, the planes, the light. made = [[L, craft]], w = its waiting pictures -> notes */
  function arrange(E, made, page, waits) {
    const S = E.S, notes = [], pg = page || { planes: [], lighting: null }, bad = (L, t) => { if (t) notes.push(`${L.name}: ${t}`); }, wOf = (L) => (waits || []).find((w) => w.id === L.id);
    if (pg.planes && pg.planes.length) { if (!S.vp || !Array.isArray(S.vp.planes)) S.vp = { planes: [] }; for (const p of pg.planes) S.vp.planes.push({ id: S.vp.planes.reduce((a, q) => Math.max(a, q.id | 0), 0) + 1, q: p.q.map((q) => q.slice()), name: p.name }); }
    const signs = [];
    for (const [L, c] of made) { if (!c) continue; try {
      if (c.plane) bad(L, planeOn(E, L, c.plane, wOf(L)));
      if (c.frame) bad(L, frameIn(E, L, c.frame, wOf(L))); else if (c.clip) bad(L, clipTo(E, L, c.clip, wOf(L)));
      if (c.puzzle && wOf(L) && L.styles && L.styles.puzzle && (c.frame || c.clip || c.plane)) { const b = c.plane ? boxOf(L) : wOf(L).box; if (b) inLayer(E, L, { puzzle: c.puzzle }, b); }
      if (c.backlight) signs.push([L, c.backlight]);
    } catch (e) { bad(L, String((e && e.message) || e)); } }
    if (pg.lighting || signs.length) { const t = light(E, pg.lighting || undefined, signs); if (t) notes.push(t); }
    S.active = Math.max(0, S.layers.findIndex((L, i) => i > 0 && !L.vp && L.type !== "adjust" && L.parent == null)); return notes;      // a layer on a plane picked = its grid opens
  }
  /** 3.535.0: a picture's ground away, its colour changed - on its own pixels -> notes; own = the picture has just landed */
  function pixels(E, L, c, b0) {
    if (!c || L.type !== "pixel" || !(c.cutout || c.recolor || c.preset)) return []; const b = b0 || boxOf(L); if (!b) return []; const W = L.canvas.width, H = L.canvas.height, x = Math.max(0, Math.round(b.x)), y = Math.max(0, Math.round(b.y)), w = Math.min(W, Math.round(b.x + b.w)) - x, h = Math.min(H, Math.round(b.y + b.h)) - y; if (w < 4 || h < 4) return [];
    const n = E.newCanvas(W, H), g = n.getContext("2d", { willReadFrequently: true }); g.drawImage(L.canvas, 0, 0); const I = g.getImageData(x, y, w, h), colour = !!(c.recolor || c.preset), mark = knock(I.data, w, h, colour), st = Object.assign({}, L.styles || {}); let note = "";
    if (colour && !mark) { const hex = c.recolor || MARK[c.preset]; if (!hex) return []; tone(I.data, hex); for (const k of Object.keys(PXS).concat(["colorOverlay", "gradientOverlay"])) if (k !== "shadow") delete st[k]; note = "it is a photo, not a mark on a plain ground - toned in that colour"; }
    else if (c.recolor) { st.colorOverlay = Object.assign({}, ((DD(E) || {}).STYLE_DEFAULTS || {}).colorOverlay, { on: true, color: c.recolor, opacity: 100 }); for (const k of ["gradientOverlay", "bevel", "innerGlow", "satin"]) delete st[k]; }
    else if (!mark) return ["its background is not one plain colour - it was left as it is"];
    g.putImageData(I, x, y); L.canvas = n; L.ver = (L.ver || 0) + 1; if (Object.keys(st).length) L.styles = st; else delete L.styles; return note ? [note] : [];
  }
  /** a picture moved and scaled (whole, never squashed) so that it covers box b */
  function coverBox(E, L, b) {
    const a = boxOf(L); if (!a || L.type !== "pixel" || L.vp) return; const f = Math.max(b.w / a.w, b.h / a.h), w = a.w * f, h = a.h * f, c = E.newCanvas(L.canvas.width, L.canvas.height), g = c.getContext("2d"); g.imageSmoothingQuality = "high";
    g.drawImage(L.canvas, a.x, a.y, a.w, a.h, b.x + (b.w - w) / 2, b.y + (b.h - h) / 2, w, h); L.canvas = c; L.ver = (L.ver || 0) + 1; if (L.styles && L.styles.puzzle) { const p = L.styles.puzzle; L.styles = Object.assign({}, L.styles, { puzzle: Object.assign({}, p, { box: [Math.round(b.x + (b.w - w) / 2), Math.round(b.y + (b.h - h) / 2), Math.round(w), Math.round(h)] }) }); }
  }
  /** the pictures inside a layer (clipped to it, or in it as a frame) go where it went */
  function follow(E, L, was) {
    const S = E.S, b = boxOf(L), i = S.layers.indexOf(L); if (!b || !was || (Math.abs(b.x - was.x) < 2 && Math.abs(b.y - was.y) < 2 && Math.abs(b.w - was.w) < 2 && Math.abs(b.h - was.h) < 2)) return;
    const kids = []; for (let k = i + 1; S.layers[k] && S.layers[k].clip; k++) kids.push(S.layers[k]); if (L.frame) { L.frame = { geo: root.PCFrames.geoOf(L.shape), lock: L.frame.lock !== false }; kids.push(...S.layers.filter((q) => q.parent === L.id)); }
    for (const q of kids) if (q.type === "pixel") { const a = boxOf(q); if (!a) continue; const s = Math.max(b.w / was.w, b.h / was.h), k = Math.abs(s - 1) < 0.02 ? 1 : s, w = a.w * k, h = a.h * k, cx = b.x + b.w / 2 + (a.x + a.w / 2 - was.x - was.w / 2) * k, cy = b.y + b.h / 2 + (a.y + a.h / 2 - was.y - was.h / 2) * k, c = E.newCanvas(q.canvas.width, q.canvas.height), g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(q.canvas, a.x, a.y, a.w, a.h, cx - w / 2, cy - h / 2, w, h); q.canvas = c; q.ver = (q.ver || 0) + 1; if (!covers(boxOf(q) || a, b)) coverBox(E, q, pad(b, Math.round(S.h * 0.004))); }
  }
  /** new words / a new size for a text on a path: it stays one line, as big as asked or as the path has room for -> true = it had to be smaller */
  function refit(E, t) {
    t.str = String(t.str).replace(/\s*\n\s*/g, " "); const p = t.path, len = p.kind === "circle" ? 2 * Math.PI * p.r * 0.95 : (p.pts || []).reduce((n, q, i, a) => (i ? n + Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) : 0), 0) * 1.02; if (!(len > 0)) return false;
    let size = t.size; while (size > 8 && measure(E, t, size) > len) size = Math.round(size * 0.95); const less = size < t.size; t.size = size; return less;
  }
  /** where a point of the page is on the plane a layer lies on, 0..1 (null = on none) */
  function planeAt(E, L, x, y) { const S = E.S, pl = L.vp && L.vp.item && S.vp && (S.vp.planes || []).find((q) => q.id === L.vp.item.pl), G = pl && root.PCVanish.planeOf(pl.q, pl.W, pl.H); if (!G) return null; const q = root.PCVanish.toPlane(G, x, y); return { u: q[0], v: q[1], G }; }
  /** a change to a layer that is there (pcpieceedit.js) -> notes */
  function change(E, L, c, waits) {
    const S = E.S, notes = [], b = boxOf(L) || { x: 0, y: 0, w: 1, h: 1 };
    if (S.layers[0] === L && L.type === "pixel" && c.puzzle && c.puzzle.missing) {   // pieces out of the background show a ground, not a hole in the paper
      const W = L.canvas.width, H = L.canvas.height, N = E.makeLayer("Puzzle picture", W, H, "pixel"), t = E.newCanvas(1, 1), q = t.getContext("2d", { willReadFrequently: true }); N.canvas = L.canvas; q.drawImage(L.canvas, 0, 0, W, H, 0, 0, 1, 1); const d = q.getImageData(0, 0, 1, 1).data;
      L.canvas = E.newCanvas(W, H); const g = L.canvas.getContext("2d"); g.fillStyle = `rgb(${[0, 1, 2].map((i) => Math.round(d[i] * 0.22)).join(",")})`; g.fillRect(0, 0, W, H); L.ver = (L.ver || 0) + 1; N.ver = (N.ver || 0) + 1; S.layers.splice(1, 0, N);
      for (const w of waits || []) if (w.id === L.id) w.id = N.id; return notes.concat(inLayer(E, N, { puzzle: c.puzzle }, b));
    }
    const into = typeof c.frame === "string" ? find(S, c.frame, L) : typeof c.clip === "string" ? find(S, c.clip, L) : null; if (into && L.type === "pixel" && (typeof c.clip === "string" || closed(into))) { const t = boxOf(into); if (t && !covers(b, t)) coverBox(E, L, pad(t, Math.round(S.h * 0.004))); }
    if (c.clip === null) L.clip = false; if (c.frame === null && L.parent != null) { const id = L.id; inPlace(S, DD(E).fromTree((() => { const T = DD(E).toTree(S.layers), f = DD(E).findNode(T, id); if (f && f.parent) { const n = f.list.splice(f.i, 1)[0]; n.L.parent = null; T.push(n); } return T; })())); }
    if (c.plane === null && L.vp) { if (L.vpPic) { const g = L.canvas.getContext("2d"); g.clearRect(0, 0, L.canvas.width, L.canvas.height); g.drawImage(L.vpPic, 0, 0); delete L.vpPic; } delete L.vp; draw(E, L); }
    if (c.backlight === null) { const li = S.layers.find((q) => q.type === "adjust" && q.adj && q.adj.kind === "lights"), P = li && li.adj.params; if (P) { P.lights = (P.lights || []).filter((q) => !(q.type === "sign" && q.layer === L.id)); li.ver = (li.ver || 0) + 1; if (!P.lights.length && !P.sun) S.layers.splice(S.layers.indexOf(li), 1); } }
    if (L.type === "pixel" && S.layers[0] !== L) notes.push(...pixels(E, L, c, b));
    const parts = c.parts, own = Object.assign({}, c); delete own.parts; if (notes.some((t) => /toned in that colour/.test(t))) delete own.preset; notes.push(...inLayer(E, L, own, b));
    if (parts && L.type === "shape") { const Q = root.PCPath; if (L.shape.kind !== "path") L.shape = Q.toPathShape(L.shape); for (const q of parts) L.shape.path.subs.push(...pathFor(q, q.op).subs); Q.syncShape(L.shape); draw(E, L); }
    const back = S.layers[0] === L, n = arrange(E, [[L, Object.assign({}, c, back ? { clip: null, frame: null, plane: null } : {}, { puzzle: null })]], null, []); return notes.concat(n);
  }
  /** what is on a layer now, for the designer's list */
  function describe(E, L) {
    const o = {}, S = E.S, st = L.styles || {}, t = L.text || {}; if (L.blend && L.blend !== "normal" && L.blend !== "pass-through") o.blend = L.blend; if (L.clip) o.clip = true; if (L.parent != null) { const F = S.layers.find((q) => q.id === L.parent); if (F && F.frame) o.frame = F.name; } if (L.transp && L.transp.on !== false) o.fade = true; if (L.vp && L.vp.item) o.plane = (((S.vp || {}).planes || []).find((p) => p.id === L.vp.item.pl) || {}).name || true;
    const li = S.layers.find((q) => q.type === "adjust" && q.adj && q.adj.kind === "lights"); if (li && ((li.adj.params || {}).lights || []).some((q) => q.type === "sign" && q.layer === L.id)) o.backlight = true;
    if (t.path) o.path = t.path.kind === "circle" ? "circle" : "a curve"; if (t.warp && t.warp.style) o.warp = t.warp.style; if (t.extrude && t.extrude.on) o.extrude = true; if (t.fx) o.preset = (root.H3TextFx && root.H3TextFx.byId && (root.H3TextFx.byId(t.fx) || {}).name) || t.fx; if (t.rot) o.rotate = t.rot;
    const F = Object.entries({ shadow: "shadow", outerGlow: "glow", stroke: "outline", bevel: "bevel", innerShadow: "inner_shadow", innerGlow: "inner_glow", satin: "satin", patternOverlay: "pattern", gradientOverlay: "gradient" }).filter(([k]) => st[k] && st[k].on).map(([, v]) => v); if (F.length) o.effects = F; if (st.puzzle && st.puzzle.on) o.puzzle = `${st.puzzle.rows} x ${st.puzzle.cols}${(st.puzzle.removed || []).length ? `, ${st.puzzle.removed.length} out` : ""}`;
    return o;
  }
  /** a picture that has come for a layer on a plane: its flat pixels, then onto the plane */
  function landFlat(E, L, drawIt) { const g = L.vpPic.getContext("2d"); g.clearRect(0, 0, L.vpPic.width, L.vpPic.height); drawIt(g); delete L.vp.ref; const b = root.PCProof.alphaBox(L.vpPic, 2); void b; L._vpSig = ""; E.vanish.drawPix(L); return true; }
  root.PCCraft = Object.assign({ pixels, boxOf, follow, refit, planeAt, inLayer, arrange, change, describe, light, landFlat, fxOf }, pure);
})(typeof window !== "undefined" ? window : globalThis);
