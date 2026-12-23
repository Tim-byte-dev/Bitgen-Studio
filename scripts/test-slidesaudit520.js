#!/usr/bin/env node
/* bitGen Studio 3.520.0: 🎞 THE SLIDES' AUDIT, without a browser - the model, the files, PowerPoint out and in.
 * Tim (23 Dec): "please audit slides". The .pptx files read here are made by hand from the parts PowerPoint writes. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os"), zlib = require("zlib"), ROOT = path.join(__dirname, "..");
const K = require(path.join(ROOT, "ext/slidesdock/slidecore.js")), OUT = require(path.join(ROOT, "lib/slidePptx.js")), IN = require(path.join(ROOT, "lib/slidePptxIn.js")), JSZip = require("jszip");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
/** a w x h PNG (grey) */
function png(w, h) {
  const crc = (b) => { let c, r = ~0; for (const x of b) { c = (r ^ x) & 255; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; r = (r >>> 8) ^ c; } return ~r >>> 0; };
  const ch = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), e = Buffer.alloc(4); l.writeUInt32BE(d.length); e.writeUInt32BE(crc(b)); return Buffer.concat([l, b, e]); };
  const h0 = Buffer.alloc(13); h0.writeUInt32BE(w, 0); h0.writeUInt32BE(h, 4); h0[8] = 8;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch("IHDR", h0), ch("IDAT", zlib.deflateSync(Buffer.alloc((w + 1) * h, 128))), ch("IEND", Buffer.alloc(0))]);
}
const NS = 'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const RT = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/", rel = (l) => `<Relationships xmlns="x">${l.map(([id, t, to]) => `<Relationship Id="${id}" Type="${RT}${t}" Target="${to}"/>`).join("")}</Relationships>`;
const xf = (x, y, w, h, at) => `<a:xfrm${at || ""}><a:off x="${x}" y="${y}"/><a:ext cx="${w}" cy="${h}"/></a:xfrm>`, IN1 = 914400;
/** a presentation: a dark master (white words on black), a red bar on it, a layout with a title, a body and a picture place */
async function file(slides, o) {
  const x = o || {}, z = new JSZip(), cx = x.cx || 12192000, cy = x.cy || 6858000;
  z.file("ppt/presentation.xml", `<p:presentation ${NS}><p:sldIdLst>${slides.map((_, i) => `<p:sldId id="${256 + i}" r:id="s${i}"/>`).join("")}</p:sldIdLst><p:sldSz cx="${cx}" cy="${cy}"/></p:presentation>`);
  z.file("ppt/_rels/presentation.xml.rels", rel([["t", "theme", "theme/theme1.xml"], ...slides.map((_, i) => ["s" + i, "slide", `slides/slide${i + 1}.xml`])]));
  const c = (k, v) => `<a:${k}><a:srgbClr val="${v}"/></a:${k}>`;
  z.file("ppt/theme/theme1.xml", `<a:theme ${NS} name="Night deck"><a:themeElements><a:clrScheme name="n">${c("dk1", "101010")}${c("lt1", "FAFAFA")}${c("dk2", "202040")}${c("lt2", "EEEEEE")}${c("accent1", "3366CC")}${c("accent2", "CC3333")}</a:clrScheme><a:fontScheme name="f"><a:majorFont><a:latin typeface="Georgia"/></a:majorFont><a:minorFont><a:latin typeface="Verdana"/></a:minorFont></a:fontScheme></a:themeElements></a:theme>`);
  const lvl = (n, sz, bu) => `<a:lvl${n}pPr algn="l">${bu}<a:defRPr sz="${sz}"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="+mn-lt"/></a:defRPr></a:lvl${n}pPr>`;
  z.file("ppt/slideMasters/slideMaster1.xml", `<p:sldMaster ${NS}><p:cSld><p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg><p:spTree><p:sp><p:nvSpPr><p:cNvPr id="2" name="bar"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${xf(0, 6400000, 12192000, 200000)}<a:prstGeom prst="rect"/><a:solidFill><a:schemeClr val="accent2"/></a:solidFill></p:spPr></p:sp>
    <p:sp><p:nvSpPr><p:cNvPr id="3" name="t"/><p:cNvSpPr/><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr>${xf(IN1, IN1 / 2, 8 * IN1, IN1)}</p:spPr><p:txBody><a:bodyPr anchor="b"/><a:lstStyle/></p:txBody></p:sp></p:spTree></p:cSld><p:clrMap bg1="dk1" tx1="lt1" bg2="dk2" tx2="lt2" accent1="accent1" accent2="accent2"/><p:txStyles><p:titleStyle><a:lvl1pPr algn="ctr"><a:buNone/><a:defRPr sz="4000" b="1"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="+mj-lt"/></a:defRPr></a:lvl1pPr></p:titleStyle><p:bodyStyle>${lvl(1, 2400, '<a:buChar char="•"/>')}${lvl(2, 2000, '<a:buChar char="–"/>')}</p:bodyStyle></p:txStyles></p:sldMaster>`);
  z.file("ppt/slideMasters/_rels/slideMaster1.xml.rels", rel([["t", "theme", "../theme/theme1.xml"]]));
  z.file("ppt/slideLayouts/slideLayout1.xml", `<p:sldLayout ${NS}><p:cSld name="L"><p:spTree><p:sp><p:nvSpPr><p:cNvPr id="2" name="t"/><p:cNvSpPr/><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/></p:txBody></p:sp>
    <p:sp><p:nvSpPr><p:cNvPr id="3" name="b"/><p:cNvSpPr/><p:nvPr><p:ph idx="1"/></p:nvPr></p:nvSpPr><p:spPr>${xf(IN1, 2 * IN1, 5 * IN1, 4 * IN1)}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/></p:txBody></p:sp>
    <p:sp><p:nvSpPr><p:cNvPr id="4" name="p"/><p:cNvSpPr/><p:nvPr><p:ph type="pic" idx="13"/></p:nvPr></p:nvSpPr><p:spPr>${xf(7 * IN1, 2 * IN1, 2 * IN1, 2 * IN1)}</p:spPr></p:sp></p:spTree></p:cSld></p:sldLayout>`);
  z.file("ppt/slideLayouts/_rels/slideLayout1.xml.rels", rel([["m", "slideMaster", "../slideMasters/slideMaster1.xml"]]));
  z.file("ppt/media/image1.png", png(600, 200));
  slides.forEach((s, i) => { z.file(`ppt/slides/slide${i + 1}.xml`, `<p:sld ${NS}><p:cSld><p:spTree>${s}</p:spTree></p:cSld></p:sld>`); z.file(`ppt/slides/_rels/slide${i + 1}.xml.rels`, rel([["l", "slideLayout", "../slideLayouts/slideLayout1.xml"], ["i", "image", "../media/image1.png"]])); });
  return z.generateAsync({ type: "nodebuffer" });
}
const sp = (ph, pr, body, st) => `<p:sp><p:nvSpPr><p:cNvPr id="9" name="x"/><p:cNvSpPr/><p:nvPr>${ph}</p:nvPr></p:nvSpPr><p:spPr>${pr}</p:spPr>${st || ""}${body ? `<p:txBody><a:bodyPr/><a:lstStyle/>${body}</p:txBody>` : ""}</p:sp>`, para = (t, pr) => `<a:p>${pr || ""}<a:r><a:t>${t}</a:t></a:r></a:p>`;
const pic = (ph, pr, crop) => `<p:pic><p:nvPicPr><p:cNvPr id="8" name="pic"/><p:cNvPicPr/><p:nvPr>${ph}</p:nvPr></p:nvPicPr><p:blipFill><a:blip r:embed="i"/>${crop || ""}<a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>${pr}</p:spPr></p:pic>`;
const near = (a, b, t) => Math.abs(a - b) <= (t || 1);
(async () => {
  // ---- the model
  const P = K.paras("a\n\tb\n\tc\nd\n\ne", { bullets: "num" });
  check("paras: leading tabs = the level, numbers count within their level, an empty line has none", P.map((p) => p.mark).join("|") === "1.|1.|2.|2.||3." && P[1].lvl === 1 && P[1].t === "b", P);
  check("picRect: cover crops the picture's middle, contain fits, fill + crop shows the part", (() => { const a = K.picRect({ x: 0, y: 0, w: 100, h: 100, fit: "cover" }, 600, 200), b = K.picRect({ x: 0, y: 0, w: 300, h: 300, fit: "contain" }, 600, 200), c = K.picRect({ x: 0, y: 0, w: 10, h: 10, fit: "fill", crop: [0.5, 0, 0.25, 0] }, 600, 200); return a.sx === 200 && a.sw === 200 && b.y === 100 && b.h === 100 && c.sx === 300 && c.sw === 150; })());
  const any = K.clean({ w: 1152, slides: [{ items: [{ type: "text", x: 0, y: 0, w: 9, h: 9, text: "x", lock: true, st: { size: 14.7, bullets: "num", font: "ＭＳ ゴシック" } }] }] });
  check("clean keeps any slide width, a lock, a size in tenths, numbers, a font in another script", any.w === 1152 && any.slides[0].items[0].lock && any.slides[0].items[0].st.size === 14.7 && any.slides[0].items[0].st.bullets === "num" && any.slides[0].items[0].st.font === "ＭＳ ゴシック", any.slides[0].items[0]);
  const DR = require(path.join(ROOT, "ext/slidesdock/slidedraw.js")), ctx = { measureText: (t) => ({ width: t.length * 10 }) };
  check("the PDF's lines: a long word after others is cut too (it ran out of its box); Japanese breaks between letters", DR.wrap(ctx, "ab abcdefghijkl", 60).every((l) => l.length <= 6) && DR.wrap(ctx, "あいうえおかきくけこ", 60).join("|") === "あいうえおか|きくけこ", [DR.wrap(ctx, "ab abcdefghijkl", 60), DR.wrap(ctx, "あいうえおかきくけこ", 60)]);
  const D = require(path.join(ROOT, "ext/slidesdock/slidedata.js"));
  check("tsv: quoted cells with tabs, line breaks and quotes in them", JSON.stringify(D.tsv('"a\tb"\t"say ""hi"""\n"two\nlines"\t5')) === JSON.stringify([["a\tb", 'say "hi"'], ["two\nlines", "5"]]), D.tsv('"a\tb"\t"say ""hi"""\n"two\nlines"\t5'));

  // ---- PowerPoint out
  const deck = { theme: "tiger", media: { p: "data:image/png;base64," + png(600, 200).toString("base64") }, slides: [{ layout: "two", items: [{ type: "text", role: "title", x: 77, y: 43, w: 1126, h: 115, text: "T", st: { size: 44 } }, { type: "text", role: "body", x: 77, y: 187, w: 500, h: 400, text: "a\n\tb", st: { bullets: true } }, { type: "text", role: "body2", x: 700, y: 187, w: 500, h: 100, text: "1\n2", st: { bullets: "num" } },
    { type: "image", x: 700, y: 300, w: 200, h: 200, src: "media:p", fit: "cover" }, { type: "shape", shape: "line", x: 10, y: 600, w: 300, h: 40, lw: 4 }, { type: "table", x: 700, y: 550, w: 400, h: 100, cols: [3, 1], rows: [["a", "b"], ["c", "d"]] }] }] };
  const buf = await OUT.toPptx(deck), z = await JSZip.loadAsync(buf), s1 = await z.file("ppt/slides/slide1.xml").async("string"), th = await z.file("ppt/theme/theme1.xml").async("string");
  check("a cropped (cover) picture goes out cropped, not squashed", /<a:srcRect l="33333" r="33333" t="0" b="0"\/>/.test(s1), s1.match(/<a:srcRect[^>]*>/g));
  check("a line goes out level (it was the diagonal of its box)", /<a:off x="\d+" y="59\d+"\/><a:ext cx="\d+" cy="0"\/>/.test(s1), s1.match(/<a:ext cx="\d+" cy="\d+"\/>/g));
  check("the title is a title, levels and numbers go out, bullets in the accent colour", /<p:ph type="title"\/>/.test(s1) && /lvl="1"/.test(s1) && /buAutoNum type="arabicPeriod"/.test(s1) && /<a:buClr><a:srgbClr val="FF8A1F"\/>/.test(s1));
  check("the presentation's colours and fonts are the file's theme", /<a:lt1><a:srgbClr val="16181D"\/>/.test(th) && /<a:accent1><a:srgbClr val="FF8A1F"\/>/.test(th) && /Segoe UI/.test(th));
  check("a table's column widths go out", (s1.match(/<a:gridCol w="(\d+)"/g) || []).map((q) => +q.match(/\d+/)[0]).reduce((a, b) => a / b) > 2.9, s1.match(/<a:gridCol[^>]*>/g));
  const back = (await IN.fromPptx(buf)).deck, bi = back.slides[0].items;
  check("…and back in: title / content / content 2, their levels and numbers, the crop, the columns, the colours", back.slides[0].layout === "two" && bi.find((i) => i.role === "body").text === "a\n\tb" && bi.find((i) => i.role === "body2").st.bullets === "num" && bi.find((i) => i.type === "image").fit === "cover" && bi.find((i) => i.type === "table").cols.map((c) => c.toFixed(2)).join() === "0.75,0.25" && K.theme(back).bg === "#16181d" && K.theme(back).accent === "#ff8a1f", [back.slides[0].layout, bi.find((i) => i.type === "table"), back.brand]);

  // ---- PowerPoint in
  const body = para("Top") + `<a:p><a:pPr lvl="1"/><a:r><a:t>Sub </a:t></a:r><a:r><a:rPr b="1"/><a:t>b</a:t></a:r></a:p>`;
  const cxn = (at, x, y, w, h) => `<p:cxnSp><p:nvCxnSpPr><p:cNvPr id="7" name="c"/><p:cNvCxnSpPr/><p:nvPr/></p:nvCxnSpPr><p:spPr>${xf(x, y, w, h, at)}<a:prstGeom prst="line"/><a:ln w="25400"><a:solidFill><a:srgbClr val="00FF00"/></a:solidFill></a:ln></p:spPr></p:cxnSp>`;
  const S1 = sp('<p:ph type="title"/>', "", para("Dark")) + sp('<p:ph idx="1"/>', "", body) + pic('<p:ph type="pic" idx="13"/>', "", '<a:srcRect l="50000" r="16667"/>');
  const S2 = cxn("", 0, 0, 3 * IN1, 4 * IN1) + cxn(' flipV="1"', 0, 0, 3 * IN1, 4 * IN1) + cxn("", IN1, IN1, 0, 2 * IN1)
    + sp("", xf(IN1, IN1, IN1, IN1) + '<a:prstGeom prst="rect"/>', para("In style"), '<p:style><a:lnRef idx="0"><a:schemeClr val="accent1"/></a:lnRef><a:fillRef idx="1"><a:schemeClr val="accent1"/></a:fillRef><a:effectRef idx="0"/><a:fontRef idx="minor"><a:srgbClr val="FFFF00"/></a:fontRef></p:style>')
    + sp("", xf(0, 0, IN1, IN1) + '<a:custGeom><a:pathLst><a:path w="100" h="100"><a:moveTo><a:pt x="0" y="0"/></a:moveTo><a:lnTo><a:pt x="100" y="0"/></a:lnTo><a:lnTo><a:pt x="0" y="100"/></a:lnTo><a:close/></a:path></a:pathLst></a:custGeom><a:solidFill><a:srgbClr val="FF0000"/></a:solidFill>', "")
    + `<p:grpSp><p:nvGrpSpPr><p:cNvPr id="5" name="g"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm rot="5400000"><a:off x="${4 * IN1}" y="${2 * IN1}"/><a:ext cx="${2 * IN1}" cy="${IN1}"/><a:chOff x="0" y="0"/><a:chExt cx="${2 * IN1}" cy="${IN1}"/></a:xfrm></p:grpSpPr>${sp("", xf(0, 0, IN1, IN1) + '<a:prstGeom prst="ellipse"/><a:solidFill><a:srgbClr val="123456"/></a:solidFill>', "")}</p:grpSp>`
    + sp("", xf(0, 0, IN1, IN1) + '<a:prstGeom prst="hexagon"/><a:solidFill><a:srgbClr val="FF0000"/></a:solidFill>', "");
  const r = await IN.fromPptx(await file([S1, S2])), T = K.theme(r.deck), [a, b] = r.deck.slides, t = a.items.find((i) => i.role === "title"), bd = a.items.find((i) => i.role === "body"), pc = a.items.find((i) => i.type === "image");
  check("a dark design stays dark: black background, white words, its accents and fonts (it came in white, dark words)", T.bg === "#101010" && K.textLook(t, r.deck).color === "#fafafa" && K.textLook(bd, r.deck).color === "#fafafa" && T.accent === "#3366cc" && T.titleFont === "Georgia" && T.font === "Verdana" && !a.bg, [r.deck.brand, a.bg]);
  check("the title: bold, centred, at the bottom of its box, 40 pt - all from the master", t.st.b && t.st.align === "center" && t.st.valign === "bottom" && near(t.st.size, 53.3, 0.1), t);
  check("the master's bar is under the slide's things, locked", a.items[0].type === "shape" && a.items[0].lock && a.items[0].fill === "#cc3333", a.items[0]);
  check("levels are kept; one bold word does not make the box bold - and that is said", bd.text === "Top\n\tSub b" && !bd.st.b && bd.st.bullets === true && r.notes.some((n) => /several looks/.test(n)), [bd, r.notes]);
  check("a picture in its layout's place is there (it was left out), with its crop", pc && near(pc.x, 672) && near(pc.w, 192) && pc.fit === "fill" && near(pc.crop[0], 0.5, 0.001), pc);
  const L = b.items.filter((i) => i.shape === "line");
  check("lines: down, up and upright ones are at their angle and length", L.length === 3 && L[0].rot === 53 && near(L[0].w, 480) && L[1].rot === -53 && L[2].rot === 90 && near(L[2].x + L[2].w / 2, 96) && near(L[2].w, 192), L);
  const bx = b.items.find((i) => i.text === "In style"); check("a box coloured by its style has its fill and its words' colour", bx && bx.fill === "#3366cc" && bx.st.color === "#ffff00", bx);
  const ff = b.items.find((i) => i.type === "image"); check("a freeform comes in as a drawing of its shape", ff && /L100 0L0 100Z/.test(Buffer.from(r.deck.media[ff.src.slice(6)].split(",")[1], "base64").toString()), ff);
  const el = b.items.find((i) => i.shape === "ellipse"); check("a turned group turns what is in it", el && near(el.x, 432) && near(el.y, 144) && el.rot === 90, el);
  check("what comes in simpler is said as it is (not \"left out\")", r.notes.some((n) => /shapes drawn as rectangles \(hexagon\)$/.test(n)), r.notes);
  const up = (await IN.fromPptx(await file([S1], { cx: 6858000, cy: 9144000 }))).deck; check("an upright page keeps its shape (540 x 720; it was stretched to 4:3)", up.w === 540 && up.h === 720, [up.w, up.h]);

  // ---- the files
  const core = require(path.join(ROOT, "lib/core.js")), SF = require(path.join(ROOT, "lib/slideFiles.js")), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sl520-")), pd = core.pDir; core.pDir = (k) => path.join(tmp, "P", k);
  try {
    check("names keep the letters of every language, and stay in the folder", SF.safeName("売上 2026") === "売上 2026.bgk" && SF.safeName("ราคา") === "ราคา.bgk" && SF.safeName("../../x") === "x.bgk" && Buffer.byteLength(SF.safeName("あ".repeat(100))) <= 240, SF.safeName("ราคา"));
    SF.write("One", { slides: [{ notes: "first", items: [] }] }); let e1 = null; try { SF.write("one", { slides: [{ items: [] }] }, { ask: true, was: "Two.bgk" }); } catch (e) { e1 = e; }
    check("another presentation's name: 409 + its name, nothing written; its own name is no question", e1 && e1.status === 409 && e1.extra.exists && SF.read("One").slides[0].notes === "first" && SF.write("One", { slides: [{ items: [] }] }, { ask: true, was: "One.bgk" }).name === "One.bgk");
    SF.draftSave({ media: { a: "data:image/png;base64,AAAA", b: "javascript:1" } }); const dr = SF.draftRead(); check("a big deck's draft: its pictures come back (and only pictures), not in the list", Object.keys(dr.media).join() === "a" && !SF.list().some((f) => /draft/.test(f.name)), dr);
  } finally { core.pDir = pd; fs.rmSync(tmp, { recursive: true, force: true }); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL: crashed " + (e.stack || e) + "\n\nRESULT: " + pass + " passed, " + (fail + 1) + " failed"); process.exit(1); });
