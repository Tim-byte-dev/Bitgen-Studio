// bitGen Studio — lib/slidePptxIn.js (2.832.0): 🎞 SLIDES - a PowerPoint file (.pptx) opened as a deck.
//
// Tim: "yes please go ahead wth part 2". Read with JSZip + @xmldom/xmldom (both MIT): presentation.xml (the slide size and
// order), each slide's shapes / text boxes / pictures / groups / connectors, placeholders' places + text sizes taken from the
// slide's layout and master when the slide leaves them out, the theme's colours (schemeClr + lumMod / lumOff / tint / shade),
// solid backgrounds, bullets (a:buChar / a body placeholder), alignment, bold / italic / underline, font, size, the speaker
// notes, hidden slides, the transition, tables and charts (2.835.0). SmartArt and video are left out and counted in `notes`.
// 3.520.0 (Tim: "please audit slides"): the template counts. A text box's looks come from its runs, its own list style, the
// layout's box, the master's box and the master's text styles, level by level (a dark design came in white with dark words);
// the file's colours and fonts become the presentation's own theme; the bars, logos and pictures of the layout and the master
// come in under the slide's things (locked: a click goes through them); picture backgrounds; pictures in a layout's place; crops;
// lines at any angle; freeforms (as drawings); levels, numbered lists; a table's column widths; any slide size, not stretched.
// What cannot be kept is counted and said - what is left out, and what comes in simpler.
//   fromPptx(buffer) -> {deck (slidecore's shape, cleaned), notes: [words]}
"use strict";
const path = require("path");
const SC = require("../ext/slidesdock/slidecore.js");

const A = "http://schemas.openxmlformats.org/drawingml/2006/main";
const P = "http://schemas.openxmlformats.org/presentationml/2006/main";
const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const C = "http://schemas.openxmlformats.org/drawingml/2006/chart";
const PRST = { rect: "rect", roundRect: "round", snipRoundRect: "round", round2SameRect: "round", ellipse: "ellipse", triangle: "triangle", rtTriangle: "triangle", diamond: "diamond", rightArrow: "rarrow", leftArrow: "larrow", star5: "star", star4: "star", star6: "star", line: "line", straightConnector1: "line",
  // 3.520.0: the flow chart's boxes and close relatives
  flowChartProcess: "rect", flowChartDecision: "diamond", flowChartConnector: "ellipse", flowChartTerminator: "round", flowChartAlternateProcess: "round", round1Rect: "round", round2DiagRect: "round", snip1Rect: "rect", snip2SameRect: "rect", notchedRightArrow: "rarrow", star8: "star", star7: "star", star10: "star", star12: "star" };
const TURNED = { upArrow: -90, downArrow: 90 };            // an arrow to the right, turned
const MIME = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", svg: "image/svg+xml" };

function parse(xml) {
  const { DOMParser } = require("@xmldom/xmldom");
  return new DOMParser({ errorHandler: { warning() {}, error() {}, fatalError() {} } }).parseFromString(xml, "text/xml");
}
const kids = (el, ns, name) => { const o = []; if (!el) return o; for (let c = el.firstChild; c; c = c.nextSibling) if (c.nodeType === 1 && c.localName === name && (!ns || c.namespaceURI === ns)) o.push(c); return o; };
const kid = (el, ns, name) => kids(el, ns, name)[0] || null;
const path1 = (el, ...steps) => { let e = el; for (const [ns, n] of steps) { e = kid(e, ns, n); if (!e) return null; } return e; };
const attr = (el, n) => (el && el.getAttribute(n)) || "";
const num = (v, d) => (v === "" || v == null || isNaN(+v) ? d : +v);
const deg = (v) => { const a = ((Math.round(v) % 360) + 360) % 360; return a > 180 ? a - 360 : a; };
const hex2 = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");

