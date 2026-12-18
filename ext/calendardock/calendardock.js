/* ext/calendardock/calendardock.js — 3.381.0: 📅 BITGEN'S OWN CALENDAR (window.H3Calendar). Tim (14 Dec, verbatim): "we need to create a
 * calendar inside bitgen" / "for the calendar we will build one for bitgen not worry about outlook" (claude/PROPOSAL-ASSISTANT.md step 1).
 *  - Day / Week / Month (◀ Today ▶, Page Up / Down), your calendars as chips (click = show / hide, right-click = rename, colour, remove),
 *    ＋ 📅 another calendar.
 *  - ＋ New event (or a click on an empty hour / a double-click on a day): Title, When IN WORDS ("tuesday at 3pm" = the coming Tuesday,
 *    "tomorrow 9:30 for 2 hours", "20 dec all day" - POST /api/calendar/parse fills Starts / Ends), all day, Repeats (day / week (on
 *    which days) / month / year, every N, until), Remind me, Calendar, tentative (a suggestion not agreed yet - dashed), Where, Notes.
 *    A click on an event opens it; 🗑 This one (a repeating event's single time) / 🗑 Delete.
 *  - ⏰ Reminders: every 30 s while bitGen is open (GET /api/calendar/due) - a card at the bottom right (+ a desktop notification
 *    when allowed); missed ones from up to a day back come once when bitGen opens.
 *  - ⬆ Import / ⬇ Export: plain .ics (Outlook, Google Calendar, phones).
 *  - window.H3Calendar = {refresh, newEvent(prefill), openEvent(occ), go(day, view), state} - for the 🗂 Assistant to come.
 * Pure (Node: scripts/test-calendar381.js): monthDays(day), rangeOf(view, day), layoutDay(occs, day), shift(view, day, n), titleOf(view, day).
 */
