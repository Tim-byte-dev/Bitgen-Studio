#!/usr/bin/env node
/* bitGen Studio — 3.420.0 unit tests: 🖼 PHOTOS FOR A WEBSITE, PREPARED BY THE DESIGNER. Tim (16 Dec, verbatim): "i would like to ask my
 * graphic designer to prepare photos for a website, the select dialog comes up and the specialist edits the file, removes the background and
 * adds a watermark if user asks for watermark. resize for thumbnails and product page".
 * lib/photoPrep.js (parse, sizes, colours, the files, the zip), lib/characterMind.js (the designer's PHOTOS line), routes/photoPrep.js,
 * static/photoprep.js (the pure layout), static/needinstall.js (the AI cut-out part), the chats' hooks. */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const P = require(path.join(ROOT, "lib", "photoPrep.js"));
const M = require(path.join(ROOT, "lib", "characterMind.js"));
const Ch = require(path.join(ROOT, "lib", "characters.js"));
const core = require(path.join(ROOT, "lib", "core.js"));
require(path.join(ROOT, "static", "photoprep.js")); const PP = globalThis.H3PhotoPrep;
const KEV = "Photo420 Kevin Hart", ANN = "Photo420 Ann Lee";

// ---------- the PHOTOS line ----------
const a = P.parse("Sure - send them over.\nPHOTOS: background white; watermark \"Tiger Art\" center; thumbnail 300x300; product 1000x1000; format jpg");
check("parse: the line out of his answer; white, the watermark's words (in quotes) across the middle, the sizes, jpg",
  a.text === "Sure - send them over." && a.photos.background === "#ffffff" && a.photos.watermark === "Tiger Art" && a.photos.wmWhere === "center" && a.photos.thumb.join() === "300,300" && a.photos.product.join() === "1000,1000" && a.photos.format === "jpg", a);
const b = P.parse("PHOTOS: background transparent; watermark none; format jpg").photos;
check("…no watermark unless asked; see-through + jpg -> png (a JPEG has no see-through); the default sizes 400 / 1200", b.watermark === "" && b.background === "transparent" && b.format === "png" && b.thumb.join() === "400,400" && b.product.join() === "1200,1200", b);
const c = P.parse("PHOTOS: bg #eee; watermark TigerArt thumbnails too; margin 10%").photos;
check("…a #hex background, a bare watermark word on every size, the margin", c.background === "#eeeeee" && c.watermark === "TigerArt" && c.wmThumbs === true && c.pad === 0.1, c);
check("…keep the background; no PHOTOS line = null", P.parse("PHOTOS: background keep").photos.background === "keep" && P.parse("just talking").photos === null);
check("sizeOf / colourOf: 400x400, 800 = 800 × 800, clamped 64 - 4000; cream, black", P.sizeOf("400x400").join() === "400,400" && P.sizeOf("800").join() === "800,800" && P.sizeOf("9000x10").join() === "4000,64" && P.colourOf("cream") === "#faf6ee" && P.colourOf("black") === "#000000");
check("block: what he can do, the line's shape, a watermark ONLY when Tim asks, a window comes up for Tim to pick them", /PHOTOS: background white; watermark none; thumbnail 400x400; product 1200x1200; format webp/.test(P.block()) && /a watermark ONLY when Tim asks for one/.test(P.block()) && /A window comes up for Tim to pick the photos/.test(P.block()));
check("safeName / batchId", P.safeName("Red Mug (1).JPG") === "red-mug-1" && /^\d{8}-\d{6}$/.test(P.batchId(new Date(2026, 11, 16, 9, 5, 7))) && P.batchId(new Date(2026, 11, 16, 9, 5, 7)) === "20261216-090507");

