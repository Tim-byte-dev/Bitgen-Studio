/* ext/acctdock/acctinv.js — 3.391.0: 🧺 the SHOPPING LIST and 📦 the INVENTORY tabs of 📒 Accounts (window.H3AcctInv, used by acctdock.js
 * through ctx() like the 🏦 Bank tab). The data: lib/inventory.js via routes/inventory.js (/api/inv/...).
 * Tim (15 Dec, verbatim): "could we also add a shopping list? have sam suggest things that i need or like, or things that i am running
 * out off - keep an inventory of what we have, what we buy, what we need to buy ... all tabs in accounts docker". His answer: 🏠 Home
 * and each business kept separate - so both tabs have their OWN picker (🏠 Home · My business · each business), not the books' one:
 * Home never touches any books.
 *   🧺 Shopping   ＋ add (an item you keep or free text; Enter adds), "Running low" (items at their reorder level not on the list - ＋ one /
 *                 ＋ all), the list: ☐ tick = ✓ bought (an item's quantity comes IN), ☑ again = not bought (taken back), ✕, 🧹 clear bought.
 *   📦 Inventory  the items: on hand, reorder at, ♥, − used / ＋ bought one, 🧺 on the list, ✎ edit, 🗑; All / Low / ♥ filters; ＋ New item;
 *                 📋 Stocktake (type what is there, 💾 save the count); 🕘 the last movements.
 * Pure (Node: scripts/test-inv391.js): fmtQty, whyText, filterItems, setChips. */
