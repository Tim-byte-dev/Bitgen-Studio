/* ext/promptdock/ptinitiative.js — 3.344.0: 💌 A CHARACTER MAY MESSAGE YOU FIRST (window.H3Initiative) - the page half of
 * lib/characterInitiative.js (claude/PROPOSAL-LIVING-CHARACTERS.md stage 6). OFF until you turn it on for a character:
 *  - 💌 on the chat docker's bar (while you talk with a character): its switch - lit when that character may message you first.
 *  - every few minutes, while you have been idle IDLE_MIN minutes and nothing is busy, the page asks which characters may (at most once a
 *    day each, 09:00-21:00, 3 h apart - the server decides) and lets ONE of them write to you: its message comes up in the chat under
 *    its name with 💌, and 💬 Reply picks that character in 🗣 so your answer goes to it.
 * Pure (Node: scripts/test-initiative344.js): IDLE_MIN, idleEnough(lastInput, now, busy).
 */
(function (root) {
  "use strict";
  const IDLE_MIN = 4, EVERY_MIN = 7;
  const idleEnough = (last, now, busy) => !busy && (now - last) >= IDLE_MIN * 60e3;
  const pure = { IDLE_MIN, EVERY_MIN, idleEnough };
  if (typeof module !== "undefined" && module.exports && !root.document) { module.exports = pure; return; }

  const doc = root.document, $ = (id) => doc.getElementById(id);
  let lastInput = Date.now(), asking = false;
  for (const ev of ["keydown", "mousedown", "wheel", "touchstart"]) doc.addEventListener(ev, () => { lastInput = Date.now(); }, { passive: true, capture: true });
  const api = async (u, body) => { const r = await root.fetch(u, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}); const j = await r.json().catch(() => ({})); if (!r.ok && j.ok !== false) throw new Error(j.error || "HTTP " + r.status); return j; };
  const who = () => (root.H3Talk && root.H3Talk.who ? root.H3Talk.who() : "");
  const busyNow = () => { try { return !!(root.H3Busy && root.H3Busy.activity && root.H3Busy.activity().length) || !!(root.H3Goal && root.H3Goal.running && root.H3Goal.running()) || !!(root.H3Room && root.H3Room.running && root.H3Room.running()); } catch (e) { return false; } };

  async function paint() {
    const b = $("chatInit"); if (!b) return;
    const n = who(); b.style.display = n ? "" : "none"; if (!n) return;
    let on = false; try { on = !!(await api("/api/characters/initiative?name=" + encodeURIComponent(n))).on; } catch (e) { on = false; }
    b.style.outline = on ? "2px solid #e07bb0" : ""; b.setAttribute("aria-pressed", on ? "true" : "false");
    b.title = on ? `💌 ${n} may message you first (at most once a day, 9am-9pm, while you are idle) - click to turn it off` : `💌 Let ${n} message you first now and then - off until you turn it on`;
  }
  async function toggle() {
    const n = who(); if (!n) return;
    try { const s = await api("/api/characters/initiative?name=" + encodeURIComponent(n)); await api("/api/characters/initiative", { name: n, on: !s.on }); } catch (e) { if (root.appNote) root.appNote("💌 " + e.message); }
    paint();
  }
  /** show a character's message in the chat: under its name, 💌, with 💬 Reply */
  function show(name, text, j) {
    if (typeof root.chatAdd !== "function") return null;
    // 3.405.0 (Tim: "if sam or another specialist talks to me, open a new tab in prompt chat"): into ITS tab (ext/chatdock/chattabs.js)
    const el = root.H3ChatTabs && root.H3ChatTabs.addTo ? root.H3ChatTabs.addTo(name, "assistant", text) : root.chatAdd("assistant", text); if (!el) return null;
    const x = j || {};   // 3.384.0: 🗂 an assistant's morning brief - its title, its event cards, said in its voice
    el.classList.add("initmsg"); const w = el.querySelector(".who"); if (w) w.textContent = x.brief ? `☀ ${x.speaksAs || name}'s morning brief` : "💌 " + name;
    if (x.brief) { el.classList.add("pabrief"); if (x.suggestions && x.suggestions.length && root.H3Assistant) root.H3Assistant.cards(el, x.suggestions, name); if (x.replies && x.replies.length && root.H3Assistant) root.H3Assistant.mailCards(el, x.replies, name); if (root.H3CharVoice) root.H3CharVoice.say(name, text); }
    const r = doc.createElement("button"); r.type = "button"; r.className = "ghost initreply"; r.textContent = "💬 Reply"; r.title = `Answer ${name} - picks ${name} in 🗣`;
    r.addEventListener("click", () => { if (root.H3Talk) root.H3Talk.talkWith(name); const T = root.H3Talk && root.H3Talk.turns; if (T) { T[name] = T[name] || []; T[name].push({ role: "assistant", content: text }); } });
    el.appendChild(r);
    const log = $("chatlog"); if (log) log.scrollTop = log.scrollHeight;
    try { if (root.H3ChatTabs && root.H3ChatTabs.save) root.H3ChatTabs.save(); } catch (e) { /* fine */ }
    return el;
  }
  /** one try: who may write now (the server's rules), one of them at random writes */
  async function tick(force) {
    if (asking) return null;
    if (!force && (!idleEnough(lastInput, Date.now(), busyNow()) || doc.hidden)) return null;
    asking = true;
    try {
      const d = (await api("/api/characters/initiative/due")).due || []; if (!d.length) return null;
      const name = d[Math.floor(Math.random() * d.length)];
      const j = await api("/api/characters/initiative/compose", { name });
      if (!j.ok) return null;
      return show(j.name, j.text, j);
    } catch (e) { return null; } finally { asking = false; }
  }
  function wire() {
    const b = $("chatInit"); if (b && !b.dataset.wired) { b.dataset.wired = "1"; b.addEventListener("click", toggle); }
    const s = $("chatTalk"); if (s && !s.dataset.initWired) { s.dataset.initWired = "1"; s.addEventListener("change", () => root.setTimeout(paint, 50)); }
    if (root.H3Talk && !root.H3Talk._initHooked) { root.H3Talk._initHooked = true; const os = root.H3Talk.set; root.H3Talk.set = (n) => { os(n); root.setTimeout(paint, 60); };
      const ot = root.H3Talk.talkWith; root.H3Talk.talkWith = (n) => { ot(n); root.setTimeout(paint, 60); }; }   // 💬 on a card picks it inside pttalk.js
    paint();
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", wire); else wire();
  root.setTimeout(wire, 1500); root.setTimeout(wire, 5000);
  root.setInterval(() => { tick(false); }, EVERY_MIN * 60e3);
  root.H3Initiative = Object.assign({ tick, show, paint, toggle, idle: () => Date.now() - lastInput }, pure);
})(typeof window !== "undefined" ? window : globalThis);
