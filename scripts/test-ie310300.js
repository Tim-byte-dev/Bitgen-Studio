#!/usr/bin/env node
/* bitGen Studio 3.103.0: spot inks + overprint and barcodes / QR codes as vectors - pcspotink.js, pcbarcode.js,
 * routes/barcode.js, the PDF (Separation colour spaces, the overprint state), the separations preview's spot plates,
 * the preflight. Tim: "go with next" (CORELDRAW-GAP Round C item 3). */
"use strict";
const fs = require("fs"), path = require("path");
const B = require("../ext/imageeditdock/pcbarcode.js"), SP = require("../ext/imageeditdock/pcspotink.js"), I = require("../ext/imageeditdock/pcimpose.js");
const O = require("../ext/imageeditdock/pcdtpout.js"), X = require("../ext/imageeditdock/pcpdfx.js"), PL = require("../static/vendor/pdf-lib.min.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const throws = (f) => { try { f(); return false; } catch (e) { return e.message; } };

(async () => {
  // ---- EAN-13 / UPC-A (published codes and their check digits)
  check("eanCheck: 400638133393 -> 1 (EAN 4006381333931), 03600029145 -> 2 (UPC 036000291452), 978030640615 -> 7 (an ISBN)", B.eanCheck("400638133393") === 1 && B.eanCheck("03600029145") === 2 && B.eanCheck("978030640615") === 7);
  const e = B.ean13("400638133393");
  check("ean13: 95 modules - start 101, centre 01010, end 101; the check digit added", e.bits.length === 95 && e.bits.slice(0, 3) === "101" && e.bits.slice(45, 50) === "01010" && e.bits.slice(92) === "101" && e.digits === "4006381333931");
  check("ean13: the first digit sets the left half's parity (4 = L G L L G G) - digit 0 (L) then 0 (G) then 6 (L)", e.bits.slice(3, 10) === "0001101" && e.bits.slice(10, 17) === "0100111" && e.bits.slice(17, 24) === "0101111", e.bits.slice(3, 24));
  check("ean13: every left digit starts with a space and ends with a bar, every right digit the other way", [...Array(6)].every((_, i) => e.bits[3 + i * 7] === "0" && e.bits[9 + i * 7] === "1") && [...Array(6)].every((_, i) => e.bits[50 + i * 7] === "1" && e.bits[56 + i * 7] === "0"));
  check("ean13: a wrong check digit is refused, saying the right one; too few digits refused", /should be 1/.test(throws(() => B.ean13("4006381333932"))) && !!throws(() => B.ean13("12345")));
  const u = B.upcA("03600029145");
  check("upcA: an EAN-13 with a leading 0, 12 digits shown, longer guard bars at the ends", u.digits === "036000291452" && u.bits === B.ean13("0036000291452").bits && u.guards[0][1] === 10);
  // ---- Code 128
  const bad = B.CODE128.filter((p, i) => { const w = p.split("").map(Number), s = w.reduce((a, b) => a + b, 0), bars = w.filter((_, j) => j % 2 === 0).reduce((a, b) => a + b, 0); return (i < 106 ? s !== 11 : s !== 13) || bars % 2 !== 0; });
  check("CODE128: 107 symbols, all different, each 11 modules (the stop 13), each with an even number of bar modules (the code's own parity rule)", B.CODE128.length === 107 && new Set(B.CODE128).size === 107 && bad.length === 0, bad);
  const c = B.code128("Wikipedia");
  const sum = c.values.slice(0, -2).reduce((a, v, i) => a + v * (i || 1), 0) % 103;
  check("code128 'Wikipedia': start B, the letters (ASCII - 32), the mod-103 check, stop; 11 modules a symbol + 13 for the stop", c.values[0] === 104 && c.values[1] === 55 && c.values[c.values.length - 2] === sum && c.values[c.values.length - 1] === 106 && c.bits.length === (c.values.length - 1) * 11 + 13, c.values);
  const cc = B.code128("123456");
  check("code128 '123456': code set C (pairs of digits) - start C, 12, 34, 56", cc.values.slice(0, 4).join() === "105,12,34,56" && cc.values.length === 6);
  check("code128: an odd digit count uses set B; a character outside ASCII is refused", B.code128("12345").values[0] === 104 && /can't hold/.test(throws(() => B.code128("é"))));
  check("runs: the dark runs of a bit string", JSON.stringify(B.runs("0110100111")) === "[[1,2],[4,1],[7,3]]");
  // ---- the QR route (the server's tested encoder)
  const routes = {}; require("../routes/barcode.js").mount({ get: (p, f) => { routes[p] = f; } });
  let qr = null; routes["/api/barcode/qr"]({ query: { text: "https://tigerart.com.au" } }, { json: (j) => { qr = j; }, status: () => ({ json: (j) => { qr = j; } }) });
  check("GET /api/barcode/qr: the modules as rows of 0 / 1 (a version-2 code, 25 x 25, the finder patterns in the corners)", qr && qr.size === 25 && qr.modules.length === 25 && qr.modules[0].slice(0, 7) === "1111111" && qr.modules[0].slice(-7) === "1111111" && qr.modules[24].slice(0, 7) === "1111111", qr && qr.size);
  // ---- spot inks
  check("mixLook: a tint between the paper and the ink", SP.mixLook("#e8743b", 1) === "#e8743b" && SP.mixLook("#e8743b", 0) === "#ffffff" && SP.mixLook("#000000", 0.5) === "#808080");
  check("spotOps: the fill colour swapped for the ink (cs + scn), the outline left as it is", JSON.stringify(SP.spotOps([["k", 0, 1, 1, 0], ["m", 0, 0], ["f"]], "fill", "Sp1", 0.5)) === '[["cs","Sp1"],["scn",0.5],["m",0,0],["f"]]' && SP.spotOps([["K", 1]], "stroke", "Sp1", 1)[0][0] === "K");
  check("collect: the inks a document uses, with their layer counts", JSON.stringify(SP.collect([{ shape: { spot: { name: "Brand", color: "#f00" } } }, { shape: { spot: { name: "Brand" } } }, { shape: {} }])) === '{"Brand":{"color":"#f00","layers":2}}');
  // ---- the PDF: a Separation colour space + overprint
  const R = O.recorder(200, 100), g = R.ctx; g.beginPath(); g.rect(10, 10, 80, 40); g.fillStyle = "#e8743b"; g.fill();
  const R2 = O.recorder(200, 100), g2 = R2.ctx; g2.beginPath(); g2.rect(100, 10, 80, 40); g2.fillStyle = "#336699"; g2.fill();
  const pages = [{ w: 200, h: 100, k: 1, name: "P", layers: [{ name: "Logo", items: [{ t: "vec", items: R.items, spot: { name: "Brand Orange", color: "#e8743b", cmyk: [0, 0.6, 0.8, 0], tint: 0.75 }, op: true }] }, { name: "Box", items: [{ t: "vec", items: R2.items }] }] }];
  const r = await O.buildPdf(PL, pages, { print: { bleed: 0, cmyk: O.cmykSimple } }), s = Buffer.from(r.bytes).toString("latin1");
  const doc = await PL.PDFDocument.load(r.bytes), page = doc.getPage(0), cs = page.node.Resources().lookup(PL.PDFName.of("ColorSpace"));
  const sep = cs && doc.context.lookup(cs.get(PL.PDFName.of("Sp1")));
  check("the PDF: the spot ink a Separation colour space - its name, the CMYK stand-in (a type 2 function to 0 / 0.6 / 0.8 / 0)", sep && sep.get(0).toString() === "/Separation" && sep.get(1).toString() === "/Brand#20Orange" && sep.get(2).toString() === "/DeviceCMYK" && doc.context.lookup(sep.get(3)).get(PL.PDFName.of("C1")).toString() === "[ 0 0.6 0.8 0 ]", sep && sep.toString());
  const raw = Buffer.from(r.bytes), zlib = require("zlib"); let content = "";
  for (let i = raw.indexOf("stream"); i >= 0; i = raw.indexOf("stream", i + 6)) { if (raw.slice(i - 3, i).toString() === "end") continue; let a = i + 6; if (raw[a] === 13) a++; if (raw[a] === 10) a++; const b = raw.indexOf("endstream", a); if (b < 0) break; try { content += zlib.inflateSync(raw.slice(a, b)).toString("latin1"); } catch (e2) { content += raw.slice(a, b).toString("latin1"); } }
  check("…in the page: /Sp1 cs 0.75 scn for the logo, the overprint state (/OP true, /op true, /OPM 1), the box still k (CMYK); notes.spot", /\/Sp1 cs\s+0\.75 scn/.test(content) && /\/OP true/.test(content) && /\/op true/.test(content) && /\/OPM 1/.test(content) && /\d k\b/.test(content) && r.notes.spot && r.notes.spot["Brand Orange"] === 1, { notes: r.notes.spot, has: /\/Sp1 cs/.test(content) });
  const pf = X.preflight(pages, { std: "x4", bleedMm: 3, fonts: {} });
  check("preflight: the spot inks listed (info), with their layers", pf.list.some((x) => x.code === "spot" && /Brand Orange/.test(x.msg) && x.where.join() === "P / Logo"));
  // ---- the separations preview's spot plates
  const w = 2, h = 1, alpha = new Uint8ClampedArray([0, 0, 0, 255, 0, 0, 0, 0]);
  const plates = I.spotPlates([{ name: "Brand", color: "#ff0000", tint: 0.5, overprint: false, alpha }], w, h);
  check("spotPlates: the layer's pixels x tint = the ink's plate; where it is, the process plates are knocked out", plates.length === 1 && plates[0].plate[0] === 128 && plates[0].plate[1] === 0 && plates[0].knock[0] === 255);
  const sepd = { w, h, plates: [0, 1, 2, 3].map(() => new Uint8Array([200, 200])), total: new Uint16Array([314, 314]) };
  I.withSpots(sepd, plates);
  check("withSpots: under the spot (knockout) no process ink, beside it untouched; the total counts the spot ink", sepd.plates.every((P) => P[0] === 0 && P[1] === 200) && sepd.total[0] === 50, { p: sepd.plates.map((P) => Array.from(P)), t: Array.from(sepd.total) });
  const op = I.spotPlates([{ name: "Brand", color: "#ff0000", tint: 1, overprint: true, alpha }], w, h);
  check("an overprinting spot ink knocks nothing out", op[0].knock[0] === 0 && op[0].plate[0] === 255);
  const sim = new Uint8ClampedArray([255, 255, 255, 255, 255, 255, 255, 255]); I.overSpot(sim, plates[0]);
  check("overSpot: the ink multiplied over the paper at its tint (red at 50 % on white = pink)", sim[0] === 255 && sim[1] === 127 && sim[2] === 127 && sim[4] === 255 && sim[5] === 255, Array.from(sim));
  // ---- the wiring
  const ie = read("ext/imageeditdock/imageedit.js"), ext = JSON.parse(read("ext/imageeditdock/ext.json")), bc = read("ext/imageeditdock/pcbarcode.js"), si = read("ext/imageeditdock/pcspotink.js"), ri = read("routes/index.js"), sv = read("misc/server.js");
  check("installed after the separations preview; ext.json: pcspotink.js, pcbarcode.js after pcimpose.js; the route mounted from routes/index.js (not server.js)", /PCImpose\.install\(E\);[^\n]*\n\s*if \(win\.PCSpotInk[^\n]*\n\s*if \(win\.PCBarcode/.test(ie) && ext.scripts.indexOf("pcspotink.js") === ext.scripts.indexOf("pcimpose.js") + 1 && ext.scripts.indexOf("pcbarcode.js") === ext.scripts.indexOf("pcspotink.js") + 1 && /require\("\.\/barcode"\)\.mount\(app\)/.test(ri) && !/barcode/.test(sv));
  check("Layer ▸ Barcode / QR Code… (EAN-13, UPC-A, Code 128, QR; width in mm, colour, digits) -> a group: the bars as one vector path + the digits as type", /"layer\.barcode", "Barcode \/ QR Code…"/.test(bc) && /id="bcKind"/.test(bc) && /id="bcMm"/.test(bc) && /id="bcHuman"/.test(bc) && /D\.group\(S\.layers/.test(bc) && /kind: "path", path: \{ subs \}/.test(bc));
  check("the property bar: ◉ Spot (Process / your inks / ＋ New spot ink…), Tint, ⊕ Overprint; each change one undo step", /id="pbSpot"/.test(si) && /＋ New spot ink…/.test(si) && /id="pbTint"/.test(si) && /id="pbOP"/.test(si) && /E\.setLayer\(L, ink \? "spot ink" : "process colour"/.test(si) && /E\.setLayer\(L, "overprint"/.test(si));
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL: crashed " + e.stack); process.exit(1); });