(function (root) {
  "use strict";
  const pad = (n) => String(n).padStart(2, "0");
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const D = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(String(s || "")); return m ? new Date(+m[1], +m[2] - 1, +m[3], m[4] ? +m[4] : 0, m[5] ? +m[5] : 0) : null; };
  const ds = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const dts = (d) => `${ds(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const addD = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return ds(d); };
  const monday = (s) => { const d = D(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return ds(d); };
  /** the 42 days of a month page (Monday first - an Australian week) */
  function monthDays(day) { const d = D(day); const first = ds(new Date(d.getFullYear(), d.getMonth(), 1)); const s = monday(first); return Array.from({ length: 42 }, (_, i) => addD(s, i)); }
  /** {from, to} (to = the day after) for a view */
  function rangeOf(view, day) {
    if (view === "day") return { from: day, to: addD(day, 1) };
    if (view === "week") { const s = monday(day); return { from: s, to: addD(s, 7) }; }
    const m = monthDays(day); return { from: m[0], to: addD(m[41], 1) };
  }
  function shift(view, day, n) {
    if (view === "day") return addD(day, n);
    if (view === "week") return addD(day, 7 * n);
    const d = D(day); return ds(new Date(d.getFullYear(), d.getMonth() + n, 1));
  }
  function titleOf(view, day) {
    const d = D(day);
    if (view === "day") return `${WD[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`;
    if (view === "week") { const a = D(monday(day)), b = D(addD(monday(day), 6)); return a.getMonth() === b.getMonth() ? `${a.getDate()} - ${b.getDate()} ${MON[b.getMonth()]} ${b.getFullYear()}` : `${a.getDate()} ${MON[a.getMonth()]} - ${b.getDate()} ${MON[b.getMonth()]} ${b.getFullYear()}`; }
    return `${["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][d.getMonth()]} ${d.getFullYear()}`;
  }
  /** the timed occurrences of one day as blocks: {o, top, height (minutes from midnight), col, cols} - side by side where they overlap */
  function layoutDay(occs, day) {
    const d0 = D(day), d1 = D(addD(day, 1));
    const L = (occs || []).filter((o) => !o.allDay && D(o.start) < d1 && D(o.end) > d0).map((o) => {
      const a = Math.max(0, (D(o.start) - d0) / 60000), b = Math.min(1440, (D(o.end) - d0) / 60000);
      return { o, top: a, height: Math.max(15, b - a), col: 0, cols: 1 };
    }).sort((x, y) => x.top - y.top || y.height - x.height);
    let group = [], end = -1;
    const close = () => { const n = Math.max(1, ...group.map((g) => g.col + 1)); group.forEach((g) => { g.cols = n; }); group = []; };
    for (const b of L) {
      if (b.top >= end && group.length) close();
      const used = new Set(group.filter((g) => g.top + g.height > b.top).map((g) => g.col));
      let c = 0; while (used.has(c)) c++;
      b.col = c; group.push(b); end = Math.max(end, b.top + b.height);
    }
    if (group.length) close();
    return L;
  }
  const pure = { monthDays, rangeOf, shift, titleOf, layoutDay, monday };
  if (typeof module !== "undefined" && module.exports && !root.document) { module.exports = pure; return; }

  const doc = root.document, $ = (id) => doc.getElementById(id);
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const KEY = "h3.calendar", LAST = "h3.calendar.lastDue";
  const st = (() => { try { return Object.assign({ view: "week", day: ds(new Date()), hidden: [], exp: "personal" }, JSON.parse(root.localStorage.getItem(KEY) || "{}")); } catch (e) { return { view: "week", day: ds(new Date()), hidden: [], exp: "personal" }; } })();
  st.day = ds(new Date());                       // opens on today
  let cals = [], occs = [], edit = null, busyLoad = false;
  const save = () => { try { root.localStorage.setItem(KEY, JSON.stringify({ view: st.view, hidden: st.hidden, exp: st.exp })); } catch (e) { /* fine */ } };
  const api = async (u, body) => { const r = await root.fetch(u, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "HTTP " + r.status); return j; };
  // 3.385.0: the app's own text box (askText, index.html) - the desktop app (Electron) has no window.prompt
  const ask = (title, label, value) => (typeof root.askText === "function" ? root.askText(title, label, value) : Promise.resolve(root.prompt ? root.prompt(label, value) : null));
  const busy = (w, f) => (root.H3Busy && root.H3Busy.task ? root.H3Busy.task(w, f) : f());
  const note = (t) => { const n = $("calNote"); if (n) n.textContent = t || ""; };
  const tm = (s) => { const d = D(s); const h = d.getHours(); return `${((h + 11) % 12) + 1}${d.getMinutes() ? ":" + pad(d.getMinutes()) : ""}${h < 12 ? "am" : "pm"}`; };
  const calOf = (id) => cals.find((c) => c.id === id) || { color: "#f59e2c", name: id };

  function paintCals() {
    const box = $("calCals"); if (!box) return;
    box.innerHTML = cals.map((c) => `<span class="calchip${st.hidden.includes(c.id) ? " off" : ""}" data-cal="${esc(c.id)}" title="${esc(c.name)} - ${c.count} event${c.count === 1 ? "" : "s"} (click: show / hide; right-click: rename, colour, remove)"><i style="background:${esc(c.color)}"></i>${esc(c.name)}</span>`).join("");
    const opts = cals.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("");
    const e = $("calExpCal"); if (e) { e.innerHTML = opts; e.value = cals.some((c) => c.id === st.exp) ? st.exp : (cals[0] || {}).id || ""; }
    const d = $("cvdCal"); if (d) d.innerHTML = opts;
  }
  async function loadCals() { try { cals = (await api("/api/calendar/cals")).cals || []; } catch (e) { cals = []; note("📅 " + e.message); } paintCals(); }
  // 3.456.0 (found by the core-paths check): a save and a move to another week each refresh - the OLDER answer could arrive last and paint
  // the week without the new event (nothing painted again). Only the newest refresh paints.
  let refreshSeq = 0;
  async function refresh() {
    const seq = ++refreshSeq;
    const r = rangeOf(st.view, st.day);
    $("calTitle").textContent = titleOf(st.view, st.day);
    doc.querySelectorAll("#calendardock .calseg button").forEach((b) => b.classList.toggle("on", b.dataset.view === st.view));
    const shown = cals.filter((c) => !st.hidden.includes(c.id)).map((c) => c.id);
    busyLoad = true;
    let got = [];
    try { got = shown.length ? (await api(`/api/calendar/events?from=${r.from}&to=${r.to}&cals=${encodeURIComponent(shown.join(","))}`)).events || [] : []; }
    catch (e) { got = []; if (seq === refreshSeq) note("📅 " + e.message); }
    if (seq !== refreshSeq) return;   // a newer refresh is on its way - it paints
    occs = got; busyLoad = false;
    paint();
  }
  const chip = (o, withTime) => `<span class="calev${o.status === "tentative" ? " tent" : ""}" data-uid="${esc(o.uid)}" data-occ="${esc(o.occ)}" data-cal="${esc(o.cal)}" style="--c:${esc(o.color)}" title="${esc(o.title)}${o.location ? " · " + esc(o.location) : ""}">${withTime && !o.allDay ? `<b>${tm(o.start)}</b> ` : ""}${o.repeat ? "↻ " : ""}${esc(o.title)}</span>`;
  function paint() {
    const V = $("calView"); if (!V) return;
    const today = ds(new Date());
    if (st.view === "month") {
      const days = monthDays(st.day), cur = D(st.day).getMonth();
      let h = '<div class="calmonth">' + ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((w) => `<div class="calwd">${w}</div>`).join("");
      for (const day of days) {
        const mine = occs.filter((o) => o.start.slice(0, 10) <= day && (o.allDay ? o.end > day : o.end.slice(0, 10) >= day && (o.end.slice(0, 10) > day || o.end.slice(11) !== "00:00" || o.start.slice(0, 10) === day)));
        h += `<div class="calcell${D(day).getMonth() !== cur ? " out" : ""}${day === today ? " today" : ""}" data-day="${day}"><span class="caldn" title="Open this day">${D(day).getDate()}</span>`
          + mine.slice(0, 4).map((o) => chip(o, true)).join("") + (mine.length > 4 ? `<div class="calmore" data-day="${day}">+${mine.length - 4} more</div>` : "") + "</div>";
      }
      V.innerHTML = h + "</div>";
      return;
    }
    const days = st.view === "day" ? [st.day] : Array.from({ length: 7 }, (_, i) => addD(monday(st.day), i));
    const cols = `46px repeat(${days.length}, minmax(0, 1fr))`;
    let h = `<div class="calweek" style="grid-template-columns:${cols}"><div class="calhead"></div>` + days.map((d) => `<div class="calhead${d === today ? " today" : ""}" data-day="${d}" title="Open this day">${WD[D(d).getDay()]} ${D(d).getDate()}</div>`).join("");
    h += '<div class="calallday dim" style="font-size:10px">all day</div>' + days.map((d) => `<div class="calallday" data-day="${d}">${occs.filter((o) => o.allDay && o.start <= d && o.end > d).map((o) => chip(o, false)).join("")}</div>`).join("");
    h += '<div class="calhrs">' + Array.from({ length: 24 }, (_, i) => `<div class="calhr">${((i + 11) % 12) + 1}${i < 12 ? "am" : "pm"}</div>`).join("") + "</div>";
    for (const d of days) {
      h += `<div class="calcol${d === today ? " today" : ""}" data-day="${d}">` + Array.from({ length: 24 }, (_, i) => `<div class="calslot" data-hour="${i}"></div>`).join("");
      for (const b of layoutDay(occs, d)) {
        const w = 100 / b.cols;
        h += `<div class="calblk${b.o.status === "tentative" ? " tent" : ""}" data-uid="${esc(b.o.uid)}" data-occ="${esc(b.o.occ)}" data-cal="${esc(b.o.cal)}" style="--c:${esc(b.o.color)};top:${(b.top / 60) * 40}px;height:${(b.height / 60) * 40 - 1}px;left:calc(${b.col * w}% + 1px);width:calc(${w}% - 3px)" title="${esc(b.o.title)} ${tm(b.o.start)} - ${tm(b.o.end)}${b.o.location ? " · " + esc(b.o.location) : ""}"><b>${tm(b.o.start)}</b> ${b.o.repeat ? "↻ " : ""}${esc(b.o.title)}${b.o.location ? `<br><span class="dim">${esc(b.o.location)}</span>` : ""}</div>`;
      }
      if (d === today) { const n = new Date(); h += `<div class="calnow" style="top:${((n.getHours() * 60 + n.getMinutes()) / 60) * 40}px"></div>`; }
      h += "</div>";
    }
    V.innerHTML = h + "</div>";
    if (V.dataset.scrolled !== st.view && V.clientHeight > 0) { V.scrollTop = 7 * 40; V.dataset.scrolled = st.view; }   // 7 am at the top (once the docker is visible)
  }

  // ---- the event box
  function setAllDay(on) {
    $("cvdAllDay").checked = on;
    $("cvdStart").hidden = on; $("cvdEnd").hidden = on; $("cvdStartD").hidden = !on; $("cvdEndD").hidden = !on;
  }
  function paintRepeat() {
    const f = $("cvdRepeat").value;
    $("cvdRepMore").hidden = !f; $("cvdDays").hidden = f !== "weekly";
    $("cvdUnit").textContent = { daily: "days", weekly: "weeks", monthly: "months", yearly: "years" }[f] || "";
  }
  function fill(e, cal) {
    $("cvdTitleH").textContent = edit && edit.uid ? "The event" : "New event";
    $("cvdTitle").value = e.title || ""; $("cvdWhen").value = ""; $("cvdWhenSaid").textContent = "";
    const allDay = !!e.allDay;
    setAllDay(allDay);
    if (allDay) { $("cvdStartD").value = e.start.slice(0, 10); $("cvdEndD").value = addD(e.end.slice(0, 10), -1); $("cvdStart").value = e.start.slice(0, 10) + "T09:00"; $("cvdEnd").value = e.start.slice(0, 10) + "T10:00"; }
    else { $("cvdStart").value = e.start; $("cvdEnd").value = e.end; $("cvdStartD").value = e.start.slice(0, 10); $("cvdEndD").value = e.end.slice(0, 10); }
    const r = e.repeat || {};
    $("cvdRepeat").value = r.freq || ""; $("cvdEvery").value = r.interval || 1; $("cvdUntil").value = r.until ? String(r.until).slice(0, 10) : "";
    const wd = r.byday && r.byday.length ? r.byday : [D(e.start).getDay()];
    doc.querySelectorAll("#cvdDays input").forEach((x) => { x.checked = wd.includes(+x.value); });
    paintRepeat();
    $("cvdRemind").value = e.remind && e.remind.length ? String(e.remind[0]) : "";
    $("cvdCal").value = cal || st.exp || (cals[0] || {}).id;
    $("cvdTent").checked = e.status === "tentative";
    $("cvdLoc").value = e.location || ""; $("cvdNotes").value = e.notes || ""; $("cvdMsg").textContent = "";
    $("cvdDel").hidden = !(edit && edit.uid); $("cvdDelOne").hidden = !(edit && edit.uid && e.repeat);
  }
  /** prefill = {title, start, end, allDay, ...} or nothing (the next whole hour today) */
  function newEvent(prefill) {
    const p = prefill || {}, n = new Date(); n.setMinutes(0, 0, 0); n.setHours(n.getHours() + 1);
    const start = p.start || dts(n), allDay = p.allDay === true || /^\d{4}-\d{2}-\d{2}$/.test(start);
    const end = p.end || (allDay ? addD(start.slice(0, 10), 1) : dts(new Date(D(start).getTime() + 3600000)));
    edit = { uid: null, cal: p.cal || null };
    fill(Object.assign({ title: "", remind: [] }, p, { start, end, allDay }), p.cal);
    const dlg = $("calDlg"); if (!dlg.open) dlg.showModal();
    $("cvdTitle").focus();
    return dlg;
  }
  async function openEvent(o) {
    let ev = o;
    try { const r = await api(`/api/calendar/events?from=${o.first ? o.first.slice(0, 10) : o.start.slice(0, 10)}&to=${addD((o.first || o.start).slice(0, 10), 1)}&cals=${encodeURIComponent(o.cal)}`); ev = (r.events || []).find((x) => x.uid === o.uid) || o; } catch (e) { /* the occurrence will do */ }
    edit = { uid: o.uid, cal: o.cal, occ: o.occ, first: ev.first || ev.start };
    fill(Object.assign({}, ev, { start: ev.first || ev.start, end: ev.first ? dtsOrDay(ev) : ev.end }), o.cal);
    const dlg = $("calDlg"); if (!dlg.open) dlg.showModal();
  }
  function dtsOrDay(ev) {   // the first occurrence's end (an occurrence of a repeat carries its own start / end)
    const len = D(ev.end) - D(ev.start), s = D(ev.first);
    return ev.allDay ? ds(new Date(s.getTime() + len)) : dts(new Date(s.getTime() + len));
  }
  function readBox() {
    const allDay = $("cvdAllDay").checked;
    const start = allDay ? $("cvdStartD").value : $("cvdStart").value, end = allDay ? ($("cvdEndD").value ? addD($("cvdEndD").value, 1) : "") : $("cvdEnd").value;
    const f = $("cvdRepeat").value;
    return {
      uid: edit && edit.uid ? edit.uid : undefined, title: $("cvdTitle").value.trim(), start, end, allDay,
      repeat: f ? { freq: f, interval: +$("cvdEvery").value || 1, until: $("cvdUntil").value || null, byday: f === "weekly" ? [...doc.querySelectorAll("#cvdDays input:checked")].map((x) => +x.value) : null } : null,
      remind: $("cvdRemind").value === "" ? [] : [+$("cvdRemind").value], status: $("cvdTent").checked ? "tentative" : "confirmed",
      location: $("cvdLoc").value.trim(), notes: $("cvdNotes").value,
    };
  }
  async function saveBox() {
    const e = readBox();
    if (!e.title) { $("cvdMsg").textContent = "⚠ give it a title"; return false; }
    if (!e.start) { $("cvdMsg").textContent = "⚠ when does it start?"; return false; }
    if (e.end && D(e.end) <= D(e.start)) { $("cvdMsg").textContent = "⚠ it ends before it starts"; return false; }
    try {
      await busy("📅 saving the event", () => api("/api/calendar/event", { cal: $("cvdCal").value, event: e }));
      $("calDlg").close(); await loadCals(); await refresh(); note(`📅 saved "${e.title}"`); return true;
    } catch (er) { $("cvdMsg").textContent = "⚠ " + er.message; return false; }
  }
  async function delBox(one) {
    if (!edit || !edit.uid) return;
    try {
      await api("/api/calendar/event/delete", { cal: edit.cal, uid: edit.uid, occ: one ? edit.occ : null });
      $("calDlg").close(); await loadCals(); await refresh(); note(one ? "📅 that time is off - the others stay" : "📅 deleted");
    } catch (er) { $("cvdMsg").textContent = "⚠ " + er.message; }
  }
  let whenT = 0;
  function whenTyped() {
    root.clearTimeout(whenT);
    const t = $("cvdWhen").value.trim(); if (!t) { $("cvdWhenSaid").textContent = ""; return; }
    whenT = root.setTimeout(async () => {
      try {
        const r = await api("/api/calendar/parse", { text: t, now: Date.now() });
        if (!r.ok) { $("cvdWhenSaid").textContent = "⚠ " + r.error; return; }
        setAllDay(r.allDay);
        if (r.allDay) { $("cvdStartD").value = r.start; $("cvdEndD").value = addD(r.end, -1); } else { $("cvdStart").value = r.start; $("cvdEnd").value = r.end; }
        $("cvdWhenSaid").textContent = "✓ " + r.said;
        if ($("cvdRepeat").value === "weekly") doc.querySelectorAll("#cvdDays input").forEach((x) => { x.checked = +x.value === D(r.start).getDay(); });
      } catch (e) { $("cvdWhenSaid").textContent = "⚠ " + e.message; }
    }, 350);
  }

  // ---- ⏰ reminders
  function toast(html) {
    let box = $("calToast"); if (!box) { box = doc.createElement("div"); box.id = "calToast"; doc.body.appendChild(box); }
    const el = doc.createElement("div"); el.innerHTML = html + ' <button class="ghost" type="button" style="float:right;padding:0 6px" aria-label="Close">✕</button>';
    el.querySelector("button").onclick = () => el.remove();
    box.appendChild(el); root.setTimeout(() => el.remove(), 5 * 60000);
    return el;
  }
  let asst = null;   // 3.384.0: 🗂 the assistant ({name, speaksAs}) says the reminder in its own voice (🔊 H3CharVoice)
  async function assistant() { if (asst) return asst; try { const j = await api("/api/assistant"); if (j.name) asst = j; } catch (e) { /* none */ } return asst; }
  async function checkDue() {
    const now = Date.now();
    let last = +root.localStorage.getItem(LAST) || now - 60000;
    if (last > now) last = now - 60000;
    try {
      const r = await api(`/api/calendar/due?from=${last}&to=${now}`);
      root.localStorage.setItem(LAST, String(now));
      for (const d of r.due || []) {
        const left = Math.round((D(d.start) - Date.now()) / 60000);   // what is left NOW (a missed reminder comes late)
        const when = d.allDay ? (d.start === ds(new Date()) ? "today" : D(d.start).toDateString()) : left <= 0 ? `at ${tm(d.start)} - now` : `at ${tm(d.start)} (in ${left >= 1440 ? Math.round(left / 1440) + " day" + (left >= 2880 ? "s" : "") : left >= 90 ? Math.round(left / 60) + " h" : left + " min"})`;
        const el = toast(`⏰ <b>${esc(d.title)}</b> ${esc(when)}${d.location ? ` · ${esc(d.location)}` : ""}<br><span class="dim" style="font-size:11px">${esc(d.calName || "")}</span>`);
        el.dataset.uid = d.uid;
        const a = root.H3CharVoice ? await assistant() : null;
        if (a) root.H3CharVoice.say(a.name, `Tim, ${d.title} ${when}${d.location ? ", at " + d.location : ""}.`);
        try { if (root.Notification && root.Notification.permission === "granted") new root.Notification("⏰ " + d.title, { body: when + (d.location ? " · " + d.location : "") }); } catch (e) { /* no notifications */ }
      }
      return r.due || [];
    } catch (e) { return []; }
  }

  function wire() {
    const V = $("calView"); if (!V || V.dataset.wired) return; V.dataset.wired = "1";
    $("calPrev").onclick = () => { st.day = shift(st.view, st.day, -1); refresh(); };
    $("calNext").onclick = () => { st.day = shift(st.view, st.day, 1); refresh(); };
    $("calToday").onclick = () => { st.day = ds(new Date()); refresh(); };
    doc.querySelectorAll("#calendardock .calseg button").forEach((b) => { b.onclick = () => { st.view = b.dataset.view; save(); refresh(); }; });
    $("calNew").onclick = () => newEvent(st.view === "day" ? { start: st.day + "T" + pad(Math.max(9, new Date().getHours() + 1) % 24) + ":00" } : null);
    V.addEventListener("keydown", (ev) => { if (ev.key === "PageUp") { ev.preventDefault(); $("calPrev").click(); } else if (ev.key === "PageDown") { ev.preventDefault(); $("calNext").click(); } });
    V.addEventListener("click", (ev) => {
      const e = ev.target.closest(".calev, .calblk");
      if (e) { const o = occs.find((x) => x.uid === e.dataset.uid && x.occ === e.dataset.occ) || { uid: e.dataset.uid, occ: e.dataset.occ, cal: e.dataset.cal }; openEvent(o); return; }
      const dn = ev.target.closest(".caldn, .calmore, .calhead[data-day]");
      if (dn) { st.day = dn.dataset.day || dn.closest("[data-day]").dataset.day; st.view = "day"; save(); refresh(); return; }
      const slot = ev.target.closest(".calslot");
      if (slot) { const day = slot.closest(".calcol").dataset.day; newEvent({ start: `${day}T${pad(+slot.dataset.hour)}:00` }); return; }
      const ad = ev.target.closest(".calallday[data-day]");
      if (ad) newEvent({ start: ad.dataset.day, allDay: true });
    });
    V.addEventListener("dblclick", (ev) => { const c = ev.target.closest(".calcell"); if (c && !ev.target.closest(".calev")) newEvent({ start: c.dataset.day + "T09:00" }); });
    $("calCals").addEventListener("click", (ev) => {
      const c = ev.target.closest(".calchip"); if (!c) return;
      const id = c.dataset.cal; st.hidden = st.hidden.includes(id) ? st.hidden.filter((x) => x !== id) : st.hidden.concat([id]); save(); paintCals(); refresh();
    });
    $("calCals").addEventListener("contextmenu", async (ev) => {
      const c = ev.target.closest(".calchip"); if (!c) return; ev.preventDefault();
      const k = calOf(c.dataset.cal);
      const nm = await ask("📅 " + k.name, `Rename "${k.name}" - or type a colour (#4aa3df), or REMOVE to take it away (its file is kept in calendar/removed):`, k.name);
      if (nm == null || !nm.trim()) return;
      try {
        if (nm.trim() === "REMOVE") await api(`/api/calendar/cals/${encodeURIComponent(k.id)}/remove`, {});
        else await api(`/api/calendar/cals/${encodeURIComponent(k.id)}`, /^#[0-9a-f]{6}$/i.test(nm.trim()) ? { color: nm.trim() } : { name: nm.trim() });
        await loadCals(); await refresh();
      } catch (er) { note("📅 " + er.message); }
    });
    $("calAddCal").onclick = async () => {
      const nm = await ask("📅 New calendar", "The new calendar's name (e.g. Work, Family, Birthdays):", ""); if (!nm || !nm.trim()) return;
      try { const r = await api("/api/calendar/cals", { name: nm.trim() }); st.exp = r.cal.id; save(); await loadCals(); await refresh(); note(`📅 "${r.cal.name}" made`); } catch (er) { note("📅 " + er.message); }
    };
    $("calExpCal").onchange = () => { st.exp = $("calExpCal").value; save(); };
    // 3.382.0: 🗂 the Assistant (ext/promptdock/ptassistant.js) - made the first time, then the talk with it opens in the chat docker
    $("calAsst").onclick = async () => {
      if (!root.H3Assistant) { note("🗂 the Assistant needs the prompt docker"); return; }
      try { const r = await root.H3Assistant.ensure(); note(r.made ? "🗂 your Assistant is made - pick its 🧠 LLM beside its name in the chat, then ask it anything about your week" : r.llm_file ? "🗂 talking with your Assistant in the chat" : "🗂 pick the Assistant's 🧠 LLM beside its name in the chat"); }
      catch (e) { note("🗂 " + e.message); }
    };
    $("calExport").onclick = () => { const a = doc.createElement("a"); a.href = "/api/calendar/export?cal=" + encodeURIComponent($("calExpCal").value || "personal"); a.download = ""; doc.body.appendChild(a); a.click(); a.remove(); };
    $("calImport").onchange = async () => {
      const f = $("calImport").files[0]; if (!f) return;
      try {
        const text = await f.text();
        const r = await busy("📅 importing " + f.name, () => api("/api/calendar/import", { cal: $("calExpCal").value || "personal", ics: text }));
        note(`📅 ${r.added} new, ${r.changed} updated${r.notes && r.notes.length ? " - " + r.notes.join("; ") : ""}`);
        await loadCals(); await refresh();
      } catch (er) { note("📅 " + er.message); }
      $("calImport").value = "";
    };
    // the box
    const days = $("cvdDays");
    if (days && !days.querySelector("input")) days.insertAdjacentHTML("beforeend", [1, 2, 3, 4, 5, 6, 0].map((d) => `<label><input type="checkbox" value="${d}">${WD[d]}</label>`).join(""));
    $("cvdWhen").addEventListener("input", whenTyped);
    $("cvdAllDay").onchange = () => setAllDay($("cvdAllDay").checked);
    $("cvdRepeat").onchange = paintRepeat;
    $("cvdSave").onclick = () => saveBox();
    $("cvdCancel").onclick = () => $("calDlg").close();
    $("cvdDel").onclick = () => delBox(false);
    $("cvdDelOne").onclick = () => delBox(true);
    $("calDlg").addEventListener("keydown", (ev) => { if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); saveBox(); } });
  }
  async function boot() {
    if (!$("calView")) return;
    wire();
    await loadCals(); await refresh();
    root.setInterval(() => { checkDue(); if (st.view !== "month" && doc.visibilityState === "visible") paint(); }, 30000);
    checkDue();
  }
  root.H3Calendar = Object.assign({ refresh: async () => { await loadCals(); await refresh(); }, newEvent, openEvent, checkDue, state: st,
    go: (day, view) => { if (day) st.day = String(day).slice(0, 10); if (view) st.view = view; save(); return refresh(); }, loading: () => busyLoad }, pure);
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", boot); else boot();
})(typeof window !== "undefined" ? window : globalThis);