// ---------- the page's layout (pure) ----------
check("fitIn: a tall 600 × 1200 product into 1200 × 1200 with a 6 % margin - centred, 1056 high", JSON.stringify(PP.fitIn(600, 1200, 1200, 1200, 0.06)) === '{"x":336,"y":72,"w":528,"h":1056}', PP.fitIn(600, 1200, 1200, 1200, 0.06));
check("coverIn: a 1600 × 900 photo filling a square - the middle 900 × 900", JSON.stringify(PP.coverIn(1600, 900, 400, 400)) === '{"sx":350,"sy":0,"sw":900,"sh":900}');
const px = new Uint8ClampedArray(10 * 8 * 4); for (let y = 2; y <= 5; y++) for (let x = 3; x <= 7; x++) px[(y * 10 + x) * 4 + 3] = 255;
check("alphaBox: the product's box in the cut-out (nothing = null)", JSON.stringify(PP.alphaBox(px, 10, 8)) === '{"x":3,"y":2,"w":5,"h":4}' && PP.alphaBox(new Uint8ClampedArray(16), 2, 2) === null);
const wc = PP.wmLayout(1200, 1200, "corner"), wm = PP.wmLayout(1200, 1200, "center");
check("wmLayout: bottom right, small (4.5 %), 55 %; across the middle, big (11 %), turned, 28 %", wc.align === "right" && wc.size === 54 && wc.x === 1164 && wc.alpha === 0.55 && wm.align === "center" && wm.size === 132 && wm.angle < 0 && wm.alpha === 0.28);
check("wmInk: dark words on a light picture, light ones on a dark one", PP.wmInk(240).fill === "#000000" && PP.wmInk(40).fill === "#ffffff");
check("outName / mime: red-mug_product.webp, …_thumb.jpg", PP.outName("Red Mug.JPG", "product", "webp") === "red-mug_product.webp" && PP.outName("a.png", "thumb", "jpg") === "a_thumb.jpg" && PP.mime("jpg") === "image/jpeg" && PP.mime("webp") === "image/webp");
check("summary: what was done, in a line", PP.summary({ background: "#ffffff", watermark: "Tiger Art", wmThumbs: false, thumb: [400, 400], product: [1200, 1200], format: "webp" }, 3)
  === '✓ 3 photos ready - 3 thumbnails (400 × 400) and 3 product photos (1200 × 1200), white background, watermark "Tiger Art" on the product photos, .webp');

