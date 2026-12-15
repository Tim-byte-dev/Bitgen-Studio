#!/usr/bin/env node
/* bitGen Studio 3.392.0 units: 🧺 STORE + PRICE ON THE SHOPPING LIST (lib/inventory.js storePrice / editLine / tick / view, ext/acctdock/
 * acctinv.js, mobile/www/lib/shop.js). Tim (15 Dec, verbatim): "add to the shopping list store name and price to look for(advertised price
 * or last purchased price), can sam look through woolworths and coles to find specials of the things i usually buy?" - the second part is
 * answered with 🔍 links to each store's own search (opened by Tim's click; bitGen never reads those sites: their terms forbid robots). */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const I = require(path.join(ROOT, "lib", "inventory.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const throws = (fn, re) => { try { fn(); return false; } catch (e) { return re.test(e.message) && e.status === 400; } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const T = { now: new Date(2026, 11, 15, 9, 0) };

let S = I.blank();
const cof = I.saveItem(S, { name: "Coffee beans", unit: "pack", onHand: 0, reorderAt: 1, supplier: "Aldi" }, "home", T).item;
let l = S.list[0];
check("a low line starts at the item's usual shop (Aldi), no price yet", l.store === "Aldi" && l.price === null && l.priceKind === "", l);
I.editLine(S, l.id, { store: "Coles", price: "12.50" });
check("✎ a line: store Coles, $12.50 typed = advertised (🏷)", l.store === "Coles" && l.price === 1250 && l.priceKind === "ad");
I.editLine(S, l.id, { qty: 2, priceKind: "ad", price: "12.50" });
check("✎ how many (2); the same price kept as it was", l.qty === 2 && l.priceKind === "ad");
check("✎ refuses a bad price / 0 / a gone line", throws(() => I.editLine(S, l.id, { price: "abc" }), /amount in dollars/) && throws(() => I.editLine(S, l.id, { qty: 0 }), /over 0/) && throws(() => I.editLine(S, "nope", {}), /gone/));
let r = I.tick(S, l.id, true, "home", T);
check("✓ bought: the buy keeps Coles + $12.50; the item's LAST paid = $12.50 at Coles on the 15th", r.move.store === "Coles" && r.move.price === 1250 && cof.lastPrice === 1250 && cof.lastStore === "Coles" && cof.lastBought === "2026-12-15" && cof.onHand === 2, { move: r.move, cof });
check("a bought line cannot be ✎'d", throws(() => I.editLine(S, l.id, { qty: 3 }), /bought already/));
I.tick(S, l.id, false, "home", T);
check("↺ un-tick: the item's last paid goes back to what it was (none)", cof.lastPrice === null && cof.lastStore === "" && cof.lastBought === "" && cof.onHand === 0);
r = I.tick(S, l.id, true, "home", Object.assign({}, T, { price: "11.00" }));
check("✓ bought at another price: it is what was PAID (kind paid) and the new last", l.price === 1100 && l.priceKind === "paid" && cof.lastPrice === 1100);
S.list = [];
r = I.addToList(S, { name: "coffee beans" }, T.now);
check("a new line for it starts with its LAST store + price (kind last)", r.entry.store === "Coles" && r.entry.price === 1100 && r.entry.priceKind === "last", r.entry);
S.list = [];
r = I.addToList(S, { name: "Coffee beans", store: "Woolworths" }, T.now);
check("…but another store typed: no price carried over (Coles' price is not Woolworths')", r.entry.store === "Woolworths" && r.entry.price === null);
r = I.addToList(S, { name: "coffee beans", price: "$9.50" }, T.now);
check("the same thing again with a price: that line takes the advertised price", r.merged && r.entry.price === 950 && r.entry.priceKind === "ad" && r.entry.store === "Woolworths");
I.addToList(S, { name: "Bread", qty: 2, price: "4.20", store: "IGA" }, T.now);
I.addToList(S, { name: "Tea" }, T.now);
check("a free-text line keeps a typed store + price; a bad price refused", S.list.find((x) => x.name === "Bread").price === 420 && throws(() => I.addToList(S, { name: "X", price: "-1" }, T.now), /amount in dollars/));
const V = I.view(S, "home"), cl = V.list.find((x) => x.name === "Coffee beans");
check("the view: 🔍 links - Grocerize (both stores side by side, 3.392.1), then Woolworths' and Coles' own search - for each open line (the name encoded)",
  cl.find.length === 3 && cl.find[0].store === "Grocerize" && cl.find[0].url === "https://www.grocerize.com.au/browse?s=Coffee%20beans"
  && cl.find[1].store === "Woolworths" && cl.find[1].url === "https://www.woolworths.com.au/shop/search/products?searchTerm=Coffee%20beans"
  && cl.find[2].store === "Coles" && cl.find[2].url === "https://www.coles.com.au/search/products?q=Coffee%20beans", cl.find);
check("the view: your stores first (Woolworths, IGA, Coles, Aldi - from the list and items), then the usual ones", V.stores.slice(0, 4).join() === "Woolworths,IGA,Coles,Aldi" && V.stores.includes("Costco"), V.stores);
check("≈ the total: $9.50 + 2 × $4.20 = $17.90 for 2 of the 3", V.estimate.cents === 1790 && V.estimate.lines === 2 && V.estimate.of === 3, V.estimate);
I.saveItem(S, { id: cof.id, notes: "dark roast" }, "home", T);
check("changing the item never loses its last paid", cof.lastPrice === 1100 && cof.lastStore === "Coles");

// docker + phone, pure
const A = require(path.join(ROOT, "ext", "acctdock", "acctinv.js"));
check("docker: priceText 🏷 / last / paid / per kg; byStore (a store's lines together, none last)",
  A.priceText(null, { price: 450, priceKind: "ad", unit: "each" }) === "$4.50 🏷" && A.priceText(null, { price: 1250, priceKind: "last", unit: "kg" }) === "last $12.50/kg"
  && A.priceText(null, { price: 99, priceKind: "paid" }) === "$0.99 paid" && A.priceText(null, { price: null }) === ""
  && A.byStore([{ store: "Coles", id: 1 }, { id: 2 }, { store: "Woolworths", id: 3 }, { store: "coles", id: 4 }]).map((x) => x.id).join() === "1,4,3,2");
const P = require(path.join(ROOT, "mobile", "www", "lib", "shop.js"));
const G = P.groups(P.rows({ list: [{ id: "a", name: "Milk", qty: 2, unit: "L", price: 310, priceKind: "ad", store: "Coles", done: "" }, { id: "b", name: "Tea", qty: 1, done: "" },
  { id: "c", name: "Eggs", qty: 1, unit: "dozen", price: 700, priceKind: "last", store: "Woolworths", done: "" }, { id: "d", name: "Jam", qty: 1, store: "coles", done: "" }, { id: "e", name: "Oats", qty: 1, done: "2026-12-15T00:00:00Z" }] }));
check("phone: groups - Coles (Milk, Jam), Woolworths, Any shop, Bought; prices 🏷 $3.10/L / last $7.00/dozen",
  G.map((g) => g.store + ":" + g.rows.map((x) => x.name).join("+")).join("|") === "Coles:Milk+Jam|Woolworths:Eggs|Any shop:Tea|Bought:Oats" && G[0].rows[0].price === "🏷 $3.10/L" && G[1].rows[0].price === "last $7.00/dozen", G);
check("phone: one group with no heading when no line has a store", P.groups(P.rows({ list: [{ id: "a", name: "Milk", qty: 1, done: "" }] }))[0].store === "");

// wiring + the links leave the app only as web links
const AJ = rd("ext", "acctdock", "acctinv.js"), MX = rd("mobile", "www", "index.html"), SJ = rd("mobile", "www", "lib", "shop.js");
check("docker: ＋ has Store + $ price; 🔍 are links that open in your browser (target _blank, noopener); ✎ a line = do: edit",
  /id="invAddStore" list="invStores"/.test(AJ) && /id="invAddPrice"/.test(AJ) && /class="invfind" href="\$\{esc\(f\.url\)\}" target="_blank" rel="noopener"/.test(AJ) && /do: "edit", id: l\.id/.test(AJ));
check("phone: Store + $ price boxes; ✎ opens the line with 🔍 per store (window.open, the phone's browser)", /id="shopStore"/.test(MX) && /id="shopPrice"/.test(MX) && /id="shopStores"/.test(MX) && /window\.open\(f\.url, "_blank"\)/.test(SJ) && /do: "edit", id: r\.id/.test(SJ));
const L = require(path.join(ROOT, "electron", "safeLinks.js"));
check("the desktop app hands the store links to your browser (https = external)", L.external("https://www.coles.com.au/search/products?q=Milk") && L.external("https://www.woolworths.com.au/shop/search/products?searchTerm=Milk") && L.external("https://www.grocerize.com.au/browse?s=Milk"));
const HOSTS = /woolworths\.com\.au|coles\.com\.au|grocerize\.com\.au/;
check("bitGen never fetches the stores' or Grocerize's sites itself (no such host in lib/ or routes/ apart from the links; Grocerize's terms: personal use, no copying / storing its data)",
  !fs.readdirSync(path.join(ROOT, "lib")).filter((f) => f.endsWith(".js") && f !== "inventory.js" && f !== "webTools.js").some((f) => HOSTS.test(rd("lib", f)))
  // 3.393.0: webTools.js names them only in NO_ROBOTS - the list of sites it REFUSES to read
  && rd("lib", "webTools.js").split("\n").filter((l) => HOSTS.test(l)).every((l) => /NO_ROBOTS|^\/\/|coles\.com\.au", "Coles"/.test(l)) && require(path.join(ROOT, "lib", "webTools.js")).noRobots("https://www.coles.com.au/") === "Coles" && !fs.readdirSync(path.join(ROOT, "routes")).some((f) => HOSTS.test(rd("routes", f)))
  && !/fetch\(|https?\.get\(|request\(/.test(rd("lib", "inventory.js")));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
