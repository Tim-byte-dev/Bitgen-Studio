/* ext/promptdock/pttalk.js — 3.338.0: 🗣 TALK TO A CHARACTER (window.H3Talk) - the page half of lib/characterMind.js.
 * Tim (verbatim): "the characters aren't for videos only , they are there so we can assign an llm to them so they can become real and
 * learn and interact with each other and me according to the thesis"; his answers: from the chat docker AND the character's card;
 * always its own model; the original bitGen's memory format.
 *  - the chat docker's bar: 🗣 [the assistant ▾ | every character]; with a character picked, what you send in the Prompt box goes to
 *    that character (static/index.html chatSend asks H3Talk.route first), its reply comes back under its own name, and
 *    🧠 [its own LLM ▾] beside it sets profile.llm_file (POST /api/characters/llm) - a character with none says so and the picker lights up.
 *  - each character card in the Video docker gets 💬 (talk to it): the chat docker comes forward with that character picked.
 *  - the conversation's recent turns ride along per character (this page's memory); the character's own memory is its history files.
 *  - the busy pill while it thinks ("🗣 Kevin is thinking" - the first word after picking a new LLM loads that model).
 * 3.407.0 🤝 (Tim: "if we ask one character they can send us to the specialist and continue next"): a reply with a hand-off ({handoff:
 *  {to, speaks}} - lib/characterTeam.js) gets "↪ over to Kevin" under it, then the specialist's 🗂 tab opens (H3Talk.set) and THEY are asked
 *  Tim's own words (static/index.html chatSend again, with from = who sent him); two hops at most.
 * Pure (Node: scripts/test-mind338.js): optionsHtml(chars, picked), llmOptionsHtml(files, picked).
 */
