// bitGen Studio — lib/photoPrep.js (3.420.0): 🖼 PHOTOS FOR A WEBSITE, PREPARED BY THE DESIGNER - the background taken away (the AI
// matte), a watermark when Tim asks for one, every photo made at the thumbnail and product-page sizes.
// Tim (16 Dec, verbatim): "i would like to ask my graphic designer to prepare photos for a website, the select dialog comes up and the
// specialist edits the file, removes the background and adds a watermark if user asks for watermark. resize for thumbnails and product page"
//
//   THE WORDS  the designer (lib/designerKevin.js) writes a line of its own at the end of his answer:
//              PHOTOS: background white; watermark "Tiger Art"; thumbnail 400x400; product 1200x1200; format webp
//              parse(reply) -> {text, photos: {background, watermark, wmWhere, wmThumbs, thumb [w, h], product [w, h], format, pad}}
//              (defaults: white, no watermark, 400 × 400, 1200 × 1200, webp, 6 % margin; a watermark only when Tim asked)
//   THE WORK   the page (static/photoprep.js): Tim's photos picked in the dialog -> the AI matte's mask (POST /api/subject/matte -
//              lib/subjectMatte.js) -> cut out, trimmed to the product, centred on the background at each size, the watermark on the product
//              size -> saved here (save) into the project's web-photos/<batch>/ ; ⬇ all of them as one .zip (zipOf)
//   routes/photoPrep.js: status / install (the AI matte - lib/matte.js), save, list, file, zip
// Pure (scripts/test-photoprep420.js): DEF, parse, sizeOf, colourOf, block, safeName, batchId.
"use strict";
const fs = require("fs");
const path = require("path");

const DEF = { background: "white", watermark: "", wmWhere: "corner", wmThumbs: false, thumb: [400, 400], product: [1200, 1200], format: "webp", pad: 0.06 };
// 3.528.0: "light blue", "pink" … were made WHITE without a word - the names a person says
const COLOURS = { white: "#ffffff", "off white": "#faf8f2", ivory: "#fffff0", "light blue": "#d6e8f7", "sky blue": "#bfe0f5", "pale blue": "#dcebf7", "dark blue": "#17305c", navy: "#17305c", blue: "#2a6fdb", teal: "#14a3a3", turquoise: "#40c8c0",
  mint: "#d8f0e2", "light green": "#d9efd6", "dark green": "#1f4d33", green: "#2e9d5b", olive: "#7a8b3a", yellow: "#f2c230", "light yellow": "#fbf3c4", gold: "#d4a017", orange: "#f58a1f", "light orange": "#fde2c4", peach: "#fbd9c0", coral: "#f47c65",
  red: "#d7263d", "dark red": "#8c1626", maroon: "#6e1423", pink: "#f6c9d8", "light pink": "#fbe3ea", "hot pink": "#e9488f", magenta: "#c2185b", purple: "#7a3ff2", "light purple": "#e6dcf7", lavender: "#e6e0f5", lilac: "#dccbe9", brown: "#8a5a3b",
  tan: "#d9bf98", sand: "#e9dcc3", charcoal: "#33363b", "dark grey": "#4a4e55", "dark gray": "#4a4e55", silver: "#d9dce1", black: "#000000", grey: "#f2f2f2", gray: "#f2f2f2", "light grey": "#f2f2f2", "light gray": "#f2f2f2", cream: "#faf6ee", beige: "#f3ece0" };
const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });

