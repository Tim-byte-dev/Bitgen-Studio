/* pc16.js — 3.58.0: 16 BITS PER CHANNEL (IMAGE-EDITOR-GAP Round 3 item 12, stage a), window.PC16, E.b16.
 *
 * Tim (verbatim): "we will do the work first, then i will test, please continue" (Round 3: 16-bit editing).
 *
 * Image ▸ Mode ▸ 16 Bits/Channel. The browser's canvas holds 8 bits, so a 16-bit document keeps, for each pixel layer, a
 * 16-bit copy BESIDE its canvas (65535 = white). The canvas stays what is shown and what every tool reads; the 16-bit
 * copy is what the 16-bit work reads and writes:
 *   - Image ▸ Adjustments in 16 bits: Levels, Curves, Exposure, Light, Brightness / Contrast, Hue / Saturation, Color
 *     Balance, Vibrance, Black & White, Sepia, Photo Filter, Invert, Posterize, Threshold (filters.js / filters5.js take a
 *     Float32Array 0..255 with fractions - ALLOW); and the filters Gaussian Blur, Motion Blur, Unsharp Mask, Add Noise,
 *     Pixelate, Emboss, Find Edges and Vignette (stage c, the first of them). Inside a selection too (its soft edge in float). Grade hard twice and
 *     there are no steps - the in-between values were kept.
 *   - Anything else (painting, the other filters, the AI …) works on the 8-bit canvas as always; the 16-bit copy then takes
 *     those changes pixel by pixel (reconcile: where the canvas no longer matches the copy's 8-bit value, the canvas wins) -
 *     never wrong, only those pixels lose their extra precision.
 *   - Undo / redo: each 16-bit step keeps the copy before and after, found again by the canvas's own fingerprint (sig) -
 *     an undone 16-bit step gets its exact 16-bit values back (HISTORY per layer, a memory budget).
 *   - File ▸ Export 16-bit PNG…: the picture composited in 16 bits (pixel layers, opacity, layer masks, the 16-bit
 *     adjustment layers) - the profile embedded. A layer it cannot composite yet (a group, a clipping mask, styles, a
 *     blend mode, text / shape …) = the whole PNG from the 8-bit picture, and it says which layer.
 *   - 3.60.0: File ▸ Export 16-bit TIFF… (Deflate, the profile in it); File ▸ Open reads TIFF files (8 / 16 bits, RGB /
 *     grey, uncompressed or Deflate - the browser cannot open TIFF at all); a .bgi keeps the 16-bit pixels (pcbgi.js).
 *   - File ▸ Open a 16-bit PNG: read here (the browser would round it) into a 16-bit document; 📷 Camera Raw opens a RAW
 *     file in 16 bits (pcraw.js). The status line's badge says 16-bit.
 *   - 8 Bits/Channel drops the copies. Each open document has its own depth; undo takes the mode change back.
 *   - 3.61.0: Brush / Pencil / Eraser strokes (Normal) are laid on in 16 bits (E.paint16, from imageedit.js endStroke).
 *   - 3.62.0: Dodge / Burn / Sponge / Blur / Sharpen / Smudge keep the in-between part (deltaApply); a duplicated layer
 *     (or any layer whose pixels equal another's) takes that layer's 16 bits.
 *   - 3.63.0: Layer ▸ Merge Down / Merge Visible / Flatten Image keep 16 bits (E.mergeDown / E.mergeVisible wrapped:
 *     composited in 16 bits first, the merged layer's canvas made from that and the undo step told).
 *   - 3.64.0: the Clone Stamp (current layer) mixes the 16-bit source in (cloneApply); Healing, History Brush and Clone
 *     from all layers keep the in-between part (deltaApply).
 *   - 3.65.0: strokes in the separable blend modes (Multiply, Screen, Overlay, Darken, Lighten, Color Dodge / Burn, Hard /
 *     Soft Light, Difference, Exclusion) in float (blendPx / compositePx - the canvas's own formulas).
 *   - 3.90.0: strokes in the non-separable modes (Hue, Saturation, Color, Luminosity) too (blendNonSep), and a
 *     16-bit document saves a 16-bit PSD (pcpsd.js psd16).
 * Pure (Node: scripts/test-ie35800.js): ALLOW, to16, to8, reconcile, sig, region, putRegion, blendF, composite16,
 * encodePng16(rgba16, w, h, deflate), decodePng(bytes, inflate), isPng16(bytes).
 */
