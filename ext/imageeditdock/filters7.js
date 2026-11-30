/* filters7.js — 3.54.0: THE NEURAL SET'S LOCAL HALF (IMAGE-EDITOR-GAP Round 2 item 8), window.IEFilters7.
 *
 * Tim (verbatim): "great, lets do the next round"
 *
 * Filter ▸ Neural ▸ - three filters that work straight on the pixels (instant, nothing to download, with the filter
 * dialog's live preview, as smart filters and in Actions like every filter):
 *   JPEG Clean-up      the 8 x 8 blocks a heavily squeezed JPEG shows are smoothed across their edges (only where the
 *                      step is the compression's, not a real edge), the "mosquito" speckle round edges is calmed, and
 *                      ☐ the colour blotches (JPEG keeps colour at half size) are smoothed - Strength, Block size
 *   Photo Restoration  an old photo: Dust & scratches (specks and thin scratches that differ from what is round them are
 *                      filled from round them), Fade (each colour stretched back to full range, the colour brought back),
 *                      Grain (a light edge-keeping clean) and Sharpen
 *   Skin Smoothing     skin-coloured areas (YCbCr) smoothed with an edge-keeping blur; Blur, Smoothness, Texture kept
 * (✨ Colorize, ✨ Smart Portrait and ✨ Depth Blur - the AI half - are pcneural.js.)
 * Pure (rgba, w, h, params, ctx) -> RGBA (filters.js's rule). Pure helpers (Node: scripts/test-ie35400.js): deblock,
 * sigmaFilter, median3, skinWeight, levelsStretch, FILTERS7.
 */
