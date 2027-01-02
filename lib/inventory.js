// bitGen Studio — lib/inventory.js (3.391.0): 📦 WHAT WE HAVE + 🧺 WHAT WE NEED TO BUY - the inventory and the shopping list of
// your 🏠 Home and of each business (claude/PROPOSAL-INVENTORY.md, release 1).
//
// Tim (15 Dec, verbatim): "could we also add a shopping list? have sam suggest things that i need or like, or things that i am running
// out off - keep an inventory of what we have, what we buy, what we need to buy, orders, sales, returns, our returns to supplier all tabs
// in accounts docker, write an invoice, record a receipt etc?"  His answers: Home and each business KEPT SEPARATE (Home never touches any
// books); business stock moves the books (release 2 - lib/accounting.js; nothing here posts yet); Sam learns from the low levels he sets,
// how often he buys things, what he says he likes and receipt photos (releases 3 and 4 - the movements kept here are what she reads).
//
// A SET is "home" or a business id (the 📒 Accounts docker's books: "main" or a lib/businessProfiles.js id). One JSON file each:
//   home      <install>/home/inventory.json                 (env BITGEN_HOME_DIR for tests; gitignored)
//   business  <install>/accounting/<biz>/inventory.json     (beside its books.json; accounting/ is gitignored)
// {version: 1, items: [], moves: [], list: []}
//   ITEM  {id, name, unit, category, onHand, reorderAt (null = never low), reorderQty, liked, supplier, notes, created, updated}
//         + business only: sku, cost (average, cents), price (cents), tracked (stock that will move the books - release 2)
//   MOVE  {id, date (local YYYY-MM-DD), at (ISO), item, name, qty (+ in / - out), why, ref, note, cost?}
//         why: buy | use | sell | return-in | return-out | count | waste   (count: qty = the difference, onHand = what was counted)
//   LIST  {id, item ("" = free text), name, qty, unit, why: low | rhythm | liked | added | sam, note, added (ISO), done (ISO | ""), by,
//         store, price (cents EACH unit - the price to look for), priceKind: "ad" (an advertised / special price Tim typed) | "last"
//         (what he paid last time - filled in from the item)}                                                         3.392.0
// 3.392.0 (Tim: "add to the shopping list store name and price to look for (advertised price or last purchased price)"): a new line for
// an item starts with its LAST store + price (or its usual shop - item.supplier); ✓ bought keeps the line's store + price on the buy
// and as the item's lastPrice / lastStore / lastBought (un-ticking puts the old ones back). Open lines carry `find` - a search for the
// thing on Woolworths' and Coles' own sites, opened in Tim's browser by HIS click (never read by bitGen: both sites' terms forbid
// robots and Coles runs a bot check - "can sam look through woolworths and coles" is answered with these links, not a scraper).
// Rules: names are unique in a set (any case); a Home item never goes below 0 (a use of more than is there takes what is there - the
// home cupboard is never counted to the gram); a business item refuses it ("count it if that's wrong"). An item that DROPS to its
// reorder level (a use, a count, a change of the level) lands on the list once, why "low"; ✓ bought on a list line with an item is a
// "buy" of its quantity (ref list:<id>) and un-ticking it takes that buy back. Quantities to 3 decimals (1.5 kg); money in whole cents.
"use strict";
const TXN = require("./bookTxn"), fs = require("fs");
const path = require("path");

const UNITS = ["each", "pack", "kg", "g", "L", "mL", "dozen", "box", "bottle", "can", "roll", "bag"];
const WHY = { buy: 1, "return-in": 1, use: -1, sell: -1, "return-out": -1, waste: -1, count: 0 };
const LIST_WHY = ["low", "rhythm", "liked", "added", "sam"];
const STORES = ["Woolworths", "Coles", "Aldi", "IGA", "Costco", "Bunnings", "Officeworks"];   // suggestions; any name is fine
/** 3.392.0: a search for `name` on the store's own site (opened by Tim's click) */
// 3.392.1 (Tim: "what about this site? https://www.grocerize.com.au/browse?s=coles&from=woolworths-specials"): Grocerize first - one search shows
// Coles AND Woolworths side by side, specials marked. Its terms (15 Dec 2026): a personal-use licence and no copying / storing / reproducing its
// Content (database rights included) without written consent - so a LINK Tim clicks, never read by bitGen (its site refuses fetchers too).
const FIND = [["Grocerize", (q) => "https://www.grocerize.com.au/browse?s=" + encodeURIComponent(q)], ["Woolworths", (q) => "https://www.woolworths.com.au/shop/search/products?searchTerm=" + encodeURIComponent(q)],
  ["Coles", (q) => "https://www.coles.com.au/search/products?q=" + encodeURIComponent(q)]];
