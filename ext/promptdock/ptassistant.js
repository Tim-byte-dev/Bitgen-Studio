/* ext/promptdock/ptassistant.js — 3.382.0: 🗂 THE ASSISTANT'S EVENT CARDS (window.H3Assistant). Tim (14 Dec, verbatim): "it can suggest an event
 * and time and i can agree, say make it another time (make it tuesday at 3pm the is be the first tuesday coming) or don't worry about it".
 * The Assistant character (lib/assistantCal.js - it sees the next 7 days of the 📅 Calendar in its talk) writes SUGGEST lines; they come
 * back as suggestions and show under its answer as cards:
 *   ✓ Agree            -> the event goes into "My calendar" (POST /api/calendar/event) and the 📅 docker refreshes
 *   ✎ Another time     -> a box for words ("tuesday at 3pm" = the coming Tuesday - POST /api/calendar/parse says it back), then ✓
 *   ✗ Don't worry about it -> nothing is added
 * What you decide is told to the Assistant in the talk (its next turn knows), never sent anywhere else.
 *   ensure() -> makes the Assistant character (POST /api/assistant/ensure) and opens the talk with it (H3Talk.talkWith)
 * 3.527.0: changeCards = an event already there moved / taken out; ⏰ the reminder and ⚠ a clash on the card; one press = one event; a draft is kept.
 * Pure (Node: scripts/test-assistant382.js): cardHtml(s, i), changeHtml(c, i), ringHtml(s); 3.388.0 SAY, niceWhen(start, said, now), sayLine(kind, title, when, o) - her words after a decision.
 */
