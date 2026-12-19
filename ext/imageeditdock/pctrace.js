/* pctrace.js — IMAGE TRACING: A PICTURE INTO VECTOR SHAPES (3.106.0), window.PCTrace.
 *
 * Tim (verbatim): "then do image tracinig (we could use controlnet lineart if the user has it installed)" -
 * docs/CORELDRAW-GAP.md Round D item 1.
 *
 *   LAYER ▸ TRACE PICTURE…  the picked picture layer (or the whole visible picture) as vector shapes, in a new group:
 *     COLOUR      the picture's colours merged to N (2 - 32, k-means), each colour one filled shape (its holes kept),
 *                 biggest at the back - logos, flat art, posters
 *     OUTLINE     black and white (a threshold): the dark parts as one filled shape - signs, stencils, scans
 *     CENTRELINE  line art as single strokes down the middle of each line (its width from the drawing) - drawings, plans,
 *                 handwriting; ✎ "ControlNet line art first" (when ComfyUI is running) turns a photo into line art first
 *     Smoothing (curve fitting: corners kept below the corner angle), Detail (the smallest speck kept), ⊘ Leave out the
 *     white background, ☐ Hide the picture after. The busy pill while it works; one undo step.
 * Pure (Node: scripts/test-ie310600.js): kmeans, labelsOf, fieldOf, ringArea, orient, traceColour, traceCentre.
 *
 * 3.107.0 (Round D item 2, Tim: "next") LAYER ▸ ✨ VECTOR FROM WORDS…  words -> an editable vector drawing, all local:
 *   the prompt docker's image style draws it (POST /api/genimage, 1 - 4 at once) with the kind's words added - Logo, Icon,
 *   Illustration (flat colours, plain white background), Line drawing (black lines -> Centreline), Silhouette (solid
 *   black -> Outline) - then the tracer above turns it into shapes: a group "✨ <the words>" fitted on the page (no page
 *   open = a white page of the picture's size). Several = pick one to trace (or trace them all, side by side).
 *   ☐ Keep the picture (hidden, under the group). The busy pill while the image model works and while it traces.
 * Pure (Node: scripts/test-ie310700.js): wordsPrompt, KINDS, SHAPES, placeOn.
 *
 * 3.319.0 (Tim: "can we convert from an image to svg in bitgen - it would be a good feature to add"): Trace as ▸ DETAILED -
 *   GRADIENTS, PHOTOS (an .svg file). Colour mode merges a picture into at most 32 flat colours (logos, flat art); a shaded logo,
 *   a gradient or a photo needs far more. Detailed paints the picture as ONE stack of smooth filled shapes: the pixels split into
 *   colour families by hue (warm, green, blue, violet, grey - so one gradient never interleaves with another hue's colours), each
 *   family its own palette (k-means in Lab, its share of the Levels), light to dark; every shape covers its own colour's pixels AND
 *   every later shape's, so neighbours always have paint under their shared edge (no seams) and nothing is widened (no halo on the
 *   paper). The white paper (and the washed-out soft edge next to it) is left out, or kept as a white back. The result is a
 *   standalone .svg (downloaded, File ▸ Save as SVG (traced)… too) and shown as a layer - hundreds of shapes are too many to be
 *   editable layers. Pure: familiesOf, rgb2lab, traceDetailed, ringPath.
 */
