#!/usr/bin/env node
/* bitGen Studio 3.399.0 in a REAL browser: 📄 SAM'S REPORT ON THE 📱 PHONE APP (the app's page as http://localhost, its requests "from the
 * network" with X-Forwarded-For, paired with the link - like test-app389-ui). 🗂 Sam ▸ "give me a report for today" goes to the REAL
 * /api/quick/talk: her line + 📄 Open the report; a tap opens the PDF (outside Android: window.open of the PC's /api/pdf/file/<name>?bgk=
 * <the app's key>) - and that address, asked from the network with the key, is the PDF; without the key it is refused. Remote access is
 * switched on for the test and back off at the end; the character, its talk and the PDF are removed. */
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = (process.env.H3_URL || "http://127.0.0.1:8311/").replace(/\/$/, "");
const WWW = path.join(__dirname, "..", "mobile", "www");
const XFF = { "x-forwarded-for": "192.168.1.50" };
const NAME = "UI399 App Sam";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const post = (p, b, h) => fetch(URL_ + p, { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, h || {}), body: JSON.stringify(b || {}) });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };
(async () => {
  try { const r = await fetch(URL_ + "/"); if (!r.ok) throw 0; } catch { console.log("FAIL: no studio at " + URL_); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const was = await (await fetch(URL_ + "/api/remote/status")).json();
  await post("/api/remote/enable", { on: true });
  await post("/api/remote/e2e-bound", { host: "0.0.0.0" });
  const b = await chromium.launch({ args: ["--disable-features=LocalNetworkAccessChecks,PrivateNetworkAccessSendPreflights,PrivateNetworkAccessRespectPreflightResults,BlockInsecurePrivateNetworkRequests"] });
  let file = "";
  try {
    await post("/api/assistant/ensure", { name: NAME, speaksAs: "Sam" });
    const L = await (await post("/api/remote/link", {})).json();
    if (!L.url) { console.log("FAIL: this machine has no network address for a pairing link: " + JSON.stringify(L).slice(0, 200)); fail++; return; }
    const host = new URL(L.url).host;
    const ctx = await b.newContext({ viewport: { width: 412, height: 880 }, extraHTTPHeaders: XFF });
    const p = await ctx.newPage();
    const errs = []; p.on("pageerror", (e) => errs.push(e.message));
    p.on("dialog", (d) => d.dismiss().catch(() => {}));
    await p.route("http://localhost/**", (rt) => {
      const u = new URL(rt.request().url()), f = path.join(WWW, decodeURIComponent(u.pathname === "/" ? "/index.html" : u.pathname));
      if (!f.startsWith(WWW) || !fs.existsSync(f)) return rt.fulfill({ status: 404, body: "" });
      rt.fulfill({ status: 200, contentType: TYPES[path.extname(f)] || "application/octet-stream", body: fs.readFileSync(f) });
    });
    await p.route((u) => u.host === host, (rt) => rt.continue({ url: rt.request().url().replace("//" + host, "//" + new URL(URL_).host) }));
    await p.route((u) => u.pathname === "/api/characters/speak", (rt) => rt.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ error: "no voice" }) }));
    await p.addInitScript(() => { window.__opened = []; window.open = (u) => { window.__opened.push(String(u)); return null; };
      try { if (window.speechSynthesis) window.speechSynthesis.speak = (u) => { setTimeout(() => { try { u.onend && u.onend(); } catch (e) { /* */ } }, 10); }; } catch (e) { /* */ } });
    await p.goto("http://localhost/index.html");
    await p.waitForFunction(() => window.BG && !document.getElementById("v-connect").hidden, null, { timeout: 10000 });
    await p.fill("#devName", "Test phone"); await p.fill("#linkIn", L.url); await p.click("#pairBtn");
    await p.waitForFunction(() => !document.getElementById("v-create").hidden && /●/.test(document.getElementById("conn").textContent), null, { timeout: 20000 });
    await p.click('#tabs button[data-v="sam"]');
    await p.waitForFunction(() => !document.getElementById("v-sam").hidden && /🗂 Sam$/.test(document.getElementById("samWho").textContent), null, { timeout: 10000 });
    const seg = p.locator('#samSeg button').first(); await seg.click().catch(() => {});
    await p.fill("#samText", "give me a report for today"); await p.click("#samSend");
    await p.waitForSelector("#samLog .sammaps .btn", { timeout: 60000 });
    const a = await p.evaluate(() => { const t = [...document.querySelectorAll("#samLog .t.pc")].pop(); return { words: t.querySelector(".words").textContent, btn: t.querySelector(".sammaps .btn").textContent }; });
    check("🗂 Sam ▸ \"give me a report for today\": her line (today) and 📄 Open the report - today under it", /today/.test(a.words) && /report/i.test(a.words) && a.btn === "📄 Open the report - today", a);
    await p.click("#samLog .sammaps .btn");
    await p.waitForFunction(() => window.__opened.length > 0, null, { timeout: 8000 });
    const u = await p.evaluate(() => window.__opened[0]);
    file = decodeURIComponent((/\/api\/pdf\/file\/([^?]+)/.exec(u) || [])[1] || "");
    check("a tap opens the PC's PDF: /api/pdf/file/<Sam report …>.pdf?bgk=<the app's key> (Android: the app's cache + its PDF viewer)", /\/api\/pdf\/file\/Sam%20report%20\d{4}-\d{2}-\d{2}%20\d{4}\.pdf\?bgk=./.test(u), u);
    const local = u.replace("//" + host, "//" + new URL(URL_).host);
    const r1 = await fetch(local, { headers: XFF }), buf = Buffer.from(await r1.arrayBuffer()), r2 = await fetch(local.replace(/\?bgk=.*$/, ""), { headers: XFF });
    check("…from the network that address IS the PDF with the key, and is refused without it", r1.ok && buf.toString("latin1", 0, 5) === "%PDF-" && !r2.ok, { s1: r1.status, s2: r2.status, head: buf.toString("latin1", 0, 8) });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); }
  finally {
    try { await fetch(URL_ + "/api/characters/" + encodeURIComponent(NAME), { method: "DELETE" }); await post("/api/quick/clear", { ctx: "char:" + NAME }); } catch (e) { /* */ }
    if (file) { try { fs.unlinkSync(require(path.join(__dirname, "..", "lib", "pdfStore.js")).file(file)); } catch (e) { console.log("note: the PDF was not removed - " + e.message); } }
    await post("/api/remote/revoke", {});
    await post("/api/remote/enable", { on: !!was.enabled });
    await post("/api/remote/e2e-bound", { host: was.bound || "127.0.0.1" });
    await b.close();
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