(function (root) {
  "use strict";
  const escH = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  /** 2 -> "2", 1.5 kg -> "1.5 kg", 3 pack -> "3 pack" */
  const fmtQty = (q, unit) => (q == null || q === "" ? "" : String(Math.round(Number(q) * 1000) / 1000) + (unit && unit !== "each" ? " " + unit : ""));
  const WHY = { low: "running low", rhythm: "about time", liked: "♥ you like it", added: "", sam: "🗂 Sam" };
  const whyText = (w) => (w in WHY ? WHY[w] : String(w || ""));
  const MOVE = { buy: "bought", use: "used", sell: "sold", "return-in": "returned to us", "return-out": "returned to the supplier", count: "counted", waste: "wasted" };
  /** the items a filter shows: all | low | liked */
  const filterItems = (items, f) => (items || []).filter((i) => (f === "low" ? i.low : f === "liked" ? i.liked : true));
  /** the picker: 🏠 Home · 🏢 My business · each business (a count of what is low / on the list beside it) */
  const setChips = (sets, cur) => (sets || []).map((s) => `<button type="button" data-invset="${escH(s.id)}" class="${s.id === cur ? "on" : ""}" title="${escH(s.id === "home" ? "Your home - groceries, household things (never in any books)" : "The stock of " + s.name)}">${escH((s.icon || "") + " " + s.name)}${s.open ? ` · ${s.open} to buy` : ""}${s.low ? ` · <b>${s.low} low</b>` : ""}</button>`).join("");
  const pure = { fmtQty, whyText, filterItems, setChips, MOVE };
  if (typeof module !== "undefined" && module.exports && !root.document) { module.exports = pure; return; }

  const doc = root.document, $ = (id) => doc.getElementById(id);
  const I = { set: null, sets: [], v: null, filter: "all", take: false };
  const enc = encodeURIComponent;
  const setOf = (c) => { if (I.set == null) I.set = c.store.get("invSet", "home"); return I.set; };
  const api = (c, u, body, method) => c.api(u, body ? Object.assign({}, body, { biz: undefined }) : body, method);
  async function load(c) {
    const set = setOf(c);
    I.sets = (await c.api("/api/inv/sets")).sets || [];
    if (!I.sets.some((s) => s.id === set)) { I.set = "home"; c.store.set("invSet", "home"); }
    I.v = await c.api("/api/inv/" + enc(I.set));
    return I.v;
  }
  const money = (c, cents) => (cents == null ? "" : "$" + c.dollars(cents));

  /* ---------------- 🧺 Shopping ---------------- */
  async function shop(c) {
    const esc = c.esc, v = await load(c), open = v.list.filter((l) => !l.done), done = v.list.filter((l) => l.done);
    const who = v.home ? "your home" : (I.sets.find((s) => s.id === I.set) || {}).name || I.set;
    const low = v.lowNotListed.length ? `<div class="invlow">Running low: ${v.lowNotListed.map((i) => `<button type="button" class="ghost" data-invlowadd="${esc(i.id)}" title="Put it on the list">＋ ${esc(i.name)} <i>(${esc(fmtQty(i.onHand, i.unit))} left)</i></button>`).join(" ")}${v.lowNotListed.length > 1 ? ` <button type="button" class="ghost" data-invaddlow>＋ All of them</button>` : ""}</div>` : "";
    const row = (l) => `<tr class="${l.done ? "invdone" : ""}" data-invline="${esc(l.id)}"><td style="width:26px"><input type="checkbox" data-invtick="${esc(l.id)}"${l.done ? " checked" : ""} title="${l.done ? "Not bought after all (it comes off what you have)" : "✓ Bought"}" aria-label="Bought ${esc(l.name)}"></td>`
      + `<td class="p">${esc(l.name)}${l.item ? "" : ' <i class="invfree" title="Not an item you keep - ticked, nothing is counted in">·</i>'}${l.note ? ` <i>${esc(l.note)}</i>` : ""}</td><td class="n">${esc(fmtQty(l.qty, l.unit))}</td>`
      + `<td>${l.why !== "added" ? `<span class="invwhy ${esc(l.why)}">${esc(whyText(l.why))}</span>` : ""}</td><td class="act"><button type="button" data-invrm="${esc(l.id)}" title="Take it off the list">✕</button></td></tr>`;
    return c.head("🧺 Shopping list", `What ${who} needs. Tick a line when it is bought - an item you keep has its quantity counted in.`)
      + `<div class="acfilters invsets">${setChips(I.sets, I.set)}</div>`
      + `<div class="acrow invbar"><input id="invAddName" list="invNames" placeholder="What do you need? (Enter adds)" autocomplete="off" style="width:260px"><input id="invAddQty" type="number" min="0" step="any" placeholder="1" title="How many (empty = 1, or the item's usual reorder quantity)" style="width:64px"><button type="button" class="ghost" id="invAddBtn">＋ Add</button></div>`
      + `<datalist id="invNames">${v.items.map((i) => `<option value="${esc(i.name)}">`).join("")}</datalist>` + low
      + (v.list.length ? `<table class="actab invlist"><thead><tr><th></th><th>To buy</th><th class="n">How many</th><th>Why</th><th></th></tr></thead><tbody>${open.map(row).join("")}${done.map(row).join("")}</tbody></table>`
        : `<div class="acnote">The list is empty. Type what you need above - or set a "reorder at" on your items (📦 Inventory) and they come here by themselves when they run low.</div>`)
      + (done.length ? `<div class="acrow invbar" style="margin-top:6px"><button type="button" class="ghost" data-invclear>🧹 Clear the ${done.length} bought</button></div>` : "");
  }
  async function addTyped(c) {
    const n = $("invAddName"), q = $("invAddQty"), name = n.value.trim();
    if (!name) { c.msg("Type what you need first", true); n.focus(); return; }
    const r = await api(c, "/api/inv/" + enc(I.set) + "/list", { do: "add", name, qty: q.value });
    await repaint(c, r.merged ? `🧺 ${r.entry.name} was on the list already - now ${fmtQty(r.entry.qty, r.entry.unit)}` : `🧺 ${r.entry.name} on the list`);
    const n2 = $("invAddName"); if (n2) n2.focus();
  }

  /* ---------------- 📦 Inventory ---------------- */
  async function inv(c) {
    const esc = c.esc, v = await load(c), biz = !v.home, L = filterItems(v.items, I.filter);
    const F = [["all", `All (${v.items.length})`], ["low", `Low (${v.counts.low})`], ["liked", "♥ Liked"]];
    const head = `<tr><th>Item</th><th>Kind</th><th class="n">On hand</th><th class="n">Reorder at</th>${biz ? '<th class="n">Cost</th><th class="n">Price</th>' : ""}<th>♥</th><th></th></tr>`;
    const row = (i) => `<tr class="${i.low ? "invlowrow" : ""}" data-invitem="${esc(i.id)}"><td class="p">${esc(i.name)}${i.low ? ' <span class="acstamp overdue">low</span>' : ""}${i.listed ? ' <span title="On the shopping list">🧺</span>' : ""}${biz && i.sku ? ` <i>${esc(i.sku)}</i>` : ""}</td><td>${esc(i.category)}</td>`
      + `<td class="n">${I.take ? `<input class="invcount" type="number" min="0" step="any" data-invcount="${esc(i.id)}" value="${esc(i.onHand)}" aria-label="Counted ${esc(i.name)}"> ${esc(i.unit === "each" ? "" : i.unit)}` : esc(fmtQty(i.onHand, i.unit))}</td>`
      + `<td class="n">${i.reorderAt == null ? "–" : esc(fmtQty(i.reorderAt, i.unit))}</td>${biz ? `<td class="n">${esc(money(c, i.cost))}</td><td class="n">${esc(money(c, i.price))}</td>` : ""}`
      + `<td><button type="button" class="invheart${i.liked ? " on" : ""}" data-invlike="${esc(i.id)}" title="${i.liked ? "You like it (Sam will know)" : "Mark as one you like"}">${i.liked ? "♥" : "♡"}</button></td>`
      + `<td class="act"><button type="button" data-invuse="${esc(i.id)}" title="Used one (${esc(fmtQty(1, i.unit))})">−</button><button type="button" data-invbuy="${esc(i.id)}" title="Bought one (${esc(fmtQty(1, i.unit))})">＋</button>`
      + `<button type="button" data-invlist="${esc(i.id)}" title="Put it on the shopping list">🧺</button><button type="button" data-invedit="${esc(i.id)}" title="Change it">✎</button><button type="button" data-invdel="${esc(i.id)}" title="Delete it (and its history)">🗑</button></td></tr>`;
    const hist = v.moves.slice(0, 15).map((m) => `<tr><td>${esc(m.date)}</td><td>${esc(m.name)}</td><td class="n">${m.qty > 0 ? "+" : ""}${esc(fmtQty(m.qty, (v.items.find((i) => i.id === m.item) || {}).unit))}</td><td>${esc(MOVE[m.why] || m.why)}${m.why === "count" ? ` (${esc(m.counted)})` : ""}${m.ref && m.ref.startsWith("list:") ? " from the list" : ""}${m.note ? ` - <i>${esc(m.note)}</i>` : ""}</td></tr>`).join("");
    return c.head("📦 Inventory", v.home ? "What you have at home - set a reorder level and it goes on the 🧺 list when it gets that low." : "The business's stock. (From the next release a receipt or invoice line with an item moves it and the books.)")
      + `<div class="acfilters invsets">${setChips(I.sets, I.set)}</div>`
      + `<div class="acrow invbar"><button type="button" class="ghost" id="invNew">＋ New item</button>`
      + (I.take ? `<button type="button" class="go" id="invTakeSave">💾 Save the count</button><button type="button" class="ghost" id="invTakeCancel">Cancel</button><i>Type what is there now - only the changed ones are kept.</i>`
        : `<button type="button" class="ghost" id="invTake" title="Count everything and type what is really there">📋 Stocktake</button>`)
      + `<span class="acfilters" style="margin:0 0 0 8px">${F.map(([k, t]) => `<button type="button" data-invfilter="${k}" class="${I.filter === k ? "on" : ""}">${esc(t)}</button>`).join("")}</span></div>`
      + (L.length ? `<table class="actab invitems"><thead>${head}</thead><tbody>${L.map(row).join("")}</tbody></table>`
        : `<div class="acnote">${v.items.length ? "Nothing here with this filter." : "No items yet - ＋ New item. Only what you want to keep track of: milk, coffee, printer paper …"}</div>`)
      + (hist ? `<div class="bank-h4">🕘 Lately</div><table class="actab invhist"><tbody>${hist}</tbody></table>` : "");
  }
  function itemForm(c, it0) {
    const esc = c.esc, it = it0 || {}, biz = !I.v.home, U = I.v.units;
    const dl = (k) => (it[k] == null ? "" : (Number(it[k]) / 100).toFixed(2));
    const f = (id, lbl, html) => `<label class="f">${esc(lbl)}${html.replace("<x", `<input id="${id}"`)}</label>`;
    c.dialog(it.id ? "✎ " + it.name : "＋ New item " + (I.v.home ? "(🏠 Home)" : "(" + ((I.sets.find((s) => s.id === I.set) || {}).name || "") + ")"),
      f("invfName", "Name", `<x value="${esc(it.name || "")}" style="width:220px">`) + `<label class="f">Unit<select id="invfUnit">${U.map((u) => `<option${u === (it.unit || "each") ? " selected" : ""}>${u}</option>`).join("")}</select></label>`
      + f("invfCat", "Kind (dairy, cleaning, office …)", `<x value="${esc(it.category || "")}" style="width:170px">`) + "<br>"
      + f("invfOn", "On hand now", `<x type="number" min="0" step="any" class="n" value="${esc(it.onHand == null ? 0 : it.onHand)}">`)
      + f("invfAt", "Reorder at (empty = never)", `<x type="number" min="0" step="any" class="n" value="${esc(it.reorderAt == null ? "" : it.reorderAt)}">`)
      + f("invfQty", "Buy how many then", `<x type="number" min="0" step="any" class="n" value="${esc(it.reorderQty == null ? "" : it.reorderQty)}">`)
      + `<label class="f">&nbsp;<span><input type="checkbox" id="invfLike"${it.liked ? " checked" : ""}> ♥ I like it</span></label><br>`
      + f("invfSup", biz ? "Supplier" : "Where from (shop)", `<x value="${esc(it.supplier || "")}" style="width:200px">`)
      + (biz ? f("invfSku", "SKU / code", `<x value="${esc(it.sku || "")}" style="width:110px">`) + f("invfCost", "Cost $ (each, incl. GST)", `<x class="n" value="${esc(dl("cost"))}">`) + f("invfPrice", "Price $ (each, incl. GST)", `<x class="n" value="${esc(dl("price"))}">`) : "")
      + "<br>" + f("invfNotes", "Notes", `<x value="${esc(it.notes || "")}" style="width:420px">`),
      async () => {
        const item = { id: it.id || undefined, name: $("invfName").value, unit: $("invfUnit").value, category: $("invfCat").value, onHand: $("invfOn").value, reorderAt: $("invfAt").value,
          reorderQty: $("invfQty").value, liked: $("invfLike").checked, supplier: $("invfSup").value, notes: $("invfNotes").value };
        if (biz) Object.assign(item, { sku: $("invfSku").value, cost: $("invfCost").value, price: $("invfPrice").value });
        const r = await api(c, "/api/inv/" + enc(I.set) + "/items", { item });
        if (!it.id) I.filter = "all";   // a new one is never hidden by the Low / ♥ filter
        await repaint(c, `✔ ${r.item.name} kept - ${fmtQty(r.item.onHand, r.item.unit)} on hand` + (r.listed ? " · 🧺 it is low, so it went on the shopping list" : ""));
      }, () => { const n = $("invfName"); if (n) n.focus(); });
  }

  /* ---------------- clicks ---------------- */
  /** paint again, THEN say what happened (show() clears the message line when it is done) */
  const repaint = async (c, text, bad) => { await c.show(); if (text) c.msg(text, bad); };
  async function moveOne(c, id, why) {
    const it = I.v.items.find((i) => i.id === id);
    const r = await api(c, "/api/inv/" + enc(I.set) + "/move", { item: id, qty: 1, why });
    return repaint(c, `${why === "buy" ? "＋" : "−"} ${it.name}: ${fmtQty(r.item.onHand, r.item.unit)} on hand` + (r.listed ? " · 🧺 low now - on the shopping list" : ""));
  }
  /** a click on the paper while 🧺 / 📦 is in front: true = handled */
  async function click(e, c) {
    const t = e.target, one = (s) => t.closest(s); let x;
    if ((x = one("[data-invset]"))) { I.set = x.dataset.invset; c.store.set("invSet", I.set); I.take = false; I.filter = "all"; await repaint(c); return true; }
    if (t.id === "invAddBtn") { await addTyped(c); return true; }
    if ((x = one("[data-invlowadd]"))) { const r = await api(c, "/api/inv/" + enc(I.set) + "/list", { do: "add", item: x.dataset.invlowadd, why: "low" }); await repaint(c, `🧺 ${r.entry.name} on the list`); return true; }
    if ((x = one("[data-invaddlow]"))) { const r = await api(c, "/api/inv/" + enc(I.set) + "/list", { do: "addLow" }); await repaint(c, `🧺 ${r.added.length} low things on the list`); return true; }
    if ((x = one("[data-invtick]"))) {
      const r = await api(c, "/api/inv/" + enc(I.set) + "/list", { do: "tick", id: x.dataset.invtick, done: x.checked });
      await repaint(c, x.checked ? `✓ ${r.entry.name} bought${r.item ? ` - ${fmtQty(r.item.onHand, r.item.unit)} on hand now` : ""}` : `↺ ${r.entry.name} back on the list${r.undone && r.item ? ` - ${fmtQty(r.item.onHand, r.item.unit)} on hand` : ""}`); return true;
    }
    if ((x = one("[data-invrm]"))) { await api(c, "/api/inv/" + enc(I.set) + "/list", { do: "remove", id: x.dataset.invrm }); await repaint(c); return true; }
    if ((x = one("[data-invclear]"))) { const r = await api(c, "/api/inv/" + enc(I.set) + "/list", { do: "clear" }); await repaint(c, `🧹 ${r.cleared} bought taken off the list`); return true; }
    if ((x = one("[data-invfilter]"))) { I.filter = x.dataset.invfilter; await repaint(c); return true; }
    if (t.id === "invNew") { itemForm(c, null); return true; }
    if (t.id === "invTake") { I.take = true; await repaint(c); return true; }
    if (t.id === "invTakeCancel") { I.take = false; await repaint(c); return true; }
    if (t.id === "invTakeSave") {
      const counts = [...doc.querySelectorAll("#acPaper [data-invcount]")].map((i) => ({ item: i.dataset.invcount, onHand: i.value }));
      const r = await api(c, "/api/inv/" + enc(I.set) + "/count", { counts }); I.take = false;
      await repaint(c, r.counted ? `📋 counted - ${r.counted} changed` : "📋 counted - nothing changed"); return true;
    }
    if ((x = one("[data-invuse]"))) { await moveOne(c, x.dataset.invuse, "use"); return true; }
    if ((x = one("[data-invbuy]"))) { await moveOne(c, x.dataset.invbuy, "buy"); return true; }
    if ((x = one("[data-invlist]"))) { const r = await api(c, "/api/inv/" + enc(I.set) + "/list", { do: "add", item: x.dataset.invlist }); await repaint(c, r.merged ? `🧺 ${r.entry.name} is on the list already` : `🧺 ${r.entry.name} on the list (${fmtQty(r.entry.qty, r.entry.unit)})`); return true; }
    if ((x = one("[data-invlike]"))) { const it = I.v.items.find((i) => i.id === x.dataset.invlike); await api(c, "/api/inv/" + enc(I.set) + "/items", { item: { id: it.id, liked: !it.liked } }); await repaint(c); return true; }
    if ((x = one("[data-invedit]"))) { itemForm(c, I.v.items.find((i) => i.id === x.dataset.invedit)); return true; }
    if ((x = one("[data-invdel]"))) {
      const it = I.v.items.find((i) => i.id === x.dataset.invdel);
      if (await c.yes(`Delete ${it.name} and its history? (A line for it on the shopping list stays, as plain text.)`, "Delete")) { await c.api("/api/inv/" + enc(I.set) + "/items/" + enc(it.id), null, "DELETE"); await repaint(c, `🗑 ${it.name} deleted`); }
      return true;
    }
    return false;
  }
  /** Enter in the ＋ box adds (wired once on the paper) */
  function wire() {
    const P = $("acPaper"); if (!P || P.dataset.invwired) return; P.dataset.invwired = "1";
    P.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" || !(e.target.id === "invAddName" || e.target.id === "invAddQty")) return;
      e.preventDefault(); const A = root.H3Accounts; if (A) addTyped(A.ctx()).catch((er) => A.ctx().msg("✗ " + er.message, true));
    });
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", wire); else wire();
  root.H3AcctInv = Object.assign({ shop, inv, click, itemForm, state: () => I }, pure);
})(typeof window !== "undefined" ? window : globalThis);
