// bitGen Studio — lib/whenWords.js (3.527.0): 🗓 WORDS -> A TIME, for the 📅 Calendar's "When" box, 🗂 Sam's event cards and the 📱 app.
// Tim: "make it tuesday at 3pm the is be the first tuesday coming" (3.381.0) + "please do an audit of sam the assistant" (24 Dec 2026).
// The first parser (lib/calendar.js until 3.526.0) read a day and one time and quietly dropped the rest - "tomorrow evening at 8" became
// 8 in the MORNING, "tuesday 2pm-3pm" a whole day, "the day after tomorrow" tomorrow, "the 28th" today, "2026-12-30T10:00" nothing.
//   parseWhen(text, now) -> {ok, start, end, allDay, minutes, said, past?, repeat?} | {ok: false, error}
//     times     3pm, 3:30, 15:00, 0900, 10h30, noon, half past 3, quarter to 5, 3 o'clock, 10ish, around 10; "at 3" = the afternoon,
//               "tomorrow evening at 8" = 8 pm, "tomorrow morning at 7" = 7 am
//     from - to 2-4pm, 2pm-3:30pm, from 2 to 4, between 2 and 3pm, 11-1pm, 10pm-1am
//     lengths   for 2 hours, for an hour and a half, for 1 hour 30 minutes, for 1h30, (30 min)
//     days      today, tomorrow, the day after tomorrow, tuesday (the coming one), next tuesday, tuesday next week, a week from friday,
//               the 28th, 20 dec, dec 20, 20/12, 2026-12-20, 28 dec to 30 dec, monday to wednesday, this weekend, christmas day,
//               in 2 weeks, in half an hour, in a couple of hours
//     repeats   every monday, every weekday, every day, every second tuesday, every 2 weeks, every month, every year
//   minutesOf(text) -> "1 hour" 60, "1.5 hours" 90, "90" 90, "1h30" 90, "30-45 min" 30 (null: no length there)
// Pure (scripts/test-samaudit527.js; the old wordings: scripts/test-calendar381.js).
"use strict";
const C = () => require("./calendar");
const WD = "sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:s|nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?";
const MON = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const AP = "a\\.?m\\.?|p\\.?m\\.?", DASH = "(?:-|–|—|to|until|till|til)", UNIT = "hours?|hrs?|h|minutes?|mins?|min|m";
const pad = (n) => String(n).padStart(2, "0");
const wdOf = (w) => ["sun", "mon", "tue", "wed", "thu", "fri", "sat"].indexOf(String(w).slice(0, 3));
const moOf = (w) => ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(String(w).slice(0, 3));
const num = (n) => (n === "half an" || n === "half a" ? 0.5 : /^(an?|one)$/.test(n) ? 1 : n === "two" || n === "a couple of" || n === "couple of" ? 2 : n === "three" || n === "a few" ? 3 : +n);
const NUM = "half an?|a couple of|a few|an?|one|two|three|\\d+(?:\\.\\d+)?";

/** a length in words -> whole minutes, or null (pure) */
function minutesOf(text) {
  const t = " " + String(text == null ? "" : text).toLowerCase().replace(/\s+/g, " ").trim() + " ";
  let m = /(\d+) ?h(?:ours?|rs?)? ?(?:and )?(\d{1,2}) ?(?:m(?:in(?:ute)?s?)?)? /.exec(t); if (m) return +m[1] * 60 + +m[2];
  m = new RegExp(`(${NUM}) (?:hour|hr)s? and a half `).exec(t) || /(\d+) and a half hours? /.exec(t); if (m) return Math.round(num(m[1]) * 60 + 30);
  m = new RegExp(`(?: |\\()(${NUM}) ?(?:${DASH} ?\\d+(?:\\.\\d+)? ?)?(${UNIT}|days?)\\b`).exec(t);
  if (m) { const v = num(m[1]); return Math.round(/^h/.test(m[2]) ? v * 60 : /^d/.test(m[2]) ? v * 1440 : v); }
  m = /^ ~?(\d+(?:\.\d+)?) /.exec(t); return m ? Math.round(+m[1]) : null;
}

