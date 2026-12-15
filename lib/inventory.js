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
//   LIST  {id, item ("" = free text), name, qty, unit, why: low | rhythm | liked | added | sam, note, added (ISO), done (ISO | ""), by}
// Rules: names are unique in a set (any case); a Home item never goes below 0 (a use of more than is there takes what is there - the
// home cupboard is never counted to the gram); a business item refuses it ("count it if that's wrong"). An item that DROPS to its
// reorder level (a use, a count, a change of the level) lands on the list once, why "low"; ✓ bought on a list line with an item is a
// "buy" of its quantity (ref list:<id>) and un-ticking it takes that buy back. Quantities to 3 decimals (1.5 kg); money in whole cents.
"use strict";
const fs = require("fs");
const path = require("path");

const UNITS = ["each", "pack", "kg", "g", "L", "mL", "dozen", "box", "bottle", "can", "roll", "bag"];
const WHY = { buy: 1, "return-in": 1, use: -1, sell: -1, "return-out": -1, waste: -1, count: 0 };
const LIST_WHY = ["low", "rhythm", "liked", "added", "sam"];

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
    created: old ? old.created : t, updated: t };
  if (!home) {
    const money = (k) => { if (it[k] === undefined) return old ? old[k] : null; const c = centsOf(it[k]); if (Number.isNaN(c) || (c != null && c < 0)) throw bad(`the ${k} is an amount in dollars`); return c; };
    Object.assign(out, { sku: clip(it.sku != null ? it.sku : old && old.sku, 40), cost: money("cost"), price: money("price"), tracked: it.tracked === undefined ? !!(old && old.tracked) : !!it.tracked });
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
  return { id: newId("l"), item: it ? it.id : "", name, qty: q != null ? q : it && it.reorderQty ? it.reorderQty : 1,
    unit: it ? it.unit : UNITS.includes(e.unit) ? e.unit : "each", why: LIST_WHY.includes(e.why) ? e.why : "added",
    note: clip(e.note, 160), added: now.toISOString(), done: "", by: e.by === "sam" ? "sam" : "tim" };
}
const openFor = (S, it) => S.list.find((l) => !l.done && (l.item ? l.item === it.id : same(l.name, it.name)));

