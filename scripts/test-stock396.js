#!/usr/bin/env node
/* bitGen Studio 3.396.0 units: 📒 STOCK IN THE BOOKS (lib/inventory.js costOf / planDoc / postAdjust / valuation, lib/accounting.js
 * item lines, 5050 Cost of Goods Sold, 5150 Stock Adjustments, ↪ supplier credit) - claude/PROPOSAL-INVENTORY.md release 2a. A business's
 * tracked stock comes in on receipts / bills (Dr 1400 Stock on Hand), goes out on invoices at its moving AVERAGE cost (Dr 5050 / Cr 1400),
 * comes back on credit notes, goes back to the supplier on a supplier credit (Dr AP / Cr 1400 / Cr GST paid), and a stocktake, use or
 * write-off posts its difference (5150); the first count of an item is opening stock (Dr 1400 / Cr 3100). Home never touches the books. */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
const I = require(path.join(ROOT, "lib", "inventory.js")), A = require(path.join(ROOT, "lib", "accounting.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const throws = (fn, re) => { try { fn(); return false; } catch (e) { return re.test(e.message) && e.status === 400 ? true : (console.log("      threw: " + e.message), false); } };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "stock396-"));
I.setDirs({ home: path.join(tmp, "home"), accounting: path.join(tmp, "accounting") });
const bal = (code) => { const B = A.load("main"), r = A.trialBalance(B, "2999-12-31").rows.find((x) => x.code === code); return r ? r.dr - r.cr : 0; };
const item = (name) => I.get("main").items.find((i) => i.name === name);
const posts = (id) => A.postings(A.load("main")).filter((p) => p.src.id === id);

try {
  // ---- the chart
  const B0 = A.blank();
  check("the chart: 5050 Cost of Goods Sold + 5150 Stock Adjustments (cost of sales, no GST); 1400 Stock on Hand", ["5050", "5150"].every((c) => { const a = B0.accounts.find((x) => x.code === c); return a && a.type === "cos" && a.tax === "NT"; }) && B0.accounts.some((a) => a.code === "1400"));
  check("a ↪ supplier credit is a kind of document; 5100 / 5200 Subcontractors / 5300 Freight In all still there", !!A.KINDS.scredit && ["5100", "5200", "5300"].every((c) => B0.accounts.some((a) => a.code === c)));

  // ---- a new business item is stock in the books
  let r = I.item("main", { name: "Widget", unit: "each", cost: "10" });
  const W = r.item.id;
  check("a new business item is 📒 stock in the books (tracked), the cost typed = its opening cost", r.item.tracked === true && r.item.openCost === 1000);
  check("…no count, no journal", A.load("main").journals.length === 0);
  check("＋ bought / − sold by hand are refused for stock in the books (the receipt / invoice does it)", throws(() => I.moveIt("main", { item: W, qty: 2, why: "buy" }), /record the receipt or bill/) && throws(() => I.moveIt("main", { item: W, qty: 1, why: "sell" }), /invoice/));

  // ---- purchases
  const bill = A.saveDoc("main", { kind: "bill", date: "2026-10-05", number: "B1", party: "Supplier Pty", lines: [{ desc: "Widgets", item: W, qty: 10, amount: "110.00", account: "5000" }] });
  check("a bill line for a stock item goes to 1400 Stock on Hand with GST (whatever account was picked)", bill.lines[0].account === "1400" && bill.lines[0].tax === "GST" && bill.lines[0].gst === 1000 && bill.lines[0].qty === 10 && bill.lines[0].item === W, bill.lines[0]);
  check("…10 in, at $10 each (ex GST)", item("Widget").onHand === 10 && item("Widget").cost === 1000);
  check("…Dr 1400 $100, Dr GST paid $10, Cr AP $110", bal("1400") === 10000 && bal("2210") === 1000 && bal("2100") === -11000);
  check("a stock line without a quantity is refused", throws(() => A.saveDoc("main", { kind: "receipt", date: "2026-10-06", lines: [{ desc: "w", item: W, amount: "5" }] }), /needs how many/));
  const rec = A.saveDoc("main", { kind: "receipt", date: "2026-10-06", number: "R1", party: "Shop", lines: [{ desc: "Widgets", item: W, qty: 10, amount: "132.00" }] });
  check("a receipt: 10 more at $12 -> 20 on hand, AVERAGE cost $11", item("Widget").onHand === 20 && item("Widget").cost === 1100 && bal("1400") === 22000);

  // ---- a sale
  const inv = A.saveDoc("main", { kind: "invoice", date: "2026-10-10", party: "Customer", lines: [{ desc: "Widget", item: W, qty: 4, unit: "55.00", account: "4100" }] });
  check("an invoice line for a stock item keeps its cost of sale (4 x $11 = $44)", inv.lines[0].cogs === 4400 && inv.lines[0].amount === 22000, inv.lines[0]);
  const ip = posts(inv.id);
  check("…posts Dr 5050 Cost of Goods Sold $44 / Cr 1400 $44 beside the sale", ip.some((p) => p.account === "5050" && p.dr === 4400) && ip.some((p) => p.account === "1400" && p.cr === 4400) && ip.some((p) => p.account === "4100" && p.cr === 20000));
  check("…16 left; 1400 = $176", item("Widget").onHand === 16 && bal("1400") === 17600);
  const basA = A.bas(A.load("main"), "2026-10-01", "2026-12-31", "accrual");
  check("BAS (accrual): G1 $220 / 1A $20 - the cost of sales never touches the BAS; G11 $242 / 1B $22", basA.G1 === 220 && basA["1A"] === 20 && basA.G11 === 242 && basA["1B"] === 22, basA);
  check("selling more than is on hand is refused, nothing kept", throws(() => A.saveDoc("main", { kind: "invoice", date: "2026-10-11", party: "C", lines: [{ desc: "w", item: W, qty: 100, unit: "55" }] }), /only 16 .*Widget in stock/) && item("Widget").onHand === 16 && A.load("main").docs.length === 3);
  check("a quote with a stock line moves nothing and posts nothing", (() => { const q = A.saveDoc("main", { kind: "quote", date: "2026-10-12", party: "Q", lines: [{ desc: "w", item: W, qty: 2, unit: "55" }] }); return item("Widget").onHand === 16 && posts(q.id).length === 0 && !I.get("main").moves.some((m) => m.ref === "doc:" + q.id); })());
  const q1 = A.load("main").docs.find((d) => d.kind === "quote");
  const qi = A.quoteToInvoice("main", q1.id, "2026-10-13");
  check("quote -> invoice: the stock goes out then (2 at $11)", item("Widget").onHand === 14 && qi.lines[0].cogs === 2200);

  // ---- edit / delete a document puts the stock right
  A.saveDoc("main", Object.assign({}, A.load("main").docs.find((d) => d.id === qi.id), { lines: [{ desc: "w", item: W, qty: 3, unit: "55", account: "4100" }] }));
  check("editing an invoice 2 -> 3: one more out (13), its cost of sale $33", item("Widget").onHand === 13 && A.load("main").docs.find((d) => d.id === qi.id).lines[0].cogs === 3300);
  A.removeDoc("main", qi.id);
  check("deleting it: the 3 back (16), 1400 back to $176", item("Widget").onHand === 16 && bal("1400") === 17600 && !I.get("main").moves.some((m) => m.ref === "doc:" + qi.id));

  // ---- a customer return
  const cn = A.saveDoc("main", { kind: "credit", date: "2026-10-15", party: "Customer", forInvoice: inv.id, lines: [{ desc: "Widget back", item: W, qty: 1, unit: "55.00", account: "4100" }] });
  check("a credit note for the invoice: 1 back at what it cost then ($11) - Dr 1400 / Cr 5050", cn.lines[0].cogs === 1100 && item("Widget").onHand === 17 && posts(cn.id).some((p) => p.account === "1400" && p.dr === 1100) && posts(cn.id).some((p) => p.account === "5050" && p.cr === 1100));

  // ---- back to the supplier
  const sc = A.saveDoc("main", { kind: "scredit", date: "2026-10-20", number: "SC1", party: "Supplier Pty", lines: [{ desc: "2 faulty", item: W, qty: 2, amount: "22.00" }] });
  const sp = posts(sc.id);
  check("↪ supplier credit: Dr AP $22 / Cr 1400 $20 / Cr GST paid $2; 15 left", sp.some((p) => p.account === "2100" && p.dr === 2200) && sp.some((p) => p.account === "1400" && p.cr === 2000) && sp.some((p) => p.account === "2210" && p.cr === 200) && item("Widget").onHand === 15, sp);
  check("…open until refunded; a refund payment closes it (Dr bank / Cr AP)", A.docState(A.load("main"), A.load("main").docs.find((d) => d.id === sc.id)).status === "open"
    && (A.savePayment("main", { doc: sc.id, date: "2026-10-25", amount: "22", account: "1100" }), A.docState(A.load("main"), A.load("main").docs.find((d) => d.id === sc.id)).status === "refunded") && bal("2100") === -11000);
  const basB = A.bas(A.load("main"), "2026-10-01", "2026-12-31", "accrual");
  check("BAS (accrual): the supplier credit takes G11 down $22, 1B down $2 (and the customer credit G1 $55 / 1A $5)", basB.G11 === 220 && basB["1B"] === 20 && basB.G1 === 165 && basB["1A"] === 15, basB);
  check("returning more than is on hand to the supplier is refused", throws(() => A.saveDoc("main", { kind: "scredit", date: "2026-10-21", lines: [{ desc: "x", item: W, qty: 99, amount: "5" }] }), /only 15/));

  // ---- the valuation = the books
  let V = I.get("main").valuation;
  check("valuation: on hand x average = 1400 Stock on Hand ($167)", V && V.total === 16700 && bal("1400") === 16700 && V.rows[0].onHand === 15, { V, b: bal("1400") });

  // ---- a stocktake / use / waste
  I.countIt("main", [{ item: W, onHand: 14 }]);
  const j1 = A.load("main").journals.slice(-1)[0];
  check("📋 a stocktake one short: a journal Dr 5150 Stock Adjustments / Cr 1400 at the average ($11.13)", j1 && /Stocktake - Widget/.test(j1.memo) && j1.lines.some((l) => l.account === "5150" && l.dr === 1113) && j1.lines.some((l) => l.account === "1400" && l.cr === 1113), j1);
  I.moveIt("main", { item: W, qty: 1, why: "waste" });
  check("🗑 a write-off: another 5150 journal; 13 left", A.load("main").journals.length === 2 && /Written off/.test(A.load("main").journals[1].memo) && item("Widget").onHand === 13);
  V = I.get("main").valuation;
  check("…the valuation still = 1400", Math.abs(V.total - bal("1400")) <= 1, { V: V.total, b: bal("1400") });

  // ---- opening stock
  r = I.item("main", { name: "Gadget", unit: "each", cost: "5", onHand: 4 });
  const j2 = A.load("main").journals.slice(-1)[0];
  check("a new item counted at 4 = OPENING stock: Dr 1400 $20 / Cr 3100 Owner's Capital", /Opening stock - Gadget/.test(j2.memo) && j2.lines.some((l) => l.account === "1400" && l.dr === 2000) && j2.lines.some((l) => l.account === "3100" && l.cr === 2000), j2);
  const G = r.item.id;
  check("an untracked business item posts nothing (it is just counted)", (() => { const n = A.load("main").journals.length; I.item("main", { name: "Paper towel", onHand: 3, cost: "2", tracked: false }); return A.load("main").journals.length === n; })());

  // ---- a document whose stock is gone since
  A.saveDoc("main", { kind: "invoice", date: "2026-11-01", party: "C", lines: [{ desc: "g", item: G, qty: 4, unit: "9", account: "4100" }] });
  const gb = A.saveDoc("main", { kind: "bill", date: "2026-10-01", party: "S", lines: [{ desc: "g", item: G, qty: 2, amount: "11" }] });
  A.saveDoc("main", { kind: "invoice", date: "2026-11-02", party: "C", lines: [{ desc: "g", item: G, qty: 2, unit: "9", account: "4100" }] });
  check("deleting a bill whose stock has been sold since is refused (it would leave -2), nothing changed", throws(() => A.removeDoc("main", gb.id), /sold or used since/) && A.load("main").docs.some((d) => d.id === gb.id) && item("Gadget").onHand === 0);

  // ---- the shopping list on stock in the books
  I.list("main", { do: "add", name: "Widget", qty: 5, price: "11" });
  const ln = I.get("main").list[0];
  r = I.list("main", { do: "tick", id: ln.id });
  check("✓ ticking a business list line for stock in the books: done, NO stock (the receipt brings it in), its price kept", r.books && item("Widget").onHand === 13 && item("Widget").lastPrice === 1100 && !I.get("main").moves.some((m) => m.ref === "list:" + ln.id));

  // ---- the books balance; Home never touches them
  check("the trial balance balances", A.trialBalance(A.load("main"), "2999-12-31").balanced);
  const nj = A.load("main").journals.length;
  I.item("home", { name: "Milk", onHand: 2, cost: "3" }); I.moveIt("home", { item: I.get("home").items[0].id, qty: 1, why: "use" });
  check("🏠 Home: no tracked, no valuation, no journals", !("tracked" in I.get("home").items[0]) && I.get("home").valuation === null && A.load("main").journals.length === nj && !fs.existsSync(path.join(tmp, "accounting", "home")));

  // ---- the code
  const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
  check("misc/server.js untouched by this (routes stay in routes/)", !/inventory|stock/i.test(rd("misc", "server.js")));
} finally {
  I.setDirs({});
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(`RESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