(async () => {
  const batch = "test420-" + process.pid;
  try {
    // ---------- the files ----------
    const png = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex"), webp = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBPVP8 ")]);
    const s1 = P.save(batch, "red-mug_thumb.webp", webp), s2 = P.save(batch, "red-mug_product.webp", webp), s3 = P.save(batch, "red-mug_product.png", png);
    check("save: into the project's web-photos/<batch>/, its url", s1.ok && s1.url === `/api/photoprep/file/${batch}/red-mug_thumb.webp` && fs.existsSync(path.join(P.rootDir(), batch, "red-mug_thumb.webp")) && s3.bytes === png.length);
    const bads = [() => P.save("../x", "a_thumb.webp", webp), () => P.save(batch, "../../evil_thumb.webp", webp), () => P.save(batch, "x.exe", webp), () => P.save(batch, "a_thumb.webp", Buffer.from("hello there"))].map((f) => { try { f(); return 0; } catch (e) { return e.status; } });
    check("…only a batch name, a prepared photo's name and a picture (PNG / JPEG / WebP) - 400 otherwise", bads.join() === "400,400,400,400", bads);
    const L = P.list(batch);
    check("list: the files", L.files.map((f) => f.name).join() === "red-mug_product.png,red-mug_product.webp,red-mug_thumb.webp");
    const z = await P.zipOf(batch), JSZip = require("jszip"), zz = await JSZip.loadAsync(z);
    check("zipOf: thumbnails/ and product/", Object.keys(zz.files).filter((n) => !n.endsWith("/")).sort().join() === "product/red-mug_product.png,product/red-mug_product.webp,thumbnails/red-mug_thumb.webp", Object.keys(zz.files));
    // ---------- the routes ----------
    const H = {}; require(path.join(ROOT, "routes", "photoPrep.js")).mount({ get: (p, ...f) => { H["GET " + p] = f[f.length - 1]; }, post: (p, ...f) => { H["POST " + p] = f[f.length - 1]; } });
    const call = (k, req) => new Promise((res) => { const o = H[k](req, { status(c) { this.c = c; return this; }, json(j) { res(Object.assign({ code: this.c || 200 }, j)); }, set() { return this; }, send(b) { res({ code: this.c || 200, body: b }); }, sendFile(f) { res({ code: 200, file: f }); } }); if (o && o.catch) o.catch(() => {}); });
    const st = await call("GET /api/photoprep/status", {});
    check("routes: GET status (the AI matte: installed or not)", st.code === 200 && typeof st.installed === "boolean", st);
    const sv = await call("POST /api/photoprep/save", { query: { batch, name: "cup_thumb.png" }, body: png });
    const lv = await call("GET /api/photoprep/list/:batch", { params: { batch } });
    const fv = await call("GET /api/photoprep/file/:batch/:name", { params: { batch, name: "cup_thumb.png" } });
    const zv = await call("GET /api/photoprep/zip/:batch", { params: { batch } });
    check("…POST save, GET list / file / zip", sv.ok && lv.files.length === 4 && /cup_thumb\.png$/.test(fv.file) && Buffer.isBuffer(zv.body) && zv.body.readUInt32LE(0) === 0x04034b50, [sv, lv.files.length, fv, zv.code]);
    const nf = await call("GET /api/photoprep/zip/:batch", { params: { batch: "nothing420" } });
    check("…an empty batch: 404", nf.code === 404);

    // ---------- the designer writes it ----------
    Ch.writeProfile(Object.assign(Ch.blank(KEV), { name: KEV, type: "person", designer: true, llm_file: "stand-in.gguf", bitgen: { speaksAs: "Kevin" } }));
    Ch.writeProfile(Object.assign(Ch.blank(ANN), { name: ANN, type: "person", llm_file: "stand-in.gguf", bitgen: { speaksAs: "Ann" } }));
    let seen = null;
    const r = await M.talk(core, { name: KEV, text: "can you prepare the product photos for the shop? white background, put Tiger Art on them", turns: [], complete: async (y) => { seen = y; return { ok: true, text: "On it - pick them and I'll cut them out.\nPHOTOS: background white; watermark \"Tiger Art\"; thumbnail 400x400; product 1200x1200; format webp" }; } });
    check("talk(): the designer is told he can (PHOTOS FOR A WEBSITE); his line -> photos (white, \"Tiger Art\", the sizes) and out of the answer",
      /PHOTOS FOR A WEBSITE/.test(seen.messages[0].content) && r.ok && r.photos && r.photos.background === "#ffffff" && r.photos.watermark === "Tiger Art" && r.photos.product.join() === "1200,1200" && r.photos.speaks === "Kevin" && r.reply === "On it - pick them and I'll cut them out.", r);
    const r0 = await M.talk(core, { name: KEV, text: "photos please", turns: [], complete: async () => ({ ok: true, text: "PHOTOS: background transparent" }) });
    check("…only the line: he still says something", r0.photos && r0.reply === "Pick the photos and I'll get them ready.", r0.reply);
    const ra = await M.talk(core, { name: ANN, text: "prepare photos?", turns: [], complete: async (y) => { seen = y; return { ok: true, text: "I'm not a designer - ask Kevin." }; } });
    check("…another character is not told it and gets no photos", !/PHOTOS FOR A WEBSITE/.test(seen.messages[0].content) && !ra.photos);

    // ---------- the page (source) ----------
    const IX = rd("static", "index.html"), QC = rd("static", "quickchat.js"), PT = rd("ext", "promptdock", "pttalk.js"), NI = rd("static", "needinstall.js"), PJ = rd("static", "photoprep.js"), RI = rd("routes", "index.js"), SV = rd("misc", "server.js");
    check("the prompt chat and the ✨ quick prompt open the window on his PHOTOS line; how it went comes back as his message",
      /else if \(r\.photos && window\.H3PhotoPrep\) \{/.test(IX) && /H3PhotoPrep\.open\(r\.photos, \{ who: r\.speaks \|\| r\.who, onDone:/.test(IX) && /photos: j\.photos \|\| null/.test(PT)
      && /else if \(j && j\.ok && j\.photos\) photos\(me, j\)/.test(QC) && /root\.H3PhotoPrep\.open\(j\.photos, \{ who, onDone: \(line\) => \{ decide\(j\.name, line\)/.test(QC) && /<script src="\/static\/photoprep\.js"><\/script>/.test(IX));
    check("the window: 📁 Pick the photos… (multiple), the select dialog comes up by itself (bitGen's own Open dialog; the browser's only while the click is fresh), the AI cut-out installed on demand, ⬇ the .zip",
      /id="wphFiles" type="file" accept="image\/png,image\/jpeg,image\/webp" multiple/.test(PJ) && /const own = root\.FileDialog && root\.FileDialog\.enabled !== false, fresh = root\.navigator && root\.navigator\.userActivation && root\.navigator\.userActivation\.isActive; if \(own \|\| fresh\) setTimeout\(\(\) => files\.click\(\), 60\)/.test(PJ) && /H3NeedInstall\.ensure\("matte"/.test(PJ) && /\/api\/photoprep\/zip\//.test(PJ) && /\/api\/subject\/matte/.test(PJ) && /H3Busy\.begin/.test(PJ));
    check("needinstall: the matte part (its own install + status)", /matte: \{ name: "AI cut-out \(rembg \+ BiRefNet\)"/.test(NI) && /status: "\/api\/photoprep\/status", install: "\/api\/photoprep\/install"/.test(NI) && /function installPoll\(P, ui\)/.test(NI));
    check("routes/photoPrep.js mounted from routes/index.js - never server.js; no browser prompt / confirm", /require\("\.\/photoPrep"\)\.mount\(app\)/.test(RI) && !/photoprep/i.test(SV) && !/\b(window|root)\.(prompt|confirm)\(/.test(PJ));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  try { fs.rmSync(path.join(P.rootDir(), batch), { recursive: true, force: true }); } catch (e) { /* gone */ }
  for (const n of [KEV, ANN]) { try { Ch.remove(n); } catch (e) { /* gone */ } }
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
