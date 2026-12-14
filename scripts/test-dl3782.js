#!/usr/bin/env node
/* bitGen Studio 3.378.2: PICTURE DOWNLOADS ASK LIKE A BROWSER, AND A FAILED ONE SAYS WHY (lib/webTools.js mediaHeaders + download,
 * lib/llmAgent.js web_download / resultText / the answer's "Not downloaded" list) - Tim's chat (Qwen 27B, 🌐 on): "find a picture of a red
 * sportscar" -> "Downloads aren't working in this build, so here are the best matches" with three picture addresses. Picture hosts refuse a
 * download that names itself "bitGenStudio" (or comes without the page as its Referer): now Firefox's name, a picture Accept and the page
 * (else the file's site) as the Referer; a 401 / 403 tries once more without the Referer; a failed download tells the model to try the
 * next address and never to say downloading is unavailable; the answer lists each failed address with its real reason. The site is a
 * stand-in (http.request replaced in this process - nothing leaves the computer). */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), http = require("http"), { Readable } = require("stream"), { EventEmitter } = require("events");
const ROOT = path.join(__dirname, ".."), W = require(path.join(ROOT, "lib", "webTools.js")), A = require(path.join(ROOT, "lib", "llmAgent.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const PNG = Buffer.concat([Buffer.from([0x89]), Buffer.from("PNG\r\n\x1a\n"), Buffer.alloc(64, 7)]);
const seen = [];
let site = () => ({ status: 200, type: "image/png", body: PNG });
http.request = (x, opts, cb) => {
  const req = new EventEmitter(); req.end = () => {
    const h = (opts && opts.headers) || {}; seen.push({ url: x.href, ua: h["User-Agent"] || "", ref: h.Referer || "", accept: h.Accept || "" });
    const a = site(h, x), res = Readable.from(a.status === 200 ? [a.body] : []); res.statusCode = a.status; res.headers = { "content-type": a.type || "text/html" };
    setImmediate(() => cb(res));
  }; req.destroy = () => {}; return req;
};
const BASE = fs.mkdtempSync(path.join(os.tmpdir(), "dl3782-"));
(async () => {
  const H = W.mediaHeaders("https://www.example.org/red-cars");
  check("the download asks like Firefox (not 'bitGenStudio'), for pictures first, with the page as its Referer", /Firefox/.test(H["User-Agent"]) && !/bitGen/i.test(H["User-Agent"]) && /^image\/avif/.test(H.Accept) && H.Referer === "https://www.example.org/red-cars" && H["Accept-Encoding"] === "identity", H);
  check("…no Referer when none is given", !("Referer" in W.mediaHeaders("")));
  // a host that refuses anything but a browser with a Referer
  site = (h) => (/Firefox/.test(h["User-Agent"]) && h.Referer ? { status: 200, type: "image/jpeg", body: PNG } : { status: 403 });
  let r = null, e1 = ""; try { r = await W.download("http://img.example/cars/ferrari-488.png", BASE, { referer: "http://pics.example/red" }); } catch (e) { e1 = e.message; }
  check("a host that wants a browser + a Referer: downloaded (the page found on sent as the Referer)", r && r.kind === "image" && fs.existsSync(r.file) && seen[seen.length - 1].ref === "http://pics.example/red", { e1, seen: seen.slice(-1) });
  seen.length = 0; r = null; try { r = await W.download("http://img.example/b.png", BASE); } catch (e) { e1 = e.message; }
  check("…no page known: the file's own site is the Referer", r && seen[0].ref === "http://img.example/", seen);
  // a host whose hotlink check refuses a foreign Referer but takes none
  seen.length = 0; site = (h) => (h.Referer ? { status: 403 } : { status: 200, type: "image/png", body: PNG });
  r = null; e1 = ""; try { r = await W.download("http://img.example/c.png", BASE, { referer: "http://other.example/" }); } catch (e) { e1 = e.message; }
  check("a 403 with a Referer -> tried once more without one -> downloaded", r && seen.length === 2 && seen[0].ref && !seen[1].ref, { e1, seen });
  seen.length = 0; site = () => ({ status: 404 }); e1 = ""; try { await W.download("http://img.example/d.png", BASE); } catch (e) { e1 = e.message; }
  check("a 404 is not tried again - the reason comes back", seen.length === 1 && /HTTP 404/.test(e1), { e1, n: seen.length });
  check("a failed download tells the model to try the next address and never say downloading is unavailable", /failed - the address answered HTTP 403\. Try the next address/.test(A.resultText("web_download", { error: "the address answered HTTP 403" })) && /never that downloading is not available/.test(A.resultText("web_download", { error: "x" })));
  // a whole turn: two downloads fail, then one works -> the answer shows the picture AND the failed ones with their reasons
  site = (h, x) => (/good/.test(x.href) ? { status: 200, type: "image/png", body: PNG } : { status: 403 });
  const said = ['<tool>{"name": "web_download", "url": "http://img.example/bad1.png"}</tool>', '<tool>{"name": "web_download", "url": "http://img.example/bad2.png"}</tool>', '<tool>{"name": "web_download", "url": "http://img.example/good.png"}</tool>', "Here is a red sports car."];
  let k = 0;
  const out = await A.run(null, { tools: { web_download: A.TOOLS.web_download }, downloads: path.join(BASE, "turn"), complete: async () => ({ ok: true, text: said[k++] || "done" }), messages: [{ role: "system", content: "chat" }, { role: "user", content: "find a picture of a red sportscar" }] });
  check("a whole turn: two addresses refuse, the third downloads - the picture is listed under the answer", /Downloaded to web\/downloads/.test(out.text) && /good\.png \(image/.test(out.text), out.text);
  check("…and 'Not downloaded' lists the two failed addresses with the real reason", /Not downloaded:\n• http:\/\/img\.example\/bad1\.png — the address answered HTTP 403\n• http:\/\/img\.example\/bad2\.png — the address answered HTTP 403/.test(out.text), out.text);
  const src = fs.readFileSync(path.join(ROOT, "lib", "llmAgent.js"), "utf8");
  check("wiring: the picture search remembers each file's page; the download sends it as the Referer", /ctx\.mediaPages\[x\.src\] = x\.page/.test(src) && /referer: \(ctx\.mediaPages \|\| \{\}\)\[a\.url\]/.test(src));
  fs.rmSync(BASE, { recursive: true, force: true });
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
