/* bitGen app — www/lib/shop.js (bitGen Studio 3.391.0): 🧺 THE SHOPPING LIST ON THE PHONE - in the 🗂 Sam tab (window.BGShop).
 * Tim (15 Dec, verbatim): "could we also add a shopping list? have sam suggest things that i need or like, or things that i am running out
 * off - keep an inventory of what we have, what we buy, what we need to buy ..." - the list is ticked off IN the shop, so it lives on the
 * phone too. Everything is the PC's (lib/inventory.js through the paired key; the Wi-Fi, Cloudflare or the relay - app.js api()):
 *   GET  /api/inv/sets              🏠 Home · 🏢 My business · each business (a pick, kept in bg.shop.set)
 *   GET  /api/inv/<set>             the list (open first, then bought), what is running low and not on it, the item names
 *   POST /api/inv/<set>/list        {do: add, name, qty} · {do: tick, id, done} (a tap: ✓ bought - an item's quantity comes in on the PC;
 *                                   a tap again takes it back) · {do: remove, id} · {do: clear} · {do: add, item, why: low}
 * 3.392.0 (Tim: "add to the shopping list store name and price to look for (advertised price or last purchased price)"): ＋ with a store
 *   and a price; the lines under their store's heading; each line says its price (🏷 advertised / last paid); ✎ opens the line - how
 *   many, store, price, 💾 - with 🔍 Woolworths / 🔍 Coles: a search for it on the store's own site in the phone's browser (bitGen never
 *   reads those sites).
 * Pure (Node: scripts/test-inv391.js, test-inv392.js): fmtQty, money, priceText, rows(view), groups(rows).
 */
