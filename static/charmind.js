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
 *   open(host, tab, name)   tab = assets | home | wardrobe | goals | fantasies | mistakes | more | knowledge | history; name "" = not saved yet
 */
(function (root) {
  "use strict";
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const TABS = { assets: "🎒 Assets", home: "🏠 Home & places", wardrobe: "👗 Wardrobe", goals: "🎯 Goals", fantasies: "💭 Fantasies", mistakes: "✏ Mistakes", more: "🧠 More notes", knowledge: "📚 Knowledge", history: "🕘 History" };
  const PH = { "mistakes.info": ["what they got wrong", "what is right"], "assets.info": ["a thing they own", "detail"], "wardrobe.info": ["what they wear", "when / colour / detail"],
    "fantasies.info": ["a daydream", "detail"], "goals.info": ["a goal", "by when / why"], "family.info": ["name", "who they are"], "places.info": ["a place", "how far / what it is"], "accommodation.info": ["what it is (a flat, a house …)", "where / how big / who with"] };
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
      if (tab === "history") return paintHistory(host, await api(`/api/characters/history?name=${q(S.name)}`), "");
      S.notes = await api(`/api/characters/notes?name=${q(S.name)}`);
      paintNotes(host, tab);
    } catch (e) { host.innerHTML = `<div class="hint" style="color:#ff8a80">⚠ ${esc(e.message)}</div>`; }
  }
  /* ------------------------------ notes ------------------------------ */
  function mailLine(n) {
    return n.mail ? `<div class="hint mindmail" style="margin-bottom:6px">🗂 ${esc(n.speaks || n.name)} is your assistant - she alone sees your ✉ mail and 📅 calendar. Other characters never do.</div>`
      : `<div class="hint dim mindmail" style="margin-bottom:6px">✉ ${esc(n.speaks || n.name)} never sees your mail or calendar - only your assistant (Sam) does.</div>`;
  }
  function rowHtml(l, i, ph) {
    return `<div class="mindrow" data-i="${i}" style="display:flex;gap:4px;align-items:center;margin:2px 0"><input class="mindt" type="text" value="${esc(l.text)}" placeholder="${esc(ph[0])}" style="flex:2;min-width:90px" aria-label="${esc(ph[0])}">`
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
        : `<div class="mindrows">${(x.lines || []).map((l, i) => rowHtml(l, i, PH[x.file] || ["thing", "detail"])).join("")}</div><button type="button" class="ghost gbtn mindadd" style="margin-top:3px">＋ Add</button>`)
      + `</div>`).join("");
    host.querySelectorAll(".mindnote").forEach((box) => wireNote(box, list.find((x) => x.file === box.dataset.file)));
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
          const lines = [...box.querySelectorAll(".mindrow")].map((r) => ({ text: r.querySelector(".mindt").value, detail: detailOfRow(r), date: r.dataset.changed ? "" : r.querySelector(".minddate").textContent }));
          const j = await api("/api/characters/notes", { name: S.name, file: note.file, lines });
          // 3.418.0: the places' worked-out times (~) back into the cells you are not typing in
          if (note.places) [...box.querySelectorAll(".mindrow")].filter((r) => r.querySelector(".mindt").value.trim()).forEach((r, i) => { const c = cellsOf((j.lines[i] || {}).detail); r.querySelectorAll(".mindpl").forEach((inp) => { if (inp !== root.document.activeElement) { inp.value = c[inp.dataset.k] || ""; inp.style.opacity = /^~/.test(inp.value) ? ".65" : ""; } }); });
          // the rows stay as they are (re-drawing them would take the focus from the next box) - only their dates follow the file
          note.lines = j.lines; [...box.querySelectorAll(".mindrow")].filter((r) => r.querySelector(".mindt").value.trim()).forEach((r, i) => { r.querySelector(".minddate").textContent = (j.lines[i] || {}).date || ""; delete r.dataset.changed; });
        }
        said("✓ saved");
      } catch (e) { said("⚠ " + e.message, true); }
    };
    if (note.raw) { box.querySelector(".mindraw").addEventListener("change", save); return; }
    box.addEventListener("input", (e) => { const r = e.target.closest(".mindrow"); if (r) { r.dataset.changed = "1"; if (e.target.classList.contains("mindpl")) r.dataset.edk = e.target.dataset.k; said("…"); } });
    box.addEventListener("change", (e) => { if (e.target.closest(".mindrow")) save(); });
    box.addEventListener("click", (e) => {
      const rm = e.target.closest(".mindrm"); if (rm) { rm.closest(".mindrow").remove(); save(); return; }
      if (e.target.closest(".mindadd")) {
        const rows = box.querySelector(".mindrows"); rows.insertAdjacentHTML("beforeend", note.places ? placeRow({ text: "", detail: "", date: "" }) : rowHtml({ text: "", detail: "", date: "" }, rows.children.length, PH[note.file] || ["thing", "detail"]));
        const t = rows.lastElementChild.querySelector(".mindt"); if (t) t.focus();
      }
    });
  }
  /* ------------------------------ knowledge ------------------------------ */
  function paintKnowledge(host, k) {
    const pend = (k.pending || []).map((p) => `<div class="mindpend" data-id="${esc(p.id)}" style="display:flex;gap:6px;align-items:center;margin:2px 0;padding:4px 6px;border:1px dashed var(--line,#3a342a);border-radius:6px">`
      + `<span style="flex:1">🌱 <span class="dim">${esc(p.file === "knowledge" ? "knowledge" : p.file)}${p.source === "heard" ? " · heard from " + esc(p.from || "someone") : ""}:</span> ${esc(p.text)}</span>`
      + `<button type="button" class="ghost gbtn mindok" title="Believe it - into its notes / knowledge">✓</button><button type="button" class="ghost gbtn mindno" title="Not true - never proposed again">✕</button></div>`).join("");
    host.innerHTML = `<div class="hint dim" style="margin-bottom:6px">What ${esc(S.name)} knows for sure (only these are believed - the rest it says it does not know). ${k.entries.length} entr${k.entries.length === 1 ? "y" : "ies"}.</div>`
      + (pend ? `<div style="margin-bottom:8px"><b>🌱 Learned from talks - waiting for your ✓</b>${pend}</div>` : "")
      + `<div class="mindkadd" style="display:flex;flex-direction:column;gap:4px;margin-bottom:8px"><div style="display:flex;gap:4px"><input class="mindktopic" type="text" placeholder="topic (work, health, the college …)" style="width:170px" aria-label="Topic"><input class="mindktitle" type="text" placeholder="a short title (optional)" style="flex:1" aria-label="Title"></div>`
      + `<textarea class="mindktext" rows="2" placeholder="What they know - a sentence or two" aria-label="What they know"></textarea><div style="display:flex;gap:6px;align-items:center"><button type="button" class="ghost gbtn mindkgo">＋ Add to what they know</button><input class="mindkfind" type="search" placeholder="🔍 filter" style="margin-left:auto;width:160px" aria-label="Filter"><span class="mindsaved dim" style="font-size:11px"></span></div></div>`
      + `<div class="mindklist">${k.entries.map(kHtml).join("") || `<div class="hint dim">Nothing yet.</div>`}</div>`;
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
  root.H3CharMind = { open, TABS, cellsOf, detailFrom };   // 3.418.0: the places table (pure)
})(typeof window !== "undefined" ? window : globalThis);
