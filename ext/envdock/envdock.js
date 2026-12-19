/* ext/envdock/envdock.js — 3.462.0: 🌍 ENVIRONMENTS (window.H3Env). Tim (19 Dec, verbatim): "add an environment docker, put the button in
 * the menu icon only docker, add assets, people(extras), animals, vehicles, location to the environment docker, each location can have
 * assets, like a fish tank with octopuss in the restaurant, or characters lounge, or dolphin at seaworld, or horse on a farm , etc etc, user
 * will be able to add locations and assets,people and animals and vehicles to the location" + "i am hoping to bring this all together to
 * build a full movie with a self writing story with a little guidance".
 *  - 📍 Locations · 🎒 Assets · 🧍 People (extras) · 🐾 Animals · 🚗 Vehicles - a list each (find, ＋ New), one library for every character
 *    (routes/envLibrary.js -> lib/envLibrary.js, core.BASE/envlibrary/).
 *  - The editor: name, notes (what it is like), 📷 pictures (up to 8; 👁 the vision model's words; ✕), 💾 Save, 🗑 Delete.
 *  - A location: HERE - the things in it (chips, ✕ takes one out), ＋ add one from the library, or ＋ a new asset / person / animal / vehicle
 *    made there and put in at once.
 *  - window.H3Env = {refresh, open(id), state} · pure (Node: scripts/test-env462.js): filterOf(entries, kind, find), subOf(entry, entries).
 */
