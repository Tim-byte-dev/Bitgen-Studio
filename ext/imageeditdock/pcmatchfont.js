/* pcmatchfont.js — MATCH FONT: find the font of some text in the picture (3.89.0), window.PCMatchFont.
 *
 * Tim: "continue with catchup please" - IMAGE-EDITOR-GAP Round 4 item 16, the last row: Photoshop's Type ▸ Match Font.
 * Everything stays on this computer: the fonts it has (GET /api/fonts - lib/fontFiles.js; a font the page cannot use by its
 * name is loaded from /api/fonts/file) are drawn and compared with the text in the selection.
 *
 *   Layer ▸ Type: ✨ Match Font… (a selection round the text first - the rectangle is enough): the text is found in it (the
 *   ink: the smaller of the two tones Otsu's threshold splits it into - dark on light or light on dark) and shown.
 *   With the WORDS typed (what the picture says) every font draws them and the shapes are compared (both made 32 px high,
 *   blurred, the mean difference; a different width costs); without them LETTER BY LETTER - each blob of ink against
 *   every letter of each font (a-z, A-Z, 0-9 made square), the best fit of each, the mean. The best 10 again in bold /
 *   italic / both.
 *   The list: each font showing the words; ✔ Use it - the active text layer takes the font (and bold / italic), or a NEW
 *   text layer with the words in it, the ink's colour, the size that matches, where the text is.
 * Pure (Node: scripts/test-ie38900.js): otsu, inkOf, bbox, norm, resizeTo, blur, similarity, components, square, glyphSim,
 * lettersScore (+ features, featureSimilarity, rank).
 */
