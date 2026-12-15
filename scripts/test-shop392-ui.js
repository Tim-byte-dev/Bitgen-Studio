#!/usr/bin/env node
/* bitGen Studio 3.392.0 in a REAL browser: the 📱 app's 🗂 Sam ▸ 🧺 List with STORE + PRICE (mobile/www/lib/shop.js), paired with this
 * studio like test-shop391-ui, against the REAL inventory. Tim (15 Dec, verbatim): "add to the shopping list store name and price to look
 * for(advertised price or last purchased price), can sam look through woolworths and coles to find specials of the things i usually buy?"
 *   Eggs bought at Coles for $7.00 before -> typed again it lands under 🏪 Coles as "last $7.00/dozen"; ＋ Bread at IGA for $4.20 -> under
 *   🏪 IGA as 🏷 $4.20; ≈ the total; ✎ Bread -> $3.90 💾; ✎ Eggs -> 🔍 Coles opens Coles' own search in the phone's browser (window.open,
 *   recorded here - never fetched); a tap in the box never ticks; a tap on the line does.
 * Remote access is switched on for the test and back off; Home is put back as it was.
 *   SHOT=/tmp  writes shop392.png */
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
const ROOT = path.join(__dirname, ".."), WWW = path.join(ROOT, "mobile", "www");
const FILES = [path.join(ROOT, "home", "inventory.json")];
const XFF = { "x-forwarded-for": "192.168.1.50" };
const SHOT = process.env.SHOT || "";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const post = (p, b, h) => fetch(URL_ + p, { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, h || {}), body: JSON.stringify(b || {}) }).then((r) => r.json());
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };
(async () => {
  try { const r = await fetch(URL_ + "/"); if (!r.ok) throw 0; } catch { console.log("FAIL: no studio at " + URL_); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const kept = FILES.map((f) => (fs.existsSync(f) ? fs.readFileSync(f) : null));
  FILES.forEach((f) => { try { fs.unlinkSync(f); } catch (e) { /* none */ } });
  const was = await (await fetch(URL_ + "/api/remote/status")).json();
  await post("/api/remote/enable", { on: true });
  await post("/api/remote/e2e-bound", { host: "0.0.0.0" });
  const b = await chromium.launch({ args: ["--disable-features=LocalNetworkAccessChecks,PrivateNetworkAccessSendPreflights,PrivateNetworkAccessRespectPreflightResults,BlockInsecurePrivateNetworkRequests"] });
  try {
    // on the PC: Eggs bought at Coles for $7.00 last time
    const eggs = (await post("/api/inv/home/items", { item: { name: "Eggs", unit: "dozen", onHand: 2 } })).item;
    const e0 = (await post("/api/inv/home/list", { do: "add", item: eggs.id, store: "Coles", price: "7.00" })).entry;
    await post("/api/inv/home/list", { do: "tick", id: e0.id }); await post("/api/inv/home/list", { do: "clear" });
    const L = await (await fetch(URL_ + "/api/remote/link", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" })).json();
    if (!L.url) { console.log("FAIL: this machine has no network address for a pairing link: " + JSON.stringify(L).slice(0, 200)); fail++; return; }
    const host = new URL(L.url).host;
    const ctx = await b.newContext({ viewport: { width: 412, height: 880 }, extraHTTPHeaders: XFF });
    const p = await ctx.newPage();
    const errs = []; p.on("pageerror", (e) => errs.push(e.message));
    await p.route("http://localhost/**", (rt) => {
      const u = new URL(rt.request().url()), f = path.join(WWW, decodeURIComponent(u.pathname === "/" ? "/index.html" : u.pathname));
      if (!f.startsWith(WWW) || !fs.existsSync(f)) return rt.fulfill({ status: 404, body: "" });
      rt.fulfill({ status: 200, contentType: TYPES[path.extname(f)] || "application/octet-stream", body: fs.readFileSync(f) });
    });
    await p.route((u) => u.host === host, (rt) => rt.continue({ url: rt.request().url().replace("//" + host, "//" + new URL(URL_).host) }));
    await p.addInitScript(() => { window.__opened = []; window.open = (u, t) => { window.__opened.push([u, t]); return null; }; });
    await p.goto("http://localhost/index.html");
    await p.waitForFunction(() => window.BG && window.BGShop && !document.getElementById("v-connect").hidden, null, { timeout: 10000 });
    await p.fill("#devName", "Test phone"); await p.fill("#linkIn", L.url); await p.click("#pairBtn");
    await p.waitForFunction(() => !document.getElementById("v-create").hidden && /●/.test(document.getElementById("conn").textContent), null, { timeout: 20000 });
    await p.click('#tabs button[data-v="sam"]'); await p.waitForFunction(() => !document.getElementById("v-sam").hidden, null, { timeout: 10000 });
    await p.click('#samSeg button[data-p="shop"]');
    await p.waitForFunction(() => !document.getElementById("sam-shop").hidden && document.querySelector("#shopSet option") && /Nothing to buy/.test(document.getElementById("shopList").textContent), null, { timeout: 10000 });
    const boxes = await p.evaluate(() => ({ st: !!document.getElementById("shopStore"), pr: !!document.getElementById("shopPrice"), opts: [...document.querySelectorAll("#shopStores option")].map((o) => o.value) }));
    check("🧺 List has a Store box (Coles first - you bought there - then the usual shops) and a $ price box", boxes.st && boxes.pr && boxes.opts[0] === "Coles" && boxes.opts.includes("Woolworths"), boxes);
    const view = () => p.evaluate(() => ({ heads: [...document.querySelectorAll("#shopList .shopstore")].map((h) => h.textContent), lines: [...document.querySelectorAll("#shopList .shopline")].map((d) => ({ id: d.dataset.id, name: d.querySelector(".nt").textContent, pr: (d.querySelector(".pr") || {}).textContent || "", ad: !!d.querySelector(".pr.ad"), done: d.classList.contains("done") })), est: (document.querySelector("#shopList .shopest") || {}).textContent || "" }));
    await p.fill("#shopName", "eggs"); await p.press("#shopName", "Enter");
    await p.waitForFunction(() => document.querySelectorAll("#shopList .shopline").length === 1, null, { timeout: 6000 });
    let V = await view();
    check("Eggs typed again: under 🏪 Coles, \"last $7.00/dozen\" (what you paid there)", V.heads.join() === "🏪 Coles" && V.lines[0].name === "Eggs" && V.lines[0].pr === "last $7.00/dozen" && !V.lines[0].ad, V);
    await p.fill("#shopName", "Bread"); await p.fill("#shopQty", "2"); await p.fill("#shopStore", "IGA"); await p.fill("#shopPrice", "4.20"); await p.click("#shopAdd");
    await p.waitForFunction(() => document.querySelectorAll("#shopList .shopline").length === 2, null, { timeout: 6000 });
    V = await view();
    const br = V.lines.find((x) => x.name === "Bread");
    check("＋ Bread at IGA for $4.20: its own heading 🏪 IGA, 🏷 $4.20 (advertised, in colour); the price box emptied", V.heads.join() === "🏪 Coles,🏪 IGA" && br.pr === "🏷 $4.20" && br.ad && (await p.evaluate(() => document.getElementById("shopPrice").value)) === "", V);
    check("≈ the total: $7.00 + 2 × $4.20 = $15.40 for the 2", /≈ \$15\.40 for the 2 to buy/.test(V.est), V.est);
    // ✎ Bread
    await p.click(`#shopList .shopline[data-id="${br.id}"] .ed`); await p.waitForSelector("#shopList .shopedit");
    const ed = await p.evaluate(() => { const w = document.querySelector("#shopList .shopedit"); return { vals: [...w.querySelectorAll("input")].map((i) => i.value), finds: [...w.querySelectorAll("[data-find]")].map((x) => x.dataset.find) }; });
    check("✎ opens the line: 2 · IGA · 4.20, with 🔍 Grocerize (3.392.1) + 🔍 Woolworths + 🔍 Coles", ed.vals.join() === "2,IGA,4.20" && ed.finds.join() === "Grocerize,Woolworths,Coles", ed);
    await p.click("#shopList .shopedit input[aria-label=\"Price to look for\"]");
    check("a tap inside the box never ticks the line", !(await view()).lines.find((x) => x.name === "Bread").done);
    await p.fill("#shopList .shopedit input[aria-label=\"Price to look for\"]", "3.90"); await p.click("#shopList .shopedit .btn.go");
    await p.waitForFunction(() => /Bread changed/.test(document.getElementById("samMsg").textContent), null, { timeout: 6000 });
    V = await view();
    check("💾: Bread 🏷 $3.90, the total $14.80, the box closed", V.lines.find((x) => x.name === "Bread").pr === "🏷 $3.90" && /≈ \$14\.80/.test(V.est) && !(await p.$("#shopList .shopedit")), V);
    // 🔍 Coles from Eggs
    await p.click(`#shopList .shopline[data-id="${V.lines.find((x) => x.name === "Eggs").id}"] .ed`); await p.waitForSelector("#shopList .shopedit");
    await p.click('#shopList .shopedit [data-find="Coles"]');
    const op = await p.evaluate(() => window.__opened.slice());
    check("🔍 Coles opens Coles' own search for Eggs in the phone's browser", op.length === 1 && op[0][0] === "https://www.coles.com.au/search/products?q=Eggs" && op[0][1] === "_blank", op);
    if (SHOT) await p.screenshot({ path: path.join(SHOT, "shop392.png") });
    // a tap on the line = bought, at its price
    await p.click(`#shopList .shopline[data-id="${br.id}"] .nt`);
    await p.waitForFunction(() => /✓ Bread/.test(document.getElementById("samMsg").textContent), null, { timeout: 6000 });
    V = await view();
    check("a tap on Bread = bought: under ✓ Bought, still $3.90", V.heads.includes("✓ Bought") && V.lines.find((x) => x.name === "Bread").done, V);
    check("no page errors", !errs.length, errs);
    await ctx.close();
  } catch (e) { check("the run finished (" + e.message.split("\n")[0] + ")", false); }
  finally {
    await post("/api/remote/revoke", {}).catch(() => {});
    await post("/api/remote/enable", { on: !!was.enabled });
    await post("/api/remote/e2e-bound", { host: was.bound || "127.0.0.1" });
    await b.close();
    FILES.forEach((f, i) => { try { if (kept[i]) fs.writeFileSync(f, kept[i]); else fs.unlinkSync(f); } catch (e) { /* none */ } });
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