const findFor = (name) => FIND.map(([store, f]) => ({ store, url: f(String(name || "").trim()) }));

/* ============================== small things ============================== */
function bad(msg) { return Object.assign(new Error(msg), { status: 400 }); }
const clip = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const newId = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const pad = (n) => String(n).padStart(2, "0");
/** the LOCAL day (a buy at 7 am in Canberra is today, not yesterday's UTC) */
const ymd = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || "")) && !isNaN(Date.parse(d + "T00:00:00Z"));
const nowOf = (o) => (o && o.now instanceof Date ? o.now : o && o.now ? new Date(o.now) : new Date());
/** a quantity: a number, to 3 decimals; "" / null -> null; nonsense -> NaN */
function qty(v) {
  if (v === "" || v == null) return null;
  const n = typeof v === "number" ? v : parseFloat(String(v).replace(/,/g, ""));
  return Number.isFinite(n) ? Math.round(n * 1000) / 1000 : NaN;
}
/** dollars ("12.50", "$1,200", 12.5) -> cents; "" / null -> null */
function centsOf(v) {
  if (v === "" || v == null) return null;
  if (typeof v === "number") return Number.isFinite(v) ? Math.round(v * 100) : NaN;
  const s = String(v).replace(/[$,\s]/g, "");
  return /^\d*\.?\d+$|^\d+\.$/.test(s) ? Math.round(parseFloat(s) * 100) : NaN;
}
const same = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
const isLow = (it) => it.reorderAt != null && it.onHand <= it.reorderAt;
const fmtQ = (q, unit) => String(q) + (unit && unit !== "each" ? " " + unit : "");

/* ============================== a set ============================== */
function blank() { return { version: 1, items: [], moves: [], list: [] }; }
/** "home" or a business id (as the books take it) - anything else is refused */
function setOf(s) {
  const v = String(s == null || s === "" ? "home" : s);
  if (v === "home") return v;
  if (!/^[a-z0-9_-]{1,40}$/i.test(v)) throw bad("which inventory? 🏠 Home or a business");
  return v;
}
const itemOf = (S, id) => S.items.find((i) => i.id === id);
const byName = (S, name) => S.items.find((i) => same(i.name, name));

/** an item as kept (a new one, or `old` changed) - throws a 400 with a plain reason */
function cleanItem(S, it0, set, now) {
  const it = it0 || {}, home = set === "home", old = it.id ? itemOf(S, it.id) : null;
  if (it.id && !old) throw bad("that item is gone - refresh the list");
  const name = clip(it.name != null ? it.name : old && old.name, 80);
  if (!name) throw bad("give the item a name");
  const twin = byName(S, name); if (twin && (!old || twin.id !== old.id)) throw bad(`"${twin.name}" is already in your inventory - change that one`);
  const unit = UNITS.includes(it.unit) ? it.unit : old ? old.unit : "each";
  const num = (k, def) => { if (it[k] === undefined) return old ? old[k] : def; const q = qty(it[k]); if (Number.isNaN(q) || (q != null && q < 0)) throw bad(`${k === "onHand" ? "on hand" : k === "reorderAt" ? "reorder at" : "reorder quantity"} is a number, 0 or more`); return q; };
  const onHand = num("onHand", 0), reorderAt = num("reorderAt", null), reorderQty = num("reorderQty", null);
  const t = now.toISOString();
  const out = { id: old ? old.id : newId("i"), name, unit, category: clip(it.category != null ? it.category : old && old.category, 40),
    onHand: onHand == null ? 0 : onHand, reorderAt, reorderQty: reorderQty || null, liked: it.liked === undefined ? !!(old && old.liked) : !!it.liked,
    supplier: clip(it.supplier != null ? it.supplier : old && old.supplier, 80), notes: clip(it.notes != null ? it.notes : old && old.notes, 300),
    // 3.392.0: what was paid last and where (set by ✓ bought on the list - never typed in the item box)
    lastPrice: old && old.lastPrice != null ? old.lastPrice : null, lastStore: (old && old.lastStore) || "", lastBought: (old && old.lastBought) || "",
    created: old ? old.created : t, updated: t };
  if (!home) {
    const money = (k) => { if (it[k] === undefined) return old ? old[k] : null; const c = centsOf(it[k]); if (Number.isNaN(c) || (c != null && c < 0)) throw bad(`the ${k} is an amount in dollars`); return c; };
    Object.assign(out, { sku: clip(it.sku != null ? it.sku : old && old.sku, 40), cost: money("cost"), price: money("price"), tracked: it.tracked === undefined ? (old ? !!old.tracked : true) : !!it.tracked });   // 3.396.0: a NEW business item is stock in the books unless unticked
    // 3.396.0: the cost typed in the box = the opening cost (where the average starts before any purchase); the average itself is worked out
    out.openCost = it.cost !== undefined ? out.cost : old ? (old.openCost != null ? old.openCost : old.cost) : out.cost;
  }
  return out;
}

