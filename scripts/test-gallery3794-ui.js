#!/usr/bin/env node
/* bitGen Studio 3.379.4 against the RUNNING app (+ a real browser): THE CHAT'S WEB ADDRESSES ARE LINKS, AND A GALLERY DOWNLOAD IS NAMED ON
 * THE "…thinking" LINE. Tim: "can we get it to dl the whole galleries? or at least make it a link to the gallery". /api/chat and
 * /api/websearch/activity are answered here (page.route); the gallery tool itself is scripts/test-gallery3794.js. */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  let release = null, busy = true;
  const REPLY = "The album is here: https://www.flickr.com/photos/40837632@N05/5159348513. <b>bold?</b>\n\nSources:\n[1] Red cars — https://pics.example/album";
  await p.route("**/api/websearch/activity", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ busy, steps: [{ tool: "web_gallery", args: { url: "https://www.flickr.com/photos/x/albums/1" }, ok: true, detail: "9 pictures" }], at: Date.now() }) }));
  await p.route("**/api/chat", async (r) => { await new Promise((res) => { release = res; }); await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ session: "s", reply: REPLY, context: 0, web: { steps: [], files: [], sources: [] } }) }); });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && typeof chatSend === "function" && window.H3WebTools && typeof chatLinkify === "function", null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    await ev(() => H3WebTools.set(true));
    const sending = ev(() => chatSend("download the gallery of red cars")).catch(() => null);
    await p.waitForFunction(() => [...document.querySelectorAll("#chatlog .cm.assistant .ctext")].some((x) => /🖼 downloading the gallery at www\.flickr\.com - 9 pictures/.test(x.textContent)), null, { timeout: 8000 }).catch(() => null);
    const line = await ev(() => [...document.querySelectorAll("#chatlog .cm.assistant .ctext")].map((x) => x.textContent).pop());
    check("the \"…thinking\" line names the gallery download (🖼 downloading the gallery at www.flickr.com - 9 pictures)", /🖼 downloading the gallery at www\.flickr\.com - 9 pictures/.test(line || ""), line);
    busy = false; release(); await sending; await p.waitForTimeout(400);
    const a = await ev(() => { const el = [...document.querySelectorAll("#chatlog .cm.assistant")].pop(), as = [...el.querySelectorAll(".ctext a.clink")];
      return { links: as.map((x) => ({ href: x.href, text: x.textContent, target: x.target, rel: x.rel })), text: el.querySelector(".ctext").textContent, html: !!el.querySelector(".ctext b") }; });
    check("the reply's web addresses are links: the gallery and the source (the full stop after it stays text)", a.links.length === 2 && a.links[0].href === "https://www.flickr.com/photos/40837632@N05/5159348513" && a.links[0].text === a.links[0].href && a.links[1].href === "https://pics.example/album", a);
    check("…they open outside the app (target _blank, noopener) and no markup from the reply became HTML", a.links.every((l) => l.target === "_blank" && /noopener/.test(l.rel)) && !a.html && /<b>bold\?<\/b>/.test(a.text), a);
    const col = await ev(() => getComputedStyle(document.querySelector("#chatlog .ctext a.clink")).textDecorationLine);
    check("…shown as links (underlined)", /underline/.test(col), col);
    await ev(() => H3WebTools.set(false));
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
