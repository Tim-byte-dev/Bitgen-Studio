/* ext/promptdock/ptlearn.js — 3.340.0: 🌱 A CHARACTER LEARNS, WITH TIM AS THE GATE (window.H3Learn) - the page half of
 * lib/characterLearn.js (claude/PROPOSAL-LIVING-CHARACTERS.md stage 3). Tim (verbatim): "the characters aren't for videos only , they
 * are there so we can assign an llm to them so they can become real and learn and interact with each other and me according to the
 * thesis".
 *  - 🌱 on the chat docker's bar (beside 🧠, while you talk with a character): "what did Kevin learn?" - its own LLM reads the talk and
 *    proposes short lines for its notes or its knowledge; they come up in the chat as a card: each line editable, ✓ = written into its
 *    files (believed from then on), ✕ = not (and not proposed again). The number on 🌱 = proposals still waiting.
 *  - on its own every 8th exchange with a character (the busy pill while it thinks it over), then the card.
 *  - the character cards in the Video docker show 🌱N when something waits - click it: the chat with that character, the card up.
 *  - "👂 heard from …" marks what it was only told about someone else - your ✓ is what makes it knowledge.
 * Pure (Node: scripts/test-learn340.js): fileLabel(file), rowHtml(item).
 */
(function (root) {
  "use strict";
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const LABELS = { "owner.info": "📝 about you", "family.info": "👪 family", "interests.info": "⭐ interests", "places.info": "📍 places", "behaviour.info": "🧭 how to behave",
    "vocab.info": "💬 words", "goals.info": "🎯 goals", "hopes.info": "🌟 hopes", "events.info": "📅 events", knowledge: "📚 knowledge" };
  const fileLabel = (f) => LABELS[f] || "📝 " + String(f || "").replace(/\.info$/, "");
  function rowHtml(it) {
    return `<div class="lrow" data-id="${esc(it.id)}" style="display:flex;gap:6px;align-items:center;margin:3px 0">`
      + `<span class="dim" style="flex:none;min-width:112px;font-size:.9em" title="Where it goes: ${esc(it.file)}">${esc(fileLabel(it.file))}</span>`
      + `<input class="ltext" type="text" value="${esc(it.text)}" style="flex:1;min-width:80px" title="Correct it before ✓ if it is not quite right">`
      + (it.source === "heard" ? `<span class="dim" style="flex:none;font-size:.85em" title="It was only told this - your ✓ makes it knowledge">👂 ${esc(it.from || "heard")}</span>` : "")
      + `<button type="button" class="ghost lok" title="✓ Keep it - written into its notes, believed from now on">✓</button>`
      + `<button type="button" class="ghost lno" title="✕ Not true / not worth keeping - it will not be proposed again">✕</button></div>`;
  }
  const pure = { fileLabel, rowHtml, LABELS };
  if (typeof module !== "undefined" && module.exports && !root.document) { module.exports = pure; return; }

  const doc = root.document, $ = (id) => doc.getElementById(id);
  const EVERY = 8, count = {};          // exchanges per character since its last 🌱
  const api = async (u, body) => { const r = await root.fetch(u, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}); const j = await r.json().catch(() => ({})); if (!r.ok && j.ok !== false) throw new Error(j.error || "HTTP " + r.status); return j; };
  const who = () => (root.H3Talk && root.H3Talk.who ? root.H3Talk.who() : "");
  const busy = (w, f) => (root.H3Busy && root.H3Busy.task ? root.H3Busy.task(w, f) : f());
  const note = (t) => { if (typeof root.chatAdd === "function") { const el = root.chatAdd("assistant", t); const w = el && el.querySelector(".who"); if (w) w.textContent = "🌱"; } else if (root.appNote) root.appNote(t); };

  async function badge() {
    const b = $("chatLearn"); if (!b) return;
    const n = who(); b.style.display = n ? "" : "none"; if (!n) return;
    let k = 0; try { k = ((await api("/api/characters/learning?name=" + encodeURIComponent(n))).items || []).length; } catch (e) { k = 0; }
    b.textContent = k ? "🌱 " + k : "🌱"; b.title = k ? `${k} thing(s) ${n} learned wait for your ✓ - click to see them` : `What did ${n} learn? - ${n}'s own LLM reads your talk and proposes lines for its notes; nothing is kept without your ✓`;
    b.style.outline = k ? "2px solid var(--tiger, #f59e2c)" : "";
  }
  /** the review card in the chat */
  function card(name, items) {
    const box = $("chatlog"); if (!box) return null;
    const old = box.querySelector(`.learncard[data-name="${CSS.escape(name)}"]`); if (old) old.remove();
    const d = doc.createElement("div"); d.className = "learncard"; d.dataset.name = name;
    d.style.cssText = "border:1px solid var(--line,#3a342a);border-left:3px solid #6cc070;border-radius:8px;padding:8px 10px;margin:6px 0;font-size:.95em";
    d.innerHTML = `<div style="display:flex;gap:6px;align-items:center;margin-bottom:4px"><b>🌱 What ${esc(name)} learned</b><span class="dim" style="font-size:.85em">- nothing is kept without your ✓</span>`
      + `<span style="margin-left:auto"></span><button type="button" class="ghost lall" title="✓ every line as it stands">✓ all</button></div>` + items.map(rowHtml).join("");
    const done = () => { if (!d.querySelector(".lrow .lok")) { d.querySelector(".lall").remove(); } badge(); cardBadges(); };
    const decide = async (row, ok) => {
      const id = row.dataset.id, text = row.querySelector(".ltext").value;
      try {
        const j = await api("/api/characters/learning/decide", { name, id, ok, text });
        row.innerHTML = ok ? `<span class="dim">✓ ${esc(j.item.text)} <i>→ ${esc(j.wrote)}</i></span>` : `<span class="dim" style="text-decoration:line-through">${esc(text)}</span>`;
      } catch (e) { if (root.appNote) root.appNote("🌱 " + e.message); }
      done();
    };
    d.addEventListener("click", (e) => {
      const r = e.target.closest(".lrow");
      if (e.target.classList.contains("lok") && r) decide(r, true);
      else if (e.target.classList.contains("lno") && r) decide(r, false);
      else if (e.target.classList.contains("lall")) { for (const row of [...d.querySelectorAll(".lrow")].filter((x) => x.querySelector(".lok"))) decide(row, true); }
    });
    d.addEventListener("keydown", (e) => e.stopPropagation());
    box.appendChild(d); box.scrollTop = box.scrollHeight;
    return d;
  }
  /** 🌱: show what waits, else think it over now */
  async function review(name0, force) {
    const name = name0 || who(); if (!name) return null;
    let items = [];
    if (!force) { try { items = (await api("/api/characters/learning?name=" + encodeURIComponent(name))).items || []; } catch (e) { items = []; } }
    if (!items.length) {
      const T = (root.H3Talk && root.H3Talk.turns && root.H3Talk.turns[name]) || [];
      const j = await busy(`🌱 ${name} is thinking over what was said`, () => api("/api/characters/learn", { name, turns: T.slice(-16) }));
      count[name] = 0;
      if (!j.ok) { note("⚠ " + (j.error || "no answer")); if (j.need === "llm" && root.H3Talk) root.H3Talk.fillLlm(); return null; }
      try { items = (await api("/api/characters/learning?name=" + encodeURIComponent(name))).items || []; } catch (e) { items = j.items || []; }
      if (!items.length) { note(j.note || `🌱 ${name} learned nothing new this time${j.skipped ? ` (${j.skipped} thing(s) it already knew)` : ""}.`); badge(); return null; }
    }
    const c = card(name, items); badge(); cardBadges(); return c;
  }
  /** every 8th exchange with a character: it thinks over what it learned (in the background, the busy pill on) */
  function hook() {
    const T = root.H3Talk; if (!T || T._learnHooked) return; T._learnHooked = true;
    const os = T.set; T.set = (n) => { os(n); root.setTimeout(badge, 50); };
    const ot = T.talkWith; T.talkWith = (n) => { ot(n); root.setTimeout(badge, 50); };   // 3.344.0: 💬 on a card picks it inside pttalk.js (not through set)
    const orig = T.route;
    T.route = async (t, o) => {
      const r = await orig(t, o);   // 3.447.0: o (onText - the stream) passed on
      const n = who();
      if (r && n && !/^⚠/.test(r.text || "")) {
        count[n] = (count[n] || 0) + 1;
        if (count[n] >= EVERY) { count[n] = 0; root.setTimeout(() => { review(n, true).catch(() => { /* quiet */ }); }, 300); }
      }
      return r;
    };
  }
  async function cardBadges() {
    const L = $("chList"); if (!L) return;
    let counts = {}; try { counts = (await api("/api/characters/learning")).counts || {}; } catch (e) { counts = {}; }
    for (const c of L.querySelectorAll(".chcard")) {
      const n = c.dataset.name, k = counts[n] || 0; let b = c.querySelector(".chlearn");
      if (!k) { if (b) b.remove(); continue; }
      if (!b) {
        b = doc.createElement("button"); b.type = "button"; b.className = "ghost gbtn chlearn"; b.style.flex = "none";
        b.addEventListener("click", (e) => { e.stopPropagation(); e.preventDefault(); if (root.H3Talk) root.H3Talk.talkWith(n); review(n); });
        c.appendChild(b);
      }
      b.textContent = "🌱" + k; b.title = `${k} thing(s) ${n} learned wait for your ✓`;
    }
  }
  let obsT = 0;
  function wire() {
    hook();
    const b = $("chatLearn");
    if (b && !b.dataset.wired) { b.dataset.wired = "1"; b.addEventListener("click", () => review()); }
    const s = $("chatTalk"); if (s && !s.dataset.learnWired) { s.dataset.learnWired = "1"; s.addEventListener("change", () => root.setTimeout(badge, 50)); }
    badge();
    const L = $("chList");
    if (L && !L.dataset.learnObs) { L.dataset.learnObs = "1"; new root.MutationObserver((m) => { if (m.some((x) => [...x.addedNodes].some((n) => n.classList && n.classList.contains("chcard")))) { clearTimeout(obsT); obsT = root.setTimeout(cardBadges, 400); } }).observe(L, { childList: true, subtree: true }); cardBadges(); }
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", wire); else wire();
  root.setTimeout(wire, 1500); root.setTimeout(wire, 5000);
  root.H3Learn = Object.assign({ review, badge, cardBadges, card, count }, pure);
})(typeof window !== "undefined" ? window : globalThis);