/** a line on the list (a new one) */
function cleanEntry(S, e0, now) {
  const e = e0 || {}, it = e.item ? itemOf(S, e.item) : byName(S, e.name);
  if (e.item && !it) throw bad("that item is gone - refresh the list");
  const name = it ? it.name : clip(e.name, 80);
  if (!name) throw bad("what do you need? type it first");
  const q = qty(e.qty); if (Number.isNaN(q) || (q != null && q <= 0)) throw bad("how many is a number over 0");
  const sp = storePrice(e, it);
  return Object.assign({ id: newId("l"), item: it ? it.id : "", name, qty: q != null ? q : it && it.reorderQty ? it.reorderQty : 1,
    unit: it ? it.unit : UNITS.includes(e.unit) ? e.unit : "each", why: LIST_WHY.includes(e.why) ? e.why : "added",
    note: clip(e.note, 160), added: now.toISOString(), done: "", by: e.by === "sam" ? "sam" : "tim" }, sp);
}
/** 3.392.0: a line's store + price: what was given (a typed price = "ad"), else the item's last purchase ("last"), else its usual shop */
function storePrice(e, it) {
  const given = e.price != null && e.price !== "", c = given ? centsOf(e.price) : null;
  if (Number.isNaN(c) || (c != null && c < 0)) throw bad("the price is an amount in dollars ($4.50)");
  const store = clip(e.store, 40) || (it && (it.lastStore || it.supplier)) || "";
  if (given) return { store, price: c, priceKind: e.priceKind === "last" ? "last" : "ad" };
  if (it && it.lastPrice != null && (!clip(e.store, 40) || same(e.store, it.lastStore))) return { store, price: it.lastPrice, priceKind: "last" };
  return { store, price: null, priceKind: "" };
}
/** 3.392.0: ✎ an open line - how many, the store, the price to look for (typed = advertised; "" = none), the note */
function editLine(S, id, b) {
  const e = S.list.find((l) => l.id === id); if (!e) throw bad("that line is gone - refresh the list");
  if (e.done) throw bad("it is bought already - un-tick it first");
  if (b.qty !== undefined) { const q = qty(b.qty); if (q == null || Number.isNaN(q) || q <= 0) throw bad("how many is a number over 0"); e.qty = q; }
  if (b.store !== undefined) e.store = clip(b.store, 40);
  if (b.price !== undefined) {
    if (b.price === "" || b.price == null) { e.price = null; e.priceKind = ""; }
    else { const c = centsOf(b.price); if (Number.isNaN(c) || c < 0) throw bad("the price is an amount in dollars ($4.50)"); e.priceKind = c === e.price && b.priceKind == null ? e.priceKind : b.priceKind === "last" ? "last" : "ad"; e.price = c; }
  }
  if (b.note !== undefined) e.note = clip(b.note, 160);
  return { entry: e };
}
const openFor = (S, it) => S.list.find((l) => !l.done && (l.item ? l.item === it.id : same(l.name, it.name)));