/** "400x400" | "400 × 400" | "400" -> [w, h] (64 - 4000) | null */
function sizeOf(t) {
  const m = /(\d{2,4})\s*(?:[x×*]\s*(\d{2,4}))?/i.exec(String(t || "")); if (!m) return null;
  const c = (v) => Math.max(64, Math.min(4000, parseInt(v, 10)));
  return [c(m[1]), c(m[2] || m[1])];
}
/** a background word -> "transparent" | "keep" | "#rrggbb" */
function colourOf(t) {
  const s = String(t || "").toLowerCase().trim();
  if (/transparent|see.?through|^\s*(?:none|no|nothing)\b|no background|cut.?out only|^png\b/.test(s)) return "transparent";
  if (/keep|original|as is|leave/.test(s)) return "keep";
  const h = /#([0-9a-f]{6}|[0-9a-f]{3})\b/.exec(s); if (h) return "#" + (h[1].length === 3 ? h[1].split("").map((x) => x + x).join("") : h[1]);
  const k = Object.keys(COLOURS).sort((a, b) => b.length - a.length).find((x) => new RegExp("(?:^|[^a-z])" + x + "(?:$|[^a-z])").test(s)); return k ? COLOURS[k] : COLOURS.white;
}
/** the PHOTOS: line out of the answer -> {text, photos | null} */
function parse(reply) {
  let photos = null; const keep = [];
  for (const l of String(reply || "").split(/\r?\n/)) {
    const m = /^\s*[*_`>•-]*\s*\**\s*PHOTOS\s*\**\s*:\s*(.*)$/i.exec(l);
    if (!m || photos) { if (!m) keep.push(l); continue; }
    const o = JSON.parse(JSON.stringify(DEF));
    // 3.528.0: a model writes commas as often as semicolons ("background white, watermark none, …" was ONE part: see-through); what is in quotes stays whole
    const quotes = [], body = m[1].replace(/[*_`]+/g, "").replace(/"([^"]{1,60})"|“([^”]{1,60})”|(?<![\p{L}\d])'([^']{1,60})'(?![\p{L}\d])/gu, (q, a, b, c) => { quotes.push(a || b || c); return "\u0001" + (quotes.length - 1) + "\u0001"; });
    const PART = "background|bg|backdrop|watermark|thumbnails?(?!\\s+too)|thumbs?|product|main|large|full|format|type|margin|padding";
    const whole = (t) => t.replace(/\u0001(\d+)\u0001/g, (q, n) => '"' + quotes[+n] + '"');
    for (const part of body.split(new RegExp("\\s*[;|]\\s*|\\s*,\\s*(?=(?:" + PART + ")\\b)|\\s*,\\s*(?=(?:as\\s+)?(?:jpe?g|png|webp)\\b)", "i")).map(whole)) {
      const p = part.trim(), low = p.toLowerCase(); if (!p) continue;
      let x;
      if ((x = /^(?:background|bg|backdrop)\b\s*[:=]?\s*(.*)$/i.exec(p))) o.background = colourOf(x[1] || "white");
      else if ((x = /^watermark\b\s*[:=]?\s*(.*)$/i.exec(p))) {
        const v = x[1].trim(), q = /["“]([^"”]{1,60})["”]/.exec(v);
        if (/^(no|none|off|-)\b/i.test(v) || !v) o.watermark = "";
        else o.watermark = (q ? q[1] : v.replace(/\b(in the )?(centre|center|middle|corner|bottom right|on (the )?thumbnails? too|thumbnails? too)\b/gi, "")).replace(/^[\s,;:-]+|[\s,;:-]+$/g, "").slice(0, 60);
        if (/centre|center|middle|diagonal|across/i.test(v)) o.wmWhere = "center";
        if (/thumbnails? too|on (the )?thumbnails?|all sizes|everywhere/i.test(v)) o.wmThumbs = true;
      } else if ((x = /^(?:thumbnails?|thumbs?)\b\s*[:=]?\s*(.*)$/i.exec(p))) { const s = sizeOf(x[1]); if (s) o.thumb = s; }
      else if ((x = /^(?:product(?: page)?|main|large|full)\b\s*[:=]?\s*(.*)$/i.exec(p))) { const s = sizeOf(x[1]); if (s) o.product = s; }
      else if ((x = /^(?:format|as|type)\b\s*[:=]?\s*(.*)$/i.exec(p))) { const f = /jpe?g|png|webp/.exec(x[1].toLowerCase()); if (f) o.format = f[0] === "jpeg" ? "jpg" : f[0]; }
      else if ((x = /^(?:margin|padding)\b\s*[:=]?\s*(\d{1,2})\s*%?/i.exec(p))) o.pad = Math.max(0, Math.min(30, +x[1])) / 100;
      else if (/^(jpe?g|png|webp)$/.test(low)) o.format = low === "jpeg" ? "jpg" : low;
    }
    if (o.background === "transparent" && o.format === "jpg") o.format = "png";   // a JPEG has no see-through
    photos = o;
  }
  return { text: keep.join("\n").trim(), photos };
}
/** what the designer is told he can do */
function block() {
  return "PHOTOS FOR A WEBSITE (product photos, a shop, a catalogue): you prepare them yourself in bitGen - each photo's background taken away "
    + "(the product cut out and put on a clean background), a watermark ONLY when Tim asks for one, and every photo made at the thumbnail and the "
    + "product-page size. When Tim wants photos prepared, write a line of its own at the end of your answer, like this:\n"
    + "PHOTOS: background white; watermark none; thumbnail 400x400; product 1200x1200; format webp\n"
    + "(background: white, transparent, keep, a colour or #hex; watermark: none, or \"the words\" - add \"center\" for across the middle, "
    + "\"thumbnails too\" for every size; the sizes and format as Tim wants them - square 400 / 1200 and webp are good defaults for a shop). "
    + "A window comes up for Tim to pick the photos - do not ask him to send them. One PHOTOS line at most.";
}
/** a file name we can keep ("Red mug (1).JPG" -> "red-mug-1") */
function safeName(n) { return String(n || "photo").replace(/\.[a-z0-9]{2,5}$/i, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "photo"; }
/** a batch's folder name (when) */
function batchId(now) { const d = new Date(+now || Date.now()), p = (v) => String(v).padStart(2, "0"); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`; }
const ID = (v) => { const s = String(v || ""); if (!/^[A-Za-z0-9_-]{1,40}$/.test(s)) throw bad("not a batch"); return s; };
const FILE = (v) => { const s = String(v || ""); if (!/^[a-z0-9-]{1,60}_(thumb|product)\.(webp|png|jpg)$/.test(s)) throw bad("not a prepared photo name"); return s; };

/* ---- the files: <project>/web-photos/<batch>/<name>_<thumb | product>.<format> */
function rootDir(core) { const c = core || require("./core"); return path.join(c.projDir(c.getProject()), "web-photos"); }
function save(batch, name, buf, core) {
  const b = ID(batch), f = FILE(name);
  if (!Buffer.isBuffer(buf) || buf.length < 8) throw bad("no picture came");
  const head = buf.slice(0, 12), ok = head.readUInt32BE(0) === 0x89504e47 || (head[0] === 0xff && head[1] === 0xd8) || head.toString("latin1", 8, 12) === "WEBP";
  if (!ok) throw bad("not a PNG, JPEG or WebP");
  const dir = path.join(rootDir(core), b); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, f), buf);
  return { ok: true, batch: b, name: f, url: `/api/photoprep/file/${b}/${f}`, bytes: buf.length };
}
function list(batch, core) {
  const dir = path.join(rootDir(core), ID(batch)); let fl = []; try { fl = fs.readdirSync(dir).filter((f) => /_(thumb|product)\.(webp|png|jpg)$/.test(f)).sort(); } catch (e) { fl = []; }
  return { ok: true, batch, folder: dir, files: fl.map((f) => ({ name: f, url: `/api/photoprep/file/${batch}/${f}`, bytes: fs.statSync(path.join(dir, f)).size })) };
}
function filePath(batch, name, core) { return path.join(rootDir(core), ID(batch), FILE(name)); }
async function zipOf(batch, core) {
  const L = list(batch, core); if (!L.files.length) throw bad("nothing in that batch", 404);
  const JSZip = require("jszip"), z = new JSZip();
  for (const f of L.files) z.folder(/_thumb\./.test(f.name) ? "thumbnails" : "product").file(f.name, fs.readFileSync(path.join(L.folder, f.name)));
  return z.generateAsync({ type: "nodebuffer", compression: "STORE" });
}
module.exports = { DEF, COLOURS, sizeOf, colourOf, parse, block, safeName, batchId, rootDir, save, list, filePath, zipOf };
