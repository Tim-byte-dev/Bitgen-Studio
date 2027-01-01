// lib/timeSense.js - 3.436.0 ⏳ A CHARACTER'S SENSE OF TIME (Tim, 17 Dec: "can we make it so the character has temporal awareness?").
//
// A character used to get one line - "NOW: Thu Dec 17 2026, 3:05:09 pm" - and nothing about how long it had been since the last talk,
// how old a memory is, the part of the day or the season, or which date "next Tuesday" is (small local models get weekday arithmetic
// wrong). This gives every character (the chat, 💌 letters, the 👥 room, the council, selfies - all through characterMind.systemPrompt):
//   block(now, o)      the moment (weekday, date, time, part of the day, season - southern hemisphere for an Australian / NZ / South
//                      American / southern African time zone), yesterday + today + the next 7 days spelled out, the next notable dates
//                      (New Year, Valentine's, Easter, Christmas ...; Australia Day / Anzac Day in Australia), and how to use it
//   since(dir, now)    from the character's history: "this conversation started 20 minutes ago; before that you last talked 3 days ago
//                      (Mon 14 Dec, in the evening)" - a gap of 2 hours or more starts a new conversation
//   ago(then, now)     "17 days ago" - the age a recalled memory carries
// The time is this computer's (the office where Tim and the team are). Pure apart from since() reading the history files.
"use strict";
const fs = require("fs");
const path = require("path");

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAY = 86400000, SESSION_GAP = 2 * 3600000;

const short = (d) => `${DAYS[d.getDay()].slice(0, 3)} ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
const long = (d) => `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
const clock = (d) => `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")} ${d.getHours() < 12 ? "am" : "pm"}`;
const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const daysBetween = (a, b) => Math.round((midnight(b) - midnight(a)) / DAY);

/** the time zone of this computer (Intl) */
function zone() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { return ""; } }
const SOUTH = /^(Australia|Antarctica|Pacific\/(Auckland|Chatham|Fiji|Tongatapu|Apia|Noumea|Efate)|America\/(Argentina|Santiago|Sao_Paulo|Montevideo|Asuncion|La_Paz|Lima|Punta_Arenas)|Africa\/(Johannesburg|Maputo|Harare|Windhoek|Gaborone|Maseru|Mbabane|Lusaka|Blantyre)|Indian\/(Mauritius|Reunion|Antananarivo))/;
/** is this time zone in the southern hemisphere? (pure) */
function southern(tz) { return SOUTH.test(String(tz || "")); }

/** "early morning" … "the middle of the night" (pure) */
function partOfDay(h) {
  return h < 5 ? "the middle of the night" : h < 8 ? "early morning" : h < 12 ? "morning" : h < 13 ? "around midday" : h < 17 ? "afternoon"
    : h < 19 ? "early evening" : h < 22 ? "evening" : "late at night";
}
/** the season (meteorological - whole months), north or south (pure) */
function season(d, south) {
  const N = ["winter", "winter", "spring", "spring", "spring", "summer", "summer", "summer", "autumn", "autumn", "autumn", "winter"];
  const S = ["summer", "summer", "autumn", "autumn", "autumn", "winter", "winter", "winter", "spring", "spring", "spring", "summer"];
  return (south ? S : N)[d.getMonth()];
}

/** Easter Sunday (the Gregorian computus - Meeus / Jones / Butcher) (pure) */
function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, month - 1, day);
}
/** the notable dates of a year (everyone's, + Australia's in an Australian time zone) (pure) */
function datesOf(y, tz) {
  const e = easter(y), add = (dt, n) => new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + n);
  const L = [
    ["New Year's Day", new Date(y, 0, 1)], ["Valentine's Day", new Date(y, 1, 14)], ["Good Friday", add(e, -2)], ["Easter Sunday", e],
    ["Halloween", new Date(y, 9, 31)], ["Christmas Eve", new Date(y, 11, 24)], ["Christmas Day", new Date(y, 11, 25)],
    ["Boxing Day", new Date(y, 11, 26)], ["New Year's Eve", new Date(y, 11, 31)],
  ];
  if (/^Australia\//.test(String(tz || ""))) L.push(["Australia Day", new Date(y, 0, 26)], ["Anzac Day", new Date(y, 3, 25)]);
  return L.map(([name, date]) => ({ name, date })).sort((a, b) => a.date - b.date);
}
/** today's and the coming notable dates, within `within` days (pure) */
function coming(now, tz, within) {
  const w = within == null ? 30 : within, out = [];
  for (const y of [now.getFullYear(), now.getFullYear() + 1]) for (const x of datesOf(y, tz)) {
    const n = daysBetween(now, x.date);
    if (n >= 0 && n <= w) out.push({ name: x.name, date: x.date, inDays: n });
  }
  return out.slice(0, 4);
}
/** "in 8 days (Fri 25 Dec)" / "today" / "tomorrow" (pure) */
function inWords(n, d) { return n === 0 ? "today" : n === 1 ? `tomorrow (${short(d)})` : `in ${n} days (${short(d)})`; }