/* ============================== changes (pure: they change S and say what happened) ============================== */
/** add to the list; an open line for the same thing gets the new quantity added instead (Tim's own adds) or is left as is (low / Sam) */
function addToList(S, e0, now) {
  const e = cleanEntry(S, e0, now), it = e.item ? itemOf(S, e.item) : null;
  const open = S.list.find((l) => !l.done && (e.item ? l.item === e.item : !l.item && same(l.name, e.name)));
  if (open) {
    if (e.why === "added" && e0 && e0.qty != null && e0.qty !== "") open.qty = Math.round((open.qty + e.qty) * 1000) / 1000;
    if (e0 && clip(e0.store, 40)) open.store = e.store;                                      // 3.392.0: a store / price typed again wins
    if (e0 && e0.price != null && e0.price !== "") { open.price = e.price; open.priceKind = e.priceKind; }
    return { entry: open, merged: true };
  }
  if (it && !e.item) e.item = it.id;
  S.list.push(e);
  return { entry: e, merged: false };
}
/** an item that has just DROPPED to its reorder level -> on the list once (why low); returns the line or null */
function lowCheck(S, it, wasLow, now) {
  if (wasLow || !isLow(it) || openFor(S, it)) return null;
  return addToList(S, { item: it.id, qty: it.reorderQty || null, why: "low" }, now).entry;
}
/** a movement - in (buy, return-in), out (use, sell, return-out, waste) or count (qty = what was counted) */
function move(S, m0, set, opt) {
  const m = m0 || {}, now = nowOf(opt), it = itemOf(S, m.item);
  if (!it) throw bad("that item is gone - refresh the list");
  if (!(m.why in WHY)) throw bad("why: buy, use, sell, return-in, return-out, count or waste");
  // 3.396.0: 📒 stock in the books comes in and goes out through the books' documents only (their moves carry ref doc:<id>)
  if (set !== "home" && it.tracked && !String(m.ref || "").startsWith("doc:")) {
    if (m.why === "buy" || m.why === "return-in") throw bad(`${it.name} is stock in the books - record the receipt or bill (📒 Documents) and it comes in`);
    if (m.why === "sell" || m.why === "return-out") throw bad(`${it.name} is stock in the books - its invoice (or supplier credit) takes it out`);
  }
  const q = qty(m.qty); if (q == null || Number.isNaN(q)) throw bad("how many is a number");
  const date = isDate(m.date) ? m.date : ymd(now);
  let d;
  if (m.why === "count") { if (q < 0) throw bad("a count is 0 or more"); d = Math.round((q - it.onHand) * 1000) / 1000; }
  else {
    if (q <= 0) throw bad("how many is a number over 0");
    d = WHY[m.why] * q;
    if (d < 0 && it.onHand + d < -1e-9) {
      if (set !== "home") throw bad(`there ${it.onHand === 1 ? "is" : "are"} only ${fmtQ(it.onHand, it.unit)} of ${it.name} - 📋 count it if that's wrong`);
      d = -it.onHand;   // home: the last of it
    }
  }
  const wasLow = isLow(it);
  it.onHand = Math.round((it.onHand + d) * 1000) / 1000; it.updated = now.toISOString();
  const mv = { id: newId("m"), date, at: now.toISOString(), item: it.id, name: it.name, qty: d, why: m.why, ref: clip(m.ref, 60), note: clip(m.note, 160) };
  if (m.why === "count") mv.counted = q;
  if (set !== "home" && m.cost != null && m.cost !== "") { const c = centsOf(m.cost); if (Number.isNaN(c) || c < 0) throw bad("the cost is an amount in dollars"); mv.cost = c; }
  S.moves.push(mv);
  return { move: mv, item: it, listed: lowCheck(S, it, wasLow, now) };
}
/** a stocktake: [{item, onHand}] -> a count for each that changed */
function count(S, counts, set, opt) {
  const out = [];
  for (const c of Array.isArray(counts) ? counts : []) {
    const it = itemOf(S, c.item); if (!it) throw bad("an item in the count is gone - refresh the list");
    const q = qty(c.onHand); if (q == null) continue;
    if (Number.isNaN(q) || q < 0) throw bad(`${it.name}: a count is a number, 0 or more`);
    if (q === it.onHand) continue;
    out.push(move(S, { item: it.id, qty: q, why: "count", date: c.date }, set, opt));
  }
  return out;
}
/** ✓ bought (done true) / ↺ not bought (done false) - a line with an item buys its quantity in (and takes it back) */
function tick(S, id, done, set, opt) {
  const now = nowOf(opt), e = S.list.find((l) => l.id === id);
  if (!e) throw bad("that line is gone - refresh the list");
  if (!!done === !!e.done) return { entry: e };
  if (done) {
    if (!e.item) { const it = byName(S, e.name); if (it) { e.item = it.id; e.unit = it.unit; } }
    const q = opt && opt.qty != null && opt.qty !== "" ? qty(opt.qty) : e.qty;
    if (Number.isNaN(q) || q <= 0) throw bad("how many did you buy?");
    e.qty = q; e.done = now.toISOString();
    if (opt && opt.price != null && opt.price !== "") { const c = centsOf(opt.price); if (Number.isNaN(c) || c < 0) throw bad("the price is an amount in dollars ($4.50)"); e.price = c; e.priceKind = "paid"; }
    if (opt && opt.store != null && clip(opt.store, 40)) e.store = clip(opt.store, 40);
    const it = e.item && itemOf(S, e.item);
    if (it && set !== "home" && it.tracked) {   // 3.396.0: stock in the books - the receipt / bill counts it in; the price is still kept
      if (e.price != null) { it.lastPrice = e.price; } if (e.store) it.lastStore = e.store; if (e.price != null || e.store) it.lastBought = ymd(now);
      return { entry: e, item: it, books: true };
    }
    if (it) {
      const r = move(S, { item: e.item, qty: q, why: "buy", ref: "list:" + e.id, cost: opt && opt.cost }, set, opt);
      // 3.392.0: the store + price go with the buy and become the item's "last" (kept on the move to put back on an un-tick)
      r.move.prevLast = { price: it.lastPrice == null ? null : it.lastPrice, store: it.lastStore || "", date: it.lastBought || "" };
      if (e.store) r.move.store = e.store;
      if (e.price != null) { r.move.price = e.price; it.lastPrice = e.price; }
      if (e.store) it.lastStore = e.store;
      if (e.price != null || e.store) it.lastBought = r.move.date;
      return { entry: e, move: r.move, item: r.item };
    }
    return { entry: e };
  }
  e.done = "";
  const mv = S.moves.find((m) => m.ref === "list:" + e.id && m.why === "buy"), it = mv && itemOf(S, mv.item);
  if (mv) {
    S.moves = S.moves.filter((m) => m !== mv);
    if (it) {
      it.onHand = Math.max(0, Math.round((it.onHand - mv.qty) * 1000) / 1000); it.updated = now.toISOString();
      if (mv.prevLast) { it.lastPrice = mv.prevLast.price; it.lastStore = mv.prevLast.store; it.lastBought = mv.prevLast.date; }   // 3.392.0
    }
  }
  if (e.priceKind === "paid") e.priceKind = "ad";
  return { entry: e, item: it || null, undone: !!mv };
}
/** save an item (new or changed); a new on-hand figure is kept as a 📋 count (the log stays whole); a reorder level that makes it low
 *  puts it on the list */
