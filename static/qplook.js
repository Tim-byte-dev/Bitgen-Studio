// bitGen Studio — static/qplook.js (3.416.0): 👗💧 A SPECIALIST'S LOOK RIGHT NOW - right-click its name in the ✨ quick prompt ▸ 👗 Their
// look: what it has on and how its hair is (lib/characterLook.js - the clock dries wet hair, unbrushed hair gets messy), and the changes Tim
// can make himself: 🪮 brush, 💨 dry, 🚿 shower (then fresh clothes), 👗 change into one of its wardrobe, ↺ a fresh start.
// The 🤳 selfie button's tip says the look too (quickchat.js tipFor).
//   GET  /api/characters/look/:name  ·  POST /api/characters/look/:name {event, outfit}  (routes/characterTalk.js)
// Pure (scripts/test-look416.js): ACTS, rowsHtml, tipOf.
(function (root) {
  "use strict";
  const doc = root.document;
  const $ = (id) => doc && doc.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const ACTS = [
    ["brush", "🪮 Brush their hair"],
    ["dry", "💨 Dry their hair"],
    ["shower", "🚿 A shower (then fresh clothes)"],
    ["reset", "↺ A fresh start (dry, brushed)"],
  ];
  /** the menu's rows for a look {line, outfit, wardrobe} */
  function rowsHtml(look) {
    const L = look || {}, w = (L.wardrobe || []).slice(0, 24);
    return `<div class="qpwhd">👗 ${esc(L.line || "no look yet - it starts with the next selfie")}</div>` + (L.hungry ? `<div class="qpwhd">🍎 hungry - ${esc(L.hungry)} since they ate</div>` : "") + `<div class="qpwsep"></div>`
      + ACTS.map(([k, t]) => `<div class="qpwrow" data-look="${k}" role="menuitem"><span>${esc(t)}</span></div>`).join("")
      + (w.length ? `<div class="qpwsep"></div><div class="qpwhd">👗 Change into</div>` + w.map((x) => `<div class="qpwrow${x === L.outfit ? " on" : ""}" data-wear="${esc(x)}" role="menuitemradio" aria-checked="${x === L.outfit}"><span>${x === L.outfit ? "✓ " : ""}${esc(x)}</span></div>`).join("")
        : `<div class="qpwhd">(nothing in their 👗 wardrobe yet - ✏ Edit ▸ Wardrobe)</div>`);
  }
  /** the selfie button's tip */
  function tipOf(look) { return look && look.line ? "Right now: " + look.line : ""; }
  const get = async (name) => { const r = await root.fetch("/api/characters/look/" + encodeURIComponent(name)); const j = await r.json().catch(() => ({})); if (!r.ok || j.ok === false) throw new Error(j.error || "HTTP " + r.status); return j; };
  const change = async (name, event, outfit) => { const r = await root.fetch("/api/characters/look/" + encodeURIComponent(name), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event, outfit: outfit || "" }) }); const j = await r.json().catch(() => ({})); if (!r.ok || j.ok === false) throw new Error(j.error || "HTTP " + r.status); return j; };
  function close() { const e = $("qpLookPop"); if (e) e.remove(); }
  /** the menu at x, y (o.onLook(look) after a change) */
  async function open(name, x, y, o) {
    close(); const W = root.H3QpWho; if (W && W.css) W.css();
    const m = doc.createElement("div"); m.id = "qpLookPop"; m.className = "qpwctx"; m.setAttribute("role", "menu"); m.setAttribute("aria-label", "Their look");
    m.innerHTML = `<div class="qpwhd">👗 ${esc(name)} …</div>`;
    doc.body.appendChild(m); m.style.left = Math.max(4, x) + "px"; m.style.top = Math.max(4, y) + "px";
    const fit = () => { const r = m.getBoundingClientRect(); m.style.left = Math.max(4, Math.min(x, root.innerWidth - r.width - 4)) + "px"; m.style.top = Math.max(4, Math.min(y, root.innerHeight - r.height - 4)) + "px"; };
    let look; try { look = await get(name); } catch (e) { m.innerHTML = `<div class="qpwhd">⚠ ${esc(e.message)}</div>`; fit(); return m; }
    if (!m.isConnected) return m;
    m.innerHTML = rowsHtml(look); fit();
    m.oncontextmenu = (e) => e.preventDefault();
    m.onclick = async (e) => {
      const r = e.target.closest("[data-look],[data-wear]"); if (!r) return;
      try { const j = r.dataset.wear ? await change(name, "dress", r.dataset.wear) : await change(name, r.dataset.look); close(); if (o && o.onLook) o.onLook(j); }
      catch (er) { m.innerHTML = `<div class="qpwhd">⚠ ${esc(er.message)}</div>`; }
    };
    setTimeout(() => doc.addEventListener("mousedown", function off(ev) { if (!m.contains(ev.target)) { close(); doc.removeEventListener("mousedown", off); } }), 0);
    return m;
  }
  root.H3QpLook = { ACTS, rowsHtml, tipOf, get, change, open, close };
})(typeof window !== "undefined" ? window : globalThis);
