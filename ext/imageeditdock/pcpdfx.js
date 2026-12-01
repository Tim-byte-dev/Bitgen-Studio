/* pcpdfx.js — PDF/X AND PREFLIGHT (3.101.0), window.PCPdfX.
 *
 * Tim (verbatim): "then go next" - docs/CORELDRAW-GAP.md Round C item 1 (PDF/X + a preflight list).
 *
 *   FILE ▸ EXPORT ▸ DOCUMENT … ▸ Print-ready ▸ Standard: PDF/X-4 (transparency and layers kept) or PDF/X-1a (no
 *   transparency, no layers - the oldest, safest one). Either one: CMYK and embedded fonts are forced on, the file gets
 *   an OUTPUT INTENT - an ICC colour profile made here from the same press model the CMYK numbers come from (coated /
 *   uncoated / newsprint; no third-party profile data) - XMP metadata, the PDF/X keys, a document ID, no object streams
 *   and the right PDF version (1.6 / 1.4).
 *   🔍 PREFLIGHT (the dialog's button, and before every PDF/X export): fonts that cannot be embedded, pictures below
 *   300 ppi, RGB colour in a print job, hairlines under 0.25 pt, content at the page edge with no bleed, text within 3
 *   mm of the trim, ink over the press's limit, transparency in a PDF/X-1a, empty pages. Errors stop a PDF/X export
 *   (Export anyway = a plain print PDF without the PDF/X marks); warnings are listed.
 * Pure (Node: scripts/test-ie310100.js): xyz50, labOf, srgbOfLab, iccProfile, xmpPacket, preflight, finish, STANDARDS.
 */
