/* bitGen Studio — ext/chatdock/chattabs.js (3.405.0): 🗂 TABS IN THE PROMPT CHAT - one per character you talk with, and 👥 GROUP CHATS
 * (window.H3ChatTabs).
 * Tim (16 Dec, verbatim): "if sam or another specialist talks to me, open a new tab in prompt chat so i can talk to multiple characters or
 * start a group chat with multiple characters"
 *   💬 Chat        the first tab: the ordinary chat with the assistant (the project's chat file - 🆕 💾 📂 are about this one)
 *   🎭 <name>      a character's own conversation - talking to it (🗣, 💬 on its card, 💬 Reply) opens / brings forward its tab; when it
 *                  writes to you first (💌, ☀ a morning brief, what Sam says after a ✓ card) its tab opens WITHOUT taking you away from the
 *                  tab you are in - a dot + a count on it until you look
 *   👥 <names>     a group chat: what you type goes to every character in it, and each answers in turn on its own LLM, hearing the others
 *                  (lib/characterRoom.js turn - POST /api/rooms/turn; every one of them remembers the talk). No mail, calendar or location in
 *                  a group: those stay Sam's, one to one with you.
 *   ＋             pick characters: 💬 one of them = its tab; tick two or more + 👥 Group chat
 *   ✕              closes a tab (the character keeps its memory of the talk); 🧹 / 🆕 in a character or group tab clear THAT tab
 *   A reply that comes while you look at another tab goes into the tab it belongs to (pin / unpin around a send - index.html chatSend).
 *   Each tab's last MAX_KEEP messages are kept in this browser (localStorage) and come back after a reload.
 * Pure (Node: scripts/test-chattabs405.js): MAX_KEEP, tabId, tabTitle, speaksOf, keepMsgs, turnsOf, linesOf, addTab, closeTab.
 */