function saveItem(S, it0, set, opt) {
  const now = nowOf(opt), old = it0 && it0.id ? itemOf(S, it0.id) : null, wasLow = old ? isLow(old) : false;
  const it = cleanItem(S, it0, set, now), counted = it.onHand;
  if (old) { const before = old.name; it.onHand = old.onHand; Object.assign(old, it); if (!same(before, old.name)) for (const l of S.list) if (l.item === old.id) l.name = old.name; }
  else { it.onHand = 0; S.items.push(it); }
  const kept = old || it;
  if (counted !== kept.onHand) { const r = move(S, { item: kept.id, qty: counted, why: "count" }, set, opt); return { item: kept, listed: r.listed || (old ? null : lowCheck(S, kept, false, now)) }; }
  return { item: kept, listed: lowCheck(S, kept, wasLow, now) };
}
/** an item gone: its movements too (they would teach Sam a rhythm for something you no longer keep); its list lines stay as free text */
function removeItem(S, id, set) {
  const it = itemOf(S, id); if (!it) return false;
  if (set && set !== "home" && it.tracked && it.onHand > 0) throw bad(`there ${it.onHand === 1 ? "is" : "are"} ${fmtQ(it.onHand, it.unit)} of ${it.name} and the books carry them - 📋 count it to 0 first`);   // 3.538.0
  S.items = S.items.filter((i) => i !== it); S.moves = S.moves.filter((m) => m.item !== id);
  for (const l of S.list) if (l.item === id) l.item = "";
  return true;
}

/** what the page shows */
function view(S, set) {
  const items = S.items.slice().sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" })).map((i) => Object.assign({}, i, { low: isLow(i), listed: !!openFor(S, i) }));
  const open = S.list.filter((l) => !l.done).map((l) => Object.assign({}, l, { find: findFor(l.name) })), done = S.list.filter((l) => l.done).sort((a, b) => (a.done < b.done ? 1 : -1));
  // 3.392.0: the shops you use first (from the list and the items), then the usual ones; about what the open lines cost
  const used = []; for (const x of S.list.concat(S.items)) for (const n of [x.store, x.lastStore, x.supplier]) if (n && !used.some((u) => same(u, n))) used.push(n);
  const stores = used.concat(STORES.filter((n) => !used.some((u) => same(u, n))));
  const priced = open.filter((l) => l.price != null), estimate = { cents: priced.reduce((t, l) => t + Math.round(l.price * l.qty), 0), lines: priced.length, of: open.length };
  const lowNotListed = items.filter((i) => i.low && !i.listed).map((i) => ({ id: i.id, name: i.name, onHand: i.onHand, unit: i.unit, reorderQty: i.reorderQty }));
  return { set, home: set === "home", units: UNITS, stores, estimate, valuation: set === "home" ? null : valuation(S), items, list: open.concat(done), moves: S.moves.slice(-200).reverse(), lowNotListed,
    counts: { items: items.length, low: items.filter((i) => i.low).length, open: open.length, done: done.length } };
}