function parseWhen(text, now0) {
  const K = C(), now = now0 instanceof Date ? new Date(now0) : new Date(now0 || Date.now());
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate()), plus = (n) => new Date(base.getFullYear(), base.getMonth(), base.getDate() + n);
  let s = " " + String(text || "").toLowerCase().replace(/[’‘]/g, "'").replace(/(\d{4}-\d{2}-\d{2})t(\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?(?:z|[+-]\d{2}:?\d{2})?/g, "$1 $2")
    .replace(/[,()[\]]/g, " ").replace(/[.!?]+(?= |$)/g, (x, i, all) => (/[ap]\.m$/.test(all.slice(0, i)) ? x : " ")).replace(/\s+/g, " ").trim() + " ";
  if (!s.trim()) return { ok: false, error: "say when - e.g. \"tuesday at 3pm\", \"tomorrow 9:30\", \"20 dec 2pm\"" };
  let m, minutes = null, day = null, lastDay = null, time = null, allDay = false, repeat = null, today = false;
  const cut = (x) => { s = s.replace(x[0], " "); s = s.replace(/ {2,}/g, " "); };
  const take = (re) => { const x = re.exec(s); if (x) cut(x); return x; };

  // ---- every … (what repeats)
  if ((m = take(/ (?:every|each) (?:week ?day|working day|work ?day)s?(?= )/))) repeat = { freq: "weekly", interval: 1, byday: [1, 2, 3, 4, 5] };
  else if ((m = take(/ (?:every day|each day|everyday|daily)(?= )/))) repeat = { freq: "daily", interval: 1 };
  else if ((m = new RegExp(` (?:every|each) (second |other |2nd |third |3rd )?((?:${WD})s?(?:(?: and | & | )(?:${WD})s?)*)(?= )`).exec(s))) {
    const days = [...new Set((m[2].match(new RegExp(`\\b(?:${WD})`, "g")) || []).map(wdOf))];
    repeat = { freq: "weekly", interval: /^(second|other|2nd)/.test(m[1] || "") ? 2 : m[1] ? 3 : 1, byday: days.slice().sort() }; cut(m);
    const next = days.map((d) => (d - base.getDay() + 7) % 7).sort((a, b) => a - b)[0]; s = " " + K.WEEKDAYS[(base.getDay() + next) % 7] + s;
  } else if ((m = take(/ (?:every|each) (\d+|second|other|2nd|third)? ?(day|week|fortnight|month|year)s?(?= )/) || take(/ ()(weekly|fortnightly|monthly|yearly|annually)(?= )/))) {
    const n = !m[1] ? 1 : /^\d+$/.test(m[1]) ? +m[1] : m[1] === "third" ? 3 : 2, u = m[2];
    repeat = { freq: /^day/.test(u) ? "daily" : /^month/.test(u) ? "monthly" : /^(year|annual)/.test(u) ? "yearly" : "weekly", interval: /^fortnight/.test(u) ? 2 * n : n };
  }
  // ---- in 2 hours / in half an hour / in 3 weeks
  if ((m = take(new RegExp(` in (?:about )?(${NUM}) ?(hours?|hrs?|h|minutes?|mins?|days?|weeks?|fortnight|months?)( and a half)?(?: time)?(?= )`)) || ((x) => x && [x[0], "1", "weeks", ""])(take(/ in a week'?s time(?= )/)))) {
    const v = num(m[1]) + (m[3] ? 0.5 : 0), d = new Date(now);
    if (/^(h|mi)/.test(m[2])) { d.setMinutes(d.getMinutes() + Math.round(v * (/^h/.test(m[2]) ? 60 : 1))); d.setSeconds(0, 0); const r = d.getMinutes() % 5; if (r) d.setMinutes(d.getMinutes() + 5 - r); day = K.dayStr(d); time = [d.getHours(), d.getMinutes()]; }
    else if (/^mo/.test(m[2])) { const t = new Date(base.getFullYear(), base.getMonth() + v, 1), dim = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate(); t.setDate(Math.min(base.getDate(), dim)); day = K.dayStr(t); }
    else day = K.dayStr(plus(Math.round(v * (/^w/.test(m[2]) ? 7 : /^f/.test(m[2]) ? 14 : 1))));
  }
  // ---- a length
  if ((m = new RegExp(` for (?:about |around )?((?:${NUM}) ?(?:${UNIT})(?: (?:and )?(?:a half|\\d{1,2} ?(?:minutes?|mins?|m)?))?|\\d+h\\d{1,2}|\\d+ and a half hours?)(?= )`).exec(s)
    || / ((?:\d+(?:\.\d+)?|an|half an) ?(?:hours?|hrs?|minutes?|mins?|min)(?: (?:and )?\d{1,2} ?(?:minutes?|mins?))?)(?= )/.exec(s))) { const v = minutesOf(m[1]); if (v > 0) { minutes = v; cut(m); } }
  let forDays = 0; if ((m = take(/ for (\d+|two|three) (?:whole )?days(?= )/))) { forDays = num(m[1]); allDay = true; }
  if (take(/ (?:all[- ]day|whole day)(?= )/)) allDay = true;

  // ---- times said in words, put into figures
  s = s.replace(/ (?:noon|midday)(?= )/g, " 12:00 pm").replace(/ midnight(?= )/g, " 12:00 am")
    .replace(/ half ?past (\d{1,2})(?= )/g, " at $1:30").replace(/ (?:a )?quarter past (\d{1,2})(?= )/g, " at $1:15").replace(/ (?:a )?quarter to (\d{1,2})(?= )/g, (_x, h) => ` at ${+h === 1 ? 12 : +h - 1}:45`)
    .replace(/ (\d{1,2}) ?o'? ?clock(?= )/g, " at $1").replace(/ (\d{1,2})h(\d{2})(?= )/g, " $1:$2").replace(/ (\d{1,2}(?::\d{2})?)(?: ?ish)(?= )/g, " at $1")
    .replace(/ (?:around|about|approx|approximately|roughly|circa) (?=\d)/g, " at ").replace(/ at at /g, " at ")
    .replace(/ (?:at |@ ?)([01]\d|2[0-3])([0-5]\d)(?: ?(?:hrs?|hours))?(?= )/g, " $1:$2").replace(/ ([01]\d|2[0-3])([0-5]\d) ?(?:hrs?|hours)(?= )/g, " $1:$2")
    .replace(/ ((?!19|20)[01]\d|2[1-3])([0-5]\d)(?= )/g, " $1:$2");
  // the part of the day: "tomorrow evening at 8" - what a bare 8 means
  let part = "";
  if ((m = take(/ (?:in |on )?(?:the )?(?:(this )?(?:early |late |mid-?)?(morning|afternoon|arvo|evening|night)|(tonight))(?= )/))) { part = m[3] || m[2]; if (m[1] || m[3]) today = true; }
  else if ((m = take(/ (?:over |at |for )?lunch(?:time)?(?= )/))) part = "lunch";
  else if (take(/ (?:first thing)(?= )/)) part = "first";
  const PART = { morning: [9, 0], first: [9, 0], lunch: [12, 0], afternoon: [14, 0], arvo: [14, 0], evening: [18, 0], night: [19, 0], tonight: [19, 0] };
  /** figures + am / pm -> [h, min]; nothing said = by the part of the day, else 1 - 7 is the afternoon (1:30 - 6:30 too; "03:30" is 24-hour) */
  const clock = (h0, mi0, ap0) => {
    let h = +h0; const mi = mi0 == null || mi0 === "" ? 0 : +mi0, ap = String(ap0 || "").replace(/\./g, "");
    if (mi > 59 || h > 24 || (ap && h > 12 && ap[0] === "a")) return null;
    if (ap[0] === "p") { if (h < 12) h += 12; } else if (ap[0] === "a") { if (h === 12) h = 0; }
    else if (h <= 12 && !/^0\d/.test(String(h0))) {
      if (/morning|first/.test(part)) { /* as said */ } else if (/afternoon|arvo|evening/.test(part) && h < 12) h += 12;
      else if (/night/.test(part)) h = h === 12 ? 0 : h >= 5 ? h + 12 : h;
      else if (mi0 == null || mi0 === "" ? h >= 1 && h <= 7 : h >= 1 && h <= 6) h += 12;
    }
    return h === 24 ? [0, mi] : [h, mi];
  };
  // ---- from … to …
  const T = `(\\d{1,2})(?:[:.](\\d{2}))? ?(${AP})?`;
  if (!time && (m = new RegExp(` (from |between |at )?${T} ?(?:${DASH}|and) ?(?:at )?${T}(?= )(?! (?:${MON}))`).exec(s)) && (m[1] === "from " || m[1] === "between " || m[4] || m[7] || (m[3] && m[6]) || (+m[2] <= 12 && +m[5] <= 12 && new RegExp(` (?:today|tomorrow|${WD}) `).test(s))) && !(/ and /.test(m[0]) && m[1] !== "between ")) {
    const b = clock(m[5], m[6], m[7]); let a = clock(m[2], m[3], m[4]);
    if (a && b && !m[4] && m[7]) {   // "2-4pm", "11-1pm": the first takes the second's half unless that puts it after
      const h = +m[2] % 12, pm = /^p/.test(m[7]); a = [pm && h * 60 + +(m[3] || 0) < (+m[5] % 12) * 60 + +(m[6] || 0) ? h + 12 : pm ? (h === 0 ? 12 : h) : h, a[1]];
    } else if (a && b && m[4] && !m[7] && b[0] * 60 + b[1] <= a[0] * 60 + a[1] && +m[5] <= 12) b[0] = (b[0] + 12) % 24;
    if (a && b) { let len = b[0] * 60 + b[1] - a[0] * 60 - a[1]; if (len <= 0) len += 1440; if (len <= 16 * 60) { time = a; minutes = len; cut(m); } }
  }
  // ---- one time
  if (!time && (m = new RegExp(` (?:at |@ ?|by |from )?(\\d{1,2})[:.](\\d{2}) ?(${AP})?(?= )|` + ` (?:at |@ ?|by |from )?(\\d{1,2}) ?(${AP})(?= )`).exec(s) || new RegExp(` (?:at|@) ?(\\d{1,2})(?= )(?! (?:${MON}))`).exec(s))) {
    const t = m[4] ? clock(m[4], null, m[5]) : clock(m[1], m[2], m[3]); if (t) { time = t; cut(m); }
  }
  if (!time && (m = new RegExp(` (tomorrow|today) (\\d{1,2})(?= )(?! (?:${MON}))`).exec(s))) { const t = clock(m[2]); if (t) { time = t; s = s.replace(m[0], " " + m[1]); } }   // "tomorrow 7"
  // ---- the day
  const until = (d0, mo, y) => {   // a date of this or the next year (the coming one)
    if (!(mo >= 0 && mo < 12 && d0 >= 1 && d0 <= 31)) return null;
    let d = new Date(y || base.getFullYear(), mo, d0); if (!y && d < base) d = new Date(base.getFullYear() + 1, mo, d0);
    return d.getDate() === d0 ? d : null;
  };
  if (!day) {
    if ((m = take(/ (?:the )?day after tomorrow(?= )/))) day = K.dayStr(plus(2));
    else if ((m = take(/ (?:tomorrow|tmrw|tomoz)(?= )/))) day = K.dayStr(plus(1));
    else if ((m = take(/ today(?= )/))) day = K.dayStr(base);
    else if ((m = take(/ yesterday(?= )/))) day = K.dayStr(plus(-1));
    else if ((m = take(new RegExp(` last (${WD})(?= )`)))) day = K.dayStr(plus(-(((base.getDay() - wdOf(m[1]) + 7) % 7) || 7)));
  }
  if (!day && (m = take(/ (\d{4})-(\d{1,2})-(\d{1,2})(?= )/))) { const d = until(+m[3], +m[2] - 1, +m[1]); if (d) day = K.dayStr(d); }
  if (!day) {   // 28 - 30 dec, 28 dec to 2 jan, then 20 dec / dec 20 / 20/12
    const D = "(\\d{1,2})(?:st|nd|rd|th)?(?: of)?";
    if ((m = take(new RegExp(` (?:from )?(?:(?:${WD}) )?${D}(?: (${MON})\\.?)?(?: (\\d{4}))? ?${DASH} ?(?:(?:${WD}) )?${D} (${MON})\\.?(?: (\\d{4}))?(?= )`)))) {
      const mo2 = moOf(m[5]), mo1 = m[2] ? moOf(m[2]) : mo2, a = until(+m[1], mo1, m[3] || m[6] ? +(m[3] || m[6]) : 0); let b = a && until(+m[4], mo2, m[6] ? +m[6] : a.getFullYear()); if (b && b < a) b = until(+m[4], mo2, a.getFullYear() + 1);
      if (a) { day = K.dayStr(a); if (b && !time) lastDay = K.dayStr(b); }
    } else if ((m = take(new RegExp(` (?:the )?${D} (${MON})\\.?(?: (\\d{4}))?(?= )`)))) { const d = until(+m[1], moOf(m[2]), m[3] ? +m[3] : 0); if (d) day = K.dayStr(d); }
    else if ((m = take(new RegExp(` (${MON})\\.? (?:the )?(\\d{1,2})(?:st|nd|rd|th)?(?: (\\d{4}))?(?= )`)))) { const d = until(+m[2], moOf(m[1]), m[3] ? +m[3] : 0); if (d) day = K.dayStr(d); }
    else if ((m = take(/ (\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?= )/))) { const y = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : 0, d = until(+m[1], +m[2] - 1, y); if (d) day = K.dayStr(d); }   // dd/mm (Australia)
  }
  if (!day && /christmas|xmas|boxing|new year|easter|good friday|anzac|australia day|valentine|halloween/.test(s)) {   // days with a name
    const TS = require("./timeSense"), tz = TS.zone(), L = [base.getFullYear(), base.getFullYear() + 1].flatMap((y) => TS.datesOf(y, /^Australia/.test(tz) ? tz : tz)).filter((x) => x.date >= base);
    const names = [[/ (?:christmas|xmas) eve(?= )/, "Christmas Eve"], [/ (?:christmas|xmas)(?: day)?(?= )/, "Christmas Day"], [/ boxing day(?= )/, "Boxing Day"], [/ new year'?s?'? eve(?= )/, "New Year's Eve"], [/ new year'?s?'?(?: day)?(?= )/, "New Year's Day"],
      [/ good friday(?= )/, "Good Friday"], [/ easter(?: sunday)?(?= )/, "Easter Sunday"], [/ anzac day(?= )/, "Anzac Day"], [/ australia day(?= )/, "Australia Day"], [/ valentine'?s?(?: day)?(?= )/, "Valentine's Day"], [/ halloween(?= )/, "Halloween"]];
    for (const [re, n] of names) { const x = re.exec(s), hit = x && L.find((d) => d.name === n); if (hit) { cut(x); day = K.dayStr(hit.date); break; } }
  }
  if (!day && (m = take(/ (?:this |the |next )?(?:weekend)(?= )/))) { let a = (6 - base.getDay() + 7) % 7; if (base.getDay() === 0) a = 0; if (/next/.test(m[0])) a += 7; const d = plus(a); day = K.dayStr(d); if (!time) { allDay = true; if (d.getDay() === 6) lastDay = K.dayStr(plus(a + 1)); } }
  if (!day && (m = take(/ (?:the )?end of (?:the |this )?week(?= )/))) day = K.dayStr(plus((5 - base.getDay() + 7) % 7));
  if (!day && (m = take(/ (?:on )?(?:(?:the )(\d{1,2})(?:st|nd|rd|th)?|(\d{1,2})(?:st|nd|rd|th))(?= )/) || new RegExp(` (?:${WD}) (\\d{1,2})(?= )`).exec(s))) {   // the 28th, sat 26th, tue 5
    const nth = /\d(?:st|nd|rd|th)| the \d/.test(m[0]), n = +(m[1] || m[2]), w = new RegExp(`(?:^| )(${WD}) `).exec(m[0] + " ") || new RegExp(` (${WD})(?= )`).exec(s); let d = null;
    for (let k = 0; k < 14 && !d; k++) { const x = new Date(base.getFullYear(), base.getMonth() + k, n); if (x.getDate() === n && x >= base && (!w || x.getDay() === wdOf(w[1]) || (nth && k > 12))) d = x; if (w && !nth && k >= 1) break; }
    if (!d && nth) for (let k = 0; k < 3 && !d; k++) { const x = new Date(base.getFullYear(), base.getMonth() + k, n); if (x.getDate() === n && x >= base) d = x; }
    if (d) day = K.dayStr(d);
    else if (w && !time) { const t = clock(n); if (t) { time = t; s = s.replace(new RegExp(` ${n}(?= )`), " "); } }   // "monday 9" - no Monday the 9th near: 9 o'clock
  }
  if (!day && !time && (m = new RegExp(` (${WD}) ?${DASH} ?(${WD})(?= )`).exec(s))) {   // monday to wednesday
    let a = (wdOf(m[1]) - base.getDay() + 7) % 7; if (/ next week/.test(s)) a = (wdOf(m[1]) + 6) % 7 - (base.getDay() + 6) % 7 + 7;
    day = K.dayStr(plus(a)); lastDay = K.dayStr(plus(a + ((wdOf(m[2]) - wdOf(m[1]) + 7) % 7))); allDay = true;
  }
  if (!day && (m = new RegExp(` (?:(a week from|a week on) )?(next |this |the coming |coming |on )?(${WD})( week)?(?= )`).exec(s))) {
    const wd = wdOf(m[3]); let add = (wd - base.getDay() + 7) % 7;
    if (/ next week(?= )/.test(s)) add = (wd + 6) % 7 - (base.getDay() + 6) % 7 + 7;                       // tuesday next week (weeks start on Monday)
    else {
      // the coming one (Tim: "the first tuesday coming"); today only while the time is still ahead; "next friday" on a Thursday is not tomorrow
      const t = time || PART[part] || [9, 0], at = new Date(base); at.setHours(t[0], t[1]);
      if (add === 0 && (at <= now && !today || /next/.test(m[2] || ""))) add = 7; else if (add === 1 && /next/.test(m[2] || "")) add = 8;
      if (m[1] || m[4]) add += 7;                                                                          // "a week from friday", "tuesday week"
    }
    day = K.dayStr(plus(add));
  }
  if (!day && / next week(?= )/.test(s)) day = K.dayStr(plus(7 - (base.getDay() + 6) % 7));
  if (!time && part && !allDay) time = PART[part];
  if (!day && today) day = K.dayStr(base);
  if (day && time && /night/.test(part) && time[0] < 5) day = K.addDays(day, 1);                             // "friday night at 12" is Saturday, 12:00 am
  if (!day && time) { const at = new Date(base); at.setHours(time[0], time[1]); if (at <= now) at.setDate(at.getDate() + 1); day = K.dayStr(at); }   // a time alone: today while it is ahead, else tomorrow
  if (!day && repeat) { day = K.dayStr(base); if (repeat.byday && !repeat.byday.includes(base.getDay())) { let k = 1; while (!repeat.byday.includes((base.getDay() + k) % 7)) k++; day = K.dayStr(plus(k)); } }
  if (!day) return { ok: false, error: `could not tell when "${String(text).trim()}" is - say a day and a time, e.g. "tuesday at 3pm"` };
  if (repeat && repeat.byday && time) {   // "every weekday at 9am" said on a Saturday, or after 9: the first one still to come
    let d = K.toDate(day), k = 0; const ok = (x) => { const at = new Date(x); at.setHours(time[0], time[1]); return repeat.byday.includes(x.getDay()) && at > now; }; while (!ok(d) && k++ < 14) d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1); day = K.dayStr(d);
  }
  if (forDays > 1) lastDay = K.addDays(day, forDays - 1);
  if (allDay) time = null; else if (!time) { if (minutes == null || minutes >= 1440) allDay = true; else time = [9, 0]; }   // a length but no time: 9 am
  const start = allDay ? day : `${day}T${pad(time[0])}:${pad(time[1])}`;
  const end = allDay ? K.addDays(lastDay && lastDay > day ? lastDay : day, 1) : K.addMinutes(start, minutes || 60);
  const out = { ok: true, start, end, allDay, minutes: allDay ? null : (minutes || 60), said: K.fmtWhen({ start, end, allDay }) };
  if (K.toDate(start) - base > 300 * 864e5) out.said = out.said.replace(/^(\w{3} \d{1,2} \w{3})/, "$1 " + start.slice(0, 4));   // "20 dec" said on the 24th is next year's
  if (repeat) { out.repeat = repeat; out.said += " - " + repeatWords(repeat); }
  if (K.toDate(end) <= now) out.past = true;
  return out;
}
/** "every Mon and Wed", "every 2 weeks" (pure) */
function repeatWords(r) {
  if (!r) return "";
  const n = r.interval || 1, d = (r.byday || []).map((x) => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][x]);
  if (r.freq === "weekly" && d.join() === "Mon,Tue,Wed,Thu,Fri" && n === 1) return "every weekday";
  if (r.freq === "weekly" && d.length) return (n === 1 ? "every " : n === 2 ? "every second " : `every ${n} weeks on `) + (d.length > 1 ? d.slice(0, -1).join(", ") + " and " + d[d.length - 1] : d[0]);
  const u = { daily: "day", weekly: "week", monthly: "month", yearly: "year" }[r.freq] || "";
  return n === 1 ? "every " + u : `every ${n} ${u}s`;
}
module.exports = { parseWhen, minutesOf, repeatWords };