(function (root) {
  "use strict";
  const isNode = typeof module !== "undefined" && module.exports;
  const LZN = isNode ? require("./pclaser.js") : null;
  const LZf = () => LZN || root.PCLaser;   // looked up when used: pclaser.js loads after this file in the editor
  const hex = (c) => "#" + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
  /** a seeded random (the same trace every time) */
  const rng = (seed) => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
  /** k colours for the opaque pixels (k-means++ on a sample, 10 rounds) -> [[r, g, b] …] */
  function kmeans(rgba, k, seed) {
    const R = rng(seed || 7), sample = [];
    const n = rgba.length / 4, step = Math.max(1, Math.floor(n / 20000));
    for (let i = 0; i < n; i += step) if (rgba[i * 4 + 3] > 127) sample.push([rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]]);
    if (!sample.length) return [];
    const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
    const C = [sample[Math.floor(R() * sample.length)].slice()];
    while (C.length < k) {
      const ds = sample.map((p) => Math.min(...C.map((c) => d2(p, c)))), tot = ds.reduce((a, b) => a + b, 0);
      if (!tot) break;
      let r = R() * tot, i = 0; while (i < ds.length - 1 && (r -= ds[i]) > 0) i++; C.push(sample[i].slice());
    }
    for (let it = 0; it < 10; it++) {
      const acc = C.map(() => [0, 0, 0, 0]);
      for (const p of sample) { let bi = 0, bd = Infinity; for (let j = 0; j < C.length; j++) { const d = d2(p, C[j]); if (d < bd) { bd = d; bi = j; } } const a = acc[bi]; a[0] += p[0]; a[1] += p[1]; a[2] += p[2]; a[3]++; }
      acc.forEach((a, j) => { if (a[3]) C[j] = [a[0] / a[3], a[1] / a[3], a[2] / a[3]]; });
    }
    return C.map((c) => c.map(Math.round));
  }
  /** 3.107.0: soft edges left out of the palette - a small colour (under `small` of the pixels) that is a blend of two
   *  bigger ones (on the line between them, within `tol`) is the anti-aliasing between them, not a colour of its own:
   *  (pal, labels) -> the palette without those (a k bigger than the picture's colours no longer makes pale rings) */
  function prune(pal, labels, o) {
    const opt = o || {}, small = opt.small == null ? 0.02 : opt.small, tol = opt.tol == null ? 20 : opt.tol, cnt = pal.map(() => 0);
    let tot = 0; for (let i = 0; i < labels.length; i++) if (labels[i] !== 255) { cnt[labels[i]]++; tot++; }
    if (!tot) return pal;
    const order = pal.map((_, i) => i).sort((a, b) => cnt[b] - cnt[a]), drop = new Set();
    for (const c of order.slice().reverse()) {
      if (cnt[c] >= small * tot) continue;
      const P = pal[c], keep = order.filter((i) => i !== c && !drop.has(i) && cnt[i] > cnt[c]);
      let blend = !cnt[c];
      for (let x = 0; x < keep.length && !blend; x++) for (let y = x + 1; y < keep.length && !blend; y++) {
        const A = pal[keep[x]], B = pal[keep[y]], AB = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L2 = AB[0] ** 2 + AB[1] ** 2 + AB[2] ** 2;
        if (!L2) continue;
        const t = ((P[0] - A[0]) * AB[0] + (P[1] - A[1]) * AB[1] + (P[2] - A[2]) * AB[2]) / L2;
        if (t <= 0.04 || t >= 0.96) continue;
        if (Math.hypot(A[0] + AB[0] * t - P[0], A[1] + AB[1] * t - P[1], A[2] + AB[2] * t - P[2]) < tol) blend = true;
      }
      if (blend) drop.add(c);
    }
    return pal.filter((_, i) => !drop.has(i));
  }
  /** each pixel's nearest colour (255 = see-through) */
  function labelsOf(rgba, w, h, pal) {
    const out = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      if (rgba[i * 4 + 3] < 128) { out[i] = 255; continue; }
      let bi = 0, bd = Infinity; for (let j = 0; j < pal.length; j++) { const c = pal[j], d = (rgba[i * 4] - c[0]) ** 2 + (rgba[i * 4 + 1] - c[1]) ** 2 + (rgba[i * 4 + 2] - c[2]) ** 2; if (d < bd) { bd = d; bi = j; } }
      out[i] = bi;
    }
    return out;
  }
  /** a 0..1 field of one label (grown by `grow` px so neighbouring colours overlap - no hairline gaps), box-blurred by `blur` */
  function fieldOf(labels, w, h, idx, grow, blur) {
    let f = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) f[i] = labels[i] === idx ? 1 : 0;
    for (let g = 0; g < (grow || 0); g++) { const o = new Float32Array(f); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (f[y * w + x]) continue; if ((x > 0 && f[y * w + x - 1]) || (x < w - 1 && f[y * w + x + 1]) || (y > 0 && f[(y - 1) * w + x]) || (y < h - 1 && f[(y + 1) * w + x])) o[y * w + x] = 1; } f = o; }
    for (let b = 0; b < (blur || 0); b++) { const o = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, c = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; s += f[yy * w + xx]; c++; } o[y * w + x] = s / c; } f = o; }
    return f;
  }
  const ringArea = (p) => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
  /** rings turned so the filled ones go one way and the holes the other (non-zero fill = holes stay holes): a ring inside
   *  an odd number of the others is a hole */
  function orient(rings) {
    return rings.map((r, i) => {
      let depth = 0; for (let j = 0; j < rings.length; j++) if (j !== i && LZf().inside(r[0], rings[j])) depth++;
      const hole = depth % 2 === 1, a = ringArea(r);
      return { pts: (hole ? a > 0 : a < 0) ? r.slice().reverse() : r, hole };
    });
  }
  /** colour (or outline: k = 2 on a threshold) trace -> [{color, area, rings: [{pts, hole}]}] (the biggest first) */
  function traceColour(rgba, w, h, o) {
    const opt = o || {}, k = Math.max(2, Math.min(32, opt.colors || 8)), eps = opt.eps == null ? 1 : opt.eps, minA = opt.minArea == null ? 4 : opt.minArea;
    let pal, labels;
    if (opt.mode === "outline") {
      const t = opt.threshold == null ? 128 : opt.threshold; pal = [[0, 0, 0], [255, 255, 255]]; labels = new Uint8Array(w * h);
      for (let i = 0; i < w * h; i++) labels[i] = rgba[i * 4 + 3] < 128 ? 255 : (0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2] < t ? 0 : 1);
    } else {
      pal = kmeans(rgba, k, opt.seed); labels = labelsOf(rgba, w, h, pal);
      if (opt.prune !== false) { const p2 = prune(pal, labels); if (p2.length < pal.length) { pal = p2; labels = labelsOf(rgba, w, h, pal); } }   // 3.107.0
    }
    const out = [];
    pal.forEach((c, idx) => {
      if (opt.mode === "outline" && idx === 1) return;                                  // outline: only the dark
      if (opt.dropWhite && c[0] > 235 && c[1] > 235 && c[2] > 235) return;              // the white background left out
      let count = 0; for (let i = 0; i < w * h; i++) if (labels[i] === idx) count++;
      if (!count) return;
      const f = fieldOf(labels, w, h, idx, opt.mode === "outline" ? 0 : 1, opt.blur == null ? 1 : opt.blur);
      const rings = LZf().isolines(f, w, h, 0.5).filter((r) => r.closed).map((r) => LZf().rdp(r.pts.slice(0, -1), eps)).filter((r) => r.length >= 3 && Math.abs(ringArea(r)) >= minA);
      if (rings.length) out.push({ color: hex(c), area: count, rings: orient(rings) });
    });
    return out.sort((a, b) => b.area - a.area);
  }
  /* ---------------- 3.319.0 DETAILED: gradients and photos as an .svg */
  /** sRGB 0..255 -> CIE Lab (D65) */
  function rgb2lab(r, g, b) {
    const f = (c) => { c /= 255; return c > 0.04045 ? Math.pow((c + 0.055) / 1.055, 2.4) : c / 12.92; };
    const R = f(r), G = f(g), B = f(b);
    const x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047, y = R * 0.2126 + G * 0.7152 + B * 0.0722, z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
    const t = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
    return [116 * t(y) - 16, 500 * (t(x) - t(y)), 200 * (t(y) - t(z))];
  }
  const FAMILIES = ["warm", "green", "blue", "violet", "grey"];
  /** each pixel's colour family (-1 = transparent / the white paper / its washed-out soft edge): warm = red - orange - yellow
   *  (330° - 70°), green 70° - 160°, blue 160° - 260°, violet 260° - 330°, grey = hardly any colour -> {fam: Int8Array, count[5]} */
  function familiesOf(rgba, w, h, o) {
    const opt = o || {}, n = w * h, fam = new Int8Array(n).fill(-1), count = [0, 0, 0, 0, 0], paper = new Uint8Array(n), sat = new Uint8Array(n), val = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const r = rgba[i * 4], g = rgba[i * 4 + 1], b = rgba[i * 4 + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      sat[i] = mx ? Math.round(255 * (mx - mn) / mx) : 0; val[i] = mx;
      if (rgba[i * 4 + 3] < 128 || (opt.paper !== false && mx > 228 && sat[i] < 16)) { paper[i] = 1; continue; }
      let f;
      if (sat[i] < 30) f = 4;
      else {
        let hh = mx === mn ? 0 : mx === r ? 60 * (((g - b) / (mx - mn)) % 6) : mx === g ? 60 * ((b - r) / (mx - mn) + 2) : 60 * ((r - g) / (mx - mn) + 4);
        if (hh < 0) hh += 360;
        f = hh >= 330 || hh < 70 ? 0 : hh < 160 ? 1 : hh < 260 ? 2 : 3;
      }
      fam[i] = f;
    }
    // the soft edge next to the paper (a colour washed out into white) is paper too - else it paints a pale halo round the shapes
    if (opt.paper !== false) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (fam[i] < 0 || sat[i] >= 70 || val[i] <= 200) continue;
      if ((x > 0 && paper[i - 1]) || (x < w - 1 && paper[i + 1]) || (y > 0 && paper[i - w]) || (y < h - 1 && paper[i + w])) fam[i] = -1;
    }
    for (let i = 0; i < n; i++) if (fam[i] >= 0) count[fam[i]]++;
    return { fam, count };
  }
  /** a closed ring -> an SVG path's smooth Béziers (Catmull-Rom; a turn sharper than `corner`° stays a corner); k = scale */
  function ringPath(pts, k, corner, dx, dy) {
    const n = pts.length, cr = Math.cos(((corner == null ? 60 : corner) * Math.PI) / 180), q = (v) => Math.round(v * 10) / 10;   // 0.1 of an svg unit
    const X = (p) => q(p[0] * k + (dx || 0)), Y = (p) => q(p[1] * k + (dy || 0)), T = [];
    for (let i = 0; i < n; i++) {
      const a = pts[(i - 1 + n) % n], b = pts[i], c = pts[(i + 1) % n], u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]];
      const lu = Math.hypot(u[0], u[1]) || 1, lv = Math.hypot(v[0], v[1]) || 1, cos = (u[0] * v[0] + u[1] * v[1]) / (lu * lv);
      T.push(cos < cr ? [0, 0] : [(c[0] - a[0]) / 6, (c[1] - a[1]) / 6]);
    }
    let d = "M" + X(pts[0]) + " " + Y(pts[0]);
    // a handle no longer than a third of its own segment (a short segment next to a long one overshot - spikes, loops)
    const cap = (t, L) => { const l = Math.hypot(t[0], t[1]); return l > L / 3 && l > 0 ? [t[0] * L / 3 / l, t[1] * L / 3 / l] : t; };
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, p = pts[i], r = pts[j], L = Math.hypot(r[0] - p[0], r[1] - p[1]), a = cap(T[i], L), b = cap(T[j], L);
      d += "C" + X([p[0] + a[0], p[1] + a[1]]) + " " + Y([p[0] + a[0], p[1] + a[1]]) + " " + X([r[0] - b[0], r[1] - b[1]]) + " " + Y([r[0] - b[0], r[1] - b[1]]) + " " + X(r) + " " + Y(r);
    }
    return d + "Z";
  }
  /** an edge-keeping smoothing (the JPEG's 8 × 8 blocks and noise out, edges kept): each pixel the mean of the pixels round it
   *  (r px) whose colour is within `tol` of its own -> a new rgba */
  function smoothKeep(rgba, w, h, r, tol) {
    const out = new Uint8ClampedArray(rgba.length), R = r == null ? 2 : r, T = tol == null ? 40 : tol;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, r0 = rgba[i], g0 = rgba[i + 1], b0 = rgba[i + 2]; let sr = 0, sg = 0, sb = 0, c = 0;
      for (let dy = -R; dy <= R; dy++) { const yy = y + dy; if (yy < 0 || yy >= h) continue; for (let dx = -R; dx <= R; dx++) { const xx = x + dx; if (xx < 0 || xx >= w) continue; const j = (yy * w + xx) * 4, a = rgba[j], b = rgba[j + 1], cc = rgba[j + 2]; if (Math.abs(a - r0) + Math.abs(b - g0) + Math.abs(cc - b0) <= T) { sr += a; sg += b; sb += cc; c++; } } }
      out[i] = sr / c; out[i + 1] = sg / c; out[i + 2] = sb / c; out[i + 3] = rgba[i + 3];
    }
    return out;
  }
  /** DETAILED trace: rgba (w × h) -> {svg, layers, shapes, families: {name: levels}}; o = {levels (total, 32 - 256), dropWhite (no
   *  white back), eps (ring simplifying), corner (°), minArea (px²), scale (svg units a pixel), width / height (the svg's), title} */
  function traceDetailed(rgba, w, h, o) {
    const opt = o || {}, k = opt.scale || 1, N = Math.max(16, Math.min(320, opt.levels || 160));
    // simplifying and the smallest speck kept follow the working size (a picture traced at 2× = 2× the pixels for the same detail)
    const eps = opt.eps == null ? 0.6 / k : opt.eps, minA = opt.minArea == null ? 2 / (k * k) : opt.minArea;
    const n = w * h, F = familiesOf(rgba, w, h), tot = F.count.reduce((a, b) => a + b, 0);
    const col = opt.denoise === false ? rgba : smoothKeep(rgba, w, h, Math.max(2, Math.round(2 / k)), 40);   // the JPEG blocks are 8 px: a window that reaches across one; the bands' colours; the families from the raw pixels
    const seq = new Int32Array(n).fill(-1), layers = [], fams = {};
    let base = 0;
    const lab = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) if (F.fam[i] >= 0) { const L = rgb2lab(col[i * 4], col[i * 4 + 1], col[i * 4 + 2]); lab[i * 3] = L[0]; lab[i * 3 + 1] = L[1]; lab[i * 3 + 2] = L[2]; }
    const order = [0, 1, 2, 3, 4].filter((f) => F.count[f] > 0).sort((a, b) => F.count[b] - F.count[a]);
    for (const f of order) {
      const idx = []; for (let i = 0; i < n; i++) if (F.fam[i] === f) idx.push(i);
      const K = Math.max(4, Math.min(idx.length, Math.round(N * idx.length / tot)));
      // k-means in Lab on a sample, seeded along the lightness (k-means++ would chase the rare colours)
      const R = rng(11 + f), step = Math.max(1, Math.floor(idx.length / 24000)), smp = [];
      for (let j = 0; j < idx.length; j += step) smp.push(idx[j]);
      const byL = smp.slice().sort((a, b) => lab[a * 3] - lab[b * 3]), C = [];
      for (let c = 0; c < K; c++) { const s0 = byL[Math.min(byL.length - 1, Math.floor((c + 0.5) * byL.length / K))]; C.push([lab[s0 * 3], lab[s0 * 3 + 1], lab[s0 * 3 + 2]]); }
      const near = (i) => { let bi = 0, bd = Infinity; for (let c = 0; c < C.length; c++) { const d = (lab[i * 3] - C[c][0]) ** 2 + (lab[i * 3 + 1] - C[c][1]) ** 2 + (lab[i * 3 + 2] - C[c][2]) ** 2; if (d < bd) { bd = d; bi = c; } } return bi; };
      for (let it = 0; it < 8; it++) {
        const acc = C.map(() => [0, 0, 0, 0]);
        for (const i of smp) { const a = acc[near(i)]; a[0] += lab[i * 3]; a[1] += lab[i * 3 + 1]; a[2] += lab[i * 3 + 2]; a[3]++; }
        acc.forEach((a, c) => { if (a[3]) C[c] = [a[0] / a[3], a[1] / a[3], a[2] / a[3]]; else { const s1 = smp[Math.floor(R() * smp.length)]; C[c] = [lab[s1 * 3], lab[s1 * 3 + 1], lab[s1 * 3 + 2]]; } });
      }
      const rk = C.map((_, c) => c).sort((a, b) => C[b][0] - C[a][0]), rankOf = new Int32Array(K); rk.forEach((c, r) => { rankOf[c] = r; });
      const sum = C.map(() => [0, 0, 0, 0]);
      for (const i of idx) { const c = near(i); seq[i] = base + rankOf[c]; const a = sum[c]; a[0] += col[i * 4]; a[1] += col[i * 4 + 1]; a[2] += col[i * 4 + 2]; a[3]++; }
      rk.forEach((c) => { const a = sum[c]; layers.push({ fam: f, end: base + K, color: a[3] ? hex([a[0] / a[3], a[1] / a[3], a[2] / a[3]]) : null }); });
      fams[FAMILIES[f]] = K; base += K;
    }
    // a family's shapes go under the LATER families only where those touch it (a couple of px): their shared edge has paint
    // under it (no seams), and a thin later shape elsewhere (a line) gets no fringe of this family's darkest colour
    const near = {}, RN = Math.max(2, Math.round(1.5 / k));
    order.forEach((f, p) => {
      const m = new Uint8Array(n); for (let i = 0; i < n; i++) if (F.fam[i] === f) m[i] = 1;
      const t = new Uint8Array(n), u = new Uint8Array(n);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let d = -RN; d <= RN && !v; d++) { const xx = x + d; if (xx >= 0 && xx < w && m[y * w + xx]) v = 1; } t[y * w + x] = v; }
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let d = -RN; d <= RN && !v; d++) { const yy = y + d; if (yy >= 0 && yy < h && t[yy * w + x]) v = 1; } u[y * w + x] = v; }
      const later = new Set(order.slice(p + 1));
      for (let i = 0; i < n; i++) if (!(u[i] && later.has(F.fam[i]))) u[i] = 0;
      near[f] = u;
    });
    const W = opt.width || Math.round(w * k), H = opt.height || Math.round(h * k), out = [];
    out.push('<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + " " + H + '">\n');
    if (opt.title) out.push("<title>" + String(opt.title).replace(/[<>&]/g, "") + "</title>\n");
    if (!opt.dropWhite) out.push('<rect id="paper" width="' + W + '" height="' + H + '" fill="#ffffff"/>\n');
    let shapes = 0, cur = -1;
    const f0 = new Float32Array(n), f1 = new Float32Array(n), fb = new Float32Array(n);
    for (let g = 0; g < layers.length; g++) {
      if (layers[g].fam !== cur) { if (cur >= 0) out.push("</g>\n"); cur = layers[g].fam; out.push('<g id="' + FAMILIES[cur] + '">\n'); }
      if (!layers[g].color) continue;
      const end = layers[g].end, nr = near[layers[g].fam];
      let any = 0; for (let i = 0; i < n; i++) { const v = (seq[i] >= g && seq[i] < end) || nr[i] ? 1 : 0; f0[i] = v; any += v; }
      if (any < minA) continue;
      // a light blur so the edges are curves, not pixel steps
      for (let y = 0; y < h; y++) { const r = y * w; for (let x = 0; x < w; x++) { const l = x > 0 ? f0[r + x - 1] : f0[r + x], q = x < w - 1 ? f0[r + x + 1] : f0[r + x]; fb[r + x] = (l + f0[r + x] + q) / 3; } }   // 3 × 3 box, in two passes
      for (let y = 0; y < h; y++) { const r = y * w, u = y > 0 ? r - w : r, d = y < h - 1 ? r + w : r; for (let x = 0; x < w; x++) f1[r + x] = (fb[u + x] + fb[r + x] + fb[d + x]) / 3; }
      const rings = LZf().isolines(f1, w, h, 0.5).filter((r) => r.closed).map((r) => LZf().rdp(r.pts.slice(0, -1), eps)).filter((r) => r.length >= 3 && Math.abs(ringArea(r)) >= minA);
      if (!rings.length) continue;
      out.push('<path fill="' + layers[g].color + '" fill-rule="evenodd" d="' + rings.map((r) => ringPath(r, k, opt.corner)).join("") + '"/>\n');
      shapes++;
    }
    if (cur >= 0) out.push("</g>\n");
    out.push("</svg>\n");
    return { svg: out.join(""), layers: layers.length, shapes, families: fams };
  }
  /** centreline trace: dark (or line-art) pixels -> single strokes {paths: [{pts, closed}], width (px)} */
  function traceCentre(rgba, w, h, o) {
    const opt = o || {}, t = opt.threshold == null ? 128 : opt.threshold, mask = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) mask[i] = rgba[i * 4 + 3] >= 128 && 0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2] < t ? 1 : 0;
    const dist = LZf().distance(mask, w, h), sk = LZf().thin(mask, w, h), ds = [];
    for (let i = 0; i < w * h; i++) if (sk[i]) ds.push(dist[i]);
    ds.sort((a, b) => a - b);
    const width = Math.max(1, (ds.length ? ds[Math.floor(ds.length / 4)] : 1) * 2 - 1);   // the thinner lines' width (a filled patch in the picture doesn't widen every stroke)
    // 3.108.0: each stroke its own width - the median distance along ITS skeleton (a thick line and a thin one stay so)
    const wOf = (pts) => { const v = []; for (const [x, y] of pts) { const i = Math.round(y) * w + Math.round(x); if (i >= 0 && i < w * h && dist[i]) v.push(dist[i]); } if (!v.length) return width; v.sort((a, b) => a - b); return Math.max(1, v[Math.floor(v.length / 2)] * 2 - 1); };
    const paths = LZf().skeletonPaths(sk, w, h, opt.minLen == null ? 4 : opt.minLen).map((p) => ({ pts: LZf().rdp(p.pts, opt.eps == null ? 0.8 : opt.eps), closed: !!p.closed, width: wOf(p.pts) })).filter((p) => p.pts.length >= 2);
    return { paths, width };
  }

  /* ===================== words -> a picture to trace (3.107.0) ===================== */
  const FLAT = "flat vector art, clean simple shapes, solid flat colours, crisp edges, centred on a plain white background";
  const NO = "photo, photograph, realistic, 3d render, gradient, shading, shadow, texture, noise, grain, blur, bokeh, text, words, letters, watermark, signature, frame, border";
  /** the kinds: the words added, what not to draw, and how it is traced */
  const KINDS = {
    logo: { label: "Logo", add: "a simple logo mark, " + FLAT + ", few colours", mode: "colour", colors: 6 },
    icon: { label: "Icon", add: "a flat icon, bold simple shapes, " + FLAT + ", 3 or 4 colours", mode: "colour", colors: 5 },
    illustration: { label: "Illustration", add: "a flat vector illustration, bold shapes, limited colour palette, " + FLAT, mode: "colour", colors: 12 },
    line: { label: "Line drawing", add: "clean black line art drawing, uniform line weight, black lines only on a plain white background, no fill, no shading", mode: "centre", no: "colour, colours, grey, fill, solid areas" },
    silhouette: { label: "Silhouette", add: "a solid black silhouette on a plain white background, one flat black shape, no details inside", mode: "outline", no: "colour, colours, grey, outline only, line art" },
  };
  /** the picture sizes (a multiple of 16, about a megapixel) */
  const SHAPES = { square: [1024, 1024], wide: [1216, 832], tall: [832, 1216] };
  /** the words for the image model: (what the user typed, kind) -> {prompt, negative, mode, colors} */
  function wordsPrompt(text, kind) {
    const K = KINDS[kind] || KINDS.logo, t = String(text || "").replace(/\s+/g, " ").trim().replace(/[.,;\s]+$/, "");
    if (!t) return null;
    return { prompt: t + ". " + K.add[0].toUpperCase() + K.add.slice(1) + ".", negative: NO + (K.no ? ", " + K.no : ""), mode: K.mode, colors: K.colors || 0 };
  }
  /** where a picture (sw × sh) goes on a page (dw × dh): fitted inside `fill` of it (0.8), centred -> {x, y, s};
   *  n pictures side by side: i = which one */
  function placeOn(sw, sh, dw, dh, fill, i, n) {
    const f = fill == null ? 0.8 : fill, N = Math.max(1, n || 1), I = Math.max(0, i || 0), cw = dw / N;
    const s = Math.min(cw * f / sw, dh * f / sh);
    return { x: cw * I + (cw - sw * s) / 2, y: (dh - sh * s) / 2, s };
  }

  /* ================================ the editor ================================ */
  function install(E) {
    const { S, D, doc, win, say, store } = E, Q = root.PCPath;
    if (!E.ui || !E.ui.addCmd || !doc || !Q) return;
    async function lineArtOf(canvas) {
      const api = E.api; if (!api || !api.preprocess) throw new Error("ComfyUI is not connected");
      const blob = await new Promise((ok) => canvas.toBlob(ok, "image/png")), url = await api.preprocess(blob, "lineart", say);
      if (!url) throw new Error("the line-art preprocessor gave nothing back (is ComfyUI running, with the ControlNet preprocessors?)");
      const im = new root.Image(); im.src = url; await im.decode();
      const c = doc.createElement("canvas"); c.width = canvas.width; c.height = canvas.height; const g = c.getContext("2d"); g.drawImage(im, 0, 0, c.width, c.height);
      const d = g.getImageData(0, 0, c.width, c.height); for (let i = 0; i < d.data.length; i += 4) { const v = 255 - Math.max(d.data[i], d.data[i + 1], d.data[i + 2]); d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }   // white lines on black -> dark lines on white
      g.putImageData(d, 0, 0); return c;
    }
    /** trace the picked picture (or the visible picture): o = {mode colour | outline | centre, colors, smooth 0..100, detail, dropWhite, lineart, hide}
     *  3.107.0: o.source = a canvas to trace instead, o.place = {x, y, s} (its pixels -> the page), o.name = the group's name,
     *  o.under = a layer put under the group in the same undo step */
    async function trace(o) {
      if (!S.w) return say("open a picture first");
      const L0 = o.source ? null : E.layer(), fromLayer = L0 && (L0.type === "pixel" || L0.type === "smart") && L0.canvas;
      let src = o.source || (fromLayer ? L0.canvas : E.flatten());
      const pl = o.place || { x: 0, y: 0, s: 1 };
      if (o.mode === "detailed") return traceSvg(o, src, fromLayer ? L0 : null);   // 3.319.0
      const run = async () => {
        if (o.lineart) { try { src = await lineArtOf(src); E.trace.lastError = ""; } catch (e) { E.trace.lastError = e.message; say("✎ line art: " + e.message + " - tracing the picture as it is"); } }
        const k = Math.min(1, 700 / Math.max(src.width, src.height)), w = Math.max(1, Math.round(src.width * k)), h = Math.max(1, Math.round(src.height * k));
        const c = doc.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.drawImage(src, 0, 0, w, h);
        const rgba = g.getImageData(0, 0, w, h).data, sm = Math.max(0, Math.min(100, o.smooth == null ? 50 : +o.smooth)), up = 1 / k;
        const eps = 0.4 + sm / 100 * 1.6, corner = 30 + sm * 0.9, scale = (p) => p.map(([x, y]) => [x * up * pl.s + pl.x, y * up * pl.s + pl.y]);
        const layers = [];
        if (o.mode === "centre") {
          const r = traceCentre(rgba, w, h, { eps, minLen: 2 + Math.round((o.detail || 2) * 2) });
          if (!r.paths.length) return [];
          // 3.108.0: strokes grouped by their own width (within 20 %) - one shape layer a width, thickest first
          const groups = [];
          for (const p of r.paths.slice().sort((a, b) => b.width - a.width)) { const g = groups.find((q) => Math.abs(q.w - p.width) <= Math.max(1, q.w * 0.2)); if (g) g.ps.push(p); else groups.push({ w: p.width, ps: [p] }); }
          for (const gq of groups) {
            const sw = Math.round(gq.w * up * pl.s * 10) / 10, L = E.makeLayer("Centreline " + sw + " px", S.w, S.h, "shape");
            L.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "path", path: { subs: gq.ps.map((p) => { const s = Q.fromPolygon(scale(p.pts), p.closed, 0.5, corner); s.op = "add"; return s; }) }, fillOn: false, strokeOn: true, stroke: "#000000", strokeW: sw });
            Q.syncShape(L.shape); D.rasterize(L); layers.push(L);
          }
        } else {
          const res = traceColour(rgba, w, h, { mode: o.mode, colors: o.colors, eps, minArea: Math.max(1, (o.detail || 2) ** 2), dropWhite: !!o.dropWhite, blur: sm > 30 ? 1 : 0 });
          for (const part of res) {
            const L = E.makeLayer((o.mode === "outline" ? "Outline " : "Colour ") + part.color, S.w, S.h, "shape");
            L.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "path", path: { subs: part.rings.map((r) => { const s = Q.fromPolygon(scale(r.pts), true, 0.5, corner); s.op = "add"; return s; }) }, fill: part.color, fillOn: true, strokeOn: false });
            Q.syncShape(L.shape); D.rasterize(L); layers.push(L);
          }
        }
        return layers;
      };
      const B = win.H3Busy, layers = await (B && B.heavy ? B.heavy("Tracing the picture", run) : run());
      if (!layers || !layers.length) return say("nothing to trace there (an empty picture, or everything left out)"), null;
      let G;
      E.structOp("trace picture", () => {
        const at = fromLayer ? S.layers.indexOf(L0) + 1 : S.layers.length;
        if (o.under) S.layers.splice(at, 0, o.under);
        S.layers.splice(at + (o.under ? 1 : 0), 0, ...layers.slice().reverse());   // the biggest colour at the back
        G = E.makeLayer(o.name || "Traced " + (fromLayer ? L0.name : "picture"), S.w, S.h, "group"); S.layers = D.group(S.layers, layers.map((x) => x.id), G);
        if (o.hide && fromLayer) L0.visible = false;
        S.active = S.layers.indexOf(G);
      });
      E.renderLayersPanel && E.renderLayersPanel();
      const nodes = layers.reduce((t, L) => t + L.shape.path.subs.reduce((a, s) => a + s.pts.length, 0), 0);
      say(`traced: ${layers.length} shape layer(s), ${nodes} nodes - edit them like any vector (the Shape tool, fills, outlines)`);
      return G;
    }
    /** 3.319.0: DETAILED - the picture as a standalone .svg + a layer showing it; o = {levels, dropWhite, hide, file}. 3.460.0: the .svg is kept
     *  in the project's dtp folder (Gallery ▸ Documents) - downloaded only if the project will not take it */
    async function traceSvg(o, src, L0) {
      // 3.460.0: named after its layer - or, for the Background / an earlier trace's layer, after the picture itself (a Gallery / Assets
      // picture traced from its right-click opens as its own document)
      const lname = L0 && L0.name && !/^(Background|SVG: .*)$/.test(L0.name) ? L0.name : "";
      const name = String(o.file || lname || S.name || (E.docName ? E.docName() : "") || "picture").replace(/\.[a-z0-9]+$/i, "").replace(/[^\p{L}\p{N} ._-]+/gu, "_").trim() || "picture";
      const run = async () => {
        // the working size: ~1600 px on the long side (a small picture traced at 2× - its thin lines survive the edge smoothing)
        const up = Math.min(3, 1600 / Math.max(src.width, src.height)), w = Math.max(1, Math.round(src.width * up)), h = Math.max(1, Math.round(src.height * up));
        const c = doc.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(src, 0, 0, w, h);
        await new Promise((ok) => win.setTimeout(ok, 30));                      // the busy pill shows before the work starts
        return traceDetailed(g.getImageData(0, 0, w, h).data, w, h, { levels: o.levels || 200, dropWhite: !!o.dropWhite, scale: src.width / w, width: src.width, height: src.height, title: name });
      };
      const B = win.H3Busy, r = await (B && B.heavy ? B.heavy("Tracing the picture as an SVG", run) : run());
      if (!r || !r.shapes) return say("nothing to trace there (an empty picture, or everything left out)"), null;
      E.trace.lastSvg = r.svg; E.trace.lastFile = name + " traced.svg";
      const blob = new Blob([r.svg], { type: "image/svg+xml" });
      // 3.460.0: kept in the PROJECT (its dtp folder - Gallery ▸ Documents, Assets ▸ Docs; a name of its own, never over an earlier
      // trace); only when the project will not take it, downloaded as before
      let where = "";
      try {
        const sr = await win.fetch("/api/dtp/save?unique=1&name=" + encodeURIComponent(E.trace.lastFile), { method: "POST", headers: { "Content-Type": "image/svg+xml" }, body: r.svg });
        const sj = await sr.json().catch(() => ({})); if (!sr.ok) throw new Error(sj.error || "HTTP " + sr.status);
        E.trace.lastFile = sj.name; E.trace.lastSaved = { folder: "dtp", name: sj.name }; where = "in the project - Gallery ▸ Documents";
        try { if (typeof win.refreshAssetDocs === "function") win.refreshAssetDocs(true); } catch (e) { /* the lists catch up */ }
      } catch (e) {
        E.trace.lastSaved = null; where = "your downloads (the project did not take it: " + (e.message || e) + ")";
        const a = doc.createElement("a"); a.href = URL.createObjectURL(blob); a.download = E.trace.lastFile; doc.body.appendChild(a); a.click(); win.setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
      }
      // the result as a layer over the picture (hundreds of shapes are too many to be editable layers - the .svg is the vector file)
      const im = new root.Image(), url = URL.createObjectURL(blob);
      await new Promise((ok) => { im.onload = ok; im.onerror = ok; im.src = url; });
      let L;
      E.structOp("trace picture as svg", () => {
        L = E.makeLayer("SVG: " + name, S.w, S.h, "pixel");
        try { L.canvas.getContext("2d").drawImage(im, 0, 0, src.width, src.height); } catch (e) { /* drawn empty - the file is still saved */ }
        const at = L0 ? S.layers.indexOf(L0) + 1 : S.layers.length; S.layers.splice(at, 0, L);
        if (o.hide && L0) L0.visible = false;
        S.active = S.layers.indexOf(L);
      });
      URL.revokeObjectURL(url);
      E.renderLayersPanel && E.renderLayersPanel();
      say(`traced as SVG: ${r.shapes} shapes in ${Object.keys(r.families).length} colour families - saved "${E.trace.lastFile}" (${where}); the layer "${L.name}" shows it`);
      return L;
    }
    function dialog(pre) {
      if (!S.w) return say("open a picture first");
      const old = doc.getElementById("pcTraceDlg"); if (old) old.remove();
      const v = Object.assign({ mode: "colour", colors: 8, smooth: 50, detail: 2, dropWhite: true, lineart: false, hide: true, levels: 200 }, store.get("trace", {}), pre && pre.mode ? { mode: pre.mode } : {});
      const d = doc.createElement("div"); d.id = "pcTraceDlg"; d.className = "pcdlg";
      d.style.cssText = "position:fixed;left:50%;top:20%;transform:translateX(-50%);z-index:9000;background:var(--pc-panel,#222);color:var(--pc-text,#eee);border:1px solid var(--pc-line,#444);border-radius:6px;padding:12px 14px;min-width:340px;font-size:12px;box-shadow:0 8px 30px rgba(0,0,0,.5)";
      const L0 = E.layer(), src = L0 && (L0.type === "pixel" || L0.type === "smart") ? `the layer “${L0.name}”` : "the visible picture";
      d.innerHTML = `<div style="font-weight:600;margin-bottom:8px">Trace picture - ${src.replace(/[<>&"]/g, "")}</div>
        <div class="kxrow"><span style="width:76px">Trace as</span><select id="trMode"><option value="colour">Colour - filled shapes</option><option value="outline">Outline - black &amp; white</option><option value="detailed">Detailed - gradients, photos (an .svg file)</option><option value="centre">Centreline - line art strokes</option></select></div>
        <div class="kxrow" id="trColRow"><span style="width:76px">Colours</span><input type="number" id="trColors" min="2" max="32" value="${v.colors}" style="width:56px"></div>
        <div class="kxrow" id="trLevRow" title="How many colour steps paint the gradients - more = smoother, a bigger file"><span style="width:76px">Levels</span><select id="trLevels"><option value="96">96 - small file</option><option value="160">160</option><option value="200">200 - recommended</option><option value="256">256 - smoothest</option></select></div>
        <div class="kxrow" id="trSmRow"><span style="width:76px">Smoothing</span><input type="range" id="trSmooth" min="0" max="100" value="${v.smooth}" style="flex:1"></div>
        <div class="kxrow" id="trDetRow"><span style="width:76px" title="The smallest speck kept (px)">Detail</span><input type="range" id="trDetail" min="1" max="10" value="${v.detail}" style="flex:1" title="Left = every speck, right = only the bigger parts"></div>
        <label class="kxrow" id="trWhiteRow"><input type="checkbox" id="trWhite"${v.dropWhite ? " checked" : ""}> Leave out the white background</label>
        <label class="kxrow" id="trLaRow" title="ComfyUI's ControlNet line-art preprocessor turns a photo into clean line art first (when ComfyUI is running)"><input type="checkbox" id="trLineart"${v.lineart ? " checked" : ""}> ✎ ControlNet line art first</label>
        <label class="kxrow"><input type="checkbox" id="trHide"${v.hide ? " checked" : ""}> Hide the picture layer after</label>
        <div class="kxrow" style="justify-content:flex-end;gap:6px"><button class="ghost" id="trCancel">Cancel</button><button id="trGo">Trace</button></div>`;
      doc.body.appendChild(d);
      const $ = (id) => doc.getElementById(id);
      $("trMode").value = v.mode; $("trColors").addEventListener("keydown", (e) => e.stopPropagation());
      $("trLevels").value = String([96, 160, 200, 256].includes(+v.levels) ? v.levels : 200);
      const show = () => { const m = $("trMode").value, D_ = m === "detailed"; $("trColRow").style.display = m === "colour" ? "" : "none"; $("trWhiteRow").style.display = m === "colour" || D_ ? "" : "none";
        $("trLevRow").style.display = D_ ? "" : "none"; $("trSmRow").style.display = $("trDetRow").style.display = $("trLaRow").style.display = D_ ? "none" : ""; $("trGo").textContent = D_ ? "Trace + save .svg" : "Trace"; };
      $("trMode").onchange = show; show();
      $("trCancel").onclick = () => d.remove();
      $("trGo").onclick = async () => {
        const o = { mode: $("trMode").value, colors: Math.max(2, Math.min(32, +$("trColors").value || 8)), smooth: +$("trSmooth").value, detail: +$("trDetail").value, dropWhite: $("trWhite").checked, lineart: $("trLineart").checked, hide: $("trHide").checked };
        o.levels = +$("trLevels").value || 200;
        store.set("trace", o); d.remove(); await trace(o);
      };
      return d;
    }
    /* ---- 3.107.0 ✨ Vector From Words */
    const sleep = (ms) => new Promise((ok) => win.setTimeout(ok, ms));
    const styleSel = () => doc.getElementById("styleSel");
    let stopIt = false;
    /** one picture job from the words -> [url …] (its outputs); the busy pill follows the job */
    async function draw(text, o) {
      const P = wordsPrompt(text, o.kind); if (!P) throw new Error("write what to draw first");
      const st = o.style || (styleSel() || {}).value || ""; if (!st) throw new Error("pick an image style in the prompt docker first (Settings ▸ Image makes more)");
      const [w, h] = SHAPES[o.shape] || SHAPES.square, n = Math.max(1, Math.min(4, +o.count || 1));
      if (win.H3PodRoute && win.H3PodRoute.ready && !(await win.H3PodRoute.ready("image", st))) throw new Error("ComfyUI is not running and could not be started - Settings ▸ ComfyUI");
      const r = await win.fetch("/api/genimage", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt: P.prompt, negative: P.negative, style_id: st, batch: n, width: w, height: h }) });
      const j = await r.json().catch(() => ({})); if (!r.ok || j.error) throw new Error(j.error || "HTTP " + r.status);
      const id = j.id || (j.jobs && j.jobs[0] && j.jobs[0].id); if (!id) throw new Error("no job came back");
      const B = win.H3Busy; if (B && B.jobWait) B.jobWait(id);
      try {
        stopIt = false;
        for (;;) {
          await sleep(1500);
          if (stopIt) { win.fetch("/api/jobs/" + encodeURIComponent(id) + "/cancel", { method: "POST" }).catch(() => {}); throw new Error("stopped"); }
          const jj = await (await win.fetch("/api/jobs/" + encodeURIComponent(id))).json();
          if (B && B.jobTick) B.jobTick(id, jj);
          if (jj.status === "done") { const outs = (jj.outputs && jj.outputs.length ? jj.outputs : [jj.output]).filter(Boolean); if (!outs.length) throw new Error("the job gave no picture"); return outs.map((x) => "/outputs/" + String(x).split("/").map(encodeURIComponent).join("/")); }
          if (/^(error|failed|cancelled|canceled)$/.test(jj.status)) throw new Error(jj.error || "the picture " + jj.status + " - see the job log");
        }
      } finally { if (B && B.jobEnd) B.jobEnd(id); }
    }
    const loadImg = (url) => new Promise((ok, no) => { const im = new root.Image(); im.onload = () => ok(im); im.onerror = () => no(new Error("the picture did not load")); im.src = url; });
    /** trace drawn pictures onto the page (side by side when several): urls, o = the dialog's settings -> [group …] */
    async function traceDrawn(urls, text, o) {
      const P = wordsPrompt(text, o.kind), ims = [];
      for (const u of urls) ims.push(await loadImg(u));
      if (!S.w) { const a = ims[0], W = (a.naturalWidth || a.width) * ims.length, H = a.naturalHeight || a.height; E.openDoc(W, H, ("✨ " + text).slice(0, 60), (g) => { g.fillStyle = "#fff"; g.fillRect(0, 0, W, H); }); }
      const out = [];
      for (let i = 0; i < ims.length; i++) {
        const im = ims[i], c = doc.createElement("canvas"); c.width = im.naturalWidth || im.width; c.height = im.naturalHeight || im.height; c.getContext("2d").drawImage(im, 0, 0);
        const place = placeOn(c.width, c.height, S.w, S.h, S.layers.length > 1 || ims.length > 1 ? 0.8 : 1, i, ims.length);
        let under = null;
        if (o.keep) { under = E.makeLayer("✨ picture: " + text.slice(0, 40), S.w, S.h, "pixel"); under.canvas.getContext("2d").drawImage(c, place.x, place.y, c.width * place.s, c.height * place.s); under.visible = false; }
        const G = await trace({ source: c, place, under, name: ("✨ " + text).slice(0, 60), mode: P.mode, colors: o.colors || P.colors, smooth: o.smooth == null ? 60 : o.smooth, detail: o.detail || 3, dropWhite: true });
        if (G) out.push(G);
      }
      return out;
    }
    /** words -> vector shapes: o = {text, kind, colors, shape, count, keep, style, pick (several: the url(s) to trace; else all)} */
    async function fromWords(o) {
      const text = String(o.text || "").trim(); if (!text) return say("write what to draw first"), null;
      say("✨ drawing “" + text.slice(0, 50) + "”…");
      let urls;
      try { urls = await draw(text, o); } catch (e) { E.trace.lastError = e.message; say("✨ " + e.message); return null; }
      E.trace.lastUrls = urls;
      if (urls.length > 1 && o.pickFn) { const pick = await o.pickFn(urls); if (!pick || !pick.length) return []; urls = pick; }
      return traceDrawn(urls, text, o);
    }
    function wordsDialog() {
      const old = doc.getElementById("pcT2VDlg"); if (old) old.remove();
      const v = Object.assign({ text: "", kind: "logo", colors: 0, shape: "square", count: 1, keep: true }, store.get("t2v", {}));
      const d = doc.createElement("div"); d.id = "pcT2VDlg"; d.className = "pcdlg";
      d.style.cssText = "position:fixed;left:50%;top:14%;transform:translateX(-50%);z-index:9000;background:var(--pc-panel,#222);color:var(--pc-text,#eee);border:1px solid var(--pc-line,#444);border-radius:6px;padding:12px 14px;width:470px;font-size:12px;box-shadow:0 8px 30px rgba(0,0,0,.5)";
      const sel = styleSel(), stName = sel && sel.selectedIndex >= 0 && sel.options[sel.selectedIndex] ? sel.options[sel.selectedIndex].text : "";
      const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
      d.innerHTML = `<div style="font-weight:600;margin-bottom:8px">✨ Vector from words</div>
        <textarea id="t2vText" rows="3" style="width:100%;box-sizing:border-box;resize:vertical" placeholder="What to draw - e.g. a fox head for a coffee shop">${esc(v.text)}</textarea>
        <div class="kxrow"><span style="width:70px">Kind</span><select id="t2vKind" style="width:130px">${Object.entries(KINDS).map(([k, K]) => `<option value="${k}">${K.label}</option>`).join("")}</select>
          <span style="margin-left:10px" id="t2vColLbl">Colours</span><input type="number" id="t2vColors" min="2" max="24" value="${v.colors || ""}" placeholder="auto" style="width:64px" title="How many colours the trace keeps (empty = the kind's own)"></div>
        <div class="kxrow"><span style="width:70px">Shape</span><select id="t2vShape" style="width:130px"><option value="square">Square</option><option value="wide">Wide</option><option value="tall">Tall</option></select>
          <span style="margin-left:10px">How many</span><select id="t2vCount" style="width:56px"><option>1</option><option>2</option><option>3</option><option>4</option></select></div>
        <label class="kxrow"><input type="checkbox" id="t2vKeep"${v.keep ? " checked" : ""}> Keep the picture (hidden, under the shapes)</label>
        <div class="kxrow" style="opacity:.75" title="The prompt docker's image style draws it (change it there)">🎨 Drawn with: ${esc(stName || "(no image style picked in the prompt docker)")}</div>
        <div id="t2vPicks" style="display:none;gap:6px;flex-wrap:wrap;margin:6px 0"></div>
        <div id="t2vStat" style="min-height:16px;opacity:.85"></div>
        <div class="kxrow" style="justify-content:flex-end;gap:6px"><button class="ghost" id="t2vCancel">Close</button><button id="t2vGo">✨ Draw &amp; trace</button></div>`;
      doc.body.appendChild(d);
      const $ = (id) => doc.getElementById(id), stat = (t) => { $("t2vStat").textContent = t; };
      $("t2vKind").value = KINDS[v.kind] ? v.kind : "logo"; $("t2vShape").value = SHAPES[v.shape] ? v.shape : "square"; $("t2vCount").value = String(v.count || 1);
      for (const id of ["t2vText", "t2vColors"]) $(id).addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) $("t2vGo").click(); });
      const show = () => { const c = KINDS[$("t2vKind").value].mode === "colour"; $("t2vColors").style.display = c ? "" : "none"; $("t2vColLbl").style.display = c ? "" : "none"; };
      $("t2vKind").onchange = show; show();
      let running = false;
      $("t2vCancel").onclick = () => { if (running) { stopIt = true; stat("stopping…"); } else d.remove(); };
      /** several pictures: thumbnails - click = trace that one, ▦ All = every one side by side */
      const pickFn = (urls) => new Promise((ok) => {
        const box = $("t2vPicks"); box.style.display = "flex";
        box.innerHTML = urls.map((u, i) => `<button class="ghost t2vPick" data-i="${i}" title="Trace this one" style="padding:2px"><img src="${esc(u)}" style="width:86px;height:86px;object-fit:contain;background:#fff;display:block"></button>`).join("") + `<button class="ghost" id="t2vAll" title="Trace every one, side by side">▦ All</button>`;
        stat("pick the one to trace");
        box.querySelectorAll(".t2vPick").forEach((b) => { b.onclick = () => { box.style.display = "none"; ok([urls[+b.dataset.i]]); }; });
        $("t2vAll").onclick = () => { box.style.display = "none"; ok(urls); };
      });
      $("t2vGo").onclick = async () => {
        if (running) return;
        const o = { text: $("t2vText").value.trim(), kind: $("t2vKind").value, colors: +$("t2vColors").value || 0, shape: $("t2vShape").value, count: +$("t2vCount").value || 1, keep: $("t2vKeep").checked };
        if (!o.text) return stat("write what to draw first");
        store.set("t2v", o); running = true; $("t2vGo").disabled = true; $("t2vCancel").textContent = "Stop"; stat("✨ the image model is drawing it…"); E.trace.lastError = "";
        const got = await fromWords(Object.assign({ pickFn: async (urls) => { running = false; $("t2vCancel").textContent = "Close"; return pickFn(urls); } }, o));
        running = false; $("t2vGo").disabled = false; $("t2vCancel").textContent = "Close";
        if (got && got.length) d.remove(); else stat(E.trace.lastError ? "✨ " + E.trace.lastError : "nothing traced");
      };
      $("t2vText").focus();
      return d;
    }
    E.ui.addCmd("layer.trace", "Trace Picture…", "", () => dialog(), { enabled: () => !!S.w });
    E.ui.addCmd("file.tracesvg", "Save as SVG (traced)…", "", () => dialog({ mode: "detailed" }), { enabled: () => !!S.w });   // 3.319.0
    E.ui.addCmd("layer.tracewords", "✨ Vector From Words…", "", wordsDialog);
    const M = E.ui.MENUS.find(([x]) => x === "Layer"); if (M) M[1].push("layer.trace", "layer.tracewords");
    const MF = E.ui.MENUS.find(([x]) => x === "File"); if (MF) { const i = MF[1].indexOf("file.download"); MF[1].splice(i >= 0 ? i + 1 : MF[1].length, 0, "file.tracesvg"); }   // 3.319.0
    E.trace = { trace, traceSvg, dialog, fromWords, wordsDialog, draw, traceDrawn, lastError: "", lastUrls: [] };
  }

  const api = { kmeans, prune, labelsOf, fieldOf, ringArea, orient, traceColour, traceCentre, rgb2lab, familiesOf, ringPath, traceDetailed, smoothKeep, FAMILIES, wordsPrompt, KINDS, SHAPES, placeOn, install };
  if (isNode) module.exports = api;
  if (root && root.document) root.PCTrace = api;
})(typeof window !== "undefined" ? window : globalThis);
