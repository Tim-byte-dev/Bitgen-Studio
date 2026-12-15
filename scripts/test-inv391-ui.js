#!/usr/bin/env node
/* bitGen Studio 3.391.0 in a REAL browser: 📒 Accounts ▸ 📦 Inventory + 🧺 Shopping (ext/acctdock/acctinv.js, lib/inventory.js).
 * Everything CLICKED as Tim would: ＋ New item (Milk, reorder at 1) -> − used one -> it is low -> on the 🧺 list by itself; ＋ typed
 * lines (Enter and ＋ Add); ☐ tick = bought (on hand goes up), ☑ again = taken back; 🧹 clear; the 🏢 My business picker (cost / price
 * columns, never Home's); 📋 Stocktake. Tim (15 Dec): "could we also add a shopping list? ... keep an inventory of what we have, what we
 * buy, what we need to buy ... all tabs in accounts docker". Home + My business inventories are put back as they were afterwards.
 *   SHOT=/tmp  writes inv391-inventory.png + inv391-shopping.png */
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
const FILES = [path.join(ROOT, "home", "inventory.json"), path.join(ROOT, "accounting", "main", "inventory.json")];
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here (npm i -g playwright)"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const kept = FILES.map((f) => (fs.existsSync(f) ? fs.readFileSync(f) : null));
  FILES.forEach((f) => { try { fs.unlinkSync(f); } catch (e) { /* none */ } });
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1050 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const ev = (f, a) => p.evaluate(f, a);
  const paper = () => ev(() => document.getElementById("acPaper").innerText);
  const msg = () => ev(() => document.getElementById("acMsg").textContent);
  const rowOf = (name) => ev((n) => { const r = [...document.querySelectorAll("#acPaper tr[data-invitem], #acPaper tr[data-invline]")].find((x) => x.querySelector("td.p") && x.querySelector("td.p").textContent.trim().startsWith(n)); return r ? { text: r.innerText.replace(/\s+/g, " "), cls: r.className, id: r.dataset.invitem || r.dataset.invline } : null; }, name);
  const tab = async (t) => { await p.click(`#acTabs button[data-tab="${t}"]`); await p.waitForFunction((x) => document.querySelector(`#acTabs button[data-tab="${x}"].on`) && document.querySelector(x === "shop" ? "#acPaper #invAddName" : "#acPaper #invNew"), t, { timeout: 8000 }); };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Accounts && window.H3AcctInv && document.getElementById("acctdock"), null, { timeout: 60000 });
    await ev(() => { document.querySelectorAll(".h3fp.dfm-float, #promptdock").forEach((d) => { d.style.display = "none"; }); });
    await p.waitForTimeout(3400); await ev(() => { if (H3Layouts.isOff({ kind: "dock", id: "acctdock" })) H3Layouts.set({ kind: "dock", id: "acctdock" }, false); }); await p.waitForTimeout(300);
    await ev(() => { const d = document.getElementById("acctdock"); if (d.classList.contains("dockgone")) document.getElementById("tX_acctdock").click(); }); await p.waitForTimeout(500);
    await ev(() => { localStorage.setItem("h3.acct.invSet", "home"); H3AcctInv.state().set = "home"; const d = document.getElementById("acctdock"); d.style.cssText += ";position:fixed;left:10px;top:40px;width:1600px;height:960px;z-index:9999"; });
    const tabs = await ev(() => [...document.querySelectorAll("#acTabs button")].map((x) => x.textContent));
    check("📒 Accounts has the 🧺 Shopping and 📦 Inventory tabs (last, after Accounts)", tabs.slice(-3).join("|") === "Accounts|🧺 Shopping|📦 Inventory", tabs);

    // 📦 Inventory - the picker, an empty Home
    await tab("inv");
    const chips = await ev(() => [...document.querySelectorAll("#acPaper [data-invset]")].map((x) => x.textContent.trim() + (x.classList.contains("on") ? "*" : "")));
    check("its own picker: 🏠 Home (picked) · 🏢 My business - not the books' business list", chips[0] === "🏠 Home*" && chips[1].startsWith("🏢 My business"), chips);
    check("an empty Home says how to start", /No items yet/.test(await paper()));
    // ＋ New item
    await p.click("#invNew"); await p.waitForSelector("#invfName");
    const bizCols = await ev(() => !!document.getElementById("invfCost"));
    check("Home's item box has no cost / price (Home never touches the books)", !bizCols);
    await p.fill("#invfName", "Milk"); await p.selectOption("#invfUnit", "L"); await p.fill("#invfCat", "dairy"); await p.fill("#invfOn", "2"); await p.fill("#invfAt", "1"); await p.fill("#invfQty", "2"); await p.check("#invfLike");
    await p.click("#acDlgOk"); await p.waitForFunction(() => !document.getElementById("acDlg").open, null, { timeout: 6000 });
    await p.waitForFunction(() => document.querySelector("#acPaper tr[data-invitem]"), null, { timeout: 6000 });
    let r = await rowOf("Milk");
    check("＋ New item: Milk 2 L, reorder at 1 L, ♥ - not low", r && /2 L/.test(r.text) && /1 L/.test(r.text) && r.text.includes("♥") && !/low/.test(r.text), r);
    // − used one -> low -> on the list by itself
    await p.click(`#acPaper [data-invuse="${r.id}"]`); await p.waitForFunction(() => /on the shopping list/.test(document.getElementById("acMsg").textContent), null, { timeout: 6000 });
    r = await rowOf("Milk");
    check("− used one: 1 L left = its reorder level -> flagged low + 🧺 (on the list by itself)", r && /\blow\b/i.test(r.text) && r.text.includes("🧺") && /invlowrow/.test(r.cls), { r, m: await msg() });
    await p.click('#acPaper [data-invfilter="low"]'); await p.waitForTimeout(400);
    check("the Low filter shows it", (await ev(() => document.querySelectorAll("#acPaper tr[data-invitem]").length)) === 1 && /Low \(1\)/.test(await paper()));

    // 🧺 Shopping
    await tab("shop");
    r = await rowOf("Milk");
    check("🧺 Shopping: Milk is there - 2 L (its 'buy how many'), tagged running low", r && /2 L/.test(r.text) && /running low/.test(r.text), r);
    await p.fill("#invAddName", "Bread"); await p.press("#invAddName", "Enter");
    await p.waitForFunction(() => /Bread on the list/.test(document.getElementById("acMsg").textContent), null, { timeout: 6000 });
    await p.fill("#invAddName", "Coffee beans"); await p.fill("#invAddQty", "2"); await p.click("#invAddBtn");
    await p.waitForFunction(() => /Coffee beans on the list/.test(document.getElementById("acMsg").textContent), null, { timeout: 6000 });
    const rb = await rowOf("Bread"), rc = await rowOf("Coffee beans");
    check("＋ typed lines: Bread (Enter, 1, free text ·) and Coffee beans ×2 (＋ Add)", rb && /\b1\b/.test(rb.text) && rb.text.includes("·") && rc && /\b2\b/.test(rc.text), { rb, rc });
    await p.fill("#invAddName", "bread"); await p.fill("#invAddQty", "1"); await p.press("#invAddName", "Enter");
    await p.waitForFunction(() => /was on the list already - now 2/.test(document.getElementById("acMsg").textContent), null, { timeout: 6000 });
    check("the same thing again (any case) adds to its line instead of a second one", (await ev(() => [...document.querySelectorAll("#acPaper tr[data-invline] td.p")].filter((t) => /^bread/i.test(t.textContent.trim())).length)) === 1);
    // ☐ tick = bought
    r = await rowOf("Milk");
    await p.click(`#acPaper [data-invtick="${r.id}"]`); await p.waitForFunction(() => /Milk bought - 3 L on hand now/.test(document.getElementById("acMsg").textContent), null, { timeout: 6000 });
    r = await rowOf("Milk");
    check("☐ tick Milk = bought: 1 + 2 = 3 L on hand, the line struck through below", r && /invdone/.test(r.cls) && (await ev(() => document.querySelector("#acPaper tr.invdone td.p").textContent.startsWith("Milk"))), { r, m: await msg() });
    await p.click(`#acPaper [data-invtick="${r.id}"]`); await p.waitForFunction(() => /Milk back on the list - 1 L on hand/.test(document.getElementById("acMsg").textContent), null, { timeout: 6000 });
    check("☑ again = not bought: taken back to 1 L", !/invdone/.test((await rowOf("Milk")).cls), await msg());
    await p.click(`#acPaper [data-invtick="${r.id}"]`); await p.waitForFunction(() => /Milk bought/.test(document.getElementById("acMsg").textContent), null, { timeout: 6000 });
    await p.click("#acPaper [data-invclear]"); await p.waitForFunction(() => /1 bought taken off the list/.test(document.getElementById("acMsg").textContent), null, { timeout: 6000 });
    check("🧹 clear the bought: Milk gone, Bread + Coffee beans stay", !(await rowOf("Milk")) && !!(await rowOf("Bread")) && !!(await rowOf("Coffee beans")));
    const rx = await rowOf("Coffee beans");
    await p.click(`#acPaper [data-invrm="${rx.id}"]`); await p.waitForFunction(() => !/Coffee beans/.test(document.getElementById("acPaper").textContent), null, { timeout: 6000 });
    check("✕ takes a line off", !(await rowOf("Coffee beans")));
    if (SHOT) await p.screenshot({ path: path.join(SHOT, "inv391-shopping.png") });

    // 🏢 My business - its own list, cost / price
    await p.click('#acPaper [data-invset="main"]'); await p.waitForFunction(() => document.querySelector('#acPaper [data-invset="main"].on'), null, { timeout: 6000 });
    check("🏢 My business has its own list (Home's Bread is not in it)", !(await rowOf("Bread")) && /The list is empty/.test(await paper()));
    await tab("inv");
    await p.click("#invNew"); await p.waitForSelector("#invfCost");
    await p.fill("#invfName", "Printer paper"); await p.selectOption("#invfUnit", "box"); await p.fill("#invfOn", "4"); await p.fill("#invfSku", "PP-A4"); await p.fill("#invfCost", "8.50"); await p.fill("#invfPrice", "12"); await p.uncheck("#invfBooks");   // 3.396.0: not 📒 stock in the books here (test-stock396-ui does that)
    await p.click("#acDlgOk"); await p.waitForFunction(() => !document.getElementById("acDlg").open, null, { timeout: 6000 });
    await p.waitForFunction(() => document.querySelector("#acPaper tr[data-invitem]"), null, { timeout: 6000 });
    r = await rowOf("Printer paper");
    const hd = await ev(() => [...document.querySelectorAll("#acPaper table.invitems th")].map((t) => t.textContent));
    check("a business item: cost $8.50, price $12.00, SKU, 4 box - Cost / Price columns", r && /\$8\.50/.test(r.text) && /\$12\.00/.test(r.text) && /PP-A4/.test(r.text) && /4 box/.test(r.text) && hd.includes("Cost") && hd.includes("Price"), { r, hd });
    // back to Home: 📋 Stocktake
    await p.click('#acPaper [data-invset="home"]'); await p.waitForFunction(() => document.querySelector('#acPaper [data-invset="home"].on'), null, { timeout: 6000 });
    await p.click('#acPaper [data-invfilter="all"]'); await p.waitForTimeout(300);
    await p.click("#invTake"); await p.waitForSelector("#acPaper [data-invcount]");
    const mid = (await rowOf("Milk")).id;
    await p.fill(`#acPaper [data-invcount="${mid}"]`, "5"); await p.click("#invTakeSave");
    await p.waitForFunction(() => /counted - 1 changed/.test(document.getElementById("acMsg").textContent), null, { timeout: 6000 });
    r = await rowOf("Milk");
    check("📋 Stocktake: Milk counted 5 L - no longer low", r && /5 L/.test(r.text) && !/\blow\b/i.test(r.text), r);
    check("🕘 Lately: counted (5), bought from the list, used", /counted \(5\)/.test(await paper()) && /bought from the list/.test(await paper()) && /used/.test(await paper()));
    const api = await ev(() => fetch("/api/inv/home").then((x) => x.json()));
    const milk = api.items.find((i) => i.name === "Milk");
    check("the server agrees: Home Milk 5 L, liked, moves count/buy/use/count; nothing for Home in any books", milk && milk.onHand === 5 && milk.liked && api.moves.map((m) => m.why).join() === "count,buy,use,count" && !fs.existsSync(path.join(ROOT, "accounting", "home")), { milk, moves: api.moves.map((m) => m.why) });
    if (SHOT) await p.screenshot({ path: path.join(SHOT, "inv391-inventory.png") });
    check("no page errors", !errs.length, errs);
  } catch (e) { let m = ""; try { m = await msg(); } catch (er) { /* gone */ } check("the run finished (" + e.message.split("\n")[0] + ")", false, { msg: m, stack: e.stack.split("\n").find((l) => l.includes("test-inv391")) }); }
  finally {
    await b.close();
    FILES.forEach((f, i) => { try { if (kept[i]) fs.writeFileSync(f, kept[i]); else fs.unlinkSync(f); } catch (e) { /* none */ } });
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