/** the colour of an a:solidFill / a:srgbClr / a:schemeClr … with its lum / tint / shade changes */
function colorOf(fill, theme, map) {
  if (!fill) return null;
  let c = kid(fill, A, "srgbClr") || kid(fill, A, "schemeClr") || kid(fill, A, "sysClr") || kid(fill, A, "prstClr");
  if (!c && /Clr$/.test(fill.localName || "")) c = fill;
  if (!c && fill.localName === "gradFill") { const gs = kids(kid(fill, A, "gsLst"), A, "gs").sort((a, b) => num(attr(a, "pos"), 0) - num(attr(b, "pos"), 0)); return gs.length ? colorOf(gs[Math.floor((gs.length - 1) / 2)], theme, map) : null; }   // 3.520.0: its middle colour
  if (!c && fill.localName === "pattFill") return colorOf(kid(fill, A, "fgClr"), theme, map);
  if (!c) return null;
  let rgb = null;
  if (c.localName === "srgbClr") rgb = attr(c, "val");
  else if (c.localName === "sysClr") rgb = attr(c, "lastClr") || (attr(c, "val") === "window" ? "FFFFFF" : "000000");
  else if (c.localName === "prstClr") rgb = { black: "000000", white: "FFFFFF", red: "FF0000", green: "008000", blue: "0000FF", yellow: "FFFF00", gray: "808080" }[attr(c, "val")] || "000000";
  else { let k = attr(c, "val"); k = (map && map[k]) || { tx1: "dk1", bg1: "lt1", tx2: "dk2", bg2: "lt2" }[k] || k; rgb = theme[k] || null; }
  if (!/^[0-9a-f]{6}$/i.test(rgb || "")) return null;
  let [r, g, b] = [0, 2, 4].map((i) => parseInt(rgb.slice(i, i + 2), 16));
  for (let m = c.firstChild; m; m = m.nextSibling) {
    if (m.nodeType !== 1) continue;
    const v = num(attr(m, "val"), 100000) / 100000;
    if (m.localName === "lumMod" || m.localName === "lumOff") {
      // in HSL: L * lumMod + lumOff
      const mx = Math.max(r, g, b) / 255, mn = Math.min(r, g, b) / 255; let l = (mx + mn) / 2, s = 0, h = 0;
      if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); const R0 = r / 255, G0 = g / 255, B0 = b / 255; h = mx === R0 ? (G0 - B0) / d + (G0 < B0 ? 6 : 0) : mx === G0 ? (B0 - R0) / d + 2 : (R0 - G0) / d + 4; h /= 6; }
      l = m.localName === "lumMod" ? l * v : l + v; l = Math.max(0, Math.min(1, l));
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q, f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
      if (s === 0) r = g = b = l * 255; else { r = f(h + 1 / 3) * 255; g = f(h) * 255; b = f(h - 1 / 3) * 255; }
    } else if (m.localName === "tint") { r += (255 - r) * (1 - v); g += (255 - g) * (1 - v); b += (255 - b) * (1 - v); }
    else if (m.localName === "shade") { r *= v; g *= v; b *= v; }
  }
  return "#" + hex2(r) + hex2(g) + hex2(b);
}
/** a part's relationships: {rId: {target (a zip path), type}} */
async function rels(zip, partPath) {
  const p = path.posix.join(path.posix.dirname(partPath), "_rels", path.posix.basename(partPath) + ".rels"), f = zip.file(p); if (!f) return {};
  const doc = parse(await f.async("string")), out = {};
  for (const r of Array.from(doc.getElementsByTagName("Relationship"))) {
    const t = attr(r, "Target"); if (attr(r, "TargetMode") === "External") continue;
    out[attr(r, "Id")] = { target: t.startsWith("/") ? t.slice(1) : path.posix.normalize(path.posix.join(path.posix.dirname(partPath), t)), type: attr(r, "Type").split("/").pop() };
  }
  return out;
}
const relOf = (rs, type) => Object.values(rs).find((r) => r.type === type);
/** a placeholder's key: its type (title / body …) and idx */
function phOf(sp) {
  const nv = kid(sp, P, "nvSpPr") || kid(sp, P, "nvPicPr"), ph = nv && path1(nv, [P, "nvPr"], [P, "ph"]);
  if (!ph) return null;
  const t = attr(ph, "type") || "body";
  return { type: t === "ctrTitle" ? "title" : t, idx: attr(ph, "idx") };
}
/** the placeholders of a layout / master: [{type, idx, xfrm, tb (its words' box), el}] */
function places(doc) {
  const out = [], tree = doc && path1(doc.documentElement, [P, "cSld"], [P, "spTree"]); if (!tree) return out;
  for (const sp of [...kids(tree, P, "sp"), ...kids(tree, P, "pic")]) { const ph = phOf(sp); if (ph) out.push(Object.assign({}, ph, { xfrm: path1(sp, [P, "spPr"], [A, "xfrm"]), tb: kid(sp, P, "txBody"), el: sp })); }
  return out;
}
const SAME = { subTitle: "body", ctrTitle: "title", obj: "body", pic: "body", chart: "body", tbl: "body", dgm: "body", media: "body", clipArt: "body" };
/** the layout's / master's box a placeholder stands in: the same number, else the same kind */
const findPlace = (list, ph) => (list || []).find((x) => ph.idx && x.idx === ph.idx) || (list || []).find((x) => x.type === ph.type && !(ph.idx && x.idx && ph.type === "body" && list.some((y) => y.idx === ph.idx))) || null;
const inMaster = (list, ph) => (list || []).find((x) => x.type === ph.type) || (list || []).find((x) => x.type === (SAME[ph.type] || ph.type)) || null;
const lvlOf = (el, n) => (el ? kid(el, A, `lvl${n + 1}pPr`) : null);
const listOf = (tb) => (tb ? kid(tb, A, "lstStyle") : null);

/** a paragraph's words (3.520.0: with its line breaks) */
const wordsOf = (p) => Array.from(p.childNodes).map((c) => (c.nodeType !== 1 ? "" : c.localName === "br" ? "\n" : c.localName === "r" || c.localName === "fld" ? (kid(c, A, "t") || {}).textContent || "" : "")).join("");
/** 2.835.0: an a:tbl -> a table item (no place yet): its cells' words, the header row (firstRow), banded rows, the first header
 *  cell's fill, the first run's size / colour */
