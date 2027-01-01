/* static/charmind.js — 3.401.0: 🧠 THE THESIS PARTS OF A CHARACTER in the character editor (window.H3CharMind).
 * Tim (16 Dec, verbatim): "only sam(the assistant will have access to my emails )etc., add all the bitgen thesis parts of the character to
 * the character editor, assets,wardrobe,knowledge,history,fantasies,mistakes,goals". Tabs of the character dialog (#chDlg):
 *   🎒 Assets · 👗 Wardrobe (its notes above the clothing pictures) · 🎯 Goals (goals, hopes, ambition) · 💭 Fantasies · ✏ Mistakes ·
 *   📚 Knowledge · 🕘 History · 🧠 More (instructions, profile, about you, family, interests, places, behaviour, words, routine, events)
 * The files are the character's own (characters/<id>/bitgen/ - lib/characterNotes.js, routes/characterNotes.js) in the original bitGen's
 * format; its LLM reads them on every turn (lib/characterMind.js). A note row = thing | detail | date; it saves itself (on leaving a box,
 * ✕, ＋) - "✓ saved". Knowledge: Tim's entries are believed at once; 🌱 what it proposed waits for ✓ / ✕. History: the dated days,
 * 🔍 search, a day's talk, 🗑 forget a day (asked twice - kept in history/forgotten/, never recalled).
 *   3.418.0: 🏠 Home & places - Accommodation + the 🗺 Places table (place, km, 🚶 🚌 🚆 🚗 ✈ minutes; ~ = worked out - cellsOf / detailFrom)
 *   3.423.0: 🧬 LoRAs - them, or a home / room / place / asset / pet / interest line; file (ComfyUI's loras), weight, pictures / videos, trigger
 *   3.422.0: 📷 on every line of Assets, Accommodation, Rooms (new, 🏠) and Places - its pictures under it (👁 how it looks, ✕)
 *   3.419.0: 🎒 Assets also holds the 🧺 Inventory (counted); 📖 Bookshelf - links + PDF books (pdf.js reads the words in the page)
 *   open(host, tab, name)   tab = assets | home | shelf | wardrobe | goals | fantasies | mistakes | more | knowledge | history; name "" = not saved yet
 */
