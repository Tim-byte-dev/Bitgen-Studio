/* ext/roomdock/roomdock.js — 3.341.0: 👥 A ROOM (window.H3Room) - characters talking with each other and with you, each on ITS OWN LLM
 * (claude/PROPOSAL-LIVING-CHARACTERS.md stage 4; routes/characterRoom.js -> lib/characterRoom.js). Tim (verbatim): "the characters aren't
 * for videos only , they are there so we can assign an llm to them so they can become real and learn and interact with each other and me
 * according to the thesis"; his answers: its own docker; it stops after N rounds set on the bar; what was said goes into each
 * character's history.
 *  - seat two or more characters (＋ seat…), each seat with its own 🧠 LLM picker (POST /api/characters/llm); a topic; Rounds.
 *  - ▶ Start / ▶ More: round after round every character speaks once, in seat order (POST /api/rooms/turn), the busy pill naming who is
 *    thinking (one machine = turns: a character's first turn loads its model). ■ Stop = after the turn in progress.
 *  - 💬 Say: your line goes in before the next turn; with the room stopped, one round answers you.
 *  - every line goes into each seated character's own history (the server does it per turn), so they remember the room later.
 *  - 🌱 learn after (on): when the rounds are done each character thinks over the room (POST /api/characters/learn with the room's lines)
 *    - what another character told it comes up as 👂 heard from them, waiting for your ✓ (3.340.0's gate).
 *  - 3.372.0 🔊 each reply spoken in the character's own voice (static/charvoice.js - its voice clip or a saved voice); 🔊 / 🔇 on the bar.
 * Pure (Node: scripts/test-room341.js): seatHtml(seat, llms), lineHtml(line, seats).
 */