/** morning / afternoon / evening / night (pure) */
function dayPart(h) { return h < 5 ? "night" : h < 12 ? "morning" : h < 17 ? "afternoon" : h < 21 ? "evening" : "night"; }
/** how long ago, in words a person uses (pure) */
function ago(then, now) {
  const t = then instanceof Date ? then : new Date(then), n = now instanceof Date ? now : new Date(now || Date.now());
  const ms = n - t;
  if (!isFinite(ms)) return "";
  if (ms < 0) return "just now";
  const min = ms / 60000, days = daysBetween(t, n);
  if (min < 2) return "just now";
  if (min < 15) return "a few minutes ago";
  if (min < 50) return `${Math.round(min / 5) * 5} minutes ago`;
  if (min < 90) return "about an hour ago";
  if (days === 0) { const p = dayPart(t.getHours()); return min < 6 * 60 ? `${Math.round(min / 60)} hours ago` : p === "night" ? "early this morning, before dawn" : `this ${p}`; }
  if (days === 1) { const p = dayPart(t.getHours()); return p === "night" ? (t.getHours() >= 21 ? "last night" : "late the night before last") : `yesterday ${p}`; }
  if (days < 7) return `${days} days ago (${short(t)})`;
  if (days < 14) return `last week (${short(t)})`;
  if (days < 45) return `${Math.round(days / 7)} weeks ago (${short(t)})`;
  const months = Math.round(days / 30.44);
  if (months < 12) return months <= 1 ? `about a month ago (${short(t)})` : `${months} months ago (${MONTHS[t.getMonth()]})`;
  const years = Math.floor(days / 365.25);
  return years <= 1 ? `about a year ago (${MONTHS[t.getMonth()]} ${t.getFullYear()})` : `${years} years ago (${t.getFullYear()})`;
}

/** yesterday, today and the next 7 days, so a weekday is never guessed (pure) */
function week(now) {
  const d = (n) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + n);
  const next = [1, 2, 3, 4, 5, 6, 7].map((n) => short(d(n))).join(", ");
  return `Yesterday was ${short(d(-1))}. Today is ${short(d(0))}. The next 7 days: ${next}.`;
}

/** the system prompt's time block (pure) */
function block(now, o) {
  const d = now || new Date(), x = o || {}, tz = x.tz != null ? x.tz : zone(), south = southern(tz);
  const dates = coming(d, tz, 30).map((c) => `${c.name} is ${inWords(c.inDays, c.date)}`);
  return [
    `NOW: ${long(d)}, ${clock(d)} - ${partOfDay(d.getHours())}, ${season(d, south)}${south ? " (southern hemisphere)" : ""}.`,
    week(d),
    dates.length ? `COMING UP: ${dates.join("; ")}.` : "",
    "TIME: you live in this moment. Let it show naturally - a greeting that fits the hour, tired late at night, how long it has been since "
      + "you last talked, how long ago something in your memory happened - but do not announce the date or the time unless it matters or "
      + "you are asked. For \"tomorrow\", \"next Tuesday\" or \"in 3 days\" read the date off the days above - never guess a weekday.",
  ].filter(Boolean).join("\n");
}

