/* bitGen Studio — static/refwant.js (3.499.0): 🖼 "CAN I HAVE THAT?" - the card under a character's reply when it asks Tim for something it
 * likes in his reference pictures (window.H3RefWant). Tim (22 Dec): "if they like something they ask, can i have (reference picture) and user
 * can agree or disagree, if user agrees add to assets or wardrobe if it is clothing automatically for that character".
 *   card(el, want, who, opt)  the picture, "Riley asks: can I have the red dress?", ✓ Yes, it's yours / ✗ No. ✓ = POST /api/characters/refwant
 *                             (lib/refWants.js: into its 👗 wardrobe or 🎒 assets with the picture); the card then says where it went. The
 *                             answer is kept on the want (want.done) so a chat that paints again shows it decided.
 * Used by the prompt chat (static/index.html, with the event cards) and the ✨ quick prompt (static/quickchat.js). */
(function (root) {
  "use strict";
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const where = (k) => (k === "wear" ? "👗 wardrobe" : "🎒 things");
  function html(w, who) {
    const pic = `<img src="${esc(w.url)}" alt="" style="width:64px;height:64px;object-fit:cover;border-radius:6px;flex:none" loading="lazy">`;
    const ask = `<span class="rwask"><b>${esc(who || "They")}</b> asks: can I have the <b>${esc(w.thing)}</b>? <span class="dim" style="font-size:11px">(your reference picture ${esc(w.n)} - into ${where(w.kind)})</span></span>`;
    return `<div class="rwcard" data-rw="${esc(w.id)}" style="margin:6px 0 2px;padding:6px 8px;border:1px solid ${w.done ? "var(--line,#3a342a)" : "var(--tiger,#f59e2c)"};border-radius:8px;display:flex;gap:8px;align-items:center;flex-wrap:wrap${w.done ? ";opacity:.85" : ""}">`
      + pic + `<span style="flex:1;min-width:160px">${ask}<br><span class="rwdone dim" style="font-size:11.5px"${w.done ? "" : " hidden"}>${esc(w.done || "")}</span></span>`
      + `<span class="rwbtns" style="display:${w.done ? "none" : "inline-flex"};gap:4px"><button type="button" class="ghost gbtn rwyes" title="Yes - it goes into their ${where(w.kind)} with this picture">✓ Yes, it's yours</button>`
      + `<button type="button" class="ghost gbtn rwno" title="No - they will not ask for it again">✗ No</button></span></div>`;
  }
  function card(el, w, who, opt) {
    if (!el || !w || !w.id) return null;
    const box = el.querySelector(".ctext") || el;
    const old = box.querySelector(`.rwcard[data-rw="${w.id}"]`); if (old) old.remove();
    const wrap = root.document.createElement("div"); wrap.innerHTML = html(w, who); const c = wrap.firstElementChild; box.appendChild(c);
    const q = (k) => c.querySelector(k);
    const done = (t) => { w.done = t; q(".rwbtns").style.display = "none"; const d = q(".rwdone"); d.hidden = false; d.textContent = t; c.style.opacity = "0.85"; c.style.borderColor = "var(--line,#3a342a)"; };
    const go = async (yes) => {
      q(".rwyes").disabled = q(".rwno").disabled = true;
      try {
        const r = await root.fetch("/api/characters/refwant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: (opt && opt.name) || who, id: w.id, yes }) });
        const j = await r.json(); if (!j.ok) throw new Error(j.error || "it did not go through");
        done(j.status === "yes" ? `✓ in ${who || j.name}'s ${where(j.kind)}${j.picture ? " with the picture" : " (the picture had left the reference docker - the line only)"}` : "✗ you said no - they will not ask for it again");
        if (opt && opt.onDecide) opt.onDecide(j);
      } catch (e) { q(".rwyes").disabled = q(".rwno").disabled = false; const d = q(".rwdone"); d.hidden = false; d.textContent = "⚠ " + e.message; }
    };
    if (!w.done) { q(".rwyes").onclick = () => go(true); q(".rwno").onclick = () => go(false); }
    return c;
  }
  root.H3RefWant = { card, html };
})(typeof window !== "undefined" ? window : globalThis);