(function (root) {
  "use strict";
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  // (display is set in the page, not here: an inline display beats `hidden`, so the box was open on every card - 3.527.0)
  const MOVEBOX = `<span class="pamovebox" hidden style="flex-basis:100%;gap:4px;align-items:center"><input type="text" class="pawords" placeholder="when, in words: tuesday at 3pm" style="flex:1" aria-label="Another time, in words"><span class="pasaid dim" style="font-size:11px"></span><button type="button" class="ghost gbtn pamok" disabled>✓ That time</button></span>`;
  function cardHtml(s, i) {
    const bad = !!s.error;
    if (s.done) return `<div class="pacard" data-i="${i}" style="margin:6px 0 2px;padding:6px 8px;border:1px solid var(--line,#3a342a);border-radius:8px;opacity:.85">📅 <b class="patitle">${esc(s.title)}</b> · <span class="padone dim" style="font-size:11px">${esc(s.done)}</span></div>`;   // 3.383.0: decided (kept when the chat repaints)
    return `<div class="pacard" data-i="${i}" style="margin:6px 0 2px;padding:6px 8px;border:1px solid var(--tiger,#f59e2c);border-radius:8px;display:flex;flex-wrap:wrap;gap:6px;align-items:center">`
      + `<span>📅 <b class="patitle">${esc(s.title)}</b> · <span class="pawhen">${esc(bad ? s.when : s.said)}</span>${bad ? ` <span class="dim">(${esc(s.error)})</span>` : ""}`
      + `${!bad && s.clash ? ` <span class="paclash" style="color:#ffb86b">⚠ same time as ${esc(s.clash)}</span>` : ""}${ringHtml(s)}</span>`   // 3.527.0
      + `<span class="pabtns" style="margin-left:auto;display:inline-flex;gap:4px">`
      + `<button type="button" class="ghost gbtn paok"${bad ? " disabled" : ""} title="Put it in your calendar">✓ Agree</button>`
      + `<button type="button" class="ghost gbtn pamove" title="Another time - in words: tuesday at 3pm">✎ Another time</button>`
      + `<button type="button" class="ghost gbtn pano" title="Leave it out">✗ Don't worry about it</button></span>`
      + MOVEBOX
      + `<span class="paerr dim" style="flex-basis:100%;font-size:11px" hidden></span></div>`;
  }
  /** 3.527.0 ⏰ the event's reminder, on the card (an event she added never rang before); nothing for a whole day */
  const RINGS = [["", "no reminder"], [0, "at the start"], [5, "5 min before"], [10, "10 min before"], [15, "15 min before"], [30, "30 min before"], [60, "1 h before"], [120, "2 h before"], [1440, "1 day before"]];
  function ringHtml(s) {
    if (!s || s.allDay || s.error || s.remind === undefined) return "";
    const v = s.remind == null ? "" : +s.remind, L = RINGS.some((r) => r[0] === v) ? RINGS : RINGS.concat([[v, v + " min before"]]);
    return ` <label class="paringl" title="Remind me - said while bitGen is open" style="font-size:11px;white-space:nowrap">⏰ <select class="paring" aria-label="Remind me" style="font-size:11px;padding:0 2px;max-width:120px">${L.map((r) => `<option value="${r[0]}"${r[0] === v ? " selected" : ""}>${r[1]}</option>`).join("")}</select></label>`;
  }
  /** 3.527.0 📅 an event that is in the calendar ALREADY, moved or taken out (lib/assistantDiary.js) - ✓ does it, ✗ leaves it */
  function changeHtml(c, i) {
    const cancel = c.act === "cancel", bad = !cancel && !!c.error;
    if (c.done) return `<div class="pachg" data-i="${i}" style="margin:6px 0 2px;padding:6px 8px;border:1px solid var(--line,#3a342a);border-radius:8px;opacity:.85">📅 <b class="patitle">${esc(c.title)}</b> · <span class="padone dim" style="font-size:11px">${esc(c.done)}</span></div>`;
    return `<div class="pachg" data-i="${i}" style="margin:6px 0 2px;padding:6px 8px;border:1px solid var(--tiger,#f59e2c);border-radius:8px;display:flex;flex-wrap:wrap;gap:6px;align-items:center">`
      + `<span>📅 ${cancel ? "Take out" : "Move"} <b class="patitle">${esc(c.title)}</b> · <span class="pawas"${cancel ? "" : ' style="text-decoration:line-through;opacity:.7"'}>${esc(c.was)}</span>`
      + (cancel ? "" : ` → <span class="pawhen">${esc(bad ? "?" : c.said)}</span>${bad ? ` <span class="dim">(${esc(c.error)})</span>` : ""}${!bad && c.clash ? ` <span class="paclash" style="color:#ffb86b">⚠ same time as ${esc(c.clash)}</span>` : ""}`)
      + `${c.repeat ? ` <span class="dim" style="font-size:11px">(only this time - the others stay)</span>` : ""}</span>`
      + `<span class="pabtns" style="margin-left:auto;display:inline-flex;gap:4px"><button type="button" class="ghost gbtn paok"${bad ? " disabled" : ""} title="${cancel ? "Take it out of your calendar" : "Move it in your calendar"}">✓ ${cancel ? "Take it out" : "Move it"}</button>`
      + (cancel ? "" : `<button type="button" class="ghost gbtn pamove" title="Another time - in words: friday at 10">✎ Another time</button>`) + `<button type="button" class="ghost gbtn pano" title="Nothing changes">✗ Leave it</button></span>`
      + (cancel ? "" : MOVEBOX) + `<span class="paerr dim" style="flex-basis:100%;font-size:11px" hidden></span></div>`;
  }
  /** what the Assistant is told about Tim's decision (its next turn reads it) */
  /* 3.388.0 (Tim: "instead of (Tim agreed: "Regenerate bitgen-studio GitHub token" is in the calendar for Wed 16 Dec, 10:00 am - 10:30
   * am.), say something like, no worries tim, i've added "named item" to your calendar for this "date and time" or done added "named item
   * to your calendar for "this date and time" make it random so it doesn't sound like a programmed response"): what the assistant SAYS
   * after a card is decided - one of several lines, picked at random (never the same twice in a row), in her words. It is her turn in
   * the talk (shown, and remembered: it names the item and the time, so her next answer knows). */
  const SAY = {
    ok: ['No worries, {tim}, I\'ve added "{t}" to your calendar for {w}.', 'Done - "{t}" is in your calendar for {w}.', 'All sorted. "{t}" is booked in for {w}.',
      'Easy. I\'ve popped "{t}" in for {w}.', 'Righto, "{t}" is in the diary for {w}.', 'Too easy, {tim} - "{t}" is on for {w}.', 'Done. You\'ve got "{t}" {w}.'],
    move: ['No worries, I\'ve moved "{t}" to {w}.', 'Done - "{t}" is now {w}.', 'Sorted, "{t}" is in for {w} instead.', 'Righto, I\'ve shifted "{t}" to {w}.', 'Easy - "{t}" moves to {w}.'],
    no: ['No worries, I\'ll leave "{t}" off.', 'Fair enough - "{t}" can wait.', 'All good, I won\'t add "{t}".', 'Okay, scrapping "{t}" for now.', 'Righto, "{t}" stays off the calendar.'],
    draft: ['Done - your reply to "{t}" is sitting in Drafts. Send it when you\'re happy.', 'Saved your reply to "{t}" in Drafts, {tim} - over to you to hit send.',
      'Your reply to "{t}" is in Drafts, ready when you are.', 'Righto, the reply to "{t}" is in Drafts - give it a once-over and send it.'],
    sent: ['Sent - your reply to "{t}" is on its way.', 'Done, the reply to "{t}" has gone.', 'Off it goes - "{t}" is answered.', 'Righto, your reply to "{t}" is sent.'],   // 3.389.0: sent from the phone
    // 3.527.0: an event that was in the calendar already - taken out / left as it is (moved = "move" above)
    cancel: ['Done - "{t}" is out of your calendar.', 'No worries, {tim}, I\'ve taken "{t}" out.', 'Righto, "{t}" is off.', 'All sorted - "{t}" is gone from the calendar.'],
    keep: ['No worries, "{t}" stays as it is.', 'Righto, I\'ll leave "{t}" where it is.', 'Okay - "{t}" stays put.', 'All good, "{t}" hasn\'t changed.'],
    mailno: ['No worries, I\'ll leave "{t}" for now.', 'Righto, "{t}" can wait.', 'Okay, parking "{t}" for later.', 'All good - "{t}" can sit for a bit.'],
  };
  const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  /** "2026-12-16T10:00" + its card's "Wed 16 Dec, 10:00 am - 10:30 am" -> "tomorrow at 10:00 am" / "today at 3:00 pm" / "Fri 18 Dec at
   *  9:30 am" / "Fri 18 Dec" (all day) - pure */
  function niceWhen(start, said, now0) {
    const now = now0 instanceof Date ? now0 : new Date(now0 || Date.now()), m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(String(start || ""));
    if (!m) return String(said || "").replace(/^(\w{3} \d{1,2} \w{3}), /, "$1 at ").replace(/ - \d{1,2}:\d{2} ?[ap]m$/i, "") || "then";
    const d = new Date(+m[1], +m[2] - 1, +m[3]), days = Math.round((d - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
    const day = days === 0 ? "today" : days === 1 ? "tomorrow" : `${DAYS[d.getDay()]} ${d.getDate()} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getMonth()]}`;
    if (m[4] == null) return day;   // all day
    const h = +m[4], mi = m[5];
    return `${day} at ${h % 12 || 12}:${mi} ${h < 12 ? "am" : "pm"}`;
  }
  const lastPick = {};
  /** what she says - kind ok / move / no / draft / mailno; o.rnd (0..1) and o.last (the index used last time) for tests - pure */
  function sayLine(kind, title, when, o) {
    const x = o || {}, L = SAY[kind] || SAY.ok;
    let i = Math.floor((x.rnd == null ? Math.random() : x.rnd) * L.length) % L.length;
    const last = x.last != null ? x.last : lastPick[kind];
    if (L.length > 1 && i === last) i = (i + 1) % L.length;
    lastPick[kind] = i;
    return L[i].replace(/\{tim\}/g, x.tim || "Tim").replace(/\{t\}/g, String(title || "it")).replace(/\{w\}/g, String(when || "then"));
  }
  /** 3.393.0 🌐 where an answer came from - "🌐 [1] Title · [2] Title", each a link that opens in your browser (pure) */
  function sourcesHtml(list) {
    const e = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    const L = (list || []).filter((x) => x && /^https?:\/\//i.test(String(x.url || "")));
    if (!L.length) return "";
    return `<div class="pasrc" title="Where this came from - opens in your browser" style="margin:5px 0 1px;font-size:11px;opacity:.9;white-space:normal">🌐 ` + L.map((x) => `<a href="${e(x.url)}" target="_blank" rel="noopener" data-src="${e(x.n)}" style="color:var(--tiger,#f59e2c);text-decoration:none">[${e(x.n)}] ${e(String(x.title || x.url).slice(0, 70))}</a>`).join(" · ") + `</div>`;
  }
  /** 3.395.0 🗺 a route's "Open in Google Maps" buttons (Google Maps URLs - open in your browser / the Maps app) (pure) */
  function mapsHtml(list) {
    const e = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    const L = (list || []).filter((x) => x && /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&/.test(String(x.url || "")));
    if (!L.length) return "";
    return `<div class="pamaps" style="margin:5px 0 1px;display:flex;flex-wrap:wrap;gap:6px">` + L.map((x) => `<a href="${e(x.url)}" target="_blank" rel="noopener" title="${e(x.summary || "Open the route in Google Maps")}" style="font-size:11px;text-decoration:none;color:inherit;border:1px solid var(--tiger,#f59e2c);border-radius:12px;padding:2px 9px">🗺 ${e(String(x.label || "the route").slice(0, 60))}</a>`
      // 3.398.0: 📍 the route on bitGen's own map (static/phonedock.js H3PhoneDock.showRoute) - the line when Google's key gave one
      + `<button type="button" class="pamapon" data-pamap="${e(JSON.stringify({ label: x.label || "", summary: x.summary || "", url: x.url, poly: /^[\x21-\x7e]{0,20000}$/.test(String(x.poly || "")) ? x.poly || "" : "" }))}" title="Show it on bitGen's map (📱 Phone docker)" style="font-size:11px;border:1px solid var(--tiger,#f59e2c);border-radius:12px;padding:2px 9px;background:transparent;color:inherit;cursor:pointer">📍 On the map</button>`).join("") + `</div>`;
  }
  /** 3.399.0 📄 her report under her answer: open it (the project's pdf folder, GET /api/pdf/file/<name>) - only that route's links */
  function reportHtml(rep) {
    const e = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    if (!rep || !/^\/api\/pdf\/file\/[^/?#]+$/.test(String(rep.url || ""))) return "";
    return `<div class="pareport" style="margin:5px 0 1px"><a href="${e(rep.url)}" target="_blank" rel="noopener" data-pareport="${e(rep.url)}" title="${e(rep.file || "")} - in the project's pdf folder" style="font-size:11px;text-decoration:none;color:inherit;border:1px solid var(--tiger,#f59e2c);border-radius:12px;padding:2px 9px">📄 Open the report${rep.label ? " - " + e(rep.label) : ""}</a></div>`;
  }
  const pure = { cardHtml, changeHtml, ringHtml, SAY, niceWhen, sayLine, sourcesHtml, mapsHtml, reportHtml, mailCardHtml: (r, i) => mailCardHtml(r, i) };
  if (typeof module !== "undefined" && module.exports && !root.document) { module.exports = pure; return; }

  const api = async (u, body) => { const r = await root.fetch(u, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "HTTP " + r.status); return j; };
  function tell(who, line) {   // 3.388.0: what she says after a decision - her turn in the chat docker's talk (shown and remembered)
    try { const T = root.H3Talk && root.H3Talk.turns; if (T) { (T[who] = T[who] || []).push({ role: "assistant", content: line }); } } catch (e) { /* fine */ }
    try { if (typeof root.chatAdd === "function") { const el = root.H3ChatTabs && root.H3ChatTabs.addTo ? root.H3ChatTabs.addTo(who, "assistant", line) : root.chatAdd("assistant", line); const w = el && el.querySelector(".who"); if (w) w.textContent = (root.H3Talk && root.H3Talk.speaks ? root.H3Talk.speaks(who) : who); } } catch (e) { /* fine */ }   // 3.403.0: the name she goes by; 3.405.0: into her 🗂 tab (H3ChatTabs.addTo)
  }
  // 3.399.0: 📄 every decision also goes into her actions log (POST /api/assistant/log - lib/assistantLog.js) for her report
  // 3.527.0: + her words (line) into her memory - the next day she knows what Tim agreed to, not only what she suggested
  function logAct(who, kind, title, when, line, card) { try { root.fetch("/api/assistant/log", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: who, kind, title, when: when || "", line: line || "", id: (card && card.id) || "", done: (card && card.done) || "" }) }).catch(() => {}); } catch (e) { /* never in the way */ } }
  /** a decision said and kept: her line in the talk, the card marked wherever it is kept, her log */
  function said(who, opt, card, kind, title, when) {
    const line = sayLine(kind === "shift" ? "move" : kind, title, when);
    if (opt && opt.onDecide) opt.onDecide(line, card); else tell(who, line);
    logAct(who, kind, title, when, line, card);
  }
  const show = (el, on, disp) => { if (!el) return; el.hidden = !on; el.style.display = on ? disp || "" : "none"; };
  const refreshCal = () => { if (root.H3Calendar && root.H3Calendar.refresh) root.H3Calendar.refresh(); };
  /** ✎ Another time: words -> a time, said back; body(words) = what is asked of /api/calendar/parse; the answer to an OLDER text is dropped
   *  (3.527.0: "tuesday" could still arrive after "tuesday at 3pm" was typed, and ✓ took it). What is typed is kept on the card (s.words) */
  function moveBox(c, s, body, go) {
    const q = (k) => c.querySelector(k); let parsed = null, t = 0, seq = 0;
    const read = async () => {
      const words = q(".pawords").value.trim(), my = ++seq; if (!words) { q(".pasaid").textContent = ""; return null; }
      try { const r = await api("/api/calendar/parse", Object.assign({ now: Date.now() }, body(words))); if (my !== seq) return null;
        if (r.ok) { parsed = r; q(".pasaid").textContent = "✓ " + r.said + (r.past ? " (already gone)" : "") + (r.clash ? " ⚠ same time as " + r.clash : ""); q(".pamok").disabled = false; return r; }
        q(".pasaid").textContent = "⚠ " + r.error; } catch (e) { if (my === seq) q(".pasaid").textContent = "⚠ " + e.message; }
      return null;
    };
    const open = (on) => { show(q(".pamovebox"), on, "flex"); s.moving = on; };
    q(".pamove").onclick = () => { open(!s.moving); if (s.moving) q(".pawords").focus(); };
    q(".pawords").addEventListener("input", () => { root.clearTimeout(t); parsed = null; seq++; s.words = q(".pawords").value; q(".pamok").disabled = true; if (!s.words.trim()) { q(".pasaid").textContent = ""; return; } t = root.setTimeout(read, 300); });
    q(".pawords").addEventListener("keydown", async (e) => { if (e.key === "Escape") { e.stopPropagation(); open(false); return; } if (e.key !== "Enter") return; e.preventDefault(); root.clearTimeout(t); const r = parsed || await read(); if (r) go(r); });
    q(".pamok").onclick = () => { if (parsed) go(parsed); };
    open(!!s.moving); if (s.words) { q(".pawords").value = s.words; if (s.moving) read(); }
  }
  /** one press, one thing done: the buttons are off while it works; an error is said and the card stays to try again (3.527.0: a double click
   *  put the event in twice, an error closed the card for good) */
  const BUSY = new WeakSet();   // (not on the card: a card is kept with the talk)
  function once(c, s, run, who, done) {
    return async (...a) => {
      if (s.done || BUSY.has(s)) return; BUSY.add(s); const B = [...c.querySelectorAll("button")], was = B.map((b) => b.disabled); B.forEach((b) => { b.disabled = true; });
      const er = c.querySelector(".paerr"); show(er, false);
      try {
        let was2 = ""; if (who && s.id) { try { was2 = (await api("/api/assistant/card", { name: who, id: s.id })).done || ""; } catch (e) { was2 = ""; } }
        if (was2) done(was2 + " (already)"); else await run(...a);   // decided on the phone meanwhile: not done twice
      } catch (e) { if (er) { er.textContent = "⚠ " + (e.message || e) + " - nothing was changed, try again"; show(er, true); } }
      BUSY.delete(s); if (!s.done) B.forEach((b, i) => { b.disabled = was[i]; });
    };
  }
  /** the message a card belongs to keeps it (ext/chatdock/chattabs.js saves it with the tab: the cards are there after a reload - 3.527.0) */
  function keepOn(el, k, list) { if (el && el.classList && el.classList.contains("cm")) { el._x = Object.assign({}, el._x || {}, { [k]: list }); saveTabs(); } }
  function saveTabs() { try { const T = root.H3ChatTabs; if (T && T.save) root.setTimeout(() => T.save(), 0); } catch (e) { /* fine */ } }
  /** a kept message painted again: its cards, sources, route, report */
  function restore(el, x, who) {
    if (!el || !x) return; el._x = x;
    if (x.cards) cards(el, x.cards, who); if (x.changes) changeCards(el, x.changes, who); if (x.mail) mailCards(el, x.mail, who);
    if (x.sources) sources(el, x.sources); if (x.opened) opened(el, x.opened); if (x.maps) maps(el, x.maps); if (x.report) report(el, x.report);
  }
  function cards(el, list, who, opt) {   // opt.onDecide(line, card): where the decision goes (the quick prompt's talk); else H3Talk's turns
    const box = el.querySelector(".ctext") || el;
    const wrap = root.document.createElement("div"); wrap.className = "pacards";
    wrap.innerHTML = list.map(cardHtml).join(""); box.appendChild(wrap); keepOn(el, "cards", list);
    wrap.querySelectorAll(".pacard").forEach((c) => {
      const s = list[+c.dataset.i], q = (k) => c.querySelector(k);
      if (s.done) return;
      const done = (t) => { s.done = t; c.outerHTML = cardHtml(s, c.dataset.i); };
      const add = once(c, s, async (ev, kind) => {
        const ring = ev.allDay ? [] : s.remind == null || s.remind === "" ? [] : [+s.remind], when = niceWhen(ev.start, ev.said) + (ev.repeat ? ", " + String(ev.said || "").split(" - ").pop() : "");
        await api("/api/calendar/event", { cal: "personal", event: { title: s.title, start: ev.start, end: ev.end, allDay: ev.allDay, repeat: ev.repeat || null, remind: ring } });
        done(`✓ in your calendar - ${ev.said}`); said(who, opt, s, kind, s.title, when); refreshCal();
      }, who, done);
      if (q(".paring")) q(".paring").onchange = () => { const v = q(".paring").value; s.remind = v === "" ? null : +v; };
      q(".paok").onclick = () => add(s, "ok");
      q(".pano").onclick = once(c, s, async () => { done("✗ not added"); said(who, opt, s, "no", s.title); }, who, done);
      moveBox(c, s, (words) => ({ text: words + (s.minutes && !/ for |\d ?(?:-|–|to) ?\d/i.test(words) ? ` for ${s.minutes} min` : ""), clash: true }), (r) => add(r, "move"));
    });
    return wrap;
  }
  /** 3.527.0 📅 her cards for an event that is there already: ✓ Move it / ✓ Take it out / ✎ Another time / ✗ Leave it */
  function changeCards(el, list, who, opt) {
    const box = el.querySelector(".ctext") || el;
    const wrap = root.document.createElement("div"); wrap.className = "pachgs";
    wrap.innerHTML = list.map(changeHtml).join(""); box.appendChild(wrap); keepOn(el, "changes", list);
    wrap.querySelectorAll(".pachg").forEach((c) => {
      const s = list[+c.dataset.i], q = (k) => c.querySelector(k); if (s.done) return;
      const done = (t) => { s.done = t; c.outerHTML = changeHtml(s, c.dataset.i); };
      const shift = once(c, s, async (ev) => { await api("/api/calendar/event/move", { uid: s.uid, occ: s.occ, start: ev.start, end: ev.end, allDay: ev.allDay }); done("✓ moved to " + ev.said); said(who, opt, s, "shift", s.title, niceWhen(ev.start, ev.said)); refreshCal(); }, who, done);
      q(".paok").onclick = s.act === "cancel" ? once(c, s, async () => { await api("/api/calendar/event/cancel", { uid: s.uid, occ: s.occ }); done("✓ taken out (was " + s.was + ")"); said(who, opt, s, "cancel", s.title, s.was); refreshCal(); }, who, done) : () => shift(s);
      q(".pano").onclick = once(c, s, async () => { done("✗ left as it is"); said(who, opt, s, "keep", s.title); }, who, done);
      if (q(".pamove")) moveBox(c, s, (words) => ({ text: words, event: { uid: s.uid, occ: s.occ } }), (r) => shift(r));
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
      + `<span class="pmbox" hidden style="flex-basis:100%;flex-direction:column;gap:4px"><textarea class="pmtext" rows="6" aria-label="The reply - edit it before saving"></textarea>`
      + `<span style="display:flex;gap:4px;justify-content:flex-end"><span class="pmsay dim" style="font-size:11px;margin-right:auto"></span><button type="button" class="ghost gbtn pmsave" title="Into your mailbox's Drafts - send it from the Mail docker when you are happy">💾 Save to Drafts</button></span></span></div>`;
  }
  function mailCards(el, list, who, opt) {
    const box = el.querySelector(".ctext") || el;
    const wrap = root.document.createElement("div"); wrap.className = "pamails";
    wrap.innerHTML = list.map(mailCardHtml).join(""); box.appendChild(wrap); keepOn(el, "mail", list);
    // 3.527.0: the draft (and Tim's edits to it) stays on the card - deciding another card, or her next answer, painted the talk again and lost it
    wrap.querySelectorAll(".pamail").forEach((c) => {
      const r = list[+c.dataset.i], q = (k) => c.querySelector(k); if (r.done) return;
      const done = (t) => { r.done = t; c.outerHTML = mailCardHtml(r, c.dataset.i); };
      const box = (on) => show(q(".pmbox"), on, "flex");
      box(r.draft != null); if (r.draft != null) { q(".pmtext").value = r.draft; q(".pmsay").textContent = "check it - nothing is saved or sent yet"; q(".pmdraft").textContent = "✍ Draft again"; }
      q(".pmtext").addEventListener("input", () => { r.draft = q(".pmtext").value; });
      q(".pmno").onclick = () => { if (r.done) return; done("✗ not now"); said(who, opt, r, "mailno", r.subject); };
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
          r.draft = j.body || ""; box(true); q(".pmtext").value = r.draft; q(".pmsay").textContent = "check it - nothing is saved or sent yet"; b.textContent = "✍ Draft again";
        } catch (e) { box(true); q(".pmsay").textContent = "⚠ " + e.message; b.textContent = "✍ Draft the reply"; }
        b.disabled = false;
      };
      q(".pmsave").onclick = async () => {
        const text = q(".pmtext").value.trim(); if (!text) { q(".pmsay").textContent = "⚠ nothing to save"; return; }
        if (r.done || BUSY.has(r)) return; BUSY.add(r); q(".pmsave").disabled = true;
        try {
          await api(`/api/mail/${encodeURIComponent(r.acc)}/draft`, { to: r.email || r.from, inReplyTo: r.messageId || undefined, references: r.messageId ? [r.messageId] : undefined, subject: /^re:/i.test(r.subject) ? r.subject : "Re: " + r.subject, text });
          done("💾 in your Drafts - send it from the ✉ Mail docker"); said(who, opt, r, "draft", r.subject);
        } catch (e) { q(".pmsay").textContent = "⚠ " + e.message; q(".pmsave").disabled = false; }
        BUSY.delete(r);
      };
    });
    return wrap;
  }
  async function ensure() {
    const r = await api("/api/assistant/ensure", {});
    if (root.H3Talk) { if (root.H3Talk.fillChars) await root.H3Talk.fillChars(); root.H3Talk.talkWith(r.name); }
    return r;
  }
  /** 3.393.0 🌐 the sources under an answer's bubble (once) */
  /** 3.459.0 📎 the emails she opened for the answer and what was read in each (pure) - a PDF opens in bitGen's viewer, another file in the browser */
  function openedHtml(list) {
    const e = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    const L = (list || []).filter((m) => m && m.acc && m.uid);
    if (!L.length) return "";
    const how = { pdf: "read", "pdf-scan": "read (a scan)", picture: "looked at", text: "read", skipped: "not read" };
    return `<div class="paopened" title="The emails bitGen opened for this answer - and what it read in each" style="margin:5px 0 1px;font-size:11px;opacity:.92;white-space:normal">` + L.map((m) => {
      const atts = (m.attachments || []).map((a) => { const u = `/api/mail/${encodeURIComponent(m.acc)}/attachment?folder=INBOX&uid=${encodeURIComponent(m.uid)}&i=${encodeURIComponent(a.i)}&view=1`;
        return `<a href="${e(u)}" data-paatt="${e(JSON.stringify({ url: u, name: a.name, pdf: /pdf/i.test(a.type || "") || /\.pdf$/i.test(a.name || "") }))}" target="_blank" rel="noopener" title="${e(a.note || "")}" style="color:var(--tiger,#f59e2c);text-decoration:none">📄 ${e(String(a.name || "attachment").slice(0, 60))}</a> <span style="opacity:.7">(${e(how[a.how] || a.how || "")})</span>`; }).join(" · ");
      return `<div>📎 opened “${e(String(m.subject || "").slice(0, 80))}” <span style="opacity:.7">from ${e(String(m.from || "").replace(/\s*<[^>]*>/, "").slice(0, 40))}</span>${atts ? " - " + atts : " - no attachments"}</div>`;
    }).join("") + `</div>`;
  }
  function opened(el, list) { if (!el || el.querySelector(".paopened")) return; const h = openedHtml(list); if (h) el.insertAdjacentHTML("beforeend", h); if (h) keepOn(el, "opened", list); }
  // a PDF attachment opens in bitGen's own viewer (static/pdfviewer.js)
  root.document.addEventListener("click", (ev) => { const a = ev.target.closest && ev.target.closest("[data-paatt]"); if (!a || !root.H3PdfView) return; let d = {}; try { d = JSON.parse(a.dataset.paatt); } catch (er) { return; } if (!d.pdf) return; ev.preventDefault(); root.H3PdfView.open(d.url, d.name); });
  function sources(el, list) { if (!el || el.querySelector(".pasrc")) return; const h = sourcesHtml(list); if (h) el.insertAdjacentHTML("beforeend", h); if (h) keepOn(el, "sources", list); }
  /** 3.395.0 🗺 the route buttons under an answer (once) */
  function maps(el, list) { if (!el || el.querySelector(".pamaps")) return; const h = mapsHtml(list); if (h) el.insertAdjacentHTML("beforeend", h); if (h) keepOn(el, "maps", list); }
  // 3.398.0: 📍 On the map - wherever her route buttons are shown
  root.document.addEventListener("click", (ev) => { const b = ev.target.closest && ev.target.closest("[data-pamap]"); if (!b || !root.H3PhoneDock) return; ev.preventDefault(); try { root.H3PhoneDock.showRoute(JSON.parse(b.dataset.pamap)); } catch (er) { /* a bad button */ } });
  /** 3.399.0 📄 the report link under her answer (once); openReport(rep) opens it - the browser's / the app window's PDF viewer */
  function report(el, rep) { if (!el || el.querySelector(".pareport")) return; const h = reportHtml(rep); if (h) el.insertAdjacentHTML("beforeend", h); if (h) keepOn(el, "report", rep); }
  function openReport(rep) { if (reportHtml(rep)) { try { root.open(rep.url, "_blank"); } catch (e) { /* the link is there */ } } }
  root.H3Assistant = Object.assign({ cards, changeCards, mailCards, restore, ensure, sources, opened, maps, report, openReport }, pure, { openedHtml });
})(typeof window !== "undefined" ? window : globalThis);
