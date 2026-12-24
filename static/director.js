// bitGen Studio — static/director.js (3.530.0): 💡 THE CREATIVE DIRECTOR on the page (lib/directorJason.js). Tim (24 Dec, verbatim): "can you create a creative
// director, lets call him Jason Lee". One place for the ✨ quick prompt (static/quickchat.js) and the prompt chat (index.html chatSend):
//   run(r, ui)     what came with his answer: r.jobs - the designer makes them one after another (ext/promptdock/ptgoal.js H3Goal.run), and he LOOKS at each one
//                  when it is done (/api/director/review): right - or back once with his notes; r.design with .by - his notes on a piece that is there. ⏹ on the
//                  goal's card stops the piece and the rest. ui = {say(text) - his message, paint() - the list under his words changed}
//   directionHtml(d) / jobsHtml(j)   the card with the project's creative direction (✕ takes it off, ↶ puts it back) and the list of pieces (pure)
//   under(el, r)   both under a message of the prompt chat
"use strict";
(function (root) {
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const MARK = { "": "·", now: "▶", made: "✓", failed: "✗", stopped: "⏹" }, SAID = { "": "waiting", now: "being made", made: "made", failed: "not finished", stopped: "stopped" };
  const sw = (t) => t.replace(/#[0-9a-f]{6}\b/gi, (h) => `<span style="display:inline-block;width:10px;height:10px;border-radius:2px;border:1px solid rgba(128,128,128,.5);background:${h};vertical-align:-1px"></span> ${h}`);
  function directionHtml(d) {
    if (!d) return "";
    if (d.off || !(d.lines || (d.now && d.now.idea) || d.name)) return `<div class="cdcard dim" style="font-size:11.5px;margin-top:4px">💡 the creative direction is off</div>`;
    const name = d.name || (d.now && d.now.name) || "", at = d.at || (d.now && d.now.at) || 0;
    return `<div class="cdcard" data-at="${esc(at)}" style="font-size:12px;margin-top:6px;padding:6px 8px;border:1px solid var(--line,#3a342a);border-left:3px solid var(--tiger,#f59e2c);border-radius:6px">`
      + `<b>💡 Creative direction${name ? " - " + esc(name) : ""}</b>${(d.lines || []).map((l) => { const i = l.indexOf(": "); return `<div>${i > 0 ? `<span class="dim">${esc(l.slice(0, i))}:</span> ${/^Colours/.test(l) ? sw(esc(l.slice(i + 2))) : esc(l.slice(i + 2))}` : esc(l)}</div>`; }).join("")}`
      + `<div style="margin-top:4px"><button type="button" class="ghost" data-cd="off" title="The designs and the StoryBoard no longer follow this direction (↶ puts it back)">✕ Take it off</button></div></div>`;
  }
  function jobsHtml(j) {
    if (!j || !(j.list || []).length) return "";
    return `<div class="cdjobs dim" style="font-size:11.5px;margin-top:4px">🎨 ${esc(j.speaks || "the designer")} makes:${j.list.map((b) => { const x = typeof b === "string" ? { brief: b, st: "" } : b; return `<div title="${esc(SAID[x.st || ""] || "")}">${MARK[x.st || ""] || "·"} ${esc(x.brief)}${x.note ? " - " + esc(x.note) : ""}</div>`; }).join("")}</div>`;
  }
  /** what a goal's summary says about it: "" = it went through (pure) */
  function outcome(out) { const s = String(out || ""); return /already running/i.test(s) ? "busy" : /^🎯 Stopped/.test(s) ? "stopped" : /^🎯 Done/.test(s) ? "" : "failed"; }
  const pure = { directionHtml, jobsHtml, outcome };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }
  const api = async (u, body, method) => { const r = await root.fetch(u, body || method ? { method: method || "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) } : {}); const j = await r.json().catch(() => ({})); if (!r.ok || j.ok === false) throw new Error(j.error || "HTTP " + r.status); return j; };
  const newest = async () => { try { return ((await api("/api/design/pieces")).pieces || [])[0] || null; } catch (e) { return null; } };
  const goal = (brief, m, edit) => root.H3Goal.run(brief, { llm_file: m.llm || "", who: m.speaks || m.who, char: m.who || "", edit: edit || null });
  /** he looks at a piece -> his words said; {verdict, changes, piece} */
  async function look(name, id, brief, ui) {
    const go = () => api("/api/director/review", { name, id, brief, llm_file: (() => { const s = root.document.getElementById("llmSel"); return s && s.value ? String(s.value).split(/[\\/]/).pop() : ""; })() });
    let v; try { v = root.H3Busy && root.H3Busy.task ? await root.H3Busy.task("💡 " + (ui.speaks || name) + " is looking at it", go) : await go(); } catch (e) { return { verdict: "", changes: [], error: e.message || String(e) }; }
    return v;
  }
  const notes = (v) => (v.changes || []).length > 1 || ((v.changes || []).length && v.changes[0] !== v.said) ? "\n" + v.changes.map((c) => "- " + c).join("\n") : "";
  let running = false;
  async function run(r, ui0) {
    const ui = Object.assign({ say() {}, paint() {}, speaks: r.speaks || r.name || r.who }, ui0 || {}), name = r.name || r.who;
    if (!root.H3Goal || !root.H3Goal.run) { ui.say("The prompt docker isn't loaded - open it and ask me again."); return false; }
    if (running) { ui.say("Hang on - we're still on the last lot. Ask me again when that's done, or press ⏹ on its card."); return false; }
    running = true;
    try {
      if (r.jobs) return await pieces(r, name, ui);
      const d = r.design, out = await goal(d.brief, d, d.edit), o = outcome(out); d.summary = String(out || "").split("\n")[0]; ui.paint();
      if (o) { if (o !== "stopped") ui.say(d.summary); return false; }
      const v = await look(name, d.edit.id, d.brief, ui); if (v.said) ui.say(v.said + (v.verdict === "change" ? notes(v) + "\nWant me to send that back too?" : "")); return true;
    } finally { running = false; }
  }
  async function pieces(r, name, ui) {
    const J = r.jobs; J.list = J.list.map((b) => (typeof b === "string" ? { brief: b, st: "" } : b)); let made = 0;
    const mark = (x, st, note, piece) => { x.st = st; if (note !== undefined) x.note = note; ui.paint(); api("/api/director/job", { name, brief: x.brief, st, note: x.note || "", piece: piece || undefined }).catch(() => {}); };
    for (const x of J.list) {
      const was = await newest(); mark(x, "now");
      const out = await goal(x.brief, J), o = outcome(out);
      if (o === "busy") { mark(x, "", ""); ui.say("There's a job running already - ask me again when it's done, or stop it with ⏹ on its card."); return false; }
      if (o === "stopped") { mark(x, "stopped"); J.list.filter((y) => !y.st).forEach((y) => mark(y, "stopped")); ui.say(made ? `Stopped - ${made} of ${J.list.length} made. Tell me when you want the rest.` : "Stopped. Tell me when you want to go again."); return false; }
      const now = await newest(), piece = now && (!was || now.id !== was.id) ? now : null;
      if (o || !piece) { mark(x, "failed", String(out || "").split("\n")[0].replace(/^🎯\s*/, "").slice(0, 160)); continue; }
      made++; mark(x, "made", undefined, piece.id);
      const v = await look(name, piece.id, x.brief, ui); if (!v.said) continue;
      if (v.verdict !== "change") { ui.say(`"${piece.title}" - ${v.said}`); continue; }
      ui.say(`"${piece.title}" - ${v.said}${notes(v)}\n${J.speaks ? "Back to " + J.speaks + " for that." : "Fixing that."}`);
      const ch = v.changes.join("; "), o2 = outcome(await goal(`Change "${piece.title}": ${ch}`, J, { id: piece.id, bgi: piece.bgi, title: piece.title, changes: ch, print: !!piece.print }));
      if (o2 === "stopped") { mark(x, "made", "the changes were stopped"); J.list.filter((y) => !y.st).forEach((y) => mark(y, "stopped")); ui.say("Stopped there. Tell me when you want to go on."); return false; }
      const v2 = await look(name, piece.id, x.brief, ui); if (v2.said) ui.say(v2.verdict === "change" ? `"${piece.title}" - better. One thing I'd still look at: ${v2.changes[0] || v2.said}. Your call.` : `"${piece.title}" - ${v2.said}`);
    }
    if (J.list.length > 1) ui.say(made === J.list.length ? `That's all ${made} done.` : made ? `${made} of ${J.list.length} done - ${J.list.filter((y) => y.st === "failed").map((y) => y.brief.split(/[,-]/)[0].trim()).join(", ")} didn't finish. Say so and we'll go again.` : "None of them finished - have a look at the plan cards for why, then ask me again.");
    else if (!made) ui.say("That one didn't finish - the plan card says why. Ask me again and we'll have another go.");
    return made > 0;
  }
  /** ✕ / ↶ on a direction card, wherever it is shown */
  root.document.addEventListener("click", async (e) => {
    const b = e.target.closest && e.target.closest("[data-cd]"); if (!b) return; const c = b.closest(".cdcard"); if (!c) return; b.disabled = true;
    try {
      if (b.dataset.cd === "off") { const j = await api("/api/director/direction?at=" + encodeURIComponent(c.dataset.at || ""), null, "DELETE"); c._was = j.was; c._html = c.innerHTML; c.style.opacity = ".7"; c.innerHTML = '💡 the creative direction is off <button type="button" class="ghost" data-cd="back" title="The direction as it was">↶ Put it back</button>'; }
      else { const j = await api("/api/director/direction", { direction: c._was }); c.dataset.at = j.direction.at; c.style.opacity = ""; c.innerHTML = c._html; c.querySelectorAll("button").forEach((x) => { x.disabled = false; }); }
    } catch (err) { b.disabled = false; b.insertAdjacentHTML("afterend", ` <span class="dim">${esc(err.message)}</span>`); }
  });
  /** the prompt chat: the card and the list under his message; -> paint() */
  function under(el, r) {
    const d = root.document.createElement("div"); d.className = "cdunder"; if (el) el.appendChild(d);
    const paint = () => { d.innerHTML = directionHtml(r.direction && (r.direction.now ? Object.assign({ lines: r.direction.lines }, { now: r.direction.now }) : { off: true })) + jobsHtml(r.jobs) + (r.design && r.design.by ? `<div class="dim" style="font-size:11.5px;margin-top:4px">🎨 ${esc(r.design.speaks || "")}: ${esc(r.design.brief)}${r.design.summary ? "<br>" + esc(r.design.summary) : ""}</div>` : ""); };
    paint(); return paint;
  }
  /** the prompt chat (index.html chatSend): everything that came with his answer */
  async function chat(el, r) {
    const paint = under(el, r); if (!r.jobs && !(r.design && r.design.by)) return;
    const say = (t) => { const e2 = root.chatAdd("assistant", t), w = e2 && e2.querySelector(".who"); if (w && root.chatWho) root.chatWho(w, r.speaks || r.who); try { const T = root.H3Talk.turns[r.who]; if (T) T.push({ role: "assistant", content: t }); } catch (e) { /* only the talk's memory */ } };
    await run(Object.assign({}, r, { name: r.who }), { say, paint, speaks: r.speaks || r.who });
  }
  const mine = (r) => !!(r && (r.direction || r.jobs || (r.design && r.design.by)));
  root.H3Director = Object.assign({ run, chat, under, mine }, pure);
})(typeof window !== "undefined" ? window : globalThis);
