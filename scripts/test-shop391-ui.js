#!/usr/bin/env node
/* bitGen Studio 3.391.0 in a REAL browser: the 📱 bitGen app's 🗂 Sam tab ▸ 🧺 List (mobile/www/lib/shop.js) against this studio "from the
 * network" (the app's page as http://localhost, X-Forwarded-For, paired with the link - like test-app389-ui), with the REAL inventory
 * (lib/inventory.js) - no stand-ins. Tim (15 Dec): "could we also add a shopping list? ... keep an inventory of what we have, what we buy,
 * what we need to buy" - ticked off IN the shop, on the phone.
 *   🧺 List: 🏠 Home picked; "Running low: ＋ Eggs" -> on the list; ＋ typed (Milk ×2 with ＋, Bananas with Enter); a TAP on Milk = ✓ bought
 *   (the PC's Home has 3 L now), a tap again = taken back (1 L); 🧹 clear bought; ✕; the 🏢 My business list is its own.
 * Remote access is switched on for the test and back off; Home + My business inventories are put back as they were.
 *   SHOT=/tmp  writes shop391.png */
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
const FILES = [path.join(ROOT, "home", "inventory.json"), path.join(ROOT, "accounting", "main", "inventory.json")];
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
    // on the PC: Eggs (low - its own line taken off, so it is "running low, not on the list") and Milk
    const eggs = (await post("/api/inv/home/items", { item: { name: "Eggs", unit: "dozen", onHand: 1, reorderAt: 1, reorderQty: 1 } })).item;
    const v0 = await (await fetch(URL_ + "/api/inv/home")).json();
    for (const l of v0.list) await post("/api/inv/home/list", { do: "remove", id: l.id });
    const milk = (await post("/api/inv/home/items", { item: { name: "Milk", unit: "L", onHand: 1 } })).item;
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
    await p.goto("http://localhost/index.html");
    await p.waitForFunction(() => window.BG && window.BGShop && !document.getElementById("v-connect").hidden, null, { timeout: 10000 });
    await p.fill("#devName", "Test phone"); await p.fill("#linkIn", L.url); await p.click("#pairBtn");
    await p.waitForFunction(() => !document.getElementById("v-create").hidden && /●/.test(document.getElementById("conn").textContent), null, { timeout: 20000 });
    await p.click('#tabs button[data-v="sam"]');
    await p.waitForFunction(() => !document.getElementById("v-sam").hidden, null, { timeout: 10000 });
    await p.click('#samSeg button[data-p="shop"]');
    await p.waitForFunction(() => !document.getElementById("sam-shop").hidden && document.querySelector("#shopSet option") && /Eggs/.test(document.getElementById("shopLow").textContent), null, { timeout: 10000 });
    const t0 = await p.evaluate(() => ({ seg: [...document.querySelectorAll("#samSeg button")].map((x) => x.textContent.trim()), set: document.getElementById("shopSet").selectedOptions[0].textContent, opts: [...document.getElementById("shopSet").options].map((o) => o.value), low: document.getElementById("shopLow").textContent, empty: document.getElementById("shopList").textContent, other: ["chat", "cal", "mail"].map((n) => document.getElementById("sam-" + n).hidden) }));
    check("🗂 Sam ▸ 🧺 List (4th): 🏠 Home picked, My business to pick; Running low: ＋ Eggs; the others hidden", t0.seg[3] === "🧺 List" && /🏠 Home/.test(t0.set) && t0.opts.join() === "home,main" && /＋ Eggs/.test(t0.low) && t0.other.every(Boolean) && /Nothing to buy/.test(t0.empty), t0);
    const lines = () => p.evaluate(() => [...document.querySelectorAll("#shopList .shopline")].map((d) => ({ id: d.dataset.id, t: d.textContent, done: d.classList.contains("done"), aria: d.getAttribute("aria-checked") })));
    // ＋ Eggs from "running low"
    await p.click("#shopLow button"); await p.waitForFunction(() => document.querySelectorAll("#shopList .shopline").length === 1, null, { timeout: 6000 });
    let Ls = await lines();
    check("＋ Eggs: on the list - 1 dozen, running low; the low strip empties", /Eggs/.test(Ls[0].t) && /1 dozen/.test(Ls[0].t) && /running low/.test(Ls[0].t) && !(await p.evaluate(() => document.getElementById("shopLow").textContent.trim())), Ls);
    // ＋ typed
    await p.fill("#shopName", "Milk"); await p.fill("#shopQty", "2"); await p.click("#shopAdd");
    await p.waitForFunction(() => document.querySelectorAll("#shopList .shopline").length === 2, null, { timeout: 6000 });
    await p.fill("#shopName", "Bananas"); await p.press("#shopName", "Enter");
    await p.waitForFunction(() => document.querySelectorAll("#shopList .shopline").length === 3, null, { timeout: 6000 });
    Ls = await lines();
    check("＋ typed: Milk 2 L (＋) and Bananas (Enter) after Eggs, the boxes emptied", /Milk.*2 L/.test(Ls[1].t) && /Bananas/.test(Ls[2].t) && (await p.evaluate(() => document.getElementById("shopName").value === "" && document.getElementById("shopQty").value === "")), Ls);
    // a tap = bought
    await p.click(`#shopList .shopline[data-id="${Ls[1].id}"] .nm`);
    await p.waitForFunction(() => /✓ Milk - 3 L at home now/.test(document.getElementById("samMsg").textContent), null, { timeout: 6000 });
    let pc = await (await fetch(URL_ + "/api/inv/home")).json();
    Ls = await lines();
    const ml = Ls.find((l) => /Milk/.test(l.t));
    check("a TAP on Milk = ✓ bought: struck through at the bottom (☑, aria-checked), the PC's Home Milk 1 + 2 = 3 L", ml.done && ml.aria === "true" && /☑/.test(ml.t) && Ls[Ls.length - 1].id === ml.id && pc.items.find((i) => i.id === milk.id).onHand === 3, { Ls, on: pc.items.map((i) => i.name + i.onHand) });
    await p.click(`#shopList .shopline[data-id="${ml.id}"] .nm`);
    await p.waitForFunction(() => /↺ Milk back on the list/.test(document.getElementById("samMsg").textContent), null, { timeout: 6000 });
    pc = await (await fetch(URL_ + "/api/inv/home")).json();
    check("a tap again = not bought: back on the list, the PC's Milk 1 L again", !(await lines()).find((l) => l.id === ml.id).done && pc.items.find((i) => i.id === milk.id).onHand === 1);
    await p.click(`#shopList .shopline[data-id="${ml.id}"] .nm`); await p.waitForFunction(() => /✓ Milk/.test(document.getElementById("samMsg").textContent), null, { timeout: 6000 });
    if (SHOT) await p.screenshot({ path: path.join(SHOT, "shop391.png") });
    await p.click("#shopClear"); await p.waitForFunction(() => /1 bought taken off/.test(document.getElementById("samMsg").textContent), null, { timeout: 6000 });
    Ls = await lines();
    check("🧹 clear the bought: Milk gone, Eggs + Bananas stay; the button hides", Ls.length === 2 && !Ls.some((l) => /Milk/.test(l.t)) && (await p.evaluate(() => document.getElementById("shopClear").hidden)), Ls);
    await p.click(`#shopList .shopline[data-id="${Ls[1].id}"] .rm`); await p.waitForFunction(() => document.querySelectorAll("#shopList .shopline").length === 1, null, { timeout: 6000 });
    check("✕ takes Bananas off (the tap on ✕ is not a tick)", /Eggs/.test((await lines())[0].t) && !(await lines())[0].done);
    // 🏢 My business: its own list
    await p.selectOption("#shopSet", "main"); await p.waitForFunction(() => /Nothing to buy/.test(document.getElementById("shopList").textContent), null, { timeout: 6000 });
    check("🏢 My business: its own list (Home's Eggs not in it), the pick kept for next time", (await p.evaluate(() => localStorage.getItem("bg.shop.set"))) === "main");
    pc = await (await fetch(URL_ + "/api/inv/home")).json();
    check("the PC's Home list = Eggs, and the log has buy + nothing else from the phone (the taken-back buy is gone)", pc.list.length === 1 && pc.list[0].item === eggs.id && pc.moves.filter((m) => m.why === "buy").length === 1, { list: pc.list, moves: pc.moves.map((m) => m.why) });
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
