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
 * 3.294.0: a region's 🍃 Leaves = a tree layer: its gaps (holes / bright sky through the leaves - gapsOf) laid over the region like a
 * stencil decide where the spots fall; the layers standing in front of the light layer hide the shade, spots and shafts (apply's hide).
 * Pure geometry (Node: scripts/test-ie329300.js, test-ie329400.js): spots, shapeOf, shaftsOf, gapsOf, boxOf, DEFAULTS, tidy.
 * apply(px, W, H, D, sun, doc, hide) draws one region into the lit picture (pclights run() -> dappleIn, after the window beams). */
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
  /** 3.294.0: a TREE LAYER'S GAPS - where light gets through its leaves (rgba: the layer's pixels, w x h, any size): over the box of
   *  its leaves (alpha > 0.1) on a ≤ 96 grid, the canopy = its alpha closed (a 2-cell blur, > 0.25) and the gap there = a hole (1 -
   *  alpha) or a bright patch seen through it (alpha x smooth(0.55, 0.85, brightness)) -> {w, h, data 0..255} or null (no leaves) */
  function gapsOf(rgba, w, h) {
    let x0 = w, x1 = -1, y0 = h, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (rgba[(y * w + x) * 4 + 3] > 25) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return null;
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, k = Math.min(1, 96 / Math.max(bw, bh)), gw = Math.max(2, Math.round(bw * k)), gh = Math.max(2, Math.round(bh * k));
    const A = new Float32Array(gw * gh), Y = new Float32Array(gw * gh);
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
      const xa = x0 + Math.floor(i * bw / gw), xb = Math.max(xa + 1, x0 + Math.floor((i + 1) * bw / gw)), ya = y0 + Math.floor(j * bh / gh), yb = Math.max(ya + 1, y0 + Math.floor((j + 1) * bh / gh));
      let a = 0, l = 0, c = 0; for (let y = ya; y < yb; y++) for (let x = xa; x < xb; x++) { const q = (y * w + x) * 4, al = rgba[q + 3] / 255; a += al; l += al * (0.3 * rgba[q] + 0.59 * rgba[q + 1] + 0.11 * rgba[q + 2]) / 255; c++; }
      A[j * gw + i] = a / c; Y[j * gw + i] = a > 0 ? l / a : 0;
    }
    const sm = (e0, e1, v) => { const t = clamp((v - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); }, data = new Uint8Array(gw * gh);
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
      let b = 0, c = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const u = i + dx, v = j + dy; if (u >= 0 && u < gw && v >= 0 && v < gh) { b += A[v * gw + u]; c++; } }
      const q = j * gw + i, can = b / c > 0.25 ? 1 : 0, a = A[q];
      data[q] = Math.round(255 * can * clamp((1 - a) + a * sm(0.55, 0.85, Y[q]), 0, 1));
    }
    return { w: gw, h: gh, data };
  }
  /** the box of a mask's region (> 8) in shares -> [x0, x1, y0, y1] or null */
  function boxOf(M) {
    let x0 = M.w, x1 = -1, y0 = M.h, y1 = -1;
    for (let y = 0; y < M.h; y++) for (let x = 0; x < M.w; x++) if (M.data[y * M.w + x] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return x1 < 0 ? null : [x0 / M.w, (x1 + 1) / M.w, y0 / M.h, (y1 + 1) / M.h];
  }
  /** n spots inside the region (M = {w, h, data: 0..255}; a soft edge = fewer spots there): [{x, y (0..1), a (0.4..1), s (0.6..1.4 its
   *  own size)}] - drawn in turn from the seed, kept where the mask says (up to 40 tries a spot). 3.294.0: G (a tree layer's gaps,
   *  gapsOf) = the leaves' pattern laid over the region's box like a stencil - spots only where its gaps are */
  function spots(M, n, seed, G) {
    const r = rng(seed), out = []; if (!M || !M.w || !M.h || !(n > 0)) return out;
    const bx = boxOf(M); if (!bx) return out;
    const gat = G && G.w ? (x, y) => { const u = (x - bx[0]) / Math.max(1e-6, bx[1] - bx[0]), v = (y - bx[2]) / Math.max(1e-6, bx[3] - bx[2]); return G.data[Math.min(G.h - 1, Math.max(0, Math.floor(v * G.h))) * G.w + Math.min(G.w - 1, Math.max(0, Math.floor(u * G.w)))] / 255; } : null;
    if (gat) { let any = false; for (let i = 0; i < G.data.length; i++) if (G.data[i] > 8) { any = true; break; } if (!any) return out; }
    for (let i = 0, tries = 0; out.length < n && tries < n * (gat ? 120 : 40); tries++) {
      const x = r(), y = r(); let m = M.data[Math.min(M.h - 1, Math.floor(y * M.h)) * M.w + Math.min(M.w - 1, Math.floor(x * M.w))] / 255;
      if (gat && m > 0) m *= gat(x, y);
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
  const api = { DEFAULTS, RANGE, tidy, rng, spots, shapeOf, shaftsOf, gapsOf, boxOf };
  if (isNode) { module.exports = api; return; }

  /** one region drawn into the lit picture px (RGBA, W x H): shade, then the shafts + spots screen-blended. D: a tidied region with
   *  M (its mask decoded) ; sun: {el, az, rgb [0..255 x3], I (0..1.5)} or null -> spots drawn */
  function apply(px, W, H, D, sun, doc, hide) {
    const M = D.M; if (!M) return 0;
    const shade = D.shade / 100, at = (x, y) => M.data[Math.min(M.h - 1, Math.floor((y + 0.5) * M.h / H)) * M.w + Math.min(M.w - 1, Math.floor((x + 0.5) * M.w / W))] / 255;
    // 3.294.0: hide (W x H, 0..255) = the layers standing in front - no shade, spots or shafts on them
    if (shade > 0) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const m = at(x, y); if (!m) continue; const j = y * W + x, f = 1 - shade * m * (hide ? 1 - hide[j] / 255 : 1), i = j * 4; px[i] *= f; px[i + 1] *= f; px[i + 2] *= f; }
    const sp = spots(M, D.count, D.id, D.G || null); if (!sp.length) return 0;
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
    for (let i = 0; i < px.length; i += 4) { const h = hide ? 1 - hide[i >> 2] / 255 : 1; if (!h) continue; for (let k = 0; k < 3; k++) { const v = b[i + k] * h; if (v) px[i + k] = 255 - ((255 - px[i + k]) * (255 - v)) / 255; } }
    return sp.length;
  }
  root.PCDapple = Object.assign({ apply }, api);
})(typeof window !== "undefined" ? window : globalThis);