/* ============================== storage ============================== */
let DIRS = { home: "", accounting: "" };
/** tests: {home, accounting} folders ("" = the install's own) */
function setDirs(d) { DIRS = Object.assign({ home: "", accounting: "" }, d || {}); try { require("./accounting").setRoot(DIRS.accounting || null); } catch (e) { /* no books */ } }   // 3.396.0: the books follow (stock journals)
const homeDir = () => DIRS.home || process.env.BITGEN_HOME_DIR || path.join(require("./core").BASE, "home");
const acctDir = () => DIRS.accounting || require("./accounting").root();
const fileOf = (set) => (set === "home" ? path.join(homeDir(), "inventory.json") : path.join(acctDir(), set, "inventory.json"));
function load(set0) {
  const set = setOf(set0);
  const text = TXN.read(fileOf(set)); if (text == null) return blank();
  let o = null; try { o = JSON.parse(text); } catch (e) { o = null; }
  if (o && o.version === 1 && Array.isArray(o.items)) return Object.assign(blank(), o);
  throw Object.assign(new Error(`this inventory cannot be read (${fileOf(set)}). Nothing was changed.${copyOf(set)}`), { status: 500 });   // 3.538.0: never taken for an empty one
}
/** where a copy of it is: kept with the copy of the books of the same moment (lib/accounting.js backup) */
function copyOf(set) { try { const n = fs.readdirSync(path.join(path.dirname(fileOf(set)), "backups")).filter((x) => /^inventory-\d{4}-\d{2}-\d{2}\.json$/.test(x)).sort().pop(); return n ? ` A copy of ${n.slice(10, 20)} is in the backups folder beside it, with the books of the same moment: put both back together.` : ""; } catch (e) { return ""; } }
function save(set0, S) {
  const set = setOf(set0), f = fileOf(set);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  if (S.moves.length > 20000) S.moves = S.moves.slice(-20000);   // years of a household; the oldest go first
  S.list = S.list.filter((l) => !l.done).concat(S.list.filter((l) => l.done).slice(-300));
  TXN.write(f, JSON.stringify(S, null, 1));   // 3.605.0: with the books, in one (lib/bookTxn.js)
  return S;
}
/** load, change, save - fn(S, set) returns what the route answers (+ the view) */
function change(set0, fn) { return TXN.tx(() => changeIn(set0, fn)); }
function changeIn(set0, fn) { const set = setOf(set0), S = load(set), r = fn(S, set); save(set, S); return Object.assign({}, r, { view: view(S, set) }); }

/** 🏠 Home + My business + each business's details, with how many are low and on the list */
function sets() {
  let biz = [];
  try { biz = require("./businessProfiles").list().profiles.map((p) => ({ id: p.id, name: p.company || p.name || p.id })); } catch (e) { /* none */ }
  const all = [{ id: "home", name: "Home", icon: "🏠" }, { id: "main", name: "My business", icon: "🏢" }].concat(biz.filter((b) => b.id !== "home" && b.id !== "main").map((b) => Object.assign(b, { icon: "🏢" })));
  return all.map((s) => { const v = view(load(s.id), s.id); return Object.assign(s, { low: v.counts.low, open: v.counts.open, items: v.counts.items }); });
}

/* ============================== 3.396.0: 📒 stock in the books ============================== */
/** the moving average cost (cents a unit, ex GST) and on hand, from the item's moves in date order (pure) - buys / returns-in at their
 *  unitCost change it, sells / uses / waste go out at it, a return to the supplier takes its own value out, counts at it */
function costOf(S, id) {
  const it = itemOf(S, id); if (!it) return { avg: 0, onHand: 0 };
  const M = S.moves.filter((m) => m.item === id).slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : String(a.at) < String(b.at) ? -1 : 1));
  let q = 0, v = 0, avg = it.openCost || 0;
  for (const m of M) {
    if (m.qty > 0 && m.unitCost != null) { q += m.qty; v += m.qty * m.unitCost; }
    else if (m.why === "return-out" && m.value != null) { q += m.qty; v -= m.value; }
    else { q += m.qty; v += m.qty * avg; }
    if (q > 1e-9) avg = v / q; else { q = Math.max(0, q); v = q * avg; }
  }
  return { avg, onHand: Math.round(q * 1000) / 1000 };
}
const STOCK_KINDS = { receipt: "buy", bill: "buy", invoice: "sell", credit: "return-in", scredit: "return-out" };
/** a document of the books (lib/accounting.js cleanDoc) -> its lines with cogs, and commit() to keep the stock moves (or null: no stock).
 *  The document's old moves (ref doc:<id>) are taken back first, so an edit or a delete (d = null) puts things right. Throws a 400
 *  (nothing changed) when there is not enough stock, or an item is gone. */
