#!/usr/bin/env node
/* bitGen Studio 3.379.4: A GALLERY PAGE'S PICTURES DOWNLOADED IN ONE GO, AND WEB ADDRESSES IN THE CHAT ARE LINKS (lib/webTools.js
 * htmlToText + galleryPics, lib/llmAgent.js web_gallery, static/index.html chatLinkify, ext/promptdock/ptweb.js).
 * Tim (14 Dec), the LLM: "Those are gallery pages rather than single files, which is why there's nothing to drop into the Gallery" -
 * "can we get it to dl the whole galleries? or at least make it a link to the gallery". The site is a stand-in (http.request replaced
 * in this process - nothing leaves the computer). */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), http = require("http"), { Readable } = require("stream"), { EventEmitter } = require("events");
const ROOT = path.join(__dirname, ".."), read = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const W = require(path.join(ROOT, "lib", "webTools.js")), A = require(path.join(ROOT, "lib", "llmAgent.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const PIC = (n) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(n, 9)]);   // a JPEG's first bytes + n bytes
const GALLERY = '<html><head><title>Red cars album</title><meta property="og:image" content="/og/cover.jpg"></head><body><img src="/img/logo.png" alt="logo">'
  + [1, 2, 3, 4, 5].map((k) => `<a href="/full/car${k}.jpg"><img src="/thumb/car${k}.jpg" srcset="/thumb/car${k}.jpg 200w, /mid/car${k}.jpg 800w"></a>`).join("")
  + '<img data-src="/lazy/car6.jpg" src="data:image/gif;base64,R0lGOD"><img src="/icons/star.svg"></body></html>';
const seen = [];
http.request = (x, opts, cb) => {
  const req = new EventEmitter(); req.end = () => {
    const u = x.href; seen.push(u);
    const a = /\/album$/.test(u) ? { status: 200, type: "text/html", body: Buffer.from(GALLERY) } : /\/empty$/.test(u) ? { status: 200, type: "text/html", body: Buffer.from("<html><title>Empty</title><p>scripts build this one</p></html>") }
      : /\/full\/car3/.test(u) ? { status: 403 } : /tiny/.test(u) ? { status: 200, type: "image/jpeg", body: PIC(500) } : { status: 200, type: "image/jpeg", body: PIC(20000) };
    const res = Readable.from(a.status === 200 ? [a.body] : []); res.statusCode = a.status; res.headers = { "content-type": a.type || "text/html" };
    setImmediate(() => cb(res));
  }; req.destroy = () => {}; req.setTimeout = () => {}; return req;
};
const BASE = fs.mkdtempSync(path.join(os.tmpdir(), "gal3794-"));
const call = (name, args) => "<tool>" + JSON.stringify(Object.assign({ name }, args)) + "</tool>";
const msgs = (t) => [{ role: "system", content: "You help." }, { role: "user", content: t }];
(async () => {
  const m = W.htmlToText(GALLERY, "http://pics.example/album").media;
  check("the page reader finds a gallery's full-size pictures: the links behind the thumbnails, the biggest srcset, a lazy data-src", ["/full/car1.jpg", "/mid/car1.jpg", "/lazy/car6.jpg"].every((p) => m.some((x) => x.url === "http://pics.example" + p && x.full)), m);
  const g = W.galleryPics(m, 40);
  check("galleryPics: ONE copy of each picture, the biggest (the 5 linked full-size ones + the lazy one) - no thumbnail / mid copies, no logo, no svg icon", g.length === 6 && g.slice(0, 5).every((u, i) => u === "http://pics.example/full/car" + (i + 1) + ".jpg") && g[5] === "http://pics.example/lazy/car6.jpg", g);
check("picKey: one picture across its sizes (Flickr _b / _m, -800x600, thumb/), but two camera photos stay two (IMG_2041 / IMG_2042)", W.picKey("https://live.staticflickr.com/1/5159348513_9ac9037dbc_b.jpg") === W.picKey("https://live.staticflickr.com/1/5159348513_9ac9037dbc_m.jpg") && W.picKey("https://x/w/car-1-800x600.jpg") === W.picKey("https://x/w/car-1.jpg") && W.picKey("https://x/c/IMG_2041.JPG") !== W.picKey("https://x/c/IMG_2042.JPG") && W.picKey("https://x/p/1/image.jpg") !== W.picKey("https://x/p/2/image.jpg"));
  // a turn: asked to download the album -> one call, all of them (one 403 skipped)
  let k = 0, said = [call("web_gallery", { url: "http://pics.example/album", max: 6 }), "Here is the album."];
  let out = await A.run(null, { tools: { web_gallery: A.TOOLS.web_gallery }, downloads: path.join(BASE, "a"), complete: async () => ({ ok: true, text: said[k++] || "done" }), messages: msgs("download the whole gallery http://pics.example/album") });
  const files = fs.readdirSync(path.join(BASE, "a"));
  check("asked: web_gallery downloads the album in ONE call - 5 pictures (car3 refused with 403, skipped), no thumbnails fetched, no doubles", out.steps.length === 1 && out.steps[0].ok && out.steps[0].detail === "5 pictures" && files.length === 5 && !seen.some((u) => /thumb|\/mid\//.test(u)) && !files.some((f) => /\(2\)/.test(f)), { steps: out.steps, files });
  check("…the answer lists them as downloaded (the chat shows them, the Gallery has them)", /Downloaded to web\/downloads/.test(out.text) && (out.files || []).length === 5, out.text.slice(-400));
  // not asked, but the gallery came from this turn's own search (a source) -> AUTO_GALLERY (12) pictures at most
  k = 0; said = [call("web_search", { query: "red cars album" }), call("web_gallery", { url: "http://pics.example/album", max: 40 }), "done"];
  const tools = { web_search: { risk: "read", about: "s", args: { query: "q" }, async run(a, ctx) { return { engine: "x", query: a.query, results: [{ title: "Red cars album", url: "http://pics.example/album", snippet: "", n: ctx.source("Red cars album", "http://pics.example/album") }] }; } }, web_gallery: A.TOOLS.web_gallery };
  out = await A.run(null, { tools, downloads: path.join(BASE, "b"), complete: async () => ({ ok: true, text: said[k++] || "done" }), messages: msgs("find a red sportscar") });
  check("not asked to download, but the gallery is a page this turn's own search found: allowed (at most 12 - here its 5)", out.steps[1] && out.steps[1].ok && fs.readdirSync(path.join(BASE, "b")).length === 5, { steps: out.steps, n: fs.existsSync(path.join(BASE, "b")) && fs.readdirSync(path.join(BASE, "b")).length });
  k = 0; said = [call("web_gallery", { url: "http://pics.example/album" }), "done"];
  out = await A.run(null, { tools: { web_gallery: A.TOOLS.web_gallery }, downloads: path.join(BASE, "c"), complete: async () => ({ ok: true, text: said[k++] || "done" }), messages: msgs("find a red sportscar") });
  check("…a gallery address from nowhere in this turn, not asked: refused (nothing downloaded)", out.steps[0] && !out.steps[0].ok && !fs.existsSync(path.join(BASE, "c")), out.steps);
  // a page with no pictures -> the failure tells the model to give the page's address (and the answer lists it)
  k = 0; said = [call("web_gallery", { url: "http://pics.example/empty" }), "The page is http://pics.example/empty - open it to see the pictures."];
  out = await A.run(null, { tools: { web_gallery: A.TOOLS.web_gallery }, downloads: path.join(BASE, "d"), complete: async (o) => ({ ok: true, text: said[k++] || "done", seen: o }), messages: msgs("download the pictures from http://pics.example/empty") });
  check("a page with no pictures: the tool says so and tells the model to give the gallery's address - listed under Not downloaded", !out.steps[0].ok && /give the user the gallery's address/.test(out.steps[0].error) && /Not downloaded:/.test(out.text), { s: out.steps[0], t: out.text });
  check("the model is told gallery pages CAN be downloaded (web_gallery), never to say they cannot", /web_gallery downloads its pictures in one go - never say a gallery page cannot be downloaded/.test(A.systemNote(A.TOOLS)));
  // the chat's links
  const H = read("static", "index.html"), fnSrc = H.slice(H.indexOf("function chatLinkify"), H.indexOf("window.chatLinkify"));
  const made = []; const fakeEl = { appendChild: (n) => made.push(n) };
  const document = { createTextNode: (t) => ({ text: t }), createElement: () => ({}) };
  new Function("document", "el", "t", fnSrc + "\nchatLinkify(el, t);")(document, fakeEl, "The gallery: https://www.flickr.com/photos/40837632@N05/5159348513. Also (https://a.example/x).");
  const links = made.filter((n) => n.href).map((n) => n.href), texts = made.filter((n) => n.text != null).map((n) => n.text).join("|");
  check("chat replies: every web address is a link (a trailing . or ) stays text), opened outside the app", JSON.stringify(links) === JSON.stringify(["https://www.flickr.com/photos/40837632@N05/5159348513", "https://a.example/x"]) && /^The gallery: \|\. Also \(\|\)\.$/.test(texts) && made.filter((n) => n.href).every((n) => n.target === "_blank" && /noopener/.test(n.rel)), { links, texts });
  check("…in chatAdd's assistant text, as text nodes (nothing parsed as HTML)", /chatLinkify\(t, part\.text\.trim\(\)\)/.test(H) && !/innerHTML/.test(fnSrc));
  check("the ⏳ line names it (🖼 downloading the gallery at …) and a gallery download refreshes the Gallery", /🖼 downloading the gallery at/.test(read("ext", "promptdock", "ptweb.js")) && /x\.tool === "web_gallery"\) && x\.ok/.test(read("ext", "promptdock", "ptweb.js")));
  check("misc/server.js untouched", !/web_gallery|galleryPics/.test(read("misc", "server.js")));
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
