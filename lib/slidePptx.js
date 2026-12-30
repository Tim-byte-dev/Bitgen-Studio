// bitGen Studio — lib/slidePptx.js (2.831.0): 🎞 SLIDES -> a PowerPoint file (.pptx) with pptxgenjs (MIT).
//
// Every slide: its background, text boxes (font, size, colour, bold / italic / underline, alignment, bullets - each line a
// paragraph), shapes (with their words), pictures (cover = cropped to fill, contain = fitted), the speaker notes. Empty
// placeholders are left out. The deck is 1280 x 720 (or 960 x 720) slide px = 96 px an inch (13.33 x 7.5 in widescreen).
// 3.520.0 (Tim: "please audit slides"): a "cover" / "contain" picture went out squashed into its box (the library measures the box,
// not the picture) - the crop is worked out here (slidecore picRect); a line sat aslant in its box; numbered lists and levels;
// a table's column widths and margins; the deck's own colours + fonts in the file's theme (new things made in PowerPoint match);
// the title is a real title (the outline, a screen reader); a chart's gaps, quiet grid lines.
"use strict";
const SC = require("../ext/slidesdock/slidecore.js"), SM = require("../ext/slidesdock/slidemorph.js");

const PX = 96;                                          // slide px an inch
const inch = (v) => Math.round(v / PX * 1000) / 1000;
const hex = (c) => String(c || "#000000").replace(/^#/, "").toUpperCase();
const PT = 0.75;                                       // a slide px = 0.75 pt (96 dpi)
const SHAPE = { rect: "rect", round: "roundRect", ellipse: "ellipse", triangle: "triangle", diamond: "diamond", rarrow: "rightArrow", larrow: "leftArrow", star: "star5", line: "line" };

/** the size (w x h) of a data: picture - PNG / JPEG / GIF / WebP headers (for "cover" cropping) */
function imageSize(dataUrl) {
  try {
    const b = Buffer.from(String(dataUrl).split(",")[1] || "", "base64");
    if (b[0] === 0x89 && b[1] === 0x50) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
    if (b[0] === 0x47 && b[1] === 0x49) return { w: b.readUInt16LE(6), h: b.readUInt16LE(8) };
    if (b.slice(0, 4).toString() === "RIFF" && b.slice(8, 12).toString() === "WEBP") {
      const k = b.slice(12, 16).toString();
      if (k === "VP8 ") return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
      if (k === "VP8L") { const v = b.readUInt32LE(21); return { w: (v & 0x3fff) + 1, h: ((v >> 14) & 0x3fff) + 1 }; }
      if (k === "VP8X") return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
    }
    if (b[0] === 0xff && b[1] === 0xd8) {
      let i = 2;
      while (i < b.length) { if (b[i] !== 0xff) { i++; continue; } const m = b[i + 1], len = b.readUInt16BE(i + 2); if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) }; i += 2 + len; }
    }
  } catch (e) { /* unknown */ }
  return null;
}
/** a text item's paragraphs as pptxgenjs runs (3.520.0: a line's level, • / 1. 2. 3.; every line a paragraph of its own) */
function runs(it, deck) {
  const L = SC.textLook(it, deck), ps = SC.paras(it.text, L);
  return ps.map((p, i) => {
    const o = { breakLine: i < ps.length - 1 };
    if (p.lvl) o.indentLevel = p.lvl;
    if (p.mark) { const indent = Math.round(L.size * PT * SC.markW(L)); o.bullet = L.bullets === "num" ? { type: "number", indent } : p.lvl % 2 ? { characterCode: "2013", indent } : { indent }; }
    return { text: p.t, options: o };
  });
}
function textOpts(it, deck) {
  const L = SC.textLook(it, deck);
  return { fontFace: L.font, fontSize: Math.max(4, Math.round(L.size * PT * 10) / 10), color: hex(L.color), bold: L.b, italic: L.i, underline: L.u ? { style: "sng" } : undefined,
    align: L.align === "justify" ? "justify" : L.align, valign: L.valign, margin: 3, fit: "none" };
}
/** 2.835.0: a table item -> slide.addTable (the header row filled with the accent, banded rows, thin lines, equal columns) */
const rgbaHex = (c) => { const m = /^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/.exec(c || ""); return m ? { color: [m[1], m[2], m[3]].map((v) => (+v).toString(16).padStart(2, "0")).join("").toUpperCase(), transparency: Math.round((1 - +m[4]) * 100) } : null; };
function tableOut(sl, it, deck, box) {
  const L = SC.tableLook(it, deck), rows = it.rows || [[""]];
  const band = L.band ? rgbaHex(L.band) : null;
  const cells = rows.map((r, i) => r.map((c) => {
    const hd = i === 0 && L.hasHead, o = { bold: hd, color: hex(hd ? L.headColor : L.color) };
    if (hd) o.fill = { color: hex(L.head) }; else if (band && i % 2 === (L.hasHead ? 0 : 1)) o.fill = band;
    return { text: String(c == null ? "" : c), options: o };
  }));
  const mg = Math.max(1, Math.round(L.size * PT * 4.5) / 10), mv = Math.max(1, Math.round(L.size * PT * 2.5) / 10);      // the page's 0.25em 0.45em, in points
  sl.addTable(cells, Object.assign({}, box, { colW: SC.colsOf(it).map((c) => Math.round(box.w * c * 1000) / 1000), rowH: SC.rowHeights(it, L.size, (t) => t.split("\n").length).map((h) => Math.round(h / PX * 1000) / 1000),
    fontFace: L.font, fontSize: Math.max(4, Math.round(L.size * PT * 10) / 10), valign: "middle", margin: [mv, mg, mv, mg], border: { type: "solid", pt: 0.75, color: hex(L.line) } }));
}
/** 2.835.0: a chart item -> slide.addChart (column / bar = bar with its direction; line, area, pie, doughnut) in the theme's colours */
function chartOut(pres, sl, it, deck, box) {
  const c = it.chart || {}, T = SC.theme(deck), CT = pres.ChartType || pres.charts || {};
  const kind = { column: "bar", bar: "bar", line: "line", area: "area", pie: "pie", doughnut: "doughnut" }[c.type] || "bar";
  const pie = kind === "pie" || kind === "doughnut";
  const series = (c.series || []).slice(0, pie ? 1 : 8);
  if (!series.length || !(c.cats || []).length) return;
  const data = series.map((s) => ({ name: s.name, labels: c.cats.slice(), values: s.values.map((v) => (v == null ? "" : v)) }));     // "" = a gap
  const fs = Math.max(8, Math.round(Math.min(it.w, it.h) / 20 * PT));
  const o = Object.assign({}, box, { chartColors: SC.chartColors(deck).map(hex), showLegend: c.legend !== false && (series.length > 1 || pie), legendPos: "b", legendFontSize: fs, legendFontFace: T.font, legendColor: hex(T.text),
    showTitle: !!c.title, title: c.title || undefined, titleFontSize: fs + 2, titleColor: hex(T.text), titleFontFace: T.font,
    catAxisLabelColor: hex(T.text), valAxisLabelColor: hex(T.text), catAxisLabelFontSize: fs, valAxisLabelFontSize: fs, catAxisLabelFontFace: T.font, valAxisLabelFontFace: T.font });
  if (!pie) { const g = SC.contrast(T.bg) === "#ffffff" ? "4A4F57" : "D4D7DC"; o.valGridLine = { style: "solid", size: 0.75, color: g }; o.catGridLine = { style: "none" }; o.catAxisLineShow = true; o.valAxisLineShow = false; }
  if (kind === "bar") o.barDir = c.type === "bar" ? "bar" : "col";
  if (pie) { o.showPercent = true; o.dataLabelColor = "FFFFFF"; }
  sl.addChart(CT[kind] || kind, data, o);
}
async function toPptx(deckIn) {
  const deck = SC.clean(deckIn), PptxGenJS = require("pptxgenjs"), pres = new PptxGenJS(), known = SM.names(deck);      // 3.578.0: the names Morph goes by in PowerPoint
  pres.defineLayout({ name: "BITGEN", width: deck.w / PX, height: deck.h / PX }); pres.layout = "BITGEN";
  { const T = SC.theme(deck); pres.theme = { headFontFace: T.titleFont, bodyFontFace: T.font }; }
  pres.author = "bitGen Studio"; pres.company = "bitGen Studio"; pres.title = SC.titleOf(deck.slides[0]) || "Presentation";
  for (const s of deck.slides) {
    const sl = pres.addSlide();
    sl.background = { color: hex(SC.bgOf(s, deck)) };
    if (s.hidden) sl.hidden = true;
    for (const it of s.items) {
      const box = { x: inch(it.x), y: inch(it.y), w: inch(it.w), h: inch(it.h) }, named = it.role === "title" ? { objectName: NAMES.title } : known.has(it.id) ? { objectName: known.get(it.id) } : it.role && NAMES[it.role] ? { objectName: NAMES[it.role] } : it.name ? { objectName: it.name } : null; if (it.rot) box.rotate = it.rot;
      if (it.type === "text") { if (!String(it.text || "").trim()) continue; sl.addText(runs(it, deck), Object.assign({}, box, named, textOpts(it, deck))); }
      else if (it.type === "shape") {
        const K = SC.shapeLook(it, deck), o = Object.assign({}, box, named, { shape: SHAPE[it.shape] || "rect" });
        if (it.shape === "line" && K.fill === "none" && K.line === "none") continue;      // nothing to see
        if (it.shape === "line") { o.y = inch(it.y + it.h / 2); o.h = 0; o.line = { color: hex(K.fill === "none" ? K.line : K.fill), width: Math.max(1, it.lw || 4) * PT }; }
        else { o.fill = K.fill === "none" ? { type: "none" } : { color: hex(K.fill) }; o.line = K.line === "none" || !K.lw ? { type: "none" } : { color: hex(K.line), width: K.lw * PT }; if (it.shape === "round") o.rectRadius = Math.min(box.w, box.h) * 0.12; }
        if (String(it.text || "").trim()) sl.addText(runs(it, deck), Object.assign(o, textOpts(it, deck)));
        else sl.addShape(o.shape, o);
      } else if (it.type === "table") tableOut(sl, it, deck, Object.assign({}, box, named));              // 2.835.0: a real PowerPoint table
      else if (it.type === "chart") chartOut(pres, sl, it, deck, Object.assign({}, box, named));          // 2.835.0: a real PowerPoint chart
      else if (it.type === "image") {
        const data = it.src && deck.media[it.src.slice(6)]; if (!data) continue;
        const sz = imageSize(data), o = Object.assign({}, box, named, { data });
        if (sz && sz.w && sz.h) {
          const R = SC.picRect(it, sz.w, sz.h), kx = R.w / R.sw, ky = R.h / R.sh;          // slide px a picture px
          Object.assign(o, { x: inch(R.x), y: inch(R.y), w: inch(R.w), h: inch(R.h) });
          if (R.sw < sz.w - 0.5 || R.sh < sz.h - 0.5) { o.w = sz.w * kx / PX; o.h = sz.h * ky / PX; o.sizing = { type: "crop", x: R.sx * kx / PX, y: R.sy * ky / PX, w: R.w / PX, h: R.h / PX }; }
        }
        sl.addImage(o);
      }
    }
    if (s.notes && s.notes.trim()) sl.addNotes(s.notes);
  }
  const buf = await pres.write({ outputType: "nodebuffer" });
  return oneOfEach(await withNames(await withTheme(await withTransitions(buf, deck), deck), deck, known));
}
const NAMES = { title: "Title", sub: "Subtitle", body: "Content", body2: "Content 2" };
/** 3.520.0: the deck's colours in the file's theme; the title box a title placeholder; bullets in the accent */
async function withTheme(buf, deck) {
  const JSZip = require("jszip"), z = await JSZip.loadAsync(buf), T = SC.theme(deck), set = { dk1: T.text, lt1: T.bg, dk2: T.title, lt2: T.bg, accent1: T.accent, accent2: T.accent2 || "#e8743b" };
  for (const f of z.file(/^ppt\/theme\/theme\d+\.xml$/)) {
    let x = await f.async("string");
    for (const [k, c] of Object.entries(set)) x = x.replace(new RegExp(`<a:${k}>[\\s\\S]*?</a:${k}>`), `<a:${k}><a:srgbClr val="${hex(c)}"/></a:${k}>`);
    z.file(f.name, x);
  }
  for (let i = 0; i < deck.slides.length; i++) {
    const f = z.file(`ppt/slides/slide${i + 1}.xml`); if (!f) continue;
    let x = await f.async("string");
    x = x.replace(/<p:cNvPr id="(\d+)" name="Title"([\s\S]*?)<p:cNvSpPr[^>]*?(?:\/>|>[\s\S]*?<\/p:cNvSpPr>)<p:nvPr>?[\s\S]*?(?:<\/p:nvPr>|\/>)/, (m, id, mid) => `<p:cNvPr id="${id}" name="Title"${mid}<p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="title"/></p:nvPr>`);
    x = x.replace(/(<a:buSzPct val="100000"\/>)/g, `<a:buClr><a:srgbClr val="${hex(T.accent)}"/></a:buClr>$1`);
    z.file(f.name, x);
  }
  return z.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}
