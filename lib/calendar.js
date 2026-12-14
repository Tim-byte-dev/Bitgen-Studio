// bitGen Studio — lib/calendar.js (3.381.0): 📅 BITGEN'S OWN CALENDAR - events, repeats, reminders, plain iCalendar (pure;
// scripts/test-calendar381.js). The files are lib/calendarStore.js's, the page ext/calendardock/.
// Tim (14 Dec, verbatim): "we need to create a calendar inside bitgen" - and for the assistant to come (claude/PROPOSAL-ASSISTANT.md):
// "it can suggest an event and time and i can agree, say make it another time (make it tuesday at 3pm the is be the first tuesday
// coming) or don't worry about it". Then (14 Dec): "for the calendar we will build one for bitgen not worry about outlook".
//
// TIMES ARE LOCAL WALL-CLOCK TIMES: "2026-12-15T15:00" (a timed event) or "2026-12-15" (all day) - iCalendar's "floating" times, the
// way a paper diary works: 3 pm stays 3 pm. An imported time in UTC (…Z) is turned into this computer's local time; a TZID one is
// read as written (bitGen has no time-zone tables - said in the import's note).
//
//   normEvent(raw)                 a safe event {uid, title, start, end, allDay, location, notes, repeat, remind, status, created, updated}
//   expand(events, from, to)       the occurrences between two local dates/times, sorted [{uid, title, start, end, allDay, ..., occ}]
//   parseWhen(text, now)           "tuesday at 3pm" / "tomorrow 9:30" / "20 dec 2pm" / "in 2 hours" / "next friday for 2 hours"
//                                  -> {ok, start, end, allDay, minutes, said} | {ok: false, error}
//   dueReminders(events, fromMs, toMs)  reminders whose moment falls in (from, to] -> [{uid, title, start, at, minutes}]
//   toICS(cal) / fromICS(text)     a calendar {name, events} <-> RFC 5545 text (VEVENT: UID, DTSTART, DTEND, SUMMARY, LOCATION,
//                                  DESCRIPTION, RRULE FREQ/INTERVAL/COUNT/UNTIL/BYDAY, EXDATE, STATUS, VALARM TRIGGER)
//   addMinutes, dayOf, fmtWhen, weekStart, WEEKDAYS
"use strict";

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const WD_ICS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const FREQS = ["daily", "weekly", "monthly", "yearly"];
const pad = (n, w = 2) => String(Math.trunc(n)).padStart(w, "0");
const one = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u0008\u000b-\u001f]+/g, " ").trim().slice(0, n);