(function (root) {
  "use strict";
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const TABS = { assets: "🎒 Assets", home: "🏠 Home & places", shelf: "📖 Bookshelf", loras: "🧬 Model & LoRAs", wardrobe: "👗 Wardrobe", actions: "🎬 Actions", goals: "🎯 Goals", fantasies: "💭 Fantasies", mistakes: "✏ Mistakes", more: "🧠 More notes", knowledge: "📚 Knowledge", history: "🕘 History", likeness: "🪞 Likeness" };
  const PH = { "mistakes.info": ["what they got wrong", "what is right"], "assets.info": ["a thing they own", "detail"], "wardrobe.info": ["what they wear", "when / colour / detail"], "actions.info": ["what they do / how they pose", "detail"],
    "fantasies.info": ["a daydream", "detail"], "goals.info": ["a goal", "by when / why"], "family.info": ["name", "who they are"], "places.info": ["a place", "how far / what it is"], "accommodation.info": ["what it is (a flat, a house …)", "where / how big / who with"],
    "inventory.info": ["a thing (apples, cash, milk …)", "how many · where (2 · fridge, $85 · wallet)"],   // 3.419.0
    "rooms.info": ["a room (kitchen, bedroom …)", "what is in it, the light, the feel"] };   // 3.422.0
  // 3.418.0: 🗺 the places table - a place, its distance, the time each way (~ = worked out from the distance; - = no way to go like that)
  const WAYS = [["walk", "🚶", "walking"], ["bus", "🚌", "by bus"], ["train", "🚆", "by train"], ["car", "🚗", "by car"], ["plane", "✈", "by plane"]];
  /** a places.info detail -> the table's cells {km, walk: "5 min" | "~1 min" | "-" | "", …, note} */
  function cellsOf(detail) {
    const d = String(detail || ""), out = { km: "", note: "" }; let x;
    if ((x = /(\d+(?:\.\d+)?)\s*km\b/i.exec(d))) out.km = x[1];
    for (const [k] of WAYS) { const m = new RegExp("\\b" + k + "\\s+(~?\\s*(?:\\d+(?:\\.\\d+)?\\s*h(?:\\s*\\d+\\s*min)?|\\d+(?:\\.\\d+)?\\s*min)|-)", "i").exec(d); out[k] = m ? m[1].replace(/\s+/g, " ") : ""; }
    out.note = d.split("·").map((t) => t.trim()).filter((t) => t && !/^\d+(\.\d+)?\s*km$/i.test(t) && !/^(walk|bus|train|car|plane)\b/i.test(t)).join(" · ");
    return out;
  }
  /** the table's cells -> the detail line (a bare number = minutes; a typed time loses its ~) */
  function detailFrom(c) {
    const parts = []; if (String(c.km || "").trim()) parts.push(String(c.km).trim().replace(/\s*km$/i, "") + " km");
    for (const [k] of WAYS) { let v = String(c[k] || "").trim(); if (!v) continue; if (/^~?\s*\d+(\.\d+)?$/.test(v)) v = v.replace(/(\d+(\.\d+)?)$/, "$1 min"); parts.push(k + " " + v); }
    if (String(c.note || "").trim()) parts.push(String(c.note).trim());
    return parts.join(" · ");
  }
  function placeRow(l) {
    const c = cellsOf(l.detail), cell = (k, w, lab) => `<input class="mindpl" data-k="${k}" type="text" value="${esc(c[k])}" placeholder="${k === "km" ? "km" : "min"}" title="${esc(lab)}" aria-label="${esc(lab)}" style="width:${w}px${/^~/.test(c[k]) ? ";opacity:.65" : ""}">`;
    return `<div class="mindrow mindplace" style="display:flex;gap:3px;align-items:center;margin:2px 0"><input class="mindt" type="text" value="${esc(l.text)}" placeholder="a place (corner shop …)" style="flex:2;min-width:90px" aria-label="Place">`
      + cell("km", 46, "How far from home (km)") + WAYS.map(([k, , lab]) => cell(k, 62, "How long " + lab + " (minutes; ~ = worked out, - = no)")).join("")
      + `<span class="dim minddate" style="font-size:10px;width:64px;text-align:right">${esc(l.date || "")}</span><button type="button" class="ghost gbtn mindrm" title="Remove this place" aria-label="Remove">✕</button></div>`;
  }
  const placeHead = () => `<div class="dim" style="display:flex;gap:3px;font-size:11px;margin-bottom:2px"><span style="flex:2;min-width:90px">Place</span><span style="width:46px">km</span>${WAYS.map(([, ic, lab]) => `<span style="width:62px" title="${esc(lab)}">${ic} min</span>`).join("")}<span style="width:64px"></span><span style="width:24px"></span></div>`;
  const api = async (u, body) => { const r = await root.fetch(u, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "HTTP " + r.status); return j; };
  const q = (n) => encodeURIComponent(n);
  const S = { name: "", notes: null };

  async function open(host, tab, name) {
    if (!host) return;
    S.name = name || "";
    host.dataset.mindTab = tab;
    if (!S.name) { host.innerHTML = `<div class="hint help mindnew">Save the character first - then its ${esc((TABS[tab] || tab).replace(/^\S+ /, "").toLowerCase())} are kept with it, in its own folder, and its LLM reads them.</div>`; return; }
    host.innerHTML = `<div class="hint dim">…</div>`;
    try {
      if (tab === "knowledge") return paintKnowledge(host, await api(`/api/characters/knowledge?name=${q(S.name)}`));
      if (tab === "likeness") return root.H3Likeness.open(host, S.name);   // 3.564.0
      if (tab === "memtest") return root.H3MindTest.open(host, S.name);   // 3.596.0
      if (tab === "history") return paintHistory(host, await api(`/api/characters/history?name=${q(S.name)}`), "");
      if (tab === "shelf") return paintShelf(host, await api(`/api/characters/shelf?name=${q(S.name)}`));   // 3.419.0
      if (tab === "loras") {   // 3.423.0; 3.426.0: 🎨 their own model above the LoRAs
        const [jl, jm] = await Promise.all([api(`/api/characters/loras?name=${q(S.name)}`), api(`/api/characters/model?name=${q(S.name)}`).catch(() => null)]);
        host.innerHTML = `<div class="mindmodel"></div><div class="mindlorabox"></div>`;
        if (jm) paintModel(host.querySelector(".mindmodel"), jm);
        return paintLoras(host.querySelector(".mindlorabox"), jl);
      }
      S.notes = await api(`/api/characters/notes?name=${q(S.name)}`);
      paintNotes(host, tab);
      if (tab === "home") { const box = root.document.createElement("div"); box.className = "mindday"; host.prepend(box); paintDay(box, await api(`/api/characters/day?name=${q(S.name)}`).catch(() => null)); }   // 3.451.0
    } catch (e) { host.innerHTML = `<div class="hint" style="color:#ff8a80">⚠ ${esc(e.message)}</div>`; }
  }
  /* ---- 3.451.0 📓 today (lib/characterDay.js - Tim: "a daily log for the character, so they know what they are wearing currently, where they
   *  are and went, so they don't change the scene or their clothes or assets"): right now + the day's log; Tim corrects where / what */
  function paintDay(box, j) {
    if (!box) return; if (!j || !j.ok) { box.innerHTML = ""; return; }
    const n = j.now || {}, w = (n.where && n.where.place) || "", who = (S.notes && (S.notes.speaks || S.notes.name)) || S.name;
    box.innerHTML = `<div style="border:1px solid var(--line,#3a342a);border-radius:8px;padding:6px 8px;margin-bottom:10px">`
      + `<div style="display:flex;align-items:baseline;gap:8px"><b>📓 Today</b><span class="hint dim" style="flex:1">${esc(j.date)} - where ${esc(who)} is, what ${esc(who)} has on and what is around - ${esc(who)}'s talks and shots keep to it, so the scene does not drift</span><span class="daysaid dim" style="font-size:11px"></span></div>`
      + `<div style="display:grid;grid-template-columns:auto 1fr;gap:3px 8px;align-items:center;margin-top:4px">`
      + `<label for="dayWhere">Where now</label><input type="text" id="dayWhere" class="daywhere" value="${esc(w)}" placeholder="home, the kitchen, the beach…" title="Where ${esc(who)} is now - change it if it is wrong">`
      + `<label for="dayWear">Wearing</label><input type="text" id="dayWear" class="daywear" value="${esc(n.wearing || "")}" placeholder="from the 👗 wardrobe" title="What ${esc(who)} has on now">`
      + `<span class="dim">Around</span><span class="dayaround">${(n.things || []).length ? n.things.map((x) => esc(x.item + (x.state ? " (" + x.state + ")" : ""))).join(", ") : '<span class="dim">-</span>'}</span>`
      + `<span class="dim">Last scene</span><span class="dayscene dim" style="font-size:11px">${n.scene && n.scene.text ? esc(n.scene.text.slice(0, 220)) : "-"}</span></div>`
      + `<details style="margin-top:4px"${(j.lines || []).length ? " open" : ""}><summary class="dim">The day so far (${(j.lines || []).length})</summary><div class="daylog" style="font:11px ui-monospace,monospace;white-space:pre-wrap;max-height:160px;overflow:auto">${(j.lines || []).map(esc).join("\n") || '<span class="dim">nothing yet today</span>'}</div></details>`
      + `<button type="button" class="ghost gbtn dayclear" title="Forget what is around and the last scene (the next shot starts the scene fresh) - where and what is worn stay">⟲ New scene</button></div>`;
    const said = (t, bad) => { const e = box.querySelector(".daysaid"); e.textContent = t; e.style.color = bad ? "#ff8a80" : ""; };
    const post = async (b) => { try { said("saving…"); paintDay(box, await api("/api/characters/day", Object.assign({ name: S.name }, b))); box.querySelector(".daysaid").textContent = "✓ saved"; } catch (e) { said("⚠ " + e.message, true); } };
    box.querySelector(".daywhere").addEventListener("change", (e) => post({ place: e.target.value.trim() }));
    box.querySelector(".daywear").addEventListener("change", (e) => post({ wearing: e.target.value.trim() }));
    box.querySelector(".dayclear").onclick = () => post({ clear: true });
  }
  /* ------------------------------ notes ------------------------------ */
  function mailLine(n) {
    return n.mail ? `<div class="hint mindmail" style="margin-bottom:6px">🗂 ${esc(n.speaks || n.name)} is your assistant - she alone sees your ✉ mail and 📅 calendar. Other characters never do.</div>`
      : `<div class="hint dim mindmail" style="margin-bottom:6px">✉ ${esc(n.speaks || n.name)} never sees your mail or calendar - only your assistant (Sam) does.</div>`;
  }
  // 3.430.0: 🏷 a wardrobe / asset line's id (lib/characterItems.js) - shown, and sent back with the row so the line stays that thing
  const idChip = (id) => `<span class="dim mindid" title="This thing's id - ten black dresses are ten things; the one worn is the one pictured" style="font:10px ui-monospace,monospace;min-width:52px">${id ? "#" + esc(id) : ""}</span>`;
  function rowHtml(l, i, ph) {
    return `<div class="mindrow" data-i="${i}"${l.id ? ` data-id="${esc(l.id)}"` : ""} style="display:flex;gap:4px;align-items:center;margin:2px 0">${l.id || ph.ids ? idChip(l.id) : ""}<input class="mindt" type="text" value="${esc(l.text)}" placeholder="${esc(ph[0])}" style="flex:2;min-width:90px" aria-label="${esc(ph[0])}">`
      + `<input class="mindd" type="text" value="${esc(l.detail)}" placeholder="${esc(ph[1])}" style="flex:3;min-width:90px" aria-label="${esc(ph[1])}"><span class="dim minddate" style="font-size:10px;width:64px;text-align:right">${esc(l.date || "")}</span>`
      + `<button type="button" class="ghost gbtn mindrm" title="Remove this line" aria-label="Remove">✕</button></div>`;
  }
  function paintNotes(host, tab) {
    const n = S.notes, list = n.notes.filter((x) => x.tab === tab);
    host.innerHTML = (tab === "more" || tab === "mistakes" ? mailLine(n) : "") + list.map((x) => `<div class="mindnote" data-file="${esc(x.file)}" style="margin-bottom:10px">`
      + `<div style="display:flex;align-items:baseline;gap:8px"><b>${esc(x.label)}</b><span class="hint dim" style="flex:1">${esc(x.about)}</span><span class="mindsaved dim" style="font-size:11px"></span></div>`
      + (x.raw ? `<textarea class="mindraw" rows="6" style="width:100%" aria-label="${esc(x.label)}" placeholder="How they speak and behave…">${esc(x.text || "")}</textarea>`
        : x.places ? placeHead() + `<div class="mindrows">${(x.lines || []).map(placeRow).join("")}</div><button type="button" class="ghost gbtn mindadd" style="margin-top:3px">＋ Add a place</button>`
          + `<div class="hint dim" style="margin-top:4px">Type one time (or the km) - the others are worked out (~). Out with ${esc(n.speaks || n.name)}: say "let's go for a drive" (or walk, bus, train, fly), then "there's a corner shop here" - it is timed and kept.</div>`
        : `<div class="mindrows">${(x.lines || []).map((l, i) => rowHtml(l, i, phOf(x.file))).join("")}</div><button type="button" class="ghost gbtn mindadd" style="margin-top:3px">＋ Add</button>`)
      + `</div>`).join("");
    host.querySelectorAll(".mindnote").forEach((box) => wireNote(box, list.find((x) => x.file === box.dataset.file)));
    if (list.some((x) => PIC_NOTES.includes(x.file))) pics(host);   // 3.422.0
  }
  /* ------------------------------ 📷 pictures of its things (3.422.0) ------------------------------ */
  const PIC_NOTES = ["assets.info", "accommodation.info", "rooms.info", "places.info", "wardrobe.info", "actions.info"];   // 3.430.0: + 👗 wardrobe; 3.469.0: + 🎬 actions
  const ID_NOTES = ["wardrobe.info", "assets.info"];   // 3.430.0: 🏷 lines with ids
  const phOf = (file) => { const ph = (PH[file] || ["thing", "detail"]).slice(); ph.ids = ID_NOTES.includes(file); return ph; };
  const picUrl = (id) => `/api/characters/pictures/file?name=${q(S.name)}&id=${q(id)}`;
  async function pics(host) {
    try { S.pics = (await api(`/api/characters/pictures?name=${q(S.name)}`)).pictures || []; } catch (e) { S.pics = []; }
    host.querySelectorAll(".mindnote").forEach((box) => { if (PIC_NOTES.includes(box.dataset.file)) box.querySelectorAll(".mindrow").forEach((r) => picRow(box, r)); });
  }
  function picStrip(note, item, iid) {
    // 3.430.0: a line with a 🏷 id shows ITS pictures (one black dress of ten), older pictures without an id by the thing's words
    const P = (S.pics || []).filter((p) => (iid && p.iid ? p.iid === iid : !p.iid && p.note === note && p.item === item && item));
    return P.map((p) => `<span class="mindpic" data-id="${esc(p.id)}" style="display:inline-flex;flex-direction:column;align-items:center;margin:2px 4px 2px 0;vertical-align:top">`
      + `<a href="${esc(picUrl(p.id))}" target="_blank" title="${esc(p.looks ? p.item + " - " + p.looks : p.item)}"><img src="${esc(picUrl(p.id))}" alt="${esc(p.item)}" style="width:64px;height:64px;object-fit:cover;border-radius:6px;border:1px solid var(--line,#3a342a)"></a>`
      + `<span style="display:flex;gap:2px"><button type="button" class="ghost gbtn mindpiclook" title="👁 The vision model says how it looks - ${esc(S.name)} then talks about the real thing" style="padding:0 4px">👁</button>`
      + `<button type="button" class="ghost gbtn mindpicrm" title="Remove this picture" style="padding:0 4px">✕</button></span>`
      // 3.449.0 🏷 its state (open, closed, inventory …) and the tag the character uses for it
      + (note === "wardrobe.info" ? "" : `<input type="text" class="mindpicstate" value="${esc(p.state || "")}" placeholder="state…" title="What this picture shows of it - open, closed, inventory, parked, muddy … (${esc(S.name)} names it by its tag when it is in a photo or video)" style="width:76px;font-size:11px;padding:1px 4px;margin-top:2px">`
        + (p.tag ? `<span class="mindpictag dim" style="font-size:10px" title="Its tag">🏷 ${esc(p.tag)}</span>` : ""))
      + (p.looks ? `<span class="dim" style="font-size:10px;max-width:120px;text-align:center">${esc(p.looks.slice(0, 60))}${p.looks.length > 60 ? "…" : ""}</span>` : "") + `</span>`).join("");
  }
  /** one line: its 📷 button and its pictures under it */
  function picRow(box, r) {
    if (r.querySelector(".mindpicadd")) return;
    const note = box.dataset.file, t = r.querySelector(".mindt");
    r.dataset.item0 = t.value.trim();
    const add = root.document.createElement("button"); add.type = "button"; add.className = "ghost gbtn mindpicadd"; add.textContent = "📷"; add.title = "Add pictures of it - the car, the pet, the room … (they show in its selfies and videos when it is there)"; add.setAttribute("aria-label", "Add pictures");
    const inp = root.document.createElement("input"); inp.type = "file"; inp.accept = "image/png,image/jpeg,image/webp"; inp.multiple = true; inp.style.display = "none";
    const rm = r.querySelector(".mindrm"); r.insertBefore(add, rm); r.appendChild(inp);
    const strip = root.document.createElement("div"); strip.className = "mindpics"; strip.style.margin = "0 0 4px 4px"; r.after(strip);
    const said = (txt, badT) => { const s2 = box.querySelector(".mindsaved"); if (s2) { s2.textContent = txt; s2.style.color = badT ? "#ff8a80" : ""; } };
    const paint = () => { strip.innerHTML = picStrip(note, t.value.trim(), r.dataset.id || ""); };
    paint();
    add.onclick = () => { if (!t.value.trim()) { said("write the thing first - then its pictures", true); t.focus(); return; } inp.click(); };
    inp.onchange = async () => {
      const F = [...(inp.files || [])]; inp.value = ""; if (!F.length) return;
      for (const f of F) {
        try { said("📷 " + f.name + " …"); const fd = new root.FormData(); fd.append("name", S.name); fd.append("note", note); fd.append("item", t.value.trim()); if (r.dataset.id) fd.append("iid", r.dataset.id); fd.append("file", f, f.name);
          const res = await root.fetch("/api/characters/pictures", { method: "POST", body: fd }), j = await res.json().catch(() => ({})); if (!res.ok || j.ok === false) throw new Error(j.error || "HTTP " + res.status); S.pics = j.pictures || []; paint(); said("✓ picture added"); }
        catch (e) { said("⚠ " + e.message, true); }
      }
    };
    strip.addEventListener("click", async (e) => {
      const cell = e.target.closest(".mindpic"); if (!cell) return; const id = cell.dataset.id;
      if (e.target.closest(".mindpicrm")) { const b = e.target.closest(".mindpicrm"); if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "✕ Sure?"; return; }
        try { S.pics = (await api("/api/characters/pictures/do", { name: S.name, do: "remove", id })).pictures || []; paint(); said("✓ removed"); } catch (er) { said("⚠ " + er.message, true); } }
      else if (e.target.closest(".mindpiclook")) { try { said("👁 looking …"); S.pics = (await api("/api/characters/pictures/do", { name: S.name, do: "look", id })).pictures || []; paint(); said("✓ " + S.name + " knows how it looks"); } catch (er) { said("⚠ " + er.message, true); } }
    });
    // 3.449.0 🏷 a picture's state typed (Enter / leaving the box) - saved, its tag shown
    strip.addEventListener("change", async (e) => {
      const inpS = e.target.closest(".mindpicstate"); if (!inpS) return; const cell = inpS.closest(".mindpic");
      try { S.pics = (await api("/api/characters/pictures/do", { name: S.name, do: "state", id: cell.dataset.id, state: inpS.value })).pictures || []; paint(); said("✓ " + (inpS.value.trim() ? "its state: " + inpS.value.trim() : "no state")); } catch (er) { said("⚠ " + er.message, true); }
    });
    // the thing renamed: its pictures go with it
    t.addEventListener("change", async () => { const to = t.value.trim(), from = r.dataset.item0 || ""; r.dataset.item0 = to;
      if (from && to && from !== to && (S.pics || []).some((p) => p.note === note && p.item === from)) { try { S.pics = (await api("/api/characters/pictures/do", { name: S.name, do: "rename", note, from, to })).pictures || []; } catch (er) { /* kept */ } }
      paint(); });
  }
  function wireNote(box, note) {
    const said = (t, bad) => { const s = box.querySelector(".mindsaved"); s.textContent = t; s.style.color = bad ? "#ff8a80" : ""; };
    const save = async () => {
      try {
        said("saving…");
        if (note.raw) { const j = await api("/api/characters/notes", { name: S.name, file: note.file, text: box.querySelector(".mindraw").value }); note.text = j.text; }
        else {
          const detailOfRow = (r) => {
            if (!note.places) return r.querySelector(".mindd").value;
            const c = Object.fromEntries([...r.querySelectorAll(".mindpl")].map((i) => [i.dataset.k, i.value]));
            // a time typed = the distance and the guesses worked out again from it; a km typed = the guesses again
            if (r.dataset.edk) { if (r.dataset.edk !== "km") c.km = ""; for (const [k] of WAYS) if (/^~/.test(String(c[k] || "").trim())) c[k] = ""; delete r.dataset.edk; }
            return detailFrom(c);
          };
          const lines = [...box.querySelectorAll(".mindrow")].map((r) => ({ text: r.querySelector(".mindt").value, detail: detailOfRow(r), date: r.dataset.changed ? "" : r.querySelector(".minddate").textContent, id: r.dataset.id || "" }));
          const j = await api("/api/characters/notes", { name: S.name, file: note.file, lines });
          // 3.418.0: the places' worked-out times (~) back into the cells you are not typing in
          if (note.places) [...box.querySelectorAll(".mindrow")].filter((r) => r.querySelector(".mindt").value.trim()).forEach((r, i) => { const c = cellsOf((j.lines[i] || {}).detail); r.querySelectorAll(".mindpl").forEach((inp) => { if (inp !== root.document.activeElement) { inp.value = c[inp.dataset.k] || ""; inp.style.opacity = /^~/.test(inp.value) ? ".65" : ""; } }); });
          // the rows stay as they are (re-drawing them would take the focus from the next box) - only their dates follow the file
          note.lines = j.lines; [...box.querySelectorAll(".mindrow")].filter((r) => r.querySelector(".mindt").value.trim()).forEach((r, i) => { r.querySelector(".minddate").textContent = (j.lines[i] || {}).date || ""; delete r.dataset.changed;
            const nid = (j.lines[i] || {}).id; if (nid && r.dataset.id !== nid) { r.dataset.id = nid; const c = r.querySelector(".mindid"); if (c) c.textContent = "#" + nid; } });   // 3.430.0: a new line's 🏷 id
        }
        said("✓ saved");
      } catch (e) { said("⚠ " + e.message, true); }
    };
    if (note.raw) { box.querySelector(".mindraw").addEventListener("change", save); return; }
    box.addEventListener("input", (e) => { const r = e.target.closest(".mindrow"); if (r) { r.dataset.changed = "1"; if (e.target.classList.contains("mindpl")) r.dataset.edk = e.target.dataset.k; said("…"); } });
    box.addEventListener("change", (e) => { if (e.target.closest(".mindrow")) save(); });
    box.addEventListener("click", (e) => {
      const rm = e.target.closest(".mindrm"); if (rm) { const row = rm.closest(".mindrow"), st = row.nextElementSibling; if (st && st.classList.contains("mindpics")) st.remove(); row.remove(); save(); return; }
      if (e.target.closest(".mindadd")) {
        const rows = box.querySelector(".mindrows"); rows.insertAdjacentHTML("beforeend", note.places ? placeRow({ text: "", detail: "", date: "" }) : rowHtml({ text: "", detail: "", date: "" }, rows.children.length, phOf(note.file)));
        const last = [...rows.querySelectorAll(".mindrow")].pop(); if (PIC_NOTES.includes(note.file) && last) picRow(box, last);   // 3.422.0: 📷
        const t = last && last.querySelector(".mindt"); if (t) t.focus();
      }
    });
  }
  /* ------------------------------ knowledge ------------------------------ */
  /** 3.429.0: 🔎 their indexed memory (lib/charMemory.js) - what a talk would find, and where it comes from */
  const MEMSRC = { history: "🕘 talk", knowledge: "📚 knows", note: "🧠 note", book: "📖 book" };
  function memHtml() {
    return `<div class="mindmem" style="margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid var(--line,#3a342a)"><b>🔎 Search their memory</b>`
      + `<div class="hint dim" style="font-size:11px;margin:2px 0 4px">Everything ${esc(S.name)} can find when you talk: past talks, what they know, their notes and their 📖 books - ranked by how well it fits. <span class="mmcounts"></span></div>`
      + `<div style="display:flex;gap:6px"><input type="search" class="mmq" placeholder="e.g. the poster for the café" aria-label="Search their memory" style="flex:1"><button type="button" class="ghost gbtn mmgo">🔎 Find</button></div>`
      + `<div class="mmmean hint dim" style="font-size:11px;margin-top:4px"></div>`   // 3.433.0: 🧠 by meaning
      + `<div class="mmdesc hint dim" style="font-size:11px;margin-top:4px"></div>`   // 3.444.0: ✍ the library in their own words
      + `<div class="mmhits" style="margin-top:4px;font-size:12px"></div></div>`;
  }
  function wireMem(host) {
    const box = host.querySelector(".mindmem"); if (!box) return;
    const cnt = (c) => { c = c || {}; box.querySelector(".mmcounts").textContent = `Indexed: ${c.history || 0} days of talks (by year, month and day); a library of ${c.knowledge || 0} pieces of knowledge and ${c.book || 0} books / links in ${c.topics || 0} topics (each with a description); ${c.note || 0} note groups.`; };
    api(`/api/characters/memory?name=${q(S.name)}`).then((r) => cnt(r.counts)).catch(() => {});
    // 3.433.0: 🧠 search by meaning - the model (the Download / Cancel box), and their meaning index built now
    const mean = box.querySelector(".mmmean");
    const paintMean = async () => {
      let st = {}; try { st = await api("/api/memory/meaning/status"); } catch (e) { st = {}; }
      if (!st.installed) { mean.innerHTML = `🧠 Search by meaning: not yet - <button type="button" class="ghost gbtn mmget">⬇ Get the meaning model</button> <span class="dim">(about 146 MB, runs on the CPU)</span>`;
        mean.querySelector(".mmget").onclick = async () => { const NI = root.H3NeedInstall; if (!NI) return; const ok = await NI.ensure("meaning", `So ${S.name} can find things by what they mean, not only by the words.`); if (ok) paintMean(); };
        return; }
      let run = {}; try { run = await api(`/api/memory/meaning/index?name=${q(S.name)}`); } catch (e) { run = {}; }
      mean.innerHTML = `🧠 Search by meaning: on${run.state === "running" ? ' - <span class="mmbusy">⏳ building their meaning index…</span>' : run.state === "done" ? ` - index up to date (${run.embedded || 0} new)` : ""} <button type="button" class="ghost gbtn mmbuild"${run.state === "running" ? " disabled" : ""}>🧠 Build their meaning index</button>`;
      mean.querySelector(".mmbuild").onclick = async () => { try { await api("/api/memory/meaning/index", { name: S.name }); } catch (e) { /* shown below */ } paintMean(); const t = setInterval(async () => { let r = {}; try { r = await api(`/api/memory/meaning/index?name=${q(S.name)}`); } catch (e) { r = {}; } if (r.state !== "running") { clearInterval(t); paintMean(); } }, 2000); };
    };
    paintMean();
    // 3.444.0: ✍ their library's descriptions written by their own LLM (lib/libraryDescribe.js) - a batch at a time, ⏹ between batches
    const desc = box.querySelector(".mmdesc"); let descStop = false;
    const paintDesc = async (busy) => {
      let c = {}; try { c = await api(`/api/characters/library/describe?name=${q(S.name)}`); } catch (e) { c = {}; }
      if (!c.total) { desc.innerHTML = ""; return; }
      const words = `✍ Library in their own words: ${c.written} of ${c.total}`;
      if (busy) { desc.innerHTML = `${words} - <span class="mdbusy">⏳ ${esc(S.name)} is writing…</span> <button type="button" class="ghost gbtn mdstop">⏹</button>`; desc.querySelector(".mdstop").onclick = () => { descStop = true; }; return; }
      desc.innerHTML = (c.left ? `${words} <button type="button" class="ghost gbtn mdgo"${c.llm ? "" : " disabled title=\"Pick their 🧠 LLM first\""}>✍ Let ${esc(S.name)} describe the rest</button>` : `${words} ✓`)
        // 3.448.0 (Tim: "characters describe new library entry items themselves"): new entries are described while bitGen is idle (static/libidle.js)
        + (root.H3LibIdle ? ` <label class="mdidle" title="When bitGen has not been touched for 3 minutes, a character with new library entries describes a few in its own words (its own LLM)"><input type="checkbox" class="mdidlecb"${root.H3LibIdle.on() ? " checked" : ""}> new ones by themselves when bitGen is idle</label>` : "");
      const cb = desc.querySelector(".mdidlecb"); if (cb) cb.onchange = () => root.H3LibIdle.set(cb.checked);
      const b = desc.querySelector(".mdgo"); if (!b) return;
      b.onclick = async () => {
        descStop = false; let left = c.left, err = "";
        while (left > 0 && !descStop) {
          await paintDesc(true);
          try { const r = await api("/api/characters/library/describe", { name: S.name }); left = r.left; if (!r.wrote) { err = r.error || "nothing written - the LLM did not answer in the right shape"; break; } }
          catch (e) { err = e.message; break; }
        }
        await paintDesc(false);
        if (err) desc.insertAdjacentHTML("beforeend", ` <span style="color:#ff8a80">⚠ ${esc(err)}</span>`);
      };
    };
    paintDesc(false);
    const go = async () => {
      const qq = box.querySelector(".mmq").value.trim(), out = box.querySelector(".mmhits");
      if (!qq) { out.innerHTML = ""; return; }
      out.innerHTML = `<span class="dim">🔎 searching…</span>`;
      try { const r = await api(`/api/characters/memory?name=${q(S.name)}&q=${q(qq)}&n=12`); cnt(r.counts); box.dataset.meaning = r.meaning ? "1" : "";
        out.innerHTML = (r.hits || []).map((h) => `<div class="mmhit" style="margin:3px 0;padding:4px 6px;border:1px solid var(--line,#3a342a);border-radius:6px"><span class="dim">${esc(MEMSRC[h.src] || h.src)} · ${esc(h.title || h.ref)}${h.date && h.src === "history" ? "" : h.date ? " · " + esc(h.date) : ""}</span><div style="white-space:pre-wrap">${esc(h.text.length > 400 ? h.text.slice(0, 400) + "…" : h.text)}</div></div>`).join("")
          || `<div class="hint dim">Nothing they have fits that - they would say they do not know.</div>`; }
      catch (e) { out.innerHTML = `<span style="color:#ff8a80">⚠ ${esc(e.message)}</span>`; }
    };
    box.querySelector(".mmgo").onclick = go;
    box.querySelector(".mmq").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); go(); } });
  }
  function paintKnowledge(host, k) {
    const pend = (k.pending || []).map((p) => `<div class="mindpend" data-id="${esc(p.id)}" style="display:flex;gap:6px;align-items:center;margin:2px 0;padding:4px 6px;border:1px dashed var(--line,#3a342a);border-radius:6px">`
      + `<span style="flex:1">🌱 <span class="dim">${esc(p.file === "knowledge" ? "knowledge" : p.file)}${p.source === "heard" ? " · heard from " + esc(p.from || "someone") : ""}:</span> ${esc(p.text)}</span>`
      + `<button type="button" class="ghost gbtn mindok" title="Believe it - into its notes / knowledge">✓</button><button type="button" class="ghost gbtn mindno" title="Not true - never proposed again">✕</button></div>`).join("");
    host.innerHTML = `<div class="hint dim" style="margin-bottom:6px">What ${esc(S.name)} knows for sure (only these are believed - the rest it says it does not know). ${k.entries.length} entr${k.entries.length === 1 ? "y" : "ies"}.</div>`
      + memHtml()   // 3.429.0: 🔎 search everything they have
      + (pend ? `<div style="margin-bottom:8px"><b>🌱 Learned from talks - waiting for your ✓</b>${pend}</div>` : "")
      + `<div class="mindkadd" style="display:flex;flex-direction:column;gap:4px;margin-bottom:8px"><div style="display:flex;gap:4px"><input class="mindktopic" type="text" placeholder="topic (work, health, the college …)" style="width:170px" aria-label="Topic"><input class="mindktitle" type="text" placeholder="a short title (optional)" style="flex:1" aria-label="Title"></div>`
      + `<textarea class="mindktext" rows="2" placeholder="What they know - a sentence or two" aria-label="What they know"></textarea><div style="display:flex;gap:6px;align-items:center"><button type="button" class="ghost gbtn mindkgo">＋ Add to what they know</button><input class="mindkfind" type="search" placeholder="🔍 filter" style="margin-left:auto;width:160px" aria-label="Filter"><span class="mindsaved dim" style="font-size:11px"></span></div></div>`
      + `<div class="mindklist">${k.entries.map(kHtml).join("") || `<div class="hint dim">Nothing yet.</div>`}</div>`;
    wireMem(host);   // 3.429.0
    const said = (t, bad) => { const s = host.querySelector(".mindsaved"); s.textContent = t; s.style.color = bad ? "#ff8a80" : ""; };
    const again = (j) => { paintKnowledge(host, j); };
    host.querySelector(".mindkgo").onclick = async () => { try { again(await api("/api/characters/knowledge", { name: S.name, do: "add", topic: host.querySelector(".mindktopic").value, title: host.querySelector(".mindktitle").value, text: host.querySelector(".mindktext").value })); } catch (e) { said("⚠ " + e.message, true); } };
    host.querySelector(".mindkfind").oninput = (e) => { const w = e.target.value.trim().toLowerCase(); host.querySelectorAll(".mindk").forEach((x) => { x.hidden = !!w && !x.textContent.toLowerCase().includes(w); }); };
    host.querySelectorAll(".mindpend").forEach((r) => {
      const go = async (ok) => { try { await api("/api/characters/learning/decide", { name: S.name, id: r.dataset.id, ok }); again(await api(`/api/characters/knowledge?name=${q(S.name)}`)); } catch (e) { said("⚠ " + e.message, true); } };
      r.querySelector(".mindok").onclick = () => go(true); r.querySelector(".mindno").onclick = () => go(false);
    });
    host.querySelectorAll(".mindk").forEach((r) => {
      const id = r.dataset.id;
      r.querySelector(".mindkrm").onclick = async (e) => { const b = e.currentTarget; if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "✕ Sure?"; return; } try { again(await api("/api/characters/knowledge", { name: S.name, do: "remove", id })); } catch (er) { said("⚠ " + er.message, true); } };
      r.querySelector(".mindked").onclick = () => {
        const e = k.entries.find((x) => x.id === id); if (!e) return;
        r.innerHTML = `<div style="display:flex;gap:4px"><input class="mindktopic2" type="text" value="${esc(e.topic)}" style="width:150px" aria-label="Topic"><input class="mindktitle2" type="text" value="${esc(e.title)}" style="flex:1" aria-label="Title"></div><textarea class="mindktext2" rows="3" style="width:100%" aria-label="What they know">${esc(e.text)}</textarea><button type="button" class="ghost gbtn mindksave">💾 Save</button>`;
        r.querySelector(".mindksave").onclick = async () => { try { again(await api("/api/characters/knowledge", { name: S.name, do: "edit", id, topic: r.querySelector(".mindktopic2").value, title: r.querySelector(".mindktitle2").value, text: r.querySelector(".mindktext2").value })); } catch (er) { said("⚠ " + er.message, true); } };
      };
    });
  }
  function kHtml(e) {
    return `<div class="mindk" data-id="${esc(e.id)}" style="padding:5px 0;border-bottom:1px solid var(--line,#3a342a)"><div style="display:flex;gap:6px;align-items:baseline"><span class="chip" style="font-size:10px;border:1px solid var(--line,#3a342a);border-radius:9px;padding:0 6px">${esc(e.topic || "-")}</span><b style="flex:1">${esc(e.title || "")}</b><span class="dim" style="font-size:10px">${esc(e.date || "")}${e.status !== "ok" ? " · " + esc(e.status) : ""}</span>`
      + `<button type="button" class="ghost gbtn mindked" title="Edit">✎</button><button type="button" class="ghost gbtn mindkrm" title="Remove - it stops believing it">✕</button></div><div style="font-size:12px">${esc(e.text)}</div></div>`;
  }
  /* ------------------------------ 📖 bookshelf (3.419.0) ------------------------------ */
  const loadScript = (src, test) => new Promise((ok, no) => { if (test()) return ok(test()); const sc = root.document.createElement("script"); sc.src = src; sc.onload = () => ok(test()); sc.onerror = () => no(new Error("could not load " + src)); root.document.head.appendChild(sc); });
  /** a PDF's words, page by page (pdf.js - the same copy the image editor uses) */
  async function pdfText(file, onPage) {
    const L = await loadScript("/static/vendor/pdf.min.js", () => root.pdfjsLib);
    if (L.GlobalWorkerOptions && !L.GlobalWorkerOptions.workerSrc) L.GlobalWorkerOptions.workerSrc = "/static/vendor/pdf.worker.min.js";
    const pdf = await L.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise, out = [];
    for (let i = 1; i <= pdf.numPages; i++) { const pg = await pdf.getPage(i), tc = await pg.getTextContent(); out.push(tc.items.map((x) => x.str + (x.hasEOL ? "\n" : " ")).join("").trim()); if (onPage) onPage(i, pdf.numPages); }
    return out.join("\n\n");
  }
  function bookHtml(b) {
    const size = b.chars ? (b.chars > 9999 ? Math.round(b.chars / 1000) + "k" : b.chars) + " characters read" : b.kind === "link" ? "not read yet - 📥" : "no words in it (a scan?)";
    return `<div class="mindbook" data-id="${esc(b.id)}" style="display:flex;gap:6px;align-items:center;padding:4px 0;border-bottom:1px solid var(--line,#3a342a)">`
      + `<span style="font-size:18px">${b.kind === "pdf" ? "📕" : "🔗"}</span><div style="flex:1;min-width:0"><div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><b>${esc(b.title)}</b>${b.by === "character" ? ` <span class="dim" title="${esc(S.name)} put it there">· by ${esc(S.name)}</span>` : ""}</div>`
      + `<div class="dim" style="font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${b.url ? `<a href="${esc(b.url)}" target="_blank" rel="noopener">${esc(b.url)}</a> · ` : b.file ? `<a href="/api/characters/shelf/file?name=${q(S.name)}&id=${q(b.id)}" target="_blank">open the PDF</a> · ` : ""}${esc(size)}${b.note ? " · " + esc(b.note) : ""} · ${esc(b.added || "")}</div></div>`
      + (b.kind === "link" ? `<button type="button" class="ghost gbtn mindbread" title="Read the page now - its words are kept, so ${esc(S.name)} can use them">📥</button>` : "")
      + `<button type="button" class="ghost gbtn mindbrm" title="Take it off the shelf" aria-label="Remove">✕</button></div>`;
  }
  function paintShelf(host, j) {
    const B = j.books || [];
    host.innerHTML = `<div class="hint dim" style="margin-bottom:6px">📖 What ${esc(S.name)} has read or keeps to read - the parts that fit a talk are read with it. ${esc(S.name)} adds links it finds; you add links and PDF books.</div>`
      + `<div style="display:flex;gap:4px;margin-bottom:4px"><input class="mindburl" type="url" placeholder="https:// a story, an article …" style="flex:2" aria-label="Link"><input class="mindbtitle" type="text" placeholder="title (optional)" style="flex:1" aria-label="Title"><button type="button" class="ghost gbtn mindbadd">＋ Add the link</button></div>`
      + `<div style="display:flex;gap:6px;align-items:center;margin-bottom:8px"><label class="ghost gbtn" style="cursor:pointer">📕 Add a PDF book…<input class="mindbpdf" type="file" accept="application/pdf,.pdf" style="display:none"></label><span class="mindsaved dim" style="font-size:11px"></span></div>`
      + `<div class="mindbooks">${B.map(bookHtml).join("") || `<div class="hint dim">The shelf is empty.</div>`}</div>`;
    const said = (t, bad) => { const s2 = host.querySelector(".mindsaved"); s2.textContent = t; s2.style.color = bad ? "#ff8a80" : ""; };
    const again = (x) => paintShelf(host, x);
    host.querySelector(".mindbadd").onclick = async () => {
      try { said("…"); again(await api("/api/characters/shelf", { name: S.name, do: "link", url: host.querySelector(".mindburl").value.trim(), title: host.querySelector(".mindbtitle").value.trim() })); said("✓ on the shelf"); } catch (e) { said("⚠ " + e.message, true); }
    };
    host.querySelector(".mindbpdf").onchange = async (e) => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      try {
        said("📖 reading " + f.name + " …");
        let text = ""; try { text = await pdfText(f, (i, n) => said(`📖 reading ${f.name} - page ${i} of ${n}`)); } catch (er) { text = ""; }
        const fd = new root.FormData(); fd.append("name", S.name); fd.append("title", f.name.replace(/\.pdf$/i, "")); fd.append("file", f, f.name); fd.append("textfile", new root.Blob([text], { type: "text/plain" }), "words.txt");
        const r = await root.fetch("/api/characters/shelf/pdf", { method: "POST", body: fd }), x = await r.json().catch(() => ({}));
        if (!r.ok || x.ok === false) throw new Error(x.error || "HTTP " + r.status);
        again(x); said(text.trim() ? "✓ on the shelf - " + S.name + " can read it" : "✓ on the shelf - but it has no words to read (a scanned book?)", !text.trim());
      } catch (er) { said("⚠ " + er.message, true); }
    };
    host.querySelectorAll(".mindbook").forEach((r) => {
      const id = r.dataset.id;
      r.querySelector(".mindbrm").onclick = async (e) => { const b = e.currentTarget; if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "✕ Sure?"; return; } try { again(await api("/api/characters/shelf", { name: S.name, do: "remove", id })); } catch (er) { said("⚠ " + er.message, true); } };
      const rb = r.querySelector(".mindbread"); if (rb) rb.onclick = async () => { try { said("📥 reading the page…"); again(await api("/api/characters/shelf", { name: S.name, do: "read", id })); said("✓ read - its words are kept"); } catch (er) { said("⚠ " + er.message, true); } };
    });
  }
  /* ------------------------------ 🧬 LoRAs (3.423.0) ------------------------------ */
  const FOR_LABEL = { self: "Them (always)", situation: "A situation", "wardrobe.info": "Clothing (while worn)", "accommodation.info": "Home", "rooms.info": "Room", "places.info": "Place", "assets.info": "Asset / pet", "interests.info": "Interest" };
  const KIND_LABEL = { both: "pictures + videos", image: "pictures", video: "videos" };
  /** the "what is it for" choices: them, then each line that can have one -> [{v, label}] (v = "for|item") */
  // 3.464.0: + 🎬 a situation (a category + keywords - its model writes them when the moment fits); a wardrobe line = while it wears it
  const CAT_LABEL = { action: "🏃 Action", location: "📍 Location", clothing: "👗 Clothing", style: "🎨 Style", lighting: "💡 Lighting", other: "• Other" };
  function forChoices(items) { return [{ v: "self|", label: "🧑 " + FOR_LABEL.self }, { v: "situation|", label: "🎬 A situation (keywords)" }].concat((items || []).map((i) => ({ v: i.for + "|" + i.item, label: (FOR_LABEL[i.for] || i.for) + ": " + i.item }))); }
  function loraRowHtml(l, items) {
    const sit = l.for === "situation", cur = sit ? "situation|" : (l.for || "self") + "|" + (l.item || ""), ch = forChoices(items); if (!ch.some((c) => c.v === cur)) ch.push({ v: cur, label: (FOR_LABEL[l.for] || l.for) + ": " + l.item + " (line gone)" });
    return `<div class="mindlora" data-id="${esc(l.id || "")}" style="display:flex;flex-wrap:wrap;gap:4px;align-items:center;padding:4px 0;border-bottom:1px solid var(--line,#3a342a)">`
      + `<select class="mlfor" aria-label="What it is for" title="What it is for - them (every shot), or a thing / a place / an interest (when the shot names it)">${ch.map((c) => `<option value="${esc(c.v)}"${c.v === cur ? " selected" : ""}>${esc(c.label)}</option>`).join("")}</select>`
      + `<span class="mlcombo" style="flex:1;min-width:220px"></span><input class="mlpath" type="text" value="${esc(l.path || "")}" placeholder="loras\\name.safetensors" aria-label="LoRA file" style="flex:1;min-width:160px">`
      + `<label style="font-size:11px">weight <input class="mlw" type="number" step="0.05" min="-4" max="4" value="${esc(l.weight == null ? 0.8 : l.weight)}" style="width:58px"></label>`
      + `<select class="mlkind" aria-label="For">${Object.keys(KIND_LABEL).map((k) => `<option value="${k}"${(l.kind || "both") === k ? " selected" : ""}>${KIND_LABEL[k]}</option>`).join("")}</select>`
      + `<input class="mltrig" type="text" value="${esc(l.trigger || "")}" placeholder="trigger words" title="The words the LoRA was trained on - added to the prompt when it rides" style="width:140px">`
      // 3.464.0: a situation's category + name, and keywords (any row but their own) - the words that load it; 4 LoRAs at most ride
      + `<select class="mlcat" aria-label="Category" style="${sit ? "" : "display:none"}">${Object.keys(CAT_LABEL).map((k) => `<option value="${k}"${(l.cat || "action") === k ? " selected" : ""}>${CAT_LABEL[k]}</option>`).join("")}</select>`
      + `<input class="mlname" type="text" value="${esc(sit ? l.item || "" : "")}" placeholder="its name - running, rain at night…" title="The situation's name - its model names it on a LORAS: line when it uses it" style="width:150px;${sit ? "" : "display:none"}">`
      + `<input class="mlkeys" type="text" value="${esc((l.keywords || []).join(", "))}" placeholder="keywords - running, jogging, sprint" title="Any of these words in the shot loads this LoRA (whole words). Their own LoRA always rides; up to 3 more - the best fits - so 4 at most" style="flex:1;min-width:160px;${(l.for || "self") === "self" ? "display:none" : ""}">`
      + `<button type="button" class="ghost gbtn mlrm" title="Remove this LoRA" aria-label="Remove">✕</button>`
      // 3.451.2: its family (it rides only on renders of it) and a file ComfyUI does not have under that name
      + (l.familyLabel ? `<span class="mlfam dim" style="flex-basis:100%;font-size:11px">${esc(l.familyLabel)} LoRA - rides only on ${esc(l.familyLabel)} renders (other ${l.kind === "video" ? "styles" : "pictures and videos"} leave it out)</span>` : "")
      + (l.found === false ? `<span class="mlmiss" style="flex-basis:100%;font-size:11px;color:#ff8a80">⚠ ComfyUI has no LoRA called ${esc(l.path)} - a render with it would be refused. Pick it again from the list.</span>` : "")
      + `</div>`;
  }
  /** 3.426.0: 🎨 their own model - the picture style (the family of models), the checkpoint and the video style that worked best for
   *  them (lib/characterModel.js); a blank one = the prompt docker's / Basic Settings', as before. Saves on change. */
  const MODEL_CATS = ["checkpoints", "diffusion_models", "unet"];   // Basic Settings' checkpoint list (index.html paintImgCkpt)
  function paintModel(box, j) {
    const m = j.model || {}, st = j.styles || { image: [], video: [] };
    const opts = (L, cur, blank) => `<option value="">${esc(blank)}</option>` + L.map((x) => `<option value="${esc(x.id)}"${x.id === cur ? " selected" : ""}>${esc(x.name)}${x.family ? " - " + esc(x.family) : ""}${x.remote ? " (remote)" : ""}</option>`).join("")
      + (cur && !L.some((x) => x.id === cur) ? `<option value="${esc(cur)}" selected>${esc(cur)} (gone)</option>` : "");
    // 3.430.0: ☑ Use their model settings + CFG / steps (pictures and videos); Basic Settings' ☑ Override style still decides over these
    const nv = (v) => (v === "" || v == null ? "" : esc(String(v)));
    box.innerHTML = `<div class="mmodelbox" style="margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid var(--line,#3a342a)"><b>🎨 Their model</b>`
      + `<label style="display:flex;gap:6px;align-items:center;margin:4px 0;cursor:pointer" title="On: their 🤳 🎥 📷 📹 and portrait use the settings below. Off: the prompt docker's style, as for anyone. Basic Settings' ☑ Override style (or the 🧩 model manager's Override) decides over both."><input type="checkbox" class="mmuse"${m.use === false ? "" : " checked"}> Use their model settings</label>`
      + `<div class="hint dim" style="font-size:11px;margin:2px 0 4px">What worked best for ${esc(S.name)}. Who decides a render: Basic Settings' ☑ Override style first, then these (when ticked), else the prompt docker's style. Blank = the style's own.</div>`
      + `<div class="mmfields" style="display:grid;grid-template-columns:auto 1fr;gap:4px 8px;align-items:center${m.use === false ? ";opacity:.5" : ""}">`
      + `<label for="mmImg">Picture style</label><select id="mmImg" class="mmimg" title="The family of models their pictures are made with">${opts(st.image, m.image_style, "— the prompt docker's —")}</select>`
      + `<label for="mmCk">Checkpoint</label><div><div class="mmcombo"></div><input type="text" id="mmCk" class="mmck" placeholder="the style's own (a file in ComfyUI's models folder)" value="${esc(m.image_model || "")}"></div>`
      + `<label>Picture CFG / steps</label><div style="display:flex;gap:6px"><input type="number" class="mmicfg" min="0" max="30" step="0.1" placeholder="CFG (style's)" value="${nv(m.image_cfg)}" aria-label="Picture CFG" style="width:110px"><input type="number" class="mmisteps" min="1" max="200" step="1" placeholder="steps (style's)" value="${nv(m.image_steps)}" aria-label="Picture steps" style="width:110px"></div>`
      + `<label for="mmVid">Video style</label><select id="mmVid" class="mmvid">${opts(st.video, m.video_style, "— the prompt docker's —")}</select>`
      // 3.452.2 (Tim: "could you put a dropdown with all the character refmods under video model dropdown in models/loras")
      + `<label for="mmRefmod">RefMod</label><div style="display:flex;gap:6px;align-items:center"><select id="mmRefmod" class="mmrefmod" style="flex:1" title="The H3 RefMod their videos ride (the identity mod - ComfyUI's models/refmods). Theirs first (★); 🗂 ▸ 🧬 Create RefMod makes one from their dataset"><option value="">loading…</option></select>`
      + `<button type="button" class="ghost gbtn mmrmds" title="🗂 Their dataset - 🧬 Create RefMod there" aria-label="Open their dataset">🗂</button></div>`
      + `<label>Video CFG / steps</label><div style="display:flex;gap:6px"><input type="number" class="mmvcfg" min="0" max="30" step="0.1" placeholder="CFG (style's)" value="${nv(m.video_cfg)}" aria-label="Video CFG" style="width:110px"><input type="number" class="mmvsteps" min="1" max="200" step="1" placeholder="steps (style's)" value="${nv(m.video_steps)}" aria-label="Video steps" style="width:110px"></div>`
      // 3.498.0 (Tim: "add a character lora input to character editor-models/loras, if a lora is chosen then there will be no need to use
      // reference pictures for the character face or body"): their LoRA - it rides every shot, and their face / body pictures stay out
      + `<label for="mmLora">👤 Character LoRA</label><div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><span class="mmlcombo" style="flex:1;min-width:200px"></span><input type="text" id="mmLora" class="mmlora" placeholder="loras\\their_lora.safetensors" value="${esc(m.char_lora || "")}" style="flex:1;min-width:160px" title="The LoRA trained on them (ComfyUI's loras folder) - it rides every 🤳 🎥 📷 📹 of theirs">`
      + `<input type="number" class="mmlw" min="-4" max="4" step="0.05" value="${nv(m.char_lora_weight === "" || m.char_lora_weight == null ? 0.9 : m.char_lora_weight)}" aria-label="LoRA weight" title="Its weight" style="width:72px">`
      + `<input type="text" class="mmltrig" placeholder="trigger word" value="${esc(m.char_lora_trigger || "")}" aria-label="Trigger word" title="The word it was trained with - added to the prompt" style="width:130px"></div>`
      + `<span></span><label style="display:flex;gap:6px;align-items:center" title="While their LoRA rides a shot, their face and body pictures (images 1 and 2) are not sent - the LoRA is who they are. Their clothes, the place, their things and your pictures still go. When the LoRA is of another model family than the shot's style (or Basic Settings' Override leaves it out), their pictures are used as before."><input type="checkbox" class="mmlnoref"${m.char_lora_no_refs === false ? "" : " checked"}> no face / body reference pictures while it rides</label>`
      + `<span></span><div class="mmlfit hint" style="font-size:11px"></div>`
      + `<label for="mmNote">Notes</label><input type="text" id="mmNote" class="mmnote" placeholder="e.g. CFG 4, the 0.7 LoRA weight" value="${esc(m.note || "")}">`
      // 3.450.0 (Tim: "use all the pictures … that are created for that character to add to the dataset, use the prompt as the initial description")
      + `<label>Dataset</label><label style="display:flex;gap:6px;align-items:center" title="Each finished 🤳 / 📷 (a video's first photo, and a still of each video) is copied into their dataset, with the prompt it was made from as its caption (.txt) - their later shots use dataset pictures as references, and a 🎓 LoRA training starts from those captions"><input type="checkbox" class="mmds"${m.dataset_auto === false ? "" : " checked"}> their new pictures go into their dataset (the prompt as the caption)</label>`
      + `</div><div style="display:flex;gap:6px;align-items:center;margin-top:4px"><button type="button" class="ghost gbtn mmtake" title="The prompt docker's picture and video style and Basic Settings' checkpoint, as they are set now">⤓ Use what is set now</button>`
      + `<span class="mmsaid dim" style="font-size:11px"></span></div><div class="mmfit hint" style="font-size:11px"></div></div>`;
    const said = (t, bad) => { const e = box.querySelector(".mmsaid"); e.textContent = t; e.style.color = bad ? "#ff8a80" : ""; };
    const fitSay = (f) => { const e = box.querySelector(".mmfit"); e.textContent = f && !f.ok ? "⚠ " + f.why : f && f.family ? "Family: " + f.family + (box.querySelector(".mmck").value ? "" : " - pick a checkpoint of that family, or leave it to the style") : ""; e.style.color = f && !f.ok ? "#ff8a80" : ""; };
    fitSay(j.fit);
    // 3.498.0: whether their LoRA fits their picture / video style (it rides - and replaces their pictures - only on its own family)
    const loraFit = (f) => { const e = box.querySelector(".mmlfit"); if (!e) return; e.textContent = f && f.text ? f.text : ""; e.style.color = f && f.warn ? "#ffb74d" : ""; };
    loraFit(j.lora_fit);
    // 3.452.2 🧬 the RefMod dropdown: every mod in ComfyUI's models/refmods, theirs first; a pick is saved at once (their profile's refmod)
    const rmSel = box.querySelector(".mmrefmod");
    const kb = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : n ? Math.max(1, Math.round(n / 1024)) + " KB" : "");
    const fillRm = async () => {
      try { const r = await api(`/api/characters/refmods?name=${q(S.name)}`);
        rmSel.innerHTML = `<option value="">— none —</option>` + (r.mods || []).map((x) => `<option value="${esc(x.name)}"${x.name === r.current ? " selected" : ""}>${x.own ? "★ " : ""}${esc(x.base || x.name)}${x.folder ? " (their folder)" : ""}${x.missing ? " (not in ComfyUI's refmods folder)" : x.size ? " · " + kb(x.size) : ""}</option>`).join("");
        rmSel.title = (r.mods || []).length ? `${r.mods.length} RefMod${r.mods.length === 1 ? "" : "s"} in ${r.dir || "ComfyUI's models/refmods"} - theirs marked ★. Their MiniMax H3 videos ride the one picked` : `No RefMods in ${r.dir || "ComfyUI's models/refmods"} yet - 🗂 ▸ 🧬 Create RefMod makes one from their dataset`;
      } catch (e) { rmSel.innerHTML = `<option value="">— none —</option>`; said("⚠ RefMods: " + e.message, true); }
    };
    fillRm();
    rmSel.addEventListener("change", async () => {
      try { const r = await api("/api/characters/refmods", { name: S.name, mod: rmSel.value }); said(r.current ? "✓ RefMod: " + r.current : "✓ no RefMod"); } catch (e) { said("⚠ " + e.message, true); }
    });
    box.querySelector(".mmrmds").onclick = () => { if (root.H3DatasetView) root.H3DatasetView.open(S.name).then(() => { const d = root.document.getElementById("dsvDlg"); if (d) d.addEventListener("close", fillRm, { once: true }); }); };
    const inp = box.querySelector(".mmck"), combo = box.querySelector(".mmcombo");
    const save = async () => {
      const g = (c) => box.querySelector(c).value;
      try { said("saving…"); const r = await api("/api/characters/model", { name: S.name, use: box.querySelector(".mmuse").checked, image_style: g(".mmimg"), image_model: inp.value.trim(), image_cfg: g(".mmicfg"), image_steps: g(".mmisteps"),
          video_style: g(".mmvid"), video_cfg: g(".mmvcfg"), video_steps: g(".mmvsteps"), note: g(".mmnote"), dataset_auto: box.querySelector(".mmds") ? box.querySelector(".mmds").checked : true,
          char_lora: box.querySelector(".mmlora").value.trim(), char_lora_weight: g(".mmlw"), char_lora_trigger: g(".mmltrig"), char_lora_no_refs: box.querySelector(".mmlnoref").checked });   // 3.498.0
        loraFit(r.lora_fit);
        box.querySelector(".mmfields").style.opacity = r.model.use === false ? ".5" : "";
        said(r.model.use === false ? "✓ saved - off: the prompt docker's style" : "✓ saved"); fitSay(r.fit); }
      catch (e) { said("⚠ " + e.message, true); }
    };
    let known = 0; try { known = typeof root.cmFiles === "function" ? (root.cmFiles(MODEL_CATS) || []).length : 0; } catch (e) { known = 0; }
    if (known && typeof root.cmCombo === "function") { try { root.cmCombo(combo, inp, MODEL_CATS, { blank: "— the style's checkpoint —", title: "Their checkpoint", onChange: save }); inp.style.display = "none"; } catch (e) { combo.style.display = "none"; } }
    else combo.style.display = "none";
    box.querySelectorAll(".mmuse, .mmimg, .mmvid, .mmck, .mmnote, .mmicfg, .mmisteps, .mmvcfg, .mmvsteps, .mmds, .mmlora, .mmlw, .mmltrig, .mmlnoref").forEach((x) => x.addEventListener("change", save));
    // 3.498.0: ComfyUI's loras folder as a dropdown for their LoRA (as the 🧬 rows below)
    { const li = box.querySelector(".mmlora"), lc = box.querySelector(".mmlcombo"); let nl = 0; try { nl = typeof root.cmFiles === "function" ? (root.cmFiles(["loras"]) || []).length : 0; } catch (e) { nl = 0; }
      if (nl && typeof root.cmCombo === "function") { try { root.cmCombo(lc, li, ["loras"], { blank: "— none —", title: "Their character LoRA", onChange: save }); li.style.display = "none"; } catch (e) { lc.style.display = "none"; } } else lc.style.display = "none"; }
    box.querySelector(".mmtake").onclick = async () => {
      const v = (id) => { const e = root.document.getElementById(id); return e ? String(e.value || "").trim() : ""; };
      const img = v("styleSel"), vid = v("videoStyleSel"), ck = v("imgCkpt");
      try { said("saving…"); const r = await api("/api/characters/model", { name: S.name, use: true, image_style: img, image_model: ck, image_cfg: v("imgCfg"), image_steps: v("imgSteps"), video_style: vid });
        paintModel(box, r); const s2 = box.querySelector(".mmsaid"); s2.textContent = "✓ kept what is set now"; }
      catch (e) { said("⚠ " + e.message, true); }
    };
  }
  /** 3.425.0: 🎓 train from: them (their dataset) or a pictured thing; the jobs made from here and how they are doing */
  const STATE = { new: "made - press ▶ Start in the 🎓 LoRA trainer", training: "training…", trained: "✓ trained - in the list above", gone: "the job was deleted" };
  function trainHtml(j) {
    const src = j.sources || [], tr = j.training || [];
    return `<div class="mltrainbox" style="margin-top:10px;padding-top:8px;border-top:1px solid var(--line,#3a342a)"><b>🎓 Train a LoRA from their pictures</b>`
      + `<div class="hint dim" style="font-size:11px;margin:2px 0 4px">15 - 30 varied pictures (angles, light, places) train best. The job opens in the 🎓 LoRA trainer - pick the model there, ▶ Start; when it is done it is added above by itself.</div>`
      + `<div style="display:flex;gap:6px;align-items:center"><select class="mltrainfrom" aria-label="Train from">${src.map((x) => `<option value="${esc(x.for + "|" + x.item)}"${x.count ? "" : " disabled"}>${esc(x.label)} - ${x.count} picture${x.count === 1 ? "" : "s"}</option>`).join("")}</select>`
      + `<button type="button" class="ghost gbtn mltrain">🎓 Make the training job</button></div>`
      + (tr.length ? `<div class="mltrainlist" style="margin-top:4px;font-size:12px">${tr.map((t) => `<div data-job="${esc(t.job)}">🎓 <b>${esc(t.job)}</b> <span class="dim">(${esc(t.for === "self" ? "them" : t.item)}, trigger "${esc(t.trigger)}")</span> - ${esc(STATE[t.state] || t.state || "")}</div>`).join("")}</div>` : "")
      + `</div>`;
  }
  function paintLoras(host, j) {
    const items = j.items || [];
    host.innerHTML = `<div class="hint dim" style="margin-bottom:6px">🧬 LoRAs that ride with ${esc(S.name)}'s 🤳 🎥 📷 📹 and the StoryBoard scenes they are in - their own always; a home / room / place, an asset or pet, an interest when the shot names it (a line of 🎒 Assets, 🏠 Home & places, 🧠 Interests). The trigger words go into the prompt with it.</div>`
      + `<div class="mindloras">${(j.loras || []).map((l) => loraRowHtml(l, items)).join("") || `<div class="hint dim mlnone">No LoRAs yet.</div>`}</div>`
      + `<div style="display:flex;gap:6px;align-items:center;margin-top:6px"><button type="button" class="ghost gbtn mladd">＋ Add a LoRA</button><span class="mindsaved dim" style="font-size:11px"></span></div>`
      + trainHtml(j);
    const said = (t, badT) => { const s2 = host.querySelector(".mindsaved"); s2.textContent = t; s2.style.color = badT ? "#ff8a80" : ""; };
    const wire = (row) => {
      const inp = row.querySelector(".mlpath"), combo = row.querySelector(".mlcombo");
      const save = async () => {
        const [f, ...it] = row.querySelector(".mlfor").value.split("|"), body = { name: S.name, for: f, item: f === "situation" ? row.querySelector(".mlname").value.trim() : it.join("|"), path: inp.value.trim(), weight: parseFloat(row.querySelector(".mlw").value), kind: row.querySelector(".mlkind").value, trigger: row.querySelector(".mltrig").value,
          cat: row.querySelector(".mlcat").value, keywords: row.querySelector(".mlkeys").value };   // 3.464.0
        row.querySelector(".mlcat").style.display = row.querySelector(".mlname").style.display = f === "situation" ? "" : "none"; row.querySelector(".mlkeys").style.display = f === "self" ? "none" : "";
        if (f === "situation" && !body.keywords.trim()) { said("write its keywords - the words that load it"); return; }
        if (!body.path) { said("pick the LoRA file"); return; }
        try { said("saving…"); const id = row.dataset.id, r = await api("/api/characters/loras", Object.assign(body, id ? { do: "update", id } : { do: "add" }));
          if (!id) { const mine = r.loras.filter((x) => x.path === body.path && x.for === body.for).pop(); if (mine) row.dataset.id = mine.id; }
          said("✓ saved"); }
        catch (e) { said("⚠ " + e.message, true); }
      };
      // ComfyUI's loras folder as a dropdown (the style editor's picker) when this page has it; the typed name otherwise
      let known = 0; try { known = typeof root.cmFiles === "function" ? (root.cmFiles(["loras"]) || []).length : 0; } catch (e) { known = 0; }
      if (known && typeof root.cmCombo === "function") { try { root.cmCombo(combo, inp, ["loras"], { blank: "— pick a LoRA —", title: "Select a LoRA", onChange: save }); inp.style.display = "none"; } catch (e) { combo.style.display = "none"; } }
      else combo.style.display = "none";   // no ComfyUI folder / no LoRAs found yet: its name typed (as in ComfyUI's loras folder)
      row.querySelectorAll(".mlfor, .mlw, .mlkind, .mltrig, .mlpath, .mlcat, .mlname, .mlkeys").forEach((x) => x.addEventListener("change", save));   // 3.464.0: + category, name, keywords
      row.querySelector(".mlrm").onclick = async (e) => { const b = e.currentTarget; if (!row.dataset.id) { row.remove(); return; } if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "✕ Sure?"; return; }
        try { await api("/api/characters/loras", { name: S.name, do: "remove", id: row.dataset.id }); row.remove(); said("✓ removed"); } catch (er) { said("⚠ " + er.message, true); } };
    };
    host.querySelectorAll(".mindlora").forEach(wire);
    // 3.425.0: 🎓 train one from their pictures - the job made, the 🎓 LoRA trainer opened on it (▶ Start there)
    const tb = host.querySelector(".mltrain");
    if (tb) tb.onclick = async () => {
      const [f, ...it] = host.querySelector(".mltrainfrom").value.split("|");
      try { said("🎓 making the training job…"); const r = await api("/api/characters/loras/train", { name: S.name, for: f, item: it.join("|") });
        said(`✓ 🎓 ${r.job}: ${r.images} picture${r.images === 1 ? "" : "s"}, trigger "${r.trigger}" - check it and ▶ Start in the 🎓 LoRA trainer` + (r.warn ? " · ⚠ " + r.warn : ""), !!r.warn);
        const LTd = root.H3LoraTrain; if (LTd) { try { LTd.show(true); await LTd.load(); await LTd.select(r.job); } catch (e) { /* the trainer shows it on its own */ } }
        paintLoras(host, await api(`/api/characters/loras?name=${q(S.name)}`)); }
      catch (e) { said("⚠ " + e.message, true); }
    };
    host.querySelector(".mladd").onclick = () => {
      const box = host.querySelector(".mindloras"), none = box.querySelector(".mlnone"); if (none) none.remove();
      box.insertAdjacentHTML("beforeend", loraRowHtml({ for: "self", item: "", path: "", weight: 0.8, kind: "both", trigger: "" }, items));
      wire(box.lastElementChild);
    };
  }
  /* ------------------------------ history ------------------------------ */
  function paintHistory(host, h, want) {
    host.innerHTML = `<div style="display:flex;gap:6px;align-items:center;margin-bottom:6px"><input class="mindhq" type="search" value="${esc(want)}" placeholder="🔍 remember … (words from a talk)" style="flex:1" aria-label="Search the history"><span class="dim" style="font-size:11px">${h.days.length} of ${h.total} day${h.total === 1 ? "" : "s"}</span></div>`
      + (h.hits && h.hits.length ? `<div class="mindhits" style="margin-bottom:8px">${h.hits.map((x) => `<div class="mindhit" data-date="${esc(x.date)}" style="font-size:12px;padding:2px 0;cursor:pointer"><span class="dim">${esc(x.date)} ${esc(x.time)}</span> <b>${esc(x.who)}:</b> ${esc(x.text)}</div>`).join("")}</div>` : "")
      + `<div style="display:flex;gap:8px;min-height:200px"><div class="mindhdays" style="width:190px;max-height:340px;overflow:auto">${h.days.map((d) => `<div class="mindhday" data-date="${esc(d.date)}" title="${esc(d.keywords.join(", "))}" style="padding:4px 6px;cursor:pointer;border-radius:6px">${esc(d.date)} <span class="dim" style="font-size:10px">${d.turns} line${d.turns === 1 ? "" : "s"}</span></div>`).join("") || `<div class="hint dim">No talks yet - they start when you talk to ${esc(S.name)}.</div>`}</div>`
      + `<div class="mindhread" style="flex:1;max-height:340px;overflow:auto;font-size:12px"></div></div>`;
    const box = host.querySelector(".mindhq"); let t = 0;
    box.oninput = () => { clearTimeout(t); t = setTimeout(async () => { try { const w = box.value.trim(); paintHistory(host, await api(`/api/characters/history?name=${q(S.name)}&q=${q(w)}`), w); const b2 = host.querySelector(".mindhq"); b2.focus(); b2.setSelectionRange(w.length, w.length); } catch (e) { /* keep */ } }, 350); };
    const read = async (date) => {
      host.querySelectorAll(".mindhday").forEach((x) => { x.style.background = x.dataset.date === date ? "var(--panel-2,#2a241d)" : ""; });
      const R = host.querySelector(".mindhread");
      try {
        const j = await api(`/api/characters/history/day?name=${q(S.name)}&date=${q(date)}`);
        R.innerHTML = `<div style="display:flex;align-items:center;margin-bottom:4px"><b style="flex:1">${esc(date)}</b><button type="button" class="ghost gbtn mindforget" title="It forgets this day - never recalled again (the file is kept in history/forgotten/)">🗑 Forget this day</button></div>`
          + j.turns.map((x) => `<div style="margin:3px 0"><span class="dim">${esc(x.time)}</span> <b>${esc(x.who)}:</b> ${esc(x.text)}</div>`).join("");
        R.querySelector(".mindforget").onclick = async (e) => { const b = e.currentTarget; if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "🗑 Sure? It will not remember it"; return; } try { await api("/api/characters/history/forget", { name: S.name, date }); paintHistory(host, await api(`/api/characters/history?name=${q(S.name)}&q=${q(want)}`), want); } catch (er) { R.insertAdjacentHTML("afterbegin", `<div style="color:#ff8a80">⚠ ${esc(er.message)}</div>`); } };
      } catch (e) { R.textContent = "⚠ " + e.message; }
    };
    host.querySelectorAll(".mindhday, .mindhit").forEach((x) => { x.onclick = () => read(x.dataset.date); });
    if (h.days.length) read(h.days[0].date);
  }
  root.H3CharMind = { open, TABS, cellsOf, detailFrom, forChoices };   // 3.418.0: the places table (pure)
})(typeof window !== "undefined" ? window : globalThis);