(function (root) {
  "use strict";
  const ICON = { location: "📍", asset: "🎒", person: "🧍", animal: "🐾", vehicle: "🚗" };
  const WORD = { location: "location", asset: "asset", person: "person (an extra)", animal: "animal", vehicle: "vehicle" };
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  /** the list for a tab and the find box (pure) */
  function filterOf(entries, kind, find) {
    const f = String(find || "").toLowerCase().trim();
    return (entries || []).filter((e) => e.kind === kind && (!f || (e.name + " " + (e.notes || "")).toLowerCase().includes(f)))
      .sort((a, b) => a.name.localeCompare(b.name));
  }
  /** the small line under a card's name (pure): a location's things, a thing's locations */
  function subOf(e, entries) {
    if (e.kind === "location") { const n = (e.here || []).length; return n ? n + (n === 1 ? " thing here" : " things here") : "nothing here yet"; }
    const at = (entries || []).filter((x) => x.kind === "location" && (x.here || []).includes(e.id)).map((x) => x.name);
    return at.length ? "at " + at.slice(0, 2).join(", ") + (at.length > 2 ? " +" + (at.length - 2) : "") : "not in a location yet";
  }
  const pure = { filterOf, subOf };
  if (typeof module !== "undefined" && module.exports && !root.document) { module.exports = pure; return; }

  const doc = root.document, $ = (id) => doc.getElementById(id);
  const st = { kind: "location", find: "", sel: "", entries: [], busy: false };
  const note = (t) => { const n = $("evdNote"); if (n) n.textContent = t || ""; };
  const pic = (e, p) => `/api/env/file?id=${encodeURIComponent(e.id)}&pid=${encodeURIComponent(p.id)}`;
  async function api(url, body, form) {
    const r = await root.fetch(url, body || form ? { method: "POST", headers: form ? undefined : { "Content-Type": "application/json" }, body: form || JSON.stringify(body) } : undefined);
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.ok === false) throw new Error(j.error || "HTTP " + r.status);
    if (j.entries) st.entries = j.entries;
    return j;
  }
  const byId = (id) => st.entries.find((e) => e.id === id) || null;
  async function refresh() { try { await api("/api/env"); } catch (e) { note("⚠ " + e.message); } paint(); }

  function paint() {
    for (const b of doc.querySelectorAll("#evdTabs [data-kind]")) b.classList.toggle("on", b.dataset.kind === st.kind);
    const L = $("evdList"); if (!L) return;
    const items = filterOf(st.entries, st.kind, st.find);
    L.innerHTML = items.length ? items.map((e) => {
      const p = (e.pictures || [])[0];
      return `<div class="envcard${e.id === st.sel ? " on" : ""}" data-id="${esc(e.id)}" title="${esc(e.notes || e.name)}">`
        + (p ? `<img src="${pic(e, p)}" alt="">` : `<span class="noimg">${ICON[e.kind]}</span>`)
        + `<div style="min-width:0"><div class="nm">${esc(e.name)}</div><div class="sub">${esc(subOf(e, st.entries))}</div></div></div>`;
    }).join("") : `<div class="dim" style="padding:6px">No ${WORD[st.kind]}s yet - ＋ New.</div>`;
    paintEdit();
  }
  function chip(x) { const p = (x.pictures || [])[0]; return `<span class="envchip" data-id="${esc(x.id)}" title="${esc(x.notes || "")}">${p ? `<img src="${pic(x, p)}" alt="">` : ICON[x.kind]} ${esc(x.name)} <button class="ghost envout" type="button" title="Take it out of this location (it stays in the library)" style="padding:0 4px">✕</button></span>`; }
  function paintEdit() {
    const E = $("evdEdit"); if (!E) return;
    const e = byId(st.sel);
    if (!e) { E.innerHTML = `<div class="dim" style="padding:8px">Pick one on the left, or ＋ New. A character at a location (its day says so, or it goes there in a talk) is shot there - the location's picture and the things there it names ride along as references.</div>`; return; }
    const here = e.kind === "location" ? (e.here || []).map(byId).filter(Boolean) : [];
    const can = e.kind === "location" ? st.entries.filter((x) => x.kind !== "location" && !(e.here || []).includes(x.id)) : [];
    const opts = ["asset", "person", "animal", "vehicle"].map((k) => { const g = can.filter((x) => x.kind === k); return g.length ? `<optgroup label="${ICON[k]} ${esc(WORD[k])}">${g.map((x) => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join("")}</optgroup>` : ""; }).join("");
    E.innerHTML = `<div style="display:flex;gap:6px;align-items:center"><span style="font-size:20px">${ICON[e.kind]}</span>`
      + `<input id="evdName" type="text" value="${esc(e.name)}" style="flex:1;font-weight:600" aria-label="Name">`
      + `<button class="ghost gbtn" id="evdSave" type="button" title="Save the name and notes">💾 Save</button>`
      + `<button class="ghost gbtn" id="evdDel" type="button" title="Delete it (and its pictures)">🗑</button></div>`
      + `<textarea id="evdNotes" rows="3" placeholder="${e.kind === "location" ? "what it is like - an old seafood restaurant, dim, a big tank by the bar…" : "what it is - a red octopus, friendly, in the tank…"}" aria-label="Notes">${esc(e.notes || "")}</textarea>`
      + `<div class="envpics">${(e.pictures || []).map((p) => `<div class="envpic" data-pid="${esc(p.id)}"><img src="${pic(e, p)}" alt="">`
        + `<button class="ghost pbtn envlook" type="button" title="👁 Let the vision model describe it (the words go into its shots)" style="left:2px">👁</button>`
        + `<button class="ghost pbtn envunpic" type="button" title="Remove this picture" style="right:2px">✕</button><div class="looks">${esc(p.looks || "")}</div></div>`).join("")}`
      + `<label class="ghost gbtn" style="cursor:pointer;align-self:center" title="Add pictures (PNG, JPEG or WebP - up to 8)">📷 Add picture…<input id="evdPicIn" type="file" accept="image/png,image/jpeg,image/webp" multiple style="display:none"></label></div>`
      + (e.kind === "location" ? `<div><b>Here</b> <span class="dim" style="font-size:11px">- the things in this place: a character here can use, feed, ride or talk to them</span></div>`
        + `<div class="envchips" id="evdHere">${here.map(chip).join("") || '<span class="dim">nothing yet</span>'}</div>`
        + `<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><select id="evdAddHere" aria-label="Add one from the library"><option value="">＋ add from the library…</option>${opts}</select>`
        + ["asset", "person", "animal", "vehicle"].map((k) => `<button class="ghost gbtn envnewhere" data-kind="${k}" type="button" title="A new ${esc(WORD[k])}, put here at once">＋ ${ICON[k]}</button>`).join("") + `</div>`
        : `<div class="dim" style="font-size:11px">${esc(subOf(e, st.entries))} - put it in a location from the 📍 Locations tab.</div>`);
  }
  async function create(kind, title) {
    const name = await root.H3Ask.text(title || `＋ New ${WORD[kind]}`, "Its name", "");
    if (!name || !String(name).trim()) return null;
    try { const j = await api("/api/env", { kind, name: String(name).trim() }); return j.entry; } catch (e) { note("⚠ " + e.message); return null; }
  }
  async function saveHere(e, here) { try { await api("/api/env", { id: e.id, here }); } catch (er) { note("⚠ " + er.message); } paint(); }
  function wire() {
    const T = $("evdTabs"); if (!T || T.dataset.wired) return; T.dataset.wired = "1";
    T.addEventListener("click", (ev) => { const b = ev.target.closest("[data-kind]"); if (!b) return; st.kind = b.dataset.kind; st.sel = ""; paint(); });
    $("evdFind").addEventListener("input", (ev) => { st.find = ev.target.value; paint(); });
    $("evdNew").addEventListener("click", async () => { const e = await create(st.kind); if (e) { st.sel = e.id; note(`${ICON[e.kind]} ${e.name} added`); } paint(); });
    $("evdList").addEventListener("click", (ev) => { const c = ev.target.closest(".envcard"); if (!c) return; st.sel = c.dataset.id; paint(); });
    const E = $("evdEdit");
    E.addEventListener("click", async (ev) => {
      const e = byId(st.sel); if (!e) return;
      if (ev.target.id === "evdSave") { try { await api("/api/env", { id: e.id, name: $("evdName").value, notes: $("evdNotes").value }); note("💾 saved"); } catch (er) { note("⚠ " + er.message); } paint(); return; }
      if (ev.target.id === "evdDel") { if (!(await root.H3Ask.ok(`Delete ${e.name} and its pictures? It also leaves every location it is in.`, "🗑 Delete"))) return; try { await api("/api/env/do", { do: "remove", id: e.id }); st.sel = ""; note("🗑 deleted"); } catch (er) { note("⚠ " + er.message); } paint(); return; }
      const pd = ev.target.closest(".envpic");
      if (pd && ev.target.classList.contains("envunpic")) { try { await api("/api/env/do", { do: "unpicture", id: e.id, pid: pd.dataset.pid }); } catch (er) { note("⚠ " + er.message); } paint(); return; }
      if (pd && ev.target.classList.contains("envlook")) { note("👁 looking…"); try { await api("/api/env/do", { do: "look", id: e.id, pid: pd.dataset.pid }); note("👁 described"); } catch (er) { note("⚠ " + er.message); } paint(); return; }
      const out = ev.target.closest(".envout");
      if (out) { const id = out.closest(".envchip").dataset.id; return saveHere(e, (e.here || []).filter((x) => x !== id)); }
      const nh = ev.target.closest(".envnewhere");
      if (nh) { const x = await create(nh.dataset.kind, `＋ New ${WORD[nh.dataset.kind]} in ${e.name}`); if (x) { note(`${ICON[x.kind]} ${x.name} is in ${e.name} - add its picture on the ${x.kind === "person" ? "🧍 People" : x.kind === "asset" ? "🎒 Assets" : x.kind === "animal" ? "🐾 Animals" : "🚗 Vehicles"} tab`); return saveHere(e, (e.here || []).concat(x.id)); } }
    });
    E.addEventListener("change", async (ev) => {
      const e = byId(st.sel); if (!e) return;
      if (ev.target.id === "evdAddHere" && ev.target.value) return saveHere(e, (e.here || []).concat(ev.target.value));
      if (ev.target.id === "evdPicIn") {
        const files = [...(ev.target.files || [])];
        for (const f of files) {
          note("📷 " + f.name + " …");
          const fd = new root.FormData(); fd.append("id", e.id); fd.append("file", f, f.name);
          try { await api("/api/env/picture", null, fd); } catch (er) { note("⚠ " + er.message); paint(); return; }
        }
        note(files.length ? "📷 added - 👁 on a picture lets the vision model describe it" : ""); paint();
      }
    });
  }
  async function boot() { wire(); await refresh(); }
  root.H3Env = Object.assign({ refresh, state: st, open: (id) => { const e = byId(id); if (e) { st.kind = e.kind; st.sel = id; paint(); } } }, pure);
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", boot); else boot();
})(typeof window !== "undefined" ? window : globalThis);
