// bitGen Studio — lib/characterInventory.js (3.419.0): 🧺 A CHARACTER'S INVENTORY - what it has, COUNTED: what it buys or is given is
// added, what it uses, spends or eats is taken off; and 🍎 it gets HUNGRY after a random while and needs to eat.
// Tim (16 Dec, verbatim): "keep inventory of everything they buy or are given and deduct what they use or spend or eat, like kevin had 2
// apples in his fridge, he ate 1 (eating snacks is random they get hungry after random period and need to eat)"
//
// THE FILE (characters/<id>/bitgen/inventory.info - the original bitGen's "thing | detail | date"): "apples | 2 · fridge", "cash | $85 ·
// wallet", "milk | 1 litre · fridge". qtyOf / lineOf read and write the detail ("<number> [unit] · <where>").
// ITS WORDS: the LLM ends its answer with (never shown):
//   GOT: 3 apples | fridge     (bought or given - added)        ATE: 1 apple       USED: 1 bar of soap      SPENT: $12 | lunch
//   apply() adds / takes off (plurals matched: apple = apples); it can never eat / use / spend more than it has - what it had not got is
//   reported back (short) and the answer stands; at 0 the line goes.
// HUNGER (needs.json): fedAt + hungryAfter (random 150 - 300 minutes, Tim: "eating snacks is random"); past it -> "YOU ARE HUNGRY" in
//   its system prompt until an ATE: line (then a new random while). It eats only what is in its inventory (or says it must buy food).
// Pure (scripts/test-inventory419.js): parseQty, qtyText, norm, same, parse, apply, block, hungry, nextHunger.
"use strict";
const fs = require("fs");
const path = require("path");
const MIN = 60000;
const WORDNUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, half: 0.5, "a half": 0.5, "a dozen": 12, dozen: 12 };

