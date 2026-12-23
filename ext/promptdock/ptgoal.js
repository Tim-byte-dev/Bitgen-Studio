/* ext/promptdock/ptgoal.js — 3.335.0: 🎯 GOAL MODE IN THE CHAT (window.H3Goal) - the page half of lib/goalAgent.js.
 * Tim (verbatim): "so i ask for something, the llm builds the plan and executes it with all the tools we have like i would" +
 * "can you add the agent like the thesis describes?" - his choices: Goal mode in the chat; "do the planning and design only send to
 * hardware when i approve"; the first release = the tool registry + plan / act / check.
 * The prompt docker's 🎯 (kept in localStorage h3.chat.goal): with it on, a chat message is a GOAL - it is taken before the ordinary
 * chat (static/index.html chatSend asks H3Goal.route first), POSTed to /api/agent/goal (with the 🧰 / 🎮 / 🌐 switches as they are and the app's state), and a live
 * PLAN card goes into the chat: each step with ⏳ / ✓ / ✗ / –, what it saw, the tools it used; ⏹ Stop; ✎ a note for the next step.
 * The busy pill shows while it works. While a goal runs the 🎛 app asks (ptapp.js) and the yes / no asks (ptagent.js - files,
 * commands, and 🔌 hardware, always asked) are answered here even with 🎛 / 🧰 off. The reply under it says how it went and where
 * the run is saved (<project>/agent/runs/<time>/plan.md).
 * 3.407.0: H3Goal.run(goal, {llm_file, who}) - a goal started by a CHARACTER (🎨 Kevin's DESIGN line - lib/designerKevin.js): on its own LLM,
 * its name on the card ("🎨 Kevin · …"), the single planner (no 🏛 council), whether 🎯 is on or not.
 * Pure (Node: scripts/test-goal335.js): MARK, stepHtml(step, i, current), summaryOf(view).
 */