// 2.832.0: pptxgenjs writes no slide transitions - each slide's goes into its XML (<p:transition> before </p:sld>)
const TRANS = { fade: '<p:fade/>', push: '<p:push dir="l"/>', wipe: '<p:wipe dir="r"/>', zoom: '<p:zoom/>' };
/** 3.578.0: with its own time (PowerPoint 2010 on), Morph (2016 on; an older one fades) and "goes on after … s" */
function transXml(s, before, deck) {
  const kind = s.transition, t = TRANS[kind], dur = Math.round(SM.secs(s) * 1000), adv = s.stay ? ` advTm="${Math.round(s.stay * 1000)}"` : "", MC = "http://schemas.openxmlformats.org/markup-compatibility/2006", P14 = 'xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main"';
  if (kind === "morph") return `<mc:AlternateContent xmlns:mc="${MC}"><mc:Choice xmlns:p159="http://schemas.microsoft.com/office/powerpoint/2015/09/main" Requires="p159"><p:transition spd="slow" p14:dur="${dur}"${adv} ${P14}><p159:morph option="${before && SM.byWord(before, s, deck) ? "byWord" : "byObject"}"/></p:transition></mc:Choice><mc:Fallback><p:transition spd="slow"${adv}><p:fade/></p:transition></mc:Fallback></mc:AlternateContent>`;
  if (!t) return adv ? `<p:transition${adv}/>` : "";
  if (s.tsec) return `<mc:AlternateContent xmlns:mc="${MC}"><mc:Choice ${P14} Requires="p14"><p:transition spd="med" p14:dur="${dur}"${adv}>${t}</p:transition></mc:Choice><mc:Fallback><p:transition spd="med"${adv}>${t}</p:transition></mc:Fallback></mc:AlternateContent>`;
  return `<p:transition spd="med"${adv}>${t}</p:transition>`;
}
async function withTransitions(buf, deck) {
  const shown = deck.slides.filter((s) => !s.hidden), X = deck.slides.map((s) => transXml(s, shown[shown.indexOf(s) - 1], deck)); if (!X.some(Boolean)) return buf;
  const JSZip = require("jszip"), z = await JSZip.loadAsync(buf);
  for (let i = 0; i < deck.slides.length; i++) {
    const t = X[i], f = z.file(`ppt/slides/slide${i + 1}.xml`); if (!t || !f) continue;
    let x = await f.async("string"); if (/<p:transition/.test(x)) continue;
    x = /<p:timing/.test(x) ? x.replace(/<p:timing/, () => `${t}<p:timing`) : x.replace(/<\/p:sld>\s*$/, () => `${t}</p:sld>`);
    z.file(`ppt/slides/slide${i + 1}.xml`, x);
  }
  return z.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}