(function (root) {
  "use strict";
  const MAX_KEEP = 80, LS = "h3.chattabs.v1";
  /* ------------------------------------------------------------ pure */
  const tabId = (kind, names) => kind === "main" ? "main" : kind === "group" ? "g:" + (names || []).map(String).join("|") : "c:" + String((names || [])[0] || "");
  const speaksOf = (c) => String((c && c.bitgen && c.bitgen.speaksAs) || (c && c.name ? String(c.name).split(/\s+/)[0] : "") || "").trim();
  function tabTitle(t) {
    if (!t || t.kind === "main") return "💬 Chat";
    const sp = (n) => (t.speaks && t.speaks[n]) || n;
    return t.kind === "group" ? "👥 " + t.members.map(sp).join(", ") : "🎭 " + sp(t.name);
  }
  /** messages to keep: [{r: "user" | "assistant", t: text, n: who (a character's name; "" = you)}] - the last MAX_KEEP, no empty ones */
  const keepMsgs = (list) => (list || []).filter((m) => m && String(m.t || "").trim()).slice(-MAX_KEEP).map((m) => Object.assign({ r: m.r === "assistant" ? "assistant" : "user", t: String(m.t).slice(0, 8000), n: String(m.n || "") }, +m.a > 0 ? { a: +m.a } : {}, m.x && typeof m.x === "object" ? { x: m.x } : {}));   // 3.438.0: + when  3.527.0: x = what came with it (the assistant's cards …)
  /** a character tab's kept messages -> its talk turns for H3Talk (the last 12) */
  const turnsOf = (msgs) => keepMsgs(msgs).filter((m) => !/^⚠/.test(m.t)).slice(-12).map((m) => ({ role: m.r, content: m.t }));
  /** a group tab's kept messages -> the room's lines (who: a character's name, or "You") */
  const linesOf = (msgs) => keepMsgs(msgs).filter((m) => !/^⚠/.test(m.t)).slice(-30).map((m) => ({ who: m.r === "user" ? "You" : m.n, text: m.t }));
  /** the tab list with a tab added (once; a group of fewer than two = refused) -> {tabs, id, added} */
  function addTab(tabs, kind, names, speaks) {
    const L = (tabs || []).slice(), ns = (names || []).map(String).filter(Boolean);
    if (kind === "group" && new Set(ns).size < 2) return { tabs: L, id: "", added: false, error: "a group chat needs two characters or more" };
    if (kind !== "group" && !ns.length) return { tabs: L, id: "", added: false, error: "which character?" };
    const members = kind === "group" ? [...new Set(ns)] : [ns[0]];
    const id = tabId(kind, members);
    if (L.some((t) => t.id === id)) return { tabs: L, id, added: false };
    const sp = {}; for (const n of members) sp[n] = (speaks && speaks[n]) || n;
    L.push(kind === "group" ? { id, kind: "group", members, speaks: sp } : { id, kind: "char", name: members[0], speaks: sp });
    return { tabs: L, id, added: true };
  }
  /** the list without that tab (never the main one) -> {tabs, next: the tab to show if it was the open one} */
  function closeTab(tabs, id) {
    const L = (tabs || []).slice(), i = L.findIndex((t) => t.id === id);
    if (i < 0 || id === "main") return { tabs: L, next: "" };
    L.splice(i, 1);
    return { tabs: L, next: (L[i - 1] || L[0] || { id: "main" }).id };
  }
  const pure = { MAX_KEEP, tabId, tabTitle, speaksOf, keepMsgs, turnsOf, linesOf, addTab, closeTab };
  if (typeof module !== "undefined" && module.exports && !root.document) { module.exports = pure; return; }

  /* ------------------------------------------------------------ the page */
  const doc = root.document, $ = (id) => doc.getElementById(id);
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const S = { tabs: [{ id: "main", kind: "main" }], active: "main", stash: {}, unread: {}, pinned: "", force: "", guard: false, chars: [], running: {} };
  const stash = (id) => (S.stash[id] = S.stash[id] || doc.createElement("div"));
  const tabOf = (id) => S.tabs.find((t) => t.id === id) || null;
  const log = () => $("chatlog");
  const boxOf = (id) => (id === S.active ? log() : stash(id));
  const note = (t) => { const n = $("chatnote"); if (n) n.textContent = t; };

  /* where chatAdd puts a bubble (index.html): a forced tab, else the tab a send started in, else the open one */
  function sink(text) {
    const id = S.force || S.pinned; if (!id || id === S.active || !tabOf(id)) return null;
    const b = stash(id);
    if (text !== "…thinking") { S.unread[id] = (S.unread[id] || 0) + 1; root.setTimeout(paintStrip, 0); }
    return b;
  }
  function pin() { S.pinned = S.active; }
  /** -> true when the send was not in the 💬 Chat tab or you are not on it now (index.html then does not reload the project's chat) */
  function unpin() { const id = S.pinned; S.pinned = ""; if (id) save(); return !!id && (id !== "main" || S.active !== "main"); }

  /* ---- keep: each tab's messages in this browser */
  function msgsOf(id) {
    const b = boxOf(id); if (!b) return [];
    return [...b.querySelectorAll(".cm:not(.day)")].filter((e) => e._raw != null && !e.classList.contains("thinkmsg"))
      .map((e) => Object.assign({ r: e.classList.contains("assistant") ? "assistant" : "user", t: String(e._raw), n: String(e._who || "") }, e._at ? { a: e._at } : {}, e._x ? { x: e._x } : {}));   // 3.438.0: when it was said
  }
  function save() {
    try {
      const msgs = {}; for (const t of S.tabs) if (t.kind !== "main") msgs[t.id] = keepMsgs(msgsOf(t.id));
      root.localStorage.setItem(LS, JSON.stringify({ tabs: S.tabs.filter((t) => t.kind !== "main"), msgs }));
    } catch (e) { /* this browser keeps nothing - fine */ }
  }
  function load() { try { return JSON.parse(root.localStorage.getItem(LS) || "null"); } catch (e) { return null; } }

  /* ---- add a bubble to a tab (open or not) */
  function addIn(id, role, text, who, at) {
    if (typeof root.chatAdd !== "function") return null;
    const t = tabOf(id), by = role === "assistant" ? ((t && t.speaks && t.speaks[who]) || who || undefined) : undefined;
    S.force = id;
    let el = null; try { el = root.chatAdd(role, text, "", by, at != null ? at : (t && t.kind !== "main" ? Date.now() : undefined)); } finally { S.force = ""; }   // 3.438.0: its time
    if (el) { el._raw = String(text); el._who = role === "assistant" ? String(who || "") : ""; }
    return el;
  }

  /* ---- the strip */
  function strip() {
    let s = $("chatTabs"); if (s) return s;
    const lg = log(); if (!lg || !lg.parentNode) return null;
    if (!$("chatTabsCss")) { const st = doc.createElement("style"); st.id = "chatTabsCss"; st.textContent =
      "#chatTabs{display:flex;gap:3px;align-items:flex-end;flex-wrap:wrap;padding:3px 2px 0;border-bottom:1px solid var(--line,#3a342a)}"
      + "#chatTabs .ctab{display:inline-flex;align-items:center;gap:4px;max-width:220px;padding:3px 8px;border:1px solid var(--line,#3a342a);border-bottom:none;border-radius:7px 7px 0 0;background:transparent;color:inherit;font:inherit;font-size:12px;cursor:pointer;opacity:.75}"
      + "#chatTabs .ctab.on{opacity:1;background:var(--panel-2,#26221b);box-shadow:inset 0 2px 0 var(--tiger,#f59e2c)}"
      + "#chatTabs .ctab .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}"
      + "#chatTabs .ctab .un{min-width:16px;padding:0 4px;border-radius:8px;background:#e07bb0;color:#fff;font-size:10px;text-align:center}"
      + "#chatTabs .ctab .cx,#chatTabs .ctab .cz{border:none;background:none;color:inherit;opacity:.6;padding:0 2px;cursor:pointer;font-size:11px}#chatTabs .ctab .cx:hover,#chatTabs .ctab .cz:hover{opacity:1}"
      + "#chatnote .cfundo{margin-left:6px;padding:0 6px;font-size:11px}"
      + "#chatTabs .ctab.new{animation:ctabPulse 1.2s ease-in-out 3}@keyframes ctabPulse{50%{background:rgba(224,123,176,.35)}}"
      + "#chatTabPop{position:absolute;z-index:60;min-width:240px;max-width:320px;max-height:340px;overflow:auto;padding:8px;border:1px solid var(--line,#3a342a);border-radius:8px;background:var(--panel,#1d1a15);box-shadow:0 8px 24px rgba(0,0,0,.45);font-size:12px}"
      + "#chatTabPop .ctrow{display:flex;align-items:center;gap:6px;padding:2px 0}#chatTabPop .ctrow label{flex:1;display:flex;gap:6px;align-items:center;cursor:pointer;min-width:0}"
      + "#chatTabPop .ctrow label span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#chatTabPop .ctfoot{display:flex;gap:6px;margin-top:6px;border-top:1px solid var(--line,#3a342a);padding-top:6px}";
      doc.head.appendChild(st); }
    s = doc.createElement("div"); s.id = "chatTabs"; s.setAttribute("role", "tablist"); s.setAttribute("aria-label", "Conversations");
    lg.parentNode.insertBefore(s, lg);
    // 3.454.1: right-click a character's tab = its menu (✏ Edit, 🔊, 👗, 🧠 its LLM, 🗑 Delete - static/qpwho.js)
    s.addEventListener("contextmenu", (e) => {
      const tb = e.target.closest(".ctab"), t = tb && tabOf(tb.dataset.id);
      if (!t || t.kind !== "char" || !root.H3QpWho || !root.H3QpWho.menu) return;
      e.preventDefault(); e.stopPropagation(); root.H3QpWho.menu(t.name, e.clientX, e.clientY, { from: "tab" });
    });
    s.addEventListener("click", (e) => {
      const x = e.target.closest(".cx"); if (x) { e.stopPropagation(); close(x.closest(".ctab").dataset.id); return; }
      const z = e.target.closest(".cz"); if (z) { e.stopPropagation(); const id = z.closest(".ctab").dataset.id; activate(id); clearTab(e); return; }   // 3.454.0 🧹
      const tb = e.target.closest(".ctab"); if (!tb) return;
      if (tb.dataset.id === "+") { openPop(tb); return; }
      activate(tb.dataset.id);
    });
    return s;
  }
  function paintStrip() {
    const s = strip(); if (!s) return;
    s.innerHTML = S.tabs.map((t) => {
      const on = t.id === S.active, n = S.unread[t.id] || 0, title = tabTitle(t);
      const tip = t.kind === "main" ? "The chat with the assistant (this project's chat - 🆕 💾 📂 are about this one)" : t.kind === "group" ? `A group chat: what you type goes to ${t.members.map((m) => t.speaks[m] || m).join(", ")} - each answers in turn` : `Your conversation with ${t.name} - right-click: ✏ edit, 🔊 voice, 👗 look, 🧠 its LLM, 🗑 delete`;   // 3.454.1
      return `<button type="button" class="ctab${on ? " on" : ""}${n && !on ? " new" : ""}" role="tab" aria-selected="${on}" data-id="${esc(t.id)}" title="${esc(tip)}"><span class="nm">${esc(title)}</span>`
        + (n && !on ? `<span class="un" aria-label="${n} new">${n}</span>` : "") + (t.kind === "char" ? `<span class="cz" role="button" aria-label="Clear the chat with ${esc(title)}" title="🧹 Clear this chat and give ${esc(title)} a fresh start - older talks are no longer recalled, so they stop repeating themselves (nothing is deleted; ↺ Undo right after)">🧹</span>` : "")   // 3.454.0
          + (t.kind === "main" ? "" : `<span class="cx" role="button" aria-label="Close ${esc(title)}" title="Close this tab - the character keeps its memory of the talk">✕</span>`) + "</button>";
    }).join("") + '<button type="button" class="ctab" data-id="+" title="Talk with a character in its own tab, or tick two or more for a 👥 group chat" aria-label="New conversation">＋</button>';
  }

  /* ---- switching */
  function setTalk(name) {
    if (!root.H3Talk || !root.H3Talk.set) return;
    S.guard = true; try { if (root.H3Talk.who() !== name) root.H3Talk.set(name); } finally { S.guard = false; }
  }
  function paintBar(t) {
    const g = t && t.kind === "group";
    const box = $("chatTalkBox"); if (box) box.style.display = g ? "none" : "flex";
    if (g) ["chatTalkLlm", "chatLearn", "chatInit", "chatSelfie", "chatVSelfie", "chatPhoto", "chatVideo", "chatFilm", "chatImm"].forEach((id) => { const b = $(id); if (b) b.style.display = "none"; });
  }
  function activate(id) {
    const t = tabOf(id); if (!t) return false;
    const lg = log(); if (!lg) return false;
    if (id !== S.active) {
      const from = stash(S.active); while (lg.firstChild) from.appendChild(lg.firstChild);
      const to = stash(id); while (to.firstChild) lg.appendChild(to.firstChild);
      S.active = id; lg.scrollTop = lg.scrollHeight;
    }
    S.unread[id] = 0;
    setTalk(t.kind === "char" ? t.name : "");
    paintBar(t); paintStrip(); save();
    return true;
  }
  /** a tab for this character / group (made if new) -> its id; show = bring it forward */
  function open(kind, names, show) {
    const ns = (names || []).map(String).filter(Boolean), sp = {};
    for (const n of ns) { const c = S.chars.find((x) => x.name === n); sp[n] = (c && speaksOf(c)) || (root.H3Talk && root.H3Talk.speaks ? root.H3Talk.speaks(n) : "") || n; }
    const r = addTab(S.tabs, kind, ns, sp); if (!r.id) { note("🗂 " + r.error); return ""; }
    S.tabs = r.tabs;
    if (r.added) {   // what this character said before in this page's talk carries on
      const t = tabOf(r.id);
      if (t.kind === "char" && root.H3Talk && root.H3Talk.turns && !(root.H3Talk.turns[t.name] || []).length) root.H3Talk.turns[t.name] = [];
    }
    if (show) activate(r.id); else { paintStrip(); save(); }
    return r.id;
  }
  function close(id) {
    const t = tabOf(id); if (!t || t.kind === "main") return;
    S.running[id] = false;
    const r = closeTab(S.tabs, id);
    if (S.active === id) activate(tabOf(r.next) ? r.next : "main");
    S.tabs = r.tabs; delete S.stash[id]; delete S.unread[id];
    paintStrip(); save();
  }
  /** a character writes to you (💌, ☀, after a ✓ card): its tab opens if it is not there - you are not taken away from yours */
  function addTo(name, role, text) {
    const n = String(name || ""); if (!n) return root.chatAdd ? root.chatAdd(role, text) : null;
    const id = open("char", [n], false);
    const el = addIn(id, role, text, n);
    if (id !== S.active) { note(`💌 ${tabTitle(tabOf(id)).replace(/^🎭 /, "")} wrote to you - its tab`); }
    save();
    return el;
  }

  /* ---- 👥 a group chat: every member answers in turn (POST /api/rooms/turn) */
  const group = () => { const t = tabOf(S.active); return t && t.kind === "group" ? t : null; };
  async function groupSend(text) {
    const t = group(); if (!t) return false;
    const id = t.id, lines = linesOf(msgsOf(id).slice(0, -1));   // what was said before your new line (chatSend has added it)
    S.running[id] = true;
    let first = true;
    for (const m of t.members) {
      if (S.running[id] === false || !tabOf(id)) break;
      const typing = addIn(id, "assistant", "…thinking", m); if (typing) typing.classList.add("thinkmsg");
      let j = null;
      try {
        const r = await root.fetch("/api/rooms/turn", { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ seats: t.members, lines, say: first ? [text] : [], speaker: m, topic: "" }) });
        j = await r.json().catch(() => ({}));
        if (!r.ok && j.ok !== false) j = { ok: false, error: j.error || "HTTP " + r.status };
      } catch (e) { j = { ok: false, error: e.message || String(e) }; }
      if (typing) typing.remove();
      if (first) { lines.push({ who: "You", text }); first = false; }
      if (j && j.ok) { addIn(id, "assistant", j.reply, m); lines.push({ who: m, text: j.reply }); }
      else addIn(id, "assistant", "⚠ " + ((j && j.error) || "no answer"), m);
      save();
    }
    S.running[id] = false;
    return true;
  }

  /* ---- ＋: pick characters */
  async function chars() {
    try { const j = await (await root.fetch("/api/characters")).json(); S.chars = (j.characters || []).slice().sort((a, b) => String(a.name).localeCompare(String(b.name))); } catch (e) { /* the last list */ }
    return S.chars;
  }
  function closePop() { const p = $("chatTabPop"); if (p) p.remove(); doc.removeEventListener("mousedown", outside, true); }
  function outside(e) { const p = $("chatTabPop"); if (p && !p.contains(e.target) && !e.target.closest("#chatTabs .ctab[data-id='+']")) closePop(); }
  async function openPop(btn) {
    if ($("chatTabPop")) { closePop(); return; }
    const p = doc.createElement("div"); p.id = "chatTabPop"; p.setAttribute("role", "dialog"); p.setAttribute("aria-label", "Talk with");
    p.innerHTML = '<div class="dim">reading your characters…</div>';
    const host = btn.offsetParent || doc.body; host.appendChild(p);
    p.style.left = btn.offsetLeft + "px"; p.style.top = (btn.offsetTop + btn.offsetHeight + 2) + "px";
    doc.addEventListener("mousedown", outside, true);
    const L = await chars();
    if (!L.length) { p.innerHTML = '<div class="dim">No characters in this project yet - make one in the 🎭 Characters tab.</div>'; return; }
    p.innerHTML = '<div class="dim" style="margin-bottom:4px">💬 one in its own tab - or tick two or more for a 👥 group chat</div>'
      + L.map((c, i) => { const sp = speaksOf(c), lab = sp && sp !== c.name ? `${sp} (${c.name})` : c.name;
        return `<div class="ctrow"><label title="${esc(c.llm_file ? "its LLM: " + c.llm_file : "no LLM of its own yet - 🧠 beside its name in the chat")}"><input type="checkbox" data-i="${i}"><span>${esc(lab)}${c.llm_file ? "" : " ⚠"}</span></label>`
          + `<button type="button" class="ghost ctone" data-i="${i}" title="Talk with ${esc(sp || c.name)} in its own tab" aria-label="Talk with ${esc(sp || c.name)}">💬</button></div>`; }).join("")
      + '<div class="ctfoot"><button type="button" id="chatTabGroup" disabled title="Tick two or more characters">👥 Group chat</button><button type="button" class="ghost" id="chatTabCancel">Cancel</button></div>';
    const ticked = () => [...p.querySelectorAll("input[type=checkbox]:checked")].map((x) => L[+x.dataset.i].name);
    p.addEventListener("change", () => { const n = ticked().length, g = $("chatTabGroup"); g.disabled = n < 2; g.textContent = n >= 2 ? `👥 Group chat (${n})` : "👥 Group chat"; });
    p.querySelectorAll(".ctone").forEach((b) => b.addEventListener("click", () => { closePop(); open("char", [L[+b.dataset.i].name], true); }));
    $("chatTabGroup").addEventListener("click", () => { const ns = ticked(); if (ns.length < 2) return; closePop(); open("group", ns, true);
      const no = L.filter((c) => ns.includes(c.name) && !c.llm_file).map((c) => speaksOf(c) || c.name);
      note(no.length ? `👥 ${no.join(", ")} need an LLM of their own to answer (🧠 - talk with each one in its tab first)` : "👥 a group chat - what you type goes to all of them, each answers in turn"); });
    $("chatTabCancel").addEventListener("click", closePop);
  }

  /* ---- 🧹 / 🆕 in a character or group tab clear THAT tab */
  function clearTab(e) {
    const t = tabOf(S.active); if (!t || t.kind === "main") return;
    e.stopImmediatePropagation(); e.preventDefault();
    const lg = log(); if (lg) lg.textContent = "";
    S.running[t.id] = false;
    if (t.kind === "char" && root.H3Talk && root.H3Talk.turns) root.H3Talk.turns[t.name] = [];
    save();
    if (t.kind !== "char") { note(`🧹 ${tabTitle(t)} cleared here (what the characters remember stays with them)`); return; }
    // 3.454.0 (Tim: "add a clear chat button to each characters chat, it might be doing a rag and repeating itself"): a fresh start - talks
    // from before now are not recalled (lib/characterFresh.js); nothing deleted, ↺ Undo
    note(`🧹 ${tabTitle(t)} starts fresh…`);
    fresh(t.name, false).then((r) => {
      const n = $("chatnote"); if (!n) return;
      if (!r || !r.ok) { n.textContent = `🧹 ${tabTitle(t)} cleared here - ⚠ the fresh start did not take: ${(r && r.error) || "no answer"}`; return; }
      n.textContent = `🧹 ${tabTitle(t)} starts fresh: the chat is cleared and older talks are no longer recalled (their history, knowledge and notes stay).`;
      const u = doc.createElement("button"); u.type = "button"; u.className = "ghost cfundo"; u.textContent = "↺ Undo"; u.title = `${tabTitle(t)} recalls older talks again`;
      u.onclick = async () => { const b = await fresh(t.name, true); n.textContent = b && b.ok ? `↺ ${tabTitle(t)} recalls older talks again (the chat stays cleared)` : "⚠ " + ((b && b.error) || "no answer"); };
      n.appendChild(u);
    });
  }
  async function fresh(name, undo) {
    try { const r = await root.fetch("/api/characters/fresh", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, undo: !!undo }) }); return await r.json(); }
    catch (e) { return { ok: false, error: e.message }; }
  }

  /* ---- boot */
  /** 3.527.0: a kept message's cards, sources … (ext/promptdock/ptassistant.js - it may load after this) */
  function withIt(el, x, who, n) { const A = root.H3Assistant; if (A && A.restore) { try { A.restore(el, x, who); } catch (e) { /* the words are there */ } } else if (n < 40) root.setTimeout(() => withIt(el, x, who, n + 1), 250); }
  function restore() {
    const d = load(); if (!d || !Array.isArray(d.tabs)) return;
    for (const t of d.tabs) {
      if (!t || !t.id || tabOf(t.id)) continue;
      if (t.kind === "group" && Array.isArray(t.members) && t.members.length >= 2) S.tabs.push({ id: t.id, kind: "group", members: t.members.map(String), speaks: t.speaks || {} });
      else if (t.kind === "char" && t.name) S.tabs.push({ id: t.id, kind: "char", name: String(t.name), speaks: t.speaks || {} });
      else continue;
      const msgs = keepMsgs((d.msgs || {})[t.id]);
      for (const m of msgs) { const el = addIn(t.id, m.r, m.t, m.n, m.a ? +m.a : 0); if (el && m.x) { el._x = m.x; withIt(el, m.x, m.n, 0); } }   // 3.438.0: 0 = an old one kept without its time - the name alone
      S.unread[t.id] = 0;
      if (t.kind === "char" && root.H3Talk && root.H3Talk.turns && !(root.H3Talk.turns[t.name] || []).length) root.H3Talk.turns[t.name] = turnsOf(msgs);
    }
  }
  function hook() {
    const T = root.H3Talk; if (!T || T._tabsHooked) return !!T;
    T._tabsHooked = true;
    const os = T.set;
    T.set = function (n) { os.call(T, n); if (S.guard) return; const name = String(n || "");   // 🗣 / 💬 on a card / 💬 Reply: its tab
      if (name) open("char", [name], true); else if (S.active !== "main" && tabOf(S.active) && tabOf(S.active).kind === "char") activate("main"); };
    return true;
  }
  function boot(tries) {
    if (!log() || typeof root.chatAdd !== "function" || !root.H3Talk) { if ((tries || 0) < 80) root.setTimeout(() => boot((tries || 0) + 1), 250); return; }
    if (S.booted) return; S.booted = true;
    hook(); strip(); restore(); paintStrip();
    for (const id of ["chatClear", "chatNew"]) { const b = $(id); if (b) b.addEventListener("click", clearTab, true); }
    root.addEventListener("beforeunload", save);
    chars();
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", () => boot(0)); else boot(0);

  root.H3ChatTabs = Object.assign({ open, close, activate, addTo, group: () => !!group(), groupSend, sink, pin, unpin,
    toMain: () => { if (S.active !== "main") activate("main"); }, active: () => S.active, tabs: () => S.tabs.map((t) => Object.assign({ title: tabTitle(t), unread: S.unread[t.id] || 0 }, t)),
    msgs: (id) => keepMsgs(msgsOf(id || S.active)), save }, pure);
})(typeof window !== "undefined" ? window : globalThis);