(function (root) {
  "use strict";
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const base = (f) => String(f || "").split(/[\\/]/).pop();
  const HUES = [200, 120, 290, 350, 170, 60, 250, 28];   // (orange is yours)
  function seatHtml(s, llms) {
    const L = (llms || []).map(base), mine = base(s.llm_file);
    return `<span class="rmseat" data-name="${esc(s.name)}" style="display:inline-flex;gap:3px;align-items:center;border:1px solid var(--line,#3a342a);border-radius:12px;padding:1px 6px">`
      + `<b>${esc(s.name)}</b><select class="rmllm" title="${esc(s.name)}'s own LLM"${mine ? "" : ' style="outline:2px solid var(--tiger,#f59e2c)"'}>`
      + `<option value=""${mine ? "" : " selected"}>🧠 pick…</option>` + L.map((f) => `<option value="${esc(f)}"${f === mine ? " selected" : ""}>🧠 ${esc(f)}</option>`).join("")
      + (mine && !L.includes(mine) ? `<option value="${esc(mine)}" selected>🧠 ${esc(mine)}</option>` : "")
      + `</select><button type="button" class="ghost rmout" title="Take ${esc(s.name)} out of the room" style="padding:0 4px">✕</button></span>`;
  }
  function lineHtml(l, seats) {
    const k = (seats || []).indexOf(l.who), you = l.who === "You";
    const col = you ? "var(--tiger,#f59e2c)" : k >= 0 ? `hsl(${HUES[k % HUES.length]},60%,62%)` : "var(--dim,#998)";
    return `<div class="rmline" data-who="${esc(l.who)}" style="margin:3px 0"><b style="color:${col}">${esc(you ? "you" : l.who)}</b> <span>${esc(l.text)}</span></div>`;
  }
  const pure = { seatHtml, lineHtml };
  if (typeof module !== "undefined" && module.exports && !root.document) { module.exports = pure; return; }

  const doc = root.document, $ = (id) => doc.getElementById(id);
  const KEY = "h3.room";
  const st = { seats: [], topic: "", rounds: 3, lines: [], learnFrom: 0 };
  let llms = [], running = false, stopAsked = false, queued = [];
  const api = async (u, body) => { const r = await root.fetch(u, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}); const j = await r.json().catch(() => ({})); if (!r.ok && j.ok !== false) throw new Error(j.error || "HTTP " + r.status); return j; };
  const busy = (w, f) => (root.H3Busy && root.H3Busy.task ? root.H3Busy.task(w, f) : f());
  const save = () => { try { root.localStorage.setItem(KEY, JSON.stringify({ seats: st.seats.map((s) => s.name), topic: st.topic, rounds: st.rounds, lines: st.lines.slice(-80), learnFrom: Math.min(st.learnFrom, st.lines.length) })); } catch (e) { /* fine */ } };
  const note = (t) => { const n = $("rmNote"); if (n) n.textContent = t || ""; };
  const names = () => st.seats.map((s) => s.name);

  function paintSeats() {
    const box = $("rmSeats"); if (!box) return;
    box.innerHTML = st.seats.map((s) => seatHtml(s, llms)).join("");
    const go = $("rmGo"); if (go) go.textContent = st.lines.length ? "▶ More" : "▶ Start";
  }
  function paintLog() {
    const L = $("rmLog"); if (!L) return;
    L.innerHTML = st.lines.length ? st.lines.map((l) => lineHtml(l, names())).join("") : '<div class="dim">Seat two or more characters (each with its own 🧠 LLM), give them a topic and press ▶ Start - they talk in turns; join in below.</div>';
    L.scrollTop = L.scrollHeight;
  }
  function addLine(l) { st.lines.push(l); save(); const L = $("rmLog"); if (!L) return; if (st.lines.length === 1) L.innerHTML = ""; L.insertAdjacentHTML("beforeend", lineHtml(l, names())); L.scrollTop = L.scrollHeight; }
  async function fillAdd() {
    const s = $("rmAdd"); if (!s) return;
    let C = []; try { C = (await api("/api/characters")).characters || []; } catch (e) { C = []; }
    s.innerHTML = '<option value="">＋ seat a character…</option>' + C.map((c) => c.name).filter((n) => !names().includes(n)).sort((a, b) => a.localeCompare(b)).map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join("");
  }
  async function refreshSeats() {
    try { llms = (await api("/api/llms")).files || []; } catch (e) { llms = []; }
    if (st.seats.length) { try { const j = await api("/api/rooms/check?seats=" + encodeURIComponent(names().join(","))); st.seats = j.seats.filter((s) => s.found); } catch (e) { /* keep */ } }
    paintSeats();
  }
  function setRunning(on) {
    running = on; const g = $("rmGo"), s = $("rmStop");
    if (g) g.disabled = on; if (s) s.disabled = !on;
  }
  /** round after round, every seat once; stops after `rounds` rounds, on ■, or when someone has no LLM */
  async function run(rounds) {
    if (running) return false;
    if (st.seats.length < 2) { note("👥 seat two characters or more"); return false; }
    const miss = st.seats.filter((s) => !s.llm_file).map((s) => s.name);
    if (miss.length) { note(`🧠 ${miss.join(", ")} need${miss.length > 1 ? "" : "s"} an LLM of ${miss.length > 1 ? "their" : "its"} own - pick one on the seat`); return false; }
    setRunning(true); stopAsked = false; let done = true;
    try {
      for (let r = 0; r < rounds && !stopAsked; r++) {
        for (const seat of st.seats.slice()) {
          if (stopAsked) { done = false; break; }
          note(`round ${r + 1} of ${rounds}`);
          const say = queued; queued = [];
          const j = await busy(`👥 ${seat.name} is thinking`, () => api("/api/rooms/turn", { topic: st.topic, seats: names(), lines: st.lines.filter((l) => !say.includes(l)).slice(-30), say: say.map((l) => l.text), speaker: seat.name }));
          if (!j.ok) { note("⚠ " + (j.error || "no answer")); done = false; stopAsked = true; if (j.need === "llm") refreshSeats(); break; }
          addLine({ who: j.name, text: j.reply });
          if (root.H3CharVoice) root.H3CharVoice.say(j.name, j.reply);   // 3.372.0: 🔊 in its own voice
        }
      }
      if (stopAsked) done = false;
    } catch (e) { note("⚠ " + e.message); done = false; }
    setRunning(false); paintSeats();
    if (done) { note(""); if ($("rmLearn") && $("rmLearn").checked) await learnAll(); } else if (!/^⚠/.test(($("rmNote") || {}).textContent || "")) note("■ stopped");
    return done;
  }
  /** each character thinks over the room - its proposals wait for Tim's ✓ (what another said = 👂 heard) */
  async function learnAll() {
    const lines = st.lines.slice(st.learnFrom); if (!lines.length) return [];
    const out = [];
    for (const seat of st.seats.slice()) {
      try {
        const j = await busy(`🌱 ${seat.name} is thinking over the room`, () => api("/api/characters/learn", { name: seat.name, lines, room: names() }));
        out.push(`${seat.name} ${j.ok ? (j.items && j.items.length ? "🌱" + j.items.length : "-") : "⚠"}`);
      } catch (e) { out.push(seat.name + " ⚠"); }
    }
    st.learnFrom = st.lines.length; save();
    note("🌱 " + out.join(" · ") + (out.some((x) => /🌱\d/.test(x)) ? " - waiting for your ✓ (🌱 on their cards)" : ""));
    if (root.H3Learn && root.H3Learn.cardBadges) root.H3Learn.cardBadges();
    return out;
  }
  function say() {
    const i = $("rmSay"); const t = i ? i.value.trim() : ""; if (!t) return;
    i.value = ""; const l = { who: "You", text: t }; addLine(l); queued.push(l);
    if (!running) run(1);
  }
  function wire() {
    const bar = $("rmBar"); if (!bar || bar.dataset.wired) return; bar.dataset.wired = "1";
    try { const j = JSON.parse(root.localStorage.getItem(KEY) || "{}"); st.seats = (j.seats || []).map((name) => ({ name, llm_file: "" })); st.topic = j.topic || ""; st.rounds = j.rounds || 3; st.lines = j.lines || []; st.learnFrom = j.learnFrom || 0; } catch (e) { /* fresh */ }
    $("rmTopic").value = st.topic; $("rmRounds").value = st.rounds;
    if (root.H3CharVoice && $("rmBar") && !$("rmVoice")) { const b = root.H3CharVoice.button(); b.id = "rmVoice"; $("rmBar").insertBefore(b, $("rmNew")); }   // 3.372.0: 🔊
    paintLog(); refreshSeats();
    const add = $("rmAdd");
    add.addEventListener("focus", fillAdd); add.addEventListener("mousedown", () => { if (add.options.length < 2) fillAdd(); });
    add.addEventListener("change", async () => { const n = add.value; add.value = ""; if (!n || names().includes(n)) return; st.seats.push({ name: n, llm_file: "" }); save(); await refreshSeats(); fillAdd(); paintLog(); });
    $("rmSeats").addEventListener("click", (e) => { const b = e.target.closest(".rmout"); if (!b || running) return; const n = b.closest(".rmseat").dataset.name; st.seats = st.seats.filter((s) => s.name !== n); save(); paintSeats(); fillAdd(); });
    $("rmSeats").addEventListener("change", async (e) => {
      const s = e.target.closest(".rmllm"); if (!s) return; const n = s.closest(".rmseat").dataset.name;
      try { await api("/api/characters/llm", { name: n, llm_file: s.value }); const seat = st.seats.find((x) => x.name === n); if (seat) seat.llm_file = s.value; paintSeats(); } catch (er) { note("🧠 " + er.message); }
    });
    $("rmTopic").addEventListener("change", () => { st.topic = $("rmTopic").value.trim(); save(); });
    $("rmRounds").addEventListener("change", () => { st.rounds = Math.max(1, Math.min(20, Math.round(+$("rmRounds").value) || 3)); $("rmRounds").value = st.rounds; save(); });
    for (const id of ["rmTopic", "rmRounds", "rmSay"]) $(id).addEventListener("keydown", (e) => { e.stopPropagation(); if (id === "rmSay" && e.key === "Enter") say(); });
    $("rmGo").addEventListener("click", () => { st.topic = $("rmTopic").value.trim(); save(); run(st.rounds); });
    $("rmStop").addEventListener("click", () => { stopAsked = true; note("■ stopping after this turn…"); });
    $("rmNew").addEventListener("click", () => { if (running) return; st.lines = []; st.learnFrom = 0; queued = []; save(); paintLog(); paintSeats(); note(""); });
    $("rmSayBtn").addEventListener("click", say);
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", wire); else wire();
  root.setTimeout(wire, 1500); root.setTimeout(wire, 5000);
  root.H3Room = Object.assign({ run, learnAll, say, state: st, refreshSeats, fillAdd, stop: () => { stopAsked = true; }, running: () => running }, pure);
})(typeof window !== "undefined" ? window : globalThis);
