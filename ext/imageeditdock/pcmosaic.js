/* pcmosaic.js — 🧩 PHOTO MOSAIC (3.18.0), window.PCMosaic (E.mosaic once installed).
 *
 * Tim (verbatim): "is is possible to use a picture/photo and a folder and its sub folders to automatically make a photo mosaic
 * of the reference picture from hundreds of pictures? in image-editor?"
 *
 *   Image ▸ 🧩 Photo Mosaic…   the picture as you see it (or the active layer) is cut into a grid; every cell is filled with the
 *                              picture from your folder whose colours - laid out 3 x 3, so a dark-top / light-bottom cell gets a
 *                              picture that is dark at the top too - match it best.
 *     📁 Choose a folder…      a folder AND every folder inside it (the browser's folder picker; nothing is uploaded - the
 *                              pictures are read here, each cut to a 128-px square); ＋ Add pictures… for single files; the
 *                              pictures stay loaded while the editor is open (Keep the ones loaded = add another folder to them)
 *     Tiles across, Tile shape (square / 4:3 / 3:4), Don't repeat a picture within N tiles, Use each picture at most N times,
 *     Colour-match the tiles % (each picture's colours shifted toward its tile's, its detail kept), Blend the original over it %, Gap (px + colour), Make it: a new layer here, or a new picture 2× / 3× / 4× / 6× bigger
 *     (a mosaic shows its pictures best big; the longest side is kept to 12000 px).
 * One undo for a layer; a new picture opens as its own document.
 * 3.330.0 🧩 PIECES (release 3 of claude/PROPOSAL-PUZZLE.md - Tim: "when user chooses a photo mosaic add an option to make the photos
 *   into puzzle pieces" ... "so we could even have a broken tile mosaic"): Pieces = None (plain tiles) | 🧩 Classic | ▣ Square knobs |
 *   〰 Wonky | 💔 Broken tiles - the jigsaw engine (pcpuzzle.js) cut over the mosaic's own grid; each matched picture covers its WHOLE
 *   piece (the knobs reach past its cell - "cropped a knob larger") and is clipped to it; Knob %, Depth % + Fillet px shade each piece
 *   (worked out piece by piece - pieceRelief - so a 12000-px mosaic stays light), Gap = the cut line between the pieces.
 * 3.575.0 🎬 Save a film of it being made (length, shape): pcmosaicfilm.js.
 * Pure (Node: scripts/test-31800.js, test-ie333000.js): isPicture, lab, feature, grid, cropOf, coverCrop, match, clean, outSize.
 */
