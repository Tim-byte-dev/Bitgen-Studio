/* pcproof.js — 🔍 PROOF + 📄 PRINT PDF for a designed piece (3.434.0), window.PCProof - Kevin's first job end to end.
 * Tim (17 Dec, verbatim): "lets do search by meaning first, then kevins first job" - the job: "Kevin, make a poster for printing": he designs it
 * (pcdesign.js), then CHECKS his own work like a designer before it goes to the printer, fixes what he can, and makes the print file.
 *   proof(E, o)  -> {ok, issues [{kind, layer, what, fixed?}], checks [...], preflight {errors, warnings}, page {wmm, hmm, dpi}}
 *                   o = {words: [the words Tim gave], safeMm 5, bleedMm 3, minPt 9, fix: true}
 *     words     every word / phrase Tim gave is on the piece (a missing one cannot be fixed here - it is reported; editor_layer text adds it)
 *     safe      each text inside the safe zone (safeMm from the trim) - fix: moved inward
 *     size      type at least minPt at the printed size (px / dpi × 72) - fix: made bigger, kept in its place
 *     overlap   two texts on top of each other (3.532.0) - fix: the smaller one moved (with its button) to the nearest free room, made smaller if there is none
 *     contrast  a text's colour against what is behind it (WCAG ratio, 3 for big type, 4.5 for small) - fix: a soft shadow + outline
 *     pictures  the AI pictures have all arrived (pcdesign's queue)
 *     print     the PDF/X preflight (pcpdfx.js through pcdtpout.js): low-res pictures, RGB, hairlines, ink, bleed
 *   printPdf(E, o) -> {file, url, size, bleedMm} - the document as a print PDF: its paper size, 3 mm bleed, crop marks, CMYK (coated press),
 *                   fonts embedded - saved in the project's dtp folder (nothing is printed or sent - that is always Tim's yes)
 * Pure (Node: scripts/test-proof434.js): wordsMissing, lum, ratio, hexRgb, ptOf, safeMove, minRatio, freeSpot.
 */