/** a picture that is on many slides is in the file once (3.578.0: a Morph deck has its pictures on every slide - 21 slides were 68 MB, now 7) */
async function oneOfEach(buf) {
  const JSZip = require("jszip"), H = require("crypto"), z = await JSZip.loadAsync(buf), first = new Map(), to = new Map();
  for (const f of z.file(/^ppt\/media\/[^/]+$/)) { const k = H.createHash("sha1").update(await f.async("nodebuffer")).digest("hex") + "." + f.name.split(".").pop(), n = f.name.split("/").pop(); if (first.has(k)) to.set(n, first.get(k)); else first.set(k, n); }
  if (!to.size) return buf;
  for (const f of z.file(/^ppt\/slides\/_rels\/[^/]+\.rels$/)) { const x = await f.async("string"), y = x.replace(/(Target="\.\.\/media\/)([^"]+)"/g, (m, a, n) => a + (to.get(n) || n) + '"'); if (y !== x) z.file(f.name, y); }
  const used = (await Promise.all(z.file(/\.rels$/).map((f) => f.async("string")))).join("\n"); for (const n of to.keys()) if (!used.includes("media/" + n + '"')) z.remove("ppt/media/" + n);      // (a layout or a chart may point at one too)
  return z.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}
/** the title keeps the name "Title" until it is a placeholder (withTheme); then it gets the one Morph goes by */
async function withNames(buf, deck, known) {
  const L = deck.slides.map((s) => s.items.find((i) => i.role === "title" && known.has(i.id))); if (!L.some(Boolean)) return buf; const JSZip = require("jszip"), z = await JSZip.loadAsync(buf), esc = (t) => t.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  for (let i = 0; i < L.length; i++) { const f = L[i] && z.file(`ppt/slides/slide${i + 1}.xml`); if (f) z.file(f.name, (await f.async("string")).replace(/(<p:cNvPr id="\d+" name=")Title"/, (m, a) => `${a}${esc(known.get(L[i].id))}"`)); }
  return z.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}
module.exports = { toPptx, imageSize, inch, withTransitions, withTheme, transXml, tableOut, chartOut };
