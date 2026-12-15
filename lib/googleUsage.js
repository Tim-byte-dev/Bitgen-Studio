// bitGen Studio — lib/googleUsage.js (3.398.0): EVERY GOOGLE MAPS PLATFORM CALL, COUNTED AND PRICED.
//
// Tim (15 Dec, verbatim): "also keep track of all the api calls and costing". Each call bitGen makes on his key is one line in
// usage/google-YYYY-MM.jsonl (this computer only, never in a package): {t, sku, what, ok}. Google bills per SKU per calendar month,
// each with its own free allowance first:
//   routes   Routes: Compute Routes Essentials - Sam's 🗺 routes, ✓ Test, the 📱 Phone docker's route to a phone
//   dynmap   Dynamic Maps (Maps JavaScript API) - one each time the 📱 Phone docker draws a Google map (the page reports it)
// PRICES = Google's price list, checked 15 Dec 2026 (developers.google.com/maps/billing-and-pricing/pricing): Compute Routes
// Essentials 10,000 free a month then US$5.00 / 1,000; Dynamic Maps 10,000 free then US$7.00 / 1,000 (cheaper bands start past
// 100,000 a month - not reached by one person). The OpenStreetMap map costs nothing and is not counted. Maps Embed is not used.
// The figures are bitGen's own count - Google's console (Billing ▸ Reports) is the bill.
// Pure (scripts/test-phone398.js): monthOf, priced, inRangeCost.
"use strict";
const fs = require("fs");
const path = require("path");

const PRICES = {
  routes: { name: "Routes: Compute Routes Essentials", free: 10000, usd: 5.0, unit: "route lookup" },
  dynmap: { name: "Dynamic Maps (Maps JavaScript API)", free: 10000, usd: 7.0, unit: "map load" },
};
const CHECKED = "2026-12-15";
const clip = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
const pad = (n) => String(n).padStart(2, "0");
const monthOf = (t) => { const d = new Date(t); return d.getFullYear() + "-" + pad(d.getMonth() + 1); };
const dayOf = (t) => { const d = new Date(t); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };

/** one month's lines -> per SKU {calls, failed, billable, usd, freeLeft} (the free allowance first, in time order) - pure */
function priced(lines) {
  const out = {};
  for (const sku of Object.keys(PRICES)) {
    const ok = lines.filter((l) => l.sku === sku && l.ok !== false).length, failed = lines.filter((l) => l.sku === sku && l.ok === false).length, P = PRICES[sku];
    const billable = Math.max(0, ok - P.free);
    out[sku] = { calls: ok, failed, billable, usd: Math.round((billable / 1000) * P.usd * 10000) / 10000, freeLeft: Math.max(0, P.free - ok) };
  }
  return out;
}
/** the US dollars for the calls within [from, to] (YYYY-MM-DD): each month's allowance comes first, then each call past it costs - pure */
function inRangeCost(lines, from, to) {
  const byMonth = {}, out = { usd: 0, calls: {}, billable: 0 };
  for (const l of lines) (byMonth[monthOf(l.t)] = byMonth[monthOf(l.t)] || []).push(l);
  for (const ls of Object.values(byMonth)) {
    ls.sort((a, b) => a.t - b.t);
    const n = {};
    for (const l of ls) {
      if (l.ok === false) continue;
      n[l.sku] = (n[l.sku] || 0) + 1;
      const d = dayOf(l.t), P = PRICES[l.sku]; if (!P || d < from || d > to) continue;
      out.calls[l.sku] = (out.calls[l.sku] || 0) + 1;
      if (n[l.sku] > P.free) { out.billable++; out.usd += P.usd / 1000; }
    }
  }
  out.usd = Math.round(out.usd * 10000) / 10000;
  return out;
}

let DIR = "";
const dir = () => DIR || (() => { try { return require("./usageLog").dir(); } catch (e) { return path.join(require("./core").BASE, "usage"); } })();
const fileOf = (ym) => path.join(dir(), "google-" + ym + ".jsonl");
/** count one call (sku routes | dynmap; ok false = Google refused it - not billed) */
function note(sku, what, ok, t = Date.now()) {
  if (!PRICES[sku]) return false;
  try { fs.mkdirSync(dir(), { recursive: true }); fs.appendFileSync(fileOf(monthOf(t)), JSON.stringify({ t, sku, what: clip(what, 120), ok: ok !== false }) + "\n"); return true; } catch (e) { return false; }
}
function readMonth(ym) {
  try { return fs.readFileSync(fileOf(ym), "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch (e) { return null; } }).filter((l) => l && PRICES[l.sku]); } catch (e) { return []; }
}
/** every line between two days (YYYY-MM-DD) - the months they touch, whole (the allowance counts from the 1st) */
function readRange(from, to) {
  const out = []; let [y, m] = from.slice(0, 7).split("-").map(Number); const [y2, m2] = to.slice(0, 7).split("-").map(Number);
  for (let i = 0; i < 240 && (y < y2 || (y === y2 && m <= m2)); i++) { out.push(...readMonth(y + "-" + pad(m))); m++; if (m > 12) { m = 1; y++; } }
  return out;
}
/** this month (or ym): per SKU + the latest calls */
function month(ym) {
  const k = ym && /^\d{4}-\d{2}$/.test(ym) ? ym : monthOf(Date.now()), L = readMonth(k), p = priced(L);
  return { month: k, skus: Object.keys(PRICES).map((s) => Object.assign({ sku: s, name: PRICES[s].name, free: PRICES[s].free, per1000: PRICES[s].usd, unit: PRICES[s].unit }, p[s])),
    usd: Math.round(Object.values(p).reduce((a, x) => a + x.usd, 0) * 10000) / 10000, last: L.slice(-100).reverse(), checked: CHECKED };
}
/** the 💲 Costs row's figures for a range (lib/costs.js) */
function forRange(from, to) {
  const L = readRange(from, to), c = inRangeCost(L, from, to);
  return { usd: c.usd, routes: c.calls.routes || 0, dynmap: c.calls.dynmap || 0, billable: c.billable, any: L.length > 0 };
}
module.exports = { PRICES, CHECKED, monthOf, priced, inRangeCost, note, month, forRange, readRange, setDir: (d) => { DIR = d || ""; } };
