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
 * Pure (Node: scripts/test-pp331500.js): prims, hatch, dxf, pdf, textWidth.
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
    if (cls.includes("hid")) return { layer: "HIDDEN", col: [0, 0, 0], lw: 0.25, dash: [2, 1.2] };
    if (cls.includes("vis")) return { layer: "VISIBLE", col: [0, 0, 0], lw: 0.5 };
    if (cls.includes("cut")) return { layer: "CUT", col: [0, 0, 0], lw: 0.5 };
    if (cls.includes("ah") || has("dim")) return { layer: "DIM", col: [26, 95, 180], lw: 0.18 };
    if (has("cutline")) return { layer: "CUTLINE", col: [0, 0, 0], lw: 0.35, dash: [6, 1.2, 1, 1.2] };
    if (has("cl")) return { layer: "CENTER", col: [0, 0, 0], lw: 0.18, dash: [3, 0.8, 0.6, 0.8] };
    if (has("tb")) return { layer: "BORDER", col: [0, 0, 0], lw: 0.5 };
    return { layer: "BORDER", col: [0, 0, 0], lw: 0.7 };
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
      if (tag === "text") {
        if (!close) { const r = /rotate\(\s*(-?[\d.]+)/.exec(a.transform || ""); txt = { t: "text", p: [+a.x || 0, +a.y || 0], anchor: a["text-anchor"] || "start", ang: r ? -+r[1] : 0, s: "", st: styleOf(cls, gs, "text") }; if (self) { items.push(txt); txt = null; } }
        else if (txt) { txt.s = ent(txt.s); if (txt.s.trim()) items.push(txt); txt = null; }
        continue;
      }
      if (close) continue;
      const st = styleOf(cls, gs, tag);
      if (tag === "line") items.push({ t: "line", a: [+a.x1, +a.y1], b: [+a.x2, +a.y2], st });
      else if (tag === "polyline" || tag === "polygon") { const v = nums(a.points), pts = []; for (let i = 0; i + 1 < v.length; i += 2) pts.push([v[i], v[i + 1]]); if (pts.length > 1) items.push({ t: "poly", pts, closed: tag === "polygon", st }); }
      else if (tag === "path") {
        const L = pathLoops(a.d);
        if (cls.includes("cut")) { if (L.length) items.push({ t: "cut", loops: L.map((l) => l.pts), st }); }
        else if (cls.includes("ah")) L.forEach((l) => items.push({ t: "fill", pts: l.pts, st }));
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
  function textWidth(s, size, bold) { return codes(s).reduce((a, c) => a + (c >= 32 && c <= 126 ? HW[c - 32] : c === 0xd7 ? 584 : c === 0xb7 ? 278 : 667), 0) / 1000 * size * (bold ? 1.06 : 1); }

  /* ---------------- .dxf (R12) */
  const LTYPES = [["CONTINUOUS", "Solid line", []], ["DASHED", "Dashed __ __ __", [2, -1.2]], ["CENTER", "Center ____ _ ____", [3, -0.8, 0.6, -0.8]], ["DASHDOT", "Dash dot __ . __", [6, -1.2, 1, -1.2]]];
  const LAYERS = [["0", 7, "CONTINUOUS"], ["VISIBLE", 7, "CONTINUOUS"], ["HIDDEN", 7, "DASHED"], ["CENTER", 7, "CENTER"], ["DIM", 5, "CONTINUOUS"], ["CUT", 7, "CONTINUOUS"], ["HATCH", 8, "CONTINUOUS"], ["CUTLINE", 7, "DASHDOT"], ["TEXT", 7, "CONTINUOUS"], ["BORDER", 7, "CONTINUOUS"]];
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
    const line = (a, b, L) => { g(0, "LINE"); g(8, L); g(10, f(a[0])); g(20, f(y(a[1]))); g(30, 0); g(11, f(b[0])); g(21, f(y(b[1]))); g(31, 0); };
    const poly = (pts, closed, L) => { if (pts.length === 2 && !closed) return line(pts[0], pts[1], L); g(0, "POLYLINE"); g(8, L); g(66, 1); g(10, 0); g(20, 0); g(30, 0); g(70, closed ? 1 : 0); pts.forEach((p) => { g(0, "VERTEX"); g(8, L); g(10, f(p[0])); g(20, f(y(p[1]))); g(30, 0); }); g(0, "SEQEND"); g(8, L); };
    P.items.forEach((it) => {
      const L = it.st.layer;
      if (it.t === "line") line(it.a, it.b, L);
      else if (it.t === "poly") poly(it.pts, it.closed, L);
      else if (it.t === "fill") { const q = it.pts.slice(0, 4); while (q.length < 4) q.push(q[q.length - 1]); g(0, "SOLID"); g(8, L); [[10, 20, 30], [11, 21, 31], [12, 22, 32], [13, 23, 33]].forEach(([a, b, c], i) => { const p = q[i === 2 ? 3 : i === 3 ? 2 : i]; g(a, f(p[0])); g(b, f(y(p[1]))); g(c, 0); }); }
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
    texts.forEach((it) => {
      const s = it.st.size, wv = textWidth(it.s, s, it.st.bold), sh = it.anchor === "middle" ? -wv / 2 : it.anchor === "end" ? -wv : 0;
      // the text's own x axis on the sheet (y down): along x, or straight up when the svg turned it -90
      const r = (it.ang || 0) * Math.PI / 180, ux = [Math.cos(r), -Math.sin(r)], uy = [-Math.sin(r), -Math.cos(r)], at = [it.p[0] + ux[0] * sh, it.p[1] + ux[1] * sh];
      fill(it.st);
      c.push("BT /" + (it.st.bold ? "F2" : "F1") + " " + k(s) + " Tf " + [ux[0], ux[1], uy[0], uy[1], at[0], at[1]].map(k).join(" ") + " Tm " + pdfStr(it.s) + " Tj ET");
    });
    c.push("Q");
    const stream = c.join("\n"), W = k(P.w * MM), Hh = k(P.h * MM);
    const objs = [
      "<< /Type /Catalog /Pages 2 0 R >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + W + " " + Hh + "] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
      "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream",
      "<< /Title " + pdfStr(opt.title || "Drawing") + " /Producer (bitGen Studio Sketcher) >>",
    ];
    let s = "%PDF-1.4\n%âãÏÓ\n"; const off = [];
    objs.forEach((b, i) => { off.push(s.length); s += (i + 1) + " 0 obj\n" + b + "\nendobj\n"; });
    const xr = s.length;
    s += "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + off.map((x) => String(x).padStart(10, "0") + " 00000 n \n").join("");
    s += "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R /Info " + objs.length + " 0 R >>\nstartxref\n" + xr + "\n%%EOF\n";
    const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255;   // all ASCII but the 4 marker bytes
    return u;
  }

  const api = { prims, hatch, dxf, pdf, textWidth };
  if (typeof module !== "undefined" && module.exports && !(root.document && root.document.getElementById)) module.exports = api;
  else root.PPDrawOut = api;
})(typeof window !== "undefined" ? window : globalThis);
