/* ext/promptdock/ptcouncil.js — 3.343.0: 🏛 THE COUNCIL for 🎯 goals (window.H3Council) - the page half of lib/goalCouncil.js
 * (claude/PROPOSAL-LIVING-CHARACTERS.md stage 5). Beside 🎯 in the Prompt docker: 🏛 opens a small panel - Council on, the PLANNER and the
 * CRITIC (two of your characters, each on its own LLM - pick their 🧠 in the chat docker or the Room) and how many reviews (2). With it on,
 * a goal is planned by the planner, reviewed by the critic (OK or the problems), revised, then done step by step by the goal's own LLM;
 * at the end the critic says whether the goal is met. What they said shows on the goal card and goes into their histories.
 * Pure (Node: scripts/test-council343.js): optionsHtml(names, picked), paramsFrom(state).
 */
(function (root) {
  "use strict";
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function optionsHtml(names, picked) {
    return '<option value="">— pick a character —</option>' + (names || []).map((n) => `<option value="${esc(n)}"${n === picked ? " selected" : ""}>${esc(n)}</option>`).join("")
      + (picked && !(names || []).includes(picked) ? `<option value="${esc(picked)}" selected>${esc(picked)} (not found)</option>` : "");
  }
  /** what a goal sends: null unless the council is on with two different characters */
  function paramsFrom(st) {
    const s = st || {};
    if (!s.on || !s.planner || !s.critic || s.planner === s.critic) return null;
    return { planner: s.planner, critic: s.critic, rounds: Math.max(0, Math.min(4, Math.round(+s.rounds) || 0)) };
  }
  const pure = { optionsHtml, paramsFrom };
  if (typeof module !== "undefined" && module.exports && !root.document) { module.exports = pure; return; }

  const doc = root.document, $ = (id) => doc.getElementById(id);
  const KEY = "h3.goal.council";
  const load = () => { try { return Object.assign({ on: false, planner: "", critic: "", rounds: 2 }, JSON.parse(root.localStorage.getItem(KEY) || "{}")); } catch (e) { return { on: false, planner: "", critic: "", rounds: 2 }; } };
  const save = (s) => { try { root.localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* fine */ } };
  const params = () => paramsFrom(load());
  function paint() {
    const b = $("ptCouncil"); if (!b) return; const s = load(), p = paramsFrom(s);
    b.style.outline = p ? "2px solid #8a7be0" : ""; b.setAttribute("aria-pressed", p ? "true" : "false");
    b.title = p ? `🏛 Council on: ${p.planner} plans, ${p.critic} criticises (${p.rounds} review${p.rounds === 1 ? "" : "s"}) - used by 🎯 Goal mode` : "🏛 The council - let two of your characters (each on its own LLM) plan and criticise 🎯 goals";
  }
  async function panel() {
    let d = $("ptCouncilPanel");
    if (d) { d.remove(); return null; }
    const b = $("ptCouncil"), s = load(), r = b.getBoundingClientRect();   // 3.526.0: where it is NOW - the ring it sits in closes behind the click
    let names = []; try { names = (((await (await root.fetch("/api/characters")).json()).characters) || []).map((c) => c.name).sort((x, y) => x.localeCompare(y)); } catch (e) { names = []; }
    d = doc.createElement("div"); d.id = "ptCouncilPanel";
    d.style.cssText = "position:absolute;z-index:2147483640;background:var(--panel,#1d1a15);border:1px solid var(--line,#3a342a);border-radius:8px;padding:8px 10px;box-shadow:0 6px 18px #0008;display:flex;flex-direction:column;gap:6px;min-width:250px";
    d.innerHTML = `<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="pcOn"${s.on ? " checked" : ""}> <b>🏛 Council for 🎯 goals</b></label>`
      + `<label class="dim" title="Writes the plan and revises it after the critic">Planner <select id="pcPlanner">${optionsHtml(names, s.planner)}</select></label>`
      + `<label class="dim" title="Reviews the plan (OK or the problems) and says at the end whether the goal is met">Critic <select id="pcCritic">${optionsHtml(names, s.critic)}</select></label>`
      + `<label class="dim" title="How many times the critic reviews the plan (0 = only the last word)">Reviews <input type="number" id="pcRounds" min="0" max="4" value="${+s.rounds || 0}" style="width:46px"></label>`
      + `<span class="dim" id="pcNote" style="font-size:11px;max-width:260px">Each runs on its own LLM (🧠 in the chat docker or the 👥 Room); the steps are done by the LLM picked here in the Prompt docker.</span>`;
    d.style.left = Math.max(4, r.left) + "px"; d.style.top = (r.bottom + 4) + "px"; d.style.position = "fixed";
    doc.body.appendChild(d);
    const h = d.offsetHeight, w = d.offsetWidth;                          // no room below (🎯 sits low) -> it opens upwards; kept on screen
    if (r.bottom + 4 + h > root.innerHeight) d.style.top = Math.max(4, r.top - h - 4) + "px";
    if (r.left + w > root.innerWidth) d.style.left = Math.max(4, root.innerWidth - w - 4) + "px";
    const upd = () => {
      const n = { on: $("pcOn").checked, planner: $("pcPlanner").value, critic: $("pcCritic").value, rounds: Math.max(0, Math.min(4, Math.round(+$("pcRounds").value) || 0)) };
      save(n); paint();
      $("pcNote").textContent = n.on && n.planner && n.planner === n.critic ? "⚠ the planner and the critic must be two different characters" : n.on && (!n.planner || !n.critic) ? "pick a planner and a critic" : "Each runs on its own LLM (🧠 in the chat docker or the 👥 Room); the steps are done by the LLM picked here in the Prompt docker.";
    };
    for (const id of ["pcOn", "pcPlanner", "pcCritic", "pcRounds"]) $(id).addEventListener("change", upd);
    d.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") d.remove(); });
    root.setTimeout(() => doc.addEventListener("mousedown", function off(e) { if (!d.contains(e.target) && e.target !== b) { d.remove(); doc.removeEventListener("mousedown", off); } }), 0);
    return d;
  }
  function wire() {
    const g = $("ptGoal"); if (!g || $("ptCouncil")) { paint(); return; }
    const b = doc.createElement("button"); b.type = "button"; b.className = "ghost gbtn"; b.id = "ptCouncil"; b.textContent = "🏛"; b.setAttribute("aria-label", "The council for goals");
    g.insertAdjacentElement("afterend", b);
    b.addEventListener("click", () => { panel(); });
    paint();
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", wire); else wire();
  root.setTimeout(wire, 1500); root.setTimeout(wire, 5000);
  root.H3Council = Object.assign({ params, load, save, panel, paint }, pure);
})(typeof window !== "undefined" ? window : globalThis);