/* ============================== changes (pure: they change S and say what happened) ============================== */
/** add to the list; an open line for the same thing gets the new quantity added instead (Tim's own adds) or is left as is (low / Sam) */
function addToList(S, e0, now) {
  const e = cleanEntry(S, e0, now), it = e.item ? itemOf(S, e.item) : null;
  const open = S.list.find((l) => !l.done && (e.item ? l.item === e.item : !l.item && same(l.name, e.name)));
  if (open) {
    if (e.why === "added" && e0 && e0.qty != null && e0.qty !== "") open.qty = Math.round((open.qty + e.qty) * 1000) / 1000;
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
    if (e.item && itemOf(S, e.item)) { const r = move(S, { item: e.item, qty: q, why: "buy", ref: "list:" + e.id, cost: opt && opt.cost }, set, opt); return { entry: e, move: r.move, item: r.item }; }
    return { entry: e };
  }
  e.done = "";
  const mv = S.moves.find((m) => m.ref === "list:" + e.id && m.why === "buy"), it = mv && itemOf(S, mv.item);
  if (mv) { S.moves = S.moves.filter((m) => m !== mv); if (it) { it.onHand = Math.max(0, Math.round((it.onHand - mv.qty) * 1000) / 1000); it.updated = now.toISOString(); } }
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
function removeItem(S, id) {
  const it = itemOf(S, id); if (!it) return false;
  S.items = S.items.filter((i) => i !== it); S.moves = S.moves.filter((m) => m.item !== id);
  for (const l of S.list) if (l.item === id) l.item = "";
  return true;
}

/** what the page shows */
function view(S, set) {
  const items = S.items.slice().sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" })).map((i) => Object.assign({}, i, { low: isLow(i), listed: !!openFor(S, i) }));
  const open = S.list.filter((l) => !l.done), done = S.list.filter((l) => l.done).sort((a, b) => (a.done < b.done ? 1 : -1));
  const lowNotListed = items.filter((i) => i.low && !i.listed).map((i) => ({ id: i.id, name: i.name, onHand: i.onHand, unit: i.unit, reorderQty: i.reorderQty }));
  return { set, home: set === "home", units: UNITS, items, list: open.concat(done), moves: S.moves.slice(-200).reverse(), lowNotListed,
    counts: { items: items.length, low: items.filter((i) => i.low).length, open: open.length, done: done.length } };
}

/* ============================== storage ============================== */
let DIRS = { home: "", accounting: "" };
/** tests: {home, accounting} folders ("" = the install's own) */
function setDirs(d) { DIRS = Object.assign({ home: "", accounting: "" }, d || {}); }
const homeDir = () => DIRS.home || process.env.BITGEN_HOME_DIR || path.join(require("./core").BASE, "home");
const acctDir = () => DIRS.accounting || require("./accounting").root();
const fileOf = (set) => (set === "home" ? path.join(homeDir(), "inventory.json") : path.join(acctDir(), set, "inventory.json"));
function load(set0) {
  const set = setOf(set0);
  try { const o = JSON.parse(fs.readFileSync(fileOf(set), "utf8")); if (o && o.version === 1 && Array.isArray(o.items)) return Object.assign(blank(), o); } catch (e) { /* none yet */ }
  return blank();
}
function save(set0, S) {
  const set = setOf(set0), f = fileOf(set);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  if (S.moves.length > 20000) S.moves = S.moves.slice(-20000);   // years of a household; the oldest go first
  S.list = S.list.filter((l) => !l.done).concat(S.list.filter((l) => l.done).slice(-300));
  fs.writeFileSync(f + ".part", JSON.stringify(S, null, 1)); fs.renameSync(f + ".part", f);
  return S;
}
/** load, change, save - fn(S, set) returns what the route answers (+ the view) */
function change(set0, fn) { const set = setOf(set0), S = load(set), r = fn(S, set); save(set, S); return Object.assign({}, r, { view: view(S, set) }); }

/** 🏠 Home + My business + each business's details, with how many are low and on the list */
function sets() {
  let biz = [];
  try { biz = require("./businessProfiles").list().profiles.map((p) => ({ id: p.id, name: p.company || p.name || p.id })); } catch (e) { /* none */ }
  const all = [{ id: "home", name: "Home", icon: "🏠" }, { id: "main", name: "My business", icon: "🏢" }].concat(biz.filter((b) => b.id !== "home" && b.id !== "main").map((b) => Object.assign(b, { icon: "🏢" })));
  return all.map((s) => { const v = view(load(s.id), s.id); return Object.assign(s, { low: v.counts.low, open: v.counts.open, items: v.counts.items }); });
}

module.exports = {
  UNITS, WHY, LIST_WHY, qty, centsOf, isLow, fmtQ, ymd, blank, setOf, cleanItem, cleanEntry, addToList, lowCheck, move, count, tick, saveItem, removeItem, view,
  setDirs, fileOf, load, save, change, sets,
  // the store, each one load -> change -> save
  get: (set) => view(load(set), setOf(set)),
  item: (set, it, opt) => change(set, (S, s) => saveItem(S, it, s, opt)),
  remove: (set, id) => change(set, (S) => ({ ok: removeItem(S, id) })),
  moveIt: (set, m, opt) => change(set, (S, s) => move(S, m, s, opt)),
  countIt: (set, counts, opt) => change(set, (S, s) => ({ counted: count(S, counts, s, opt).length })),
  list: (set, a, opt) => change(set, (S, s) => {
    const b = a || {}, now = nowOf(opt);
    if (b.do === "add") return addToList(S, b, now);
    if (b.do === "tick") return tick(S, b.id, b.done !== false, s, Object.assign({}, opt, { qty: b.qty, cost: b.cost }));
    if (b.do === "remove") { const n = S.list.length; S.list = S.list.filter((l) => l.id !== b.id); return { ok: S.list.length < n }; }
    if (b.do === "clear") { const n = S.list.length; S.list = S.list.filter((l) => !l.done); return { cleared: n - S.list.length }; }
    if (b.do === "addLow") { const v = view(S, s); return { added: v.lowNotListed.map((i) => addToList(S, { item: i.id, qty: i.reorderQty || null, why: "low" }, now).entry) }; }
    throw bad("do: add, tick, remove, clear or addLow");
  }),
};