function planDoc(biz, d, oldId) {
  const set = setOf(biz); if (set === "home") return null;
  const S = load(set), id = (d && d.id) || oldId, ref = "doc:" + id;
  const had = S.moves.filter((m) => m.ref === ref), stockLines = d && STOCK_KINDS[d.kind] ? d.lines.filter((l) => l.item) : [];
  if (!had.length && !stockLines.length) return null;
  for (const m of had) { const it = itemOf(S, m.item); if (it) it.onHand = Math.round((it.onHand - m.qty) * 1000) / 1000; }
  S.moves = S.moves.filter((m) => m.ref !== ref);
  const now = new Date(), touched = new Set(had.map((m) => m.item)), lines = d ? d.lines.map((l) => Object.assign({}, l)) : [];
  for (const l of lines) {
    if (!l.item || !STOCK_KINDS[d.kind]) continue;
    const it = itemOf(S, l.item); if (!it) throw bad(`the stock item on "${l.desc || "a line"}" is gone - pick it again`);
    const q = Number(l.qty); if (!(q > 0)) throw bad(`how many ${it.name}?`);
    const why = STOCK_KINDS[d.kind], c = costOf(S, it.id), net = l.amount - l.gst;
    if ((why === "sell" || why === "return-out") && it.onHand + 1e-9 < q) throw bad(`there ${it.onHand === 1 ? "is" : "are"} only ${fmtQ(it.onHand, it.unit)} of ${it.name} in stock - record its purchase (or 📋 count it) first`);
    const mv = { id: newId("m"), date: d.date, at: now.toISOString(), item: it.id, name: it.name, why, ref, note: (d.number ? d.number + " " : "") + (d.party || "") };
    if (why === "buy") Object.assign(mv, { qty: q, unitCost: net / q });
    else if (why === "sell") { l.cogs = Math.round(q * c.avg); Object.assign(mv, { qty: -q, value: l.cogs }); }
    else if (why === "return-in") {
      let unit = c.avg;   // at what it cost when it was sold (the credited invoice's line for this item), else the average now
      if (d.forInvoice) { try { const inv = require("./accounting").load(biz).docs.find((x) => x.id === d.forInvoice); const il = inv && inv.lines.find((x) => x.item === it.id && x.cogs && x.qty); if (il) unit = il.cogs / il.qty; } catch (e) { /* the average */ } }
      l.cogs = Math.round(q * unit); Object.assign(mv, { qty: q, unitCost: unit, value: l.cogs });
    } else { l.cogs = net; Object.assign(mv, { qty: -q, value: net }); }
    it.onHand = Math.round((it.onHand + mv.qty) * 1000) / 1000; it.tracked = true; it.updated = now.toISOString();
    S.moves.push(mv); touched.add(it.id);
  }
  for (const iid of touched) {
    const it = itemOf(S, iid); if (!it) continue;
    if (it.onHand < -1e-9) throw bad(`${it.name} from this document has been sold or used since - change those first (it would leave ${fmtQ(it.onHand, it.unit)} in stock)`);
    it.cost = Math.round(costOf(S, iid).avg);
  }
  return { lines, commit: () => save(set, S) };
}
/** 3.396.0: a stocktake / use / waste of stock in the books -> a general journal in the books: a loss Dr 5150 Stock Adjustments / Cr 1400,
 *  a gain the other way; the FIRST count of an item (opening stock) Dr 1400 / Cr 3100 Owner's Capital. Moves of Home or of untracked
 *  items post nothing. */