(function (root) {
  "use strict";
  const H0 = 32;
  /** Otsu's threshold of a grey histogram (0..255) */
  function otsu(gr) {
    const hist = new Float64Array(256); for (let i = 0; i < gr.length; i++) hist[gr[i] | 0]++;
    const n = gr.length; let sum = 0; for (let t = 0; t < 256; t++) sum += t * hist[t];
    let sB = 0, wB = 0, best = 0, th = 127;
    for (let t = 0; t < 256; t++) { wB += hist[t]; if (!wB) continue; const wF = n - wB; if (!wF) break; sB += t * hist[t]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) * (mB - mF); if (v > best) { best = v; th = t; } }
    return th;
  }
  /** the INK of a picture part (RGBA w x h): the smaller tone of the two -> {mask (1 = ink), dark (ink darker than the
   *  paper), color [r, g, b] (the ink's), paper [r, g, b], n (ink pixels)} */
  function inkOf(rgba, w, h) {
    const gr = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) { const a = rgba[i * 4 + 3] / 255; gr[i] = Math.round((0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2]) * a + 255 * (1 - a)); }
    const th = otsu(gr); let lo = 0; for (let i = 0; i < gr.length; i++) if (gr[i] <= th) lo++;
    const dark = lo <= gr.length - lo, mask = new Uint8Array(w * h), ink = [0, 0, 0], pap = [0, 0, 0]; let n = 0;
    for (let i = 0; i < gr.length; i++) { const isInk = dark ? gr[i] <= th : gr[i] > th; mask[i] = isInk ? 1 : 0; const t = isInk ? ink : pap; for (let k = 0; k < 3; k++) t[k] += rgba[i * 4 + k]; if (isInk) n++; }
    const m = gr.length - n;
    return { mask, dark, n, color: ink.map((v) => Math.round(v / Math.max(1, n))), paper: pap.map((v) => Math.round(v / Math.max(1, m))) };
  }
  /** the box round the ink | null */
  function bbox(mask, w, h) {
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return x1 < 0 ? null : { x0, y0, x1: x1 + 1, y1: y1 + 1 };
  }
  /** the ink in its box made H high (the width keeps the shape), each cell the share of ink in it -> {d (Float32), W, H} */
  function norm(mask, w, h, box, H) {
    const Hn = H || H0, bw = box.x1 - box.x0, bh = box.y1 - box.y0, Wn = Math.max(1, Math.round(bw * Hn / bh)), d = new Float32Array(Wn * Hn);
    const sx = bw / Wn, sy = bh / Hn;
    for (let Y = 0; Y < Hn; Y++) for (let X = 0; X < Wn; X++) {
      const fx0 = box.x0 + X * sx, fy0 = box.y0 + Y * sy; let s = 0, c = 0;
      for (let y = Math.floor(fy0); y < Math.ceil(fy0 + sy); y++) for (let x = Math.floor(fx0); x < Math.ceil(fx0 + sx); x++) { if (x < 0 || y < 0 || x >= w || y >= h) continue; s += mask[y * w + x]; c++; }
      d[Y * Wn + X] = c ? s / c : 0;
    }
    return { d, W: Wn, H: Hn };
  }
  /** n made W wide (the same height) */
  function resizeTo(n, W) {
    if (n.W === W) return n; const d = new Float32Array(W * n.H);
    for (let y = 0; y < n.H; y++) for (let x = 0; x < W; x++) { const fx = (x + 0.5) * n.W / W - 0.5, x0 = Math.max(0, Math.floor(fx)), x1 = Math.min(n.W - 1, x0 + 1), t = Math.max(0, Math.min(1, fx - x0)); d[y * W + x] = n.d[y * n.W + x0] * (1 - t) + n.d[y * n.W + x1] * t; }
    return { d, W, H: n.H };
  }
  /** a 3 x 3 box blur, twice (shapes a pixel apart still count as close) */
  function blur(n) {
    let a = n.d;
    for (let pass = 0; pass < 2; pass++) {
      const b = new Float32Array(a.length);
      for (let y = 0; y < n.H; y++) for (let x = 0; x < n.W; x++) { let s = 0, c = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= n.W || Y >= n.H) continue; s += a[Y * n.W + X]; c++; } b[y * n.W + x] = s / c; }
      a = b;
    }
    return { d: a, W: n.W, H: n.H };
  }
  /** how alike two inks are, 0..1: the shapes at the same size (the mean difference of the blurred inks, against how much
   *  ink there is) and their widths (a font drawing the same words much wider or narrower costs) */
  function similarity(a, b) {
    const bb = blur(resizeTo(b, a.W)), ab = blur(a); let diff = 0, ink = 0;
    for (let i = 0; i < ab.d.length; i++) { diff += Math.abs(ab.d[i] - bb.d[i]); ink += ab.d[i] + bb.d[i]; }
    const shape = 1 - diff / Math.max(1e-6, ink), width = Math.exp(-2.5 * Math.abs(Math.log(a.W / Math.max(1, b.W))));
    return Math.max(0, shape) * width;
  }
  /** the look of some ink without knowing the words: {density, stroke (its weight / height), slant (x shift per y)} */
  function features(n) {
    let s = 0, edge = 0, mx = 0, my = 0;
    for (let y = 0; y < n.H; y++) for (let x = 0; x < n.W; x++) { const v = n.d[y * n.W + x]; s += v; mx += v * x; my += v * y; if (x + 1 < n.W) edge += Math.abs(v - n.d[y * n.W + x + 1]); if (y + 1 < n.H) edge += Math.abs(v - n.d[(y + 1) * n.W + x]); }
    mx /= Math.max(1e-6, s); my /= Math.max(1e-6, s);
    let cxy = 0, cyy = 0; for (let y = 0; y < n.H; y++) for (let x = 0; x < n.W; x++) { const v = n.d[y * n.W + x]; cxy += v * (x - mx) * (y - my); cyy += v * (y - my) * (y - my); }
    return { density: s / (n.W * n.H), stroke: (2 * s / Math.max(1e-6, edge)) / n.H, slant: -cxy / Math.max(1e-6, cyy) };
  }
  function featureSimilarity(a, b) {
    const d = Math.abs(a.stroke - b.stroke) / Math.max(0.01, (a.stroke + b.stroke) / 2) + Math.abs(a.slant - b.slant) * 2 + Math.abs(a.density - b.density) / Math.max(0.01, (a.density + b.density) / 2) * 0.5;
    return Math.exp(-d);
  }
  /** candidates [{name, n (norm)}] ranked against the target (norm): by shape when the words are known, else by look */
  function rank(target, cands, byShape) {
    const ft = byShape ? null : features(target);
    return cands.map((c) => ({ name: c.name, style: c.style || "", score: byShape ? similarity(target, c.n) : featureSimilarity(ft, features(c.n)) })).sort((a, b) => b.score - a.score);
  }
  /* ---- without the words: LETTER BY LETTER - each letter of the text (a connected blob of ink) against every letter of a
     font (a-z, A-Z, 0-9), the best fit of each; the font's score = the mean ---- */
  /** the ink's connected blobs (8 neighbours), small specks left out -> [{x0, y0, x1, y1, n}] left to right */
  function components(mask, w, h, minFrac) {
    const seen = new Uint8Array(w * h), out = [], st = [];
    for (let i = 0; i < w * h; i++) {
      if (!mask[i] || seen[i]) continue;
      let x0 = w, y0 = h, x1 = -1, y1 = -1, n = 0; st.push(i); seen[i] = 1;
      while (st.length) { const j = st.pop(), x = j % w, y = (j / w) | 0; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const k = Y * w + X; if (mask[k] && !seen[k]) { seen[k] = 1; st.push(k); } } }
      out.push({ x0, y0, x1: x1 + 1, y1: y1 + 1, n });
    }
    const H = out.reduce((m, c) => Math.max(m, c.y1 - c.y0), 1), lim = (minFrac == null ? 0.25 : minFrac) * H;
    return out.filter((c) => c.y1 - c.y0 >= lim || c.x1 - c.x0 >= lim).sort((a, b) => a.x0 - b.x0);
  }
  /** a blob made S x S (its shape; its width / height kept apart) -> {d, W: S, H: S, aspect} blurred */
  function square(mask, w, h, box, S) {
    const n = S || 24, bw = box.x1 - box.x0, bh = box.y1 - box.y0, d = new Float32Array(n * n), sx = bw / n, sy = bh / n;
    for (let Y = 0; Y < n; Y++) for (let X = 0; X < n; X++) {
      const fx0 = box.x0 + X * sx, fy0 = box.y0 + Y * sy; let sm = 0, c = 0;
      for (let y = Math.floor(fy0); y < Math.max(Math.floor(fy0) + 1, Math.ceil(fy0 + sy)); y++) for (let x = Math.floor(fx0); x < Math.max(Math.floor(fx0) + 1, Math.ceil(fx0 + sx)); x++) { if (x < 0 || y < 0 || x >= w || y >= h) continue; sm += mask[y * w + x]; c++; }
      d[Y * n + X] = c ? sm / c : 0;
    }
    return Object.assign(blur({ d, W: n, H: n }), { aspect: bw / Math.max(1, bh) });
  }
  /** two letters (square, blurred) alike, 0..1 */
  function glyphSim(a, b) {
    let diff = 0, ink = 0; for (let i = 0; i < a.d.length; i++) { diff += Math.abs(a.d[i] - b.d[i]); ink += a.d[i] + b.d[i]; }
    return Math.max(0, 1 - diff / Math.max(1e-6, ink)) * Math.exp(-1.5 * Math.abs(Math.log(a.aspect / Math.max(0.01, b.aspect))));
  }
  /** the text's letters against a font's: the mean of each letter's best fit */
  function lettersScore(letters, glyphs) {
    if (!letters.length || !glyphs.length) return 0;
    let s = 0; for (const l of letters) { let best = 0; for (const g of glyphs) { const v = glyphSim(l, g); if (v > best) best = v; } s += best; }
    return s / letters.length;
  }
  const pure = { components, square, glyphSim, lettersScore, otsu, inkOf, bbox, norm, resizeTo, blur, similarity, features, featureSimilarity, rank, H0 };
  if (!root.document) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  /* ================================ the page ================================ */
  function install(E) {
    const S = E.S, D = E.D, doc = root.document, say = (t) => (E.say ? E.say(t) : null);
    const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    const cv = (w, h) => { const c = doc.createElement("canvas"); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
    let fams = null; const alias = new Map();
    /** the fonts to try: the computer's (GET /api/fonts) and the editor's own list */
    async function families() {
      if (fams) return fams;
      let list = [];
      try { const r = await root.fetch("/api/fonts"); if (r.ok) list = (await r.json()).families || []; } catch (e) { /* the editor's own */ }
      const own = Object.keys((D && D.FONT_STACK) || {}).filter((f) => !/^(serif|sans-serif|monospace|cursive|fantasy)$/.test(f));
      fams = [...new Set(list.concat(own))].filter((f) => f && !/^(\.|@)/.test(f)).slice(0, 600);
      return fams;
    }
    const probe = cv(400, 80).getContext("2d");
    const widthOf = (font) => { probe.font = font; return probe.measureText("Hamburgefonstiv 0123 WMQ").width; };
    /** a family the page can draw: by its name, else its file loaded (a FontFace of its own name) | null */
    async function usable(f) {
      if (alias.has(f)) return alias.get(f);
      const q = `"${f.replace(/"/g, "")}"`;
      if (widthOf(`64px ${q}, monospace`) !== widthOf("64px monospace") || widthOf(`64px ${q}, serif`) !== widthOf("64px serif")) { alias.set(f, q); return q; }
      let out = null;
      try {
        if (root.FontFace && doc.fonts) {
          const name = "bgmf_" + alias.size, ff = new root.FontFace(name, `url(/api/fonts/file?family=${encodeURIComponent(f)}&bold=0&italic=0)`);
          await ff.load(); doc.fonts.add(ff); out = `"${name}"`;
        }
      } catch (e) { out = null; }
      alias.set(f, out); return out;
    }
    const renderCv = cv(1600, 140), rg = renderCv.getContext("2d", { willReadFrequently: true });
    /** some words drawn in a font -> norm | null */
    function drawn(css, words, style) {
      const sz = 96; rg.font = `${style || ""} ${sz}px ${css}`.trim(); const w = Math.min(4000, Math.ceil(rg.measureText(words).width) + 40);
      if (renderCv.width !== w) renderCv.width = w;
      rg.fillStyle = "#fff"; rg.fillRect(0, 0, renderCv.width, renderCv.height); rg.fillStyle = "#000"; rg.font = `${style || ""} ${sz}px ${css}`.trim(); rg.textBaseline = "alphabetic"; rg.fillText(words, 20, 110);
      const id = rg.getImageData(0, 0, renderCv.width, renderCv.height), ink = inkOf(id.data, renderCv.width, renderCv.height), b = bbox(ink.mask, renderCv.width, renderCv.height);
      return b ? Object.assign(norm(ink.mask, renderCv.width, renderCv.height, b), { inkH: b.y1 - b.y0, size: sz }) : null;
    }
    const ALPHA = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    const glyphCv = cv(140, 140), gg = glyphCv.getContext("2d", { willReadFrequently: true }), glyphCache = new Map();
    /** a font's letters, each made square - its biggest blob (i and j without their dot, as the text's blobs are) - cached */
    function glyphsOf(css, style) {
      const key = css + "|" + (style || ""); if (glyphCache.has(key)) return glyphCache.get(key);
      const out = [];
      for (const ch of ALPHA) {
        gg.fillStyle = "#fff"; gg.fillRect(0, 0, 140, 140); gg.fillStyle = "#000"; gg.font = `${style || ""} 72px ${css}`.trim(); gg.textBaseline = "alphabetic"; gg.fillText(ch, 30, 100);
        const id = gg.getImageData(0, 0, 140, 140), m = new Uint8Array(140 * 140); for (let i = 0; i < m.length; i++) m[i] = id.data[i * 4] < 128 ? 1 : 0;
        const cs = components(m, 140, 140, 0.3); if (!cs.length) continue;
        out.push(square(m, 140, 140, cs.sort((a, b) => b.n - a.n)[0]));
      }
      glyphCache.set(key, out); return out;
    }
    /** the text in the selection: {n, ink, box (picture px), crop (canvas)} | null */
    function target() {
      if (!S.w) return null;
      let box = null;
      if (E.hasSel && E.hasSel() && S.sel && E.P && E.P.bbox) { const b = E.P.bbox(S.sel, S.w, S.h); if (b) box = { x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.h }; }
      if (!box) return null;
      const w = box.x1 - box.x0, h = box.y1 - box.y0; if (w < 4 || h < 4) return null;
      const F = E.flatten(), id = F.getContext("2d").getImageData(box.x0, box.y0, w, h), ink = inkOf(id.data, w, h), b = bbox(ink.mask, w, h);
      if (!b || ink.n < 12) return null;
      const crop = cv(w, h), cg = crop.getContext("2d"), pd = cg.createImageData(w, h);
      for (let i = 0; i < w * h; i++) { const v = ink.mask[i] ? 0 : 255; pd.data[i * 4] = pd.data[i * 4 + 1] = pd.data[i * 4 + 2] = v; pd.data[i * 4 + 3] = 255; }
      cg.putImageData(pd, 0, 0);
      const letters = components(ink.mask, w, h, 0.3).slice(0, 40).map((c) => square(ink.mask, w, h, c));
      return { n: norm(ink.mask, w, h, b), ink, letters, box: { x0: box.x0 + b.x0, y0: box.y0 + b.y0, x1: box.x0 + b.x1, y1: box.y0 + b.y1 }, crop };
    }
    /** match: -> [{name, style, score, css}] best first (the waiting pill meanwhile) */
    async function run(opts) {
      const o = opts || {}, T = o.target || target(); if (!T) { say("✨ Match Font: put a selection round some text in the picture first (the Rectangular Marquee is enough)"); return null; }
      const words = String(o.words || "").trim(), byShape = !!words, sample = words || "Hamburgefonstiv";
      const work = async () => {
        const list = o.families || await families(), cands = [];
        // by the words' shapes, or (no words) letter by letter
        const score = (css, st) => { if (byShape) { const n = drawn(css, sample, st); return n ? similarity(T.n, n) : -1; } return lettersScore(T.letters, glyphsOf(css, st)); };
        for (const f of list) { const css = await usable(f); if (!css) continue; const sc = score(css, ""); if (sc >= 0) cands.push({ name: f, css, style: "", score: sc }); }
        let res = cands.slice().sort((a, b) => b.score - a.score);
        if (o.styles !== false) {                         // the best ten again in bold / italic / both
          const more = [];
          for (const r of res.slice(0, 10)) for (const st of ["bold", "italic", "italic bold"]) { const sc = score(r.css, st); if (sc >= 0) more.push({ name: r.name, css: r.css, style: st, score: sc }); }
          res = res.concat(more).sort((a, b) => b.score - a.score);
        }
        const seen = new Set(); res = res.filter((r) => { const k = r.name + "|" + r.style; if (seen.has(k)) return false; seen.add(k); return true; });
        return { results: res, target: T, words: sample, byShape, tried: cands.length };
      };
      return root.H3Busy && root.H3Busy.heavy ? root.H3Busy.heavy("Matching fonts", work) : work();
    }
    /** the font used: the active text layer takes it, else a new text layer with the words where the text is */
    function use(r, out) {
      const T = out.target, A = E.layer(), bold = /bold/.test(r.style), italic = /italic/.test(r.style);
      const n = drawn(r.css, out.words, r.style), size = n ? Math.max(4, Math.round(n.size * (T.box.y1 - T.box.y0) / n.inkH)) : 48;
      const hex = "#" + T.ink.color.map((v) => v.toString(16).padStart(2, "0")).join("");
      if (A && A.type === "text" && A.text) {
        E.setLayer(A, "match font: " + r.name, (x) => { x.text.font = r.name; x.text.weight = bold ? 700 : 400; x.text.italic = italic; });
        say(`✨ ${A.name} is now in ${r.name}${r.style ? " " + r.style : ""}`); if (E.ui.props) E.ui.props(); return A;
      }
      let N = null;
      E.structOp("match font: a new text", () => {
        N = E.makeLayer(r.name, S.w, S.h, "text");
        N.text = Object.assign({}, D.TEXT_DEFAULT, { str: out.byShape ? out.words : "Text", font: r.name, size, weight: bold ? 700 : 400, italic, color: hex, x: T.box.x0, y: T.box.y0, align: "left" });
        D.rasterize(N); S.layers = D.insert(S.layers, N, A ? A.id : null, false); S.active = S.layers.indexOf(N);
      });
      if (E.renderLayersPanel) E.renderLayersPanel(); E.refresh && E.refresh();
      say(`✨ a new text in ${r.name}${r.style ? " " + r.style : ""}, ${size} px, the text's colour - move it over the original`); return N;
    }
    function dialog() {
      const T = target(); if (!T) return say("✨ Match Font: put a selection round some text in the picture first (the Rectangular Marquee is enough)");
      let out = null, pick = 0;
      const d = E.ui.dialog("✨ Match Font", `<div style="color:var(--pc-dim);font-size:11px">The text found in the selection (as black on white) - the fonts on this computer are compared with it, nothing leaves it.</div>
        <div id="mfCrop" style="background:#fff;border:1px solid var(--pc-line);padding:4px;max-height:90px;overflow:hidden;margin:4px 0"></div>
        <div class="rw"><span>The words in it</span><input type="text" id="mfWords" placeholder="type what it says - a much closer match" style="grid-column:2/4"></div>
        <div class="rw"><label style="grid-column:1/4"><input type="checkbox" id="mfStyles" checked> Bold and italic too</label></div>
        <div class="rw"><button class="ghost" id="mfGo" style="grid-column:1/4">🔍 Find the font</button></div>
        <div id="mfList" style="max-height:260px;overflow:auto"></div>`,
      () => { if (!out || !out.results.length) { say("✨ press 🔍 Find the font first"); return false; } use(out.results[pick], out); return true; }, { okLabel: "✔ Use it" });
      const box = doc.querySelector("#mfCrop"); if (box) { T.crop.style.maxWidth = "100%"; T.crop.style.maxHeight = "80px"; box.appendChild(T.crop); }
      const go = doc.querySelector("#mfGo"), list = doc.querySelector("#mfList");
      const paint = () => {
        list.innerHTML = out.results.slice(0, 12).map((r, i) => `<div class="kxrow mfrow${i === pick ? " on" : ""}" data-i="${i}" style="cursor:pointer;padding:3px;border-radius:4px;${i === pick ? "background:var(--pc-accent-soft, rgba(255,138,0,.2));" : ""}">
            <span style="width:44px;color:var(--pc-dim)">${Math.round(r.score * 100)} %</span><span style="flex:1"><b>${esc(r.name)}</b>${r.style ? " " + esc(r.style) : ""}<br><span style="font:${esc(r.style)} 20px ${esc(r.css)};white-space:nowrap">${esc(out.words)}</span></span></div>`).join("")
          + `<div style="color:var(--pc-dim);font-size:11px">${out.tried} fonts compared ${out.byShape ? "by the shapes of the words" : "letter by letter (type the words for a closer match)"}</div>`;
        list.querySelectorAll(".mfrow").forEach((el) => { el.onclick = () => { pick = +el.dataset.i; paint(); }; });
      };
      { const wi = doc.querySelector("#mfWords"); if (wi) wi.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); if (go) go.click(); } }); }
      if (go) go.onclick = async () => {
        go.disabled = true;
        try { out = await run({ target: T, words: doc.querySelector("#mfWords").value, styles: doc.querySelector("#mfStyles").checked }); pick = 0; if (out) paint(); }
        finally { go.disabled = false; }
      };
      return d;
    }
    E.ui.addCmd("type.matchfont", "Type: ✨ Match Font…", "", () => dialog(), { enabled: () => !!S.w }, ["Layer", "type.glyphs"]);
    E.matchFont = { run, use, target, families, dialog };
  }
  const api = Object.assign({ install }, pure);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PCMatchFont = api;
})(typeof window !== "undefined" ? window : globalThis);
