/* ext/promptdock/ptassistant.js — 3.382.0: 🗂 THE ASSISTANT'S EVENT CARDS (window.H3Assistant). Tim (14 Dec, verbatim): "it can suggest an event
 * and time and i can agree, say make it another time (make it tuesday at 3pm the is be the first tuesday coming) or don't worry about it".
 * The Assistant character (lib/assistantCal.js - it sees the next 7 days of the 📅 Calendar in its talk) writes SUGGEST lines; they come
 * back as suggestions and show under its answer as cards:
 *   ✓ Agree            -> the event goes into "My calendar" (POST /api/calendar/event) and the 📅 docker refreshes
 *   ✎ Another time     -> a box for words ("tuesday at 3pm" = the coming Tuesday - POST /api/calendar/parse says it back), then ✓
 *   ✗ Don't worry about it -> nothing is added
 * What you decide is told to the Assistant in the talk (its next turn knows), never sent anywhere else.
 *   ensure() -> makes the Assistant character (POST /api/assistant/ensure) and opens the talk with it (H3Talk.talkWith)
 * Pure (Node: scripts/test-assistant382.js): cardHtml(s, i), decisionLine(kind, s, when).
 */
(function (root) {
  "use strict";
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function cardHtml(s, i) {
    const bad = !!s.error;
    if (s.done) return `<div class="pacard" data-i="${i}" style="margin:6px 0 2px;padding:6px 8px;border:1px solid var(--line,#3a342a);border-radius:8px;opacity:.85">📅 <b class="patitle">${esc(s.title)}</b> · <span class="padone dim" style="font-size:11px">${esc(s.done)}</span></div>`;   // 3.383.0: decided (kept when the chat repaints)
    return `<div class="pacard" data-i="${i}" style="margin:6px 0 2px;padding:6px 8px;border:1px solid var(--tiger,#f59e2c);border-radius:8px;display:flex;flex-wrap:wrap;gap:6px;align-items:center">`
      + `<span>📅 <b class="patitle">${esc(s.title)}</b> · <span class="pawhen">${esc(bad ? s.when : s.said)}</span>${bad ? ` <span class="dim">(${esc(s.error)})</span>` : ""}</span>`
      + `<span class="pabtns" style="margin-left:auto;display:inline-flex;gap:4px">`
      + `<button type="button" class="ghost gbtn paok"${bad ? " disabled" : ""} title="Put it in your calendar">✓ Agree</button>`
      + `<button type="button" class="ghost gbtn pamove" title="Another time - in words: tuesday at 3pm">✎ Another time</button>`
      + `<button type="button" class="ghost gbtn pano" title="Leave it out">✗ Don't worry about it</button></span>`
      + `<span class="pamovebox" hidden style="flex-basis:100%;display:flex;gap:4px;align-items:center"><input type="text" class="pawords" placeholder="when, in words: tuesday at 3pm" style="flex:1" aria-label="Another time, in words"><span class="pasaid dim" style="font-size:11px"></span><button type="button" class="ghost gbtn pamok" disabled>✓ That time</button></span>`
      + `<span class="padone dim" style="flex-basis:100%;font-size:11px" hidden></span></div>`;
  }
  /** what the Assistant is told about Tim's decision (its next turn reads it) */
  function decisionLine(kind, s, when) {
    if (kind === "ok") return `(Tim agreed: "${s.title}" is in the calendar for ${when || s.said}.)`;
    if (kind === "move") return `(Tim moved it: "${s.title}" is in the calendar for ${when}.)`;
    return `(Tim said don't worry about "${s.title}" - not added.)`;
  }
  const pure = { cardHtml, decisionLine, mailCardHtml: (r, i) => mailCardHtml(r, i) };
  if (typeof module !== "undefined" && module.exports && !root.document) { module.exports = pure; return; }

  const api = async (u, body) => { const r = await root.fetch(u, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "HTTP " + r.status); return j; };
  function tell(who, line) {   // the decision goes into the talk's turns, so the Assistant's next answer knows it
    try { const T = root.H3Talk && root.H3Talk.turns; if (T) { (T[who] = T[who] || []).push({ role: "user", content: line }); } } catch (e) { /* fine */ }
  }
  function cards(el, list, who, opt) {   // opt.onDecide(line): where the decision goes (the quick prompt's talk); else H3Talk's turns
    const box = el.querySelector(".ctext") || el;
    const wrap = root.document.createElement("div"); wrap.className = "pacards";
    wrap.innerHTML = list.map(cardHtml).join(""); box.appendChild(wrap);
    wrap.querySelectorAll(".pacard").forEach((c) => {
      const s = list[+c.dataset.i], q = (k) => c.querySelector(k);
      if (s.done) return;
      const done = (t) => { s.done = t; q(".pabtns").hidden = true; q(".pamovebox").hidden = true; q(".padone").hidden = false; q(".padone").textContent = t; c.style.opacity = "0.85"; };
      const add = async (ev, kind) => {
        try {
          await api("/api/calendar/event", { cal: "personal", event: { title: s.title, start: ev.start, end: ev.end, allDay: ev.allDay } });
          done(`✓ in your calendar - ${ev.said}`); (opt && opt.onDecide ? opt.onDecide : (l) => tell(who, l))(decisionLine(kind, s, ev.said));
          if (root.H3Calendar && root.H3Calendar.refresh) root.H3Calendar.refresh();
        } catch (e) { done("⚠ " + e.message); }
      };
      q(".paok").onclick = () => add(s, "ok");
      q(".pano").onclick = () => { done("✗ not added"); (opt && opt.onDecide ? opt.onDecide : (l) => tell(who, l))(decisionLine("no", s)); };
      q(".pamove").onclick = () => { q(".pamovebox").hidden = false; q(".pawords").focus(); };
      let parsed = null, t = 0;
      q(".pawords").addEventListener("input", () => {
        root.clearTimeout(t); parsed = null; q(".pamok").disabled = true;
        const words = q(".pawords").value.trim(); if (!words) { q(".pasaid").textContent = ""; return; }
        t = root.setTimeout(async () => {
          try {
            const r = await api("/api/calendar/parse", { text: words + (s.minutes && !/ for /i.test(words) ? ` for ${s.minutes} min` : ""), now: Date.now() });
            if (r.ok) { parsed = r; q(".pasaid").textContent = "✓ " + r.said; q(".pamok").disabled = false; } else q(".pasaid").textContent = "⚠ " + r.error;
          } catch (e) { q(".pasaid").textContent = "⚠ " + e.message; }
        }, 300);
      });
      q(".pawords").addEventListener("keydown", (e) => { if (e.key === "Enter" && parsed) { e.preventDefault(); add(parsed, "move"); } });
      q(".pamok").onclick = () => { if (parsed) add(parsed, "move"); };
    });
    return wrap;
  }
  /* 3.385.0 ✉ the assistant's REPLY cards (lib/assistantMail.js): ✍ Draft the reply (POST /api/mail/<acc>/ai/reply - Tim's voice, the
   * assistant's few words as what it should say) -> the text in a box he can edit -> 💾 Save to Drafts (POST /api/mail/<acc>/draft - his
   * mailbox's Drafts folder) / 📂 Open in Mail (H3Mail). Never sent from here: sending stays in the Mail docker, Tim presses Send. */
  function mailCardHtml(r, i) {
    if (r.done) return `<div class="pamail" data-i="${i}" style="margin:6px 0 2px;padding:6px 8px;border:1px solid var(--line,#3a342a);border-radius:8px;opacity:.85">✉ <b>${esc(r.subject)}</b> · <span class="padone dim" style="font-size:11px">${esc(r.done)}</span></div>`;
    return `<div class="pamail" data-i="${i}" style="margin:6px 0 2px;padding:6px 8px;border:1px solid #4aa3df;border-radius:8px;display:flex;flex-wrap:wrap;gap:6px;align-items:center">`
      + `<span>✉ Reply to <b>${esc(r.from)}</b> · "${esc(r.subject)}"${r.ask ? ` <span class="dim">- ${esc(r.ask)}</span>` : ""}</span>`
      + `<span class="pmbtns" style="margin-left:auto;display:inline-flex;gap:4px"><button type="button" class="ghost gbtn pmdraft" title="Your LLM writes the reply in your voice - you check it before anything is saved">✍ Draft the reply</button>`
      + `<button type="button" class="ghost gbtn pmopen" title="Open this email in the ✉ Mail docker">📂 Open in Mail</button><button type="button" class="ghost gbtn pmno" title="Leave it">✗ Not now</button></span>`
      + `<span class="pmbox" hidden style="flex-basis:100%;display:flex;flex-direction:column;gap:4px"><textarea class="pmtext" rows="6" aria-label="The reply - edit it before saving"></textarea>`
      + `<span style="display:flex;gap:4px;justify-content:flex-end"><span class="pmsay dim" style="font-size:11px;margin-right:auto"></span><button type="button" class="ghost gbtn pmsave" title="Into your mailbox's Drafts - send it from the Mail docker when you are happy">💾 Save to Drafts</button></span></span></div>`;
  }
  function mailCards(el, list, who, opt) {
    const box = el.querySelector(".ctext") || el;
    const wrap = root.document.createElement("div"); wrap.className = "pamails";
    wrap.innerHTML = list.map(mailCardHtml).join(""); box.appendChild(wrap);
    const decided = (line) => (opt && opt.onDecide ? opt.onDecide : (l) => tell(who, l))(line);
    wrap.querySelectorAll(".pamail").forEach((c) => {
      const r = list[+c.dataset.i], q = (k) => c.querySelector(k); if (r.done) return;
      const done = (t) => { r.done = t; const b = q(".pmbtns"); if (b) b.hidden = true; const x = q(".pmbox"); if (x) x.hidden = true; c.insertAdjacentHTML("beforeend", `<span class="padone dim" style="flex-basis:100%;font-size:11px">${esc(t)}</span>`); };
      q(".pmno").onclick = () => { done("✗ not now"); decided(`(Tim left the email "${r.subject}" for now.)`); };
      q(".pmopen").onclick = async () => {
        const M = root.H3Mail; if (!M) { q(".pmsay").textContent = "the ✉ Mail docker is not loaded"; return; }
        try { if (typeof root.toggleDockGone === "function") { const d = root.document.getElementById("maildock"); if (d && d.classList.contains("dockgone")) root.toggleDockGone("maildock", null); }
          if (M.S.acc !== r.acc && M.accountsChanged) await M.accountsChanged(r.acc); else await M.openFolder("INBOX", true);
          await M.select(r.uid); } catch (e) { /* the docker shows its own error */ }
      };
      q(".pmdraft").onclick = async () => {
        const b = q(".pmdraft"); b.disabled = true; b.textContent = "✍ drafting…";
        try {
          const go = () => api(`/api/mail/${encodeURIComponent(r.acc)}/ai/reply`, { folder: "INBOX", uid: r.uid, ask: r.ask || "" });
          const j = root.H3Busy && root.H3Busy.task ? await root.H3Busy.task("✍ drafting the reply", go) : await go();
          q(".pmbox").hidden = false; q(".pmtext").value = j.body || ""; q(".pmsay").textContent = "check it - nothing is saved or sent yet"; b.textContent = "✍ Draft again";
        } catch (e) { q(".pmbox").hidden = false; q(".pmsay").textContent = "⚠ " + e.message; b.textContent = "✍ Draft the reply"; }
        b.disabled = false;
      };
      q(".pmsave").onclick = async () => {
        const text = q(".pmtext").value.trim(); if (!text) { q(".pmsay").textContent = "⚠ nothing to save"; return; }
        try {
          await api(`/api/mail/${encodeURIComponent(r.acc)}/draft`, { to: r.email || r.from, inReplyTo: r.messageId || undefined, subject: /^re:/i.test(r.subject) ? r.subject : "Re: " + r.subject, text });
          done("💾 in your Drafts - send it from the ✉ Mail docker"); decided(`(Tim saved a reply to "${r.subject}" in Drafts - not sent yet.)`);
        } catch (e) { q(".pmsay").textContent = "⚠ " + e.message; }
      };
    });
    return wrap;
  }
  async function ensure() {
    const r = await api("/api/assistant/ensure", {});
    if (root.H3Talk) { if (root.H3Talk.fillChars) await root.H3Talk.fillChars(); root.H3Talk.talkWith(r.name); }
    return r;
  }
  root.H3Assistant = Object.assign({ cards, mailCards, ensure }, pure);
})(typeof window !== "undefined" ? window : globalThis);