(function (root) {
  "use strict";
  // 3.60.0 (16 bits, IMAGE-EDITOR-GAP Round 3 item 12 c): an output / copy of the same kind as the input - a Float32Array
  // (a 16-bit document's pixels, pc16.js) stays float and unrounded; 8 bits exactly as before
  const LIKE = (a) => (a instanceof Float32Array ? new Float32Array(a.length) : new Uint8ClampedArray(a.length));
  const COPY = (a) => (a instanceof Float32Array ? Float32Array.from(a) : Uint8ClampedArray.from(a));
  const isNode = typeof module !== "undefined" && module.exports;
  const FX = isNode ? require("./filters.js") : root.IEFilters;
  const N = (id, label, min, max, step, def) => ({ id, label, type: "range", min, max, step, def });
  const SEL = (id, label, options, def) => ({ id, label, type: "select", options, def });
  const CHK = (id, label, def) => ({ id, label, type: "check", def });
  const c255 = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
  const lum = (d, i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];

  /** the block edges smoothed in place: a step across a block edge that is small (≤ T) and bigger than the slope on
   *  either side is the compression's - it is spread over the 4 pixels round the edge (k = 0..1). ox / oy = where the
   *  crop sits in the picture (the grid is the picture's). Every channel by itself. */
  function deblock(d, w, h, B, T, k, ox, oy) {
    const fix = (a, b, c, e) => {                 // indices of the 4 pixels across one edge (a b | c e), per channel
      for (let ch = 0; ch < 3; ch++) {
        const A = d[a + ch], Bv = d[b + ch], C = d[c + ch], Ev = d[e + ch], step = C - Bv, slope = Math.max(Math.abs(Bv - A), Math.abs(Ev - C));
        if (!step || Math.abs(step) > T || Math.abs(step) <= slope * 0.6) continue;
        const s = step * k;
        d[a + ch] = c255(A + s / 8); d[b + ch] = c255(Bv + s * 3 / 8); d[c + ch] = c255(C - s * 3 / 8); d[e + ch] = c255(Ev - s / 8);
      }
    };
    for (let x = 2; x < w - 1; x++) if ((x + (ox || 0)) % B === 0) for (let y = 0; y < h; y++) { const o = y * w; fix((o + x - 2) * 4, (o + x - 1) * 4, (o + x) * 4, (o + x + 1) * 4); }
    for (let y = 2; y < h - 1; y++) if ((y + (oy || 0)) % B === 0) for (let x = 0; x < w; x++) fix(((y - 2) * w + x) * 4, ((y - 1) * w + x) * 4, (y * w + x) * 4, ((y + 1) * w + x) * 4);
    return d;
  }
  /** Lee's sigma filter: each pixel = the mean of its (2r+1)² neighbours within ±t of it (per channel) - noise and
   *  speckle go, edges stay */
  function sigmaFilter(s, w, h, r, t) {
    const out = LIKE(s);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      for (let ch = 0; ch < 3; ch++) {
        const c = s[i + ch]; let sum = 0, n = 0;
        for (let dy = -r; dy <= r; dy++) { const yy = y + dy; if (yy < 0 || yy >= h) continue; for (let dx = -r; dx <= r; dx++) { const xx = x + dx; if (xx < 0 || xx >= w) continue; const v = s[(yy * w + xx) * 4 + ch]; if (Math.abs(v - c) <= t) { sum += v; n++; } } }
        out[i + ch] = n ? sum / n : c;
      }
      out[i + 3] = s[i + 3];
    }
    return out;
  }
  /** a 3 x 3 median per channel */
  function median3(s, w, h) {
    const out = LIKE(s), v = new Array(9);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      for (let ch = 0; ch < 3; ch++) {
        let n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = Math.min(w - 1, Math.max(0, x + dx)), yy = Math.min(h - 1, Math.max(0, y + dy)); v[n++] = s[(yy * w + xx) * 4 + ch]; }
        v.sort((a, b) => a - b); out[i + ch] = v[4];
      }
      out[i + 3] = s[i + 3];
    }
    return out;
  }
  /** how much a colour is skin (0..1): its Cb / Cr inside the skin box of YCbCr, softened at the edges */
  function skinWeight(r, g, b) {
    const Y = 0.299 * r + 0.587 * g + 0.114 * b, cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b, cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
    if (Y < 35) return 0;
    const soft = (v, lo, hi, f) => Math.max(0, Math.min(1, (v - lo) / f, (hi - v) / f));   // 0 at the box's edge, 1 a feather inside
    return Math.min(soft(cr, 133, 178, 8), soft(cb, 80, 135, 8));
  }
  /** each channel stretched so its 0.5 % .. 99.5 % span 0..255 (k = how much, 0..1) - in place */
  function levelsStretch(d, k) {
    if (!(k > 0)) return d;
    for (let ch = 0; ch < 3; ch++) {
      const H = new Uint32Array(256); let n = 0;
      for (let i = ch; i < d.length; i += 4) if (d[i - ch + 3] > 8) { H[d[i]]++; n++; }
      if (!n) continue;
      let lo = 0, hi = 255, acc = 0; for (let v = 0; v < 256; v++) { acc += H[v]; if (acc >= n * 0.005) { lo = v; break; } }
      acc = 0; for (let v = 255; v >= 0; v--) { acc += H[v]; if (acc >= n * 0.005) { hi = v; break; } }
      if (hi - lo < 8) continue;
      const m = 255 / (hi - lo);
      for (let i = ch; i < d.length; i += 4) d[i] = c255(d[i] + ((d[i] - lo) * m - d[i]) * k);
    }
    return d;
  }

  /* ---------------- the filters ---------------- */
  function jpegClean(s, w, h, p, ctx) {
    const k = (+p.strength || 0) / 100, B = +p.block || 8, out = COPY(s);
    if (!k) return out;
    deblock(out, w, h, B, 6 + 30 * k, Math.min(1, 0.4 + k), ctx && ctx.x, ctx && ctx.y);
    const sm = sigmaFilter(out, w, h, 1, 3 + 12 * k);                     // the speckle round edges
    for (let i = 0; i < out.length; i += 4) for (let ch = 0; ch < 3; ch++) out[i + ch] = out[i + ch] + (sm[i + ch] - out[i + ch]) * Math.min(1, k * 1.2);
    if (p.chroma) {                                                       // the colour at half size: smoothed where the brightness is alike
      const r = 2, Y = new Float32Array(w * h); for (let j = 0; j < w * h; j++) Y[j] = lum(out, j * 4);
      const res = COPY(out);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const j = y * w + x, i = j * 4, y0 = Y[j]; let cb = 0, cr = 0, n = 0;
        for (let dy = -r; dy <= r; dy++) { const yy = y + dy; if (yy < 0 || yy >= h) continue; for (let dx = -r; dx <= r; dx++) { const xx = x + dx; if (xx < 0 || xx >= w) continue; const jj = yy * w + xx; if (Math.abs(Y[jj] - y0) > 14) continue; const ii = jj * 4; cb += out[ii + 2] - Y[jj]; cr += out[ii] - Y[jj]; n++; } }
        if (!n) continue;
        const R = y0 + cr / n, Bb = y0 + cb / n, G = (y0 - 0.299 * R - 0.114 * Bb) / 0.587;
        res[i] = c255(out[i] + (R - out[i]) * k); res[i + 1] = c255(out[i + 1] + (G - out[i + 1]) * k); res[i + 2] = c255(out[i + 2] + (Bb - out[i + 2]) * k);
      }
      return res;
    }
    return out;
  }
  function restore(s, w, h, p) {
    let out = COPY(s);
    const dust = (+p.dust || 0) / 100, fade = (+p.fade || 0) / 100, grain = (+p.grain || 0) / 100, sharp = (+p.sharpen || 0) / 100;
    if (dust > 0) {                                                       // specks / thin scratches: far from the median round them
      const med = median3(median3(out, w, h), w, h), thr = 70 - 50 * dust, bad = new Uint8Array(w * h);
      for (let j = 0, i = 0; j < bad.length; j++, i += 4) if (Math.abs(lum(out, i) - lum(med, i)) > thr) bad[j] = 1;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {            // grown by a pixel - the speck's soft rim goes too
        let hit = 0; for (let dy = -1; dy <= 1 && !hit; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h && bad[yy * w + xx] === 1) { hit = 1; break; } }
        if (hit) { const i = (y * w + x) * 4; out[i] = med[i]; out[i + 1] = med[i + 1]; out[i + 2] = med[i + 2]; }
      }
    }
    if (grain > 0) { const sm = sigmaFilter(out, w, h, 1, 4 + 16 * grain); for (let i = 0; i < out.length; i += 4) for (let ch = 0; ch < 3; ch++) out[i + ch] = out[i + ch] + (sm[i + ch] - out[i + ch]) * grain; }
    if (fade > 0) {
      levelsStretch(out, fade);
      let sat = 0; for (let i = 0; i < out.length; i += 64) sat += Math.max(out[i], out[i + 1], out[i + 2]) - Math.min(out[i], out[i + 1], out[i + 2]);
      if (sat / (out.length / 64) > 6) for (let i = 0; i < out.length; i += 4) {   // a colour photo: its colour brought back (a grey one stays grey)
        const L = lum(out, i), k = 1 + 0.35 * fade; for (let ch = 0; ch < 3; ch++) out[i + ch] = c255(L + (out[i + ch] - L) * k);
      }
    }
    if (sharp > 0) {                                                      // a light unsharp mask (a 3 x 3 mean as the blur)
      const sm = sigmaFilter(out, w, h, 1, 255), a = 1.2 * sharp;
      for (let i = 0; i < out.length; i += 4) for (let ch = 0; ch < 3; ch++) out[i + ch] = c255(out[i + ch] + (out[i + ch] - sm[i + ch]) * a);
    }
    return out;
  }
  function skinSmooth(s, w, h, p) {
    const blur = (+p.blur || 0) / 100, smooth = (+p.smoothness || 0) / 100, keep = (p.texture == null ? 25 : +p.texture) / 100;
    const out = COPY(s);
    if (!blur || !smooth) return out;
    const sm = sigmaFilter(s, w, h, Math.max(1, Math.round(1 + blur * 5)), 6 + 30 * smooth);
    for (let i = 0; i < out.length; i += 4) {
      const m = skinWeight(s[i], s[i + 1], s[i + 2]) * Math.min(1, smooth * 1.4); if (!m) continue;
      for (let ch = 0; ch < 3; ch++) { const v = sm[i + ch] + (s[i + ch] - sm[i + ch]) * keep; out[i + ch] = c255(s[i + ch] + (v - s[i + ch]) * m); }
    }
    return out;
  }

  const FILTERS7 = [
    { id: "jpegclean", group: "Filters", sub: "Neural", name: "JPEG Clean-up",
      params: [N("strength", "Strength", 0, 100, 1, 60), SEL("block", "Block size", ["8", "16"], "8"), CHK("chroma", "Smooth the colour blotches", true)], pad: () => 16, apply: jpegClean },
    { id: "restore", group: "Filters", sub: "Neural", name: "Photo Restoration",
      params: [N("dust", "Dust & scratches", 0, 100, 1, 50), N("fade", "Fade (bring back the range and colour)", 0, 100, 1, 60), N("grain", "Grain", 0, 100, 1, 30), N("sharpen", "Sharpen", 0, 100, 1, 20)], pad: () => 6, apply: restore },
    { id: "skinsmooth", group: "Filters", sub: "Neural", name: "Skin Smoothing",
      params: [N("blur", "Blur", 0, 100, 1, 40), N("smoothness", "Smoothness", 0, 100, 1, 50), N("texture", "Texture kept", 0, 100, 1, 25)], pad: (p) => 2 + Math.round((+p.blur || 0) / 20), apply: skinSmooth },
  ];
  function register(fx) {
    if (!fx || fx.__filters7) return;
    fx.__filters7 = true;
    for (const f of FILTERS7) if (!fx.byId(f.id)) fx.FILTERS.push(f);
  }
  const api = { FILTERS7, register, deblock, sigmaFilter, median3, skinWeight, levelsStretch, jpegClean, restore, skinSmooth };
  if (isNode) module.exports = api;
  else { root.IEFilters7 = api; register(root.IEFilters); }
})(typeof window !== "undefined" ? window : globalThis);
