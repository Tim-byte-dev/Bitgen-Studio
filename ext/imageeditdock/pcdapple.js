/* pcdapple.js — 🌳 DAPPLED LIGHT THROUGH TREES (3.293.0 - L8 "free radiosity" of claude/PROPOSAL-LIGHTS-TOOL.md), window.PCDapple.
 *
 * Tim (8 Dec): "... and free radiosity like light coming through trees. allow the user to adjust the light strength and number of
 * particles and feather".
 *   A 💡 Lighting layer keeps params.dapples = [{id, mask {w, h, b64} (the region - any selection: lasso, brush select …), strength %,
 *   count (spots), size (% of the picture's width), feather %, shade %, shafts %}]. Inside the region: the canopy's SHADE (the region
 *   darkened), then SPOTS of sunlight - each a soft ellipse stretched along the sun's shadow direction (a low sun = long spots: 1 /
 *   sin(elevation)), the same ones every time (seeded by the region's id) - and with Shafts the light's SHAFTS through the canopy:
 *   long faint streaks from some spots up toward the sun. Coloured by the ☀ sun (its Kelvin through 📷 WB), 5200 K overhead light
 *   without one.
 * Pure geometry (Node: scripts/test-ie329300.js): spots, shapeOf, shaftsOf, DEFAULTS, tidy. apply(px, W, H, D, sun, doc) draws one
 * region into the lit picture (pclights run() -> dappleIn, after the window beams). */