(function (root) {
  "use strict";
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  /* ================================ pure ================================ */
  // 3.528.0: every script's letters count (Thai, accents - they were dropped, so a missing Thai line passed), "8 pm" = "8pm", an en dash = a hyphen
  const norm = (s) => String(s || "").normalize("NFKC").toLowerCase().replace(/[’']/g, "'").replace(/[–—‒−]/g, "-").replace(/[^\p{L}\p{M}\p{N}'$€£¥฿@.&:+#%/-]+/gu, " ").replace(/\s+/g, " ").trim();
  const tight = (s) => norm(s).replace(/[\s.,:'-]+/g, "");
  /** the words / phrases Tim gave that are not on the piece (case, spacing and punctuation forgiven) */
  function wordsMissing(want, texts) {
    const all = " " + norm((texts || []).join(" ")) + " ", squeezed = tight((texts || []).join(" "));
    return (want || []).map((w) => String(w || "").trim()).filter(Boolean).filter((w) => { const n = norm(w), t = tight(w); return n ? !all.includes(n) && !(t.length > 2 && squeezed.includes(t)) : false; });
  }
  function hexRgb(c) {
    const s = String(c || "").trim(), m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s);
    if (m) { const h = m[1].length === 3 ? m[1].split("").map((x) => x + x).join("") : m[1]; return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
    const r = /rgba?\(([^)]+)\)/i.exec(s); if (r) { const p = r[1].split(",").map((x) => parseFloat(x)); return [p[0] || 0, p[1] || 0, p[2] || 0]; }
    return [0, 0, 0];
  }
  /** relative luminance (WCAG) */
  function lum(rgb) { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]); }
  /** contrast ratio 1..21 */
  function ratio(a, b) { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  /** the ratio a text needs: 3 for big type (>= 18 pt, or 14 pt bold), 4.5 below */
  function minRatio(pt, bold) { return pt >= 18 || (bold && pt >= 14) ? 3 : 4.5; }
  /** a size in px at dpi -> points */
  function ptOf(px, dpi) { return Math.round((px / (dpi || 150)) * 72 * 10) / 10; }
  /** how far to move a box (px) to sit inside the safe zone of a W × H page with margin m (px) -> {dx, dy} (0 = it is in) */
  function safeMove(b, W, H, m) {
    let dx = 0, dy = 0;
    if (b.x < m) dx = m - b.x; else if (b.x + b.w > W - m) dx = Math.max(m - b.x, (W - m) - (b.x + b.w));
    if (b.y < m) dy = m - b.y; else if (b.y + b.h > H - m) dy = Math.max(m - b.y, (H - m) - (b.y + b.h));
    return { dx: Math.round(dx), dy: Math.round(dy) };
  }
  const hits = (a, b, gap) => a.x < b.x + b.w + gap && a.x + a.w + gap > b.x && a.y < b.y + b.h + gap && a.y + a.h + gap > b.y;
  /** 3.532.0: the nearest place for a box that touches none of the others, inside the margin -> {dx, dy} | null */
  function freeSpot(b, others, W, H, m, gap) {
    const xs = [...new Set([b.x, m, W - m - b.w, (W - b.w) / 2].map(Math.round))].filter((x) => x >= m - 1 && x + b.w <= W - m + 1), step = Math.max(2, Math.round(H / 120)); let best = null;
    const ys = [b.y]; for (let y = m; y + b.h <= H - m; y += step) ys.push(y); for (const o of others) ys.push(o.y - gap - b.h, o.y + o.h + gap);
    for (const x of xs) for (const y of ys) { if (y < m - 1 || y + b.h > H - m + 1) continue; const c = { x, y, w: b.w, h: b.h }; if (others.some((o) => hits(c, o, gap * 0.9))) continue; const d = Math.abs(y - b.y) + Math.abs(x - b.x) * 1.5; if (!best || d < best.d) best = { d, dx: Math.round(x - b.x), dy: Math.round(y - b.y) }; }
    return best && { dx: best.dx, dy: best.dy };
  }
  const pure = { wordsMissing, hexRgb, lum, ratio, minRatio, ptOf, safeMove, freeSpot };

  /* ================================ the page ================================ */
  /** a layer's drawn box (its pixels' alpha), sampled every `st` px */
  function alphaBox(c, st) {
    const W = c.width, H = c.height, d = c.getContext("2d").getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y += st) for (let x = 0; x < W; x += st) if (d[(y * W + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + st, h: y1 - y0 + st };
  }
  /** the average colour of what is UNDER a layer in a box (the layers below it, drawn small) */
  function behind(E, S, idx, b) {
    const k = 0.25, w = Math.max(1, Math.round(b.w * k)), h = Math.max(1, Math.round(b.h * k)), c = E.newCanvas ? E.newCanvas(w, h) : root.document.createElement("canvas");
    c.width = w; c.height = h; const g = c.getContext("2d"); g.fillStyle = "#ffffff"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < idx; i++) { const L = S.layers[i]; if (!L || L.visible === false || !L.canvas) continue; g.globalAlpha = L.opacity == null ? 1 : L.opacity > 1 ? L.opacity / 100 : L.opacity; g.drawImage(L.canvas, b.x, b.y, b.w, b.h, 0, 0, w, h); }
    g.globalAlpha = 1; const d = g.getImageData(0, 0, w, h).data; let r = 0, gg = 0, bb = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; bb += d[i + 2]; n++; }
    return n ? [r / n, gg / n, bb / n] : [255, 255, 255];
  }
  function pageInfo(E) { const P = E.pages && E.pages.current ? E.pages.current() : null, dpi = (P && P.dpi) || 150, S = E.S; return { dpi, wmm: Math.round((S.w / dpi) * 25.4), hmm: Math.round((S.h / dpi) * 25.4) }; }
  /* ---- 3.532.0 (Tim's flyer: a column of features printed over the line above it): texts on top of each other, taken apart */
  /** do the letters of two layers really run into each other? (their boxes may touch where neither has a letter) */
  function inked(E, A, B, a, b, cell) {
    const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y), w = Math.min(a.x + a.w, b.x + b.w) - x, h = Math.min(a.y + a.h, b.y + b.h) - y; if (w <= 2 || h <= 2) return false;
    const cw = Math.max(1, Math.round(w / cell)), ch = Math.max(1, Math.round(h / cell)), map = (L, bx) => { const c = E.newCanvas ? E.newCanvas(cw, ch) : root.document.createElement("canvas"); c.width = cw; c.height = ch; const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(L.canvas, x, y, w, h, 0, 0, cw, ch); return g.getImageData(0, 0, cw, ch).data; };
    const p = map(A), q = map(B); let both = 0; for (let i = 3; i < p.length; i += 4) if (p[i] > 14 && q[i] > 14) both++;
    return both * cell * cell > Math.min(a.w * a.h, b.w * b.h) * 0.03 && both >= 2;
  }
  /** 3.534.0: a text the design holds on purpose: inserted in a frame, on a perspective plane, or a window for the picture clipped to it - never moved or made bigger */
  const held = (S, L) => { const F = L.parent != null && S.layers.find((q) => q.id === L.parent); return !!((F && F.frame) || L.vp); };
  const windowed = (S, L) => { const n = S.layers[S.layers.indexOf(L) + 1]; return !!(n && n.clip && n.type === "pixel" && n.visible !== false); };
  /** the colour a text is really seen in: under a preset or an overlay its own colour does not show */
  function seen(L) {
    const st = L.styles || {}, X = root.H3TextFx, go = st.gradientOverlay, co = st.colorOverlay;
    if (L.text.fx && X && X.avgColor) { try { const a = X.avgColor(L.canvas); if (a) return Array.isArray(a) ? a : hexRgb(a); } catch (e) { /* its own */ } }
    if (go && go.on && (go.opacity == null || go.opacity > 0.6)) { const a = hexRgb(go.c1), b = hexRgb(go.c2); return a.map((v, i) => (v + b[i]) / 2); }
    return co && co.on && (co.opacity == null || co.opacity > 0.6) ? hexRgb(co.color) : hexRgb(L.text.color);
  }
  const strong = (L) => (L.opacity == null ? 1 : L.opacity > 1 ? L.opacity / 100 : L.opacity) >= 0.4;                  // a faint big word behind the others is a design
  const inside = (a, b) => a.x >= b.x - 3 && a.y >= b.y - 3 && a.x + a.w <= b.x + b.w + 3 && a.y + a.h <= b.y + b.h + 3;
  /** the texts of the page in E.S that sit on each other moved apart: o = {minPt, dpi, safe (px), ids (only these are moved - else the smaller one), fix} -> [{layer, id, on, moved, small?}] */
  function apart(E, o) {
    const S = E.S, D = E.D || root.PCDoc, W = S.w, H = S.h, m = o.safe || Math.round(Math.min(W, H) * 0.03), gap = Math.max(3, Math.round(H * 0.012)), out = [], stuck = new Set(), box = new Map();
    const bx = (L) => { if (!box.has(L.id)) box.set(L.id, alphaBox(L.canvas, 2)); return box.get(L.id); };
    const T = () => S.layers.filter((L) => isText(L) && L.canvas && strong(L) && !held(S, L) && bx(L)), shapes = S.layers.filter((L, i) => i && L.visible !== false && L.canvas && (L.type === "shape" || L.type === "pixel") && !L.guide);
    /** the button / label a text sits on: a shape round it, its own = the first text above that shape (another text on it landed there) */
    const holder = (L) => { const b = bx(L), H_ = shapes.filter((s) => s.type === "shape" && s.shape && s.shape.kind !== "line" && S.layers.indexOf(s) < S.layers.indexOf(L) && bx(s) && inside(b, bx(s)) && bx(s).w * bx(s).h < b.w * b.h * 9); return H_.filter((s) => { const own = T().filter((t) => S.layers.indexOf(t) > S.layers.indexOf(s) && inside(bx(t), bx(s))); return own[0] === L; }).pop() || null; };
    const shift = (L, dx, dy) => { if (L.text) L.text = Object.assign({}, L.text, { x: L.text.x + dx, y: L.text.y + dy }); else { L.shape = Object.assign({}, L.shape, { x: L.shape.x + dx, y: L.shape.y + dy }); if (L.shape.path) L.shape.path = { subs: L.shape.path.subs.map((s) => Object.assign({}, s, { pts: s.pts.map((q) => Object.assign({}, q, { x: q.x + dx, y: q.y + dy }, q.ix != null ? { ix: q.ix + dx, iy: q.iy + dy } : {}, q.ox != null ? { ox: q.ox + dx, oy: q.oy + dy } : {})) })) }; } D.rasterize(L); L.ver = (L.ver || 0) + 1; box.delete(L.id); };
    const clash = () => { const L = T(); for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const A = L[i], B = L[j], a = bx(A), b = bx(B); if (stuck.has(A.id + ":" + B.id) || !hits(a, b, 0)) continue; if (o.ids && !o.ids.has(A.id) && !o.ids.has(B.id)) continue; if (inked(E, A, B, a, b, Math.max(3, Math.min(A.text.size, B.text.size) * 0.3))) return [A, B]; } return null; };
    for (let k = 0; k < 24; k++) {
      const c = clash(); if (!c) break; const [A, B] = c, onlyA = o.ids && o.ids.has(A.id) && !o.ids.has(B.id), onlyB = o.ids && o.ids.has(B.id) && !o.ids.has(A.id);
      const mv = onlyA ? A : onlyB ? B : A.text.size < B.text.size * 0.98 ? A : B, on = mv === A ? B : A, rec = { layer: mv.name, id: mv.id, on: on.name, moved: false }; let done = false;
      if (o.fix) for (let s = 0; s < 8 && !done; s++) {
        if (s) { const z = Math.round(mv.text.size * 0.92); if (ptOf(z, o.dpi) < o.minPt || !o.minPt) break; mv.text = Object.assign({}, mv.text, { size: z }); D.rasterize(mv); mv.ver = (mv.ver || 0) + 1; box.delete(mv.id); rec.small = true; }
        const hold = holder(mv), b = hold ? bx(hold) : bx(mv), rest = T().filter((t) => t !== mv).map((t) => { const h = holder(t); return h ? bx(h) : bx(t); });
        const things = shapes.filter((x) => x !== hold && bx(x) && (bx(x).w * bx(x).h < W * H * 0.3) && (!inside(b, bx(x)) || rest.some((r) => r === bx(x)))).map(bx);   // pictures, buttons, lines - kept clear of when there is room
        const spot = freeSpot(b, rest.concat(things), W, H, m, gap) || (s > 2 ? freeSpot(b, rest, W, H, m, gap) : null); if (!spot) continue;
        if (hold) shift(hold, spot.dx, spot.dy); shift(mv, spot.dx, spot.dy); done = true;
      }
      rec.moved = done; if (!done) stuck.add(A.id + ":" + B.id); const had = out.find((x) => x.id === rec.id); if (had) { had.moved = done; had.small = had.small || rec.small; if (!done) had.on = rec.on; if (done && ++had.n > 3) { stuck.add(A.id + ":" + B.id); had.moved = false; } } else out.push(Object.assign(rec, { n: 1 }));
    }
    return out;
  }
  /** 3.535.0 (Tim's flyer and poster): a thin rule that was set under one line of words runs THROUGH them once they take two - put in the gap under the words
   *  (above them when there is none), else taken off -> issues */
  function rules(E, o) {
    const S = E.S, D = E.D || root.PCDoc, H = S.h, out = [], thin = (L) => L && L.type === "shape" && L.visible !== false && L.shape && L.canvas && !L.vp && !L.frame && L.parent == null, gap = Math.max(4, Math.round(H * 0.008));
    const texts = S.layers.filter((L) => isText(L) && L.canvas && !held(S, L)).map((L) => ({ L, b: alphaBox(L.canvas, 2) })).filter((t) => t.b);
    for (const R of S.layers.filter(thin)) {
      const b = alphaBox(R.canvas, 2); if (!b || b.h > Math.max(8, H * 0.012) || b.w < b.h * 6 || b.w < S.w * 0.04) continue; const y = b.y + b.h / 2, on = (t, yy) => b.x < t.b.x + t.b.w && b.x + b.w > t.b.x && yy > t.b.y - 2 && yy < t.b.y + t.b.h + 2;
      const T = texts.find((t) => on(t, y) && y > t.b.y + t.b.h * 0.12); if (!T) continue; const it = { kind: "rule", layer: R.name, what: `ran through "${String(T.L.text.str).replace(/\s+/g, " ").slice(0, 40)}"` };
      if (!o.fix) { out.push(Object.assign(it, { what: it.what.replace("ran", "runs") })); continue; }
      const free = (yy) => yy > o.m && yy < H - o.m && !texts.some((t) => on(t, yy) || (b.x < t.b.x + t.b.w && b.x + b.w > t.b.x && Math.abs(yy - (yy < t.b.y ? t.b.y : t.b.y + t.b.h)) < gap * 0.6)), under = T.b.y + T.b.h + gap, over = T.b.y - gap, to = free(under) ? under : free(over) ? over : null;
      if (to == null) { R.visible = false; out.push(Object.assign(it, { what: it.what + " and there is no room for it - taken off", fixed: true })); continue; }
      const dy = Math.round(to - y); R.shape = Object.assign({}, R.shape, { y: R.shape.y + dy }); if (R.shape.path) R.shape.path = { subs: R.shape.path.subs.map((s) => Object.assign({}, s, { pts: s.pts.map((q) => Object.assign({}, q, { y: q.y + dy, iy: q.iy + dy, oy: q.oy + dy })) })) };
      if (D && D.rasterize) D.rasterize(R); R.ver = (R.ver || 0) + 1; out.push(Object.assign(it, { what: it.what + ` - moved ${to === under ? "under" : "over"} it`, fixed: true }));
    }
    return out;
  }
  /** one page's texts (the page in E.S now): the size, the safe zone, the contrast - fixed when o.fix, in one undo step -> how many were changed */
  function proofPage(E, o, pg, issues, where) {
    const S = E.S, D = E.D || root.PCDoc, px = (mm) => Math.round((mm / 25.4) * pg.dpi), m = px(o.safeMm), can = o.fix && D && D.rasterize; let changed = 0;
    const say = (it) => { if (where) { it.page = where; it.layer = `${it.layer} (${where})`; } issues.push(it); };
    const work = () => {
      for (let i = 0; i < S.layers.length; i++) {
        const L = S.layers[i]; if (!isText(L) || held(S, L)) continue;
        if (D && D.rasterize) D.rasterize(L);
        let b = alphaBox(L.canvas, 2); if (!b) continue;
        let pt = ptOf(L.text.size || 0, pg.dpi);
        // size
        if (pt < o.minPt) {
          if (can) { const was = pt; L.text = Object.assign({}, L.text, { size: Math.ceil((o.minPt / 72) * pg.dpi) }); D.rasterize(L); b = alphaBox(L.canvas, 2) || b; pt = ptOf(L.text.size, pg.dpi); L.ver = (L.ver || 0) + 1; changed++; say({ kind: "size", layer: L.name, what: `${was} pt is too small to read printed - made ${o.minPt} pt`, fixed: true }); }
          else say({ kind: "size", layer: L.name, what: `${pt} pt is too small to read printed (at least ${o.minPt} pt)` });
        }
        // the safe zone
        let mv = safeMove(b, S.w, S.h, m); const big = () => b.w > S.w - 2 * m || b.h > S.h - 2 * m;
        if (mv.dx || mv.dy || big()) {
          if (can) {
            // moved until it is wholly inside: text off the page is clipped where it is drawn, so its box is measured again after each move
            const was = L.text; let last = "";
            for (let k = 0; k < 12 && (mv.dx || mv.dy); k++) { const key = mv.dx + "," + mv.dy; if (key === last) break; last = key; L.text = Object.assign({}, L.text, { x: L.text.x + mv.dx, y: L.text.y + mv.dy }); D.rasterize(L); b = alphaBox(L.canvas, 2) || b; mv = safeMove(b, S.w, S.h, m); }
            // 3.528.0: wider or taller than the safe zone - made smaller to sit in it (down to minPt) instead of pushed about and given up
            for (let k = 0; k < 14 && (mv.dx || mv.dy || big()) && ptOf(L.text.size, pg.dpi) * 0.92 >= o.minPt && ptOf(L.text.size, pg.dpi) > pt * 0.5; k++) {
              L.text = Object.assign({}, L.text, { size: Math.round(L.text.size * 0.92) }); D.rasterize(L); b = alphaBox(L.canvas, 2) || b; mv = safeMove(b, S.w, S.h, m);
              for (let q = 0; q < 6 && (mv.dx || mv.dy); q++) { L.text = Object.assign({}, L.text, { x: L.text.x + mv.dx, y: L.text.y + mv.dy }); D.rasterize(L); b = alphaBox(L.canvas, 2) || b; const nx = safeMove(b, S.w, S.h, m); if (nx.dx === mv.dx && nx.dy === mv.dy) break; mv = nx; }
            }
            const small = L.text.size < was.size; L.ver = (L.ver || 0) + 1; changed++;
            say(mv.dx || mv.dy || big() ? { kind: "safe", layer: L.name, what: `too big to sit inside the ${o.safeMm} mm safe zone - make it smaller` } : { kind: "safe", layer: L.name, what: `was within ${o.safeMm} mm of the trim - ${small ? "made smaller and " : ""}moved inside the safe zone`, fixed: true });
          } else say({ kind: "safe", layer: L.name, what: `within ${o.safeMm} mm of the trim - a cut could clip it` });
        }
      }
      // 3.532.0: texts on top of each other - taken apart before the contrast is looked at where they end up
      for (const a of apart(E, { minPt: o.minPt, dpi: pg.dpi, safe: m, fix: can })) { if (a.moved) changed++; say(a.moved ? { kind: "overlap", layer: a.layer, what: `was on top of "${a.on}" - moved to free room${a.small ? " and made smaller" : ""}`, fixed: true } : { kind: "overlap", layer: a.layer, what: `is on top of "${a.on}" and there is no free room for it - shorten it, make one smaller or move them apart` }); }
      for (const r of rules(E, { m, fix: can })) { if (r.fixed) changed++; say(r); }
      for (let i = 0; i < S.layers.length; i++) {
        const L = S.layers[i]; if (!isText(L) || windowed(S, L)) continue; const b = alphaBox(L.canvas, 2); if (!b) continue;
        const pt = ptOf(L.text.size || 0, pg.dpi), bold = (+L.text.weight || 400) >= 600;
        // contrast
        // an outline already on it (strong enough to read) is the edge the eye reads: the text against its outline counts
        const tc = seen(L), bg = behind(E, S, i, b), st = L.styles && L.styles.stroke;
        const r = Math.max(ratio(tc, bg), st && st.on && (st.opacity == null || st.opacity >= 60) && st.color ? ratio(tc, hexRgb(st.color)) : 0), need = minRatio(pt, bold);
        if (r < need) {
          if (can) {
            // the outline contrasts with the TEXT (dark text -> a light outline, light text -> a dark one); the shadow lifts it off the picture
            const lightText = lum(tc) > 0.4, edge = lightText ? "#000000" : "#ffffff";
            const dressed = L.text.fx || (L.styles && ((L.styles.bevel && L.styles.bevel.on) || (L.styles.gradientOverlay && L.styles.gradientOverlay.on)));
            if (dressed) L.styles = Object.assign({}, L.styles || {}, { outerGlow: { on: true, color: edge, opacity: 0.85, size: Math.max(4, Math.round((L.text.size || 40) * 0.16)) } });   // 3.534.0: a preset keeps its look - a halo behind it
            else L.styles = Object.assign({}, L.styles || {}, { stroke: { on: true, size: Math.max(2, Math.round((L.text.size || 40) * 0.05)), color: edge, opacity: 85 }, shadow: { on: true, color: lightText ? "#000000" : "#ffffff", opacity: 45, distance: Math.round((L.text.size || 40) * 0.04), size: Math.round((L.text.size || 40) * 0.12), angle: 120 } });
            D.rasterize(L); L.ver = (L.ver || 0) + 1; changed++;
            say({ kind: "contrast", layer: L.name, what: `hard to read against what is behind it (${r.toFixed(1)} : 1, needs ${need}) - given ${dressed ? "a halo behind it (its preset stays)" : "an outline and a soft shadow"}`, fixed: true });
          } else say({ kind: "contrast", layer: L.name, what: `hard to read against what is behind it (${r.toFixed(1)} : 1, needs ${need})` });
        }
      }
      return changed > 0 ? undefined : false;   // nothing changed = no undo step
    };
    if (can && E.structOp) E.structOp("🔍 proof: text made to print", work); else work();   // 3.528.0: Ctrl+Z takes the proof's changes back
    return changed;
  }
  const isText = (L) => L && L.type === "text" && L.visible !== false && L.text && String(L.text.str || "").trim();
  async function proof(E, opts) {
    if (!E || !E.S || !E.S.w) throw new Error("open or design a piece first");
    const o = Object.assign({ safeMm: 5, bleedMm: 3, minPt: 9, fix: true }, opts || {}), S = E.S, pg = pageInfo(E);
    const issues = [], checks = [], words = [], layers = []; let changed = 0, nText = 0;
    if (E.pages && E.pages.settle) E.pages.settle();
    // 3.528.0: every side - a business card's back was never looked at, and the words on it were called missing
    const many = E.pages && E.pages.count && E.pages.count() > 1 && E.pages.eachPage, one = (p) => {
      const T = S.layers.filter(isText); nText += T.length; words.push(...T.map((L) => L.text.str));
      changed += proofPage(E, o, p && p.dpi ? { dpi: p.dpi } : pg, issues, many && p ? p.name : "");
      layers.push(...S.layers.filter(isText).map((L) => ({ page: many && p ? p.name : undefined, name: L.name, text: String(L.text.str).replace(/\s+/g, " ").slice(0, 120), pt: ptOf(L.text.size, (p && p.dpi) || pg.dpi) })));
    };
    if (many) { await E.pages.eachPage(async (p) => one(p)); if (E.refresh) E.refresh(); if (E.renderLayersPanel) E.renderLayersPanel(); } else one(null);
    // the words
    const miss = wordsMissing(o.words, words);
    if (miss.length) issues.unshift({ kind: "words", missing: miss, what: `not on the piece: ${miss.map((w) => `"${w}"`).join(", ")} - add them (editor_layer text)` }); else if ((o.words || []).length) checks.push(`all ${o.words.length} of the words you gave are on it`);
    if (nText) checks.push(`${nText} text layer(s)${many ? ` on ${E.pages.count()} pages` : ""} checked for size, safe zone, sitting on each other and contrast`);
    // the AI pictures
    const PD = root.PCDesign, W = PD && PD.waiting ? PD.waiting(E) : { on: [], lost: [] };
    if (W.on.length) issues.push({ kind: "pictures", what: `${W.on.length} AI picture(s) still on the way - proof again when they are in` });
    if (W.lost.length) issues.push({ kind: "pictures", what: `the AI picture for ${[...new Set(W.lost.map((p) => `"${p.name}"`))].join(", ")} was not made (${W.lost[0].why})` });
    if (!W.on.length && !W.lost.length) checks.push("every AI picture is in");
    // the press
    let pre = null;
    try { const r = E.dtpOut && E.dtpOut.exportDoc ? await E.dtpOut.exportDoc("pdf", { preflightOnly: true, download: false, print: { bleedMm: o.bleedMm, crop: true, cmyk: true, std: "x4" } }) : null; pre = r && r.preflight ? r.preflight : null; } catch (e) { pre = null; }
    const notes = [], blank = [...new Set(words.join(" ").match(/\[(?:your )?(?:phone|mobile|email|e-mail|address|website|web address|name|date|time|venue|place|price|company|url|social)[^\]\n]{0,24}\]/gi) || [])];
    if (blank.length) notes.push(`${blank.join(", ")} ${blank.length > 1 ? "are" : "is"} still to be filled in - tell me what goes there, or say "take it out"`);   // 3.535.0
    if (pre) {   // an error stops the job; a warning is a note for Tim (a poster's 150 ppi picture is fine seen from a metre or more)
      for (const it of (pre.list || [])) { if (it.level === "error") issues.push({ kind: "print", what: it.msg }); else if (it.level === "warn") notes.push(it.code === "lowres" || /ppi/.test(it.msg) ? it.msg + " (fine for a poster seen from a metre or more; for close viewing make it at 300 dpi)" : it.msg); }
      checks.push(`print preflight: ${pre.errors || 0} error(s), ${pre.warnings || 0} warning(s)`);
    }
    if (changed && E.render) { try { E.render(); } catch (e) { /* fine */ } }
    const open = issues.filter((x) => !x.fixed);
    return { ok: !open.length, issues, checks, notes, fixed: issues.filter((x) => x.fixed).length, preflight: pre ? { errors: pre.errors || 0, warnings: pre.warnings || 0 } : null, page: pg, texts: layers };
  }
  async function printPdf(E, opts) {
    if (!E || !E.dtpOut || !E.dtpOut.exportDoc) throw new Error("the PDF export (pcdtpout.js) is not loaded");
    const o = Object.assign({ bleedMm: 3 }, opts || {}), S = E.S;
    const r = await E.dtpOut.exportDoc("pdf", { name: o.name || String(S.bgiName || S.name || "design").replace(/\.bgi$/i, "") + " - print", download: false, print: { bleedMm: o.bleedMm, crop: true, reg: false, slug: false, cmyk: true, press: "coated" } });
    if (!r || !r.name) throw new Error("the print PDF was not made (see the editor's log)");
    // what the export says it made: print-ready (MediaBox / BleedBox / TrimBox + crop marks), CMYK, the bleed (pt)
    return { file: r.name, url: "/api/dtp/file/" + encodeURIComponent(r.name), size: r.size, bleedMm: o.bleedMm, page: pageInfo(E), printReady: !!r.print, cmyk: !!r.cmyk, bleedPt: r.bleed || 0 };
  }
  const api = Object.assign({ proof, printPdf, alphaBox, apart }, pure);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PCProof = api;
})(typeof window !== "undefined" ? window : globalThis);
