/* bitGen app — www/lib/shop.js (bitGen Studio 3.391.0): 🧺 THE SHOPPING LIST ON THE PHONE - in the 🗂 Sam tab (window.BGShop).
 * Tim (15 Dec, verbatim): "could we also add a shopping list? have sam suggest things that i need or like, or things that i am running out
 * off - keep an inventory of what we have, what we buy, what we need to buy ..." - the list is ticked off IN the shop, so it lives on the
 * phone too. Everything is the PC's (lib/inventory.js through the paired key; the Wi-Fi, Cloudflare or the relay - app.js api()):
 *   GET  /api/inv/sets              🏠 Home · 🏢 My business · each business (a pick, kept in bg.shop.set)
 *   GET  /api/inv/<set>             the list (open first, then bought), what is running low and not on it, the item names
 *   POST /api/inv/<set>/list        {do: add, name, qty} · {do: tick, id, done} (a tap: ✓ bought - an item's quantity comes in on the PC;
 *                                   a tap again takes it back) · {do: remove, id} · {do: clear} · {do: add, item, why: low}
 * Pure (Node: scripts/test-inv391.js): fmtQty, rows(view).
 */
(function (root) {
  "use strict";
  function fmtQty(q, unit) { if (q == null || q === "") return ""; var n = Math.round(Number(q) * 1000) / 1000; return String(n) + (unit && unit !== "each" ? " " + unit : ""); }
  var WHY = { low: "running low", rhythm: "about time", liked: "♥", sam: "🗂 Sam" };
  /** the lines as the phone shows them: open first (oldest first - the order they were written), then the bought ones */
  function rows(v) {
    var L = (v && v.list) || [], open = [], done = [];
    L.forEach(function (l) { (l.done ? done : open).push({ id: l.id, name: l.name, qty: fmtQty(l.qty, l.unit), why: WHY[l.why] || "", done: !!l.done, free: !l.item }); });
    return open.concat(done);
  }
  var pure = { fmtQty: fmtQty, rows: rows };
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
    var R = rows(v);
    if (!R.length) box.appendChild(el("p", "hint", "Nothing to buy. Type what you need above."));
    R.forEach(function (r) {
      var d = el("div", "shopline" + (r.done ? " done" : "")); d.setAttribute("role", "checkbox"); d.setAttribute("aria-checked", r.done ? "true" : "false"); d.dataset.id = r.id;
      d.appendChild(el("span", "tk", r.done ? "☑" : "☐"));
      var nm = el("span", "nm", r.name); d.appendChild(nm);
      if (r.why) d.appendChild(el("span", "wy", r.why));
      d.appendChild(el("span", "qt", r.qty));
      var x = el("button", "rm", "✕"); x.type = "button"; x.setAttribute("aria-label", "Take " + r.name + " off the list");
      x.onclick = function (e) { e.stopPropagation(); act({ do: "remove", id: r.id }, ""); };
      d.appendChild(x);
      d.onclick = function () { tick(r); };
      box.appendChild(d);
    });
    var nd = R.filter(function (r) { return r.done; }).length;
    $("shopClear").hidden = !nd; $("shopClear").textContent = "🧹 Clear the " + nd + " bought";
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
    var n = $("shopName"), q = $("shopQty"), name = n.value.trim();
    if (!name) { note("Type what you need first."); n.focus(); return; }
    act({ do: "add", name: name, qty: q.value }).then(function (j) {
      if (!j) return; n.value = ""; q.value = "";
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