(function (root) {
  "use strict";
  const isNode = typeof module !== "undefined" && module.exports;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const DEFAULTS = { strength: 80, count: 250, size: 1.2, feather: 60, shade: 35, shafts: 0 };
  const RANGE = { strength: [0, 200], count: [0, 3000], size: [0.2, 10], feather: [0, 100], shade: [0, 90], shafts: [0, 100] };
  /** a region's settings, each in its range (the mask and id kept) */
  function tidy(D) {
    const o = Object.assign({}, DEFAULTS, D || {});
    for (const k in RANGE) { const v = +o[k]; o[k] = Number.isFinite(v) ? clamp(v, RANGE[k][0], RANGE[k][1]) : DEFAULTS[k]; }
    o.count = Math.round(o.count); return o;
  }
  /** a seeded random 0..1 (the same spots every time for one region) */
  function rng(seed) {
    let h = 2166136261 >>> 0; for (const ch of String(seed || "dapple")) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
    return () => { h = (h + 0x6d2b79f5) >>> 0; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  /** n spots inside the region (M = {w, h, data: 0..255}; a soft edge = fewer spots there): [{x, y (0..1), a (0.4..1), s (0.6..1.4 its
   *  own size)}] - drawn in turn from the seed, kept where the mask says (up to 40 tries a spot) */
  function spots(M, n, seed) {
    const r = rng(seed), out = []; if (!M || !M.w || !M.h || !(n > 0)) return out;
    let any = false; for (let i = 0; i < M.data.length; i++) if (M.data[i] > 8) { any = true; break; } if (!any) return out;
    for (let i = 0, tries = 0; out.length < n && tries < n * 40; tries++) {
      const x = r(), y = r(), m = M.data[Math.min(M.h - 1, Math.floor(y * M.h)) * M.w + Math.min(M.w - 1, Math.floor(x * M.w))] / 255;
      if (r() < m) { out.push({ x, y, a: 0.4 + 0.6 * r(), s: 0.6 + 0.8 * r() }); i++; }
    }
    return out;
  }
  /** a spot's ellipse for the sun (el / az in degrees; null = overhead): {long, short (x the spot's size), ang (radians, in the
   *  picture)} - stretched 1 / sin(el) along the shadow's direction (the ground seen from the camera: its depth part halved) */
  function shapeOf(sun) {
    if (!sun) return { long: 1, short: 1, ang: 0 };
    const e = clamp(+sun.el, 1, 90) * Math.PI / 180, a = (+sun.az || 0) * Math.PI / 180;
    return { long: Math.min(4, 1 / Math.max(0.25, Math.sin(e))), short: 1, ang: Math.atan2(0.5 * Math.cos(a), Math.sin(a)) };
  }
  /** the shafts: every k-th spot (k from the amount) a streak toward the sun in the picture -> [{x0, y0, x1, y1 (0..1), w (its width,
   *  share of W)}]: up the picture (the sun is above) and leaning toward the sun's side (az 90 = the sun on the right, as
   *  pclightcam sunDir: x = sin(az) cos(el)); longer for a low sun */
  function shaftsOf(sp, sun, amt, size, aspect) {
    const k = clamp(+amt || 0, 0, 100) / 100; if (!k || !sp.length) return [];
    const e = (sun ? clamp(+sun.el, 5, 90) : 70) * Math.PI / 180, a = (sun ? +sun.az || 0 : 0) * Math.PI / 180;
    let dx = Math.sin(a) * Math.cos(e) * 0.9, dy = -(0.35 + Math.sin(e)); const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const len = 0.25 + 0.35 * (1 - Math.sin(e)) + 0.2 * k, step = Math.max(1, Math.round(12 - 10 * k)), out = [];
    for (let i = 0; i < sp.length; i += step) { const s = sp[i]; out.push({ x0: s.x, y0: s.y, x1: s.x + dx * len, y1: s.y + dy * len * (aspect || 1), w: (size / 100) * (0.5 + 0.6 * s.s) }); }
    return out;
  }
  const api = { DEFAULTS, RANGE, tidy, rng, spots, shapeOf, shaftsOf };
  if (isNode) { module.exports = api; return; }

  /** one region drawn into the lit picture px (RGBA, W x H): shade, then the shafts + spots screen-blended. D: a tidied region with
   *  M (its mask decoded) ; sun: {el, az, rgb [0..255 x3], I (0..1.5)} or null -> spots drawn */
  function apply(px, W, H, D, sun, doc) {
    const M = D.M; if (!M) return 0;
    const shade = D.shade / 100, at = (x, y) => M.data[Math.min(M.h - 1, Math.floor((y + 0.5) * M.h / H)) * M.w + Math.min(M.w - 1, Math.floor((x + 0.5) * M.w / W))] / 255;
    if (shade > 0) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const m = at(x, y); if (!m) continue; const f = 1 - shade * m, i = (y * W + x) * 4; px[i] *= f; px[i + 1] *= f; px[i + 2] *= f; }
    const sp = spots(M, D.count, D.id); if (!sp.length) return 0;
    const rgb = (sun && sun.rgb) || [255, 236, 210], I = clamp(sun && sun.I != null ? sun.I : 1, 0, 1.5) * D.strength / 100, sh = shapeOf(sun), R = D.size / 100 * W * 0.5;
    const c = doc.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "lighter";
    const col = (a) => `rgba(${rgb[0] | 0},${rgb[1] | 0},${rgb[2] | 0},${clamp(a, 0, 1).toFixed(3)})`;
    const shafts = shaftsOf(sp, sun, D.shafts, D.size, W / H);
    if (shafts.length) {   // on their own canvas, then kept to the region (the canopy) - they do not run out over open ground
      const sc = doc.createElement("canvas"); sc.width = W; sc.height = H; const gg = sc.getContext("2d"); gg.globalCompositeOperation = "lighter";
      const mc = doc.createElement("canvas"); mc.width = M.w; mc.height = M.h; const mg = mc.getContext("2d"), mid = mg.createImageData(M.w, M.h); for (let i = 0; i < M.w * M.h; i++) { mid.data[i * 4 + 3] = M.data[i]; } mg.putImageData(mid, 0, 0);
      gg.filter = "blur(" + Math.max(1, R * 0.8).toFixed(1) + "px)";
      for (const t of shafts) {
        const x0 = t.x0 * W, y0 = t.y0 * H, x1 = t.x1 * W, y1 = t.y1 * H, w = Math.max(1, t.w * W), nx = -(y1 - y0), ny = x1 - x0, l = Math.hypot(nx, ny) || 1;
        const gr = gg.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, col(I * 0.22 * D.shafts / 100)); gr.addColorStop(1, col(0));
        gg.fillStyle = gr; gg.beginPath(); gg.moveTo(x0 + nx / l * w * 0.5, y0 + ny / l * w * 0.5); gg.lineTo(x1 + nx / l * w, y1 + ny / l * w); gg.lineTo(x1 - nx / l * w, y1 - ny / l * w); gg.lineTo(x0 - nx / l * w * 0.5, y0 - ny / l * w * 0.5); gg.closePath(); gg.fill();
      }
      gg.filter = "none"; gg.globalCompositeOperation = "destination-in"; gg.imageSmoothingEnabled = true; gg.drawImage(mc, 0, 0, W, H);
      g.drawImage(sc, 0, 0);
    }
    const hard = clamp(1 - D.feather / 100, 0, 0.95);
    for (const s of sp) {
      const r = Math.max(0.6, R * s.s); g.save(); g.translate(s.x * W, s.y * H); g.rotate(sh.ang); g.scale(sh.long, sh.short);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, r); gr.addColorStop(0, col(I * s.a)); gr.addColorStop(hard, col(I * s.a * 0.9)); gr.addColorStop(1, col(0));
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); g.restore();
    }
    const b = g.getImageData(0, 0, W, H).data;
    for (let i = 0; i < px.length; i += 4) for (let k = 0; k < 3; k++) { const v = b[i + k]; if (v) px[i + k] = 255 - ((255 - px[i + k]) * (255 - v)) / 255; }
    return sp.length;
  }
  root.PCDapple = Object.assign({ apply }, api);
})(typeof window !== "undefined" ? window : globalThis);
