/* static/likeness.js — 3.564.0: 🪞 LIKENESS (window.H3Likeness) - a tab of the character editor: how much of a real person is in a character made from files?
 * Tim (28 Dec): "build the ray traced render first, then the experiment." The steps, one under the other as they are due: the interview (in pieces, as long as one likes) → what of it
 * goes into the character's files (looked over first) → the 60 questions the character never sees the answers of → the character answers them, beside the same model without the files →
 * two weeks later the person once more. lib/likeness.js does the work; routes/likeness.js. Which ones it missed is only shown after the second round.
 *   open(host, name) paints the tab. */
(function (root) {
  "use strict";
  const doc = root.document, esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const S = { host: null, name: "", J: null, H: null, busy: "", shown: 0, draft: {}, timer: 0, err: "" };
  const api = async (u, b) => { const r = await fetch("/api/likeness" + u, b === undefined ? undefined : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ name: S.name }, b)) }), j = await r.json().catch(() => ({})); if (j && j.ok === false) throw new Error(j.error || r.statusText); return j; };
  const get = (u) => api((u || "") + "?name=" + encodeURIComponent(S.name)), pc = (x) => Math.round(x * 100) + " %";
  const css = () => { if (doc.getElementById("likecss")) return; const s = doc.createElement("style"); s.id = "likecss"; s.textContent = `.like{display:flex;flex-direction:column;gap:10px;max-width:860px;line-height:1.5}.like .lk-steps{display:flex;gap:6px;flex-wrap:wrap}.like .lk-st{border:1px solid var(--line,#444);border-radius:12px;padding:2px 10px;opacity:.6;font-size:12px}.like .lk-st.on{opacity:1;border-color:var(--accent,#f7931e)}.like .lk-st.ok{opacity:.9}.like textarea{width:100%;box-sizing:border-box;min-height:120px;font:inherit;line-height:1.5}.like .lk-q{font-size:16px;font-weight:600}.like .lk-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.like .lk-o{display:block;width:100%;text-align:left;padding:9px 12px;margin:0 0 6px;white-space:normal}.like table{border-collapse:collapse;width:100%}.like td,.like th{border-bottom:1px solid var(--line,#444);padding:5px 8px;text-align:left;vertical-align:top}.like .lk-bar{height:8px;border-radius:4px;background:var(--line,#444);overflow:hidden}.like .lk-bar i{display:block;height:100%;background:var(--accent,#f7931e)}.like .lk-care{border:1px solid #ff8a80;border-radius:8px;padding:12px}.like label.lk-l{display:flex;gap:8px;align-items:flex-start}.like input[type=text]{width:100%;box-sizing:border-box}.like .lk-err{color:#ff8a80}`; doc.head.appendChild(s); };
  const llmNow = () => { const e = doc.getElementById("llmSel"); return e && e.value ? e.value : ""; };

  const STEPS = [["talk", "1 The interview"], ["fill", "2 Into its memory"], ["held", "3 Your 60 answers"], ["test", "4 The character's answers"], ["again", "5 Two weeks later"]];
  /** which step is due */
  function due(J) { if (!J.started) return "start"; if (!J.interview.closed) return "talk"; if (!J.filled) return "fill"; if (!J.held.first) return "held"; if (!J.tested || (J.run && !J.run.ended)) return "test"; if (J.held.round === "second") return "again"; return "report"; }
  const done = (J, k) => ({ talk: J.interview && J.interview.closed, fill: !!J.filled, held: !!(J.held && J.held.first), test: !!J.tested, again: !!(J.held && J.held.second) })[k];
  const btn = (k, t, o) => `<button type="button" class="${(o && o.cls) || "ghost gbtn"}" data-lk="${k}"${o && o.off ? " disabled" : ""}${o && o.title ? ` title="${esc(o.title)}"` : ""}>${t}</button>`;

  async function open(host, name) { css(); S.host = host; if (S.name !== name) { S.draft = {}; S.err = ""; S.busy = ""; } S.name = name; root.clearTimeout(S.timer); try { S.J = await get(); S.err = ""; } catch (e) { host.innerHTML = `<div class="like lk-err">⚠ ${esc(e.message)}</div>`; return; } await paint(); }
  const mine = () => S.host && S.host.isConnected && S.host.dataset.mindTab === "likeness";
  async function paint() {
    const J = S.J, h = S.host; if (!h) return; const k = due(J); let b = "";
    if ((k === "held" || k === "again") && !S.H) { try { S.H = await get("/held"); } catch (e) { S.H = null; S.err = e.message; } }
    if (k === "start") b = startHtml(J); else if (k === "talk") b = talkHtml(J); else if (k === "fill") b = fillHtml(J); else if (k === "held" || k === "again") b = heldHtml(J, k); else if (k === "test") b = testHtml(J); else b = reportHtml(J);
    h.innerHTML = `<div class="like">${J.started ? `<div class="lk-steps">${STEPS.map(([s, t]) => `<span class="lk-st${done(J, s) ? " ok" : ""}${s === k ? " on" : ""}">${done(J, s) ? "✓ " : ""}${t}</span>`).join("")}</div>` : ""}${S.err ? `<div class="lk-err">⚠ ${esc(S.err)}</div>` : ""}${b}${J.started ? `<div class="lk-row" style="margin-top:8px">${btn("out", "🗑 Take it all out again", { title: "The interview, the answers and what went into the character's files" })}</div>` : ""}</div>`;
    S.shown = Date.now(); bind(h, k); const t = h.querySelector("textarea, .lk-o"); if (t && (k === "talk" || k === "held" || k === "again")) t.focus({ preventScroll: true });
    root.clearTimeout(S.timer); if (J.run && !J.run.ended) S.timer = root.setTimeout(async () => { if (!mine()) return; try { S.J = await get(); } catch (e) { return; } if (S.J.run && S.J.run.error && S.J.run.error !== "stopped") S.err = S.J.run.error; paint(); }, 1200);
  }

  function startHtml(J) {
    const d = S.draft; return `<div class="lk-q">🪞 How much of a real person is in ${esc(J.speaks)}?</div>
      <div>An experiment. You tell your life in an interview, and it goes into this character's files: what you know, how you decide, your weak sides too. Then you answer ${J.of.held} questions the character never sees your answers of, and it answers them as well. The score says how often it says what you would. The model is not trained: whatever makes it like you stands in files you can read, change and take out again.</div>
      <div class="lk-row"><label class="lk-l"><input type="radio" name="lkme" value="me"${d.other ? "" : " checked"}> It is me</label><label class="lk-l"><input type="radio" name="lkme" value="other"${d.other ? " checked" : ""}> Somebody else, who answers for themself</label></div>
      <label>Name <input type="text" data-lk-f="person" value="${esc(d.person || "")}" placeholder="whose likeness this is"></label>
      <label>One line about the person: age, where they live, what they do <input type="text" data-lk-f="card" value="${esc(d.card || "")}" placeholder="52, lives in …, works as …"></label><div class="hint">The same model gets only this line, for comparison: what it can guess from that is not the interview's doing.</div>
      <div class="lk-row"><label class="lk-l"><input type="radio" name="lklen" value="full"${d.short ? "" : " checked"}> Full interview (${J.of.full} questions, about two hours, in as many pieces as you like)</label><label class="lk-l"><input type="radio" name="lklen" value="short"${d.short ? " checked" : ""}> Short (${J.of.short} questions, about half an hour)</label></div>
      <label class="lk-l"><input type="checkbox" data-lk-f="yes"${d.yes ? " checked" : ""}> <span data-lk-yes>${yesText(d.other)}</span></label>
      <div class="lk-row">${btn("start", "Start the interview", { cls: "gbtn" })}</div><div class="hint">Everything stays in this character's folder on this computer. ${J.llm ? `${esc(J.llm)} asks what follows from your answers.` : "The character has no LLM yet: the interview works without one, the test needs it."}</div>`;
  }
  const yesText = (o) => (o ? "This person knows what it is for, said yes, and answers every question themself." : "I want a model of myself, made from what I say here.");
  function talkHtml(J) {
    const I = J.interview, q = I.step; if (S.care) return `<div class="lk-care">${esc(S.care)}</div><div class="lk-row">${btn("care", "Close")}</div>`;
    const end = I.turns.filter((t) => t.a).length >= 5; if (!q) return `<div class="lk-q">That was the last question. Thank you.</div><div>${I.turns.filter((t) => t.a).length} answers, ${I.words} words, about ${I.minutes} minutes.</div><div class="lk-row">${btn("close", "On to its memory ▸", { cls: "gbtn", off: !end })}</div>`;
    return `<div class="hint">${esc(q.t)} · question ${q.n} of ${q.of}${q.follow ? " · one more about that" : ""} · ${I.words} words so far, about ${I.minutes} min</div><div class="lk-q">${esc(q.q)}</div>
      <textarea data-lk-f="a" placeholder="In your own words, as long as you like. Win + H to speak instead of typing."${S.busy ? " disabled" : ""}>${esc(S.draft.a || "")}</textarea>
      <div class="lk-row">${btn("next", S.busy ? "…listening" : "Next ▸", { cls: "gbtn", off: !!S.busy, title: "Ctrl + Enter" })}${btn("skip", "Skip this one", { off: !!S.busy })}<span style="flex:1"></span>${btn("close", "Enough, finish here", { off: !end || !!S.busy, title: end ? "" : "A few more answers first" })}</div>
      <div class="hint">You can stop at any time: what you have answered is kept, and you go on from here. Leave out what you like.</div>
      ${I.turns.length ? `<details><summary>What you have said so far</summary>${I.turns.slice().reverse().map((t) => `<p><b>${esc(t.q)}</b><br>${t.skipped ? "<i>skipped</i>" : esc(t.a)}</p>`).join("")}</details>` : ""}`;
  }
  function fillHtml(J) {
    const L = J.lines; return `<div class="lk-q">What goes into ${esc(J.speaks)}'s files</div><div>Your answers become its knowledge: it finds the ones that fit when it is asked something. On top of that it keeps short notes it reads every time.</div>
      <div class="lk-row">${btn("notes", S.busy === "notes" ? "…reading the interview" : L ? "✨ Write the notes again" : "✨ Write the notes", { cls: L ? "ghost gbtn" : "gbtn", off: !!S.busy })}<span class="hint">${J.llm ? `by ${esc(J.llm)}, a minute or two` : "needs the character's LLM: pick one with 🧠 beside its name"}</span></div>
      ${L ? `<div><b>${L.length} notes.</b> Look them over: untick what is not true, change what is not quite right.</div>${L.map((l) => `<label class="lk-l"><input type="checkbox" data-lk-n="${l.id}" checked> <input type="text" data-lk-t="${l.id}" value="${esc(l.text)}"> <span class="hint" style="min-width:92px">${esc(l.file.replace(/\.info$/, ""))}</span></label>`).join("")}` : ""}
      <details${L ? "" : " open"}><summary>Your answers: untick what should stay out</summary>${J.interview.turns.filter((t) => t.a).map((t) => `<label class="lk-l" style="margin:6px 0"><input type="checkbox" data-lk-u="${esc(t.id)}" checked> <span><b>${esc(t.q)}</b><br>${esc(t.a.length > 400 ? t.a.slice(0, 400) + " …" : t.a)}</span></label>`).join("")}</details>
      <div class="lk-row">${btn("fill", "✓ Put it into the character's files", { cls: "gbtn", off: !!S.busy })}${btn("reopen", "◂ Back to the interview", { off: !!S.busy })}</div>`;
  }
  function heldHtml(J, k) {
    const q = S.H; if (!q || q.done) return `<div>…</div>`; return `<div class="hint">Question ${q.n} of ${q.of}${k === "again" ? " · the second round: answer as you feel now, not as you think you did" : ` · ${esc(J.speaks)} never sees these answers`}</div><div class="lk-bar"><i style="width:${Math.round((q.n - 1) / q.of * 100)}%"></i></div><div class="lk-q">${esc(q.q)}</div>
      <div>${q.o.map((o, i) => `<button type="button" class="ghost gbtn lk-o" data-lk-a="${i}">${i + 1}&ensp;${esc(o)}</button>`).join("")}</div><div class="lk-row">${btn("back", "◂ The one before", { off: q.n < 2 })}${btn("pass", "None of these: skip")}</div><div class="hint">What would you really do? The number keys work too. It takes about ten minutes; you can stop and go on later.</div>`;
  }
  function testHtml(J) {
    const R = J.run, on = R && !R.ended; const T = { files: "the character with its files", card: "the same model with one line about you", none: "the same model with nobody in mind" }; return `<div class="lk-q">Now ${esc(J.speaks)} answers the same questions</div><div>Three times each, with the answers in another order, so that a liking for the first one does not count. Beside it the same model without the files: the difference is what the interview is worth.</div>
      ${on ? `<div class="lk-bar"><i style="width:${Math.round(R.n / R.of * 100)}%"></i></div><div class="hint">${R.n} of ${R.of}: ${T[R.k]}</div><div class="lk-row">${btn("stop", "⏹ Stop")}</div>` : `<div class="lk-row">${btn("test", "▶ Let it answer", { cls: "gbtn", off: !!S.busy })}<span class="hint">${J.llm ? `with ${esc(J.llm)}, ${3 * 3 * J.held.of} short answers` : "pick its LLM first (🧠 beside its name)"}</span></div>`}`;
  }
  function reportHtml(J) {
    const R = J.report, T = { files: `${J.speaks}, with its files`, card: "The same model, one line about you", none: "The same model, nobody in mind" }; if (!R) return ""; const row = (t, r, of) => `<tr><td>${esc(t)}</td><td><b>${pc(r.p)}</b> <span class="hint">${r.hit} of ${r.n}</span></td><td>${pc(r.range[0])} to ${pc(r.range[1])}</td><td>${pc(r.near)}</td>${R.self ? `<td>${of == null ? "100 %" : pc(of)}</td>` : ""}</tr>`;
    const w = J.held; return `<div class="lk-q">The result</div>${R.words.map((x) => `<div>${esc(x)}</div>`).join("")}
      <table><tr><th>Who answered</th><th title="The very same answer as you">Same answer</th><th title="Where the true figure lies, 95 of 100 times">95 % range</th><th title="On questions whose answers are steps: 100 % = the same step, 0 = the other end">Near</th>${R.self ? "<th>Of a perfect copy</th>" : ""}</tr>${R.rows.map((r) => row(T[r.k], r, r.of)).join("")}${R.self ? row(`${J.person}, two weeks later`, R.self) : ""}<tr><td>Guessing</td><td>${pc(R.chance)}</td><td></td><td></td>${R.self ? "<td></td>" : ""}</tr></table>
      <table><tr><th>By subject</th><th>${esc(J.speaks)}</th>${R.self ? `<th>${esc(J.person)} again</th>` : ""}</tr>${R.groups.map((g) => `<tr><td>${esc(g.t)}</td><td>${g.files} of ${g.n}</td>${R.self ? `<td>${g.self} of ${g.n}</td>` : ""}</tr>`).join("")}</table>
      ${R.missed ? `<details><summary>Where it was wrong (${R.missed.length})</summary><table><tr><th>Question</th><th>You</th><th>${esc(J.speaks)}</th></tr>${R.missed.map((m) => `<tr><td>${esc(m.q)}</td><td>${esc(m.you)}${m.again && m.again !== m.you ? `<br><span class="hint">two weeks later: ${esc(m.again)}</span>` : ""}</td><td>${esc(m.it)}</td></tr>`).join("")}</table></details>` : `<div class="hint">Which ones it missed is shown after your second round, so that you do not remember them. It opens ${w.days > 0 ? `in ${w.days} day${w.days === 1 ? "" : "s"}` : "today"} (${esc(new Date(w.opens).toLocaleDateString())}) and stands in the 📅 calendar.</div>`}
      <div class="hint">One person is one person: this says how well this character does, not how well the method works in general. Model: ${esc(J.tested.llm || "")}.</div>
      <div class="lk-row">${btn("save", "⬇ The report as a text")}${btn("test", "↻ Test again", { title: "After a change to its files, or with another LLM" })}</div>`;
  }

  async function act(f, busy) { S.err = ""; if (busy) { S.busy = busy; await paint(); } try { const j = await f(); if (j && j.name) S.J = j; else S.J = await get(); } catch (e) { S.err = e.message; try { S.J = await get(); } catch (e2) { /* the message says why */ } } S.busy = ""; if (mine()) await paint(); }
  const keep = (h) => { h.querySelectorAll("[data-lk-f]").forEach((e) => { S.draft[e.dataset.lkF] = e.type === "checkbox" ? e.checked : e.value; }); const m = h.querySelector('[name="lkme"]:checked'), l = h.querySelector('[name="lklen"]:checked'); if (m) S.draft.other = m.value === "other"; if (l) S.draft.short = l.value === "short"; };
  function bind(h, k) {
    h.querySelectorAll("[data-lk-f], [name=lkme], [name=lklen]").forEach((e) => { e.addEventListener("input", () => { keep(h); const y = h.querySelector("[data-lk-yes]"); if (y) y.textContent = yesText(S.draft.other); }); e.addEventListener("keydown", (ev) => { ev.stopPropagation(); if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey) && k === "talk") { ev.preventDefault(); say(false); } }); });
    h.querySelectorAll("[data-lk-t]").forEach((e) => e.addEventListener("keydown", (ev) => ev.stopPropagation()));
    const say = (skip) => { keep(h); const a = (S.draft.a || "").trim(), st = S.J.interview.step; if (!st || S.busy) return; if (!skip && !a) { S.err = "Write an answer, or skip the question."; paint(); return; } const secs = Math.round((Date.now() - S.shown) / 1000); act(async () => { const j = await api("/answer", { id: st.id, a: skip ? "" : a, skip, secs, llm: llmNow() }); S.draft.a = ""; S.care = j.care || ""; return j; }, "talk"); };
    const pick = (b) => act(async () => { S.H = await api("/reply", Object.assign({ id: S.H.id }, b)); if (S.H.done) S.H = null; return get(); });
    h.querySelectorAll("[data-lk-a]").forEach((e) => { e.onclick = () => pick({ a: +e.dataset.lkA }); });
    if (k === "held" || k === "again") h.firstChild.addEventListener("keydown", (ev) => { const n = +ev.key - 1; if (S.H && n >= 0 && n < S.H.o.length && !ev.ctrlKey && !ev.altKey) { ev.preventDefault(); ev.stopPropagation(); pick({ a: n }); } });
    const A = {
      start: () => { keep(h); const d = S.draft; act(() => api("/start", { person: d.person, me: !d.other, yes: !!d.yes, card: d.card, short: !!d.short })); }, next: () => say(false), skip: () => say(true), care: () => { S.care = ""; paint(); },
      close: () => act(() => api("/close", { on: true })), reopen: () => act(() => api("/close", { on: false })), notes: () => act(() => api("/notes", { llm: llmNow() }), "notes"),
      fill: () => { const lines = [...h.querySelectorAll("[data-lk-n]")].map((e) => ({ id: e.dataset.lkN, on: e.checked, text: h.querySelector(`[data-lk-t="${e.dataset.lkN}"]`).value })), leave = [...h.querySelectorAll("[data-lk-u]")].filter((e) => !e.checked).map((e) => e.dataset.lkU); S.H = null; act(() => api("/fill", { lines, leave })); },
      back: () => act(async () => { S.H = await api("/reply", { back: true }); return get(); }), pass: () => pick({ skip: true }), test: () => act(() => api("/test", { llm: llmNow() })), stop: () => act(async () => { await api("/stop", {}); return get(); }),
      save: () => { const a = doc.createElement("a"); a.href = "/api/likeness/report?name=" + encodeURIComponent(S.name); a.download = "Likeness " + S.J.speaks + ".md"; doc.body.appendChild(a); a.click(); a.remove(); },
      out: async () => { if (!(await root.H3Ask.ok(`Take the whole experiment out of ${S.J.speaks} again? The interview, your answers, and everything that went into its files are deleted. This cannot be undone.`, "🪞 Likeness"))) return; S.draft = {}; S.H = null; S.care = ""; act(async () => { await api("/withdraw", {}); return get(); }); },
    };
    h.querySelectorAll("[data-lk]").forEach((e) => { e.onclick = () => A[e.dataset.lk](); });
  }
  root.H3Likeness = { open, state: () => S.J };
})(window);
