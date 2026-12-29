/* bitGen Studio — static/qpwho.js (3.352.0): the 💬 LLM chat's 🎭 WHO ANSWERS picker (window.H3QpWho), used by static/quickchat.js.
 * Tim: "Add right click context next to a characters name in the dropdown (llmchat) to edit the character, add llm dropdown to use for
 * that character, add \"use Prompt Docker LLM\" to the list".
 *   the 🎭 ▾      a click opens OUR list (a native dropdown cannot be right-clicked): 💬 bitGen assistant, the characters (each with a ⋯
 *                 beside its name), 🗂 Add your assistant (Samantha Guy)… (3.383.1), ＋ Add new… and ⤓ Import… last. The keyboard still uses the plain <select> (Tab, arrows).
 *   right-click   a character's name (in the list, or the 🎭 box itself) or its ⋯ -> ✏ Edit <name>… (the Video docker's character dialog)
 *                 and 🧠 its LLM: 🧭 Use Prompt Docker LLM, then this computer's models (the prompt docker's list) - ✓ = what it uses now
 *   🧠 ▾          beside the 🎭 box while a character answers: the same LLM list for it (saved with the character: POST /api/characters/llm,
 *                 "@prompt" = the prompt docker's LLM, sent with each question)
 * Pure: llmChoices, llmValue, rowsOf. */