// ---- local date-time strings <-> Date (this computer's clock)
const RE_DT = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/;
function toDate(s) {
  const m = RE_DT.exec(String(s || ""));
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3], m[4] ? +m[4] : 0, m[5] ? +m[5] : 0, 0, 0);
  return isNaN(d) ? null : d;
}
const dayStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dtStr = (d) => `${dayStr(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const isDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ""));
const valid = (s) => !!toDate(s);
/** the date part of a local date / date-time string */
const dayOf = (s) => String(s || "").slice(0, 10);
function addMinutes(s, min) { const d = toDate(s); if (!d) return s; d.setMinutes(d.getMinutes() + min); return isDay(s) && min % 1440 === 0 ? dayStr(d) : dtStr(d); }
function addDays(s, n) { const d = toDate(s); if (!d) return s; d.setDate(d.getDate() + n); return isDay(s) ? dayStr(d) : dtStr(d); }
/** the Monday (or Sunday, first = 0) of the week holding a day */
function weekStart(day, first) { const d = toDate(dayOf(day)); if (!d) return day; const f = first === 0 ? 0 : 1; d.setDate(d.getDate() - ((d.getDay() - f + 7) % 7)); return dayStr(d); }
const minutesBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / 60000);

let seq = 0;
function newUid(now) { seq = (seq + 1) % 1e6; return `${(now || Date.now()).toString(36)}-${seq.toString(36)}-${Math.random().toString(36).slice(2, 8)}@bitgen`; }

// ---- an event made safe
function normRepeat(r) {
  if (!r || typeof r !== "object") return null;
  const freq = String(r.freq || "").toLowerCase();
  if (!FREQS.includes(freq)) return null;
  const out = { freq, interval: Math.max(1, Math.min(99, Math.round(+r.interval) || 1)) };
  if (+r.count > 0) out.count = Math.min(999, Math.round(+r.count));
  if (valid(r.until)) out.until = String(r.until);
  if (freq === "weekly" && Array.isArray(r.byday)) {
    const days = [...new Set(r.byday.map((x) => typeof x === "number" ? x : WD_ICS.indexOf(String(x).toUpperCase().slice(0, 2))).filter((x) => x >= 0 && x <= 6))].sort();
    if (days.length) out.byday = days;
  }
  return out;
}
function normEvent(raw, now) {
  const e = raw || {};
  let allDay = e.allDay === true || (isDay(e.start) && e.allDay !== false);
  let start = valid(e.start) ? String(e.start) : null;
  if (!start) return null;
  if (allDay) start = dayOf(start);
  else if (isDay(start)) start += "T09:00";
  let end = valid(e.end) ? String(e.end) : null;
  if (allDay) end = end && dayOf(end) > start ? dayOf(end) : addDays(start, 1);      // all day: the end is the day AFTER (iCalendar)
  else { if (end && isDay(end)) end += "T" + start.slice(11); if (!end || toDate(end) <= toDate(start)) end = addMinutes(start, Math.max(5, Math.min(60 * 24 * 14, Math.round(+e.minutes) || 60))); }
  const t = now || Date.now();
  const remind = (Array.isArray(e.remind) ? e.remind : e.remind == null || e.remind === "" ? [] : [e.remind])
    .map((x) => Math.round(+x)).filter((x) => Number.isFinite(x) && x >= 0 && x <= 60 * 24 * 28);
  return {
    uid: one(e.uid, 200) || newUid(t),
    title: one(e.title, 300) || "(no title)",
    start, end, allDay,
    location: one(e.location, 300),
    notes: String(e.notes == null ? "" : e.notes).replace(/\r\n?/g, "\n").slice(0, 4000),
    repeat: normRepeat(e.repeat),
    exdates: (Array.isArray(e.exdates) ? e.exdates : []).filter(valid).map(String).slice(0, 500),
    remind: [...new Set(remind)].sort((a, b) => a - b).slice(0, 5),
    status: e.status === "tentative" ? "tentative" : "confirmed",
    created: +e.created > 0 ? +e.created : t,
    updated: +e.updated > 0 ? +e.updated : t,
  };
}

// ---- repeats
function nthOcc(e, k) {
  const r = e.repeat, base = toDate(e.start);
  const d = new Date(base);
  if (r.freq === "daily") d.setDate(d.getDate() + k * r.interval);
  else if (r.freq === "monthly") { d.setDate(1); d.setMonth(d.getMonth() + k * r.interval); const dim = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); if (base.getDate() > dim) return null; d.setDate(base.getDate()); }
  else if (r.freq === "yearly") { d.setDate(1); d.setFullYear(d.getFullYear() + k * r.interval); const dim = new Date(d.getFullYear(), base.getMonth() + 1, 0).getDate(); if (base.getDate() > dim) return null; d.setMonth(base.getMonth()); d.setDate(base.getDate()); }
  return d;
}
/** every start of an event (as local strings) from its first up to `toS` (exclusive), repeats and exceptions applied */
function startsOf(e, toS) {
  const fmt = e.allDay ? dayStr : dtStr, to = toDate(toS), out = [];
  if (!e.repeat) { if (toDate(e.start) < to) out.push(e.start); return out; }
  const r = e.repeat, until = r.until ? toDate(r.until.length === 10 ? r.until + (e.allDay ? "" : "T23:59") : r.until) : null, max = r.count || Infinity;
  let n = 0;
  const push = (d) => { if (n >= max) return false; if (until && d > until) return false; if (d >= to) return false; n++; out.push(fmt(d)); return true; };
  if (r.freq === "weekly") {
    const base = toDate(e.start), days = r.byday && r.byday.length ? r.byday : [base.getDay()];
    const wk0 = toDate(weekStart(dayStr(base), 1));
    for (let w = 0; w < 5000; w++) {
      if (w % r.interval) continue;
      let stop = false;
      for (const dd of days.slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))) {     // Monday-first order inside the week
        const d = new Date(wk0); d.setDate(d.getDate() + w * 7 + ((dd + 6) % 7)); d.setHours(base.getHours(), base.getMinutes(), 0, 0);
        if (d < base) continue;
        if (!push(d)) { stop = true; break; }
      }
      if (stop) break;
    }
  } else {
    for (let k = 0; k < 20000; k++) { const d = nthOcc(e, k); if (!d) continue; if (!push(d)) break; }
  }
  const ex = new Set((e.exdates || []).map((x) => e.allDay ? dayOf(x) : x));
  return out.filter((s) => !ex.has(s));
}
/** the occurrences that touch [from, to) - from / to local days or date-times; sorted by start */
function expand(events, from, to) {
  const F = toDate(isDay(from) ? from : from), T = toDate(to);
  if (!F || !T) return [];
  const toS = isDay(to) ? to + "T00:00" : to, out = [];
  for (const raw of events || []) {
    const e = raw && raw.start && raw.end ? raw : normEvent(raw);
    if (!e) continue;
    const len = minutesBetween(e.start, e.end);
    for (const s of startsOf(e, toS)) {
      const en = addMinutes(s, len);
      if (toDate(en) <= F && !(len === 0 && toDate(s) >= F)) continue;
      out.push(Object.assign({}, e, { start: s, end: en, occ: s, first: e.start }));
    }
  }
  return out.sort((a, b) => (toDate(a.start) - toDate(b.start)) || (a.allDay === b.allDay ? 0 : a.allDay ? -1 : 1) || a.title.localeCompare(b.title));
}

// ---- reminders
function dueReminders(events, fromMs, toMs) {
  const out = [], from = new Date(fromMs), to = new Date(toMs + 60 * 24 * 28 * 60000 + 86400000);
  for (const o of expand(events, dtStr(from), dtStr(to))) {
    for (const min of o.remind || []) {
      const st = toDate(o.allDay ? o.start + "T09:00" : o.start), at = st.getTime() - min * 60000;    // all day: from 9 am that day
      if (at > fromMs && at <= toMs) out.push({ uid: o.uid, title: o.title, start: o.start, allDay: o.allDay, at, minutes: min, location: o.location });
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

// ---- words -> a time ("make it tuesday at 3pm" = the coming Tuesday)
function parseTime(s) {
  const t = String(s).toLowerCase().trim();
  if (/^(noon|midday)$/.test(t)) return [12, 0];
  if (/^midnight$/.test(t)) return [0, 0];
  let m = /^(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a\.m\.|p\.m\.|a|p)?$/.exec(t);
  if (!m) return null;
  let h = +m[1]; const mi = m[2] ? +m[2] : 0, ap = (m[3] || "").replace(/\./g, "");
  if (mi > 59 || h > 24) return null;
  if (ap.startsWith("p") && h < 12) h += 12;
  if (ap.startsWith("a") && h === 12) h = 0;
  if (!ap && !m[2] && h >= 1 && h <= 7) h += 12;                 // "at 3" with no am/pm = the afternoon (office hours)
  if (h === 24) h = 0;
  return [h, mi];
}
function parseWhen(text, now0) {
  const now = now0 instanceof Date ? new Date(now0) : new Date(now0 || Date.now());
  let s = " " + String(text || "").toLowerCase().replace(/[,]/g, " ").replace(/\s+/g, " ").trim() + " ";
  if (!s.trim()) return { ok: false, error: "say when - e.g. \"tuesday at 3pm\", \"tomorrow 9:30\", \"20 dec 2pm\"" };
  const said = [];
  let minutes = null, day = null, time = null, allDay = false;
  // a length: "for 2 hours", "for 90 min", "for an hour", "for half an hour"
  s = s.replace(/ for (an?|one|half an|\d+(?:\.\d+)?) ?(hours?|hrs?|h|minutes?|mins?|m)\b/, (_x, n, u) => {
    const v = n === "half an" ? 0.5 : /^(an?|one)$/.test(n) ? 1 : +n;
    minutes = Math.round(/^h/.test(u) ? v * 60 : v); said.push(`for ${minutes} min`); return " ";
  });
  s = s.replace(/ (all day|all-day|whole day)\b/, () => { allDay = true; return " "; });
  // "in 2 hours" / "in 30 minutes" / "in 3 days"
  let m = / in (an?|\d+) ?(hours?|hrs?|minutes?|mins?|days?|weeks?)\b/.exec(s);
  if (m) {
    const v = /^an?$/.test(m[1]) ? 1 : +m[1], d = new Date(now);
    if (/^h/.test(m[2])) d.setMinutes(d.getMinutes() + v * 60); else if (/^m/.test(m[2])) d.setMinutes(d.getMinutes() + v);
    else { d.setDate(d.getDate() + v * (/^w/.test(m[2]) ? 7 : 1)); }
    if (/^(h|m)/.test(m[2])) { d.setSeconds(0, 0); const r = d.getMinutes() % 5; if (r) d.setMinutes(d.getMinutes() + 5 - r); day = dayStr(d); time = [d.getHours(), d.getMinutes()]; }
    else day = dayStr(d);
    s = s.replace(m[0], " ");
  }
  // a time: "at 3pm", "3:30pm", "15:00", "noon"
  m = / (?:at |@ ?)?(noon|midday|midnight|\d{1,2}[:.]\d{2}\s?(?:am|pm|a\.m\.|p\.m\.)?|\d{1,2}\s?(?:am|pm|a\.m\.|p\.m\.))(?= )/.exec(s) || / (?:at|@) ?(\d{1,2})(?= )/.exec(s);
  if (m && !time) { const t = parseTime(m[1]); if (t) { time = t; s = s.replace(m[0], " "); } }
  if (!time) { m = / (morning|afternoon|evening|tonight|lunch(?:time)?)\b/.exec(s); if (m) { time = { morning: [9, 0], afternoon: [14, 0], evening: [18, 0], tonight: [19, 0], lunch: [12, 0], lunchtime: [12, 0] }[m[1]]; s = s.replace(m[0], " "); } }
  // a day
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!day) {
    if (/ (today|tonight)\b/.test(s)) day = dayStr(base);
    else if (/ tomorrow\b/.test(s)) { const d = new Date(base); d.setDate(d.getDate() + 1); day = dayStr(d); }
    else if (/ (the )?day after tomorrow\b/.test(s)) { const d = new Date(base); d.setDate(d.getDate() + 2); day = dayStr(d); }
  }
  if (!day) {
    m = /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/.exec(s);
    if (m) day = `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  }
  if (!day) {   // "20 dec", "dec 20", "20th of december", "december 20th 2027"
    const mon = "(" + MONTHS.map((x) => x.slice(0, 3) + (x.length > 3 ? "(?:" + x.slice(3) + ")?" : "")).join("|") + ")\\.?";
    m = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?(?: of)? ${mon}(?: (\\d{4}))?\\b`).exec(s) || null;
    let d0 = null, mo = null, y = null;
    if (m) { d0 = +m[1]; mo = MONTHS.findIndex((x) => x.startsWith(m[2].slice(0, 3))); y = m[3] ? +m[3] : null; }
    else { m = new RegExp(`\\b${mon} (\\d{1,2})(?:st|nd|rd|th)?(?: (\\d{4}))?\\b`).exec(s); if (m) { mo = MONTHS.findIndex((x) => x.startsWith(m[1].slice(0, 3))); d0 = +m[2]; y = m[3] ? +m[3] : null; } }
    if (!m) { m = /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/.exec(s); if (m) { d0 = +m[1]; mo = +m[2] - 1; y = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : null; } }   // dd/mm (Australia)
    if (m && mo >= 0 && mo < 12 && d0 >= 1 && d0 <= 31) {
      let dt = new Date(y || base.getFullYear(), mo, d0);
      if (!y && dt < base) dt = new Date(base.getFullYear() + 1, mo, d0);
      if (dt.getDate() === d0) day = dayStr(dt);
    }
  }
  if (!day) {   // "tuesday", "next tuesday", "this friday", "tue"
    m = / (next |this |coming |on )?(sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)(?:day|nesday|rsday|urday)?\b/.exec(s);
    if (m) {
      const wd = WEEKDAYS.findIndex((w) => w.startsWith(m[2].slice(0, 3)));
      let add = (wd - base.getDay() + 7) % 7;
      // the coming one (Tim: "the first tuesday coming"); today only while the time is still ahead
      if (add === 0) { const t = time || [9, 0]; const at = new Date(base); at.setHours(t[0], t[1]); if (at <= now || /next/.test(m[1] || "")) add = 7; }
      const d = new Date(base); d.setDate(d.getDate() + add); day = dayStr(d);
    }
  }
  if (!day && /\bnext week\b/.test(s)) { const d = toDate(weekStart(dayStr(base), 1)); d.setDate(d.getDate() + 7); day = dayStr(d); }
  if (!day && time) {   // a time alone: today if it is still ahead, else tomorrow
    const at = new Date(base); at.setHours(time[0], time[1]);
    if (at <= now) at.setDate(at.getDate() + 1);
    day = dayStr(at);
  }
  if (!day) return { ok: false, error: `could not tell when "${String(text).trim()}" is - say a day and a time, e.g. "tuesday at 3pm"` };
  if (!time && !allDay) { if (minutes == null) allDay = true; else time = [9, 0]; }   // a length but no time: 9 am
  const start = allDay ? day : `${day}T${pad(time[0])}:${pad(time[1])}`;
  const end = allDay ? addDays(day, 1) : addMinutes(start, minutes || 60);
  return { ok: true, start, end, allDay, minutes: allDay ? null : (minutes || 60), said: fmtWhen({ start, end, allDay }) + (said.length ? "" : "") };
}

/** "Tue 15 Dec, 3:00 pm - 4:00 pm" / "Tue 15 Dec (all day)" */
function fmtWhen(e) {
  const d = toDate(e.start); if (!d) return "";
  const dd = `${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3).replace(/^./, (c) => c.toUpperCase())}`;
  if (e.allDay) { const n = Math.round(minutesBetween(e.start, e.end) / 1440); return dd + (n > 1 ? ` (${n} days)` : " (all day)"); }
  const tm = (x) => { const h = x.getHours(), m = x.getMinutes(); return `${((h + 11) % 12) + 1}:${pad(m)} ${h < 12 ? "am" : "pm"}`; };
  const en = toDate(e.end);
  return `${dd}, ${tm(d)}` + (en ? ` - ${dayStr(en) === dayStr(d) ? "" : dayStr(en) + " "}${tm(en)}` : "");
}

// ---- iCalendar (RFC 5545)
const icsEsc = (s) => String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const icsUnesc = (s) => String(s || "").replace(/\\(.)/g, (_x, c) => (c === "n" || c === "N" ? "\n" : c));
function fold(line) {   // 75 octets a line; a continuation starts with one space (never inside a UTF-8 character)
  const out = []; let cur = "", bytes = 0;
  for (const ch of line) { const b = Buffer.byteLength(ch); if (bytes + b > (out.length ? 74 : 75)) { out.push(cur); cur = ""; bytes = 0; } cur += ch; bytes += b; }
  out.push(cur); return out.join("\r\n ");
}
const icsDate = (s) => s.replace(/-/g, "").replace(/:/g, "").replace("T", "T") + (s.length > 10 ? "00" : "");
function utcStamp(ms) { const d = new Date(ms); return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`; }
function rrule(r, allDay) {
  if (!r) return "";
  const p = [`FREQ=${r.freq.toUpperCase()}`];
  if (r.interval > 1) p.push(`INTERVAL=${r.interval}`);
  if (r.count) p.push(`COUNT=${r.count}`);
  if (r.until) p.push(`UNTIL=${icsDate(allDay ? dayOf(r.until) : r.until.length === 10 ? r.until + "T23:59" : r.until)}`);
  if (r.byday) p.push(`BYDAY=${r.byday.map((d) => WD_ICS[d]).join(",")}`);
  return p.join(";");
}
function toICS(cal) {
  const c = cal || {}, L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//bitGen Studio//Calendar 3.381.0//EN", "CALSCALE:GREGORIAN"];
  if (c.name) L.push("X-WR-CALNAME:" + icsEsc(c.name));
  for (const raw of c.events || []) {
    const e = normEvent(raw); if (!e) continue;
    const dt = (k, v) => (e.allDay ? `${k};VALUE=DATE:${icsDate(v)}` : `${k}:${icsDate(v)}`);
    L.push("BEGIN:VEVENT", "UID:" + icsEsc(e.uid), "DTSTAMP:" + utcStamp(e.updated), "CREATED:" + utcStamp(e.created), "LAST-MODIFIED:" + utcStamp(e.updated),
      dt("DTSTART", e.start), dt("DTEND", e.end), "SUMMARY:" + icsEsc(e.title));
    if (e.location) L.push("LOCATION:" + icsEsc(e.location));
    if (e.notes) L.push("DESCRIPTION:" + icsEsc(e.notes));
    if (e.repeat) L.push("RRULE:" + rrule(e.repeat, e.allDay));
    if (e.exdates.length) L.push((e.allDay ? "EXDATE;VALUE=DATE:" : "EXDATE:") + e.exdates.map(icsDate).join(","));
    L.push("STATUS:" + (e.status === "tentative" ? "TENTATIVE" : "CONFIRMED"));
    for (const m of e.remind) L.push("BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + icsEsc(e.title), `TRIGGER:-PT${m}M`, "END:VALARM");
    L.push("END:VEVENT");
  }
  L.push("END:VCALENDAR");
  return L.map(fold).join("\r\n") + "\r\n";
}
/** a DTSTART-like value -> a local string ("…Z" = UTC -> this computer's time; TZID / floating = as written) */
function icsTime(v, params) {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(String(v || "").trim());
  if (!m) return null;
  if (!m[4] || /VALUE=DATE(?!-)/i.test(params || "")) return `${m[1]}-${m[2]}-${m[3]}`;
  if (m[7]) { const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0))); return dtStr(d); }
  return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}`;
}
function icsDuration(v) {
  const m = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(String(v || "").trim());
  if (!m) return null;
  const min = (+(m[2] || 0)) * 10080 + (+(m[3] || 0)) * 1440 + (+(m[4] || 0)) * 60 + (+(m[5] || 0)) + Math.round((+(m[6] || 0)) / 60);
  return m[1] === "-" ? -min : min;
}
function fromICS(text) {
  const lines = String(text || "").replace(/\r\n?/g, "\n").replace(/\n[ \t]/g, "").split("\n");
  const out = { name: "", events: [], notes: [] };
  let cur = null, alarm = null, tz = 0;
  for (const ln of lines) {
    const i = ln.indexOf(":"); if (i < 0) continue;
    const head = ln.slice(0, i), val = ln.slice(i + 1), semi = head.indexOf(";");
    const key = (semi < 0 ? head : head.slice(0, semi)).toUpperCase(), params = semi < 0 ? "" : head.slice(semi + 1);
    if (key === "BEGIN" && /^VEVENT$/i.test(val)) { cur = { remind: [], exdates: [] }; continue; }
    if (key === "BEGIN" && /^VALARM$/i.test(val) && cur) { alarm = {}; continue; }
    if (key === "END" && /^VALARM$/i.test(val) && cur && alarm) { if (alarm.min != null && alarm.min >= 0) cur.remind.push(alarm.min); alarm = null; continue; }
    if (key === "END" && /^VEVENT$/i.test(val) && cur) {
      if (cur.dur != null && cur.start && !cur.end) cur.end = addMinutes(cur.start.length === 10 ? cur.start : cur.start, cur.dur);
      const e = normEvent(cur); if (e) out.events.push(e); cur = null; continue;
    }
    if (key === "X-WR-CALNAME" && !cur) { out.name = icsUnesc(val).slice(0, 80); continue; }
    if (!cur) continue;
    if (alarm) { if (key === "TRIGGER") { const d = icsDuration(val); if (d != null && !/RELATED=END/i.test(params)) alarm.min = -d; } continue; }
    if (/TZID=/i.test(params)) tz++;
    switch (key) {
      case "UID": cur.uid = icsUnesc(val); break;
      case "SUMMARY": cur.title = icsUnesc(val); break;
      case "LOCATION": cur.location = icsUnesc(val); break;
      case "DESCRIPTION": cur.notes = icsUnesc(val); break;
      case "DTSTART": cur.start = icsTime(val, params); if (cur.start && cur.start.length === 10) cur.allDay = true; else cur.allDay = false; break;
      case "DTEND": cur.end = icsTime(val, params); break;
      case "DURATION": cur.dur = icsDuration(val); break;
      case "STATUS": cur.status = /TENTATIVE/i.test(val) ? "tentative" : "confirmed"; break;
      case "EXDATE": for (const x of val.split(",")) { const t = icsTime(x, params); if (t) cur.exdates.push(t); } break;
      case "RRULE": {
        const r = {}; for (const kv of val.split(";")) { const [k, v] = kv.split("="); r[String(k).toUpperCase()] = v; }
        cur.repeat = { freq: String(r.FREQ || "").toLowerCase(), interval: r.INTERVAL, count: r.COUNT, until: r.UNTIL ? icsTime(r.UNTIL, "") : null,
          byday: r.BYDAY ? r.BYDAY.split(",").map((d) => d.replace(/^[+-]?\d+/, "")) : null };
        if (r.BYDAY && /\d/.test(r.BYDAY)) out.notes.push(`"${cur.title || cur.uid}": a repeat on the Nth weekday of a month is kept as monthly on its first date`);
        if (!FREQS.includes(cur.repeat.freq)) out.notes.push(`"${cur.title || cur.uid}": its repeat (${r.FREQ}) is not one bitGen knows - kept as a single event`);
        break;
      }
      case "CREATED": case "LAST-MODIFIED": {   // UTC stamps to the second (DTSTAMP-like)
        const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(val.trim());
        if (m) cur[key === "CREATED" ? "created" : "updated"] = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
        break;
      }
      default: break;
    }
  }
  if (tz) out.notes.push(`${tz} time(s) carried a time zone - read as written (bitGen's calendar keeps wall-clock times)`);
  return out;
}

module.exports = { WEEKDAYS, MONTHS, FREQS, normEvent, normRepeat, expand, startsOf, parseWhen, parseTime, dueReminders, toICS, fromICS, icsTime, icsDuration,
  fmtWhen, addMinutes, addDays, dayOf, weekStart, toDate, dayStr, dtStr, minutesBetween, newUid };