(function (root) {
  "use strict";
  /* ================================ pure ================================ */
  const PIC = /\.(jpe?g|jfif|png|webp|gif|bmp|avif)$/i;
  const isPicture = (name) => PIC.test(String(name || ""));
  const N = 3;                                              // the 3 x 3 colour layout of a cell / a tile
  const SHAPES = { square: 1, landscape: 4 / 3, portrait: 3 / 4 };
  const DEF = { across: 60, shape: "square", noRepeat: 3, maxUse: 0, tint: 30, blend: 10, gap: 0, gapColor: "#000000", out: "layer", scale: 3, source: "doc", keep: false, cut: "none", knob: 22, depth: 40, fillet: 4, film: false, filmSecs: 20, filmShape: "wide" };
  const CUTS = { none: "None - plain tiles", classic: "🧩 Classic", square: "▣ Square knobs", wonky: "〰 Wonky", broken: "💔 Broken tiles" };   // 3.330.0
  const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
  function clean(o) {
    o = o || {};
    return { across: Math.round(num(o.across, 4, 400, DEF.across)), shape: SHAPES[o.shape] ? o.shape : "square", noRepeat: Math.round(num(o.noRepeat, 0, 12, DEF.noRepeat)),
      maxUse: Math.round(num(o.maxUse, 0, 10000, 0)), tint: num(o.tint, 0, 100, DEF.tint), blend: num(o.blend, 0, 80, DEF.blend), gap: num(o.gap, 0, 20, 0),
      gapColor: /^#[0-9a-f]{6}$/i.test(String(o.gapColor || "")) ? String(o.gapColor).toLowerCase() : DEF.gapColor,
      out: o.out === "doc" ? "doc" : "layer", scale: [2, 3, 4, 6].includes(+o.scale) ? +o.scale : DEF.scale, source: o.source === "layer" ? "layer" : "doc", keep: !!o.keep,
      cut: CUTS[o.cut] ? o.cut : "none", knob: num(o.knob, 5, 40, DEF.knob), depth: num(o.depth, 0, 100, DEF.depth), fillet: num(o.fillet, 0, 40, DEF.fillet),   // 3.330.0: 🧩 pieces
      film: !!o.film, filmSecs: Math.round(num(o.filmSecs, 6, 120, DEF.filmSecs)), filmShape: ["wide", "square", "tall"].includes(o.filmShape) ? o.filmShape : "wide" };   // 3.575.0: 🎬 a film of it being made (pcmosaicfilm.js)
  }
  /** sRGB 0-255 -> CIE Lab (D65) - distances in Lab are what the eye sees as "the same colour" */
  function lab(r, g, b) {
    const f = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    const R = f(r), G = f(g), B = f(b);
    const x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047, y = R * 0.2126 + G * 0.7152 + B * 0.0722, z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
    const h = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const fx = h(x), fy = h(y), fz = h(z);
    return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
  }
  /** the mean Lab colour of each of the n x n parts of the area (x, y, w, h) of RGBA data W wide -> Float32Array(3 n n).
   *  Transparent pixels count as white (a cut-out layer's empty parts get light pictures). step: read every step-th pixel. */
  function feature(data, W, x, y, w, h, n, step) {
    n = n || N; step = Math.max(1, step || 1);
    const out = new Float32Array(3 * n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x0 = Math.floor(x + (i * w) / n), x1 = Math.max(x0 + 1, Math.floor(x + ((i + 1) * w) / n));
      const y0 = Math.floor(y + (j * h) / n), y1 = Math.max(y0 + 1, Math.floor(y + ((j + 1) * h) / n));
      let r = 0, g = 0, b = 0, c = 0;
      for (let yy = y0; yy < y1; yy += step) for (let xx = x0; xx < x1; xx += step) {
        const k = (yy * W + xx) * 4, a = data[k + 3] / 255;
        r += data[k] * a + 255 * (1 - a); g += data[k + 1] * a + 255 * (1 - a); b += data[k + 2] * a + 255 * (1 - a); c++;
      }
      const L = lab(r / Math.max(1, c), g / Math.max(1, c), b / Math.max(1, c)), o = (j * n + i) * 3;
      out[o] = L[0]; out[o + 1] = L[1]; out[o + 2] = L[2];
    }
    return out;
  }
  /** the mean RGB of an area (transparent = white) */
  function meanRGB(data, W, x, y, w, h, step) {
    step = Math.max(1, step || 1); let r = 0, g = 0, b = 0, c = 0;
    const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.max(x0 + 1, Math.floor(x + w)), y1 = Math.max(y0 + 1, Math.floor(y + h));
    for (let yy = y0; yy < y1; yy += step) for (let xx = x0; xx < x1; xx += step) { const k = (yy * W + xx) * 4, a = data[k + 3] / 255; r += data[k] * a + 255 * (1 - a); g += data[k + 1] * a + 255 * (1 - a); b += data[k + 2] * a + 255 * (1 - a); c++; }
    return [r / Math.max(1, c), g / Math.max(1, c), b / Math.max(1, c)];
  }
  /** Colour-match: how much to add to each channel of a tile (mean `tile`) so it moves `pct` % of the way to the cell's
   *  colour (mean `cell`) - an even shift keeps the picture's own detail */
  const shiftOf = (tile, cell, pct) => [0, 1, 2].map((i) => (cell[i] - tile[i]) * (pct / 100));
  /** the grid over a W x H picture: `across` tiles of the shape's width / height ratio -> {cols, rows, cw, ch} (cw / ch
   *  stretch a little so the tiles cover the picture exactly) */
  function grid(W, H, across, shape) {
    const ar = SHAPES[shape] || 1, cols = Math.max(1, Math.round(across)), cw = W / cols;
    const rows = Math.max(1, Math.round(H / (cw / ar)));
    return { cols, rows, cw, ch: H / rows };
  }
  /** the middle part of a square tile (side s) that has the tile shape's ratio -> {x, y, w, h} */
  function cropOf(s, shape) {
    const ar = SHAPES[shape] || 1;
    return ar >= 1 ? { x: 0, y: (s - s / ar) / 2, w: s, h: s / ar } : { x: (s - s * ar) / 2, y: 0, w: s * ar, h: s };
  }
  /** 3.330.0: the middle part of a square tile (side s) with a w x h box's shape - the picture covering a whole puzzle piece */
  function coverCrop(s, w, h) {
    const ar = w / Math.max(1e-9, h);
    return ar >= 1 ? { x: 0, y: (s - s / ar) / 2, w: s, h: s / ar } : { x: (s - s * ar) / 2, y: 0, w: s * ar, h: s };
  }
  function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  /** pick a tile for every cell: cells [Float32Array] (row by row, cols wide), tiles [Float32Array] -> {pick: Int32Array, used:
   *  counts, relaxed: cells where the rules had to give} - the cells are visited in a shuffled order so the best pictures do not
   *  all go to the top; a picture is not used again within noRepeat tiles (up / down / across) nor more than maxUse times */
  function match(cells, tiles, cols, o) {
    o = o || {};
    const n = cells.length, T = tiles.length, pick = new Int32Array(n).fill(-1), used = new Int32Array(T);
    const r = Math.max(0, o.noRepeat | 0), maxUse = Math.max(0, o.maxUse | 0), order = Array.from({ length: n }, (_, i) => i), rnd = rng(o.seed || 7);
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = order[i]; order[i] = order[j]; order[j] = t; }
    let relaxed = 0;
    const D = T ? tiles[0].length : 0;
    for (const c of order) {
      const f = cells[c], cx = c % cols, cy = (c - cx) / cols, near = new Set();
      if (r) for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
        if (x < 0 || x >= cols || y < 0) continue; const k = y * cols + x; if (k < n && pick[k] >= 0) near.add(pick[k]);
      }
      let best = -1, bd = Infinity, any = -1, ad = Infinity;
      for (let t = 0; t < T; t++) {
        const v = tiles[t]; let d = 0;
        for (let k = 0; k < D && d < bd; k++) { const e = f[k] - v[k]; d += e * e; }   // past the best allowed one: it cannot win either way
        if (d < ad) { ad = d; any = t; }
        if (d < bd && !near.has(t) && !(maxUse && used[t] >= maxUse)) { bd = d; best = t; }
      }
      if (best < 0) { best = any; relaxed++; }
      pick[c] = best; if (best >= 0) used[best]++;
    }
    return { pick, used, relaxed };
  }
  /** the output size: the picture's, or N× bigger with the longest side kept to `max` -> {w, h, k} */
  function outSize(W, H, o, max) {
    const k0 = o.out === "doc" ? o.scale : 1, m = max || 12000, k = Math.min(k0, m / Math.max(W, H));
    return { w: Math.max(1, Math.round(W * k)), h: Math.max(1, Math.round(H * k)), k };
  }
  const pure = { DEF, SHAPES, CUTS, coverCrop, isPicture, lab, feature, meanRGB, shiftOf, grid, cropOf, match, clean, outSize, rng };

  /* ================================ the editor ================================ */
  function install(E) {
    const S = E.S, store = E.store, win = root, doc = win.document;
    const say = (t) => (E.say ? E.say(t) : null);
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const TS = 128, FS = 24;                                // a tile kept at 128 px; its colours read from a 24-px copy
    const lib = { tiles: [], from: "", skipped: 0, folders: 0 };   // [{c: canvas TS, small: ImageData FS, name}]
    let loading = false, busy = false, stopFilm = false, filming = false;
    const opts = () => { try { return clean(JSON.parse(store.get("mosaic.o", "") || "{}")); } catch { return clean({}); } };

    /** read the files into tiles (4 at a time) -> {added, skipped}; onStep(done, total) */
    async function addFiles(files, onStep, keep) {
      const list = Array.from(files || []).filter((f) => f && isPicture(f.name) && f.size > 0 && f.size < 80 * 1024 * 1024).slice(0, 5000);
      if (!keep) { lib.tiles = []; lib.skipped = 0; }
      const dirs = new Set(); for (const f of Array.from(files || [])) { const p = String(f.webkitRelativePath || "").split("/"); if (p.length > 2) dirs.add(p.slice(0, -1).join("/")); }
      lib.folders = dirs.size; lib.from = (String((list[0] || {}).webkitRelativePath || "").split("/")[0]) || (list.length ? "the pictures picked" : "");
      let done = 0, skipped = Array.from(files || []).length - list.length, i = 0; const before = lib.tiles.length;
      const one = async (f) => {
        try {
          const bmp = await win.createImageBitmap(f);
          const s = Math.min(bmp.width, bmp.height), c = E.newCanvas(TS, TS), g = c.getContext("2d");
          g.imageSmoothingQuality = "high"; g.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, TS, TS);
          if (bmp.close) bmp.close();
          const sm = E.newCanvas(FS, FS), sg = sm.getContext("2d"); sg.drawImage(c, 0, 0, FS, FS);
          lib.tiles.push({ c, small: sg.getImageData(0, 0, FS, FS), name: f.name });
        } catch { skipped++; }
        done++; if (onStep) onStep(done, list.length);
      };
      const worker = async () => { while (i < list.length) { const f = list[i++]; await one(f); } };
      await Promise.all([worker(), worker(), worker(), worker()]);
      lib.skipped += skipped;
      return { added: lib.tiles.length - before, skipped };
    }
    /** the mosaic of `src` (a canvas) with the loaded tiles -> {canvas, cols, rows, used, relaxed} */
    async function build(src, o, onStep, px) {   // px = the longest side wanted (the film's own, sharper copy)
      o = clean(o);
      if (!lib.tiles.length) throw new Error("load your pictures first (📁 Choose a folder…)");
      const W = src.width, H = src.height, G = grid(W, H, o.across, o.shape);
      const sd = src.getContext("2d").getImageData(0, 0, W, H).data;
      const step = Math.max(1, Math.floor(Math.min(G.cw, G.ch) / 12));
      const cells = [], cm = [];
      for (let y = 0; y < G.rows; y++) for (let x = 0; x < G.cols; x++) { cells.push(feature(sd, W, x * G.cw, y * G.ch, G.cw, G.ch, N, step)); cm.push(meanRGB(sd, W, x * G.cw, y * G.ch, G.cw, G.ch, step)); }
      const cr = cropOf(FS, o.shape), tf = lib.tiles.map((t) => feature(t.small.data, FS, cr.x, cr.y, cr.w, cr.h, N, 1));
      const tm = lib.tiles.map((t) => meanRGB(t.small.data, FS, cr.x, cr.y, cr.w, cr.h, 1));
      if (onStep) onStep("matching " + cells.length + " tiles to " + lib.tiles.length + " pictures…");
      await new Promise((r) => setTimeout(r, 0));
      const m = match(cells, tf, G.cols, { noRepeat: o.noRepeat, maxUse: o.maxUse, seed: 7 });
      const os = px ? { w: Math.round(W * px / Math.max(W, H)), h: Math.round(H * px / Math.max(W, H)), k: px / Math.max(W, H) } : outSize(W, H, o), out = E.newCanvas(os.w, os.h), g = out.getContext("2d");
      g.imageSmoothingQuality = "high";
      if (o.gap) { g.fillStyle = o.gapColor; g.fillRect(0, 0, os.w, os.h); }
      const tc = cropOf(TS, o.shape), cw = G.cw * os.k, ch = G.ch * os.k, gp = o.gap / 2;
      const PZ = root.PCPuzzle, gen = o.cut !== "none" && PZ && PZ.generate ? PZ.generate({ style: o.cut, rows: G.rows, cols: G.cols, seed: 1, knob: o.knob, box: [0, 0, os.w, os.h] }) : null;
      if (gen) {                                                // 3.330.0: 🧩 each picture covers its whole piece (knobs and all), clipped to it
        g.drawImage(src, 0, 0, os.w, os.h);                     // under the pieces: the picture itself (no see-through hairline where two meet)
        let n = 0;
        for (const pc of gen.pieces) {
          const k = pc.r * G.cols + pc.c, t = lib.tiles[m.pick[k]]; if (!t) continue;
          const x0 = Math.max(0, Math.floor(pc.bb[0])), y0 = Math.max(0, Math.floor(pc.bb[1])), w = Math.max(1, Math.min(os.w, Math.ceil(pc.bb[2])) - x0), h = Math.max(1, Math.min(os.h, Math.ceil(pc.bb[3])) - y0);
          const pcv = E.newCanvas(w, h), pg = pcv.getContext("2d"), cc = coverCrop(TS, w, h);
          pg.imageSmoothingQuality = "high"; pg.drawImage(t.c, cc.x, cc.y, cc.w, cc.h, 0, 0, w, h);
          if (o.tint > 0) { const sh = shiftOf(tm[m.pick[k]], cm[k], o.tint), id = pg.getImageData(0, 0, w, h), d = id.data; for (let i = 0; i < d.length; i += 4) { d[i] += sh[0]; d[i + 1] += sh[1]; d[i + 2] += sh[2]; } pg.putImageData(id, 0, 0); }
          if (o.depth > 0 && PZ.pieceRelief) pg.drawImage(PZ.pieceRelief(E.newCanvas, pc.segs, x0, y0, w, h, { depth: o.depth, fillet: o.fillet, light: 135 }), 0, 0);
          pg.globalCompositeOperation = "destination-in"; pg.translate(-x0, -y0); pg.fill(PZ.path2d(pc.segs));
          g.drawImage(pcv, x0, y0);
          if (onStep && ++n % 200 === 0) { onStep(`cutting the pieces… ${n} / ${gen.pieces.length}`); await new Promise((r) => setTimeout(r, 0)); }
        }
        if (o.gap > 0) {                                        // Gap: the cut line between the pieces
          g.lineWidth = o.gap; g.strokeStyle = o.gapColor; g.lineJoin = "round"; g.beginPath();
          for (const e of gen.edges) { if (e.border) continue; g.moveTo(e.segs[0][0], e.segs[0][1]); for (const sg of e.segs) g.bezierCurveTo(sg[2], sg[3], sg[4], sg[5], sg[6], sg[7]); }
          g.stroke();
        }
      }
      for (let k = 0; k < (gen ? 0 : cells.length); k++) {
        const t = lib.tiles[m.pick[k]]; if (!t) continue;
        const x = (k % G.cols) * cw, y = Math.floor(k / G.cols) * ch;
        // whole pixels, each tile meeting the next (no hairline seams)
        const x0 = Math.round(x + gp), y0 = Math.round(y + gp), x1 = Math.round(x + cw - gp), y1 = Math.round(y + ch - gp);
        g.drawImage(t.c, tc.x, tc.y, tc.w, tc.h, x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0));
        if (o.tint > 0) {                                     // Colour-match: the tile's colours shifted toward its cell's
          const sh = shiftOf(tm[m.pick[k]], cm[k], o.tint), w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0);
          const id = g.getImageData(x0, y0, w, h), d = id.data;
          for (let i = 0; i < d.length; i += 4) { d[i] += sh[0]; d[i + 1] += sh[1]; d[i + 2] += sh[2]; }   // clamped by the array
          g.putImageData(id, x0, y0);
        }
      }
      if (o.blend > 0) { g.globalAlpha = o.blend / 100; g.drawImage(src, 0, 0, os.w, os.h); g.globalAlpha = 1; }
      return { canvas: out, cols: G.cols, rows: G.rows, used: Array.from(m.used).filter((n) => n > 0).length, relaxed: m.relaxed, pick: m.pick, cut: gen ? o.cut : "none", gen };
    }
    /** make it: a new layer above the active one, or a new picture */
    async function make(o) {
      if (busy) return null; o = clean(o);
      if (!S.w) { say("open a picture first"); return null; }
      busy = true; const name0 = (S.name || "picture").replace(/\.[a-z0-9]+$/i, "");
      try {
        let src;
        if (o.source === "layer") { const L = E.layer(); if (!L || !L.canvas) throw new Error("pick a picture layer first"); src = L.canvas; }
        else { if (E.flattenCache) E.flattenCache(); src = E.flatten(); }
        const work = () => build(src, o, (t) => say("🧩 " + t));
        const r = await (o.cut !== "none" && win.H3Busy && win.H3Busy.heavy ? win.H3Busy.heavy("Cutting the mosaic's pieces", work) : work());   // 3.330.0: the busy pill while the pieces are cut
        const label = `🧩 Mosaic - ${r.cols} × ${r.rows} ${r.cut !== "none" ? r.cut + " pieces" : "tiles"}, ${r.used} of ${lib.tiles.length} pictures`;
        if (o.out === "doc") {
          E.openDoc(r.canvas.width, r.canvas.height, name0 + " mosaic", (g) => g.drawImage(r.canvas, 0, 0));
        } else {
          E.structOp("🧩 photo mosaic", () => {
            const L = E.makeLayer(label.slice(0, 60), S.w, S.h); L.canvas.getContext("2d").drawImage(r.canvas, 0, 0, S.w, S.h);
            const ref = E.layer(); S.layers = ref ? E.D.insert(S.layers, L, ref.id, false) : S.layers.concat([L]); S.active = S.layers.indexOf(L);
          });
        }
        E.refresh(); if (E.renderLayersPanel) E.renderLayersPanel();
        say(label + (r.relaxed ? ` (${r.relaxed} repeat a picture near itself - not enough pictures for the rule)` : ""));
        if (o.film) { const f = await film(src, o, r, name0); if (f) r.film = f; }
        return r;
      } catch (e) { say("🧩 " + (e.message || e)); return null; } finally { busy = false; }
    }
    /** 3.575.0: 🎬 the film: each picture 110 px and more wide in it when the mosaic made is smaller than that (7200 px at most) */
    async function film(src, o, r, name) {
      const F = root.PCMosaicFilm; if (!F) return null; const L = Math.max(r.canvas.width, r.canvas.height), want = Math.min(7200, Math.round(L * Math.max(1, 110 * r.cols / r.canvas.width)));
      stopFilm = false; filming = true; say("🎬 the film… getting ready (🧩 Photo Mosaic again stops it)");
      try { const R = want > L * 1.15 || L > 7200 ? await build(src, Object.assign({}, o, { gap: o.gap * want / L }), null, want) : r, f = await F.make(R, { name: "mosaic_" + (name || "picture"), secs: o.filmSecs, shape: o.filmShape, say, stop: () => stopFilm });
        say(`🎬 ${f.name} - ${f.seconds} s, in the Gallery ▸ Video`); try { if (typeof win.refreshGallery === "function") win.refreshGallery(); } catch { /* the gallery reads again by itself */ } return f;
      } catch (e) { say("🎬 " + (stopFilm ? "the film was stopped - the mosaic is there" : "the mosaic is there, but the film was not made: " + (e.message || e))); return null; } finally { filming = false; }
    }
    const libLine = () => !lib.tiles.length ? "No pictures loaded yet."
      : `${lib.tiles.length} pictures loaded${lib.from ? " from " + esc(lib.from) : ""}${lib.folders ? ` (${lib.folders} folder${lib.folders === 1 ? "" : "s"} inside it)` : ""}${lib.skipped ? ` - ${lib.skipped} file(s) skipped (not a picture this browser reads)` : ""}.`;
    function dialog() {
      if (filming) return E.ui.dialog("🎬 The film is being made", "The mosaic itself is ready. Stop its film? What there is of it is thrown away.", () => { stopFilm = true; return true; }, { okLabel: "■ Stop the film" });
      if (!S.w) return say("open a picture first");
      const o = opts();
      const html = `<div class="kxrow" style="gap:4px 16px;flex-wrap:wrap">Make a mosaic of:
          <label><input type="radio" name="moSrc" value="doc"${o.source === "doc" ? " checked" : ""}> the picture as you see it</label>
          <label><input type="radio" name="moSrc" value="layer"${o.source === "layer" ? " checked" : ""}> the active layer</label></div>
        <div class="kxrow" style="gap:6px;flex-wrap:wrap"><button type="button" class="ghost" id="moDir" title="A folder and every folder inside it - read here, nothing is uploaded">📁 Choose a folder…</button>
          <button type="button" class="ghost" id="moFiles">＋ Add pictures…</button>
          <label title="Add the next folder to the pictures already loaded"><input type="checkbox" id="moKeep"${o.keep ? " checked" : ""}> Keep the ones loaded</label>
          <input type="file" id="moDirIn" accept="image/*" webkitdirectory directory multiple hidden><input type="file" id="moFileIn" accept="image/*" multiple hidden></div>
        <div id="moLib" style="color:var(--pc-dim);margin:2px 0 6px">${libLine()}</div>
        <div class="kxrow" style="gap:4px 14px;flex-wrap:wrap">
          <label title="How many tiles across the picture - more = more detail, smaller pictures">Tiles across <input type="number" id="moAcross" min="4" max="400" value="${o.across}" style="width:64px"></label>
          <label>Tile shape <select id="moShape"><option value="square"${o.shape === "square" ? " selected" : ""}>Square</option><option value="landscape"${o.shape === "landscape" ? " selected" : ""}>4:3 landscape</option><option value="portrait"${o.shape === "portrait" ? " selected" : ""}>3:4 portrait</option></select></label>
          <label title="A picture is not used again this close (tiles up, down or across) - 0 = allowed">Don't repeat a picture within <input type="number" id="moNoRep" min="0" max="12" value="${o.noRepeat}" style="width:48px"> tiles</label>
          <label title="0 = no limit">Use each picture at most <input type="number" id="moMax" min="0" max="10000" value="${o.maxUse}" style="width:60px"> times</label></div>
        <div class="kxrow" style="gap:4px 14px;flex-wrap:wrap">
          <label title="Each picture's colours moved this far toward its tile's colour - its detail kept. More = a closer likeness, less = truer pictures">Colour-match the tiles <input type="number" id="moTint" min="0" max="100" value="${Math.round(o.tint)}" style="width:52px"> %</label>
          <label title="The original laid over the tiles, faintly - more = the big picture shows more, the small ones less">Blend the original over it <input type="number" id="moBlend" min="0" max="80" value="${Math.round(o.blend)}" style="width:52px"> %</label>
          <label title="A line between the tiles (px at the output size) - with pieces: the cut line between them">Gap <input type="number" id="moGap" min="0" max="20" value="${o.gap}" style="width:44px"> px <input type="color" id="moGapC" value="${o.gapColor}"></label>
          <label>Make it <select id="moOut"><option value="layer"${o.out === "layer" ? " selected" : ""}>as a new layer here</option>${[2, 3, 4, 6].map((k) => `<option value="doc${k}"${o.out === "doc" && o.scale === k ? " selected" : ""}>as a new picture ${k}× bigger</option>`).join("")}</select></label></div>
        <div class="kxrow" style="gap:4px 14px;flex-wrap:wrap">
          <label title="Make each picture a puzzle piece - its knobs reach into the next tile, each picture covering its whole piece">Pieces <select id="moCut">${Object.entries(CUTS).map(([k, v]) => `<option value="${k}"${o.cut === k ? " selected" : ""}>${v}</option>`).join("")}</select></label>
          <label title="How big the knobs are (% of a tile's side) - for broken tiles: how jagged the cracks are">Knob <input type="number" id="moKnob" min="5" max="40" value="${Math.round(o.knob)}" style="width:48px"> %</label>
          <label title="How strong the light and shade on each piece's rounded edges are - so the pieces look real (0 = flat)">Depth <input type="number" id="moDepth" min="0" max="100" value="${Math.round(o.depth)}" style="width:52px"> %</label>
          <label title="How wide the rounding of each piece's edges is (px at the output size)">Fillet <input type="number" id="moFillet" min="0" max="40" value="${Math.round(o.fillet)}" style="width:48px"> px</label></div>
        <div class="kxrow" style="gap:4px 14px;flex-wrap:wrap">
          <label title="The pictures fly in one after the other while the camera draws back from a few of them to the whole - an .mp4 in the Gallery"><input type="checkbox" id="moFilm"${o.film ? " checked" : ""}> 🎬 Save a film of it being made</label>
          <label>Length <input type="number" id="moFilmS" min="6" max="120" value="${o.filmSecs}" style="width:52px"> s</label>
          <label>Shape <select id="moFilmW">${[["wide", "Wide 16:9"], ["square", "Square"], ["tall", "Upright 9:16"]].map(([k, v]) => `<option value="${k}"${o.filmShape === k ? " selected" : ""}>${v}</option>`).join("")}</select></label></div>
        <div style="color:var(--pc-dim);margin-top:4px">A mosaic shows its pictures best big - a new picture 3× or 4× bigger keeps each one recognisable. Pictures of many different colours give the best likeness.</div>
        <div id="moMsg" style="min-height:1em"></div>`;
      E.ui.dialog("🧩 Photo Mosaic", html, (d) => {
        const v = (id) => d.querySelector("#" + id), out = v("moOut").value;
        const o2 = clean({ source: (d.querySelector('input[name="moSrc"]:checked') || {}).value, across: v("moAcross").value, shape: v("moShape").value, noRepeat: v("moNoRep").value,
          maxUse: v("moMax").value, tint: v("moTint").value, blend: v("moBlend").value, gap: v("moGap").value, gapColor: v("moGapC").value, out: out === "layer" ? "layer" : "doc", scale: out.slice(3), keep: v("moKeep").checked,
          cut: v("moCut").value, knob: v("moKnob").value, depth: v("moDepth").value, fillet: v("moFillet").value, film: v("moFilm").checked, filmSecs: v("moFilmS").value, filmShape: v("moFilmW").value });
        store.set("mosaic.o", JSON.stringify(o2));
        const msg = v("moMsg");
        if (loading) { msg.style.color = "#e88"; msg.textContent = "⚠ still reading the pictures"; return false; }
        if (lib.tiles.length < 2) { msg.style.color = "#e88"; msg.textContent = "⚠ choose a folder of pictures first"; return false; }
        make(o2);
        return true;
      }, { okLabel: "🧩 Make the mosaic", width: "760px", init: (d) => {
        const v = (id) => d.querySelector("#" + id);
        const read = async (files) => {
          if (!files || !files.length) return;
          loading = true; const ok = d.querySelector(".ok"); if (ok) ok.disabled = true;
          const line = v("moLib"); line.style.color = "var(--pc-dim)";
          await addFiles(files, (n, t) => { line.textContent = `reading the pictures… ${n} / ${t}`; }, v("moKeep").checked);
          loading = false; if (ok) ok.disabled = false; line.innerHTML = libLine();
        };
        v("moDir").onclick = () => v("moDirIn").click(); v("moFiles").onclick = () => v("moFileIn").click();
        v("moDirIn").onchange = () => { const f = v("moDirIn").files; read(f).then(() => { v("moDirIn").value = ""; }); };
        v("moFileIn").onchange = () => { const f = v("moFileIn").files; v("moKeep").checked = true; read(f).then(() => { v("moFileIn").value = ""; }); };
      } });
    }
    if (E.ui && E.ui.addCmd) E.ui.addCmd("image.mosaic", "🧩 Photo Mosaic…", "", dialog, { enabled: () => !!S.w }, ["Image", "image.pano360"]);
    E.mosaic = { dialog, addFiles, build, make, lib, stopFilm: () => { stopFilm = true; }, clear: () => { lib.tiles = []; lib.skipped = 0; lib.from = ""; lib.folders = 0; } };
  }

  const PCMosaic = Object.assign({ install }, pure);
  if (typeof module !== "undefined" && module.exports) module.exports = PCMosaic;
  else root.PCMosaic = PCMosaic;
})(typeof window !== "undefined" ? window : globalThis);