/* ------------------------------------------------------------------ from the history */
const TURN = /^\[(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap]m)\]\s*([^:\n]{1,60}):/gim;
/** the turn times of one day file -> [{at: Date, who}] (pure apart from the text given) */
function turnTimes(date, text) {
  const m0 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date || "")); if (!m0) return [];
  const out = []; let m; TURN.lastIndex = 0;
  while ((m = TURN.exec(String(text || "")))) {
    let h = +m[1] % 12; if (/p/i.test(m[4])) h += 12;
    out.push({ at: new Date(+m0[1], +m0[2] - 1, +m0[3], h, +m[2], +(m[3] || 0)), who: m[5].trim() });
  }
  return out;
}
/** this conversation's start and the last talk before it (pure): times = every turn, oldest first */
function sessions(times, now) {
  const T = (times || []).filter((t) => t.at <= now).sort((a, b) => a.at - b.at);
  if (!T.length) return { first: true };
  const last = T[T.length - 1].at;
  if (now - last >= SESSION_GAP) return { current: null, before: last };
  let i = T.length - 1; while (i > 0 && T[i].at - T[i - 1].at < SESSION_GAP) i--;
  return { current: T[i].at, before: i > 0 ? T[i - 1].at : null };
}
/** "this conversation started …; before that you last talked …" - read from the character's newest history days (the bitgen/ folder) */
function since(dir, now, o) {
  const d = now || new Date(), x = o || {};
  let days = [];
  try { days = (x.days || require("./characterMind").historyDays(dir)).filter((h) => /^\d{4}-\d{2}-\d{2}$/.test(h.date)).sort((a, b) => a.date.localeCompare(b.date)); } catch (e) { days = []; }
  const times = [];
  for (const h of days.slice(-3)) { let t = ""; try { t = fs.readFileSync(h.file, "utf8"); } catch (e) { t = ""; } times.push(...turnTimes(h.date, t)); }
  if (times.length < 2 && days.length > 3) { const h = days[days.length - 4]; try { times.unshift(...turnTimes(h.date, fs.readFileSync(h.file, "utf8"))); } catch (e) { /* fine */ } }
  const s = sessions(times, d);
  if (s.first) return "This is the first time you have talked with them - you have no past conversations together.";
  const when = (t) => { const n = daysBetween(t, d), p = dayPart(t.getHours()); return ago(t, d) + (n >= 2 && n < 7 ? (p === "night" ? ", at night" : ", in the " + p) : ""); };
  if (!s.current) return `You last talked with them ${when(s.before)}. This is a new conversation.`;
  return `This conversation started ${ago(s.current, d)} (at ${clock(s.current)}).` + (s.before ? ` Before that you last talked with them ${when(s.before)}.` : " Before that you had never talked.");
}
/** 3.596.0: the days a question is about, when it names them ("what did I tell you this morning?", "what do I still have to do today?", "last week"): days from now, {from, to}
 *  (0 = today, -1 = yesterday), {last: true} = the day you last talked, or null. Today reaches back to yesterday: what was planned then as "tomorrow" is today (pure).
 *  Found by the memory test: such a question shares no word with what was said, so a search by words brought back nothing */
function spanOf(text, now) {
  const t = " " + String(text || "").toLowerCase().replace(/[’‘]/g, "'") + " ", d = now || new Date(), N = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, "a couple of": 2, "a few": 3 }, num = (x) => N[x] || +x || 0, mon = (d.getDay() + 6) % 7; let m;
  if (/\bday before yesterday\b/.test(t)) return { from: -2, to: -2 }; if ((m = /\b(\d{1,2}|a couple of|a few|one|two|three|four|five|six|seven) days? ago\b/.exec(t))) { const n = num(m[1]); return { from: -n - (/^a /.test(m[1]) ? 1 : 0), to: -n + (/^a /.test(m[1]) ? 1 : 0) }; }
  if ((m = /\b(\d|a|one|two|three|four) weeks? ago\b/.exec(t))) { const n = num(m[1]); return { from: -7 * n - 3, to: -7 * n + 3 }; } if (/\blast week\b/.test(t)) return { from: -mon - 7, to: -mon - 1 };
  if (/\b(?:last time|last (?:talk|talked|spoke|chat|chatted|conversation)|talk(?:ed)? about last)\b/.test(t)) return { last: true }; if (/\b(?:yesterday|last night|last evening)\b/.test(t)) return { from: -1, to: -1 };
  if (/\b(?:lately|recently|(?:past|last) few days|these days)\b/.test(t)) return { from: -4, to: 0 }; if (/\bthis week\b/.test(t)) return { from: -Math.max(mon, 1), to: 0 };
  if ((m = new RegExp("\\b(?:last|on) (" + DAYS.join("|").toLowerCase() + ")\\b").exec(t))) { const n = (d.getDay() - DAYS.findIndex((x) => x.toLowerCase() === m[1]) + 7) % 7 || 7; return { from: -n, to: -n }; }
  if (/\b(?:today|tonight|this (?:morning|afternoon|evening)|tomorrow|earlier)\b/.test(t)) return { from: -1, to: 0 }; return null;
}

module.exports = { spanOf, DAYS, MONTHS, SESSION_GAP, zone, southern, partOfDay, dayPart, season, easter, datesOf, coming, ago, week, block, turnTimes, sessions, since, short, long, clock };