(function (root) {
  "use strict";
  const MARK = { todo: "○", doing: "⏳", done: "✓", failed: "✗", skipped: "–" };
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  /** 3.434.0: a print PDF's address in a step's words -> a link that opens it (Kevin's print file, lib/editorAgentTools.js editor_print_pdf) */
  const linkPdf = (h) => String(h).replace(/(\/api\/dtp\/file\/[^\s<&"]+)/g, '<a href="$1" target="_blank" rel="noopener">📄 open the print PDF</a>')
    .replace(/(\/api\/localsites\/[^\s<&"]+\.html?)/g, '<a href="$1" target="_blank" rel="noopener">🌐 open the page</a>');   // 3.440.0: a local website's preview
  /** one step's line in the card */
  function stepHtml(s, i, current) {
    const st = s.status || "todo", col = st === "done" ? "#7bd88f" : st === "failed" ? "#ff8a80" : st === "doing" ? "var(--tiger,#f59e2c)" : "#8a94a6";
    const tools = (s.tools || []).map((t) => (t.ok ? "" : "✗ ") + String(t.tool || "").replace(/^(app|editor|sketch|file|ue|web)_/, "$1 ")).join(" · ");
    return `<div class="gstep" data-st="${esc(st)}" style="display:flex;gap:6px;align-items:flex-start;margin:3px 0${i === current ? ";font-weight:600" : ""}">`
      + `<span style="color:${col};width:1.2em;flex:none;text-align:center">${MARK[st] || "○"}</span><span style="flex:1;min-width:0">${i + 1}. ${esc(s.do)}`
      + (s.said ? `<br><span style="opacity:.75">→ ${linkPdf(esc(s.said))}</span>` : "") + (tools ? `<br><span style="opacity:.55;font-size:.85em">${esc(tools)}</span>` : "") + "</span></div>";
  }
  /** the reply under the card when the goal ends */
  function summaryOf(v) {
    if (!v) return "🎯 the goal did not start";
    const n = (v.plan || []).length, ok = (v.plan || []).filter((s) => s.status === "done").length;
    const where = v.dir ? `\n\nThe plan and its log are saved in ${v.dir}` : "";
    const cv = v.verdict === true ? " 🏛 The critic says the goal is met." : v.verdict === false ? " 🏛 The critic says it is not met yet - see the card." : "";
    const sv = v.selfOk === true ? ` 🔍 ${v.who || "The worker"} looked over it and is happy with it.` : v.selfOk === false ? ` 🔍 ${v.who || "The worker"} still sees something to fix - see the card.` : "";   // 3.441.0
    if (v.status === "done") return `🎯 Done - ${ok} of ${n} step${n === 1 ? "" : "s"} done and checked.` + cv + sv + where;
    if (v.status === "stopped") return `🎯 Stopped - ${ok} of ${n} step${n === 1 ? "" : "s"} done before ⏹.` + where;
    return `🎯 Not finished - ${v.summary || "it stopped"}` + (n ? ` (${ok} of ${n} steps done)` : "") + where;
  }
  const pure = { MARK, stepHtml, summaryOf, esc, linkPdf };
  if (typeof module !== "undefined" && module.exports && !root.document) { module.exports = pure; return; }

  const doc = root.document, $ = (id) => doc.getElementById(id);
  if (!doc) return;
  const KEY = "h3.chat.goal", RUNKEY = "h3.goal.running";
  let current = null;           // the running goal's id
  const on = () => { try { return root.localStorage.getItem(KEY) === "1"; } catch (e) { return false; } };
  const running = () => !!current;
  const api = async (u, body) => { const r = await root.fetch(u, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}); const j = await r.json().catch(() => ({})); if (!r.ok || j.ok === false) throw new Error(j.error || "HTTP " + r.status); return j; };
  const sleep = (ms) => new Promise((ok) => root.setTimeout(ok, ms));
  function paint() {
    const b = $("ptGoal"); if (!b) return;
    const v = on(); b.classList.toggle("on", v); b.setAttribute("aria-pressed", v ? "true" : "false");
    b.style.outline = v ? "2px solid var(--tiger, #f5a623)" : "";
  }
  function set(v) { try { root.localStorage.setItem(KEY, v ? "1" : "0"); } catch (e) { /* fine */ } paint(); }
  function card(who) {
    const log = $("chatlog"); const d = doc.createElement("div");
    d.className = "goalcard"; d.style.cssText = "border:1px solid var(--line,#3a342a);border-left:3px solid var(--tiger,#f59e2c);border-radius:8px;padding:8px 10px;margin:6px 0;font-size:.95em";
    d.innerHTML = `<div style="display:flex;gap:6px;align-items:center"><b style="flex:1">${who ? "🎨 " + esc(who) + " · " : "🎯 "}<span class="gtitle"></span></b><span class="gstat" style="opacity:.7"></span>`
      + `<button type="button" class="ghost gstop" title="Stop after the step that is running">⏹ Stop</button></div><div class="gcouncil" style="margin-top:6px;display:none;font-size:.9em;border-left:2px solid #8a7be0;padding-left:6px"></div><div class="grecipe" style="display:none;margin-top:4px;font-size:.88em;opacity:.8"></div><div class="gsteps" style="margin-top:6px"></div><div class="gkeep" style="display:none;margin-top:6px"></div>`
      + `<div class="gnote" style="display:flex;gap:4px;margin-top:6px"><input type="text" class="gnotein" placeholder="A note for the next step…" style="flex:1;min-width:0"><button type="button" class="ghost gnotebtn" title="Give this note to the next step">✎ Note</button></div>`;
    if (log) { log.appendChild(d); log.scrollTop = log.scrollHeight; }
    return d;
  }
  function draw(d, v) {
    d.querySelector(".gtitle").textContent = v.goal || "";
    d.querySelector(".gstat").textContent = v.status === "planning" ? "planning…" : v.status === "running" ? `step ${v.current + 1} of ${v.plan.length}` : v.status === "reviewing" ? "🔍 looking it over…" : v.status;
    const gc = d.querySelector(".gcouncil");                              // 3.343.0: 🏛 what the council said
    if (gc) { const T = v.council || []; gc.style.display = T.length ? "" : "none"; gc.innerHTML = T.map((t) => `<div style="margin:2px 0"><b>${esc(t.who)}</b> <span style="opacity:.6">${esc(t.role)}</span><br><span style="white-space:pre-wrap;opacity:.85">${esc(t.text)}</span></div>`).join(""); }
    if (gc && root.H3CharVoice) {                                        // 3.372.0: 🔊 each council line spoken once, in its speaker's own voice
      const T = v.council || [], said = +(d.dataset.said || 0);
      for (let k = said; k < T.length; k++) if (T[k] && T[k].who && T[k].text) root.H3CharVoice.say(T[k].who, T[k].text);
      d.dataset.said = String(T.length);
    }
    d.querySelector(".gsteps").innerHTML = v.plan.length ? v.plan.map((s, i) => stepHtml(s, i, v.current)).join("") : '<span style="opacity:.7">⏳ planning…</span>';
    const gr = d.querySelector(".grecipe");                              // 3.442.0 📒: started from a recipe / keep this one as a recipe
    if (gr) { gr.style.display = v.recipe ? "" : "none"; gr.textContent = v.recipe ? `📒 started from the recipe ${v.recipe.name}` : ""; }
    const gk = d.querySelector(".gkeep");
    if (gk && v.ended && (v.keepable || v.kept) && !gk.dataset.done) {
      gk.style.display = "";
      if (v.kept) { gk.dataset.done = "1"; gk.innerHTML = `<span style="opacity:.8">📒 kept as the recipe <b>${esc(v.kept)}</b> - a similar goal starts from it (Settings ▸ Skills to change it)</span>`; }
      else if (!gk.querySelector("button")) {
        gk.innerHTML = '<button type="button" class="ghost gkeepbtn" title="This worked - keep it as a recipe: the next similar goal starts from these steps (a skill of yours, in Settings ▸ Skills)">📒 Keep as a recipe</button>';
        gk.querySelector("button").onclick = async () => {
          const b = gk.querySelector("button"); b.disabled = true;
          try { const k = await api("/api/agent/goal/" + encodeURIComponent(v.id) + "/recipe", {}); v.kept = k.name; gk.dataset.done = ""; draw(d, v); if (root.appNote) root.appNote("📒 kept as the recipe " + k.name); }
          catch (e) { b.disabled = false; if (root.appNote) root.appNote("📒 " + (e.message || e)); }
        };
      }
    }
    const live = !v.ended; d.querySelector(".gstop").style.display = live ? "" : "none"; d.querySelector(".gnote").style.display = live ? "flex" : "none";
  }
  /** a chat message as a goal -> the reply text (H3ChatRoutes entry: null = not a goal) */
  async function route(t) {
    if (!on()) return null;
    return start(t, {});
  }
  /** 3.407.0: a goal a character starts (🎨 Kevin): its own LLM, its name on the card -> the reply text */
  async function run(t, o) { const x = o || {}; return start(String(t || ""), { llm_file: String(x.llm_file || ""), who: String(x.who || ""), char: String(x.char || x.who || ""), edit: x.edit || null, council: null }); }
  async function start(t, x) {
    if (current) return "🎯 a goal is already running - ⏹ stop it first, or send a note from its card";
    const body = { goal: t, llm_file: x.who ? x.llm_file : $("llmSel") ? $("llmSel").value : "",
      files: !!(root.H3AgentTools && root.H3AgentTools.on && root.H3AgentTools.on()), ue: !!(root.H3UeTools && root.H3UeTools.on && root.H3UeTools.on()),
      web: !!(root.H3WebTools && root.H3WebTools.on && root.H3WebTools.on()),
      edit: x.edit || null, who: x.who || "", char: x.char || x.who || "",   // 3.529.0: edit   // 3.441.0: 🔍 the character looks over his own work before "done" (lib/selfReview.js)
      council: x.council !== undefined ? x.council : root.H3Council && root.H3Council.params ? root.H3Council.params() : null };   // 3.343.0: 🏛 (ptcouncil.js) - null = the single planner
    try { body.app_state = root.H3Voice && root.H3Voice.state ? root.H3Voice.state() : null; } catch (e) { body.app_state = null; }
    const j = await api("/api/agent/goal", body);
    try { root.sessionStorage.setItem(RUNKEY, JSON.stringify({ id: j.id, who: x.who || "" })); } catch (e) { /* only for a reload */ }
    return follow(j, x);
  }
  /** 3.528.0: this window was reloaded while its goal ran - its card comes back and the page goes on doing its steps (they waited 5 minutes for a page
   *  that never answered, then the job failed). Only the window that started it (sessionStorage), so two windows never do a step twice. */
  async function resume() {
    let k = null; try { k = JSON.parse(root.sessionStorage.getItem(RUNKEY) || "null"); } catch (e) { k = null; }
    if (!k || !k.id || current) return null;
    let v = null; try { v = await api("/api/agent/goal/" + encodeURIComponent(k.id)); } catch (e) { v = null; }
    if (!v || v.ended) { try { root.sessionStorage.removeItem(RUNKEY); } catch (e) { /* fine */ } return null; }
    const out = await follow({ id: k.id }, { who: k.who || "" }); if (typeof root.chatAdd === "function") root.chatAdd("assistant", out); return out;
  }
  /** a goal's card, live until it ends -> the reply text */
  async function follow(j, x) {
    current = j.id;
    const d = card(x.who);
    d.querySelector(".gstop").onclick = () => { api("/api/agent/goal/" + encodeURIComponent(j.id) + "/stop", {}).catch(() => {}); d.querySelector(".gstat").textContent = "stopping…"; };
    const sendNote = () => { const i = d.querySelector(".gnotein"), t2 = i.value.trim(); if (!t2) return; i.value = ""; api("/api/agent/goal/" + encodeURIComponent(j.id) + "/note", { text: t2 }).then(() => { if (root.appNote) root.appNote("🎯 note given to the next step"); }).catch((e) => { if (root.appNote) root.appNote("🎯 " + e.message); }); };
    d.querySelector(".gnotebtn").onclick = sendNote;
    d.querySelector(".gnotein").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); sendNote(); } });
    const watch = async () => {
      let v = null, misses = 0;
      for (;;) {
        try { v = await api("/api/agent/goal/" + encodeURIComponent(j.id)); misses = 0; draw(d, v); } catch (e) { if (++misses > 20) break; }
        if (v && v.ended) break;
        await sleep(700);
      }
      return v;
    };
    let v = null;
    try { v = root.H3Busy && root.H3Busy.task ? await root.H3Busy.task(x.who ? `🎨 ${x.who} is ${x.edit ? "changing it" : "designing"}` : "🎯 Working on the goal", watch) : await watch(); }
    finally { current = null; try { root.sessionStorage.removeItem(RUNKEY); } catch (e) { /* fine */ } }
    return summaryOf(v);
  }
  function wire() {
    const b = $("ptGoal"); if (!b || b.dataset.wired) return; b.dataset.wired = "1";
    b.addEventListener("click", () => { set(!on()); const t = on() ? "🎯 Goal mode on - what you send is planned and done step by step with the app's tools, each step checked (printing / machines only after your yes)" : "🎯 Goal mode off - ordinary chat"; if (root.H3PtRing && root.H3PtRing.note(t)) return; if (typeof root.appNote === "function") root.appNote(t); });
    paint();
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", wire); else wire();
  setTimeout(wire, 1500);
  setTimeout(() => { resume().catch(() => {}); }, 2500);
  root.H3Goal = Object.assign({ on, set, running, route, run, resume, id: () => current }, pure);   // 3.407.0: run
})(typeof window !== "undefined" ? window : globalThis);