(function (root) {
  /** 3.490.0 (Tim: "please let all characters see whats in the reference docker"): the docker written to the project first (static/refkeep.js -
   *  it is kept within a second or two of a change; a talk right after a drop must not miss it) - never more than 2.5 s */
  function refsNow() { try { const K = root.H3RefKeep; if (!K || !K.save) return Promise.resolve(); return Promise.race([Promise.resolve(K.save()).catch(() => {}), new Promise((ok) => root.setTimeout(ok, 2500))]); } catch (e) { return Promise.resolve(); } }

  "use strict";
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const base = (f) => String(f || "").split(/[\\/]/).pop();
  // 3.403.0 (Tim: "the name of the specialist is changing to "assistant" in prompt chat, instead of the preferred name"): the name a
  // character goes by (bitgen.speaksAs - Sam for Samantha Guy) is what the picker and its replies show
  const speaksOf = (c) => String((c && c.bitgen && c.bitgen.speaksAs) || "").trim();
  function optionsHtml(chars, picked) {
    return '<option value="">the assistant</option>' + (chars || []).map((c) => { const sp = speaksOf(c); return `<option value="${esc(c.name)}"${c.name === picked ? " selected" : ""}>${esc(sp && sp !== c.name ? `${sp} (${c.name})` : c.name)}</option>`; }).join("");
  }
  function llmOptionsHtml(files, picked) {
    const L = (files || []).map(base), p = base(picked);
    return `<option value=""${p ? "" : " selected"}>🧠 pick its own LLM…</option>` + L.map((f) => `<option value="${esc(f)}"${f === p ? " selected" : ""}>🧠 ${esc(f)}</option>`).join("")
      + (p && !L.includes(p) ? `<option value="${esc(p)}" selected>🧠 ${esc(p)} (not in the LLM folder)</option>` : "");
  }
  const pure = { optionsHtml, llmOptionsHtml };
  if (typeof module !== "undefined" && module.exports && !root.document) { module.exports = pure; return; }

  const doc = root.document, $ = (id) => doc.getElementById(id);
  const KEY = "h3.chat.talk";
  const turns = {};             // name -> [{role, content}] this page's conversation with each character
  const SPEAKS = {};            // 3.403.0: name -> the name it goes by (Sam)
  const speaks = (n) => SPEAKS[n] || n;
  const who = () => { try { return root.localStorage.getItem(KEY) || ""; } catch (e) { return ""; } };
  const on = () => !!who();
  const api = async (u, body) => { const r = await root.fetch(u, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}); const j = await r.json().catch(() => ({})); if (!r.ok && j.ok !== false) throw new Error(j.error || "HTTP " + r.status); return j; };
  async function fillChars() {
    const s = $("chatTalk"); if (!s) return;
    let L = [], ok = false; try { L = (await api("/api/characters")).characters || []; ok = true; } catch (e) { L = []; }
    const cur = who();
    if (!ok) { if (cur && !s.options.length) s.innerHTML = optionsHtml([{ name: cur }], cur); return; }   // 3.403.0: a failed list never drops who you talk with
    for (const c of L) if (speaksOf(c)) SPEAKS[c.name] = speaksOf(c);
    s.innerHTML = optionsHtml(L.slice().sort((a, b) => a.name.localeCompare(b.name)), cur);
    if (cur && !L.some((c) => c.name === cur)) { s.insertAdjacentHTML("beforeend", `<option value="${esc(cur)}" selected>${esc(cur)} (not in this project)</option>`); s.value = cur; }   // 3.403.0: kept - not "the assistant"
  }
  async function fillLlm() {
    const s = $("chatTalkLlm"); if (!s) return;
    const n = who(); s.style.display = n ? "" : "none"; if (!n) return;
    let files = [], mine = "";
    try { files = (await api("/api/llms")).files || []; } catch (e) { files = []; }
    try { mine = (await api("/api/characters/mind?name=" + encodeURIComponent(n))).llm_file || ""; } catch (e) { mine = ""; }
    s.innerHTML = llmOptionsHtml(files, mine); s.title = `${n}'s own LLM - every character can run its own model (switching loads it)`;
    s.style.outline = mine ? "" : "2px solid var(--tiger, #f59e2c)";
  }
  function set(name) {
    try { root.localStorage.setItem(KEY, name || ""); } catch (e) { /* fine */ }
    const s = $("chatTalk"); if (s && s.value !== (name || "")) { if (name && ![...s.options].some((o) => o.value === name)) s.insertAdjacentHTML("beforeend", optionsHtml([{ name }], name).replace(/^<option value="">the assistant<\/option>/, "")); s.value = name || ""; }
    fillLlm(); paintSelfie();
  }
  /* 3.403.0 🤳 / 🎥 a selfie from the character you talk with (static/charselfie.js) - its words in the chat, the picture under them */
  function paintSelfie() { const on = !!who(); ["chatSelfie", "chatVSelfie", "chatPhoto", "chatVideo", "chatFilm", "chatImm"].forEach((id) => { const b = $(id); if (b) b.style.display = on ? "" : "none"; }); }   // 3.417.0: + 📷 📹  3.421.0: + 🎭
  async function selfie(kind, shot, o) {
    const n = (o && o.name) || who(); if (!n || !root.H3Selfie) return;
    const T = (turns[n] = turns[n] || []), add = typeof root.chatAdd === "function" ? root.chatAdd : null, mine = shot === "photo", quiet = !!(o && o.quiet);
    if (add && !quiet) add("user", mine ? (kind === "video" ? "📹" : "📷") : kind === "video" ? "🎥" : "🤳");   // 3.439.0: quiet = asked in words / its own choice - no 🤳 bubble of yours
    const l = $("chatTalkLlm");
    let el = null;
    try {
      await root.H3Selfie.take(n, kind, { shot: mine ? "photo" : "selfie", turns: T.slice(-8), llm_file: l && l.value ? String(l.value) : "", speaks: speaks(n),
        onNote: (t) => { if (add) { const x = add("assistant", t); const w = x && x.querySelector(".who"); if (w) w.textContent = "📸"; } },   // 3.408.3: its portrait first
        onSay: (line) => { if (!quiet) T.push({ role: "user", content: mine ? (kind === "video" ? "(I film you)" : "(I take your photo)") : kind === "video" ? "(a video selfie, please)" : "(a selfie, please)" }); T.push({ role: "assistant", content: line });
          if (add) { el = add("assistant", line); const w = el && el.querySelector(".who"); if (w) { if (root.chatWho) root.chatWho(w, speaks(n)); else w.textContent = speaks(n); } } },   // 3.438.0: its time kept
        onMedia: (names) => { if (el && names.length) el.insertAdjacentHTML("beforeend", root.H3Selfie.mediaHtml(names)); } });
    } catch (e) { if (add) { const x = add("assistant", "⚠ " + (e.message || e)); const w = x && x.querySelector(".who"); if (w) w.textContent = speaks(n); } if (e.need === "llm") { fillLlm(); if (l) l.focus(); } }
  }
  /** talk to the picked character: -> {text, who} for the chat (null = no character picked) */
  let pending = null;           // 3.407.0: {from, hop} for the next route() - a hand-off's second ask
  async function route(t, o) {
    const n = who(); if (!n) return null;
    const T = (turns[n] = turns[n] || []);
    const pf = pending; pending = null;
    const body = Object.assign({ name: n, text: t, turns: T.slice(-12), immersive: !!(root.H3Roleplay && root.H3Roleplay.on()) }, pf && pf.from ? { from: pf.from } : {});   // 3.421.0: 🎭
    try { if (root.H3OpenDocs) body.open = root.H3OpenDocs.now(); } catch (e) { /* the talk goes without it */ }   // 3.539.0: 📂 the document that is open
    // 3.447.0 (Tim: "yes please build the streaming"): o.onText(the words so far) as the model writes them (static/talkstream.js)
    await refsNow();   // 3.490.0: the reference docker as it is now - the character sees it
    const go = () => (o && typeof o.onText === "function" && root.H3TalkStream ? root.H3TalkStream.post("/api/characters/talk", body, o.onText) : api("/api/characters/talk", body));
    const j = root.H3Busy && root.H3Busy.task ? await root.H3Busy.task(`💬 ${speaks(n)} is typing`, go) : await go();
    if (j.speaks) SPEAKS[j.name || n] = j.speaks;
    if (!j.ok) { if (j.need === "llm") { fillLlm(); const s = $("chatTalkLlm"); if (s) s.focus(); } return { text: "⚠ " + (j.error || "no answer"), who: n, speaks: speaks(n) }; }
    T.push({ role: "user", content: t }, { role: "assistant", content: j.reply }); if (j.away && typeof root.chatAdd === "function") root.setTimeout(() => { const x = root.chatAdd("assistant", j.away), w = x && x.querySelector(".who"); if (w) w.textContent = "🔒"; }, 400);   // 3.605.0: 🔒 her model is not on this computer
    if (T.length > 40) T.splice(0, T.length - 40);
    // 3.438.0 📔 "let's look at your album": its album opens (static/charalbum.js) as its answer comes
    if (j.album && root.H3CharAlbum) root.setTimeout(() => { root.H3CharAlbum.open(j.album.name || n).catch(() => {}); }, 300);
    // 3.439.0 🤳 asked for in words ("send me a pic / a video") or its own choice (💌 on): its 🤳 / 🎥 into the queue at once (lib/characterShots.js)
    if (j.shot && j.shot.kind) root.setTimeout(() => { selfie(j.shot.kind === "video" ? "video" : "image", "selfie", { quiet: true, name: j.name || n }); }, 400);
    return { text: j.reply, who: j.name || n, speaks: j.speaks || speaks(n), suggestions: j.suggestions || [], changes: j.changes || [], replies: j.replies || [], sources: j.sources || [], maps: j.maps || [], report: j.report || null, handoff: j.handoff || null, npcs: j.npcs || [], want: j.want || null, design: j.design || null, song: j.song || null, script: j.script || null, build: j.build || null,   /* 3.577.0: 🧰 Rob's - it was left out here, so in this chat he said he would build and nothing came */   /* 3.532.0: 🎵 */ jobs: j.jobs || null, direction: j.direction || null,   /* 3.530.0: 💡 the creative director's */ photos: j.photos || null, sfx: j.sfx || [], opened: j.opened || [], hop: pf ? pf.hop : 0 };   // 3.459.0: 📎 the emails opened   // 3.407.0: 🤝 / 🎨   // 3.399.0: 📄   // 3.393.0: 🌐  3.395.0: 🗺   // 3.385.0: ✉ reply cards   // 3.382.0: 🗂 the Assistant's event cards
  }
  /** 3.407.0 🤝 under the reply that passed Tim on: "↪ over to Kevin"; then the specialist's tab and Tim's own words asked again */
  function handOff(el, r, text) {
    const h = r && r.handoff; if (!h || !h.to) return false;
    if (el) { const d = doc.createElement("div"); d.className = "handoff dim"; d.style.cssText = "font-size:11.5px;margin-top:4px;opacity:.8"; d.textContent = `↪ over to ${h.speaks || h.to}`; el.appendChild(d); }
    if ((r.hop || 0) >= 2) return false;
    root.setTimeout(() => {
      (root.H3Talk && root.H3Talk.set ? root.H3Talk.set : set)(h.to);   // its 🗂 tab opens (ext/chatdock/chattabs.js)
      pending = { from: r.speaks || r.who || "", hop: (r.hop || 0) + 1 };
      // 3.461.0 (Tim: "instead of saying to kevin, tim is looking to design some business cards"): the specialist gets the note about Tim
      // (third person), not Tim's own words as if he said them again
      const note = String(h.brief || text || "");
      if (typeof root.chatSend === "function") root.chatSend(note, { shown: `↪ ${r.speaks || r.who || "?"} → ${h.speaks || h.to}: ${note}` });
    }, 30);
    return true;
  }
  /** 💬 on a card: the chat docker forward, that character picked */
  function talkWith(name) {
    (root.H3Talk && root.H3Talk.set ? root.H3Talk.set : set)(name);   // 3.405.0: through H3Talk.set - its 🗂 tab opens (ext/chatdock/chattabs.js)
    const d = $("chatdock"), G = root.H3GoneDocks || {}, btn = Object.keys(G).find((b) => G[b] === "chatdock");
    if (d && d.classList.contains("dockgone") && typeof root.toggleDockGone === "function") root.toggleDockGone("chatdock", btn);
    if (d && d.classList.contains("collapsed") && typeof root.toggleCollapse === "function") root.toggleCollapse("chatdock");
    const box = $("prompt"); if (box) box.focus();
    if (root.appNote && !(turns[name] && turns[name].length)) { /* quiet: the bar shows who you are talking with */ }
  }
  function decorate() {
    const L = $("chList"); if (!L) return;
    for (const c of L.querySelectorAll(".chcard")) {
      if (c.querySelector(".chtalk")) continue;
      const b = doc.createElement("button");
      b.type = "button"; b.className = "ghost gbtn chtalk"; b.textContent = "💬"; b.title = `Talk to ${c.dataset.name} - in the chat docker, with ${c.dataset.name}'s own LLM and memory`;
      b.setAttribute("aria-label", "Talk to " + c.dataset.name); b.style.flex = "none";
      b.addEventListener("click", (e) => { e.stopPropagation(); e.preventDefault(); (root.H3Talk ? root.H3Talk.talkWith : talkWith)(c.dataset.name); });   // 3.344.0: through H3Talk, so 🌱 / 💌 hear it
      c.appendChild(b);
    }
  }
  function wire() {
    const s = $("chatTalk"), l = $("chatTalkLlm");
    if (s && !s.dataset.wired) {
      s.dataset.wired = "1";
      s.addEventListener("focus", fillChars); s.addEventListener("mousedown", () => { if (s.options.length < 2) fillChars(); });
      s.addEventListener("change", () => (root.H3Talk && root.H3Talk.set ? root.H3Talk.set : set)(s.value));   // 3.405.0: its tab
      // 3.464.1 (Tim: "when user right clicks the character name dropdown in prompt chat docker open the same right context menu to edit the
      // character as the quick prompt docker"): the character chosen there - its menu (✏ Edit, 🔊, 👗, 🧠 its LLM, 🗑 Delete - static/qpwho.js)
      s.addEventListener("contextmenu", (e) => {
        const name = s.value; if (!name || !root.H3QpWho || !root.H3QpWho.menu) return;
        e.preventDefault(); e.stopPropagation(); s.blur(); root.H3QpWho.menu(name, e.clientX, e.clientY, { from: "tab" });   // "tab": what it says goes to the prompt chat's note line
      });
      fillChars().then(fillLlm);
    }
    for (const [id, k, sh] of [["chatSelfie", "image"], ["chatVSelfie", "video"], ["chatPhoto", "image", "photo"], ["chatVideo", "video", "photo"]]) { const b = $(id); if (b && !b.dataset.wired) { b.dataset.wired = "1"; b.addEventListener("click", () => selfie(k, sh)); } }   // 3.417.0: + 📷 📹 (you take it)
    // 3.421.0: 🎭 the immersive switch beside 📹 (static/roleplay.js)
    if (!$("chatImm") && $("chatVideo") && root.H3Roleplay) { const ib = root.H3Roleplay.button("", "chatImm"); ib.style.display = "none"; $("chatVideo").after(ib); }
    paintSelfie();
    if (l && !l.dataset.wired) {
      l.dataset.wired = "1";
      l.addEventListener("change", async () => {
        const n = who(); if (!n) return;
        try { await api("/api/characters/llm", { name: n, llm_file: l.value }); l.style.outline = l.value ? "" : "2px solid var(--tiger, #f59e2c)"; }
        catch (e) { if (root.appNote) root.appNote("🧠 " + e.message); }
      });
    }
    const L = $("chList");
    if (L && !L.dataset.talkObs) { L.dataset.talkObs = "1"; new root.MutationObserver(decorate).observe(L, { childList: true, subtree: true }); decorate(); }
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", wire); else wire();
  root.setTimeout(wire, 1500); root.setTimeout(wire, 5000);
  root.H3Talk = Object.assign({ on, who, set, route, talkWith, fillChars, fillLlm, turns, speaks, selfie, handOff }, pure);   // 3.407.0: handOff   // 3.403.0: speaks(name) - the name it goes by
})(typeof window !== "undefined" ? window : globalThis);
