/* bitGen Studio — ext/pushpulldock/ppdrawout.js (3.315.0): 📐 THE DRAWING AS .pdf AND .dxf (window.PPDrawOut / require()) -
 * docs/FUSION-GAP.md item 9 ("PDF / DXF"). Our own code, no library.
 *
 * The drawing sheet (ppdrawing.js sheet()) stays the ONE source: its .svg (A3, millimetres, our own regular markup) is read back
 * into plain pieces - lines, polylines, filled arrowheads / dots, texts (anchor, rotation, size, bold, colour) and the section's
 * cut outlines - and written out:
 *   .dxf - AutoCAD R12 text (AC1009, the most widely read), millimetres, y up; one LAYER per kind (VISIBLE, HIDDEN dashed, CENTER,
 *          DIM blue, CUT + HATCH, CUTLINE dash-dot, TEXT, BORDER) with its own line type; arrowheads as SOLIDs, ⌀ as %%c.
 *   .pdf - one A3 landscape page, vectors (stroke widths, dashes, colours as drawn), Helvetica / Helvetica-Bold (WinAnsi: ⌀ is set
 *          as Ø, a character outside it as ?), the section hatched by real 45° lines.
 * Both get the section's hatch as line pieces (hatch(): 45°, 2 mm apart, even-odd - a hole in the cut stays open).
 * 3.316.0 (Tim: "can you fix these"): a text outside WinAnsi (a solid named in Chinese / Japanese) no longer turns into ? in the
 * .pdf - cjkFor(svg, font) takes a fontkit font (static/vendor/fontkit, MIT - the page loads it and a CJK font of this computer:
 * GET /api/fonts/cjk, lib/cjkFont.js), keeps only the glyphs those texts use (its subset: TrueType -> FontFile2 / CIDFontType2,
 * CFF -> FontFile3 CIDFontType0C) and pdf(svg, {cjk}) sets them as /F3 (Type0, Identity-H, the glyph widths, a ToUnicode map so
 * the text copies and searches); the document title is written as UTF-16.
 * 3.317.0: toPlans(svg) - the sheet as a 📄 Plans page (ppsheets.js's own prims, mm, y UP: poly / line / text) so a solid's drawing
 * is a page of the building-plans set (its preview, its .pdf); ⌀ is written Ø there (its PDF's fonts are WinAnsi).
 * Pure (Node: scripts/test-pp331500.js, test-pp331600.js, test-pp331700.js): prims, hatch, dxf, pdf, textWidth, cjkNeeded, cjkFor, toPlans.
 */
