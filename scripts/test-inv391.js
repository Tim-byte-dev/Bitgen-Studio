#!/usr/bin/env node
/* bitGen Studio 3.391.0 units: 📦 THE INVENTORY + 🧺 THE SHOPPING LIST (lib/inventory.js, routes/inventory.js, ext/acctdock/acctinv.js,
 * mobile/www/lib/shop.js) - claude/PROPOSAL-INVENTORY.md release 1. Tim (15 Dec, verbatim): "could we also add a shopping list? have sam
 * suggest things that i need or like, or things that i am running out off - keep an inventory of what we have, what we buy, what we need
 * to buy ... all tabs in accounts docker". Home + each business kept separate; Home never touches any books. */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
const I = require(path.join(ROOT, "lib", "inventory.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const throws = (fn, re) => { try { fn(); return false; } catch (e) { return re.test(e.message) && e.status === 400; } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const T = new Date(2026, 11, 15, 7, 5);   // 7:05 am local - a local day, never UTC's
const at = (h) => ({ now: new Date(2026, 11, 15, h, 0) });

// ---- pure
check("qty / centsOf: 1.5, \"2,000\", 0.3333 -> 0.333, \"\" -> null, nonsense NaN; $12.50 -> 1250", I.qty("1.5") === 1.5 && I.qty("2,000") === 2000 && I.qty(0.3333) === 0.333 && I.qty("") === null && Number.isNaN(I.qty("abc"))
  && I.centsOf("$12.50") === 1250 && I.centsOf("1,200") === 120000 && I.centsOf("") === null && Number.isNaN(I.centsOf("x")));
check("the day of a move is the LOCAL day (7:05 am on the 15th is the 15th)", I.ymd(T) === "2026-12-15");
check("sets: \"home\" (also empty), a business id; a path or nonsense refused", I.setOf("") === "home" && I.setOf("main") === "main" && I.setOf("k3x9z1") === "k3x9z1" && throws(() => I.setOf("../x"), /which inventory/));
let S = I.blank();
let r = I.saveItem(S, { name: "Milk", unit: "L", onHand: 3, reorderAt: 1, reorderQty: 2, liked: true, cost: "9.99", category: "dairy" }, "home", { now: T });
const milk = r.item;
check("a new Home item: 3 L kept as a 📋 count (the log is whole), ♥, never a cost / price / tracked (Home is not a business)", milk.onHand === 3 && S.moves.length === 1 && S.moves[0].why === "count" && S.moves[0].counted === 3 && S.moves[0].date === "2026-12-15"
  && milk.liked && !("cost" in milk) && !("tracked" in milk) && !r.listed, { milk, moves: S.moves });
check("names are one per set, any case; no name refused; a negative level refused", throws(() => I.saveItem(S, { name: " milk " }, "home", { now: T }), /already in your inventory/) && throws(() => I.saveItem(S, { name: "" }, "home", { now: T }), /name/) && throws(() => I.saveItem(S, { name: "X", reorderAt: -1 }, "home", { now: T }), /reorder at/));
r = I.move(S, { item: milk.id, qty: 1, why: "use" }, "home", at(8));
check("− used 1: 2 L, not low yet, nothing listed", milk.onHand === 2 && !r.listed && S.list.length === 0);
r = I.move(S, { item: milk.id, qty: 1, why: "use" }, "home", at(9));
check("used 1 more: 1 L = its reorder level -> on the list ONCE (2 L, why low, by tim)", milk.onHand === 1 && r.listed && r.listed.why === "low" && r.listed.qty === 2 && r.listed.unit === "L" && S.list.length === 1, r.listed);
I.move(S, { item: milk.id, qty: 0.5, why: "use" }, "home", at(10));
check("using more while it is low does not list it twice", S.list.length === 1 && milk.onHand === 0.5);
r = I.move(S, { item: milk.id, qty: 5, why: "use" }, "home", at(11));
check("Home: using more than there is takes the last of it (0, never below)", milk.onHand === 0 && r.move.qty === -0.5);
const lid = S.list[0].id;
r = I.tick(S, lid, true, "home", at(12));
check("✓ bought: the line's 2 L comes IN as a buy (ref list:<id>)", milk.onHand === 2 && r.move.why === "buy" && r.move.qty === 2 && r.move.ref === "list:" + lid && !!S.list[0].done);
r = I.tick(S, lid, false, "home", at(13));
check("↺ not bought: the buy taken back (0 L), the line open again", milk.onHand === 0 && r.undone && !S.list[0].done && !S.moves.some((m) => m.ref === "list:" + lid));
I.tick(S, lid, true, "home", Object.assign(at(14), { qty: 3 }));
check("✓ bought with how many really bought (3)", milk.onHand === 3 && S.list[0].qty === 3);
r = I.addToList(S, { name: "Bread" }, T);
check("＋ free text: no item, 1, why added", !r.entry.item && r.entry.qty === 1 && r.entry.why === "added" && !r.merged);
r = I.addToList(S, { name: "bread", qty: 2 }, T);
check("the same thing again (any case): its quantity added to the open line", r.merged && r.entry.qty === 3 && S.list.filter((l) => !l.done).length === 1);
r = I.addToList(S, { name: "MILK" }, T);
check("＋ a name you keep links the item (its unit, its 'buy how many')", r.entry.item === milk.id && r.entry.unit === "L" && r.entry.qty === 2);
check("Tim's add vs a low / Sam add of the same: a low one leaves the line as it is", I.addToList(S, { item: milk.id, why: "low" }, T).merged && S.list.find((l) => l.item === milk.id && !l.done).qty === 2);
const bread = S.list.find((l) => l.name === "Bread");
I.saveItem(S, { name: "Bread", unit: "each", onHand: 0 }, "home", { now: T });
r = I.tick(S, bread.id, true, "home", at(15));
check("ticking a free-text line whose name you now keep links it and counts it in", r.item && r.item.name === "Bread" && r.item.onHand === 3);
r = I.move(S, { item: milk.id, qty: 4, why: "count" }, "home", at(16));
check("📋 count: qty = the difference (+1), counted 4", r.move.qty === 1 && r.move.counted === 4 && milk.onHand === 4);
check("a bad why / a zero / a gone item refused", throws(() => I.move(S, { item: milk.id, qty: 1, why: "eat" }, "home"), /why/) && throws(() => I.move(S, { item: milk.id, qty: 0, why: "use" }, "home"), /over 0/) && throws(() => I.move(S, { item: "nope", qty: 1, why: "use" }, "home"), /gone/));
r = I.saveItem(S, { id: milk.id, reorderAt: 5 }, "home", { now: T });
check("a new reorder level that makes it low puts it on the list (if it is not there)", milk.onHand === 4 && r.item.reorderAt === 5 && (r.listed !== null || S.list.some((l) => l.item === milk.id && !l.done)));
r = I.saveItem(S, { id: milk.id, name: "Full cream milk" }, "home", { now: T });
check("a rename follows onto its list lines; on hand untouched when not given", S.list.filter((l) => l.item === milk.id).every((l) => l.name === "Full cream milk") && milk.onHand === 4);
const V = I.view(S, "home");
check("the view: sorted items with low / listed, open lines first, newest moves first, counts", V.items[0].name === "Bread" && V.items[1].low && V.items[1].listed && V.list[0].done === "" && V.moves[0].why === "count" && V.counts.items === 2 && V.home && V.units.includes("kg"), V.counts);
check("removing an item: its moves go (Sam must not learn a rhythm for it), its lines stay as free text", I.removeItem(S, milk.id) && !S.moves.some((m) => m.item === milk.id) && S.list.filter((l) => l.name === "Full cream milk").every((l) => l.item === ""));

// ---- a business
let B = I.blank();
r = I.saveItem(B, { name: "Printer paper", unit: "box", onHand: 2, sku: "PP-A4", cost: "8.50", price: "$12", tracked: false }, "main", { now: T });   // 3.396.0: untracked - a tracked one moves only through the books (test-stock396)
const pp = r.item;
check("a business item: SKU, cost 850 c, price 1200 c (not in the books here)", pp.sku === "PP-A4" && pp.cost === 850 && pp.price === 1200 && pp.tracked === false);
check("a business never goes below what it has - count it if that's wrong", throws(() => I.move(B, { item: pp.id, qty: 3, why: "sell" }, "main"), /only 2 box of Printer paper - 📋 count it/) && pp.onHand === 2);
r = I.move(B, { item: pp.id, qty: 5, why: "buy", cost: "8.20" }, "main", at(9));
check("a business buy keeps its cost (cents) on the move", r.move.cost === 820 && pp.onHand === 7);
check("a stocktake: only the changed ones are counted", I.count(B, [{ item: pp.id, onHand: 7 }], "main", at(10)).length === 0 && I.count(B, [{ item: pp.id, onHand: "6.5" }], "main", at(11)).length === 1 && pp.onHand === 6.5);

// ---- the store (tmp folders), sets
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "inv391-"));
I.setDirs({ home: path.join(tmp, "home"), accounting: path.join(tmp, "accounting") });
r = I.item("home", { name: "Coffee", unit: "pack", onHand: 1, reorderAt: 1 });
check("store: Home in home/inventory.json, a new low one listed at once", fs.existsSync(path.join(tmp, "home", "inventory.json")) && r.listed && r.view.list.length === 1);
I.item("main", { name: "Toner", onHand: 1 });
check("store: a business beside its books (accounting/<biz>/inventory.json); Home never under accounting/", fs.existsSync(path.join(tmp, "accounting", "main", "inventory.json")) && !fs.existsSync(path.join(tmp, "accounting", "home")));
r = I.list("home", { do: "tick", id: r.view.list[0].id });
check("store: list tick -> 2 packs, saved", r.item.onHand === 2 && I.get("home").items[0].onHand === 2);
r = I.list("home", { do: "clear" });
check("store: clear the bought", r.cleared === 1 && I.get("home").list.length === 0);
I.moveIt("home", { item: I.get("home").items[0].id, qty: 1, why: "use" });
r = I.list("home", { do: "addLow" });
check("store: ＋ all the low ones (already listed by the use -> none twice)", I.get("home").list.length === 1 && Array.isArray(r.added));
check("store: a bad list action refused", throws(() => I.list("home", { do: "eat" }), /do: add/));
const sets = I.sets();
check("sets: 🏠 Home first, then 🏢 My business, with their counts", sets[0].id === "home" && sets[0].icon === "🏠" && sets[1].id === "main" && sets[0].items === 1 && sets[0].open === 1 && sets[1].items === 1, sets);
I.setDirs({});
fs.rmSync(tmp, { recursive: true, force: true });