(function (root) {
  "use strict";
  function fmtQty(q, unit) { if (q == null || q === "") return ""; var n = Math.round(Number(q) * 1000) / 1000; return String(n) + (unit && unit !== "each" ? " " + unit : ""); }
  var WHY = { low: "running low", rhythm: "about time", liked: "♥", sam: "🗂 Sam" };
  /** the lines as the phone shows them: open first (oldest first - the order they were written), then the bought ones */
  function money(c) { var n = Math.round(Number(c) || 0); return "$" + Math.floor(n / 100) + "." + (n % 100 < 10 ? "0" : "") + (n % 100); }
  /** "🏷 $4.50" (advertised), "last $4.20", "$4.20 paid" (+ "/kg" when not each) */
  function priceText(l) {
    if (!l || l.price == null) return "";
    var per = l.unit && l.unit !== "each" ? "/" + l.unit : "";
    return l.priceKind === "ad" ? "🏷 " + money(l.price) + per : l.priceKind === "last" ? "last " + money(l.price) + per : money(l.price) + per + (l.priceKind === "paid" ? " paid" : "");
  }
  function rows(v) {
    var L = (v && v.list) || [], open = [], done = [];
    L.forEach(function (l) { (l.done ? done : open).push({ id: l.id, name: l.name, qty: fmtQty(l.qty, l.unit), why: WHY[l.why] || "", done: !!l.done, free: !l.item,
      store: l.store || "", price: priceText(l), ad: l.priceKind === "ad", find: l.find || [], raw: l }); });
    return open.concat(done);
  }
  /** the open rows under their store (in the order the stores first come; no store = "Any shop", last); bought ones in a group of their own */
  function groups(R) {
    var G = [], by = {}, rest = [], done = [];
    (R || []).forEach(function (r) {
      if (r.done) { done.push(r); return; }
      if (!r.store) { rest.push(r); return; }
      var k = r.store.toLowerCase(); if (!by[k]) { by[k] = { store: r.store, rows: [] }; G.push(by[k]); } by[k].rows.push(r);
    });
    if (rest.length) G.push({ store: G.length ? "Any shop" : "", rows: rest });
    if (done.length) G.push({ store: "Bought", rows: done, done: true });
    return G;
  }
  var pure = { fmtQty: fmtQty, money: money, priceText: priceText, rows: rows, groups: groups };
  if (typeof module !== "undefined" && module.exports && !root.document) { module.exports = pure; return; }

  var X = null, $ = function (id) { return document.getElementById(id); };
  var st = { set: "", sets: [], v: null, busy: false };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function note(t, cls) { var m = $("samMsg"); if (m) { m.textContent = t || ""; m.className = "msg " + (cls || ""); } }
  function lsGet(k, d) { try { var v = localStorage.getItem("bg.shop." + k); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem("bg.shop." + k, v); } catch (e) { /* fine */ } }
  function base() { return "/api/inv/" + encodeURIComponent(st.set); }

  function open() {
    if (!X) return Promise.resolve();
    return X.api("/api/inv/sets").then(function (j) {
      st.sets = j.sets || [];
      if (!st.set) st.set = lsGet("set", "home");
      if (!st.sets.some(function (s) { return s.id === st.set; })) st.set = "home";
      var sel = $("shopSet"); sel.innerHTML = "";
      st.sets.forEach(function (s) { var o = el("option", "", (s.icon || "") + " " + s.name + (s.open ? " · " + s.open : "")); o.value = s.id; if (s.id === st.set) o.selected = true; sel.appendChild(o); });
      return load();
    }).catch(function (e) { note(e.message, "bad"); });
  }
  function load() { return X.api(base()).then(function (v) { st.v = v; paint(); }, function (e) { note(e.message, "bad"); }); }
  function paint() {
    var v = st.v, box = $("shopList"), low = $("shopLow"), dl = $("shopNames");
    dl.innerHTML = ""; (v.items || []).forEach(function (i) { var o = el("option"); o.value = i.name; dl.appendChild(o); });
    low.innerHTML = "";
    if ((v.lowNotListed || []).length) {
      low.appendChild(el("span", "hint", "Running low: "));
      v.lowNotListed.forEach(function (i) { var b = el("button", "btn small", "＋ " + i.name); b.type = "button"; b.onclick = function () { act({ do: "add", item: i.id, why: "low" }, "🧺 " + i.name + " on the list"); }; low.appendChild(b); });
    }
    box.innerHTML = "";
    var R = rows(v), sl = $("shopStores");
    if (sl) { sl.innerHTML = ""; (v.stores || []).forEach(function (n) { var o = el("option"); o.value = n; sl.appendChild(o); }); }
    if (!R.length) box.appendChild(el("p", "hint", "Nothing to buy. Type what you need above."));
    groups(R).forEach(function (g) {
      if (g.store) box.appendChild(el("h3", "shopstore" + (g.done ? " done" : ""), (g.done ? "✓ " : "🏪 ") + g.store));
      g.rows.forEach(function (r) { box.appendChild(line(r)); });
    });
    if (v.estimate && v.estimate.lines) box.appendChild(el("p", "hint shopest", "≈ " + money(v.estimate.cents) + " for " + (v.estimate.lines === v.estimate.of ? "the " + v.estimate.lines : v.estimate.lines + " of the " + v.estimate.of) + " to buy, at the prices to look for"));
    var nd = R.filter(function (r) { return r.done; }).length;
    $("shopClear").hidden = !nd; $("shopClear").textContent = "🧹 Clear the " + nd + " bought";
  }
  function line(r) {
    var d = el("div", "shopline" + (r.done ? " done" : "")); d.setAttribute("role", "checkbox"); d.setAttribute("aria-checked", r.done ? "true" : "false"); d.dataset.id = r.id;
    d.appendChild(el("span", "tk", r.done ? "☑" : "☐"));
    var mid = el("span", "nm"); mid.appendChild(el("span", "nt", r.name));
    if (r.price) mid.appendChild(el("span", "pr" + (r.ad ? " ad" : ""), r.price));
    d.appendChild(mid);
    if (r.why) d.appendChild(el("span", "wy", r.why));
    d.appendChild(el("span", "qt", r.qty));
    if (!r.done) { var ed = el("button", "ed", "✎"); ed.type = "button"; ed.setAttribute("aria-label", "Change " + r.name); ed.onclick = function (e) { e.stopPropagation(); editor(d, r); }; d.appendChild(ed); }
    var x = el("button", "rm", "✕"); x.type = "button"; x.setAttribute("aria-label", "Take " + r.name + " off the list");
    x.onclick = function (e) { e.stopPropagation(); act({ do: "remove", id: r.id }, ""); };
    d.appendChild(x);
    d.onclick = function () { tick(r); };
    return d;
  }
  /** ✎ under a line: how many, store, price to look for, 💾; 🔍 the stores' own sites (the phone's browser) */
  function editor(d, r) {
    var old = d.nextSibling && d.nextSibling.classList && d.nextSibling.classList.contains("shopedit") ? d.nextSibling : null;
    if (old) { old.remove(); return; }
    var l = r.raw, w = el("div", "shopedit samvbox");
    var q = el("input"); q.type = "number"; q.min = "0"; q.step = "any"; q.value = l.qty; q.setAttribute("aria-label", "How many");
    var s1 = el("input"); s1.value = l.store || ""; s1.placeholder = "Store"; s1.setAttribute("list", "shopStores"); s1.setAttribute("aria-label", "Store");
    var p = el("input"); p.value = l.price == null ? "" : (l.price / 100).toFixed(2); p.placeholder = "$ price"; p.setAttribute("inputmode", "decimal"); p.setAttribute("aria-label", "Price to look for");
    var row1 = el("div", "row"); row1.appendChild(q); row1.appendChild(s1); row1.appendChild(p); w.appendChild(row1);
    w.appendChild(el("p", "hint", l.priceKind === "last" ? "The price is what you paid last time - type the advertised one to look for." : "A price you type is the advertised / special price to look for."));
    var row2 = el("div", "row"), sv = el("button", "btn small go", "💾 Save"); sv.type = "button";
    sv.onclick = function () {
      var pv = p.value.trim(), same = l.price == null ? pv === "" : pv === (l.price / 100).toFixed(2);
      act({ do: "edit", id: r.id, qty: q.value, store: s1.value, price: pv, priceKind: same ? l.priceKind : undefined }, "✔ " + r.name + " changed");
    };
    row2.appendChild(sv);
    (r.find || []).forEach(function (f) { var b = el("button", "btn small", "🔍 " + f.store); b.type = "button"; b.dataset.find = f.store; b.onclick = function () { window.open(f.url, "_blank"); }; row2.appendChild(b); });
    w.appendChild(row2);
    w.onclick = function (e) { e.stopPropagation(); };
    d.parentNode.insertBefore(w, d.nextSibling);
  }
  function act(body, said) {
    if (st.busy) return Promise.resolve(); st.busy = true;
    return X.api(base() + "/list", { method: "POST", json: body }).then(function (j) { st.v = j.view; paint(); note(said || ""); return j; }, function (e) { note(e.message, "bad"); }).then(function (j) { st.busy = false; return j; });
  }
  function tick(r) {
    return act({ do: "tick", id: r.id, done: !r.done }).then(function (j) {
      if (!j) return;
      var it = j.item, q = it ? " - " + fmtQty(it.onHand, it.unit) + " at home now" : "";
      if (st.set !== "home" && it) q = " - " + fmtQty(it.onHand, it.unit) + " in stock";
      note(!r.done ? "✓ " + r.name + q : "↺ " + r.name + " back on the list", !r.done ? "ok" : "");
    });
  }
  function add() {
    var n = $("shopName"), q = $("shopQty"), so = $("shopStore"), pr = $("shopPrice"), name = n.value.trim();
    if (!name) { note("Type what you need first."); n.focus(); return; }
    act({ do: "add", name: name, qty: q.value, store: so ? so.value : "", price: pr ? pr.value : "" }).then(function (j) {
      if (!j) return; n.value = ""; q.value = ""; if (pr) pr.value = "";
      note(j.merged ? "🧺 " + j.entry.name + " was on the list - now " + fmtQty(j.entry.qty, j.entry.unit) : "🧺 " + j.entry.name + " on the list", "ok");
    });
  }

  function mount(ctx) {
    X = ctx;
    $("shopAdd").onclick = add;
    $("shopName").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); add(); } });
    $("shopSet").onchange = function () { st.set = $("shopSet").value; lsSet("set", st.set); note(""); load(); };
    $("shopRe").onclick = function () { open(); };
    $("shopClear").onclick = function () { act({ do: "clear" }).then(function (j) { if (j) note("🧹 " + j.cleared + " bought taken off"); }); };
  }
  root.BGShop = { mount: mount, open: open, state: function () { return st; }, pure: pure };
})(typeof window !== "undefined" ? window : this);