(function (root) {
  "use strict";
  const PROMPT = "@prompt", PROMPT_LABEL = "🧭 Use Prompt Docker LLM";
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const base = (f) => String(f || "").split(/[\\/]/).pop();
  /** the LLM choices for a character: 🧭 the prompt docker's first, then the models (file names, the prompt docker's own labels) - pure */
  function llmChoices(models) {
    const seen = new Set(), out = [{ value: PROMPT, label: PROMPT_LABEL }];
    for (const m of models || []) { const v = base(m && (m.value != null ? m.value : m)); if (!v || seen.has(v)) continue; seen.add(v); out.push({ value: v, label: String((m && m.label) || v) }); }
    return out;
  }
  /** what the character uses now, as a choice value ("" = nothing yet) - pure */
  const llmValue = (mind) => (mind && mind.llm_prompt ? PROMPT : base(mind && mind.llm_file));
  /** the list's rows: the assistant, the characters A-Z, then ＋ new and ⤓ import - pure */
  function rowsOf(chars, picked, assistants, designers, directors, songwriters, scriptwriters, modellers) {
    const names = [...new Set((chars || []).map((c) => String((c && c.name) || c || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    // 3.385.0 (Tim: "after adding sam, she doesn't show up in the list, still asks to add sam"): once made, the assistant shows as 🗂 <name>
    // - your assistant, and the 🗂 Add row goes
    const asst = new Set((assistants || []).concat((chars || []).filter((c) => c && c.assistant).map((c) => c.name)));
    const des = new Set((designers || []).concat((chars || []).filter((c) => c && c.designer).map((c) => c.name)));   // 3.407.0: 🎨 Kevin
    const dir = new Set((directors || []).concat((chars || []).filter((c) => c && c.director).map((c) => c.name)));   // 3.530.0: 💡 Jason
    const sng = new Set((songwriters || []).concat((chars || []).filter((c) => c && c.songwriter).map((c) => c.name)));   // 3.532.0: 🎵 Leslie
    const scw = new Set((scriptwriters || []).concat((chars || []).filter((c) => c && c.scriptwriter).map((c) => c.name)));   // 3.533.0: 🎬 Jesse
    const mdl = new Set((modellers || []).concat((chars || []).filter((c) => c && c.modeller).map((c) => c.name)));   // 3.572.0: 🧰 Rob
    const rows = [{ value: "", label: "💬 bitGen assistant", on: !picked }].concat(names.map((n) => ({ value: n, label: asst.has(n) ? `🗂 ${n} - your assistant` : dir.has(n) ? `💡 ${n} - your creative director` : des.has(n) ? `🎨 ${n} - your designer` : sng.has(n) ? `🎵 ${n} - your songwriter` : scw.has(n) ? `🎬 ${n} - your scriptwriter` : mdl.has(n) ? `🧰 ${n} - your Sketcher specialist` : "🎭 " + n, char: true, on: n === picked })));
    if (!asst.size) rows.push({ value: "__assistant", label: "🗂 Add your assistant (Samantha Guy)…" });
    if (!des.size) rows.push({ value: "__designer", label: "🎨 Add your designer (Kevin Smith)…" });   // 3.407.0   // 3.383.1 (Tim: "i don't see when i can add sam")
    if (!dir.size) rows.push({ value: "__director", label: "💡 Add your creative director (Jason Lee)…" });   // 3.530.0
    if (!sng.size) rows.push({ value: "__songwriter", label: "🎵 Add your songwriter (Leslie Haines)…" });   // 3.532.0
    if (!scw.size) rows.push({ value: "__scriptwriter", label: "🎬 Add your scriptwriter (Jesse Paul)…" });   // 3.533.0
    if (!mdl.size) rows.push({ value: "__modeller", label: "🧰 Add your Sketcher specialist (Rob Kosmalski)…" });   // 3.572.0
    return rows.concat([{ value: "__new", label: "＋ Add new character…" }, { value: "__import", label: "⤓ Import character…" }]);
  }
  const pure = { PROMPT, PROMPT_LABEL, llmChoices, llmValue, rowsOf };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }
  const doc = root.document, $ = (id) => doc.getElementById(id);
  let cfg = null, minds = {};
  // 3.454.1: the menu opened from a prompt chat tab before the ✨ quick prompt is made - says go to the chat's note line
  const FALLBACK = { say: (t) => { const n = doc.getElementById("chatnote"); if (n) n.textContent = t; }, who: () => "", speaks: (n) => n, llmName: () => "", chars: () => [] };
  function css() {
    if ($("qpWhoCss")) return;
    const s = doc.createElement("style"); s.id = "qpWhoCss";
    s.textContent = ".qpwpop,.qpwctx{position:fixed;z-index:2147483400;background:var(--panel,#1d1a15);color:var(--text,#e8e2d6);border:1px solid var(--line,#3a342a);border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.5);padding:4px;font-size:13px;max-height:60vh;overflow-y:auto;min-width:200px}"
      + ".qpwrow{display:flex;align-items:center;gap:6px;padding:4px 6px;border-radius:5px;cursor:pointer;white-space:nowrap}.qpwrow:hover,.qpwrow.on{background:rgba(245,166,35,.16)}.qpwrow span{flex:1;overflow:hidden;text-overflow:ellipsis}"
      + ".qpwrow .qpwmore{padding:0 6px;font-size:12px;line-height:18px;border:0;background:transparent;color:inherit;cursor:pointer;opacity:.7}.qpwrow .qpwmore:hover{opacity:1}"
      + ".qpwsep{border-top:1px solid var(--line,#3a342a);margin:3px 2px}.qpwhd{font-size:10.5px;color:var(--dim,#9a917f);padding:3px 6px 1px}"
      + "#qpLlm{flex:0 1 auto;max-width:42%;min-width:70px}";
    doc.head.appendChild(s);
  }
  function close() { for (const id of ["qpWhoPop", "qpWhoCtx"]) { const e = $(id); if (e) e.remove(); } }
  function place(e, x, y) { doc.body.appendChild(e); const r = e.getBoundingClientRect(), W = root.innerWidth, H = root.innerHeight; e.style.left = Math.max(4, Math.min(x, W - r.width - 4)) + "px"; e.style.top = Math.max(4, Math.min(y, H - r.height - 4)) + "px"; }
  /** the models: the prompt docker's own LLM list */
  function models() { const s = $("llmSel"); return s ? [...s.options].filter((o) => o.value).map((o) => ({ value: o.value, label: o.textContent.trim() })) : []; }
  async function mindOf(name, fresh) {
    if (!fresh && minds[name]) return minds[name];
    try { const j = await (await root.fetch("/api/characters/mind?name=" + encodeURIComponent(name))).json(); minds[name] = j || {}; } catch (e) { minds[name] = {}; }
    return minds[name];
  }
  /** 🎭 ▾ our list under the box */
  async function open() {
    close(); css();
    const sel = cfg.sel, r = sel.getBoundingClientRect(), pop = doc.createElement("div"); pop.id = "qpWhoPop"; pop.className = "qpwpop"; pop.setAttribute("role", "listbox");
    const rows = rowsOf(cfg.chars(), cfg.who(), cfg.assistants ? cfg.assistants() : [], cfg.designers ? cfg.designers() : [], cfg.directors ? cfg.directors() : [], cfg.songwriters ? cfg.songwriters() : [], cfg.scriptwriters ? cfg.scriptwriters() : [], cfg.modellers ? cfg.modellers() : []), firstAdd = (rows.find((r) => /^__(?:assistant|designer|director|songwriter|scriptwriter|modeller)$/.test(r.value)) || {}).value;
    pop.innerHTML = rows.map((w, i) => (firstAdd && w.value === firstAdd ? '<div class="qpwsep"></div>' : i === 1 && w.char ? '<div class="qpwhd">🎭 Your characters - specialists (right-click: edit, its LLM)</div>' : "")
      + `<div class="qpwrow${w.on ? " on" : ""}" role="option" data-who="${esc(w.value)}"${w.char ? ` title="Click: ${esc(w.value)} answers · right-click or ⋯: edit ${esc(w.value)}, pick its LLM"` : ""}><span>${esc(w.label)}</span>${w.char ? `<button type="button" class="qpwmore" data-more="${esc(w.value)}" title="Edit ${esc(w.value)} / its LLM" aria-label="More for ${esc(w.value)}">⋯</button>` : ""}</div>`).join("");
    pop.style.minWidth = Math.max(200, r.width) + "px";
    pop.onclick = (e) => { const m = e.target.closest("[data-more]"); if (m) { e.stopPropagation(); const b = m.getBoundingClientRect(); menu(m.dataset.more, b.right, b.top); return; } const row = e.target.closest("[data-who]"); if (row) { close(); cfg.pick(row.dataset.who); } };
    pop.oncontextmenu = (e) => { const row = e.target.closest("[data-who]"); e.preventDefault(); if (row && rows.some((w) => w.char && w.value === row.dataset.who)) menu(row.dataset.who, e.clientX, e.clientY); };
    place(pop, r.left, r.bottom + 2);
    return pop;
  }
  /** right-click: ✏ edit + 🧠 its LLM */
  async function menu(name, x, y, opts) {
    const fromTab = !!(opts && opts.from === "tab");   // 3.454.1: opened on a prompt chat tab - what it says goes to the chat's note line
    if (!cfg) cfg = FALLBACK;   // 3.454.1: opened from a chat tab before the ✨ quick prompt was made
    const old = $("qpWhoCtx"); if (old) old.remove(); css();
    const m = doc.createElement("div"); m.id = "qpWhoCtx"; m.className = "qpwctx"; m.setAttribute("role", "menu");
    m.innerHTML = `<div class="qpwrow" data-act="edit" role="menuitem"><span>✏ Edit ${esc(name)}…</span></div><div class="qpwrow" data-act="voice" role="menuitem"><span>🔊 Voice…</span></div><div class="qpwrow" data-act="look" role="menuitem"><span>👗 Their look…</span></div>${root.H3SketcherModel && ((cfg.modellers && cfg.modellers()) || []).includes(name) ? `<div class="qpwrow" data-act="skm" role="menuitem" title="A small model of your own that writes the building steps"><span>🧰 Sketcher model…</span></div>` : ""}<div class="qpwrow" data-act="steps" role="menuitemcheckbox" aria-checked="${!!(root.H3Selfie && root.H3Selfie.stepsOn && root.H3Selfie.stepsOn())}" title="🪜 A picture of a character made in steps - clothes, then the place, then their things, then your pictures - each an edit of the one before (slower: up to 4 renders). Off = one render."><span>🪜 Refine in steps ${root.H3Selfie && root.H3Selfie.stepsOn && root.H3Selfie.stepsOn() ? "✓" : "☐"}</span></div><div class="qpwsep"></div><div class="qpwhd">🧠 ${esc(name)} thinks with</div><div class="qpwhd" data-wait>…</div>`
      // 3.454.1 (Tim: "add a delete character to the right context menu over the character name, i will delete the other kevin")
      + `<div class="qpwsep"></div><div class="qpwrow qpwdel" data-act="delete" role="menuitem" title="Delete ${esc(name)} for good - asks first"><span>🗑 Delete ${esc(name)}…</span></div>`;
    place(m, x, y);
    m.onclick = (e) => { const r = e.target.closest("[data-act],[data-llm]"); if (!r) return; close(); if (r.dataset.act === "edit") edit(name); else if (r.dataset.act === "skm") root.H3SketcherModel.open(); else if (r.dataset.act === "delete") del(name, fromTab); else if (r.dataset.act === "steps") { if (root.H3Selfie && root.H3Selfie.setSteps) root.H3Selfie.setSteps(!root.H3Selfie.stepsOn()); } else if (r.dataset.act === "voice") { if (root.H3CharVoicePick) root.H3CharVoicePick.open(name, cfg.speaks ? cfg.speaks(name) : name); } else if (r.dataset.act === "look") { if (root.H3QpLook) root.H3QpLook.open(name, e.clientX, e.clientY, { onLook: cfg.onLook }); } else setLlm(name, r.dataset.llm); };   // 3.389.0 🔊
    m.oncontextmenu = (e) => e.preventDefault();
    const cur = llmValue(await mindOf(name, true)), list = llmChoices(models()), w = m.querySelector("[data-wait]");
    if (!m.isConnected) return m;
    if (w) w.outerHTML = list.map((c) => `<div class="qpwrow${c.value === cur ? " on" : ""}" data-llm="${esc(c.value)}" role="menuitemradio" aria-checked="${c.value === cur}"><span>${c.value === cur ? "✓ " : ""}${esc(c.label)}</span></div>`).join("")
      + (list.length < 2 ? '<div class="qpwhd">(no models in the prompt docker\'s list)</div>' : "");
    place(m, parseFloat(m.style.left), parseFloat(m.style.top));
    return m;
  }
  /** 3.454.1: 🗑 delete a character - bitGen's own "are you sure?" first (never a native confirm); its whole folder goes (DELETE
   *  /api/characters/:name - lib/characters.js remove); then its chat tab closes, the ✨ quick prompt goes back to 💬 if it was answering,
   *  and the character lists refresh */
  async function del(name, fromTab) {
    const ok = root.H3Ask ? await root.H3Ask.ok(`Delete ${name} for good?\n\nTheir whole folder goes - profile, pictures, dataset, talk history, notes, knowledge and the RefMods kept in it. This cannot be undone.`, `🗑 Delete ${name}`) : false;
    if (!ok) return false;
    let j = {};
    try { const r = await root.fetch("/api/characters/" + encodeURIComponent(name), { method: "DELETE" }); j = await r.json().catch(() => ({})); if (!r.ok) j.ok = false; } catch (e) { j = { ok: false, error: e.message }; }
    if (!j.ok) { const t = `✗ ${name} was not deleted${j.error ? " - " + j.error : " (not found)"}`; cfg.say(t, true); if (fromTab) FALLBACK.say(t); return false; }
    delete minds[name];
    try { if (cfg.who && cfg.who() === name && cfg.pick) cfg.pick(""); } catch (e) { /* fine */ }
    try { if (root.H3ChatTabs && root.H3ChatTabs.close) root.H3ChatTabs.close("c:" + name); } catch (e) { /* no tab */ }
    try { if (root.bgCharacters && root.bgCharacters.refresh) root.bgCharacters.refresh(); } catch (e) { /* fine */ }
    try { if (cfg.fill) cfg.fill(); } catch (e) { /* fine */ }
    cfg.say(`🗑 ${name} deleted`);
    if (fromTab) FALLBACK.say(`🗑 ${name} deleted`);   // after its tab closed (closing writes the note line)
    return true;
  }
  /** ✏ the Video docker's character dialog for it */
  function edit(name) {
    const find = () => [...doc.querySelectorAll("#chList .chcard")].find((c) => c.dataset.name === name);
    let c = find();
    const go = () => { c = find(); if (c) { c.click(); cfg.say(`✏ editing ${name} - Save in its dialog`); return true; } cfg.say(`✏ ${name} is not in the Video docker's character list - open the Video docker`, true); return false; };
    if (c) return go();
    if (root.bgCharacters && root.bgCharacters.refresh) { Promise.resolve(root.bgCharacters.refresh()).then(go, go); return true; }
    return go();
  }
  async function setLlm(name, value) {
    try {
      const r = await root.fetch("/api/characters/llm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, llm_file: value }) });
      const j = await r.json().catch(() => ({})); if (!r.ok || j.ok === false) throw new Error(j.error || "HTTP " + r.status);
    } catch (e) { cfg.say("✗ " + (e.message || e), true); return false; }
    delete minds[name];
    cfg.say(value === PROMPT ? `🧠 ${name} uses the prompt docker's LLM (${cfg.llmName() || "pick one there"})` : `🧠 ${name} thinks with ${value} now`);
    if (cfg.who() === name) fillLlm(name);
    return true;
  }
  /** 🧠 ▾ beside the box: shown while a character answers */
  async function fillLlm(name) {
    const s = cfg.llm; if (!s) return;
    s.hidden = !name; if (!name) return;
    const cur = llmValue(await mindOf(name, true)), list = llmChoices(models());
    s.innerHTML = (cur ? "" : '<option value="" selected>🧠 its LLM…</option>') + list.map((c) => `<option value="${esc(c.value)}"${c.value === cur ? " selected" : ""}>${esc(c.label)}</option>`).join("");
    s.title = `The LLM ${name} thinks with - ${PROMPT_LABEL} = whatever the prompt docker has picked`;
  }
  /** quickchat.js hands over its 🎭 select, its 🧠 select and what it knows */
  function attach(o) {
    cfg = o; const sel = o.sel;
    sel.dataset.nosearch = "";   // 3.533.0: with ten names or more the search list (static/selsearch.js) opened on top of this one and took its clicks
    sel.addEventListener("mousedown", (e) => { if (e.button !== 0) return; e.preventDefault(); if ($("qpWhoPop")) { close(); return; } sel.focus(); Promise.resolve(o.fill && o.fill()).catch(() => {}).then(open); });   // 3.385.0: the list after its refresh (a character made elsewhere shows at once; 3.386.0: always fetched on a click - no 3 s skip)
    sel.addEventListener("contextmenu", (e) => { const n = o.who(); e.preventDefault(); if (n) menu(n, e.clientX, e.clientY); else open(); });
    if (o.llm) o.llm.onchange = () => { const n = o.who(), v = o.llm.value; if (n && v) setLlm(n, v); };
    doc.addEventListener("mousedown", (e) => { const t = e.target; if (t && t.closest && (t.closest("#qpWhoPop") || t.closest("#qpWhoCtx") || t === sel)) return; close(); }, true);
    doc.addEventListener("keydown", (e) => { if (e.key === "Escape" && ($("qpWhoPop") || $("qpWhoCtx"))) { e.stopPropagation(); close(); } }, true);
    return true;
  }
  root.H3QpWho = Object.assign({ attach, open, menu, close, edit, del, setLlm, fillLlm, mindOf, css }, pure);   // 3.416.0: css (static/qplook.js)
})(typeof window !== "undefined" ? window : globalThis);