// ---- the docker + the phone, pure
const A = require(path.join(ROOT, "ext", "acctdock", "acctinv.js"));
check("docker: fmtQty (2 / 1.5 kg / 3 pack), whyText, filterItems, setChips (on + counts, escaped)", A.fmtQty(2, "each") === "2" && A.fmtQty(1.5, "kg") === "1.5 kg" && A.whyText("low") === "running low" && A.whyText("added") === ""
  && A.filterItems([{ low: true }, { liked: true }, {}], "low").length === 1 && A.filterItems([{ low: true }, { liked: true }, {}], "liked").length === 1
  && /data-invset="home" class="on"[^>]*>🏠 Home · 2 to buy · <b>1 low<\/b>/.test(A.setChips([{ id: "home", name: "Home", icon: "🏠", open: 2, low: 1 }, { id: "x", name: "<b>" }], "home")) && /&lt;b&gt;/.test(A.setChips([{ id: "x", name: "<b>" }], "home")));
const P = require(path.join(ROOT, "mobile", "www", "lib", "shop.js"));
const R = P.rows({ list: [{ id: "a", name: "Milk", qty: 2, unit: "L", why: "low", item: "i1", done: "" }, { id: "b", name: "Bread", qty: 1, unit: "each", why: "added", item: "", done: "2026-12-15T01:00:00Z" }, { id: "c", name: "Tea", qty: 1, why: "sam", item: "i2", done: "" }] });
check("phone: rows - open first (in order), bought last; 2 L, running low, 🗂 Sam, free text marked", R.map((x) => x.id).join() === "a,c,b" && R[0].qty === "2 L" && R[0].why === "running low" && R[1].why === "🗂 Sam" && R[2].done && R[2].free, R);