/** "2 apples" | "$12" | "a loaf of bread" | "half a pizza" | "1.5 litres of milk" -> {n, unit, thing, money} */
function parseQty(t) {
  let s = String(t || "").trim().replace(/\s+/g, " "), n = NaN, unit = "", money = false, m;
  if ((m = /^\$\s*(\d+(?:\.\d+)?)\b\s*(.*)$/.exec(s))) return { n: parseFloat(m[1]), unit: "$", thing: m[2].replace(/^(?:of|on|in)\s+/i, "").trim() || "cash", money: true };
  if ((m = /^(\d+(?:\.\d+)?)\s*(?:dollars?|bucks)\b\s*(.*)$/i.exec(s))) return { n: parseFloat(m[1]), unit: "$", thing: m[2].replace(/^(?:of|on|in)\s+/i, "").trim() || "cash", money: true };
  if ((m = /^(\d+(?:\.\d+)?)\s+(.*)$/.exec(s))) { n = parseFloat(m[1]); s = m[2]; }
  else if ((m = /^(a half|a dozen|half(?: a| an)?|a|an|one|two|three|four|five|six|seven|eight|nine|ten|twelve|dozen)\s+(.*)$/i.exec(s))) { n = WORDNUM[m[1].toLowerCase().replace(/^half (a|an)$/, "half")]; s = m[2]; }
  if ((m = /^((?:kg|g|grams?|kilos?|litres?|liters?|l|ml|bottles?|cans?|packets?|packs?|bags?|boxes?|loaf|loaves|slices?|bars?|pieces?|cups?|jars?|tins?|cartons?|bunch(?:es)?|tubes?|rolls?|blocks?|punnets?))\s+of\s+(.*)$/i.exec(s))) { unit = m[1].toLowerCase(); s = m[2]; }
  return { n: Number.isFinite(n) ? n : 1, unit, thing: s.replace(/^(?:of|the|my|some)\s+/i, "").replace(/[.!]+$/, "").trim(), money };
}
/** {n, unit} -> "2" | "$85" | "1.5 litres" */
function qtyText(n, unit) { const v = Math.round(n * 100) / 100; return unit === "$" ? "$" + (Number.isInteger(v) ? v : v.toFixed(2)) : v + (unit ? " " + unit : ""); }
/** the word that names a thing, singular, lower case ("Granny Smith apples" -> "granny smith apple") */
function norm(t) { return String(t || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim().split(" ").map((w) => w.length > 3 ? w.replace(/(ies)$/, "y").replace(/(ches|shes|xes|ses|oes)$/, (x) => x.slice(0, -2)).replace(/s$/, "") : w).join(" "); }
/** the same thing? (one's words inside the other's, so "apple" = "green apples", "cash" = "money") */
function same(a, b) {
  const A = norm(a), B = norm(b); if (!A || !B) return false;
  const money = /^(cash|money|dollar|wallet|fund)$/; if (money.test(A) && money.test(B)) return true;
  const last = (x) => x.split(" ").pop();
  return A === B || last(A) === last(B) && (A.includes(B) || B.includes(A) || A.split(" ").length === 1 || B.split(" ").length === 1);
}
/** an inventory line {text, detail} -> {thing, n, unit, where} */
function itemOf(l) {
  const d = String((l && l.detail) || ""), parts = d.split("·").map((x) => x.trim()), q = parts[0] || "", where = parts.slice(1).join(" · ");
  let m, n = NaN, unit = "";
  if ((m = /^\$\s*(\d+(?:\.\d+)?)$/.exec(q))) { n = parseFloat(m[1]); unit = "$"; }
  else if ((m = /^(\d+(?:\.\d+)?)\s*(.*)$/.exec(q))) { n = parseFloat(m[1]); unit = m[2].trim(); }
  return { thing: String((l && l.text) || "").trim(), n: Number.isFinite(n) ? n : 1, unit, where: Number.isFinite(n) ? where : [q, where].filter(Boolean).join(" · ") };
}
const lineOf = (it) => ({ text: it.thing, detail: [qtyText(it.n, it.unit), it.where].filter(Boolean).join(" · "), date: it.date || "" });

/** the answer -> {text, got [], ate [], used [], spent []} ({n, unit, thing, money, where | on}) */
function parse(reply) {
  const out = { got: [], ate: [], used: [], spent: [] }, keep = [];
  for (const l of String(reply || "").split(/\r?\n/)) {
    const m = /^\s*[*_`>•-]*\s*\**\s*(GOT|BOUGHT|GIVEN|ATE|DRANK|USED|SPENT)\s*\**\s*:\s*(.+)$/i.exec(l);
    if (!m) { keep.push(l); continue; }
    const k = m[1].toUpperCase(), parts = m[2].replace(/[*_`]+/g, "").split("|").map((x) => x.trim());
    for (const one of parts[0].split(/\s*(?:,|;| and )\s*/)) {
      if (!one) continue;
      const q = parseQty(one); if (!q.thing && !q.money) continue;
      if (k === "SPENT") { const sq = q.money ? q : parseQty("$" + one.replace(/^\$/, "")); out.spent.push(Object.assign(sq, { on: parts[1] || "" })); }
      else if (k === "ATE" || k === "DRANK") out.ate.push(q);
      else if (k === "USED") out.used.push(q);
      else out.got.push(Object.assign(q, { where: parts[1] || "" }));
    }
  }
  return Object.assign(out, { text: keep.join("\n").trim() });
}
/** the changes onto the inventory items ([{thing, n, unit, where}]) -> {items, done [words], short [words]} - never below 0 */
function apply(items0, ch, day) {
  const items = (items0 || []).map((x) => Object.assign({}, x)), done = [], short = [];
  const find = (thing, money) => items.find((x) => money ? (x.unit === "$" || same(x.thing, "cash")) : same(x.thing, thing));
  for (const g of ch.got || []) {
    const it = find(g.thing, g.money);
    if (it) { it.n += g.n; if (g.where) it.where = g.where; it.date = day; }
    else items.push({ thing: g.money ? "cash" : g.thing, n: g.n, unit: g.money ? "$" : g.unit, where: g.where || "", date: day });
    done.push(`+${qtyText(g.n, g.money ? "$" : g.unit)} ${g.money ? "cash" : g.thing}`);
  }
  for (const [list, verb] of [[ch.ate, "ate"], [ch.used, "used"], [ch.spent, "spent"]]) {
    for (const u of list || []) {
      const money = verb === "spent" || u.money, it = find(u.thing, money);
      if (!it || it.n <= 0) { short.push(`${verb} ${money ? qtyText(u.n, "$") : u.thing} - had none`); continue; }
      const take = Math.min(it.n, u.n); if (take < u.n) short.push(`${verb} ${money ? qtyText(u.n, "$") : u.n + " " + u.thing} - had only ${qtyText(it.n, it.unit)}`);
      it.n = Math.round((it.n - take) * 100) / 100; it.date = day;
      done.push(`-${qtyText(take, money ? "$" : it.unit)} ${money ? "cash" + (u.on ? " (" + u.on + ")" : "") : it.thing}`);
    }
  }
  return { items: items.filter((x) => x.n > 0), done, short };
}
/** the words for its system prompt */
function block(items, hungryNow) {
  const L = (items || []).map((x) => `${x.thing} ${qtyText(x.n, x.unit)}${x.where ? " (" + x.where + ")" : ""}`);
  return "YOUR INVENTORY - counted, what you have right now (food, drinks, cash, things that get used up):\n"
    + (L.length ? L.slice(0, 40).join("; ") : "(nothing yet)") + "\n"
    + "You can only eat, drink, use or spend what is in it. When you buy or are given something, or eat, drink, use or spend some, end your answer with a line for each "
    + "(never shown): GOT: <how many> <thing> | <where you keep it>   ATE: <how many> <thing>   USED: <how many> <thing>   SPENT: $<amount> | <on what>. Buying = GOT + SPENT."
    + (hungryNow ? `\nYOU ARE HUNGRY - it has been ${hungryNow} since you last ate. You need to eat something soon: eat something you have (and say so - ATE: line), or say you need to get food.` : "");
}
/** hungry? -> "3 h 10 min" | "" */
function hungry(needs, now) {
  const n = needs || {}, t = +now || Date.now(); if (!n.fedAt) return "";
  const m = (t - n.fedAt) / MIN; if (m < (n.hungryAfter || 240)) return "";
  const h = Math.floor(m / 60), r = Math.round(m % 60); return h ? h + " h" + (r ? " " + r + " min" : "") : r + " min";
}
/** a random while until it is hungry again (150 - 300 minutes) */
function nextHunger(rand) { return Math.round(150 + (typeof rand === "function" ? rand() : Math.random()) * 150); }