(function (root) {
  "use strict";
  // every adjustment and filter whose maths works on a Float32Array (0..255 with fractions) and agrees with its 8-bit self -
  // 3.58.0 the colour adjustments, 3.59.0 eight filters, 3.60.0 the rest that pass (scripts/test-ie35800.js runs each one).
  // NOT here (they stay 8-bit, the 16-bit copy then takes their pixels): the value-histogram ones (Median, Dust & Scratches,
  // Despeckle, Photo Restoration, Oil Paint, Dry Brush), the hard-edged ones whose 8-bit rounding moves the edge
  // (Mezzotint, Trace Contour, Graphic Pen, Charcoal, Cutout, Poster Edges, HSB / HSL) and Box / Field / Iris Blur.
  const ALLOW = [
    "brightness", "huesat", "adjustcolors", "levels", "colorbalance", "exposure", "light", "vibrance", "clarity",
    "dehaze", "bw", "sepia", "invert", "posterize", "threshold", "filmgrain", "autocontrast", "gaussian", "motion",
    "unsharp", "noise", "pixelate", "emboss", "edges", "vignette", "glow", "chromatic", "curves", "photofilter",
    "channelmixer", "colorlookup", "gradientmap", "selectivecolor", "shadowshighlights", "hdrtoning", "desaturate",
    "matchcolor", "replacecolor", "equalize", "radial", "tiltshift", "sharpen", "twirl", "wave", "ripple",
    "spherize", "clouds", "wind", "solarize", "lensflare", "swirl", "dropshadow", "extrude3d", "applyimage",
    "surfaceblur", "smartblur", "average", "lensblur", "pathblur", "spinblur", "reducenoise", "smartsharpen",
    "highpass", "minimum", "maximum", "offset", "custom", "displace", "polar", "pinch", "zigzag", "shear", "glass",
    "colorhalftone", "crystallize", "pointillize", "facet", "fragment", "lighting", "fibers", "diffclouds",
    "diffuse", "tiles", "watercolor", "grain", "craquelure", "develop", "lenscorrection", "jpegclean", "skinsmooth"];
  const ADJ_ALLOW = ALLOW;                                 // an adjustment layer of any of these kinds is composited in 16 bits
  const HISTORY = 6, BUDGET = 512 * 1024 * 1024;           // per layer · all layers' kept copies together (bytes)

  /** 8-bit RGBA -> 16-bit (x 257: 255 -> 65535) */
  function to16(d8) { const o = new Uint16Array(d8.length); for (let i = 0; i < d8.length; i++) o[i] = d8[i] * 257; return o; }
  /** 16-bit -> 8-bit (rounded) */
  function to8(d16) { const o = new Uint8ClampedArray(d16.length); for (let i = 0; i < d16.length; i++) o[i] = Math.round(d16[i] / 257); return o; }
  /** the canvas wins where it no longer matches the copy's 8-bit value -> how many values were taken (in place) */
  function reconcile(hi, d8) {
    let n = 0;
    for (let i = 0; i < d8.length; i++) if (Math.round(hi[i] / 257) !== d8[i]) { hi[i] = d8[i] * 257; n++; }
    return n;
  }
  /** a fingerprint of 8-bit pixels (FNV-1a over the bytes + the length) */
  function sig(d8) {
    let h = 0x811c9dc5;
    for (let i = 0; i < d8.length; i++) { h ^= d8[i]; h = Math.imul(h, 0x01000193); }
    return ((h ^ d8.length) >>> 0).toString(16) + ":" + d8.length;
  }
  /** a rectangle of a 16-bit picture W wide -> Float32Array 0..255 (with fractions) */
  function region(hi, W, R) {
    const f = new Float32Array(R.w * R.h * 4);
    for (let y = 0; y < R.h; y++) { const s = ((R.y + y) * W + R.x) * 4, d = y * R.w * 4; for (let k = 0; k < R.w * 4; k++) f[d + k] = hi[s + k] / 257; }
    return f;
  }
  /** float 0..255 back into the 16-bit picture's rectangle (clamped, rounded to 1/65535) */
  function putRegion(hi, W, R, f) {
    for (let y = 0; y < R.h; y++) {
      const s = ((R.y + y) * W + R.x) * 4, d = y * R.w * 4;
      for (let k = 0; k < R.w * 4; k++) { const v = f[d + k]; hi[s + k] = v <= 0 ? 0 : v >= 255 ? 65535 : Math.round(v * 257); }
    }
  }
  /** a filtered result into the original by a 0..255 mask (the selection's soft edge) - in float, in place on orig */
  function blendF(orig, out, mask) {
    if (!mask) { orig.set(out); return orig; }
    for (let i = 0; i < mask.length; i++) { const a = mask[i] / 255; if (!a) continue; const o = i * 4; for (let c = 0; c < 4; c++) orig[o + c] = orig[o + c] * (1 - a) + out[o + c] * a; }
    return orig;
  }
  /**
   * The picture in 16 bits from simple items, bottom first (straight alpha, float 0..255):
   *   {kind: "pixel", data: Float32Array RGBA, opacity 0..1, mask: Uint8Array 0..255 | null}
   *   {kind: "adjust", fn(Float32Array) -> Float32Array, opacity, mask}   (its colours mixed in by mask x opacity, alpha kept)
   * -> Float32Array RGBA 0..255
   */
  function composite16(items, W, H) {
    const n = W * H, acc = new Float32Array(n * 4);
    for (const it of items) {
      const op = it.opacity == null ? 1 : it.opacity, m = it.mask;
      if (it.kind === "adjust") {
        const out = it.fn(acc); if (!out) continue;
        for (let i = 0; i < n; i++) {
          const w = op * (m ? m[i] / 255 : 1); if (!w) continue;
          const o = i * 4; for (let c = 0; c < 3; c++) acc[o + c] += (out[o + c] - acc[o + c]) * w;
        }
        continue;
      }
      const d = it.data;
      for (let i = 0; i < n; i++) {
        const o = i * 4, as = d[o + 3] / 255 * op * (m ? m[i] / 255 : 1); if (as <= 0) continue;
        const ad = acc[o + 3] / 255, ao = as + ad * (1 - as);
        for (let c = 0; c < 3; c++) acc[o + c] = (d[o + c] * as + acc[o + c] * ad * (1 - as)) / ao;
        acc[o + 3] = ao * 255;
      }
    }
    return acc;
  }

  /** 3.62.0: an 8-bit change (before -> after, `after` the rectangle R's pixels, `before` the whole picture) added to the
   *  16-bit copy keeping each value's in-between part; unchanged values untouched. round(result / 257) = after always. */
  function deltaApply(hi, W, R, before, after) {
    let n = 0;
    for (let y = 0; y < R.h; y++) for (let x = 0; x < R.w; x++) {
      const a = (y * R.w + x) * 4, o = ((R.y + y) * W + R.x + x) * 4;
      for (let c = 0; c < 4; c++) {
        const b8 = before[o + c], a8 = after[a + c]; if (a8 === b8) continue;
        const frac = hi[o + c] - b8 * 257, v = a8 * 257 + (frac > 128 ? 128 : frac < -128 ? -128 : frac);
        hi[o + c] = v < 0 ? 0 : v > 65535 ? 65535 : v; n++;
      }
    }
    return n;
  }

  /** 3.64.0: a clone stroke in 16 bits. after = before x (1 - A) + source x A (any number of overlapping dabs keep that
   *  form); A is read per pixel from the channel where source and before differ most (≥ 3 levels), then the 16-bit
   *  before and source are mixed by it - held within half a level of the canvas. Where A cannot be read, deltaApply's rule. */
  function cloneApply(hi, src, W, H, R, before, after, off) {
    let n = 0;
    for (let y = 0; y < R.h; y++) for (let x = 0; x < R.w; x++) {
      const a = (y * R.w + x) * 4, X = R.x + x, Y = R.y + y, o = (Y * W + X) * 4;
      if (after[a] === before[o] && after[a + 1] === before[o + 1] && after[a + 2] === before[o + 2] && after[a + 3] === before[o + 3]) continue;
      const sx = X + off[0], sy = Y + off[1], inside = sx >= 0 && sy >= 0 && sx < W && sy < H, so = inside ? (sy * W + sx) * 4 : -1;
      let A = -1;
      if (inside) { let best = 0, k = -1; for (let c = 0; c < 3; c++) { const dd = Math.abs(Math.round(src[so + c] / 257) - before[o + c]); if (dd > best) { best = dd; k = c; } }
        if (k >= 0 && best >= 3) A = Math.max(0, Math.min(1, (after[a + k] - before[o + k]) / (Math.round(src[so + k] / 257) - before[o + k]))); }
      for (let c = 0; c < 4; c++) {
        const t = after[a + c] * 257;
        let v = A >= 0 && c < 3 ? hi[o + c] * (1 - A) + src[so + c] * A : t + Math.max(-128, Math.min(128, hi[o + c] - before[o + c] * 257));
        if (after[a + c] === before[o + c] && !(A >= 0 && c < 3)) continue;
        v = Math.max(t - 128, Math.min(t + 128, v));
        hi[o + c] = Math.max(0, Math.min(65535, Math.round(v)));
      }
      n++;
    }
    return n;
  }

  /** 3.65.0: the separable blend modes of the canvas (W3C Compositing and Blending), b = backdrop, s = source, 0..1 */
  const SEPARABLE = ["multiply", "screen", "overlay", "darken", "lighten", "color-dodge", "color-burn", "hard-light", "soft-light", "difference", "exclusion"];
  function blendPx(mode, b, s) {
    switch (mode) {
      case "multiply": return b * s;
      case "screen": return b + s - b * s;
      case "overlay": return blendPx("hard-light", s, b);
      case "darken": return Math.min(b, s);
      case "lighten": return Math.max(b, s);
      case "color-dodge": return b === 0 ? 0 : s >= 1 ? 1 : Math.min(1, b / (1 - s));
      case "color-burn": return b >= 1 ? 1 : s <= 0 ? 0 : 1 - Math.min(1, (1 - b) / s);
      case "hard-light": return s <= 0.5 ? b * 2 * s : blendPx("screen", b, 2 * s - 1);
      case "soft-light": { if (s <= 0.5) return b - (1 - 2 * s) * b * (1 - b); const d = b <= 0.25 ? ((16 * b - 12) * b + 4) * b : Math.sqrt(b); return b + (2 * s - 1) * (d - b); }
      case "difference": return Math.abs(b - s);
      case "exclusion": return b + s - 2 * b * s;
      default: return s;
    }
  }
  /** 3.90.0: the non-separable modes (W3C Compositing and Blending) - Hue, Saturation, Color, Luminosity work on the
   *  whole colour at once: lum = 0.3 R + 0.59 G + 0.11 B, sat = max - min */
  const NONSEP = ["hue", "saturation", "color", "luminosity"];
  const lumOf = (C) => 0.3 * C[0] + 0.59 * C[1] + 0.11 * C[2];
  const satOf = (C) => Math.max(C[0], C[1], C[2]) - Math.min(C[0], C[1], C[2]);
  function clipColor(C) {
    const L = lumOf(C), n = Math.min(C[0], C[1], C[2]), x = Math.max(C[0], C[1], C[2]), o = C.slice();
    if (n < 0) for (let c = 0; c < 3; c++) o[c] = L + (o[c] - L) * L / (L - n);
    if (x > 1) for (let c = 0; c < 3; c++) o[c] = L + (o[c] - L) * (1 - L) / (x - L);
    return o;
  }
  const setLum = (C, l) => { const d = l - lumOf(C); return clipColor([C[0] + d, C[1] + d, C[2] + d]); };
  function setSat(C, s) {
    const idx = [0, 1, 2].sort((a, b) => C[a] - C[b]), o = [0, 0, 0], lo = C[idx[0]], mid = C[idx[1]], hi = C[idx[2]];
    if (hi > lo) { o[idx[1]] = (mid - lo) * s / (hi - lo); o[idx[2]] = s; }
    return o;
  }
  /** the blended colour of a non-separable mode, b / s = [r, g, b] 0..1 */
  function blendNonSep(mode, b, s) {
    switch (mode) {
      case "hue": return setLum(setSat(s, satOf(b)), lumOf(b));
      case "saturation": return setLum(setSat(b, satOf(s)), lumOf(b));
      case "color": return setLum(s, lumOf(b));
      case "luminosity": return setLum(b, lumOf(s));
      default: return s.slice();
    }
  }
  /** a source pixel (rgb 0..1, alpha as) over a backdrop (rgb 0..1, alpha ab) in a blend mode -> [r, g, b, a] 0..1 */
  function compositePx(mode, cb, ab, cs, as) {
    const ao = as + ab * (1 - as), out = [0, 0, 0, ao];
    if (ao <= 0) return out;
    const NB = NONSEP.indexOf(mode) >= 0 ? blendNonSep(mode, cb, cs) : null;
    for (let c = 0; c < 3; c++) { const B = mode === "source-over" ? cs[c] : NB ? NB[c] : blendPx(mode, cb[c], cs[c]); out[c] = (cs[c] * as * (1 - ab) + cb[c] * ab * (1 - as) + as * ab * B) / ao; }
    return out;
  }

  /* ---------------- PNG, 16 bits (and reading any PNG) ---------------- */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  function chunk(type, data) {
    const out = new Uint8Array(12 + data.length), dv = new DataView(out.buffer);
    dv.setUint32(0, data.length); for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
    out.set(data, 8); dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
    return out;
  }
  /** RGBA 16 bits -> a PNG (colour type 6, bit depth 16, each row Sub-filtered). deflate = async (bytes) -> zlib bytes */
  async function encodePng16(rgba16, w, h, deflate) {
    const row = w * 8, raw = new Uint8Array((row + 1) * h);
    for (let y = 0; y < h; y++) {
      const o = y * (row + 1), s = y * w * 4; raw[o] = 1;                                   // Sub
      let pr = [0, 0, 0, 0, 0, 0, 0, 0];
      for (let x = 0; x < w * 4; x++) {
        const v = rgba16[s + x], hb = v >> 8, lb = v & 255, k = (x & 3) * 2, at = o + 1 + x * 2;
        raw[at] = (hb - pr[k]) & 255; raw[at + 1] = (lb - pr[k + 1]) & 255; pr[k] = hb; pr[k + 1] = lb;
      }
    }
    const ihdr = new Uint8Array(13), dv = new DataView(ihdr.buffer); dv.setUint32(0, w); dv.setUint32(4, h); ihdr[8] = 16; ihdr[9] = 6;
    const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", await deflate(raw)), chunk("IEND", new Uint8Array(0))];
    const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0)); let p = 0; for (const q of parts) { out.set(q, p); p += q.length; }
    return out;
  }
  const SIG = [137, 80, 78, 71, 13, 10, 26, 10];
  /** is it a PNG of 16 bits per sample (IHDR straight after the signature) */
  function isPng16(b) { return b && b.length > 33 && SIG.every((v, i) => b[i] === v) && String.fromCharCode(b[12], b[13], b[14], b[15]) === "IHDR" && b[24] === 16; }
  /** a PNG (grey / RGB / grey+alpha / RGBA, 8 or 16 bits, not interlaced) -> {w, h, bits, rgba16 (Uint16Array, 65535 = white)}.
   *  inflate = async (zlib bytes) -> bytes */
  async function decodePng(b, inflate) {
    if (!SIG.every((v, i) => b[i] === v)) throw new Error("not a PNG");
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength); let p = 8, w = 0, h = 0, bits = 0, ct = 0, il = 0; const idat = [];
    while (p + 8 <= b.length) {
      const len = dv.getUint32(p), type = String.fromCharCode(b[p + 4], b[p + 5], b[p + 6], b[p + 7]), d = b.subarray(p + 8, p + 8 + len);
      if (type === "IHDR") { w = dv.getUint32(p + 8); h = dv.getUint32(p + 12); bits = b[p + 16]; ct = b[p + 17]; il = b[p + 20]; }
      else if (type === "IDAT") idat.push(d);
      else if (type === "IEND") break;
      p += 12 + len;
    }
    const ch = { 0: 1, 2: 3, 4: 2, 6: 4 }[ct];
    if (!w || !h || !ch || (bits !== 8 && bits !== 16)) throw new Error("this PNG kind is not read here (palette or under 8 bits)");
    if (il) throw new Error("an interlaced PNG is not read here");
    const z = new Uint8Array(idat.reduce((a, q) => a + q.length, 0)); let q = 0; for (const c of idat) { z.set(c, q); q += c.length; }
    const raw = await inflate(z), bpp = ch * bits / 8, row = w * bpp, cur = new Uint8Array(row), prev = new Uint8Array(row);
    if (raw.length < (row + 1) * h) throw new Error("the PNG's data is cut short");
    const out = new Uint16Array(w * h * 4);
    for (let y = 0; y < h; y++) {
      const f = raw[y * (row + 1)], s = y * (row + 1) + 1;
      for (let x = 0; x < row; x++) {
        const a = x >= bpp ? cur[x - bpp] : 0, up = prev[x], c = x >= bpp ? prev[x - bpp] : 0, v = raw[s + x];
        let r;
        if (f === 0) r = v; else if (f === 1) r = v + a; else if (f === 2) r = v + up; else if (f === 3) r = v + ((a + up) >> 1);
        else { const pp = a + up - c, pa = Math.abs(pp - a), pb = Math.abs(pp - up), pc = Math.abs(pp - c); r = v + (pa <= pb && pa <= pc ? a : pb <= pc ? up : c); }
        cur[x] = r & 255;
      }
      for (let x = 0; x < w; x++) {
        const smp = (k) => (bits === 16 ? (cur[(x * ch + k) * 2] << 8) | cur[(x * ch + k) * 2 + 1] : cur[x * ch + k] * 257);
        const o = (y * w + x) * 4;
        if (ch === 1 || ch === 2) { const g = smp(0); out[o] = out[o + 1] = out[o + 2] = g; out[o + 3] = ch === 2 ? smp(1) : 65535; }
        else { out[o] = smp(0); out[o + 1] = smp(1); out[o + 2] = smp(2); out[o + 3] = ch === 4 ? smp(3) : 65535; }
      }
      prev.set(cur);
    }
    return { w, h, bits, rgba16: out };
  }

  /* ---------------- TIFF, 16 bits (3.60.0) ---------------- */
  /** RGBA 16 bits -> a TIFF (little-endian, one Deflate strip, unassociated alpha; icc = the profile's bytes or null) */
  async function encodeTiff16(rgba16, w, h, deflate, icc) {
    const raw = new Uint8Array(rgba16.length * 2);
    for (let i = 0; i < rgba16.length; i++) { raw[i * 2] = rgba16[i] & 255; raw[i * 2 + 1] = rgba16[i] >> 8; }
    const data = await deflate(raw);
    const tags = [[256, 4, [w]], [257, 4, [h]], [258, 3, [16, 16, 16, 16]], [259, 3, [8]], [262, 3, [2]], [273, 4, [0]], [277, 3, [4]], [278, 4, [h]],
      [279, 4, [data.length]], [284, 3, [1]], [305, 2, "bitGen Studio"], [338, 3, [2]]];
    if (icc && icc.length) tags.push([34675, 7, icc]);
    tags.sort((a, b) => a[0] - b[0]);
    const size = (t, v) => (t === 2 ? v.length + 1 : t === 7 ? v.length : v.length * (t === 3 ? 2 : 4));
    let extra = 8 + 2 + tags.length * 12 + 4; const at = [];
    for (const [, t, v] of tags) { const n = size(t, v); if (n > 4) { at.push(extra); extra += n + (n & 1); } else at.push(-1); }
    const dataOff = extra, out = new Uint8Array(dataOff + data.length), dv = new DataView(out.buffer);
    out.set([73, 73, 42, 0]); dv.setUint32(4, 8, true); dv.setUint16(8, tags.length, true);
    tags.forEach(([tag, t, v], k) => {
      const e = 10 + k * 12, n = size(t, v), cnt = t === 2 ? v.length + 1 : v.length;
      dv.setUint16(e, tag, true); dv.setUint16(e + 2, t, true); dv.setUint32(e + 4, cnt, true);
      const put = (o) => {
        if (t === 2) { for (let i = 0; i < v.length; i++) out[o + i] = v.charCodeAt(i); out[o + v.length] = 0; }
        else if (t === 7) out.set(v, o);
        else v.forEach((x, i) => (t === 3 ? dv.setUint16(o + i * 2, tag === 273 ? 0 : x, true) : dv.setUint32(o + i * 4, tag === 273 ? dataOff : x, true)));
      };
      if (n > 4) { dv.setUint32(e + 8, at[k], true); put(at[k]); } else put(e + 8);
    });
    dv.setUint32(10 + tags.length * 12, 0, true);
    out.set(data, dataOff);
    return out;
  }
  const isTiff = (b) => b && b.length > 8 && ((b[0] === 73 && b[1] === 73 && b[2] === 42 && b[3] === 0) || (b[0] === 77 && b[1] === 77 && b[2] === 0 && b[3] === 42));
  /** a TIFF (RGB / RGBA / grey, 8 or 16 bits, chunky, strips, no compression or Deflate, predictor 1 / 2) ->
   *  {w, h, bits, rgba16, icc}. inflate = async (zlib bytes) -> bytes */
  async function decodeTiff(b, inflate) {
    if (!isTiff(b)) throw new Error("not a TIFF");
    const le = b[0] === 73, dv = new DataView(b.buffer, b.byteOffset, b.byteLength), u16 = (o) => dv.getUint16(o, le), u32 = (o) => dv.getUint32(o, le);
    const ifd = u32(4), n = u16(ifd), T = {};
    const SZ = { 1: 1, 2: 1, 3: 2, 4: 4, 7: 1 };
    for (let k = 0; k < n; k++) {
      const e = ifd + 2 + k * 12, tag = u16(e), typ = u16(e + 2), cnt = u32(e + 4), bytes = (SZ[typ] || 4) * cnt, off = bytes > 4 ? u32(e + 8) : e + 8;
      if (typ === 7 || typ === 1 || typ === 2) T[tag] = b.subarray(off, off + cnt);
      else { const v = []; for (let i = 0; i < cnt; i++) v.push(typ === 3 ? u16(off + i * 2) : u32(off + i * 4)); T[tag] = v; }
    }
    if (!T[256] || !T[257]) throw new Error("this TIFF kind is not read here (no picture size)");
    const w = T[256][0], h = T[257][0], spp = T[277] ? T[277][0] : 1, bits = T[258] ? T[258][0] : 1, comp = T[259] ? T[259][0] : 1, pred = T[317] ? T[317][0] : 1;
    const planar = T[284] ? T[284][0] : 1, photo = T[262] ? T[262][0] : 2;
    if ((bits !== 8 && bits !== 16) || planar !== 1 || ![1, 8, 32946].includes(comp) || ![1, 2].includes(photo) || !T[273]) throw new Error("this TIFF kind is not read here (only RGB / grey, 8 or 16 bits, uncompressed or Deflate)");
    const rps = T[278] ? T[278][0] : h, offs = T[273], cnts = T[279], bpp = spp * bits / 8, row = w * bpp, raw = new Uint8Array(row * h);
    let p = 0;
    for (let k = 0; k < offs.length; k++) {
      let chunk = b.subarray(offs[k], offs[k] + cnts[k]);
      if (comp !== 1) chunk = await inflate(chunk);
      const rows = Math.min(rps, h - k * rps), need = rows * row;
      raw.set(chunk.subarray(0, need), p); p += need;
    }
    const out = new Uint16Array(w * h * 4);
    const smp = (i) => (bits === 16 ? (le ? raw[i * 2] | (raw[i * 2 + 1] << 8) : (raw[i * 2] << 8) | raw[i * 2 + 1]) : raw[i]);
    const vals = new Uint16Array(w * h * spp), mask = bits === 16 ? 65535 : 255; for (let i = 0; i < vals.length; i++) vals[i] = smp(i);
    if (pred === 2) for (let y = 0; y < h; y++) for (let x = 1; x < w; x++) for (let c = 0; c < spp; c++) { const i = (y * w + x) * spp + c; vals[i] = (vals[i] + vals[i - spp]) & mask; }
    if (bits === 8) for (let i = 0; i < vals.length; i++) vals[i] *= 257;
    for (let i = 0; i < w * h; i++) {
      const o = i * 4, s = i * spp;
      if (photo === 1 || spp < 3) { out[o] = out[o + 1] = out[o + 2] = vals[s]; out[o + 3] = spp === 2 ? vals[s + 1] : 65535; }
      else { out[o] = vals[s]; out[o + 1] = vals[s + 1]; out[o + 2] = vals[s + 2]; out[o + 3] = spp >= 4 ? vals[s + 3] : 65535; }
    }
    return { w, h, bits, rgba16: out, icc: T[34675] ? Uint8Array.from(T[34675]) : null };
  }

  /* ---------------- the page ---------------- */
  function install(E) {
    const S = E.S, doc = E.doc || root.document, win = doc.defaultView || root, FX = E.FX || root.IEFilters, D = E.D || root.PCDoc;
    const say = (t) => (E.say ? E.say(t) : null);
    const ctx = (c) => c.getContext("2d", { willReadFrequently: true });
    const zlib = (kind) => async (bytes) => { const cs = new win[kind === "in" ? "DecompressionStream" : "CompressionStream"]("deflate"); const st = new win.Blob([bytes]).stream().pipeThrough(cs); return new Uint8Array(await new win.Response(st).arrayBuffer()); };
    const inflate = zlib("in"), deflate = zlib("out");
    const recs = new WeakMap(), hist = new WeakMap(), kept = new Set();   // layer -> {hi, w, h} · layer -> [{sig, hi}] · the layers with history
    const on = () => S.bits === 16;
    const pix = (L) => ctx(L.canvas).getImageData(0, 0, S.w, S.h).data;
    // undo / documents keep the depth
    (E.docExtras = E.docExtras || []).push({ snap: () => ({ bits: S.bits || 8 }), put: (v) => { S.bits = v && v.bits === 16 ? 16 : 8; badge(); } });

    function budget() {
      let total = 0; const all = [];
      for (const L of kept) { const h = hist.get(L) || []; for (const e of h) { total += e.hi.byteLength; all.push([L, e]); } }
      while (total > BUDGET && all.length) { const [L, e] = all.shift(); const h = hist.get(L) || []; const i = h.indexOf(e); if (i >= 0) h.splice(i, 1); total -= e.hi.byteLength; }
    }
    function remember(L, s, hi) {
      const h = hist.get(L) || []; const i = h.findIndex((e) => e.sig === s); if (i >= 0) h.splice(i, 1);
      h.push({ sig: s, hi: hi.slice() }); while (h.length > HISTORY) h.shift();
      hist.set(L, h); kept.add(L); budget();
    }
    /** the layer's 16-bit copy, made to agree with its canvas now (d8 = the canvas's pixels when the caller has them) */
    function hiOf(L, d8) {
      const px = d8 || pix(L);
      let r = recs.get(L);
      if (r && (r.w !== S.w || r.h !== S.h || r.hi.length !== px.length)) r = null;   // the picture was resized / cropped
      const s = sig(px), h = hist.get(L) || [];
      let e = h.find((x) => x.sig === s);
      if (!e && !r) {                                                          // 3.62.0: a new layer with the same pixels as another
        for (const L2 of kept) {                                               // (Duplicate Layer, a copy of a document) - its 16 bits
          if (L2 === L) continue;
          const r2 = recs.get(L2); if (r2 && r2.sig === s && r2.hi.length === px.length) { e = { hi: r2.hi }; break; }
          const e2 = (hist.get(L2) || []).find((x) => x.sig === s && x.hi.length === px.length); if (e2) { e = e2; break; }
        }
      }
      if (e && !(r && r.sig === s)) r = { hi: e.hi.slice(), w: S.w, h: S.h };   // undo / redo: its exact 16-bit values back
      else if (r) reconcile(r.hi, px);                                         // painted / 8-bit filtered: those pixels taken
      else r = { hi: to16(px), w: S.w, h: S.h };
      r.sig = s; recs.set(L, r);
      return r.hi;
    }
    /** a layer's 16-bit pixels set (the canvas made from them) */
    function setHi(L, hi) {
      const d8 = to8(hi), g = ctx(L.canvas), id = g.createImageData(S.w, S.h); id.data.set(d8); g.putImageData(id, 0, 0);
      const s = sig(d8); recs.set(L, { hi, w: S.w, h: S.h, sig: s }); remember(L, s, hi);
      L.ver = (L.ver || 0) + 1;
    }
    function badge() {
      let el = doc.getElementById("pc16Badge");
      const anchor = doc.getElementById("pcProfile") || doc.getElementById("kxZoom");
      if (!el && anchor) { el = doc.createElement("span"); el.id = "pc16Badge"; el.style.cssText = "margin-left:8px;color:var(--pc-dim,#999)"; anchor.insertAdjacentElement("afterend", el); }
      if (el) { el.textContent = on() && S.w ? "16-bit" : ""; el.title = "16 bits per channel (Image ▸ Mode)"; }
    }
    /** Image ▸ Mode ▸ 8 / 16 Bits/Channel (one undo step) */
    function setBits(bits) {
      if (!S.w) return say("open a picture first"), false;
      const want = bits === 16 ? 16 : 8; if ((S.bits === 16 ? 16 : 8) === want) return true;
      E.docOp(want === 16 ? "16 bits/channel" : "8 bits/channel", () => { S.bits = want; });
      if (want === 8) for (const L of S.layers) { recs.delete(L); hist.delete(L); kept.delete(L); }
      badge();
      say(want === 16 ? "16 bits per channel - Levels, Curves, Exposure, Light and the other colour adjustments now keep the in-between values (Image ▸ Mode)"
        : "8 bits per channel - the 16-bit copies are gone");
      return true;
    }

    /** the hook after a filter / adjustment on a layer (imageedit.js fxCompute's three callers): an ALLOWed one is done
     *  again on the 16-bit copy and the canvas made from that; any other is taken in later by reconcile */
    E.after16 = function (L, which, f, params, R, copy) {
      try {
        if (!on() || which || !L || L.type !== "pixel" || !f || ALLOW.indexOf(f.id) < 0) return false;
        if ((L.locks && L.locks.alpha) || (S.chTarget && win.PCChannels && !win.PCChannels.all(S.chTarget))) return false;
        const before = ctx(copy).getImageData(0, 0, S.w, S.h).data, hi = hiOf(L, before);
        remember(L, sig(before), hi);
        const full = Object.assign(FX.defaults(f), params || {});
        const src = region(hi, S.w, R), out = FX.run(f.id, src, R.w, R.h, full, { x: R.x, y: R.y, W: S.w, H: S.h });
        if (!(out instanceof Float32Array) || out.length !== src.length) return false;
        for (let i = 0; i < out.length; i += 97) if (out[i] !== out[i]) return false;     // NaN = this one is not float-safe
        const m = E.hasSel && E.hasSel() && !S.qm ? E.P.cropMask(S.sel, S.w, R) : null;
        blendF(src, out, m); putRegion(hi, S.w, R, src);
        const d8 = to8(region16(hi, S.w, R)), g = ctx(L.canvas), id = g.createImageData(R.w, R.h); id.data.set(d8); g.putImageData(id, R.x, R.y);
        const s2 = sig(pix(L)), r = recs.get(L); if (r) r.sig = s2; remember(L, s2, hi);
        return true;
      } catch (e) { say("16 bits: " + e.message + " - done in 8 bits"); return false; }
    };
    /** 3.61.0 (stage d): a brush / pencil / eraser stroke laid onto the 16-bit copy - its buffer (the paint's colour and
     *  coverage, the selection already clipped) over the 16-bit pixels: Normal paints over (the colour exact when the
     *  buffer has the tool's own colour), the eraser takes alpha away. The canvas is made from the result (so the two agree
     *  exactly). Tools that work on the pixels themselves (smudge, blur, dodge / burn, clone, healing …), other blend
     *  modes, masks: 8 bits, taken in by reconcile. */
    E.paint16 = function (L, d, st, R) {
      try {
        if (!on() || !d || d.which || !L || L.type !== "pixel" || !st) return false;
        if (st.direct) return S.tool === "clone" && !S.cloneAll && S.cloneOff ? cloneHi(L, d, R, S.cloneOff) : CONT.indexOf(S.tool) >= 0 ? delta(L, d, R) : false;
        if (!st.buffer) return false;
        if (st.blend !== "source-over" && st.blend !== "destination-out" && SEPARABLE.indexOf(st.blend) < 0 && NONSEP.indexOf(st.blend) < 0) return false;   // 3.65.0: + the separable modes, 3.90.0: + Hue / Saturation / Color / Luminosity
        if ((L.locks && L.locks.alpha) || (S.chTarget && win.PCChannels && !win.PCChannels.all(S.chTarget))) return false;
        const before = ctx(d.copy).getImageData(0, 0, S.w, S.h).data, hi = hiOf(L, before);
        remember(L, sig(before), hi);
        const buf = st.buffer.getContext("2d").getImageData(R.x, R.y, R.w, R.h).data, op = st.opacity == null ? 1 : +st.opacity;
        const C = /^#?([0-9a-f]{6})$/i.exec(String(st.color || "")), cr = C ? parseInt(C[1].slice(0, 2), 16) : -1, cg = C ? parseInt(C[1].slice(2, 4), 16) : -1, cb = C ? parseInt(C[1].slice(4, 6), 16) : -1;
        const erase = st.blend === "destination-out";
        for (let y = 0; y < R.h; y++) for (let x = 0; x < R.w; x++) {
          const b = (y * R.w + x) * 4, a = buf[b + 3] / 255 * op; if (a <= 0) continue;
          const o = ((R.y + y) * S.w + R.x + x) * 4, ah = hi[o + 3] / 65535;
          if (erase) { hi[o + 3] = Math.round(hi[o + 3] * (1 - a)); continue; }
          const exact = cr >= 0 && Math.abs(buf[b] - cr) <= 3 && Math.abs(buf[b + 1] - cg) <= 3 && Math.abs(buf[b + 2] - cb) <= 3;
          const pr = (exact ? cr : buf[b]) * 257, pg = (exact ? cg : buf[b + 1]) * 257, pb = (exact ? cb : buf[b + 2]) * 257;
          if (st.blend !== "source-over") {                    // 3.65.0: Multiply, Screen, Overlay … in float
            const r = compositePx(st.blend, [hi[o] / 65535, hi[o + 1] / 65535, hi[o + 2] / 65535], ah, [pr / 65535, pg / 65535, pb / 65535], a);
            for (let c = 0; c < 4; c++) hi[o + c] = Math.max(0, Math.min(65535, Math.round(r[c] * 65535)));
            continue;
          }
          const ao = a + ah * (1 - a), k = ah * (1 - a);
          hi[o] = Math.round((pr * a + hi[o] * k) / ao); hi[o + 1] = Math.round((pg * a + hi[o + 1] * k) / ao); hi[o + 2] = Math.round((pb * a + hi[o + 2] * k) / ao);
          hi[o + 3] = Math.round(ao * 65535);
        }
        const d8 = to8(region16(hi, S.w, R)), g = ctx(L.canvas), id = g.createImageData(R.w, R.h); id.data.set(d8); g.putImageData(id, R.x, R.y);
        const s2 = sig(pix(L)), r = recs.get(L); if (r) r.sig = s2; remember(L, s2, hi);
        return true;
      } catch (e) { say("16 bits: " + e.message + " - painted in 8 bits"); return false; }
    };
    /** 3.62.0: the tools that rework the pixels a little where they pass (Dodge, Burn, Sponge, Blur, Sharpen, Smudge): the
     *  canvas's 8-bit change is added to the 16-bit copy, which keeps its in-between part - a dodged gradient stays smooth.
     *  (Clone, Healing and the History Brush put other pixels there - those are taken as they are, by reconcile.) */
    const CONT = ["dodge", "burn", "sponge", "blurtool", "sharpen", "smudge", "heal", "histbrush", "clone"];   // 3.64.0: + heal, history, clone from all layers
    /** 3.64.0: the Clone Stamp (current layer): every changed pixel is the layer's own pixel at the offset laid over what
     *  was there by some amount; that amount is read from the 8-bit change and the 16-bit values mixed by it */
    function cloneHi(L, d, R, off) {
      if ((L.locks && L.locks.alpha) || (S.chTarget && win.PCChannels && !win.PCChannels.all(S.chTarget))) return false;
      const before = ctx(d.copy).getImageData(0, 0, S.w, S.h).data, hi = hiOf(L, before);
      remember(L, sig(before), hi);
      const src = hi.slice(), after = ctx(L.canvas).getImageData(R.x, R.y, R.w, R.h).data;
      cloneApply(hi, src, S.w, S.h, R, before, after, off);
      const s2 = sig(pix(L)), r = recs.get(L); if (r) r.sig = s2; remember(L, s2, hi);
      return true;
    }
    function delta(L, d, R) {
      if ((L.locks && L.locks.alpha) || (S.chTarget && win.PCChannels && !win.PCChannels.all(S.chTarget))) return false;
      const before = ctx(d.copy).getImageData(0, 0, S.w, S.h).data, hi = hiOf(L, before);
      remember(L, sig(before), hi);
      const after = ctx(L.canvas).getImageData(R.x, R.y, R.w, R.h).data;
      deltaApply(hi, S.w, R, before, after);
      const s2 = sig(pix(L)), r = recs.get(L); if (r) r.sig = s2; remember(L, s2, hi);
      return true;
    }
    function region16(hi, W, R) { const o = new Uint16Array(R.w * R.h * 4); for (let y = 0; y < R.h; y++) o.set(hi.subarray(((R.y + y) * W + R.x) * 4, ((R.y + y) * W + R.x + R.w) * 4), y * R.w * 4); return o; }

    /** the picture in 16 bits: pixel layers (opacity, layer mask) and the ALLOWed adjustment layers composited here in
     *  16 bits. A layer it cannot do yet (a group, a clipping mask, styles, a blend mode, text / shape / fill / smart
     *  layers …) = the whole picture is the 8-bit one (x 257) - never a mix of the two.
     *  -> {rgba16, exact (composited in 16 bits), why (the first layer it could not do)} */
    function composite() {
      const W = S.w, H = S.h, items = []; let why = "";
      const env = { newCanvas: (w, h) => E.newCanvas(w, h) };
      for (const L of S.layers) {
        if (L.visible === false || L.control) continue;
        const kindOk = L.type === "pixel" || (L.type === "adjust" && L.adj && ADJ_ALLOW.indexOf(L.adj.kind) >= 0);
        if (!kindOk || L.parent || L.clip || L.fmask || (D && D.hasStyles && D.hasStyles(L)) || (L.blend && L.blend !== "normal") || (L.fillOpacity != null && L.fillOpacity < 1)) { why = why || L.name; continue; }
        let mask = null;
        if (L.mask && L.mask.on !== false && D && D.maskAlpha) { const mc = D.maskAlpha(L, env, W, H); if (mc) { const md = ctx(mc).getImageData(0, 0, W, H).data; mask = new Uint8Array(W * H); for (let i = 0; i < mask.length; i++) mask[i] = md[i * 4 + 3]; } }
        const op = L.opacity == null ? 1 : L.opacity;
        if (L.type === "pixel") { const hi = on() ? hiOf(L) : to16(pix(L)); items.push({ kind: "pixel", data: region(hi, W, { x: 0, y: 0, w: W, h: H }), opacity: op, mask }); }
        else {
          const kind = L.adj.kind, prm = Object.assign(FX.defaults(FX.byId(kind)), L.adj.params || {});
          items.push({ kind: "adjust", fn: (acc) => { const o = FX.run(kind, acc, W, H, prm); if (!(o instanceof Float32Array)) why = why || L.name; return o instanceof Float32Array ? o : null; }, opacity: op, mask });
        }
      }
      const rgba16 = new Uint16Array(W * H * 4);
      if (!why) { const acc = composite16(items, W, H); for (let i = 0; i < acc.length; i++) { const v = acc[i]; rgba16[i] = v <= 0 ? 0 : v >= 255 ? 65535 : Math.round(v * 257); } }
      if (why || E.viewFinish) {                                     // a mode / proof that changes the picture (pcmode) - the 8-bit one says
        const flat = ctx(E.flatten()).getImageData(0, 0, W, H).data;
        if (why) { for (let i = 0; i < flat.length; i++) rgba16[i] = flat[i] * 257; }
        else if (S.imgMode && S.imgMode !== "rgb") { why = "Image ▸ Mode " + S.imgMode; for (let i = 0; i < flat.length; i++) rgba16[i] = flat[i] * 257; }
      }
      return { rgba16, exact: !why, why };
    }
    async function exportPng16(name, download) {
      if (!S.w) return say("open a picture first"), null;
      const c = await (win.H3Busy && win.H3Busy.heavy ? win.H3Busy.heavy("Exporting a 16-bit PNG", async () => composite()) : composite());
      let png = await encodePng16(c.rgba16, S.w, S.h, deflate);
      const P = root.PCIcc;
      if (P && S.profile && E.icc && E.icc.settings().embed) png = await P.pngWithICC(png, P.writeICC(S.profile), S.profile.name, deflate);
      const fname = String(name || (S.name || "picture").replace(/\.[a-z0-9]+$/i, "")) + ".png";
      if (download !== false) {
        const a = doc.createElement("a"); a.href = win.URL.createObjectURL(new win.Blob([png], { type: "image/png" })); a.download = fname;
        doc.body.appendChild(a); a.click(); setTimeout(() => { win.URL.revokeObjectURL(a.href); a.remove(); }, 4000);
      }
      say(`16-bit PNG: ${fname} (${Math.round(png.length / 1024)} KB)` + (on() ? "" : " - the document is 8 bits, so its values are 8-bit ones") + (c.exact ? "" : ` · made from the 8-bit picture - “${c.why}” is not composited in 16 bits yet (merge it, or keep pixel layers, masks and colour adjustment layers)`));
      return { png, name: fname, exact: c.exact, why: c.why };
    }
    /** File ▸ Export 16-bit TIFF… (3.60.0): the same 16-bit picture as the PNG, as a Deflate TIFF with the profile */
    async function exportTiff16(name, download) {
      if (!S.w) return say("open a picture first"), null;
      const c = await (win.H3Busy && win.H3Busy.heavy ? win.H3Busy.heavy("Exporting a 16-bit TIFF", async () => composite()) : composite());
      const P = root.PCIcc, icc = P && S.profile && E.icc && E.icc.settings().embed ? P.writeICC(S.profile) : null;
      const tif = await encodeTiff16(c.rgba16, S.w, S.h, deflate, icc);
      const fname = String(name || (S.name || "picture").replace(/\.[a-z0-9]+$/i, "")) + ".tif";
      if (download !== false) {
        const a = doc.createElement("a"); a.href = win.URL.createObjectURL(new win.Blob([tif], { type: "image/tiff" })); a.download = fname;
        doc.body.appendChild(a); a.click(); setTimeout(() => { win.URL.revokeObjectURL(a.href); a.remove(); }, 4000);
      }
      say(`16-bit TIFF: ${fname} (${Math.round(tif.length / 1024)} KB)` + (c.exact ? "" : ` · made from the 8-bit picture - “${c.why}” is not composited in 16 bits yet`));
      return { tif, name: fname, exact: c.exact, why: c.why };
    }
    /** pixels of 16 bits (65535 = white) as a new document or a new layer; a document becomes 16 bits */
    function openHi(rgba16, w, h, name, asLayer) {
      const c = E.newCanvas(w, h), g = ctx(c), id = g.createImageData(w, h); id.data.set(to8(rgba16)); g.putImageData(id, 0, 0);
      if (asLayer && S.w) {
        E.addImageLayer(c, String(name).replace(/\.[a-z0-9]+$/i, ""));
        if (on() && w === S.w && h === S.h) { const L = E.layer(); if (L && L.type === "pixel") setHi(L, rgba16); }
        return true;
      }
      E.openImage(c, name);
      S.bits = 16;
      const L = S.layers.find((x) => x.type === "pixel");
      if (L && L.canvas.width === w && L.canvas.height === h) setHi(L, rgba16);
      badge(); if (E.renderLayers) E.renderLayers();
      return true;
    }
    // File ▸ Open / Place a 16-bit PNG: read here - BEFORE pcicc / the browser (they would round it to 8 bits)
    const ief = doc.getElementById("ieFile"), host = ief && ief.parentNode;
    if (host) host.addEventListener("change", (e) => {
      if (e.target !== ief) return;
      const f = ief.files && ief.files[0];
      if (!f || !/\.(png|tiff?)$/i.test(f.name)) return;
      e.stopImmediatePropagation(); e.stopPropagation();
      const asLayer = !!ief.dataset.layer; ief.value = "";
      (async () => {
        const bytes = new Uint8Array(await f.arrayBuffer());
        if (isTiff(bytes)) {                                      // 3.60.0: TIFF (the browser cannot open it at all) - 8 or 16 bits
          const d = await decodeTiff(bytes, inflate);
          if (d.bits === 16) openHi(d.rgba16, d.w, d.h, f.name, asLayer);
          else {
            const c = E.newCanvas(d.w, d.h), g = ctx(c), id = g.createImageData(d.w, d.h); id.data.set(to8(d.rgba16)); g.putImageData(id, 0, 0);
            if (asLayer && S.w) E.addImageLayer(c, f.name.replace(/\.[a-z0-9]+$/i, "")); else E.openImage(c, f.name);
          }
          const P = root.PCIcc;
          if (!asLayer && d.icc && P && E.icc) { try { const pr = P.parseICC(d.icc); if (pr && !pr.unsupported && !P.isSRGB(pr)) { E.icc.setProfile(pr); if (E.renderLayers) E.renderLayers(); } } catch (er) { /* no profile */ } }
          say(`${f.name}: ${d.w} × ${d.h}, ${d.bits} bits per channel`);
          return;
        }
        if (!/\.png$/i.test(f.name) || !isPng16(bytes)) {                                    // not 16 bits: as always (pcicc's own opening, else the browser)
          const again = E.icc && E.icc.openFile ? await E.icc.openFile(f, asLayer).catch(() => false) : false;
          if (!again) E.load(win.URL.createObjectURL(f), f.name, asLayer);
          return;
        }
        const d = await decodePng(bytes, inflate);
        openHi(d.rgba16, d.w, d.h, f.name, asLayer);
        const P = root.PCIcc;
        if (!asLayer && P && E.icc) { try { const icc = await P.extractICC(bytes, inflate), pr = icc ? P.parseICC(icc) : null; if (pr && !pr.unsupported && !P.isSRGB(pr)) { E.icc.setProfile(pr); if (E.renderLayers) E.renderLayers(); } } catch (er) { /* no profile */ } }
        say(`${f.name}: 16 bits per channel kept (${d.w} × ${d.h})`);
      })().catch((er) => { say(f.name + ": " + er.message + " - opened by the browser (8 bits)"); E.load(win.URL.createObjectURL(f), f.name, asLayer); });
    }, true);

    if (ief) { const acc = String(ief.accept || "image/*").split(",").map((x) => x.trim()).filter(Boolean); for (const x of [".tif", ".tiff"]) if (acc.indexOf(x) < 0) acc.push(x); ief.accept = acc.join(","); }
    /** 3.63.0: a merge's 16-bit result given to the merged layer: its canvas is made from it (the 16-bit merge differs from
     *  the 8-bit one by more than a rounding where it was graded hard) and the undo step just pushed is told, so redo
     *  brings back the same canvas - and with it, by its fingerprint, these 16 bits */
    function mergedHi(L, hi) {
      setHi(L, hi);
      const top = S.undo && S.undo[S.undo.length - 1]; if (!top) return;
      try {
        if (top.t === "multi") { const px = (top.list || []).find((x) => x && x.t === "px" && x.L === L); if (px && px.rect) px.after = ctx(L.canvas).getImageData(px.rect.x, px.rect.y, px.rect.w, px.rect.h); }
        else if (top.t === "doc" && top.after && top.after.layers) { const k = S.layers.indexOf(L), a = top.after.layers[k]; if (a && a.canvas) { const g = ctx(a.canvas); g.clearRect(0, 0, a.canvas.width, a.canvas.height); g.drawImage(L.canvas, 0, 0); } }
      } catch (e) { /* the undo step keeps the 8-bit merge - reconcile copes */ }
    }
    const simple = (L) => L && L.visible !== false && !L.control && !L.parent && !L.clip && !L.fmask && !(D && D.hasStyles && D.hasStyles(L)) && (!L.blend || L.blend === "normal") && !(L.fillOpacity != null && L.fillOpacity < 1);
    const maskOf = (L) => { if (!(L.mask && L.mask.on !== false && D && D.maskAlpha)) return null; const mc = D.maskAlpha(L, { newCanvas: (w, h) => E.newCanvas(w, h) }, S.w, S.h); if (!mc) return null; const md = ctx(mc).getImageData(0, 0, S.w, S.h).data, m = new Uint8Array(S.w * S.h); for (let i = 0; i < m.length; i++) m[i] = md[i * 4 + 3]; return m; };
    /** Layer ▸ Merge Down in 16 bits: a pixel or ALLOWed adjustment layer (Normal, no styles / clip) onto a pixel layer */
    const prevMerge = E.mergeDown;
    if (prevMerge) E.mergeDown = function () {
      let res = null, below = null;
      try {
        const top = E.layer();
        if (on() && top && simple(top)) {
          const T = D.toTree(S.layers), r = D.findNode(T, top.id);
          below = r && r.i > 0 ? r.list[r.i - 1].L : null;
          if (below && below.type === "pixel" && (top.type === "pixel" || (top.type === "adjust" && top.adj && ADJ_ALLOW.indexOf(top.adj.kind) >= 0))) {
            const W = S.w, H = S.h, op = top.opacity == null ? 1 : top.opacity, items = [{ kind: "pixel", data: region(hiOf(below), W, { x: 0, y: 0, w: W, h: H }), opacity: 1, mask: null }];
            if (top.type === "pixel") items.push({ kind: "pixel", data: region(hiOf(top), W, { x: 0, y: 0, w: W, h: H }), opacity: op, mask: maskOf(top) });
            else { const kind = top.adj.kind, prm = Object.assign(FX.defaults(FX.byId(kind)), top.adj.params || {}); items.push({ kind: "adjust", fn: (acc) => { const o = FX.run(kind, acc, W, H, prm); return o instanceof Float32Array ? o : null; }, opacity: op, mask: maskOf(top) }); }
            const acc = composite16(items, W, H); res = new Uint16Array(acc.length); for (let i = 0; i < acc.length; i++) { const v = acc[i]; res[i] = v <= 0 ? 0 : v >= 255 ? 65535 : Math.round(v * 257); }
          }
        }
      } catch (e) { res = null; }
      const out = prevMerge.apply(this, arguments);
      if (res && below && S.layers.indexOf(below) >= 0) mergedHi(below, res);
      return out;
    };
    /** Merge Visible / Flatten Image in 16 bits (when the picture composites in 16 bits - composite()); Flatten on white */
    const prevVisible = E.mergeVisible;
    if (prevVisible) E.mergeVisible = function (flat) {
      let res = null;
      try { if (on() && S.w) { const c = composite(); if (c.exact) res = c.rgba16; } } catch (e) { res = null; }
      const out = prevVisible.apply(this, arguments);
      const M = E.layer();
      if (res && M && M.type === "pixel") {
        if (flat) for (let i = 0; i < res.length; i += 4) { const a = res[i + 3] / 65535; for (let c = 0; c < 3; c++) res[i + c] = Math.round(res[i + c] * a + 65535 * (1 - a)); res[i + 3] = 65535; }
        mergedHi(M, res);
      }
      return out;
    };
    E.b16 = { on, set: setBits, hiOf, setHi, composite, exportPng16, exportTiff16, openHi, decodeTiff: (b) => decodeTiff(b, inflate), decodePng: (b) => decodePng(b, inflate), encodePng16: (a, w, h) => encodePng16(a, w, h, deflate), badge, ALLOW };
    if (E.ui && E.ui.addCmd) {
      E.ui.addCmd("mode.16bit", "16 Bits/Channel", "", () => setBits(16), { enabled: () => !!S.w, checked: () => on() });
      const IM = E.ui.MENUS.find(([n]) => n === "Image"), sub = IM && IM[1].find((x) => x && x.label === "Mode");
      if (sub && sub.items.indexOf("mode.16bit") < 0) { const k = sub.items.indexOf("mode.8bit"); sub.items.splice(k >= 0 ? k + 1 : sub.items.length, 0, "mode.16bit"); }
      E.ui.addCmd("file.exportpng16", "Export 16-bit PNG…", "", () => exportPng16(), { enabled: () => !!S.w }, ["File", "file.export"]);
      E.ui.addCmd("file.exporttif16", "Export 16-bit TIFF…", "", () => exportTiff16(), { enabled: () => !!S.w }, ["File", "file.exportpng16"]);
    }
    badge();
  }

  const api = { ALLOW, ADJ_ALLOW, HISTORY, SEPARABLE, NONSEP, blendPx, blendNonSep, lumOf, satOf, compositePx, to16, to8, reconcile, deltaApply, cloneApply, sig, region, putRegion, blendF, composite16, crc32, encodePng16, decodePng, isPng16, encodeTiff16, decodeTiff, isTiff, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PC16 = api;
})(typeof window !== "undefined" ? window : globalThis);