// ---- the wiring
const IX = rd("routes", "index.js"), RT = rd("routes", "inventory.js"), DJ = rd("ext", "acctdock", "acctdock.js"), EJ = JSON.parse(rd("ext", "acctdock", "ext.json"));
check("routes: mounted from routes/index.js (never server.js), each /api/inv route there", /require\("\.\/inventory"\)\.mount\(app\)/.test(IX) && !/inventory/.test(rd("misc", "server.js"))
  && ["/api/inv/sets", "/api/inv/:set\"", "/api/inv/:set/items\"", "/api/inv/:set/items/:id", "/api/inv/:set/move", "/api/inv/:set/count", "/api/inv/:set/list\""].every((u) => RT.includes(u)));
check("docker: acctinv.js loaded last; 🧺 Shopping + 📦 Inventory views and clicks go to H3AcctInv", EJ.scripts[EJ.scripts.length - 1] === "acctinv.js" && /async shop\(\) \{ return root\.H3AcctInv/.test(DJ) && /async inv\(\) \{ return root\.H3AcctInv/.test(DJ) && /S\.tab === "shop" \|\| S\.tab === "inv"\) && root\.H3AcctInv && \(await root\.H3AcctInv\.click/.test(DJ));
const MX = rd("mobile", "www", "index.html"), SJ = rd("mobile", "www", "lib", "sam.js"), AJ = rd("mobile", "www", "app.js");
check("phone: 🧺 List is the Sam tab's 4th part (#sam-shop), lib/shop.js loaded after sam.js and before app.js; sam.js opens BGShop; app.js lends api",
  /data-p="shop">🧺 List/.test(MX) && /id="sam-shop"/.test(MX) && MX.indexOf("lib/sam.js") < MX.indexOf("lib/shop.js") && MX.indexOf("lib/shop.js") < MX.indexOf('src="app.js"')
  && /\["chat", "cal", "mail", "shop"\]/.test(SJ) && /root\.BGShop\.open\(\)/.test(SJ) && /BGShop\.mount\(\{ api: api \}\)/.test(AJ));
check("your Home inventory is never in the repo (.gitignore /home/)", /^\/home\/$/m.test(rd(".gitignore")));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
