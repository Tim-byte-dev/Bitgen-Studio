#!/usr/bin/env node
/* bitGen Studio 3.396.0 in a REAL browser: 📒 STOCK IN THE BOOKS - 📦 Inventory ▸ ＋ New item (📒 ticked by default), then the books'
 * own dialogs CLICKED as Tim would: ＋ 📥 Bill to pay with the Item picker (the line fills: name, 1400 Stock on Hand, GST, Qty) -> the
 * stock comes in at its cost; ＋ 📤 Invoice with the item (its price fills) -> out at the average, Dr 5050 / Cr 1400; ＋ ↪ Supplier credit
 * -> back to the supplier; selling more than there is -> refused in the dialog; the Value column + total = 1400 in the trial balance.
 * claude/PROPOSAL-INVENTORY.md release 2a. My business's books + inventory are put back as they were afterwards.
 *   SHOT=/tmp  writes stock396-bill.png + stock396-inventory.png */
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
const A = require(path.join(ROOT, "lib", "accounting.js"));
const FILES = [path.join(ROOT, "accounting", "main", "books.json"), path.join(ROOT, "accounting", "main", "inventory.json")];
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here (npm i -g playwright)"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const kept = FILES.map((f) => (fs.existsSync(f) ? fs.readFileSync(f) : null));
  FILES.forEach((f) => { try { fs.unlinkSync(f); } catch (e) { /* none */ } });
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1050 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const ev = (f, a) => p.evaluate(f, a);
  const msg = () => ev(() => document.getElementById("acMsg").textContent);
  const rowOf = (name) => ev((n) => { const r = [...document.querySelectorAll("#acPaper tr[data-invitem]")].find((x) => x.querySelector("td.p").textContent.trim().startsWith(n)); return r ? { text: r.innerText.replace(/\s+/g, " "), id: r.dataset.invitem, plusOff: !!r.querySelector("button[disabled]") } : null; }, name);
  const tab = async (t) => { await p.click(`#acTabs button[data-tab="${t}"]`); await p.waitForFunction((x) => document.querySelector(`#acTabs button[data-tab="${x}"].on`) && document.querySelector(x === "inv" ? "#acPaper #invNew" : "#acPaper .acfilters"), t, { timeout: 8000 }); };
  const closed = () => p.waitForFunction(() => !document.getElementById("acDlg").open, null, { timeout: 8000 });
  const line = (k) => `#acfLines tr:nth-child(2) [data-k="${k}"]`;
  const books = () => A.load("main"), bal = (code) => { const r = A.trialBalance(books(), "2999-12-31").rows.find((x) => x.code === code); return r ? r.dr - r.cr : 0; };
  const today = new Date().toISOString().slice(0, 10);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Accounts && window.H3AcctInv && document.getElementById("acctdock"), null, { timeout: 60000 });
    await ev(() => { document.querySelectorAll(".h3fp.dfm-float, #promptdock").forEach((d) => { d.style.display = "none"; }); });
    await p.waitForTimeout(3400); await ev(() => { if (H3Layouts.isOff({ kind: "dock", id: "acctdock" })) H3Layouts.set({ kind: "dock", id: "acctdock" }, false); }); await p.waitForTimeout(300);
    await ev(() => { const d = document.getElementById("acctdock"); if (d.classList.contains("dockgone")) document.getElementById("tX_acctdock").click(); }); await p.waitForTimeout(500);
    await ev(() => { localStorage.setItem("h3.acct.invSet", "main"); H3AcctInv.state().set = "main"; const d = document.getElementById("acctdock"); d.style.cssText += ";position:fixed;left:10px;top:40px;width:1600px;height:960px;z-index:9999"; });

    // 📦 a new business item - 📒 stock in the books by default
    await tab("inv");
    await p.click("#invNew"); await p.waitForSelector("#invfBooks");
    check("a business item's box: 📒 Stock in the books, ticked for a new one; cost is ex GST", await ev(() => document.getElementById("invfBooks").checked) && /ex GST/.test(await ev(() => document.getElementById("invfCost").parentElement.textContent)));
    await p.fill("#invfName", "Widget"); await p.fill("#invfOn", "0"); await p.fill("#invfCost", "10"); await p.fill("#invfPrice", "55");
    await p.click("#acDlgOk"); await closed(); await p.waitForFunction(() => document.querySelector("#acPaper tr[data-invitem]"), null, { timeout: 6000 });
    let r = await rowOf("Widget");
    check("Widget: 📒 on its row, ＋ (bought by hand) greyed - a receipt or bill brings it in", r && r.text.includes("📒") && r.plusOff, r);

    // ＋ 📥 Bill to pay with the item picker
    await p.click("#acNewBill"); await p.waitForSelector(line("item"));
    const hd = await ev(() => [...document.querySelectorAll("#acfLines th")].map((x) => x.textContent));
    check("the bill's lines have an Item + Qty column (the business keeps stock)", hd.includes("Item") && hd.includes("Qty"), hd);
    await p.fill("#acfParty", "Supplier Pty"); await p.fill("#acfNo", "B-77");
    await p.selectOption(line("item"), { label: "📒 Widget (0)" });
    const filled = await ev(() => { const g = (k) => document.querySelector(`#acfLines tr:nth-child(2) [data-k="${k}"]`).value; return { desc: g("desc"), acc: g("account"), tax: g("tax"), qty: g("qty") }; });
    check("picking Widget fills the line: its name, 1400 Stock on Hand, GST, Qty 1", filled.desc === "Widget" && filled.acc === "1400" && filled.tax === "GST" && filled.qty === "1", filled);
    await p.fill(line("qty"), "10"); await p.fill(line("amount"), "110");
    if (SHOT) await p.screenshot({ path: path.join(SHOT, "stock396-bill.png") });
    await p.click("#acDlgOk"); await closed();
    check("saved: 1400 Stock on Hand $100, GST paid $10", bal("1400") === 10000 && bal("2210") === 1000, { s: bal("1400"), g: bal("2210"), m: await msg() });

    // ＋ 📤 Invoice with the item
    await p.click("#acNewInvoice"); await p.waitForSelector(line("item"));
    await p.fill("#acfParty", "Customer A");
    await p.selectOption(line("item"), { label: "📒 Widget (10)" });
    check("on an invoice the item's price fills the unit price ($55.00)", (await ev(() => document.querySelector('#acfLines tr:nth-child(2) [data-k="unit"]').value)) === "55.00");
    await p.fill(line("qty"), "4"); await p.click("#acDlgOk"); await closed();
    const inv = books().docs.find((d) => d.kind === "invoice");
    check("the invoice: 4 Widgets, cost of sale $40 kept on the line; Dr 5050 $40, 1400 down to $60", inv && inv.lines[0].cogs === 4000 && bal("5050") === 4000 && bal("1400") === 6000, inv && inv.lines);

    // selling more than there is
    await p.click("#acNewInvoice"); await p.waitForSelector(line("item"));
    await p.fill("#acfParty", "Customer B"); await p.selectOption(line("item"), { label: "📒 Widget (6)" }); await p.fill(line("qty"), "50");
    await p.click("#acDlgOk"); await p.waitForFunction(() => /only 6/.test(document.getElementById("acDlgE").textContent), null, { timeout: 6000 });
    check("selling 50 with 6 on hand: refused in the dialog, nothing kept", (await ev(() => document.getElementById("acDlg").open)) && books().docs.filter((d) => d.kind === "invoice").length === 1);
    await p.click("#acDlgCancel"); await closed();

    // ＋ ↪ Supplier credit
    await p.click("#acNewSCredit"); await p.waitForSelector(line("item"));
    check("＋ ↪ Supplier credit opens its own dialog", /supplier credit/i.test(await ev(() => document.getElementById("acDlgT").textContent)));
    await p.fill("#acfParty", "Supplier Pty"); await p.selectOption(line("item"), { label: "📒 Widget (6)" }); await p.fill(line("amount"), "11");
    await p.click("#acDlgOk"); await closed();
    const sc = books().docs.find((d) => d.kind === "scredit");
    check("kept: 1 back to the supplier - AP down $11, 1400 down $10 (to $50), GST paid down $1", sc && bal("2100") === -11000 + 1100 && bal("1400") === 5000 && bal("2210") === 900, { ap: bal("2100"), s: bal("1400") });
    await tab("docs"); await p.click('#acPaper [data-filter="scredit"]');
    check("Documents ▸ Supplier credits shows it (↪) with 💵 for the refund", await ev(() => { const r = [...document.querySelectorAll("#acPaper tr[data-doc]")]; return r.length === 1 && r[0].textContent.includes("↪") && !!r[0].querySelector("[data-pay]"); }));

    // the inventory again: value = the books
    await tab("inv");
    r = await rowOf("Widget");
    check("📦 Widget: 5 on hand, cost $10.00, value $50.00", r && /\b5\b/.test(r.text) && r.text.includes("$10.00") && r.text.includes("$50.00"), r);
    check("the stock total ($50.00) = 1400 Stock on Hand in the trial balance", /Stock in the books at average cost: \$50\.00/.test(await ev(() => (document.querySelector("#acPaper .invval") || {}).textContent || "")) && bal("1400") === 5000);
    check("🕘 Lately marks the moves the books made (📒)", await ev(() => [...document.querySelectorAll("#acPaper .invhist tr")].filter((x) => x.textContent.includes("📒")).length >= 3));
    if (SHOT) await p.screenshot({ path: path.join(SHOT, "stock396-inventory.png") });
    check("the trial balance balances", A.trialBalance(books(), "2999-12-31").balanced && today.length === 10);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: " + e.message); }
  finally {
    await b.close();
    FILES.forEach((f, i) => { if (kept[i]) fs.writeFileSync(f, kept[i]); else { try { fs.unlinkSync(f); } catch (e) { /* none */ } } });
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
