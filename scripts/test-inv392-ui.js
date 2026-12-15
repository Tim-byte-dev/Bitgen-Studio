#!/usr/bin/env node
/* bitGen Studio 3.392.0 in a REAL browser: 📒 Accounts ▸ 🧺 Shopping with STORE + PRICE (ext/acctdock/acctinv.js, lib/inventory.js).
 * Tim (15 Dec, verbatim): "add to the shopping list store name and price to look for(advertised price or last purchased price), can sam look
 * through woolworths and coles to find specials of the things i usually buy?"  Clicked as Tim would: ＋ with a store and a price -> grouped
 * under 🏪 the store, 🏷 advertised; ≈ the total; ✎ a line (new price); 🔍 C opens Coles' own search for it (a popup - answered here, never
 * fetched by bitGen); ✓ bought -> 📦 Last paid; the next line for it starts with "last $…" at that store. Home is put back afterwards.
 *   SHOT=/tmp  writes inv392-shopping.png */
"use strict";
const path = require("path"), fs = require("fs");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const SHOT = process.env.SHOT || "";
const ROOT = path.join(__dirname, "..");
const FILES = [path.join(ROOT, "home", "inventory.json")];
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here (npm i -g playwright)"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const kept = FILES.map((f) => (fs.existsSync(f) ? fs.readFileSync(f) : null));
  FILES.forEach((f) => { try { fs.unlinkSync(f); } catch (e) { /* none */ } });
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1700, height: 1050 } }), p = await ctx.newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const fetched = []; await ctx.route(/woolworths\.com\.au|coles\.com\.au|grocerize\.com\.au/, (rt) => { fetched.push(rt.request().url()); rt.fulfill({ status: 200, contentType: "text/html", body: "<title>store</title>" }); });
  const ev = (f, a) => p.evaluate(f, a);
  const msgIs = (re) => p.waitForFunction((s) => new RegExp(s).test(document.getElementById("acMsg").textContent), re.source, { timeout: 6000 });
  const rowOf = (name) => ev((n) => { const r = [...document.querySelectorAll("#acPaper tr[data-invitem], #acPaper tr[data-invline]")].find((x) => x.querySelector("td.p") && x.querySelector("td.p").textContent.trim().startsWith(n)); return r ? { text: r.innerText.replace(/\s+/g, " "), id: r.dataset.invitem || r.dataset.invline, price: (r.querySelector("td.invprice") || {}).textContent, kind: (r.querySelector("td.invprice") || { className: "" }).className } : null; }, name);
  const tab = async (t) => { await p.click(`#acTabs button[data-tab="${t}"]`); await p.waitForFunction((x) => document.querySelector(`#acTabs button[data-tab="${x}"].on`) && document.querySelector(x === "shop" ? "#acPaper #invAddName" : "#acPaper #invNew"), t, { timeout: 8000 }); };
  const add = async (name, qty, store, price) => { await p.fill("#invAddName", name); await p.fill("#invAddQty", qty); await p.fill("#invAddStore", store); await p.fill("#invAddPrice", price); await p.click("#invAddBtn"); await msgIs(new RegExp(name + " on the list")); };
  const d = new Date(), dm = String(d.getDate()).padStart(2, "0") + "/" + String(d.getMonth() + 1).padStart(2, "0");
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Accounts && window.H3AcctInv && document.getElementById("acctdock"), null, { timeout: 60000 });
    await ev(() => { document.querySelectorAll(".h3fp.dfm-float, #promptdock").forEach((x) => { x.style.display = "none"; }); });
    await p.waitForTimeout(3400); await ev(() => { if (H3Layouts.isOff({ kind: "dock", id: "acctdock" })) H3Layouts.set({ kind: "dock", id: "acctdock" }, false); }); await p.waitForTimeout(300);
    await ev(() => { const x = document.getElementById("acctdock"); if (x.classList.contains("dockgone")) document.getElementById("tX_acctdock").click(); }); await p.waitForTimeout(500);
    await ev(() => { localStorage.setItem("h3.acct.invSet", "home"); H3AcctInv.state().set = "home"; const x = document.getElementById("acctdock"); x.style.cssText += ";position:fixed;left:10px;top:40px;width:1600px;height:960px;z-index:9999"; });
    // an item you keep, bought at Woolworths
    await tab("inv");
    await p.click("#invNew"); await p.waitForSelector("#invfName");
    await p.fill("#invfName", "Milk"); await p.selectOption("#invfUnit", "L"); await p.fill("#invfOn", "2"); await p.fill("#invfAt", "1"); await p.fill("#invfQty", "2"); await p.fill("#invfSup", "Woolworths");
    await p.click("#acDlgOk"); await p.waitForFunction(() => !document.getElementById("acDlg").open, null, { timeout: 6000 });
    await p.waitForFunction(() => document.querySelector("#acPaper tr[data-invitem]"), null, { timeout: 6000 });
    await p.click(`#acPaper [data-invuse="${(await rowOf("Milk")).id}"]`); await msgIs(/on the shopping list/);
    // 🧺 store + price
    await tab("shop");
    const bar = await ev(() => ({ st: document.getElementById("invAddStore").getAttribute("list"), opts: [...document.querySelectorAll("#invStores option")].map((o) => o.value) }));
    check("＋ has a Store box (suggesting your shops first - Woolworths from Milk - then Coles, Aldi, IGA …) and a $ price box", bar.st === "invStores" && bar.opts[0] === "Woolworths" && ["Coles", "Aldi", "IGA"].every((x) => bar.opts.includes(x)) && !!(await p.$("#invAddPrice")), bar);
    let r = await rowOf("Milk");
    check("Milk went on the list low, at its usual shop (Woolworths), no price yet", r && r.price === "" && /🏪 Woolworths/.test(await ev(() => document.getElementById("acPaper").innerText)), r);
    await add("Bread", "2", "IGA", "4.20");
    await add("Coffee beans", "1", "Coles", "12.50");
    await p.fill("#invAddName", "Tea"); await p.press("#invAddName", "Enter"); await msgIs(/Tea on the list/);
    const heads = await ev(() => [...document.querySelectorAll("#acPaper tr.invstore")].map((x) => x.textContent.trim()));
    check("the lines are grouped under their store: 🏪 Woolworths, 🏪 IGA, 🏪 Coles, then 🏪 Any shop", heads.join("|") === "🏪 Woolworths|🏪 IGA|🏪 Coles|🏪 Any shop", heads);
    r = await rowOf("Bread");
    check("a typed price is the ADVERTISED one to look for: Bread $4.20 🏷 (red)", r && r.price === "$4.20 🏷" && / ad$/.test(r.kind), r);
    const est = await ev(() => (document.querySelector("#acPaper .invest") || {}).textContent);
    check("≈ the total at the prices to look for: 2 × $4.20 + $12.50 = $20.90 for 2 of the 4", /≈ \$20\.90 for 2 of the 4 to buy/.test(est), est);
    // 🔍
    r = await rowOf("Coffee beans");
    const links = await ev((id) => [...document.querySelectorAll(`#acPaper tr[data-invline="${id}"] a.invfind`)].map((a) => ({ t: a.textContent, href: a.href, target: a.target, rel: a.rel })), r.id);
    check("🔍 G, 🔍 W and 🔍 C on each line: Grocerize (both stores side by side - 3.392.1), Woolworths' / Coles' own search for it, opening in your browser", links.length === 3 && links[0].t === "🔍 G" && links[0].href === "https://www.grocerize.com.au/browse?s=Coffee%20beans"
      && links[1].t === "🔍 W" && links[1].href === "https://www.woolworths.com.au/shop/search/products?searchTerm=Coffee%20beans"
      && links[2].href === "https://www.coles.com.au/search/products?q=Coffee%20beans" && links.every((x) => x.target === "_blank" && /noopener/.test(x.rel)), links);
    const before = fetched.length;
    const [pop] = await Promise.all([ctx.waitForEvent("page", { timeout: 8000 }), p.click(`#acPaper tr[data-invline="${r.id}"] a[data-invfind="Coles"]`)]);
    await pop.waitForLoadState("domcontentloaded").catch(() => {});
    check("a click on 🔍 C opens Coles' search for Coffee beans in a new window (here answered by the test - the studio never fetched it)", pop.url() === "https://www.coles.com.au/search/products?q=Coffee%20beans" && fetched.length === before + 1, { url: pop.url(), fetched });
    await pop.close();
    // ✎
    r = await rowOf("Bread");
    await p.click(`#acPaper [data-invedit-line="${r.id}"]`); await p.waitForSelector("#invlPrice");
    const dv = await ev(() => ({ q: document.getElementById("invlQty").value, s: document.getElementById("invlStore").value, pr: document.getElementById("invlPrice").value }));
    check("✎ a line: how many 2, store IGA, price 4.20", dv.q === "2" && dv.s === "IGA" && dv.pr === "4.20", dv);
    await p.fill("#invlPrice", "3.90"); await p.click("#acDlgOk"); await p.waitForFunction(() => !document.getElementById("acDlg").open, null, { timeout: 6000 });
    await p.waitForFunction(() => /\$3\.90 🏷/.test(document.getElementById("acPaper").innerText), null, { timeout: 6000 });
    check("…💾: Bread now $3.90 🏷; the total follows ($20.30)", (await rowOf("Bread")).price === "$3.90 🏷" && /≈ \$20\.30/.test(await ev(() => document.querySelector("#acPaper .invest").textContent)));
    // ✓ bought Milk at a price -> last paid
    r = await rowOf("Milk");
    await p.click(`#acPaper [data-invedit-line="${r.id}"]`); await p.waitForSelector("#invlPrice"); await p.fill("#invlPrice", "3.10");
    await p.click("#acDlgOk"); await p.waitForFunction(() => !document.getElementById("acDlg").open, null, { timeout: 6000 });
    await p.waitForFunction(() => /\$3\.10\/L 🏷/.test(document.getElementById("acPaper").innerText), null, { timeout: 6000 });
    if (SHOT) await p.screenshot({ path: path.join(SHOT, "inv392-shopping.png") });
    r = await rowOf("Milk");
    await p.click(`#acPaper [data-invtick="${r.id}"]`); await msgIs(/Milk bought/);
    await tab("inv");
    r = await rowOf("Milk");
    check("✓ bought -> 📦 Inventory ▸ Last paid: $3.10/L · Woolworths · today", r && r.text.includes("$3.10/L · Woolworths · " + dm), r);
    await tab("shop");
    await p.click("#acPaper [data-invclear]"); await msgIs(/bought taken off/);
    await p.fill("#invAddName", "milk"); await p.press("#invAddName", "Enter"); await msgIs(/Milk on the list/);
    r = await rowOf("Milk");
    check("the next line for Milk starts at Woolworths with \"last $3.10/L\" (grey - what you paid, not an ad)", r && r.price === "last $3.10/L" && / last$/.test(r.kind), r);
    const api = await ev(() => fetch("/api/inv/home").then((x) => x.json()));
    const buy = api.moves.find((m) => m.why === "buy");
    check("the server: the buy kept Woolworths + 310 c; Milk's lastPrice 310 / lastStore Woolworths", buy && buy.store === "Woolworths" && buy.price === 310 && api.items.find((i) => i.name === "Milk").lastPrice === 310, { buy });
    check("no page errors", !errs.length, errs);
  } catch (e) { let m = ""; try { m = await ev(() => document.getElementById("acMsg").textContent); } catch (er) { /* gone */ } check("the run finished (" + e.message.split("\n")[0] + ")", false, { msg: m, at: (e.stack.split("\n").find((x) => x.includes("test-inv392")) || "").trim() }); }
  finally {
    await b.close();
    FILES.forEach((f, i) => { try { if (kept[i]) fs.writeFileSync(f, kept[i]); else fs.unlinkSync(f); } catch (e) { /* none */ } });
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