function tableIn(tbl, theme, map, pxPerPt, tell) {
  if (!tbl) return null;
  const rows = kids(tbl, A, "tr").map((tr) => kids(tr, A, "tc").map((tc) => kids(kid(tc, A, "txBody"), A, "p").map(wordsOf).join("\n")));
  if (!rows.length || !rows[0].length) return null;
  const say = (w) => { if (tell) tell(w); }, wide = Math.max(...rows.map((r) => r.length));
  if (rows.length > 30 || wide > 12) say(`table${"s"} longer than 30 rows or wider than 12 columns (the rest left out)`);
  if (kids(tbl, A, "tr").some((tr) => kids(tr, A, "tc").some((tc) => num(attr(tc, "gridSpan"), 1) > 1 || num(attr(tc, "rowSpan"), 1) > 1))) say("tables with merged cells (as single cells)");
  const cols = kids(kid(tbl, A, "tblGrid"), A, "gridCol").map((c) => num(attr(c, "w"), 0));
  const pr = kid(tbl, A, "tblPr"), trs = kids(tbl, A, "tr"), fillAt = (r) => { const tc = trs[r] && kid(trs[r], A, "tc"); return tc ? path1(tc, [A, "tcPr"], [A, "solidFill"]) : null; };
  const tc0 = path1(tbl, [A, "tr"], [A, "tc"]), fill = tc0 && colorOf(fillAt(0), theme, map);
  const bold0 = !!(tc0 && Array.from(tc0.getElementsByTagNameNS(A, "rPr")).some((r) => attr(r, "b") === "1"));
  // the flags PowerPoint sets, else what the cells show (a filled bold first row = a header; every other row filled = banded)
  const it = { type: "table", rows, head: attr(pr, "firstRow") === "1" || (!!fill && bold0), band: attr(pr, "bandRow") === "1" || (trs.length > 3 && !!fillAt(2) && !fillAt(1) && !fillAt(3)) };
  if (it.head && fill) it.headFill = fill;
  if (cols.length === wide && wide <= 12 && cols.every((c) => c > 0) && Math.max(...cols) > Math.min(...cols) * 1.02) it.cols = cols;
  const rp = tbl.getElementsByTagNameNS(A, "rPr")[1] || tbl.getElementsByTagNameNS(A, "rPr")[0], sz = (rp && num(attr(rp, "sz"), 0)) || 1800;
  it.st = {}; if (sz) it.st.size = Math.max(6, Math.round(sz / 100 * pxPerPt * 10) / 10);
  { const bc = tbl.getElementsByTagNameNS(A, "tc")[wide] || null, rc = bc && Array.from(bc.getElementsByTagNameNS(A, "rPr")).map((q) => colorOf(kid(q, A, "solidFill"), theme, map)).find(Boolean); if (rc) it.st.color = rc; }   // the words' colour under the header
  return it;
}
/** 2.835.0: a chart part (c:chartSpace) -> {type, title, legend, cats, series} from its cached numbers, or null */
function chartIn(doc, tell) {
  const plot = doc && doc.getElementsByTagNameNS(C, "plotArea")[0]; if (!plot) return null;
  const KIND = { barChart: "column", bar3DChart: "column", lineChart: "line", line3DChart: "line", areaChart: "area", area3DChart: "area", pieChart: "pie", pie3DChart: "pie", doughnutChart: "doughnut" };
  let el = null; for (let c = plot.firstChild; c; c = c.nextSibling) if (c.nodeType === 1 && KIND[c.localName]) { el = c; break; }
  if (!el) return null;
  let type = KIND[el.localName]; if (type === "column" && attr(kid(el, C, "barDir"), "val") === "bar") type = "bar";
  const pts = (cache) => { const out = []; if (!cache) return out; for (const p of kids(cache, C, "pt")) out[num(attr(p, "idx"), out.length)] = (kid(p, C, "v") || {}).textContent; return out; };
  // a cache of points; PowerPoint (and pptxgenjs for bar charts) may keep categories in a multi-level cache (c:lvl)
  const cacheOf = (e) => e && (e.getElementsByTagNameNS(C, "strCache")[0] || e.getElementsByTagNameNS(C, "numCache")[0] || e.getElementsByTagNameNS(C, "strLit")[0] || e.getElementsByTagNameNS(C, "numLit")[0] || e.getElementsByTagNameNS(C, "lvl")[0]);
  let cats = [];
  const series = kids(el, C, "ser").map((sr, i) => {
    const tx = kid(sr, C, "tx"), nm = tx ? (pts(cacheOf(tx))[0] || (tx.getElementsByTagNameNS(C, "v")[0] || {}).textContent) : "";
    const cs = pts(cacheOf(kid(sr, C, "cat"))), vs = pts(cacheOf(kid(sr, C, "val")));
    if (cs.length > cats.length) cats = cs;
    return { name: nm || "Series " + (i + 1), values: Array.from(vs, (v) => (v == null || v === "" || !Number.isFinite(+v) ? null : +v)) };
  });
  if (!series.length) return null;
  const n = Math.max(cats.length, ...series.map((s) => s.values.length));
  if (tell && (n > 50 || series.length > 8)) tell("charts with more than 50 categories or 8 series (the rest left out)");
  { let more = 0; for (let c = plot.firstChild; c; c = c.nextSibling) if (c.nodeType === 1 && KIND[c.localName]) more++; if (tell && more > 1) tell("charts of two kinds in one (the first kind kept)"); }
  for (let i = 0; i < n; i++) if (cats[i] == null) cats[i] = String(i + 1);
  const t = doc.getElementsByTagNameNS(C, "title")[0], title = t ? Array.from(t.getElementsByTagNameNS(A, "t")).map((x) => x.textContent).join("") : "";
  return SC.cleanChart({ type, title, legend: !!doc.getElementsByTagNameNS(C, "legend")[0], cats, series });
}
/** 3.520.0: a freeform (a:custGeom) -> an SVG drawing as a data: address, or null when its points are formulas */
function freeform(cg, look) {
  const pl = kid(cg, A, "pathLst"), ps = kids(pl, A, "path"); if (!ps.length) return null;
  let W = 0, H = 0, body = "";
  for (const p of ps) { W = Math.max(W, num(attr(p, "w"), 0)); H = Math.max(H, num(attr(p, "h"), 0)); }
  if (!W || !H) return null;
  for (const p of ps) {
    const kx = W / (num(attr(p, "w"), W) || W), ky = H / (num(attr(p, "h"), H) || H); let d = "", at = [0, 0], bad = false;
    const pt = (q) => { const x = +attr(q, "x"), y = +attr(q, "y"); if (!attr(q, "x") || !attr(q, "y") || isNaN(x) || isNaN(y)) bad = true; at = [x * kx, y * ky]; return at.map((v) => Math.round(v * 100) / 100).join(" "); };
    for (let c = p.firstChild; c; c = c.nextSibling) {
      if (c.nodeType !== 1) continue; const q = kids(c, A, "pt");
      if (c.localName === "moveTo") d += "M" + pt(q[0]); else if (c.localName === "lnTo") d += "L" + pt(q[0]);
      else if (c.localName === "cubicBezTo") d += "C" + q.map(pt).join(" "); else if (c.localName === "quadBezTo") d += "Q" + q.map(pt).join(" "); else if (c.localName === "close") d += "Z";
      else if (c.localName === "arcTo") {
        const rx = +attr(c, "wR") * kx, ry = +attr(c, "hR") * ky, a0 = +attr(c, "stAng") / 60000, sw = +attr(c, "swAng") / 60000; if ([rx, ry, a0, sw].some(isNaN)) { bad = true; continue; }
        const P0 = (a) => { const t = Math.atan2(rx * Math.sin(a * Math.PI / 180), ry * Math.cos(a * Math.PI / 180)); return [rx * Math.cos(t), ry * Math.sin(t)]; }, o = P0(a0), half = P0(a0 + sw / 2), e = P0(a0 + sw), f = (v) => Math.round(v * 100) / 100;
        for (const x of [half, e]) d += `A${f(rx)} ${f(ry)} 0 0 ${sw > 0 ? 1 : 0} ${f(at[0] - o[0] + x[0])} ${f(at[1] - o[1] + x[1])}`;
        at = [at[0] - o[0] + e[0], at[1] - o[1] + e[1]];
      }
    }
    if (bad || !d) return null;
    body += `<path d="${d}" fill="${attr(p, "fill") === "none" ? "none" : look.fill}" fill-rule="evenodd" stroke="${attr(p, "stroke") === "0" ? "none" : look.line}" stroke-width="${look.lw * W / Math.max(1, look.w)}"/>`;
  }
  return "data:image/svg+xml;base64," + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${Math.max(1, Math.round(look.w))}" height="${Math.max(1, Math.round(look.h))}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${body}</svg>`).toString("base64");
}
async function fromPptx(buf) {
  const JSZip = require("jszip"), zip = await JSZip.loadAsync(buf), notes = [];
  const text = async (p) => { const f = zip.file(p); return f ? f.async("string") : null; };
  const pres = parse(await text("ppt/presentation.xml") || "<p:presentation/>"), pr = pres.documentElement;
  const sz = kid(pr, P, "sldSz"), cx = num(attr(sz, "cx"), 12192000), cy = num(attr(sz, "cy"), 6858000);
  // 3.520.0: 720 px high, as wide as the file's own shape says (it was pressed into 16:9 or 4:3)
  let W = Math.round(720 * cx / cy); if (Math.abs(W - 1280) < 8) W = 1280; else if (Math.abs(W - 960) < 6) W = 960; W = Math.max(300, Math.min(2600, W));
  const H = 720, kx = W / cx, ky = H / cy;
  const pxPerPt = (H / (cy / 914400)) / 72;              // slide px an inch / 72
  const presRels = await rels(zip, "ppt/presentation.xml");
  const readTheme = async (target) => {                    // a theme's colours + fonts
    const o = { fonts: {}, name: "" }, td = parse(await text(target) || "<a:theme/>"), cs = td.getElementsByTagNameNS(A, "clrScheme")[0];
    if (cs) for (const c of Array.from(cs.childNodes)) if (c.nodeType === 1) { const s = kid(c, A, "srgbClr"), sy = kid(c, A, "sysClr"); o[c.localName] = s ? attr(s, "val") : sy ? attr(sy, "lastClr") || (attr(sy, "val") === "window" ? "FFFFFF" : "000000") : ""; }
    for (const [k, n] of [["mj", "majorFont"], ["mn", "minorFont"]]) { const f = td.getElementsByTagNameNS(A, n)[0]; o.fonts[k] = f ? attr(kid(f, A, "latin"), "typeface") : ""; }
    o.name = attr(td.documentElement, "name"); const fm = td.getElementsByTagNameNS(A, "fmtScheme")[0]; o.bgFills = fm ? Array.from((kid(fm, A, "bgFillStyleLst") || { childNodes: [] }).childNodes).filter((c) => c.nodeType === 1) : [];
    return o;
  };
  const presTheme = await readTheme((relOf(presRels, "theme") || {}).target || "");
  const own = /bitGen Studio/.test(await text("docProps/core.xml") || "") || /bitGen Studio/.test(await text("docProps/app.xml") || "");   // a file ⤓ PowerPoint made: its boxes' names say what they are
  const deck = { v: 1, w: W, h: H, theme: "plain", slides: [], media: {} };
  const ids = kids(kid(pr, P, "sldIdLst"), P, "sldId").map((s) => s.getAttributeNS(R, "id") || attr(s, "r:id"));
  const layoutCache = {}, masterCache = {}, skipped = {}, simpler = {}, mediaIds = {};
  const skip = (what) => { skipped[what] = (skipped[what] || 0) + 1; }, say = (what) => { simpler[what] = (simpler[what] || 0) + 1; };
  const addMedia = (url) => { const id = "m" + Object.keys(deck.media).length.toString(36) + Date.now().toString(36); deck.media[id] = url; return "media:" + id; };
  const sizes = {};
  async function media(target) {
    if (mediaIds[target] !== undefined) return mediaIds[target];
    const f = zip.file(target); if (!f) return "";
    const ext = (target.split(".").pop() || "").toLowerCase(), mime = MIME[ext]; if (!mime) { skip("pictures in " + ext.toUpperCase() + " (not shown in a browser)"); return ""; }
    const src = addMedia(`data:${mime};base64,` + (await f.async("base64"))); sizes[src] = require("./slidePptx").imageSize(deck.media[src.slice(6)]);
    return (mediaIds[target] = src);
  }
  const decor = (d) => { const t = d && path1(d.documentElement, [P, "cSld"], [P, "spTree"]); return t; };
  async function masterOf(target) {
    if (masterCache[target]) return masterCache[target];
    const d = parse(await text(target) || "<p:sldMaster/>"), rs = await rels(zip, target), tr = relOf(rs, "theme"), theme = tr ? await readTheme(tr.target) : presTheme;
    const cmap = kid(d.documentElement, P, "clrMap"), map = {}; if (cmap) for (const a of Array.from(cmap.attributes)) map[a.name] = a.value;
    const ts = path1(d.documentElement, [P, "txStyles"]);
    return (masterCache[target] = { doc: d, rs, theme, map, places: places(d), styles: { title: kid(ts, P, "titleStyle"), body: kid(ts, P, "bodyStyle"), other: kid(ts, P, "otherStyle") } });
  }
  async function layoutOf(slidePath) {
    const rs = await rels(zip, slidePath), lr = relOf(rs, "slideLayout"), none = { doc: null, rs: {}, theme: presTheme, map: {}, places: [], styles: {} };
    if (!lr) return { layout: [], doc: null, rs: {}, M: none, name: "" };
    if (layoutCache[lr.target]) return layoutCache[lr.target];
    const ld = parse(await text(lr.target) || "<p:sldLayout/>"), lrs = await rels(zip, lr.target), mr = relOf(lrs, "slideMaster");
    return (layoutCache[lr.target] = { layout: places(ld), doc: ld, rs: lrs, M: mr ? await masterOf(mr.target) : none, name: attr(path1(ld.documentElement, [P, "cSld"]), "name") });
  }
  const defText = kid(pr, P, "defaultTextStyle");
  let look = null;                                         // the first master's colours: the presentation's theme
  for (let n = 0; n < ids.length; n++) {
    const rel = presRels[ids[n]]; if (!rel) continue;
    const sp = rel.target, doc = parse(await text(sp) || "<p:sld/>"), root = doc.documentElement, L = await layoutOf(sp), M = L.M, rs0 = await rels(zip, sp), theme = M.theme;
    const ovr = [root, L.doc && L.doc.documentElement].map((d) => d && path1(d, [P, "clrMapOvr"], [A, "overrideClrMapping"])).find(Boolean), map = ovr ? Object.assign({}, M.map, Object.fromEntries(Array.from(ovr.attributes).map((a) => [a.name, a.value]))) : M.map;
    const col = (e) => (e ? colorOf(e, theme, map) : null), named = (k) => "#" + (theme[map[k] || { tx1: "dk1", bg1: "lt1" }[k] || k] || { bg1: "FFFFFF", tx1: "000000" }[k] || "808080").toLowerCase();
    const slide = { id: "s" + n.toString(36) + Date.now().toString(36), layout: "blank", notes: "", transition: "none", items: [] };
    if (!look) {
      const tc = lvlOf(M.styles.title, 0), t1 = tc && col(path1(tc, [A, "defRPr"], [A, "solidFill"])), bc = lvlOf(M.styles.body, 0), b1 = bc && col(path1(bc, [A, "defRPr"], [A, "solidFill"]));
      look = SC.cleanBrand({ name: String(theme.name || "").replace(/^Office( Theme)?$/i, "") || "PowerPoint", bg: named("bg1"), title: t1 || named("tx1"), text: b1 || named("tx1"), accent: named("accent1"), accent2: named("accent2"), font: theme.fonts.mn, titleFont: theme.fonts.mj });
      if (look) { deck.theme = "brand"; deck.brand = look; }
    }
    if (attr(root, "show") === "0") slide.hidden = true;
    /* the background: the slide's own, else the layout's, else the master's - a colour, a gradient's middle colour or a picture */
    let bgc = null, bgPic = "";
    for (const [d, r] of [[root, rs0], [L.doc && L.doc.documentElement, L.rs], [M.doc && M.doc.documentElement, M.rs]]) {
      const b = d && path1(d, [P, "cSld"], [P, "bg"]); if (!b) continue;
      const bp = kid(b, P, "bgPr"), ref = kid(b, P, "bgRef"); let f = bp && Array.from(bp.childNodes).find((c) => c.nodeType === 1 && /Fill$/.test(c.localName)), rr = r;
      if (ref) { bgc = col(ref); const st = theme.bgFills && theme.bgFills[num(attr(ref, "idx"), 1001) - 1001]; if (st && st.localName === "gradFill") say("shaded backgrounds (one colour)"); if (st && st.localName === "blipFill") say("a theme's picture background (its colour)"); if (bgc) break; continue; }
      if (!f) continue;
      if (f.localName === "blipFill") { const bl = kid(f, A, "blip"), x = bl && rr[bl.getAttributeNS(R, "embed") || attr(bl, "r:embed")]; bgPic = x ? await media(x.target) : ""; if (!bgPic) skip("picture backgrounds"); bgc = named("bg1"); break; }
      bgc = f.localName === "solidFill" ? col(f) : colorOf(f, theme, map); if (f.localName === "gradFill") say("shaded backgrounds (one colour)");
      if (bgc) break;
    }
    if (!bgc) bgc = named("bg1");
    if (!(deck.brand && deck.brand.bg === bgc.toLowerCase())) slide.bg = bgc;
    if (bgPic) slide.items.push({ type: "image", x: 0, y: 0, w: W, h: H, src: bgPic, fit: "fill", lock: true });
    const tr = kid(root, P, "transition") || (root.getElementsByTagNameNS(P, "transition")[0] || null);
    if (tr) { const k = Array.from(tr.childNodes).find((c) => c.nodeType === 1); slide.transition = k ? ({ fade: "fade", push: "push", wipe: "wipe", zoom: "zoom", cover: "push", pull: "push", split: "wipe", dissolve: "fade", morph: "morph" }[k.localName] || "fade") : attr(tr, "advTm") ? "none" : "fade";
      // 3.578.0: how long it takes and going on by itself
      const dur = num(tr.getAttributeNS("http://schemas.microsoft.com/office/powerpoint/2010/main", "dur") || attr(tr, "p14:dur"), 0) / 1000, usual = slide.transition === "morph" ? 1.2 : 0.45; if (dur > 0 && k && Math.abs(dur - usual) > 0.02) slide.tsec = dur; const adv = num(attr(tr, "advTm"), 0) / 1000; if (adv > 0) slide.stay = adv; }
    /** a shape's place in slide px: its a:xfrm, through the groups it is in (3.520.0: a turned group turns what is in it) */
    const box = (xf, T) => {
      if (!xf) return null;
      const o = kid(xf, A, "off"), e = kid(xf, A, "ext"); if (!o || !e) return null;
      let x = num(attr(o, "x"), 0), y = num(attr(o, "y"), 0), w = num(attr(e, "cx"), 0), h = num(attr(e, "cy"), 0), rot = num(attr(xf, "rot"), 0) / 60000;
      let fh = attr(xf, "flipH") === "1", fv = attr(xf, "flipV") === "1";
      for (const t of T) {
        x = t.x + (x - t.cx) * t.sx; y = t.y + (y - t.cy) * t.sy; w *= t.sx; h *= t.sy;
        if (t.fh) { x = 2 * t.mx - x - w; fh = !fh; rot = -rot; } if (t.fv) { y = 2 * t.my - y - h; fv = !fv; rot = -rot; }
        if (t.rot) { const a = t.rot * Math.PI / 180, ux = x + w / 2 - t.mx, uy = y + h / 2 - t.my; x = t.mx + ux * Math.cos(a) - uy * Math.sin(a) - w / 2; y = t.my + ux * Math.sin(a) + uy * Math.cos(a) - h / 2; rot += t.rot; }
      }
      return { x: Math.round(x * kx), y: Math.round(y * ky), w: Math.max(2, Math.round(w * kx)), h: Math.max(2, Math.round(h * ky)), fx: x * kx, fy: y * ky, fw: w * kx, fh: h * ky, rot: deg(rot) || undefined, flipH: fh, flipV: fv };
    };
    const theFont = (f) => (/^\+mj/.test(f) ? theme.fonts.mj : /^\+mn/.test(f) ? theme.fonts.mn : f);
    /** a text box's words + looks: each look from the run, else the paragraph's level in the box's own list style, the layout's box, the master's box, the master's text style */
    const runText = (tb, ph, spots, fontRef) => {
      const isTitle = !!ph && ph.type === "title", kind = !ph ? null : isTitle ? "title" : ["dt", "ftr", "sldNum", "hdr"].includes(ph.type) ? "other" : "body";
      const styles = [listOf(tb), ...spots.map((p) => listOf(p.tb)), kind ? M.styles[kind] : null, ph ? null : defText].filter(Boolean);
      const from = (lvl, get) => { for (const s of styles) { const v = get(lvlOf(s, lvl)); if (v) return v; } return null; };
      const X0 = { bodyStyle: ["buNone", "buChar", "buAutoNum", "buBlip"].some((k) => { const l = lvlOf(M.styles.body, 0); return l && kid(l, A, k); }) }, paras = kids(tb, A, "p"), lines = [], tally = {}, marks = { char: 0, num: 0, none: 0 }; let algn = "", total = 0;
      const add = (k, v, w) => { const t = (tally[k] = tally[k] || new Map()); t.set(v, (t.get(v) || 0) + w); };
      for (const p of paras) {
        const ppr = kid(p, A, "pPr"), lvl = Math.max(0, Math.min(8, num(attr(ppr, "lvl"), 0))); let t = "";
        const al = attr(ppr, "algn") || from(lvl, (e) => attr(e, "algn"));
        const bu = [ppr, ...styles.map((s) => lvlOf(s, lvl))].map((e) => (!e ? "" : kid(e, A, "buNone") ? "none" : kid(e, A, "buAutoNum") ? "num" : kid(e, A, "buChar") || kid(e, A, "buBlip") ? "char" : "")).find(Boolean) || (ph && ph.type === "body" && !X0.bodyStyle ? "char" : "none");   // (a file whose master says nothing about lists: its content boxes are lists)
        const looks = (rp, w) => {
          const v = (get) => (rp && get(rp)) || from(lvl, (e) => { const d = e && kid(e, A, "defRPr"); return d ? get(d) : null; });
          add("size", +v((e) => attr(e, "sz")) || 1800, w); add("b", v((e) => attr(e, "b")) === "1" || v((e) => attr(e, "b")) === "true", w); add("i", v((e) => attr(e, "i")) === "1", w); add("u", !["", null, "none"].includes(v((e) => attr(e, "u"))), w);
          const g = (e) => { const c = kid(e, A, "solidFill") || kid(e, A, "gradFill"); return c ? col(c) : null; };
          add("color", (rp && g(rp)) || fontRef || from(lvl, (e) => { const d = e && kid(e, A, "defRPr"); return d ? g(d) : null; }) || named("tx1"), w);
          add("font", theFont(v((e) => attr(kid(e, A, "latin"), "typeface")) || (isTitle ? "+mj" : "+mn")) || "", w);
        };
        for (const c of Array.from(p.childNodes)) {
          if (c.nodeType !== 1) continue;
          if (c.localName === "r" || c.localName === "fld") { let q = (kid(c, A, "t") || {}).textContent || ""; if (c.localName === "fld" && attr(c, "type") === "slidenum") q = String(n + 1); q = q.replace(/\t/g, " "); t += q; if (q.trim()) { looks(kid(c, A, "rPr"), q.trim().length); total += q.trim().length; } }
          else if (c.localName === "br") t += "\v";
        }
        if (t.trim()) { if (!algn) algn = al || "l"; marks[bu]++; if (bu !== "none" && !t.trim()) marks[bu]--; }
        // a line break inside a paragraph is a line of its own here - without a second bullet that cannot be said, so it stays one line
        const parts = t.split("\v"); lines.push(...(bu === "none" ? parts : [parts.join(" ")]).map((x) => (x.trim() ? "\t".repeat(lvl) : "") + x));
      }
      while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
      if (!total) { const e = paras[0] && kid(paras[0], A, "endParaRPr"), lvl = 0; add("size", (e && +attr(e, "sz")) || +(from(lvl, (x) => attr(x && kid(x, A, "defRPr"), "sz"))) || 1800, 1); algn = algn || attr(kid(paras[0] || null, A, "pPr"), "algn") || from(0, (x) => attr(x, "algn")) || "l"; }
      const most = (k) => { const t = tally[k]; if (!t) return undefined; return [...t].sort((a, b) => b[1] - a[1])[0][0]; };
      if (total && ["b", "i", "u", "color", "size", "font"].some((k) => tally[k].size > 1)) say("text boxes with several looks in one box (the main one kept)");
      const bp = [tb, ...spots.map((p) => p.tb)].filter(Boolean).map((t) => kid(t, A, "bodyPr")), anchor = bp.map((b) => attr(b, "anchor")).find(Boolean) || (isTitle ? "ctr" : "t"), fitEl = kid(bp[0], A, "normAutofit"), scale = fitEl ? num(String(attr(fitEl, "fontScale")).replace("%", "000"), 100000) / 100000 : 1;
      const st = { size: Math.max(6, Math.round(most("size") / 100 * pxPerPt * scale * 10) / 10), align: { l: "left", ctr: "center", r: "right", just: "justify", dist: "justify" }[algn] || "left", valign: { t: "top", ctr: "middle", b: "bottom" }[anchor] || "top" };
      for (const k of ["b", "i", "u"]) if (most(k)) st[k] = true;
      const T0 = SC.theme(deck), c = most("color"), f = most("font");
      if (c && c !== (isTitle ? T0.title : T0.text)) st.color = c; if (f && f !== (isTitle ? T0.titleFont : T0.font)) st.font = f;
      if (marks.num && marks.num >= marks.char) st.bullets = "num"; else if (marks.char && marks.char >= marks.none) st.bullets = true;
      const vert = attr(bp[0], "vert"); if (vert && vert !== "horz") say("sideways text (upright here)");
      return { text: lines.join("\n"), st };
    };
    const walk = async (parent, T, X) => {                 // X {rs, lock (a layout's / the master's decoration), grp (its group's colour)}
      for (let el = parent.firstChild; el; el = el.nextSibling) {
        if (el.nodeType !== 1) continue;
        const ln = el.localName, nv = Array.from(el.childNodes).find((c) => c.nodeType === 1 && /^nv/.test(c.localName));
        if (nv && attr(kid(nv, P, "cNvPr"), "hidden") === "1") continue;
        if (X.lock && ln !== "grpSp" && phOf(el)) continue;     // a template's empty boxes are not things on the slide
        const put = (it) => {
          if (X.lock) it.lock = true;
          // 3.578.0: Morph goes by "!!name", else by the mark a copied shape keeps, else by its number and name
          const c = nv && kid(nv, P, "cNvPr"), nm = String((c && attr(c, "name")) || ""), mk = c && Array.from(c.getElementsByTagName("*")).find((q) => q.localName === "creationId"); if (/^!!m\d+( |$)/.test(nm)) it.k = nm.slice(2).split(" ")[0]; else if (/^!!./.test(nm)) it.name = nm.slice(2); else if (c) it.k = ("n" + (mk && mk.getAttribute("id") ? mk.getAttribute("id") : attr(c, "id") + "-" + nm)).replace(/[^\w-]+/g, "").slice(0, 40);
          slide.items.push(it);
        };
        if (ln === "grpSp") {
          const gp = kid(el, P, "grpSpPr"), xf = kid(gp, A, "xfrm"), o = kid(xf, A, "off"), e = kid(xf, A, "ext"), co = kid(xf, A, "chOff"), ce = kid(xf, A, "chExt");
          const t = o && e && co && ce ? { x: num(attr(o, "x"), 0), y: num(attr(o, "y"), 0), cx: num(attr(co, "x"), 0), cy: num(attr(co, "y"), 0), sx: num(attr(e, "cx"), 1) / (num(attr(ce, "cx"), 1) || 1), sy: num(attr(e, "cy"), 1) / (num(attr(ce, "cy"), 1) || 1),
            rot: num(attr(xf, "rot"), 0) / 60000, fh: attr(xf, "flipH") === "1", fv: attr(xf, "flipV") === "1", mx: num(attr(o, "x"), 0) + num(attr(e, "cx"), 0) / 2, my: num(attr(o, "y"), 0) + num(attr(e, "cy"), 0) / 2 } : null;
          const gf = kid(gp, A, "solidFill") || kid(gp, A, "gradFill");
          await walk(el, t ? [t].concat(T) : T, Object.assign({}, X, { grp: gf ? colorOf(gf, theme, map) : X.grp })); continue;
        }
        if (ln === "sp" || ln === "cxnSp") {
          const ph = phOf(el), a = ph && findPlace(L.layout, ph), b = ph && inMaster(M.places, a || ph), spots = [a, b].filter(Boolean);
          const spPr = kid(el, P, "spPr"), xfEl = [kid(spPr, A, "xfrm"), ...spots.map((p) => p.xfrm)].find(Boolean), b0 = box(xfEl, T);
          if (!b0) continue;
          const geom = kid(spPr, A, "prstGeom"), cust = kid(spPr, A, "custGeom"), prst = geom ? attr(geom, "prst") : "", tb = kid(el, P, "txBody"), style = kid(el, P, "style");
          const refCol = (nm) => { const f = style && kid(style, A, nm); return f && attr(f, "idx") !== "0" && attr(f, "idx") !== "none" ? col(f) : null; };
          const grad = kid(spPr, A, "gradFill"), pic = kid(spPr, A, "blipFill"); if (grad) say("shaded fills (one colour)");
          const fill = kid(spPr, A, "noFill") ? "none" : colorOf(kid(spPr, A, "solidFill") || grad || kid(spPr, A, "pattFill"), theme, map) || (kid(spPr, A, "grpFill") ? X.grp || "none" : null) || refCol("fillRef") || "none";
          const lnEl = kid(spPr, A, "ln"), line = lnEl && kid(lnEl, A, "noFill") ? "none" : colorOf(kid(lnEl, A, "solidFill") || kid(lnEl, A, "gradFill"), theme, map) || refCol("lnRef") || "none";
          const lw = line === "none" ? 0 : Math.max(0.5, Math.round(num(attr(lnEl, "w"), 9525) / 12700 * pxPerPt * 10) / 10);
          const tx = tb ? runText(tb, ph, spots, style ? refCol("fontRef") : null) : { text: "", st: {} };
          const base = { x: b0.x, y: b0.y, w: b0.w, h: b0.h }; if (b0.rot) base.rot = b0.rot;
          if (pic && !ph) { const bl = kid(pic, A, "blip"), r = bl && X.rs[bl.getAttributeNS(R, "embed") || attr(bl, "r:embed")], src = r ? await media(r.target) : ""; if (src) { put(Object.assign({}, base, { type: "image", src, fit: "cover" })); if (tx.text) put(Object.assign({}, base, { type: "text", text: tx.text, st: tx.st })); continue; } }
          const isLine = ln === "cxnSp" || prst === "line" || /Connector\d$/.test(prst);
          if (isLine) {
            if (/^(bent|curved)Connector/.test(prst)) say("bent connectors (straight here)");
            if (kid(lnEl, A, "headEnd") || kid(lnEl, A, "tailEnd")) { const q = ["headEnd", "tailEnd"].map((k) => attr(kid(lnEl, A, k), "type")).some((v) => v && v !== "none"); if (q) say("lines with arrow ends (plain here)"); }
            // a line lies flat in its box here: as long as the diagonal, turned to its angle
            const w = b0.fw, h = b0.fh, len = Math.max(2, Math.hypot(w, h)), ang = Math.atan2(b0.flipH !== b0.flipV ? -h : h, w) * 180 / Math.PI, hh = Math.max(6, Math.ceil(lw)), mx = b0.fx + w / 2, my = b0.fy + h / 2;
            const it = { type: "shape", shape: "line", x: Math.round(mx - len / 2), y: Math.round(my - hh / 2), w: Math.round(len), h: hh, fill: line === "none" ? named("tx1") : line, lw: Math.max(1, Math.round(lw || 1)) }, rot = deg(ang + (b0.rot || 0)); if (rot) it.rot = rot;
            if (line !== "none" || !lnEl) put(it); continue;
          }
          if (cust && (fill !== "none" || line !== "none")) {
            const url = freeform(cust, { fill, line, lw, w: b0.fw, h: b0.fh });
            if (url) { put(Object.assign({}, base, { type: "image", src: addMedia(url), fit: "fill" })); if (tx.text) put(Object.assign({}, base, { type: "text", text: tx.text, st: tx.st })); continue; }
            say("freeform shapes (as rectangles)");
          }
          const role = !ph ? undefined : { title: "title", subTitle: "sub", body: slide.items.some((i) => i.role === "body") ? (slide.items.some((i) => i.role === "body2") ? undefined : "body2") : "body" }[ph.type];
          if ((prst && prst !== "rect") || fill !== "none" || line !== "none") {
            if (prst && !PRST[prst] && !TURNED[prst] && !cust) say("shapes drawn as rectangles (" + prst + ")");
            let shape = PRST[prst] || "rect"; if (b0.flipH && (shape === "rarrow" || shape === "larrow")) shape = shape === "rarrow" ? "larrow" : "rarrow";
            const it = Object.assign(base, { type: "shape", shape, text: tx.text, st: tx.text ? tx.st : undefined, fill, line, lw: Math.round(lw * 10) / 10 });
            if (shape === "triangle" && b0.flipV) it.rot = deg((it.rot || 0) + 180) || undefined;
            if (TURNED[prst]) { const cxx = it.x + it.w / 2, cyy = it.y + it.h / 2, w = it.w; it.shape = "rarrow"; it.w = it.h; it.h = w; it.x = Math.round(cxx - it.w / 2); it.y = Math.round(cyy - it.h / 2); it.rot = deg((it.rot || 0) + TURNED[prst] * (b0.flipV ? -1 : 1)); if (tx.text) { it.text = ""; delete it.st; put(it); put({ type: "text", x: b0.x, y: b0.y, w: b0.w, h: b0.h, text: tx.text, st: tx.st }); continue; } }
            if (tx.text) { it.st = Object.assign({}, tx.st, { color: tx.st.color || SC.theme(deck).text }); if (role) { delete it.role; } }
            if (it.lw > 0 && it.lw < 1) it.lw = 1;
            put(it); continue;
          }
          if (!tx.text && (!ph || !role)) continue;
          put(Object.assign(base, { type: "text", role, text: tx.text, st: tx.st }));
          continue;
        }
        if (ln === "pic") {
          const ph = phOf(el), a = ph && findPlace(L.layout, ph), b0 = box([path1(el, [P, "spPr"], [A, "xfrm"]), a && a.xfrm].find(Boolean), T); if (!b0) continue;   // 3.520.0: a picture in its layout's place
          const bf = kid(el, P, "blipFill"), bl = kid(bf, A, "blip"), rid = bl && (bl.getAttributeNS(R, "embed") || attr(bl, "r:embed")), r = rid && X.rs[rid];
          if (path1(el, [P, "nvPicPr"], [P, "nvPr"], [A, "videoFile"]) || path1(el, [P, "nvPicPr"], [P, "nvPr"], [A, "audioFile"])) say("video / sound (its picture kept)");
          if (bl && !r) skip("pictures kept outside the file");
          const src = r ? await media(r.target) : "";
          if (!src) continue;
          const sr = kid(bf, A, "srcRect"), cr = ["l", "t", "r", "b"].map((k) => num(attr(sr, k), 0) / 100000), it = { x: b0.x, y: b0.y, w: b0.w, h: b0.h, type: "image", src, fit: "contain" }; if (b0.rot) it.rot = b0.rot;
          const s = sizes[src], crop = cr.map((v) => Math.max(0, v)), whole = !crop.some(Boolean), ar = s ? (s.w * (1 - crop[0] - crop[2])) / (s.h * (1 - crop[1] - crop[3])) : 0, same = ar && Math.abs(ar / (b0.fw / b0.fh) - 1) < 0.02;
          if (!whole && same && Math.abs(crop[0] - crop[2]) < 0.005 && Math.abs(crop[1] - crop[3]) < 0.005 && (!crop[0] || !crop[1])) it.fit = "cover"; else if (!whole || (s && !same)) { it.fit = "fill"; if (!whole) it.crop = crop; }
          if (b0.flipH || b0.flipV) say("mirrored pictures (the right way round here)");
          put(it); continue;
        }
        if (ln === "graphicFrame") {
          const g = path1(el, [A, "graphic"], [A, "graphicData"]), u = attr(g, "uri"), b0 = box(kid(el, P, "xfrm"), T);
          // 2.835.0: tables and charts come in (slidecore table / chart items); SmartArt and the rest are still counted
          if (/table/.test(u) && b0) { const it = tableIn(kid(g, A, "tbl"), theme, map, pxPerPt, say); if (it) { put(Object.assign(it, { x: b0.x, y: b0.y, w: b0.w, h: b0.h })); continue; } }
          if (/chart/.test(u) && b0) {
            const ce = kid(g, C, "chart"), rid = ce && (ce.getAttributeNS(R, "id") || attr(ce, "r:id")), r = rid && X.rs[rid];
            const ch = r ? chartIn(parse(await text(r.target) || "<c:chartSpace/>"), say) : null;
            if (ch) { put({ type: "chart", x: b0.x, y: b0.y, w: b0.w, h: b0.h, chart: ch }); continue; }
          }
          skip(/table/.test(u) ? "tables" : /chart/.test(u) ? "charts" : /diagram/.test(u) ? "SmartArt" : "other objects"); continue;
        }
        if (ln === "AlternateContent") { const fb = kid(el, null, "Fallback") || kid(el, null, "Choice"); if (fb) await walk(fb, T, X); continue; }
      }
    };
    // 3.520.0: the template's own things first (bars, logos), under what is on the slide
    const showsL = attr(root, "showMasterSp") !== "0", showsM = showsL && attr(L.doc && L.doc.documentElement, "showMasterSp") !== "0";
    if (showsM && decor(M.doc)) await walk(decor(M.doc), [], { rs: M.rs, lock: true });
    if (showsL && decor(L.doc)) await walk(decor(L.doc), [], { rs: L.rs, lock: true });
    const tree = path1(root, [P, "cSld"], [P, "spTree"]);
    if (tree) await walk(tree, [], { rs: rs0 });
    if (own) { const els = tree ? kids(tree, P, "sp") : [], mine = slide.items.filter((i) => !i.lock && (i.type === "text" || i.type === "shape")); els.forEach((e, k) => { const nm = String(attr(path1(e, [P, "nvSpPr"], [P, "cNvPr"]), "name") || "").replace(/^!!m\d+ /, ""), r = { Subtitle: "sub", Content: "body", "Content 2": "body2" }[nm], it = mine[k]; if (r && it && it.type === "text" && !it.role) it.role = r; }); }
    // a layout name we know (title / two / section …) - for Layout ▾
    const roles = slide.items.map((i) => i.role).filter(Boolean).join("+"), ln0 = String(L.name || "").toLowerCase();
    slide.layout = roles === "title+sub" || roles === "sub+title" ? (/section/.test(ln0) ? "section" : "title") : roles.includes("body2") ? "two" : roles.includes("body") && roles.includes("title") ? "content" : roles === "title" ? "titleonly" : "blank";
    // the speaker notes
    const nr = relOf(rs0, "notesSlide");
    if (nr) {
      const nd = parse(await text(nr.target) || "<p:notes/>"), nt = nd.documentElement && path1(nd.documentElement, [P, "cSld"], [P, "spTree"]);
      for (const s of nt ? kids(nt, P, "sp") : []) { const ph = phOf(s); if (!ph || ph.type !== "body") continue; const tb = kid(s, P, "txBody"); if (tb) slide.notes = kids(tb, A, "p").map(wordsOf).join("\n").trim(); }
    }
    deck.slides.push(slide);
  }
  if (!deck.slides.some((s) => s.transition === "morph")) for (const s of deck.slides) for (const i of s.items) delete i.k;      // only a Morph asks what is a copy of what
  if (!deck.slides.length) throw Object.assign(new Error("no slides in that file"), { status: 400 });
  for (const [k, n] of Object.entries(skipped)) notes.push(`${n} × ${k} left out`);
  for (const [k, n] of Object.entries(simpler)) notes.push(`${n} × ${k}`);
  return { deck: SC.clean(deck), notes };
}
module.exports = { tableIn, chartIn, fromPptx, colorOf, freeform };