(function (root) {
  "use strict";
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ================================ colour ================================ */
  const lin = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  const enc = (v) => { v = clamp(v, 0, 1); return v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; };
  const M50 = [0.4360747, 0.3850649, 0.1430804, 0.2225045, 0.7168786, 0.0606169, 0.0139322, 0.0971045, 0.7141733];   // sRGB -> XYZ (D50, Bradford)
  const inv3 = (m) => { const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C; return [A, -(b * i - c * h), b * f - c * e, B, a * i - c * g, -(a * f - c * d), C, -(a * h - b * g), a * e - b * d].map((v) => v / det); };
  const M50i = inv3(M50), WP = [0.9642, 1, 0.8249];
  /** sRGB (0..1) -> XYZ D50 */
  function xyz50(r, g, b) { const R = lin(r), G = lin(g), B = lin(b); return [M50[0] * R + M50[1] * G + M50[2] * B, M50[3] * R + M50[4] * G + M50[5] * B, M50[6] * R + M50[7] * G + M50[8] * B]; }
  const fL = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116), fLi = (t) => (t * t * t > 216 / 24389 ? t * t * t : (116 * t - 16) / (24389 / 27));
  /** sRGB (0..1) -> L*a*b* (D50, the ICC connection space) */
  function labOf(r, g, b) { const [X, Y, Z] = xyz50(r, g, b), fx = fL(X / WP[0]), fy = fL(Y / WP[1]), fz = fL(Z / WP[2]); return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)]; }
  /** L*a*b* (D50) -> sRGB (0..1, unclamped - out of range = outside sRGB) */
  function srgbOfLab(L, a, b) {
    const fy = (L + 16) / 116, X = WP[0] * fLi(fy + a / 500), Y = WP[1] * fLi(fy), Z = WP[2] * fLi(fy - b / 200);
    const R = M50i[0] * X + M50i[1] * Y + M50i[2] * Z, G = M50i[3] * X + M50i[4] * Y + M50i[5] * Z, B = M50i[6] * X + M50i[7] * Y + M50i[8] * Z;
    const e = (v) => (v < 0 ? -enc(-v) : enc(v));
    return [R > 1 ? 1 + (R - 1) : e(R), G > 1 ? 1 + (G - 1) : e(G), B > 1 ? 1 + (B - 1) : e(B)];
  }

  /* ================================ the ICC profile ================================ */
  /** an ICC v2 output profile (CMYK <-> Lab, lut16 tables) of a press: pr = {rel(c, m, y, k) -> sRGB 0..1 (how it prints,
   *  paper = white), absS(c, m, y, k) (paper as it is)}, toCmyk(r, g, b 0..255) -> [c, m, y, k] 0..1, gamut(r, g, b) -> dE.
   *  A2B (9^4 grid) = what each ink mix prints as; B2A (17^3 grid) = the separation for each colour; gamt = in / out */
  function iccProfile(pr, toCmyk, name, o) {
    const opt = o || {}, gA = opt.gridA || 9, gB = opt.gridB || 17, enc16 = (v) => Math.round(clamp(v, 0, 1) * 65535);
    const labEnc = (L, a, b) => [Math.round(clamp(L, 0, 100.39) * 652.8), Math.round(clamp((a + 128) * 256, 0, 65535)), Math.round(clamp((b + 128) * 256, 0, 65535))];
    const labDec = (v) => [v[0] / 652.8, v[1] / 256 - 128, v[2] / 256 - 128];
    // lut16 ('mft2') with 2-entry linear input / output tables
    function mft2(inC, outC, g, fn) {
      const n = Math.pow(g, inC), size = 52 + inC * 2 * 2 + n * outC * 2 + outC * 2 * 2, B = new DataView(new ArrayBuffer(size));
      let p = 0; const u8 = (v) => B.setUint8(p++, v), u16 = (v) => { B.setUint16(p, v); p += 2; }, u32 = (v) => { B.setUint32(p, v >>> 0); p += 4; }, s15 = (v) => { B.setInt32(p, Math.round(v * 65536)); p += 4; };
      u32(0x6d667432); u32(0); u8(inC); u8(outC); u8(g); u8(0);
      for (let i = 0; i < 9; i++) s15(i % 4 === 0 ? 1 : 0);
      u16(2); u16(2);
      for (let c = 0; c < inC; c++) { u16(0); u16(65535); }
      const idx = new Array(inC).fill(0);
      for (let k = 0; k < n; k++) {
        let r = k; for (let c = inC - 1; c >= 0; c--) { idx[c] = r % g; r = Math.floor(r / g); }   // the first input is the most significant
        const out = fn(idx.map((v) => v / (g - 1)));
        for (let c = 0; c < outC; c++) u16(out[c]);
      }
      for (let c = 0; c < outC; c++) { u16(0); u16(65535); }
      return new Uint8Array(B.buffer);
    }
    const a2b = mft2(4, 3, gA, ([c, m, y, k]) => { const s = pr.rel(c, m, y, k), L = labOf(s[0], s[1], s[2]); return labEnc(L[0], L[1], L[2]); });
    const sepOf = (u) => { const [L, a, b] = labDec(u.map((v) => v * 65535)), s = srgbOfLab(L, a, b); return s.map((v) => clamp(v, 0, 1)); };
    const b2a = mft2(3, 4, gB, (u) => { const s = sepOf(u), c = toCmyk(s[0] * 255, s[1] * 255, s[2] * 255); return [enc16(c[0]), enc16(c[1]), enc16(c[2]), enc16(c[3])]; });
    const gam = mft2(3, 1, gB, (u) => { const [L, a, b] = labDec(u.map((v) => v * 65535)), s = srgbOfLab(L, a, b), out = s.some((v) => v < -0.01 || v > 1.01); const s2 = s.map((v) => clamp(v, 0, 1)); return [out || (opt.gamut && opt.gamut(s2[0] * 255, s2[1] * 255, s2[2] * 255) > 6) ? 65535 : 0]; });
    // the small tags
    const ascii = (t) => Array.from(String(t)).map((ch) => (ch.charCodeAt(0) < 128 ? ch.charCodeAt(0) : 63));
    const desc = (() => { const s = ascii(name || "Press"), B = new DataView(new ArrayBuffer(12 + s.length + 1 + 8 + 3 + 67)); B.setUint32(0, 0x64657363); B.setUint32(8, s.length + 1); s.forEach((v, i) => B.setUint8(12 + i, v)); return new Uint8Array(B.buffer); })();
    const text = (t) => { const s = ascii(t), B = new Uint8Array(8 + s.length + 1); new DataView(B.buffer).setUint32(0, 0x74657874); B.set(s, 8); return B; };
    const xyz = (X, Y, Z) => { const B = new DataView(new ArrayBuffer(20)); B.setUint32(0, 0x58595a20); B.setInt32(8, Math.round(X * 65536)); B.setInt32(12, Math.round(Y * 65536)); B.setInt32(16, Math.round(Z * 65536)); return new Uint8Array(B.buffer); };
    const pw = pr.absS ? pr.absS(0, 0, 0, 0) : [1, 1, 1], W = xyz50(pw[0], pw[1], pw[2]);
    const blobs = [["desc", desc], ["cprt", text(opt.copyright || "No copyright, use freely")], ["wtpt", xyz(W[0], W[1], W[2])], ["A2B0", a2b], ["B2A0", b2a], ["gamt", gam]];
    const shared = { A2B1: "A2B0", A2B2: "A2B0", B2A1: "B2A0", B2A2: "B2A0" };
    const tags = blobs.map((b) => b[0]).concat(Object.keys(shared)), headLen = 128 + 4 + tags.length * 12;
    let off = headLen; const at = {};
    for (const [sig, data] of blobs) { at[sig] = [off, data.length]; off += Math.ceil(data.length / 4) * 4; }
    const out = new Uint8Array(off), V = new DataView(out.buffer), sig4 = (p, s) => { for (let i = 0; i < 4; i++) out[p + i] = s.charCodeAt(i); };
    const d = opt.date || new Date();
    V.setUint32(0, off); V.setUint32(8, 0x02100000); sig4(12, "prtr"); sig4(16, "CMYK"); sig4(20, "Lab ");
    [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()].forEach((v, i) => V.setUint16(24 + i * 2, v));
    sig4(36, "acsp"); V.setUint32(64, 0); V.setInt32(68, 0xf6d6); V.setInt32(72, 0x10000); V.setInt32(76, 0xd32d);
    V.setUint32(128, tags.length);
    tags.forEach((t, i) => { const src = shared[t] || t; sig4(132 + i * 12, t); V.setUint32(136 + i * 12, at[src][0]); V.setUint32(140 + i * 12, at[src][1]); });
    for (const [sig, data] of blobs) out.set(data, at[sig][0]);
    return out;
  }

  /* ================================ PDF/X ================================ */
  const STANDARDS = {
    x4: { label: "PDF/X-4", version: "PDF/X-4", pdf: [1, 6], transparency: true, layers: true },
    x1a: { label: "PDF/X-1a", version: "PDF/X-1a:2003", pdf: [1, 4], transparency: false, layers: false },
  };
  const xesc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[ch]));
  /** the XMP packet: title, dates, producer, IDs, the PDF/X version */
  function xmpPacket(m) {
    const iso = (m.date || new Date()).toISOString().replace(/\.\d{3}Z$/, "Z"), st = STANDARDS[m.std] || STANDARDS.x4;
    const pdfx = m.std === "x1a" ? `<pdfx:GTS_PDFXVersion>${st.version}</pdfx:GTS_PDFXVersion><pdfx:GTS_PDFXConformance>${st.version}</pdfx:GTS_PDFXConformance>` : `<pdfxid:GTS_PDFXVersion>${st.version}</pdfxid:GTS_PDFXVersion>`;
    return `<?xpacket begin="﻿" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:pdf="http://ns.adobe.com/pdf/1.3/" xmlns:xmpMM="http://ns.adobe.com/xap/1.0/mm/" xmlns:pdfxid="http://www.npes.org/pdfx/ns/id/" xmlns:pdfx="http://ns.adobe.com/pdfx/1.3/">
<dc:format>application/pdf</dc:format><dc:title><rdf:Alt><rdf:li xml:lang="x-default">${xesc(m.title || "document")}</rdf:li></rdf:Alt></dc:title>
<xmp:CreateDate>${iso}</xmp:CreateDate><xmp:ModifyDate>${iso}</xmp:ModifyDate><xmp:MetadataDate>${iso}</xmp:MetadataDate><xmp:CreatorTool>bitGen Studio</xmp:CreatorTool>
<pdf:Producer>bitGen Studio</pdf:Producer><pdf:Trapped>False</pdf:Trapped>
<xmpMM:DocumentID>uuid:${m.id}</xmpMM:DocumentID><xmpMM:InstanceID>uuid:${m.id}</xmpMM:InstanceID><xmpMM:RenditionClass>default</xmpMM:RenditionClass><xmpMM:VersionID>1</xmpMM:VersionID>
${pdfx}
</rdf:Description></rdf:RDF></x:xmpmeta>
<?xpacket end="w"?>`;
  }
  const uuidOf = (hex32) => `${hex32.slice(0, 8)}-${hex32.slice(8, 12)}-${hex32.slice(12, 16)}-${hex32.slice(16, 20)}-${hex32.slice(20, 32)}`;
  /** a pdf-lib document made PDF/X before it is saved: x = {std, icc (bytes), condition, title, date, id (32 hex)} */
  function finish(PL, pdf, x) {
    const st = STANDARDS[x.std] || STANDARDS.x4, ctx = pdf.context, N = (n) => PL.PDFName.of(n), date = x.date || new Date();
    pdf.setTitle(x.title || "document"); pdf.setProducer("bitGen Studio"); pdf.setCreator("bitGen Studio"); pdf.setCreationDate(date); pdf.setModificationDate(date);
    const info = ctx.lookup(ctx.trailerInfo.Info);
    info.set(N("GTS_PDFXVersion"), PL.PDFString.of(st.version)); if (x.std === "x1a") info.set(N("GTS_PDFXConformance"), PL.PDFString.of(st.version));
    info.set(N("Trapped"), N("False"));
    const icc = ctx.register(ctx.flateStream(x.icc, { N: 4 }));
    const cond = x.condition || "Press";
    const oi = ctx.obj({ Type: "OutputIntent", S: "GTS_PDFX", DestOutputProfile: icc });
    oi.set(N("OutputConditionIdentifier"), PL.PDFString.of("Custom")); oi.set(N("OutputCondition"), PL.PDFString.of(cond)); oi.set(N("Info"), PL.PDFString.of(cond));
    pdf.catalog.set(N("OutputIntents"), ctx.obj([oi]));
    const id = x.id || "00000000000000000000000000000000", xmp = xmpPacket({ std: x.std, title: x.title, date, id: uuidOf(id) });
    const meta = ctx.register(ctx.stream(new TextEncoder().encode(xmp), { Type: "Metadata", Subtype: "XML" }));
    pdf.catalog.set(N("Metadata"), meta);
    if (!st.layers) pdf.catalog.delete(N("OCProperties"));
    ctx.trailerInfo.ID = ctx.obj([PL.PDFHexString.of(id), PL.PDFHexString.of(id)]);
    ctx.header = PL.PDFHeader.forVersion(st.pdf[0], st.pdf[1]);
    return { version: st.version, pdf: st.pdf.join(".") };
  }

  /* ================================ preflight ================================ */
  const fontKey = (it) => (it.family || "") + "|" + (it.weight || 400) + "|" + !!it.italic;
  /** the export pages (pcdtpout's pagesOut) checked for print: o = {std (x4 | x1a | null), print (bool), cmyk, bleedMm,
   *  embed, tac (0..4), fonts {key: {ok, why}}, inkOf(r, g, b) -> [c, m, y, k]} -> {list [{level: error | warn | ok |
   *  info, code, msg, where}], errors, warnings} */
  function preflight(pages, o) {
    const opt = o || {}, st = opt.std ? STANDARDS[opt.std] : null, list = [], add = (level, code, msg, where) => list.push({ level, code, msg, where: where || [] });
    const pdfx = !!st, cmyk = pdfx || !!opt.cmyk, bleed = Math.max(0, +opt.bleedMm || 0), print = pdfx || !!opt.print;
    // fonts
    const badFont = new Map();
    for (const p of pages) for (const L of p.layers) for (const it of L.items) if (it.t === "text") {
      const f = opt.fonts && opt.fonts[fontKey(it)];
      if ((pdfx || opt.embed || print) && f && !f.ok) { const k = it.family || "?"; if (!badFont.has(k)) badFont.set(k, { why: f.why, where: [] }); badFont.get(k).where.push(p.name + " / " + L.name); }
    }
    for (const [fam, b] of badFont) add(pdfx ? "error" : "warn", "font", `The font “${fam}” can't be embedded (${b.why || "no font file on this computer"}) - its text would fall back to a standard font${pdfx ? ", which PDF/X does not allow" : ""}. Pick another font or convert the text to shapes.`, b.where);
    if (!badFont.size) add("ok", "font", "Fonts: every type layer can be embedded.");
    // picture resolution (a page's pictures are made at its pixels per inch)
    const lowRes = pages.filter((p) => p.layers.some((L) => L.items.some((it) => it.t === "img")) && 72 / p.k < 299);
    if (lowRes.length) add("warn", "res", `Pictures on ${lowRes.length} page(s) print at ${[...new Set(lowRes.map((p) => Math.round(72 / p.k)))].join(" / ")} ppi - 300 ppi is the usual for print. Set the page to 300 dpi (Pages ▸ Page setup) before the pictures go in.`, lowRes.map((p) => p.name));
    else add("ok", "res", "Picture resolution: 300 ppi or more.");
    // colour
    if (!cmyk) add("warn", "rgb", "Colour is RGB - the print shop's conversion decides how it prints. Choose CMYK (or a PDF/X standard).");
    else add("ok", "rgb", pdfx ? "Colour: CMYK, with the press's profile as the output intent." : "Colour: CMYK.");
    // hairlines, edges, text near the trim, transparency, ink
    const hair = [], edge = [], nearTrim = [], transp = [], ink = [];
    const safe = 3 / 25.4 * 72, tac = opt.tac || 3;
    for (const p of pages) {
      const W = p.w, H = p.h, sp = safe / p.k, empty = !p.layers.some((L) => L.items.length);
      if (empty) add("info", "empty", `${p.name} is empty.`, [p.name]);
      for (const L of p.layers) for (const it of L.items) {
        const where = p.name + " / " + L.name;
        let box = null, alpha = it.alpha == null ? 1 : it.alpha, white = false;
        if (it.t === "vec") {
          for (const v of it.items) {
            white = (it.items.every((q) => /^#?f[a-f]f[a-f]f[a-f]$/i.test(q.color || "") && q.t === "fill"));   // paper-white: nothing to bleed
            if (v.t === "stroke" && v.width * p.k < 0.25) hair.push(where + ` (${Math.round(v.width * p.k * 100) / 100} pt)`);
            if (v.alpha < 1) alpha = Math.min(alpha, v.alpha);
            for (const s of v.segs) for (let j = 1; j + 1 < s.length; j += 2) { const x = s[j], y = s[j + 1]; box = box ? [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)] : [x, y, x, y]; }
            if (opt.inkOf) { const m = /^#?([0-9a-f]{6})$/i.exec(v.color || ""); if (m) { const n = parseInt(m[1], 16), c = opt.inkOf((n >> 16) & 255, (n >> 8) & 255, n & 255); if (c[0] + c[1] + c[2] + c[3] > tac + 0.02) ink.push(where); } }
          }
        } else if (it.t === "img") {
          box = [it.x, it.y, it.x + it.w, it.y + it.h];
          if (it.rgba) { white = true; for (let i = 0; i < it.rgba.length && white; i += 4 * 13) if (it.rgba[i + 3] > 8 && (it.rgba[i] < 250 || it.rgba[i + 1] < 250 || it.rgba[i + 2] < 250)) white = false; }
          if (it.rgba) { for (let i = 3; i < it.rgba.length; i += 4 * 3) if (it.rgba[i] > 0 && it.rgba[i] < 255) { alpha = Math.min(alpha, 0.99); break; } }
          if (opt.inkOf && it.rgba) { let over = false; for (let i = 0; i < it.rgba.length && !over; i += 4 * 97) { if (it.rgba[i + 3] < 128) continue; const c = opt.inkOf(it.rgba[i], it.rgba[i + 1], it.rgba[i + 2]); if (c[0] + c[1] + c[2] + c[3] > tac + 0.02) over = true; } if (over) ink.push(where); }
        } else if (it.t === "text") {
          for (const ln of it.lines) {
            if (!ln.s) continue;
            const w = it.size * 0.55 * [...ln.s].length, x0 = it.align === "center" ? ln.x - w / 2 : it.align === "right" ? ln.x - w : ln.x, y0 = ln.y - it.size * 0.8;
            const b = [x0, y0, x0 + w, ln.y + it.size * 0.25]; box = box ? [Math.min(box[0], b[0]), Math.min(box[1], b[1]), Math.max(box[2], b[2]), Math.max(box[3], b[3])] : b;
          }
          if (box && (box[0] < sp || box[1] < sp || box[2] > W - sp || box[3] > H - sp)) nearTrim.push(where);
        }
        if (box && !white && (box[0] <= 0.5 || box[1] <= 0.5 || box[2] >= W - 0.5 || box[3] >= H - 0.5)) edge.push(where);
        if (alpha < 1) transp.push(where);
      }
    }
    if (hair.length) add("warn", "hair", `${hair.length} outline(s) thinner than 0.25 pt - they may not print. Make them at least 0.25 pt.`, hair);
    else add("ok", "hair", "Outlines: none thinner than 0.25 pt.");
    if (edge.length && bleed < 2.9) add("warn", "bleed", `${edge.length} layer(s) touch the page edge but the bleed is ${bleed} mm - set a 3 mm bleed so a slightly-off cut leaves no white line.`, edge);
    else add("ok", "bleed", edge.length ? `Bleed: ${bleed} mm for the ${edge.length} layer(s) at the edge.` : "Bleed: nothing touches the page edge.");
    if (nearTrim.length) add("warn", "safe", `${nearTrim.length} text layer(s) within 3 mm of the page edge - the cut may clip them. Move them in.`, nearTrim);
    if (transp.length && st && !st.transparency) add("error", "transp", `${transp.length} layer(s) use transparency, which ${st.label} can't hold. Use PDF/X-4, or make them solid.`, transp);
    else if (transp.length) add("info", "transp", `${transp.length} layer(s) use transparency${pdfx ? " (fine in " + st.label + ")" : ""}.`, transp);
    if (ink.length) add("warn", "ink", `${ink.length} layer(s) use more than ${Math.round(tac * 100)} % ink - it may not dry. Lighten the darkest colours.`, ink);
    else if (cmyk && opt.inkOf) add("ok", "ink", `Ink: within ${Math.round(tac * 100)} %.`);
    // 3.103.0: the spot inks (pcspotink.js) - each one its own plate
    const spot = new Map();
    for (const p of pages) for (const L of p.layers) for (const it of L.items) if (it.t === "vec" && it.spot && it.spot.name) { if (!spot.has(it.spot.name)) spot.set(it.spot.name, []); spot.get(it.spot.name).push(p.name + " / " + L.name); }
    if (spot.size) add("info", "spot", `Spot inks: ${[...spot.keys()].map((n) => "“" + n + "”").join(", ")} - each prints from a plate of its own; tell your printer.`, [...spot.values()].flat());
    const errors = list.filter((x) => x.level === "error").length, warnings = list.filter((x) => x.level === "warn").length;
    return { list, errors, warnings };
  }
  const ICON = { error: "⛔", warn: "⚠", ok: "✓", info: "ℹ" };
  /** the report as HTML (the export dialog's list) */
  function reportHtml(r) {
    const e = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const order = { error: 0, warn: 1, info: 2, ok: 3 };
    return `<div class="pfHead" style="font-weight:600;margin:4px 0">Preflight: ${r.errors ? `<span style="color:#ff6b6b">${r.errors} error${r.errors > 1 ? "s" : ""}</span>` : "no errors"}, ${r.warnings} warning${r.warnings === 1 ? "" : "s"}</div>`
      + r.list.slice().sort((a, b) => order[a.level] - order[b.level]).map((x) => `<div class="pf pf-${x.level}" data-code="${x.code}" style="margin:2px 0;line-height:1.35;color:${x.level === "error" ? "#ff8a8a" : x.level === "warn" ? "#ffcc66" : x.level === "ok" ? "#8fd18f" : "inherit"}">${ICON[x.level]} ${e(x.msg)}${x.where.length ? `<div style="color:var(--pc-dim,#999);font-size:11px;margin-left:16px">${e(x.where.slice(0, 6).join(" · "))}${x.where.length > 6 ? ` … +${x.where.length - 6}` : ""}</div>` : ""}</div>`).join("");
  }

  const api = { xyz50, labOf, srgbOfLab, iccProfile, xmpPacket, finish, preflight, reportHtml, fontKey, STANDARDS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.document) root.PCPdfX = api;
})(typeof window !== "undefined" ? window : globalThis);
