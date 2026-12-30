/* ext/slidesdock/slidedraw.js — 🎞 SLIDES (2.832.0): a slide DRAWN ON A CANVAS - window.SlideDraw. The PDF's pages (and any
 * picture of a slide) - the same looks as the DOM slide (slidesdock.js renderSlide): the background, text wrapped word by word
 * in the box (alignment, top / middle / bottom, bullets in the accent, bold / italic / underline), shapes as their paths (fill,
 * outline), pictures (cover / contain), rotation.
 *   draw(ctx, slide, deck, scale, images)   images = {src: HTMLImageElement} (load first with loadImages)
 *   loadImages(deck, slides) -> Promise<{src: img}>
 *   wrap(ctx, text, width) -> lines           (pure given a ctx with measureText; Node-tested with a stand-in)
 *   toCanvas(slide, deck, width) -> Promise<canvas>
 */
(function (root) {
  "use strict";
  const K = () => root.SlideCore || (typeof module !== "undefined" && module.exports ? require("./slidecore.js") : null);
  /** a paragraph's lines in `width` px, broken where the page breaks them: at spaces, after a hyphen, between Chinese / Japanese /
   *  Thai letters; a word longer than a line is cut (3.520.0: also when it is not the line's first - it ran out of the box) */
  const WIDE = /[\u0e00-\u0e7f\u3000-\u30ff\u3400-\u9fff\uac00-\ud7a3\uf900-\ufaff\uff00-\uffef]/;
  function wrap(ctx, text, width) {
    const out = [], words = [];
    for (const w of String(text).split(/(\s+)/)) {
      if (!w) continue;
      if (/^\s/.test(w)) { words.push(w); continue; }
      let part = "";
      for (const ch of w) { if (WIDE.test(ch)) { if (part && !/^[、。，．）」』】！？ー\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]$/.test(ch)) { words.push(part); part = ""; } part += ch; } else { if (part && WIDE.test(part[part.length - 1])) { words.push(part); part = ""; } part += ch; if (ch === "-" && part.length > 1) { words.push(part); part = ""; } } }
      if (part) words.push(part);
    }
    const W = (t) => ctx.measureText(t.replace(/\s+$/, "")).width;
    let line = "";
    for (const w of words) {
      if (W(line + w) <= width) { line += w; continue; }
      if (line.trim()) { out.push(line.replace(/\s+$/, "")); line = ""; if (/^\s+$/.test(w)) continue; }
      if (W(line + w) <= width) { line += w; continue; }
      let part = line;                                     // one long word: cut it
      for (const ch of w) { if (part && ctx.measureText(part + ch).width > width) { out.push(part); part = ""; } part += ch; }
      line = part;
    }
    out.push(line.replace(/\s+$/, ""));
    return out;
  }
  /** 3.578.0: where every line of a text stands: {L (its look), font, accent, rows: [{t, x, y (its foot), mark, mx, gap (more between two words), wide}]} - for the slide and for a morph (slidemorph.js) */
  function layout(g, it, deck, box) {
    const L = K().textLook(it, deck), T = K().theme(deck), pad = 4, w = box.w - pad * 2, font = `${L.i ? "italic " : ""}${L.b ? "700" : "400"} ${L.size}px '${L.font}', sans-serif`;
    g.font = font; const lh = L.size * 1.2, em = L.size, mw = K().markW(L) * em, rows = [], out = [];
    for (const p of K().paras(it.text, L)) {
      const ind = p.lvl * 1.1 * em + (p.mark ? mw : 0);
      if (!p.t) { rows.push({ t: "", ind }); continue; }
      const ls = wrap(g, p.t, Math.max(em, w - ind)); ls.forEach((t, i) => rows.push({ t, ind, mark: i === 0 ? p.mark : "", last: i === ls.length - 1 }));
    }
    const total = rows.length * lh;
    let y = box.y + pad + (L.valign === "middle" ? (box.h - pad * 2 - total) / 2 : L.valign === "bottom" ? box.h - pad * 2 - total : 0);
    for (const r of rows) {
      if (r.t) {
        // 3.520.0: the page's text-indent sits in the line, so a centred / right line moves with its mark
        const tw = g.measureText(r.t).width, x0 = box.x + pad + r.ind, room = w - r.ind;
        let x = L.align === "center" ? x0 + (room - tw) / 2 : L.align === "right" ? x0 + room - tw : x0;
        if (r.mark && L.align === "center") x = box.x + pad + (r.ind - mw) + (w - (r.ind - mw) - (tw + mw)) / 2 + mw;
        const gaps = L.align === "justify" && !r.last ? (r.t.match(/ /g) || []).length : 0;
        out.push({ t: r.t, x, y: y + L.size * 0.95, mark: r.mark || "", mx: x - mw, gap: gaps ? Math.max(0, room - tw) / gaps : 0, wide: gaps ? room : tw });
      }
      y += lh;
    }
    return { L, font, accent: T.accent, rows: out };
  }
  function drawText(g, it, deck, box) {
    const o = layout(g, it, deck, box), L = o.L; g.font = o.font; g.textBaseline = "alphabetic";
    g.save(); g.beginPath(); g.rect(box.x, box.y, box.w, box.h); g.clip();
    for (const r of o.rows) {
      if (r.mark) { g.fillStyle = o.accent; g.fillText(r.mark, r.mx, r.y); }
      g.fillStyle = L.color;
      if (r.gap && "wordSpacing" in g) { g.wordSpacing = r.gap + "px"; g.fillText(r.t, r.x, r.y); g.wordSpacing = "0px"; }
      else g.fillText(r.t, r.x, r.y);
      if (L.u) { g.fillRect(r.x, r.y + L.size * 0.1, r.wide, Math.max(1, L.size / 16)); }
    }
    g.restore();
  }
  /** 2.835.0: a table - its columns, rows as high as their words need, the header in the accent, banded rows, lines; words wrapped */
  function drawTable(g, it, deck) {
    const L = K().tableLook(it, deck), rows = it.rows || [[""]], cw = K().colsOf(it).map((c) => c * it.w), pad = Math.max(3, L.size * 0.45), lh = L.size * 1.2;
    const font = (hd) => { g.font = `${hd ? "bold " : ""}${L.size}px "${L.font}", sans-serif`; }, cut = {};
    const hs = K().rowHeights(it, L.size, (t, j, i) => { font(i === 0 && L.hasHead); return (cut[i + "," + j] = t ? [].concat(...t.split("\n").map((p) => wrap(g, p, Math.max(L.size, cw[j] - pad * 2)))) : []).length; });
    let y = it.y;
    for (let i = 0; i < rows.length; i++) {
      let x = it.x; const rh = hs[i], hd = i === 0 && L.hasHead, bg = hd ? L.head : L.band && i % 2 === (L.hasHead ? 0 : 1) ? L.band : null;
      for (let j = 0; j < cw.length; j++) {
        const w = cw[j], lines = cut[i + "," + j] || [];
        if (bg) { g.fillStyle = bg; g.fillRect(x, y, w, rh); }
        g.strokeStyle = L.line; g.lineWidth = 1; g.strokeRect(x, y, w, rh);
        if (lines.length) {
          g.save(); g.beginPath(); g.rect(x, y, w, rh); g.clip(); font(hd); g.fillStyle = hd ? L.headColor : L.color; g.textBaseline = "alphabetic";
          const top = y + (rh - lines.length * lh) / 2; lines.forEach((ln, k) => g.fillText(ln, x + pad, top + (k + 0.8) * lh));
          g.restore();
        }
        x += w;
      }
      y += rh;
    }
  }
  function drawItem(g, it, deck, images) {
    const box = { x: it.x, y: it.y, w: it.w, h: it.h };
    g.save();
    if (it.rot) { const cx = it.x + it.w / 2, cy = it.y + it.h / 2; g.translate(cx, cy); g.rotate(it.rot * Math.PI / 180); g.translate(-cx, -cy); }
    if (it.type === "text") drawText(g, it, deck, box);
    else if (it.type === "shape") {
      const S = K().shapeLook(it, deck), line = it.shape === "line", P2 = root.Path2D, D = root.DOMMatrix;
      const p = new P2(); p.addPath(new P2(K().shapePath(it.shape)), new D().translate(it.x, it.y).scale(it.w / 100, it.h / 100));
      if (!line && S.fill !== "none") { g.fillStyle = S.fill; g.fill(p); }
      const stroke = line ? (S.fill === "none" ? S.line : S.fill) : S.line, sw = line ? Math.max(1, it.lw || 4) : S.lw;
      if (stroke !== "none" && sw) { g.strokeStyle = stroke; g.lineWidth = sw; g.lineJoin = "round"; g.stroke(p); }
      if (String(it.text || "")) drawText(g, it, deck, box);
    } else if (it.type === "table") drawTable(g, it, deck);                 // 2.835.0
    else if (it.type === "chart") { const im = images && images["chart:" + it.id]; if (im && im.naturalWidth) g.drawImage(im, it.x, it.y, it.w, it.h); }
    else if (it.type === "image") {
      const im = images && images[it.src];
      if (im && im.naturalWidth) {
        const R = K().picRect(it, im.naturalWidth, im.naturalHeight);      // 3.520.0: cover / contain / fill + crop, one rule for all
        g.drawImage(im, R.sx, R.sy, R.sw, R.sh, R.x, R.y, R.w, R.h);
      }
    }
    g.restore();
  }
  function draw(g, slide, deck, scale, images) {
    g.save(); g.scale(scale, scale);
    g.fillStyle = K().bgOf(slide, deck); g.fillRect(0, 0, deck.w, deck.h);
    for (const it of slide.items) {
      if (it.type === "text" && !String(it.text || "")) continue;          // an empty placeholder: nothing
      drawItem(g, it, deck, images);
    }
    g.restore();
  }
  function loadImages(deck, slides) {
    const want = new Set(); for (const s of slides || deck.slides) for (const it of s.items) if (it.type === "image" && it.src) want.add(it.src);
    const out = {};
    // 2.835.0: a chart = its SVG (slidedata.js, the spreadsheet's chart engine) as a picture
    const charts = []; for (const s of slides || deck.slides) for (const it of s.items) if (it.type === "chart") charts.push(it);
    const svgOf = (it) => { try { return root.H3SlideData ? root.H3SlideData.chartSvg(it, deck) : null; } catch (e) { return null; } };
    const chartsReady = charts.length && root.H3SlideData ? root.H3SlideData.engine() : Promise.resolve();
    return chartsReady.then(() => Promise.all(charts.map((it) => new Promise((res) => {
      const svg = svgOf(it); if (!svg) return res();
      const im = new root.Image(); im.onload = () => { out["chart:" + it.id] = im; res(); }; im.onerror = () => res(); im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    })))).then(() => Promise.all([...want].map((src) => new Promise((res) => {
      const u = src.startsWith("media:") ? deck.media[src.slice(6)] : ""; if (!u) return res();
      const im = new root.Image(); im.onload = () => { out[src] = im; res(); }; im.onerror = () => res(); im.src = u;
    })))).then(() => out);
  }
  async function toCanvas(slide, deck, width) {
    const c = root.document.createElement("canvas"), k = (width || 1920) / deck.w;
    c.width = Math.round(deck.w * k); c.height = Math.round(deck.h * k);
    try { if (root.document.fonts && root.document.fonts.ready) await root.document.fonts.ready; } catch (e) { /* fine */ }
    draw(c.getContext("2d"), slide, deck, k, await loadImages(deck, [slide]));
    return c;
  }
  const api = { wrap, layout, draw, drawItem, drawTable, loadImages, toCanvas };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.document) root.SlideDraw = api;
})(typeof window !== "undefined" ? window : globalThis);