(function (root) {
  "use strict";
  const SW = 420, SH = 297;
  const ent = (t) => String(t).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
  const attrs = (s) => { const o = {}; String(s || "").replace(/([\w:-]+)="([^"]*)"/g, (m, k, v) => { o[k] = ent(v); return ""; }); return o; };
  const nums = (s) => (String(s).match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi) || []).map(Number);
  /** a path's d (M / L / Z only - all the sheet writes) -> [{pts, closed}] */
  function pathLoops(d) {
    const out = []; let cur = null;
    String(d).replace(/([MLZ])([^MLZ]*)/gi, (m, c, a) => {
      const v = nums(a);
      if (c.toUpperCase() === "M") { cur = { pts: [], closed: false }; out.push(cur); }
      if (c.toUpperCase() === "Z") { if (cur) cur.closed = true; return ""; }
      for (let i = 0; i + 1 < v.length; i += 2) cur.pts.push([v[i], v[i + 1]]);
      return "";
    });
    return out.filter((l) => l.pts.length > 1);
  }
  /** what a piece is drawn as, from its own class and its groups' classes */
  function styleOf(cls, groups, tag) {
    const has = (c) => cls.includes(c) || groups.some((g) => g.includes(c));
    if (tag === "text") {
      if (has("dim")) return { layer: "DIM", col: [26, 95, 180], size: 3.5 };
      if (has("cutline")) return { layer: "CUTLINE", col: [0, 0, 0], size: 4, bold: true };
      if (cls.includes("big")) return { layer: "TEXT", col: [0, 0, 0], size: 5, bold: true };
      if (cls.includes("sm")) return { layer: "TEXT", col: [85, 85, 85], size: 2.5 };
      if (cls.includes("vn")) return { layer: "TEXT", col: [0, 0, 0], size: 3.5, bold: true };
      return { layer: "TEXT", col: [0, 0, 0], size: 3.5 };
    }
    if (cls.includes("sslit")) return { layer: "SLIT", col: [155, 48, 217], lw: 0.35 };   // 3.355.0: the sheet's seams, each its own layer + colour
    if (cls.includes("sglue")) return { layer: "GLUE", col: [46, 158, 68], lw: 0.45 };
    if (cls.includes("sscore")) return { layer: "SCORE", col: [224, 122, 16], lw: 0.3, dash: [2, 1.2] };
    if (cls.includes("hid")) return { layer: "HIDDEN", col: [0, 0, 0], lw: 0.25, dash: [2, 1.2] };
    if (cls.includes("vis")) return { layer: "VISIBLE", col: [0, 0, 0], lw: 0.5 };
    if (cls.includes("cut")) return { layer: "CUT", col: [0, 0, 0], lw: 0.5 };
    if (cls.includes("cpe")) return { layer: "CUTLINE", col: [0, 0, 0], lw: 0.7, lt: "CONTINUOUS" };   // 3.316.0: the A-A line's thick ends,
    if (cls.includes("cpa") || cls.includes("cah")) return { layer: "CUTLINE", col: [0, 0, 0], lw: 0.35, lt: "CONTINUOUS" };   // its arrows
    if (cls.includes("ah") || has("dim")) return { layer: "DIM", col: [26, 95, 180], lw: 0.18 };
    if (has("cutline")) return { layer: "CUTLINE", col: [0, 0, 0], lw: 0.35, dash: [6, 1.2, 1, 1.2] };
    if (has("cl")) return { layer: "CENTER", col: [0, 0, 0], lw: 0.18, dash: [3, 0.8, 0.6, 0.8] };
    if (cls.includes("tbk")) return { layer: "BORDER", col: [0, 0, 0], lw: 0.7 };   // 3.323.0: the title sheets' thick / thin lines
    if (cls.includes("tbt")) return { layer: "BORDER", col: [0, 0, 0], lw: 0.25 };
    if (has("tb")) return { layer: "BORDER", col: [0, 0, 0], lw: 0.5 };
    return { layer: "BORDER", col: [0, 0, 0], lw: 0.7 };
  }
  /** 3.323.0: a piece's inline style over its class's: font-size, bold, a text's fill, stroke-width */
  function inline(st, style) {
    if (!style) return st;
    const o = Object.assign({}, st), fs = /font-size:\s*([\d.]+)/.exec(style), sw = /stroke-width:\s*([\d.]+)/.exec(style), fl = /(?:^|;)\s*fill:\s*#([0-9a-f]{6}|[0-9a-f]{3})\b/i.exec(style);
    if (fs) o.size = +fs[1];
    if (/font-weight:\s*bold/.test(style)) o.bold = true;
    if (sw) o.lw = +sw[1];
    if (fl && o.size) { const h = fl[1].length === 3 ? fl[1].split("").map((c) => c + c).join("") : fl[1]; o.col = [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16)); }
    return o;
  }
  /** the sheet's svg -> {w, h, items: [{t: "line" | "poly" | "fill" | "dot" | "text" | "cut", …, st}]} (sheet mm, y DOWN) */
  function prims(svg) {
    const items = [], gs = []; let skip = 0, txt = null, w = SW, h = SH;
    const re = /<(\/?)([\w:-]+)([^>]*?)(\/?)>|([^<]+)/g; let m;
    while ((m = re.exec(String(svg)))) {
      if (m[5] != null) { if (txt && !skip) txt.s += m[5]; continue; }
      const close = !!m[1], tag = m[2], self = !!m[4] || /\/$/.test(m[3]), a = attrs(m[3]), cls = (a.class || "").split(/\s+/).filter(Boolean);
      if (/^(defs|style|title|pattern)$/.test(tag)) { if (!self) skip += close ? -1 : 1; continue; }
      if (skip) continue;
      if (tag === "svg" && !close) { const vb = nums(a.viewBox || ""); if (vb.length === 4) { w = vb[2]; h = vb[3]; } continue; }
      if (tag === "g") { if (close) gs.pop(); else if (!self) gs.push(cls); continue; }
      if (gs.some((g) => g.includes("bg"))) continue;                    // 3.323.0: the sheet's background (the .pdf draws it from opt.bg)
      if (tag === "text") {
        if (!close) { const r = /rotate\(\s*(-?[\d.]+)/.exec(a.transform || ""); txt = { t: "text", p: [+a.x || 0, +a.y || 0], anchor: a["text-anchor"] || "start", ang: r ? -+r[1] : 0, s: "", st: inline(styleOf(cls, gs, "text"), a.style) }; if (self) { items.push(txt); txt = null; } }
        else if (txt) { txt.s = ent(txt.s); if (txt.s.trim()) items.push(txt); txt = null; }
        continue;
      }
      if (close) continue;
      const st = inline(styleOf(cls, gs, tag), a.style);
      if (tag === "rect" && cls.includes("tbp")) { const x = +a.x, y = +a.y, W = +a.width, H = +a.height; items.push({ t: "fill", pts: [[x, y], [x + W, y], [x + W, y + H], [x, y + H]], st: { layer: "BORDER", col: [255, 255, 255], panel: true } }); continue; }   // 3.323.0: a white panel under the title block
      if (tag === "line") items.push({ t: "line", a: [+a.x1, +a.y1], b: [+a.x2, +a.y2], st });
      else if (tag === "polyline" || tag === "polygon") { const v = nums(a.points), pts = []; for (let i = 0; i + 1 < v.length; i += 2) pts.push([v[i], v[i + 1]]); if (pts.length > 1) items.push({ t: "poly", pts, closed: tag === "polygon", st }); }
      else if (tag === "path") {
        const L = pathLoops(a.d);
        if (cls.includes("cut")) { if (L.length) items.push({ t: "cut", loops: L.map((l) => l.pts), st }); }
        else if (cls.includes("ah") || cls.includes("cah") || cls.includes("nfill")) L.forEach((l) => items.push({ t: "fill", pts: l.pts, st }));   // 3.324.0: + the north symbol's filled half
        else L.forEach((l) => items.push({ t: "poly", pts: l.pts, closed: l.closed, st }));
      } else if (tag === "circle") items.push(cls.includes("ah") ? { t: "dot", c: [+a.cx, +a.cy], r: +a.r, st } : { t: "circle", c: [+a.cx, +a.cy], r: +a.r, st });
      else if (tag === "rect") {
        if (/^#fff/i.test(a.fill || "") && !a.stroke) continue;   // the white paper
        const x = +a.x, y = +a.y, W = +a.width, H = +a.height;
        items.push({ t: "poly", pts: [[x, y], [x + W, y], [x + W, y + H], [x, y + H]], closed: true, st });
      }
    }
    return { w, h, items };
  }
  /** a section's outlines -> its hatch: 45° lines (as the svg's pattern), gap mm apart, cut even-odd -> [[a, b]] */
  function hatch(loops, gap) {
    const g = gap || 2, u = [-Math.SQRT1_2, Math.SQRT1_2], n = [Math.SQRT1_2, Math.SQRT1_2], E = [];
    loops.forEach((l) => l.forEach((p, i) => E.push([p, l[(i + 1) % l.length]])));
    if (!E.length) return [];
    const dn = (p) => p[0] * n[0] + p[1] * n[1], du = (p) => p[0] * u[0] + p[1] * u[1];
    let lo = Infinity, hi = -Infinity; E.forEach(([a]) => { lo = Math.min(lo, dn(a)); hi = Math.max(hi, dn(a)); });
    const out = [];
    for (let c = Math.ceil(lo / g) * g; c <= hi; c += g) {
      const ts = [];
      E.forEach(([a, b]) => { const da = dn(a) - c, db = dn(b) - c; if ((da < 0) !== (db < 0)) { const f = da / (da - db); ts.push(du(a) + (du(b) - du(a)) * f); } });
      ts.sort((x, y) => x - y);
      for (let i = 0; i + 1 < ts.length; i += 2) if (ts[i + 1] - ts[i] > 1e-9) out.push([[n[0] * c + u[0] * ts[i], n[1] * c + u[1] * ts[i]], [n[0] * c + u[0] * ts[i + 1], n[1] * c + u[1] * ts[i + 1]]]);
    }
    return out;
  }
  // Helvetica's widths (1/1000 em) for 32 … 126 - to place centred / right-aligned texts in the .pdf
  const HW = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015,
    667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333,
    556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
  const WIN = { "⌀": 0xd8, "Ø": 0xd8, "×": 0xd7, "·": 0xb7, "°": 0xb0, "±": 0xb1, "–": 0x96, "—": 0x97, "−": 0x2d };
  /** a text -> its WinAnsi codes (what the .pdf shows) */
  const codes = (s) => [...String(s)].map((ch) => { const c = ch.codePointAt(0); return WIN[ch] != null ? WIN[ch] : c < 127 && c >= 32 ? c : c >= 0xa0 && c <= 0xff ? c : 63; });
  /** 3.316.0: a text the WinAnsi fonts cannot show (a character that would become ?) */
  const needsCJK = (s) => { const ch = [...String(s)]; return codes(s).some((c, i) => c === 63 && ch[i] !== "?"); };
  const cjkNeeded = (svg) => prims(svg).items.some((i) => i.t === "text" && needsCJK(i.s));
  /** 3.316.0: async - the glyphs of font (fontkit) the sheet's non-WinAnsi texts use -> {cff, bytes (the subset), runs {text: {gids,
   *  adv (em)}}, widths {gid: 1/1000 em}, uni {gid: [code points]}, name, bbox / ascent / descent / capHeight (1/1000 em)} */
  function cjkFor(svg, font) {
    const T = prims(svg).items.filter((i) => i.t === "text" && needsCJK(i.s)), sub = font.createSubset(), runs = {}, widths = { 0: 1000 }, uni = {}, upm = font.unitsPerEm || 1000, k = 1000 / upm;
    T.forEach((it) => {
      if (runs[it.s]) return;
      const r = font.layout(String(it.s).replace(/⌀/g, "Ø")), gids = [];
      r.glyphs.forEach((g) => { const id = sub.includeGlyph(g); gids.push(id); widths[id] = Math.round(g.advanceWidth * k); if (g.codePoints && g.codePoints.length) uni[id] = g.codePoints; });
      runs[it.s] = { gids, adv: r.positions.reduce((a, q) => a + q.xAdvance, 0) / upm };
    });
    const bb = font.bbox || { minX: 0, minY: -200, maxX: 1000, maxY: 900 };
    return new Promise((res, rej) => {
      const st = sub.encodeStream(), parts = [];
      st.on("data", (d) => parts.push(d)); st.on("error", rej);
      st.on("end", () => {
        let n = 0; parts.forEach((q) => { n += q.length; });
        const b = new Uint8Array(n); let o = 0; parts.forEach((q) => { b.set(q, o); o += q.length; });
        const cff = !!(font.directory && font.directory.tables && font.directory.tables["CFF "]);
        // fontkit writes the CFF header's offSize as 27 (only 1 - 4 are allowed): PDF readers then refuse the font - 4 it is
        if (cff && b.length > 4 && b[0] === 1 && (b[3] < 1 || b[3] > 4)) b[3] = 4;
        res({ cff, bytes: b, runs, widths, uni, name: String(font.postscriptName || "CJK").replace(/[^A-Za-z0-9-]/g, "") || "CJK",
          bbox: [bb.minX, bb.minY, bb.maxX, bb.maxY].map((v) => Math.round(v * k)), ascent: Math.round((font.ascent || 880) * k), descent: Math.round((font.descent || -120) * k), capHeight: Math.round((font.capHeight || 700) * k) });
      });
    });
  }
  function textWidth(s, size, bold) { return codes(s).reduce((a, c) => a + (c >= 32 && c <= 126 ? HW[c - 32] : c === 0xd7 ? 584 : c === 0xb7 ? 278 : 667), 0) / 1000 * size * (bold ? 1.06 : 1); }

  /* ---------------- .dxf (R12) */
  const LTYPES = [["CONTINUOUS", "Solid line", []], ["DASHED", "Dashed __ __ __", [2, -1.2]], ["CENTER", "Center ____ _ ____", [3, -0.8, 0.6, -0.8]], ["DASHDOT", "Dash dot __ . __", [6, -1.2, 1, -1.2]]];
  const LAYERS = [["0", 7, "CONTINUOUS"], ["VISIBLE", 7, "CONTINUOUS"], ["HIDDEN", 7, "DASHED"], ["CENTER", 7, "CENTER"], ["DIM", 5, "CONTINUOUS"], ["CUT", 7, "CONTINUOUS"], ["HATCH", 8, "CONTINUOUS"], ["CUTLINE", 7, "DASHDOT"], ["TEXT", 7, "CONTINUOUS"], ["BORDER", 7, "CONTINUOUS"], ["SLIT", 6, "CONTINUOUS"], ["GLUE", 3, "CONTINUOUS"], ["SCORE", 30, "DASHED"]];   // 3.355.0: + the seams
  const dxText = (s) => [...String(s)].map((ch) => (ch === "⌀" || ch === "Ø" ? "%%c" : ch === "°" ? "%%d" : ch === "±" ? "%%p" : ch === "×" ? "x" : ch === "·" ? "-" : ch === "−" || ch === "–" || ch === "—" ? "-" : ch.codePointAt(0) < 127 && ch.codePointAt(0) >= 32 ? ch : "?")).join("");
  /** the sheet's svg -> the .dxf text (mm, y up, layers per kind) */
  function dxf(svg) {
    const P = prims(svg), H = P.h, o = [], f = (x) => (Math.round(x * 1e4) / 1e4).toString(), y = (v) => H - v;
    const g = (code, v) => o.push(String(code), String(v));
    g(0, "SECTION"); g(2, "HEADER"); g(9, "$ACADVER"); g(1, "AC1009"); g(9, "$INSBASE"); g(10, 0); g(20, 0); g(30, 0);
    g(9, "$EXTMIN"); g(10, 0); g(20, 0); g(30, 0); g(9, "$EXTMAX"); g(10, f(P.w)); g(20, f(H)); g(30, 0);
    g(9, "$LIMMIN"); g(10, 0); g(20, 0); g(9, "$LIMMAX"); g(10, f(P.w)); g(20, f(H)); g(9, "$LTSCALE"); g(40, 1); g(9, "$MEASUREMENT"); g(70, 1); g(9, "$INSUNITS"); g(70, 4);
    g(0, "ENDSEC");
    g(0, "SECTION"); g(2, "TABLES");
    g(0, "TABLE"); g(2, "LTYPE"); g(70, LTYPES.length);
    LTYPES.forEach(([n, d, pat]) => { g(0, "LTYPE"); g(2, n); g(70, 0); g(3, d); g(72, 65); g(73, pat.length); g(40, f(pat.reduce((a, b) => a + Math.abs(b), 0))); pat.forEach((v) => g(49, f(v))); });
    g(0, "ENDTAB");
    g(0, "TABLE"); g(2, "LAYER"); g(70, LAYERS.length);
    LAYERS.forEach(([n, c, lt]) => { g(0, "LAYER"); g(2, n); g(70, 0); g(62, c); g(6, lt); });
    g(0, "ENDTAB");
    g(0, "TABLE"); g(2, "STYLE"); g(70, 1); g(0, "STYLE"); g(2, "STANDARD"); g(70, 0); g(40, 0); g(41, 1); g(50, 0); g(71, 0); g(42, 2.5); g(3, "txt"); g(4, ""); g(0, "ENDTAB");
    g(0, "ENDSEC");
    g(0, "SECTION"); g(2, "ENTITIES");
    let LT = null;   // 3.316.0: a piece whose line type differs from its layer's (the A-A line's solid ends on the dash-dot layer)
    const lay = (L) => { g(8, L); if (LT) g(6, LT); };
    const line = (a, b, L) => { g(0, "LINE"); lay(L); g(10, f(a[0])); g(20, f(y(a[1]))); g(30, 0); g(11, f(b[0])); g(21, f(y(b[1]))); g(31, 0); };
    const poly = (pts, closed, L) => { if (pts.length === 2 && !closed) return line(pts[0], pts[1], L); g(0, "POLYLINE"); lay(L); g(66, 1); g(10, 0); g(20, 0); g(30, 0); g(70, closed ? 1 : 0); pts.forEach((p) => { g(0, "VERTEX"); g(8, L); g(10, f(p[0])); g(20, f(y(p[1]))); g(30, 0); }); g(0, "SEQEND"); g(8, L); };
    P.items.forEach((it) => {
      if (it.st.panel) return;                                            // 3.323.0: no white panels in CAD
      const L = it.st.layer; LT = it.st.lt || null;
      if (it.t === "line") line(it.a, it.b, L);
      else if (it.t === "poly") poly(it.pts, it.closed, L);
      else if (it.t === "fill") { const q = it.pts.slice(0, 4); while (q.length < 4) q.push(q[q.length - 1]); g(0, "SOLID"); lay(L); [[10, 20, 30], [11, 21, 31], [12, 22, 32], [13, 23, 33]].forEach(([a, b, c], i) => { const p = q[i === 2 ? 3 : i === 3 ? 2 : i]; g(a, f(p[0])); g(b, f(y(p[1]))); g(c, 0); }); }
      else if (it.t === "dot" || it.t === "circle") { g(0, "CIRCLE"); g(8, L); g(10, f(it.c[0])); g(20, f(y(it.c[1]))); g(30, 0); g(40, f(it.r)); }
      else if (it.t === "cut") { it.loops.forEach((l) => poly(l, true, "CUT")); hatch(it.loops).forEach(([a, b]) => line(a, b, "HATCH")); }
      else if (it.t === "text") {
        const hj = it.anchor === "middle" ? 1 : it.anchor === "end" ? 2 : 0;
        g(0, "TEXT"); g(8, L); g(10, f(it.p[0])); g(20, f(y(it.p[1]))); g(30, 0); g(40, f(it.st.size * 0.72)); g(1, dxText(it.s)); if (it.ang) g(50, f(it.ang)); g(7, "STANDARD");
        if (hj) { g(72, hj); g(11, f(it.p[0])); g(21, f(y(it.p[1]))); g(31, 0); }
      }
    });
    g(0, "ENDSEC"); g(0, "EOF");
    return o.join("\n") + "\n";
  }

  /* ---------------- .pdf (1.4, one A3 page) */
  const MM = 72 / 25.4;
  const pdfStr = (s) => "(" + codes(s).map((c) => (c === 40 || c === 41 || c === 92 ? "\\" + String.fromCharCode(c) : c < 32 || c > 126 ? "\\" + c.toString(8).padStart(3, "0") : String.fromCharCode(c))).join("") + ")";
  /** the sheet's svg -> the .pdf bytes (Uint8Array); o.title = the document's title */
  function pdf(svg, o) {
    const P = prims(svg), opt = o || {}, k = (x) => (Math.round(x * 1000) / 1000).toString(), c = [];
    const rgb = (col) => col.map((v) => k(v / 255)).join(" ");
    c.push("q " + k(MM) + " 0 0 " + k(-MM) + " 0 " + k(P.h * MM) + " cm 1 J 1 j");    // millimetres, y down (as the svg)
    let lw = null, dash = null, sc = null, fc = null;
    // 3.323.0: the sheet's BACKGROUND (opt.bg, pptitles.js): a colour; a gradient = an axial shading along bg.line; a picture = a JPEG
    // drawn at each of bg.tiles [[x, y, w, h]] (one covering the sheet when not tiled), clipped to the sheet
    const BG = opt.bg && /^(color|gradient|texture)$/.test(opt.bg.kind) ? opt.bg : null, hx = (h) => [1, 3, 5].map((i) => k(parseInt(String(h).substr(i, 2), 16) / 255)).join(" ");
    let bgObj = null, bgRes = "";
    if (BG && BG.kind === "color") c.push(hx(BG.color) + " rg 0 0 " + k(P.w) + " " + k(P.h) + " re f");
    else if (BG && BG.kind === "gradient" && BG.line) { bgObj = "<< /ShadingType 2 /ColorSpace /DeviceRGB /Coords [" + BG.line.map(k).join(" ") + "] /Function << /FunctionType 2 /Domain [0 1] /C0 [" + hx(BG.c1) + "] /C1 [" + hx(BG.c2) + "] /N 1 >> /Extend [true true] >>"; bgRes = "Sh"; c.push("q 0 0 " + k(P.w) + " " + k(P.h) + " re W n /Sh0 sh Q"); }
    else if (BG && BG.kind === "texture" && BG.jpeg && BG.jpeg.length && BG.pw && BG.ph && BG.tiles && BG.tiles.length) {
      let bin = ""; for (let i = 0; i < BG.jpeg.length; i += 8192) bin += String.fromCharCode.apply(null, BG.jpeg.subarray(i, i + 8192));
      bgObj = "<< /Type /XObject /Subtype /Image /Width " + BG.pw + " /Height " + BG.ph + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + BG.jpeg.length + " >>\nstream\n" + bin + "\nendstream"; bgRes = "Im";
      c.push("q 0 0 " + k(P.w) + " " + k(P.h) + " re W n " + BG.tiles.map(([x, y, w, h]) => "q " + k(w) + " 0 0 " + k(-h) + " " + k(x) + " " + k(y + h) + " cm /Im0 Do Q").join(" ") + " Q");
    }
    const pen = (st) => { if (st.lw !== lw) { lw = st.lw; c.push(k(lw) + " w"); } const d = (st.dash || []).map(k).join(" "); if (d !== dash) { dash = d; c.push("[" + d + "] 0 d"); } const s = rgb(st.col); if (s !== sc) { sc = s; c.push(s + " RG"); } };
    const fill = (st) => { const s = rgb(st.col); if (s !== fc) { fc = s; c.push(s + " rg"); } };
    const path = (pts, closed) => pts.map((p, i) => k(p[0]) + " " + k(p[1]) + (i ? " l" : " m")).join(" ") + (closed ? " h" : "");
    const texts = [];
    P.items.forEach((it) => {
      if (it.t === "line") { pen(it.st); c.push(path([it.a, it.b]) + " S"); }
      else if (it.t === "poly") { pen(it.st); c.push(path(it.pts, it.closed) + " S"); }
      else if (it.t === "fill") { fill(it.st); c.push(path(it.pts, true) + " f"); }
      else if (it.t === "dot" || it.t === "circle") { const r = it.r, x = it.c[0], y = it.c[1], q = r * 0.5523; const d = k(x + r) + " " + k(y) + " m " + [[x + r, y + q, x + q, y + r, x, y + r], [x - q, y + r, x - r, y + q, x - r, y], [x - r, y - q, x - q, y - r, x, y - r], [x + q, y - r, x + r, y - q, x + r, y]].map((v) => v.map(k).join(" ") + " c").join(" "); if (it.t === "dot") { fill(it.st); c.push(d + " f"); } else { pen(it.st); c.push(d + " S"); } }
      else if (it.t === "cut") { pen({ lw: 0.2, col: [0, 0, 0] }); hatch(it.loops).forEach(([a, b]) => c.push(path([a, b]) + " S")); pen(it.st); c.push(it.loops.map((l) => path(l, true)).join(" ") + " S"); }
      else if (it.t === "text") texts.push(it);
    });
    const CJ = opt.cjk && opt.cjk.runs ? opt.cjk : null;   // 3.316.0
    const bgN = 6 + (CJ ? 5 : 0) + 1, bgDict = bgRes === "Sh" ? " /Shading << /Sh0 " + bgN + " 0 R >>" : bgRes === "Im" ? " /XObject << /Im0 " + bgN + " 0 R >>" : "";   // 3.323.0
    texts.forEach((it) => {
      const run = CJ && needsCJK(it.s) ? CJ.runs[it.s] : null;
      const s = it.st.size, wv = run ? run.adv * s : textWidth(it.s, s, it.st.bold), sh = it.anchor === "middle" ? -wv / 2 : it.anchor === "end" ? -wv : 0;
      // the text's own x axis on the sheet (y down): along x, or straight up when the svg turned it -90
      const r = (it.ang || 0) * Math.PI / 180, ux = [Math.cos(r), -Math.sin(r)], uy = [-Math.sin(r), -Math.cos(r)], at = [it.p[0] + ux[0] * sh, it.p[1] + ux[1] * sh];
      fill(it.st);
      c.push("BT /" + (run ? "F3" : it.st.bold ? "F2" : "F1") + " " + k(s) + " Tf " + [ux[0], ux[1], uy[0], uy[1], at[0], at[1]].map(k).join(" ") + " Tm " + (run ? "<" + run.gids.map((g) => g.toString(16).padStart(4, "0")).join("") + ">" : pdfStr(it.s)) + " Tj ET");
    });
    c.push("Q");
    const stream = c.join("\n"), W = k(P.w * MM), Hh = k(P.h * MM);
    const objs = [
      "<< /Type /Catalog /Pages 2 0 R >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + W + " " + Hh + "] /Resources << /Font << /F1 4 0 R /F2 5 0 R" + (CJ ? " /F3 7 0 R" : "") + " >>" + bgDict + " >> /Contents 6 0 R >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
      "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream",
    ];
    if (CJ) {
      // 3.316.0: /F3 = the embedded subset (objects 7 - 11): Type0 -> its CID font -> descriptor -> the font file; a ToUnicode map
      const nm = "/BGDRAW+" + CJ.name, ids = Object.keys(CJ.widths).map(Number), top = Math.max(0, ...ids), W3 = [];
      for (let i = 0; i <= top; i++) W3.push(CJ.widths[i] != null ? CJ.widths[i] : 1000);
      let bin = ""; for (let i = 0; i < CJ.bytes.length; i += 8192) bin += String.fromCharCode.apply(null, CJ.bytes.subarray(i, i + 8192));
      const hex4 = (n) => n.toString(16).padStart(4, "0").toUpperCase(), u16 = (cps) => cps.map((cp) => (cp > 0xffff ? hex4(0xd800 + ((cp - 0x10000) >> 10)) + hex4(0xdc00 + ((cp - 0x10000) & 1023)) : hex4(cp))).join("");
      const U = Object.keys(CJ.uni).map(Number).sort((a, b) => a - b), bf = [];
      for (let i = 0; i < U.length; i += 100) { const ch = U.slice(i, i + 100); bf.push(ch.length + " beginbfchar\n" + ch.map((g) => "<" + hex4(g) + "> <" + u16(CJ.uni[g]) + ">").join("\n") + "\nendbfchar"); }
      const cmap = "/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n" + bf.join("\n") + "\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend";
      objs.push("<< /Type /Font /Subtype /Type0 /BaseFont " + nm + " /Encoding /Identity-H /DescendantFonts [8 0 R] /ToUnicode 11 0 R >>");
      objs.push("<< /Type /Font /Subtype /" + (CJ.cff ? "CIDFontType0" : "CIDFontType2") + " /BaseFont " + nm + " /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor 9 0 R /DW 1000 /W [0 [" + W3.join(" ") + "]]" + (CJ.cff ? "" : " /CIDToGIDMap /Identity") + " >>");
      objs.push("<< /Type /FontDescriptor /FontName " + nm + " /Flags 4 /FontBBox [" + CJ.bbox.join(" ") + "] /ItalicAngle 0 /Ascent " + CJ.ascent + " /Descent " + CJ.descent + " /CapHeight " + CJ.capHeight + " /StemV 80 /" + (CJ.cff ? "FontFile3" : "FontFile2") + " 10 0 R >>");
      objs.push("<< " + (CJ.cff ? "/Subtype /CIDFontType0C " : "/Length1 " + CJ.bytes.length + " ") + "/Length " + CJ.bytes.length + " >>\nstream\n" + bin + "\nendstream");
      objs.push("<< /Length " + cmap.length + " >>\nstream\n" + cmap + "\nendstream");
    }
    if (bgObj) objs.push(bgObj);                                            // 3.323.0: object bgN (after the CJK font's 7 - 11)
    // the title: plain when WinAnsi shows it, else UTF-16 (a solid named in Chinese)
    const tt = String(opt.title || "Drawing"), tcp = [...tt].map((ch) => ch.codePointAt(0));
    objs.push("<< /Title " + (needsCJK(tt) ? "<FEFF" + tcp.map((cp) => (cp > 0xffff ? [0xd800 + ((cp - 0x10000) >> 10), 0xdc00 + ((cp - 0x10000) & 1023)] : [cp]).map((v) => v.toString(16).padStart(4, "0").toUpperCase()).join("")).join("") + ">" : pdfStr(tt)) + " /Producer (bitGen Studio Sketcher) >>");
    let s = "%PDF-1.4\n%âãÏÓ\n"; const off = [];
    objs.forEach((b, i) => { off.push(s.length); s += (i + 1) + " 0 obj\n" + b + "\nendobj\n"; });
    const xr = s.length;
    s += "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + off.map((x) => String(x).padStart(10, "0") + " 00000 n \n").join("");
    s += "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R /Info " + objs.length + " 0 R >>\nstartxref\n" + xr + "\n%%EOF\n";
    const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255;   // all ASCII but the 4 marker bytes (+ the font file's)
    return u;
  }

  /* ---------------- 📄 Plans (3.317.0) */
  const hex = (c) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
  /** the sheet's svg -> a Plans page {w, h, prims} (y up) */
  function toPlans(svg) {
    const P = prims(svg), H = P.h, f = (q) => [q[0], H - q[1]], out = [];
    P.items.forEach((it) => {
      if (it.st.panel) return;                                            // 3.323.0: Plans has its own paper
      const st = it.st, col = hex(st.col), lw = st.lw || 0.25, dash = st.dash ? st.dash.slice() : null;
      if (it.t === "line") out.push({ t: "line", pts: [f(it.a), f(it.b)], col, lw, dash });
      else if (it.t === "poly") out.push(it.closed ? { t: "poly", rings: [it.pts.map(f)], fill: null, stroke: col, lw } : { t: "line", pts: it.pts.map(f), col, lw, dash });
      else if (it.t === "fill") out.push({ t: "poly", rings: [it.pts.map(f)], fill: col, stroke: null, lw: 0 });
      else if (it.t === "dot" || it.t === "circle") { const ring = []; for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; ring.push(f([it.c[0] + Math.cos(a) * it.r, it.c[1] + Math.sin(a) * it.r])); } out.push(it.t === "dot" ? { t: "poly", rings: [ring], fill: col, stroke: null, lw: 0 } : { t: "poly", rings: [ring], fill: null, stroke: col, lw }); }
      else if (it.t === "cut") { hatch(it.loops).forEach(([a, b]) => out.push({ t: "line", pts: [f(a), f(b)], col: "#000000", lw: 0.2, dash: null })); out.push({ t: "poly", rings: it.loops.map((l) => l.map(f)), fill: null, stroke: col, lw }); }
      else if (it.t === "text") out.push({ t: "text", x: it.p[0], y: H - it.p[1], s: st.size, str: String(it.s).replace(/⌀/g, "Ø"), col, bold: !!st.bold, align: it.anchor === "middle" ? "c" : it.anchor === "end" ? "r" : "l", vmid: false, rot: it.ang || 0 });
    });
    return { w: P.w, h: H, prims: out };
  }
  const api = { prims, hatch, dxf, pdf, textWidth, cjkNeeded, cjkFor, toPlans };
  if (typeof module !== "undefined" && module.exports && !(root.document && root.document.getElementById)) module.exports = api;
  else root.PPDrawOut = api;
})(typeof window !== "undefined" ? window : globalThis);