/* ---- the files */
function read(dir) {
  try { const pi = require("./characterNotes").parseInfo(fs.readFileSync(path.join(dir, "inventory.info"), "utf8")); return pi.lines.map((l) => Object.assign(itemOf(l), { date: l.date })); } catch (e) { return []; }
}
function write(dir, items) {
  const N = require("./characterNotes"), f = path.join(dir, "inventory.info");
  let head = ["# inventory - what I have, counted (how many · where)"]; try { const h = N.parseInfo(fs.readFileSync(f, "utf8")).head; if (h.length) head = h; } catch (e) { /* new */ }
  fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, N.infoText(head, items.map(lineOf)));
}
const needsFile = (dir) => path.join(dir, "needs.json");
function loadNeeds(dir, now, rand) {
  try { return JSON.parse(fs.readFileSync(needsFile(dir), "utf8")); } catch (e) { return { fedAt: +now || Date.now(), hungryAfter: nextHunger(rand) }; }
}
function saveNeeds(dir, n) { try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(needsFile(dir), JSON.stringify(n)); } catch (e) { /* fine */ } }
/** before a turn: its block (the inventory + hunger) */
function before(dir, now, rand) { const n = loadNeeds(dir, now, rand); saveNeeds(dir, n); return { items: read(dir), hungry: hungry(n, now), block: block(read(dir), hungry(n, now)) }; }
/** after a turn: the lines out, the counts changed, fed when it ate -> {text, done, short, ate} */
function after(dir, reply, now, rand) {
  const t = +now || Date.now(), ch = parse(reply), day = new Date(t).toISOString().slice(0, 10);
  if (!ch.got.length && !ch.ate.length && !ch.used.length && !ch.spent.length) return { text: ch.text, done: [], short: [], ate: false };
  const r = apply(read(dir), ch, day);
  write(dir, r.items);
  const ate = ch.ate.length > 0 && r.done.some((d) => d.startsWith("-") && !/cash/.test(d));
  if (ate) saveNeeds(dir, { fedAt: t, hungryAfter: nextHunger(rand) });
  return { text: ch.text, done: r.done, short: r.short, ate };
}
module.exports = { WORDNUM, parseQty, qtyText, norm, same, itemOf, lineOf, parse, apply, block, hungry, nextHunger, read, write, loadNeeds, saveNeeds, before, after };