function postAdjust(set, S, mv, opening) {
  if (set === "home" || !mv) return null;
  const it = itemOf(S, mv.item); if (!it || !it.tracked || !mv.qty) return null;
  const avg = costOf(S, it.id).avg, value = Math.round(Math.abs(mv.qty) * (opening ? (it.openCost || avg) : avg));
  if (!value) return null;
  const A = require("./accounting"), $ = (c) => (c / 100).toFixed(2), gain = mv.qty > 0;
  const other = opening ? A.SYS.capital : A.SYS.stockAdj;
  const memo = (opening ? "Opening stock - " : mv.why === "count" ? "Stocktake - " : mv.why === "waste" ? "Written off - " : "Used - ") + it.name + " " + (mv.qty > 0 ? "+" : "") + fmtQ(mv.qty, it.unit);
  const j = A.saveJournal(set, { date: mv.date, memo, ref: "📦 " + it.name.slice(0, 36), lines: gain ? [{ account: A.SYS.stock, dr: $(value), memo }, { account: other, cr: $(value), memo }] : [{ account: other, dr: $(value), memo }, { account: A.SYS.stock, cr: $(value), memo }] });
  mv.journal = j.id; mv.value = value;
  return j;
}
/** 3.538.0: an item's stock into the books (cents over 0) or out of them, against the owner's capital */
function intoBooks(set, it, value, date) {
  if (!value) return null; const A = require("./accounting"), $ = (Math.abs(value) / 100).toFixed(2), memo = (value > 0 ? "Stock into the books - " : "Stock out of the books - ") + it.name;
  const j = A.saveJournal(set, { date, memo, ref: "📦 " + it.name.slice(0, 36), lines: [{ account: A.SYS.stock, [value > 0 ? "dr" : "cr"]: $, memo }, { account: A.SYS.capital, [value > 0 ? "cr" : "dr"]: $, memo }] });
  it.journal = j.id; return j;
}
/** the stock in the books at its average cost - each tracked item's on hand x average, and the total (cents) */
function valuation(S) {
  const rows = S.items.filter((i) => i.tracked).map((i) => { const c = costOf(S, i.id); return { id: i.id, name: i.name, unit: i.unit, onHand: i.onHand, avg: Math.round(c.avg), value: Math.round(i.onHand * c.avg) }; });
  return { rows, total: rows.reduce((t, r) => t + r.value, 0) };
}

module.exports = {
  costOf, planDoc, postAdjust, valuation, STOCK_KINDS,
  UNITS, WHY, LIST_WHY, STORES, FIND, findFor, storePrice, editLine, qty, centsOf, isLow, fmtQ, ymd, blank, setOf, cleanItem, cleanEntry, addToList, lowCheck, move, count, tick, saveItem, removeItem, view,
  setDirs, fileOf, load, save, change, sets,
  // the store, each one load -> change -> save
  get: (set) => view(load(set), setOf(set)),
  item: (set, it, opt) => change(set, (S, s) => { const had = it && it.id ? S.moves.filter((m) => m.item === it.id).length : 0, n0 = S.moves.length, old = it && it.id ? itemOf(S, it.id) : null, was = old ? !!old.tracked : null, q0 = old ? old.onHand : 0, avg0 = old ? costOf(S, old.id).avg : 0, r = saveItem(S, it, s, opt);
    // 3.538.0: 📒 ticked on an item that has stock already = that stock comes into the books; un-ticked = it goes out of them (neither was posted)
    if (s !== "home" && was != null && was !== !!r.item.tracked) intoBooks(s, r.item, Math.round(q0 * (avg0 || r.item.openCost || 0)) * (was ? -1 : 1), ymd(nowOf(opt)));
    for (const mv of S.moves.slice(n0)) postAdjust(s, S, mv, !had); return r; }),   // 3.396.0: opening stock / a changed count -> the books
  remove: (set, id) => change(set, (S, s) => ({ ok: removeItem(S, id, s) })),
  moveIt: (set, m, opt) => change(set, (S, s) => { const r = move(S, m, s, opt); postAdjust(s, S, r.move, false); return r; }),
  countIt: (set, counts, opt) => change(set, (S, s) => { const rs = count(S, counts, s, opt); for (const r of rs) postAdjust(s, S, r.move, false); return { counted: rs.length }; }),
  list: (set, a, opt) => change(set, (S, s) => {
    const b = a || {}, now = nowOf(opt);
    if (b.do === "add") return addToList(S, b, now);
    if (b.do === "tick") return tick(S, b.id, b.done !== false, s, Object.assign({}, opt, { qty: b.qty, cost: b.cost, price: b.price, store: b.store }));
    if (b.do === "edit") return editLine(S, b.id, b);   // 3.392.0
    if (b.do === "remove") { const n = S.list.length; S.list = S.list.filter((l) => l.id !== b.id); return { ok: S.list.length < n }; }
    if (b.do === "clear") { const n = S.list.length; S.list = S.list.filter((l) => !l.done); return { cleared: n - S.list.length }; }
    if (b.do === "addLow") { const v = view(S, s); return { added: v.lowNotListed.map((i) => addToList(S, { item: i.id, qty: i.reorderQty || null, why: "low" }, now).entry) }; }
    throw bad("do: add, tick, edit, remove, clear or addLow");
  }),
};
