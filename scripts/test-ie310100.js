#!/usr/bin/env node
/* bitGen Studio 3.101.0: PDF/X + preflight - pcpdfx.js (labOf, srgbOfLab, iccProfile, xmpPacket, finish, preflight,
 * reportHtml) and pcdtpout.buildPdf with o.pdfx (real files through pdf-lib). Tim: "then go next" (CORELDRAW-GAP Round C
 * item 1). littlecms reading the profile: scripts/test-ie310100-cms.js. */
"use strict";
const fs = require("fs"), path = require("path");
const X = require("../ext/imageeditdock/pcpdfx.js"), O = require("../ext/imageeditdock/pcdtpout.js"), MO = require("../ext/imageeditdock/pcmode.js");
const PL = require("../static/vendor/pdf-lib.min.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

(async () => {
  // ---- colour
  const w = X.labOf(1, 1, 1), k = X.labOf(0, 0, 0), red = X.labOf(1, 0, 0), back = X.srgbOfLab(...red);
  check("labOf: white = L 100 (a, b 0), black = L 0, sRGB red ≈ L 54 a 81 b 70 (D50)", near(w[0], 100, 0.05) && near(w[1], 0, 0.1) && near(w[2], 0, 0.1) && near(k[0], 0, 1e-6) && near(red[0], 54.3, 0.3) && near(red[1], 80.8, 0.5) && near(red[2], 69.9, 0.5), { w, red });
  check("srgbOfLab undoes labOf", near(back[0], 1, 1e-3) && near(back[1], 0, 1e-3) && near(back[2], 0, 1e-3), back);
  check("srgbOfLab: a colour outside sRGB comes back out of range (L 50, a -120)", X.srgbOfLab(50, -120, 0).some((v) => v < 0 || v > 1));

  // ---- the ICC profile from the press model
  const lut = MO.buildLut({ press: "coated", gcr: "medium" }, 17);
  const icc = X.iccProfile(lut.press, (r, g, b) => MO.lutAt(lut, lut.cmyk, 4, r, g, b), "bitGen coated press", { gamut: (r, g, b) => MO.lutAt(lut, lut.de, 1, r, g, b)[0] });
  const V = new DataView(icc.buffer, icc.byteOffset), sig = (p) => String.fromCharCode(...icc.slice(p, p + 4));
  const tags = {}; for (let i = 0; i < V.getUint32(128); i++) tags[sig(132 + i * 12)] = [V.getUint32(136 + i * 12), V.getUint32(140 + i * 12)];
  check("iccProfile: a v2.1 printer profile, CMYK -> Lab, its size in its header, 'acsp', D50", V.getUint32(0) === icc.length && V.getUint32(8) === 0x02100000 && sig(12) === "prtr" && sig(16) === "CMYK" && sig(20) === "Lab " && sig(36) === "acsp" && V.getInt32(68) === 0xf6d6, { size: icc.length });
  check("…the tags an output profile needs (desc, cprt, wtpt, A2B0-2, B2A0-2, gamt), the three intents sharing one table", ["desc", "cprt", "wtpt", "A2B0", "A2B1", "A2B2", "B2A0", "B2A1", "B2A2", "gamt"].every((t) => tags[t]) && tags.A2B1[0] === tags.A2B0[0] && tags.B2A2[0] === tags.B2A0[0] && sig(tags.A2B0[0]) === "mft2" && icc[tags.A2B0[0] + 8] === 4 && icc[tags.A2B0[0] + 9] === 3 && icc[tags.B2A0[0] + 8] === 3 && icc[tags.B2A0[0] + 9] === 4, Object.keys(tags));
  // (littlecms reading the profile: scripts/test-ie310100-cms.js - it runs Python, so it is not one of the ci-units)
  // ---- XMP
  const xmp = X.xmpPacket({ std: "x4", title: "Brochure <A&B>", date: new Date("2026-12-02T10:00:00Z"), id: "1234" });
  check("xmpPacket: PDF/X-4 in the pdfxid namespace, the title escaped, the dates, Trapped False", /<pdfxid:GTS_PDFXVersion>PDF\/X-4<\/pdfxid:GTS_PDFXVersion>/.test(xmp) && /Brochure &lt;A&amp;B&gt;/.test(xmp) && /<xmp:CreateDate>2026-12-02T10:00:00Z<\/xmp:CreateDate>/.test(xmp) && /<pdf:Trapped>False<\/pdf:Trapped>/.test(xmp) && /^<\?xpacket begin=/.test(xmp));
  check("xmpPacket X-1a: version + conformance (pdfx namespace)", /<pdfx:GTS_PDFXConformance>PDF\/X-1a:2003<\/pdfx:GTS_PDFXConformance>/.test(X.xmpPacket({ std: "x1a", id: "1" })));

  // ---- real files through buildPdf
  const R = O.recorder(200, 100), g = R.ctx; g.beginPath(); g.rect(0, 10, 50, 30); g.fillStyle = "#ff0000"; g.fill();
  const pages = [{ w: 200, h: 100, k: 72 / 300, name: "Cover", layers: [{ name: "Box", items: [{ t: "vec", items: R.items }] }] }];
  const cm = (r, gg, b) => MO.lutAt(lut, lut.cmyk, 4, r, gg, b);
  const id = "0123456789abcdef0123456789abcdef";
  const mk = async (std) => O.buildPdf(PL, pages, { title: "Brochure", print: { bleed: 8.5, crop: true, reg: true, slug: false, cmyk: cm, doc: "Brochure", date: "2026-12-02" }, pdfx: { layers: X.STANDARDS[std].layers, finish: (d) => X.finish(PL, d, { std, icc, condition: "Coated press - bitGen press model", title: "Brochure", id }) } });
  const x4 = await mk("x4"), s4 = Buffer.from(x4.bytes).toString("latin1");
  check("PDF/X-4: PDF 1.6, GTS_PDFXVersion in Info, Trapped /False, an output intent with the profile (N 4), XMP, a document ID, no object streams", s4.startsWith("%PDF-1.6") && /\/GTS_PDFXVersion \(PDF\/X-4\)/.test(s4) && /\/Trapped \/False/.test(s4) && /\/OutputIntents \[/.test(s4) && /\/S \/GTS_PDFX/.test(s4) && /\/DestOutputProfile \d+ 0 R/.test(s4) && /\/N 4/.test(s4) && /\/Type \/Metadata/.test(s4) && /\/ID \[ <0123456789ABCDEF0123456789ABCDEF>/i.test(s4) && !/\/ObjStm/.test(s4) && x4.notes.pdfx && x4.notes.pdfx.version === "PDF/X-4", { head: s4.slice(0, 9), notes: x4.notes });
  check("…the layers kept (OCProperties) and the XMP readable in the file (not compressed)", /\/OCProperties/.test(s4) && /<pdfxid:GTS_PDFXVersion>PDF\/X-4/.test(s4));
  const loaded = await PL.PDFDocument.load(x4.bytes);
  check("…pdf-lib reads it back: 1 page, the title, the trim box set", loaded.getPageCount() === 1 && loaded.getTitle() === "Brochure" && !!loaded.getPage(0).getTrimBox());
  const x1 = await mk("x1a"), s1 = Buffer.from(x1.bytes).toString("latin1");
  check("PDF/X-1a: PDF 1.4, version + conformance PDF/X-1a:2003, no layers at all (no OCGs / OCProperties / marked content)", s1.startsWith("%PDF-1.4") && /\/GTS_PDFXConformance \(PDF\/X-1a:2003\)/.test(s1) && !/\/OCProperties/.test(s1) && !/\/Type \/OCG/.test(s1) && x1.notes.pdfx.version === "PDF/X-1a:2003");
  const pt = [{ w: 200, h: 100, k: 1, name: "P", layers: [{ name: "T", items: [{ t: "text", lines: [{ s: "Hello", x: 10, y: 50 }], size: 12, color: "#000000" }] }] }];
  const fb = await O.buildPdf(PL, pt, { title: "T", print: { bleed: 0, cmyk: cm }, pdfx: { layers: true, finish: (d) => X.finish(PL, d, { std: "x4", icc, title: "T", id }) } });
  check("a text that falls back to a standard font = not marked PDF/X (notes say why)", fb.notes.pdfxFailed === "a font could not be embedded" && !fb.notes.pdfx && !/GTS_PDFXVersion/.test(Buffer.from(fb.bytes).toString("latin1")), fb.notes);

  // ---- preflight
  const S = (segs, width, color) => ({ t: "stroke", segs, color: color || "#000000", alpha: 1, width });
  const F = (segs, color, alpha) => ({ t: "fill", segs, color: color || "#000000", alpha: alpha == null ? 1 : alpha });
  const doc = [
    { w: 1000, h: 600, k: 72 / 150, name: "Page 1", layers: [
      { name: "Paper", items: [{ t: "img", x: 0, y: 0, w: 1000, h: 600, rgba: new Uint8ClampedArray(4000).fill(255) }] },
      { name: "Edge box", items: [{ t: "vec", items: [F([["M", 0, 0], ["L", 300, 0], ["L", 300, 200], ["Z"]], "#ff0000")] }] },
      { name: "Thin line", items: [{ t: "vec", items: [S([["M", 400, 300], ["L", 600, 300]], 0.3)] }] },
      { name: "Photo", items: [{ t: "img", x: 500, y: 100, w: 100, h: 100, rgba: new Uint8ClampedArray(400).fill(255) }] },
      { name: "Headline", items: [{ t: "text", lines: [{ s: "EDGE", x: 5, y: 40 }], size: 20, family: "Nofont", weight: 400 }] },
      { name: "Ghost", items: [{ t: "vec", items: [F([["M", 700, 300], ["L", 800, 300], ["L", 800, 400], ["Z"]], "#00ff00", 0.5)] }] },
    ] },
    { w: 1000, h: 600, k: 72 / 300, name: "Page 2", layers: [] },
  ];
  const fonts = { "Nofont|400|false": { ok: false, why: "no font file on this computer" } };
  const p4 = X.preflight(doc, { std: "x4", bleedMm: 0, fonts, inkOf: () => [1, 1, 1, 0.5], tac: 3 });
  const code = (r, c) => r.list.find((x) => x.code === c);
  check("preflight X-4: the font that can't go in = an error (PDF/X)", code(p4, "font").level === "error" && /Nofont/.test(code(p4, "font").msg) && code(p4, "font").where[0] === "Page 1 / Headline");
  check("…pictures on a 150 ppi page = a warning naming 150 ppi", code(p4, "res").level === "warn" && /150 ppi/.test(code(p4, "res").msg) && code(p4, "res").where.join() === "Page 1");
  check("…a 0.3 px line at 150 ppi (0.14 pt) = a hairline warning", code(p4, "hair").level === "warn" && code(p4, "hair").where[0] === "Page 1 / Thin line (0.14 pt)", code(p4, "hair").where);
  check("…the box at the edge with no bleed = a bleed warning (a paper-white background is not); the headline 5 px from the edge = text near the trim", code(p4, "bleed").level === "warn" && code(p4, "bleed").where.includes("Page 1 / Edge box") && !code(p4, "bleed").where.includes("Page 1 / Paper") && code(p4, "safe").level === "warn" && code(p4, "safe").where.includes("Page 1 / Headline"));
  check("…transparency is fine in X-4 (info); ink over 300 % = a warning; the empty page = info; CMYK ok", code(p4, "transp").level === "info" && code(p4, "ink").level === "warn" && p4.list.some((x) => x.code === "empty" && x.where[0] === "Page 2") && code(p4, "rgb").level === "ok", p4.list.map((x) => x.code + ":" + x.level));
  const p1 = X.preflight(doc, { std: "x1a", bleedMm: 3, fonts: {}, inkOf: () => [0.2, 0.2, 0.2, 0.2] });
  check("preflight X-1a: transparency = an error (naming the layer); bleed 3 mm = ok; the font unknown = ok; ink ok", code(p1, "transp").level === "error" && code(p1, "transp").where.join() === "Page 1 / Ghost" && code(p1, "bleed").level === "ok" && code(p1, "font").level === "ok" && code(p1, "ink").level === "ok" && p1.errors === 1, p1.list.map((x) => x.code + ":" + x.level));
  const pr = X.preflight(doc, { std: null, print: true, cmyk: false, bleedMm: 3, fonts });
  check("preflight without PDF/X: RGB = a warning, the font a warning (not an error), no errors", code(pr, "rgb").level === "warn" && code(pr, "font").level === "warn" && pr.errors === 0);
  const html = X.reportHtml(p4);
  check("reportHtml: the counts, the errors first, the layer names", /1 error/.test(html) && html.indexOf("pf-error") < html.indexOf("pf-warn") && /Page 1 \/ Headline/.test(html));

  // ---- the wiring
  const dt = read("ext/imageeditdock/pcdtpout.js"), ext = JSON.parse(read("ext/imageeditdock/ext.json"));
  check("pcdtpout: Standard (None / PDF/X-4 / PDF/X-1a) in the print box, 🔍 Preflight, the report, Export anyway (not PDF/X); PDF/X forces CMYK + fonts", /id="dtpStd"/.test(dt) && /id="dtpPre"/.test(dt) && /id="dtpReport"/.test(dt) && /Export anyway \(not PDF\/X\)/.test(dt) && /if \(std\) pr\.cmyk = true;/.test(dt) && /\$\("dtpEmbed"\)\.disabled = std/.test(dt));
  check("…the preflight before a PDF/X export stops it on errors; fonts checked with their files (every letter); the busy pill while it works", /if \(std && pre\.errors && !op2\.force\) return \{ preflight: pre, blocked: true \};/.test(dt) && /async function fontsOk\(pages\)/.test(dt) && /hasGlyphForCodePoint/.test(dt) && /B\.heavy\(op2\.preflightOnly \? "Preflight" : "Exporting the document", run\)/.test(dt));
  check("pcpdfx.js in ext.json after pcmeshfill.js", ext.scripts.indexOf("pcpdfx.js") === ext.scripts.indexOf("pcmeshfill.js") + 1);
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL: crashed " + e.stack); process.exit(1); });
