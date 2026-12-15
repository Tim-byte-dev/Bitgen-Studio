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
 * Pure (Node: scripts/test-mind338.js): optionsHtml(chars, picked), llmOptionsHtml(files, picked).
 */
(function (root) {
  "use strict";
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const base = (f) => String(f || "").split(/[\\/]/).pop();
  function optionsHtml(chars, picked) {
    return '<option value="">the assistant</option>' + (chars || []).map((c) => `<option value="${esc(c.name)}"${c.name === picked ? " selected" : ""}>${esc(c.name)}</option>`).join("");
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
  const who = () => { try { return root.localStorage.getItem(KEY) || ""; } catch (e) { return ""; } };
  const on = () => !!who();
  const api = async (u, body) => { const r = await root.fetch(u, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}); const j = await r.json().catch(() => ({})); if (!r.ok && j.ok !== false) throw new Error(j.error || "HTTP " + r.status); return j; };
  async function fillChars() {
    const s = $("chatTalk"); if (!s) return;
    let L = []; try { L = (await api("/api/characters")).characters || []; } catch (e) { L = []; }
    const cur = who();
    s.innerHTML = optionsHtml(L.slice().sort((a, b) => a.name.localeCompare(b.name)), cur);
    if (cur && !L.some((c) => c.name === cur)) set("");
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
    fillLlm();
  }
  /** talk to the picked character: -> {text, who} for the chat (null = no character picked) */
  async function route(t) {
    const n = who(); if (!n) return null;
    const T = (turns[n] = turns[n] || []);
    const go = () => api("/api/characters/talk", { name: n, text: t, turns: T.slice(-12) });
    const j = root.H3Busy && root.H3Busy.task ? await root.H3Busy.task(`💬 ${n} is typing`, go) : await go();
    if (!j.ok) { if (j.need === "llm") { fillLlm(); const s = $("chatTalkLlm"); if (s) s.focus(); } return { text: "⚠ " + (j.error || "no answer"), who: n }; }
    T.push({ role: "user", content: t }, { role: "assistant", content: j.reply });
    if (T.length > 40) T.splice(0, T.length - 40);
    return { text: j.reply, who: j.name || n, suggestions: j.suggestions || [], replies: j.replies || [], sources: j.sources || [], maps: j.maps || [], report: j.report || null };   // 3.399.0: 📄   // 3.393.0: 🌐  3.395.0: 🗺   // 3.385.0: ✉ reply cards   // 3.382.0: 🗂 the Assistant's event cards
  }
  /** 💬 on a card: the chat docker forward, that character picked */
  function talkWith(name) {
    set(name);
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
      s.addEventListener("change", () => set(s.value));
      fillChars().then(fillLlm);
    }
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
  root.H3Talk = Object.assign({ on, who, set, route, talkWith, fillChars, fillLlm, turns }, pure);
})(typeof window !== "undefined" ? window : globalThis);
