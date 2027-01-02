/* static/aboutyou.js — 3.565.0: 🙋 ABOUT YOU (window.H3About) - a short interview, so the language models know who they work for and what that person needs.
 * Tim (28 Dec): "I think the llm interview for the user i a good idea . So the llm's get to "know" the user too and their requirements."
 * 🙋 on the prompt chat's bar, or Settings ▸ Security. One question at a time; ✨ makes short notes of the answers; nothing counts before you have looked it over. Everything the models are told
 * stands there word for word. lib/aboutYou.js does the work; routes/aboutYou.js.
 *   open() */
(function (root) {
  "use strict";
  const doc = root.document, $ = (id) => doc.getElementById(id), esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const S = { J: null, busy: "", err: "", say: "", care: "", draft: "", page: "", ed: {} };
  const api = async (u, b) => { const r = await root.fetch("/api/aboutyou" + (u || ""), b === undefined ? undefined : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "bitGen did not answer"); return j; };
  const llm = () => { const e = $("llmSel"); return e && e.value && /\.gguf$/i.test(e.value) ? e.value : ""; };
  const CSS = "#ayDlg{width:min(820px,94vw);max-height:90vh;padding:0}#ayDlg[open]{display:flex;flex-direction:column}#ayDlg .ayh{display:flex;gap:8px;align-items:center;padding:12px 16px}#ayDlg .ayh h3{margin:0 auto 0 0}#ayBody{overflow:auto;padding:0 16px 16px;display:flex;flex-direction:column;gap:14px;line-height:1.5}"
    + "#ayBody section{border-top:1px solid var(--line,#3a342a);padding-top:12px;display:flex;flex-direction:column;gap:8px}#ayBody .q{font-size:17px;font-weight:600}#ayBody textarea{width:100%;min-height:92px;box-sizing:border-box}#ayBody .r{display:flex;gap:8px;flex-wrap:wrap;align-items:center}#ayBody .ln{display:flex;gap:6px;align-items:center}#ayBody .ln input[type=text]{flex:1;min-width:0}#ayBody .ln select{width:190px;flex:none}#ayBody .h{opacity:.72;font-size:12.5px}#ayBody pre{white-space:pre-wrap;margin:6px 0 0;font:inherit;font-size:12.5px;opacity:.85}#ayBody .bad{color:var(--bad,#e06c5a)}#ayBody label.c{display:flex;gap:7px;align-items:baseline}@media (max-width:640px){#ayBody .ln{flex-wrap:wrap}#ayBody .ln select{width:100%}}";
  function build() {
    if ($("ayDlg")) return; const st = doc.createElement("style"); st.textContent = CSS; doc.head.appendChild(st); const d = doc.createElement("dialog"); d.id = "ayDlg"; d.setAttribute("aria-labelledby", "ayT");
    d.innerHTML = '<div class="ayh"><h3 id="ayT">🙋 About you</h3><button type="button" class="ghost" id="ayX" aria-label="Close">✕</button></div><div id="ayBody"></div>'; doc.body.appendChild(d); $("ayX").onclick = () => d.close();
    d.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && e.target.id === "ayA") { e.preventDefault(); act("next"); } });
    d.addEventListener("click", (e) => { const b = e.target.closest("[data-ay]"); if (b && !b.disabled) act(b.dataset.ay, b); });
    d.addEventListener("change", (e) => { const t = e.target; if (t.dataset.set) go("set", () => api("/set", { [t.dataset.set]: t.checked })); else if (t.id === "ayName") go("set", () => api("/set", { name: t.value })); else if (t.closest("[data-line]")) { const r = t.closest("[data-line]"); go("put", () => api("/put", { id: r.dataset.line, t: r.querySelector("input").value, k: r.querySelector("select").value })); } });
    d.addEventListener("input", (e) => { const r = e.target.closest("[data-prop]"); if (e.target.id === "ayA") S.draft = e.target.value; else if (r) S.ed[r.dataset.prop] = { t: r.querySelector("input").value, k: r.querySelector("select").value }; });
  }
  const btn = (k, t, o) => `<button type="button" class="${(o && o.main) ? "go gbtn" : "ghost gbtn"}" data-ay="${k}"${o && o.off ? " disabled" : ""}${o && o.title ? ` title="${esc(o.title)}"` : ""}>${t}</button>`;
  const kinds = (J, k) => `<select aria-label="Kind">${Object.entries(J.kinds).map(([v, t]) => `<option value="${v}"${v === k ? " selected" : ""}>${esc(t)}</option>`).join("")}</select>`;
  function talk(J) {
    const q = J.step, b = !!S.busy, new_ = J.turns.filter((t) => t.a && !t.noted).length, m = llm();
    if (S.care) return `<section><div>${esc(S.care)}</div><div class="r">${btn("care", "Close")}</div></section>`;
    return `<section><div class="h">${q ? `Question ${q.n} of ${q.of}${q.follow ? " · one more about that" : ""} · stop when you like, it goes on from here` : "That was the last question."}</div>
      ${q ? `<div class="q">${esc(q.q)}</div><textarea id="ayA" aria-label="Your answer" placeholder="In your own words. Win + H to speak instead of typing."${b ? " disabled" : ""}>${esc(S.draft)}</textarea>` : ""}
      <div class="r">${q ? btn("next", S.busy === "next" ? "…listening" : "Next ▸", { main: true, off: b, title: "Ctrl + Enter" }) + btn("skip", "Skip", { off: b }) : btn("more", S.busy === "more" ? "…thinking" : "✨ Three more questions", { off: b || !m, title: "The LLM asks what it would still need to know" })}${J.turns.length ? btn("back", "◂ Back", { off: b }) : ""}<span style="flex:1"></span>${btn("notes", S.busy === "notes" ? "…writing" : `✨ Make notes of my answers${new_ ? ` (${new_})` : ""}`, { main: !q && new_, off: b || !new_ })}</div>
      <div class="h">${m ? `${esc(m)} asks what follows from an answer and writes the notes.` : "No LLM picked in the prompt box: the questions work, and each answer becomes a note as you wrote it."}</div></section>`;
  }
  function paint() {
    const J = S.J, h = $("ayBody"); if (!J || !h) return; const b = !!S.busy, top = h.scrollTop, had = doc.activeElement && doc.activeElement.id;
    h.innerHTML = `<div>The LLMs help better when they know who they work for. Answer what you like; then look over the short notes made from it. Nothing is used before you say so, and it stays on this computer.</div>
      <div class="r"><label>What should they call you? <input type="text" id="ayName" maxlength="40" value="${esc(J.name)}" placeholder="your name"></label></div>
      ${S.err ? `<div class="bad" role="alert">⚠ ${esc(S.err)}</div>` : S.say ? `<div role="status">${esc(S.say)}</div>` : ""}
      ${J.props.length ? `<section id="ayProps"><b>Is this right? (${J.props.length})</b>${J.props.map((p) => Object.assign({}, p, S.ed[p.id])).map((p) => `<div class="ln" data-prop="${p.id}">${kinds(J, p.k)}<input type="text" aria-label="Note" maxlength="220" value="${esc(p.t)}">${btn("yes", "✓", { off: b, title: "Yes, keep it" })}${btn("no", "✕", { off: b, title: "No, leave it out" })}</div>`).join("")}<div class="r">${btn("allyes", "✓ Keep all", { off: b })}${btn("allno", "✕ None of them", { off: b })}</div></section>` : ""}
      ${talk(J)}
      <section id="ayLines"><b>What they know about you${J.lines.length ? ` (${J.lines.length})` : ""}</b>${J.lines.map((l) => `<div class="ln" data-line="${l.id}">${kinds(J, l.k)}<input type="text" aria-label="Note" maxlength="220" value="${esc(l.t)}">${btn("drop", "🗑", { off: b, title: "Take it out" })}</div>`).join("") || '<div class="h">Nothing yet.</div>'}
        <div class="ln" id="ayNew">${kinds(J, "make")}<input type="text" aria-label="A new note" maxlength="220" placeholder="Write one yourself">${btn("add", "＋ Add", { off: b })}</div>
        <div class="r">${btn("chats", S.busy === "chats" ? "…reading" : "✨ Notes from our chats", { off: b || !llm(), title: "The LLM reads what you wrote in the last 30 days and suggests notes; you look them over" })}</div></section>
      <section><b>Your mail, calendar, texts and place</b><label class="c"><input type="checkbox" data-set="personal"${J.personal ? " checked" : ""}> My assistant and ✉ Mail may send them to a model that is not on this computer</label><div class="h">Off: with OpenRouter, RunPod or an API picked for the chat, they stay here and your assistant says that she cannot see them.</div></section>
      <section><b>Who is told</b><label class="c"><input type="checkbox" data-set="on"${J.on ? " checked" : ""}> The prompt chat, the ✨ quick prompt, goals and the council</label><label class="c"><input type="checkbox" data-set="chars"${J.chars ? " checked" : ""}${J.on ? "" : " disabled"}> My characters too</label><label class="c"><input type="checkbox" data-set="remote"${J.remote ? " checked" : ""}${J.on ? "" : " disabled"}> Also models that are not on this computer (OpenRouter, RunPod, an API)</label>
        <details><summary>What they are told, word for word</summary><pre>${esc(J.told || "Nothing.")}</pre></details><div class="r">${btn("forget", "🗑 Forget everything about me", { off: b || !(J.lines.length || J.turns.length || J.props.length) })}</div></section>`;
    h.scrollTop = top; const a = $("ayA"); if (a && !b && (had === "ayA" || had === "ayX" || !had || S.page === "talk")) { a.focus({ preventScroll: true }); S.page = ""; }
  }
  async function go(k, fn, say) { if (S.busy) return; S.busy = k; S.err = ""; S.say = ""; if (k !== "set" && k !== "put") paint(); try { const j = await fn(); S.J = j; if (j.care) S.care = j.care; if (say) S.say = typeof say === "function" ? say(j) : say; } catch (e) { S.err = e.message; } S.busy = ""; paint(); }
  function act(k, b) {
    const q = S.J && S.J.step, row = b && b.closest("[data-prop],[data-line],#ayNew"), of = (r) => ({ t: r.querySelector("input").value, k: r.querySelector("select").value });
    if (k === "next" || k === "skip") { const a = k === "skip" ? "" : S.draft.trim(); if (k === "next" && !a) { S.err = "write an answer, or skip the question"; return paint(); } S.page = "talk"; return go("next", async () => { const j = await api("/answer", { id: q.id, a, skip: k === "skip", llm: llm() }); S.draft = ""; return j; }); }
    if (k === "back") { S.page = "talk"; return go("back", async () => { const j = await api("/back", {}); S.draft = j.was || ""; return j; }); }
    if (k === "care") { S.care = ""; return paint(); }
    if (k === "more") { S.page = "talk"; return go("more", () => api("/more", { llm: llm() })); }
    const found = (j) => (j.found ? `${j.found} new note${j.found > 1 ? "s" : ""} to look over${j.read ? ` (from ${j.read} messages)` : ""}` : "nothing new");
    if (k === "notes") return go("notes", () => api("/notes", { llm: llm() }), found).then(() => { $("ayBody").scrollTop = 0; });
    if (k === "chats") return go("chats", () => api("/chats", { llm: llm() }), found).then(() => { $("ayBody").scrollTop = 0; });
    if (k === "yes" || k === "no") return go("put", () => api("/decide", Object.assign({ id: row.dataset.prop, yes: k === "yes" }, of(row))));
    if (k === "allyes" || k === "allno") return go("put", async () => { if (k === "allyes") { let j = null; for (const r of $("ayProps").querySelectorAll("[data-prop]")) j = await api("/decide", Object.assign({ id: r.dataset.prop, yes: true }, of(r))); return j; } return api("/decide", { id: "*", yes: false }); });
    if (k === "drop") return go("put", () => api("/put", { id: row.dataset.line, t: "" }));
    if (k === "add") return go("put", () => api("/put", of(row)));
    if (k === "forget") return root.H3Ask.ok("Forget everything the LLMs know about you: your answers, the notes, the suggestions? Your name stays.").then((y) => { if (y) go("put", () => api("/forget", {}), "Forgotten."); });
  }
  async function open() { build(); const d = $("ayDlg"); if (!d.open) d.showModal(); S.err = ""; S.say = ""; S.page = "talk"; try { S.J = await api(); } catch (e) { $("ayBody").innerHTML = `<div class="bad">⚠ ${esc(e.message)}</div>`; return; } paint(); }
  root.H3About = { open };
  const wire = () => { let n = 0; for (const id of ["chatAbout", "sec_about"]) { const b = $(id); if (b && !b.dataset.ay0) { b.dataset.ay0 = "1"; b.addEventListener("click", open); } if (b) n++; } if (n < 2) root.setTimeout(wire, 700); };
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", wire); else wire();
})(window);
