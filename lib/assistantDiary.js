// bitGen Studio — lib/assistantDiary.js (3.527.0): 🗂 SAM'S VIEW OF THE DIARY - more than the next 7 days, and changes to what is in it.
// Tim (24 Dec 2026): "please do an audit of sam the assistant". Until 3.526.0 she saw 7 days and could only suggest NEW events: asked about
// the 8th of January, or when the last dentist visit was, she had nothing; asked to move or cancel an event she had no way to do it (a
// "moved" event was a second one beside the old).
//   view(text, now, o)       {week, asked: [{label, items}], found, items} - the next 7 days; the days his words name (next week, january,
//                            the 8th, last tuesday …); events his words match, up to 400 days back and ahead. Every item has a ref (e1 …)
//   lines(view, now)         the asked / found parts of her prompt (pure on the view)
//   rangesAsked(text, now)   [{label, from, to}] - the days named in his words (pure)
//   parseChanges(reply, items, now, o) -> {text, changes: [{act: move | cancel, ref, cal, uid, occ, repeat, title, was, start, end, allDay,
//                            said, error?, clash?}]} - her CHANGE: / CANCEL: lines (pure but for o.range). Cards - nothing changes without his ✓
//   clash(start, end, allDay, skip, range)   what is already on then ("Board meeting, 2:00 pm") or ""
//   wantsRing(text)          "remind me …" - the event rings at its start
//   move(o) / cancel(o)      the calendar changed (one time of a repeating event: that one alone)
"use strict";
const C = () => require("./calendar"), S = () => require("./calendarStore");
const AGE = 400, MAX_FOUND = 8, MAX_ASKED = 30;
const STOP = new Set(("the and for are but not you all any can had her was one our out day get has him his how man new now old see two way who did its let put say she too use that with have this will your from they know want been "
  + "some time very when come here just like long make many over such take than them well were what about would there their which could other into more only also then these thing think where after back being does doing going "
  + "really should still those because yes yeah okay hello hey thanks thank please tim sam calendar diary event events appointment appointments meeting book booked schedule scheduled remind reminder move change cancel cancelled delete "
  + "today tomorrow yesterday tonight week weeks month months year monday tuesday wednesday thursday friday saturday sunday morning afternoon evening next last free busy anything something everything got need moved add put "
  + "january february march april may june july august september october november december").split(" "));
const norm = (w) => w.replace(/'s$/, "").replace(/(?:es|s)$/, "");
const words = (t) => [...new Set((String(t || "").toLowerCase().replace(/[’‘]/g, "'").match(/[\p{L}\p{N}][\p{L}\p{N}']{2,}/gu) || []).filter((w) => !STOP.has(w)).map(norm).filter((w) => w.length >= 3))];

function rangesAsked(text, now0) {
  const K = C(), now = now0 instanceof Date ? now0 : new Date(now0 || Date.now()), t = " " + String(text || "").toLowerCase().replace(/[’‘]/g, "'") + " ";
  const today = K.dayStr(now), mon = K.weekStart(today, 1), out = [];
  const add = (label, from, to) => { if (!out.some((r) => r.from === from && r.to === to)) out.push({ label, from, to }); };
  const month = (y, m) => { const a = new Date(y, m, 1), b = new Date(y, m + 1, 1); return [K.dayStr(a), K.dayStr(b)]; };
  if (/\blast week\b/.test(t)) add("last week", K.addDays(mon, -7), mon);
  if (/\bthis week\b/.test(t)) add("this week", mon, K.addDays(mon, 7));
  if (/\bnext week\b/.test(t)) add("next week", K.addDays(mon, 7), K.addDays(mon, 14));
  if (/\b(?:week after next|following week)\b/.test(t)) add("the week after next", K.addDays(mon, 14), K.addDays(mon, 21));
  if (/\b(?:fortnight|(?:two|2|couple of) weeks)\b/.test(t)) add("the next 2 weeks", today, K.addDays(today, 15));
  if (/\blast month\b/.test(t)) add("last month", ...month(now.getFullYear(), now.getMonth() - 1));
  if (/\bthis month\b/.test(t)) add("this month", ...month(now.getFullYear(), now.getMonth()));
  if (/\bnext month\b/.test(t)) add("next month", ...month(now.getFullYear(), now.getMonth() + 1));
  const day = K.parseWhen(text, now);
  // "did I have anything on 3 december / on the 3rd / on tuesday?" - the one before, not the next
  if (day.ok && !day.past && day.start.slice(0, 10) > today && /\b(?:did|was|were|had|happened)\b/.test(t)) {
    const d = K.toDate(day.start.slice(0, 10)), mon3 = K.MONTHS[d.getMonth()].slice(0, 3);
    if (new RegExp(`\\b${mon3}`).test(t)) d.setFullYear(d.getFullYear() - 1); else if (/\d(?:st|nd|rd|th)\b/.test(t)) d.setMonth(d.getMonth() - 1); else if (new RegExp(`\\b${K.WEEKDAYS[d.getDay()].slice(0, 3)}`).test(t)) d.setDate(d.getDate() - 7);
    if (d < now) { day.start = K.dayStr(d); day.end = K.addDays(day.start, 1); day.allDay = true; }
  }
  const named = K.MONTHS.findIndex((x) => new RegExp(`\\b(?:in|for|during|of|this|next|last|all|over|about)\\s+(?:${x}|${x.slice(0, 3)})\\b(?!\\s+(?:the\\s+)?\\d)`).test(t) && !new RegExp(`\\d(?:st|nd|rd|th)?\\s+(?:of\\s+)?${x.slice(0, 3)}`).test(t));
  if (named >= 0) { const past = /\b(?:last|did|was|were|had)\b/.test(t), y = now.getFullYear() + (past ? (named > now.getMonth() ? -1 : 0) : named < now.getMonth() ? 1 : 0); add(K.MONTHS[named].replace(/^./, (c) => c.toUpperCase()), ...month(y, named)); }
  else if (day.ok && !/\b(?:next|last|this) (?:week|month)\b/.test(t.replace(new RegExp("\\b(?:mon|tues|wednes|thurs|fri|satur|sun)day next week\\b"), ""))) { const a = day.start.slice(0, 10), b = K.addDays(day.allDay ? K.addDays(day.end, -1) : a, 1); add(K.fmtWhen({ start: a, end: b, allDay: true }).replace(/ \((?:all day|\d+ days)\)$/, ""), a, b > a ? b : K.addDays(a, 1)); }
  return out;
}

function view(text, now0, o) {
  const K = C(), x = o || {}, now = now0 instanceof Date ? now0 : new Date(now0 || Date.now()), range = x.range || ((a, b) => S().range(a, b));
  const today = K.dayStr(now), key = (e) => e.uid + "|" + e.occ, seen = new Map(), items = [];
  const ref = (e) => { const k = key(e); if (!seen.has(k)) { const it = Object.assign({}, e, { ref: "e" + (items.length + 1) }); seen.set(k, it); items.push(it); } return seen.get(k); };
  const week = range(today, K.addDays(today, 7)).filter((e) => K.toDate(e.end) > now).slice(0, 60).map(ref);
  const asked = [];
  for (const r of rangesAsked(text, now)) {
    if (r.from >= today && r.to <= K.addDays(today, 7)) continue;                                   // in the 7 days already
    const L = range(r.from, r.to).slice(0, MAX_ASKED + 1);
    asked.push({ label: r.label, from: r.from, to: r.to, more: L.length > MAX_ASKED, items: L.slice(0, MAX_ASKED).map(ref) });
  }
  // events his words name, however far off: the next ones first, then the latest past one (a repeating event: its next 2 and its last)
  const W = words(text + (x.context ? " " + x.context : "")); let found = [];
  if (W.length) {
    const hits = range(K.addDays(today, -AGE), K.addDays(today, AGE)).filter((e) => { const have = words(`${e.title} ${e.location || ""}`); return W.some((w) => have.includes(w)); });
    const by = new Map(); for (const e of hits) { const k = e.uid; if (!by.has(k)) by.set(k, []); by.get(k).push(e); }
    for (const L of by.values()) { const ahead = L.filter((e) => K.toDate(e.end) > now), gone = L.filter((e) => K.toDate(e.end) <= now); found.push(...ahead.slice(0, 2), ...gone.slice(-1)); }
    const dist = (e) => { const d = K.toDate(e.start) - now; return d >= 0 ? d : -d * 1.5; };
    found = found.sort((a, b) => dist(a) - dist(b)).filter((e) => !seen.has(key(e))).slice(0, MAX_FOUND).sort((a, b) => K.toDate(a.start) - K.toDate(b.start)).map(ref);
  }
  return { week, asked, found, items };
}
/** one event as a line of her prompt; a date in another year says the year (pure) */
function line(e, now) {
  const K = C(), y = String(e.start).slice(0, 4), w = K.fmtWhen(e);
  return `- ${e.ref ? "[" + e.ref + "] " : ""}${now && y !== String(now.getFullYear()) ? w.replace(/^(\w{3} \d{1,2} \w{3})/, "$1 " + y) : w}: ${e.title}${e.location ? " (" + e.location + ")" : ""}${e.status === "tentative" ? " [tentative - not agreed yet]" : ""}${e.repeat ? " [repeats]" : ""}${e.calName && e.calName !== "My calendar" ? " - " + e.calName : ""}`;
}
function lines(v, now) {
  const L = [];
  for (const a of v.asked || []) L.push(`ALSO ASKED ABOUT - ${a.label} (${a.from}${a.to > C().addDays(a.from, 1) ? " to " + C().addDays(a.to, -1) : ""}):\n` + (a.items.length ? a.items.map((e) => line(e, now)).join("\n") + (a.more ? "\n- (and more)" : "") : "- nothing in the calendar then"));
  if ((v.found || []).length) L.push("OTHER EVENTS HIS WORDS NAME (up to a year back and ahead):\n" + v.found.map((e) => line(e, now) + (C().toDate(e.end) <= now ? " [past]" : "")).join("\n"));
  return L.join("\n\n");
}
const RULE = "TO MOVE OR TAKE OUT an event that is in the calendar (its number is in [ ]) write a line of its own at the end of your answer:\n"
  + "CHANGE: <e number> | <the new time in plain words>\nCANCEL: <e number>\n"
  + "Tim sees it as a card and it happens only when he presses ✓ - never say it is moved or cancelled before that. Do not use SUGGEST for an event that is already there.";

/** what is already on in [start, end) - "Board meeting, 2:00 pm" ("" = free, or all day) */
function clash(start, end, allDay, skip, range) {
  if (allDay || !start || !end) return "";
  const K = C(), a = K.toDate(start), b = K.toDate(end); let L = [];
  try { L = (range || ((f, t) => S().range(f, t)))(start.slice(0, 10), K.addDays(end.slice(0, 10), 1)); } catch (e) { return ""; }
  const hit = L.filter((e) => !e.allDay && K.toDate(e.start) < b && K.toDate(e.end) > a && !(skip && e.uid === skip.uid && (!skip.occ || !e.repeat || e.occ === skip.occ)));
  return hit.slice(0, 2).map((e) => `${e.title}, ${K.fmtWhen(e).split(", ")[1].split(" - ")[0]}`).join(" + ") + (hit.length > 2 ? " …" : "");
}
const wantsRing = (text) => /\b(?:remind(?:er)?s?|don'?t let me forget|make sure i (?:don'?t )?|alert me|nudge me|wake me)\b/i.test(String(text || "").replace(/[’‘]/g, "'"));
let n = 0;
const id = () => "c" + Date.now().toString(36) + (n = (n + 1) % 1296).toString(36).padStart(2, "0");

function parseChanges(reply, items, now0, o) {
  const K = C(), x = o || {}, now = now0 instanceof Date ? now0 : new Date(now0 || Date.now()), by = new Map((items || []).map((e) => [e.ref, e])), changes = [], keep = [];
  for (const ln of String(reply || "").split(/\r?\n/)) {
    const m = /^[\s*_`>•.)\d-]*(CHANGE|MOVE|CANCEL|DELETE)[*_`]*\s*:[\s*_`]*\[?(e\d+)\]?[*_`]*\s*(?:(?:\||→|->|to\b|-)\s*(.*?))?[*_`]*\s*$/i.exec(ln);
    if (!m || !/^[\s*_`>•.)\d-]*[A-Z]/.test(ln)) { keep.push(ln); continue; }
    const e = by.get(m[2].toLowerCase()), act = /^(cancel|delete)$/i.test(m[1]) ? "cancel" : "move";
    if (!e || changes.length >= 5 || changes.some((c) => c.ref === e.ref)) continue;
    const c = { id: id(), act, ref: e.ref, cal: e.cal, uid: e.uid, occ: e.occ, repeat: !!e.repeat, title: e.title, was: K.fmtWhen(e), wasStart: e.start };
    if (act === "move") Object.assign(c, retime(e, String(m[3] || ""), now, x.range));
    changes.push(c);
  }
  return { text: keep.join("\n").replace(/\n{3,}/g, "\n\n").trim(), changes };
}
/** an event at another time, from words: a day alone keeps its time of day, its length stays unless one is said -> {start, end, allDay, said, clash} | {error} */
function retime(e, w, now, range) {
  const K = C(), r = K.parseWhen(w, now); if (!r.ok) return { error: r.error };
  let { start, end, allDay } = r; const len = K.minutesBetween(e.start, e.end), saidLen = require("./whenWords").minutesOf(" " + w.replace(/^.*?\bfor\b/i, "for")) && /\bfor\b|\d ?(?:-|–|to|until) ?\d/i.test(w);
  if (allDay && !e.allDay && !/all[- ]day/i.test(w)) { start = start + e.start.slice(10); allDay = false; end = K.addMinutes(start, len); }
  else if (!allDay && !e.allDay && !saidLen) {
    // "at 4" for an event another day: that day at 4
    if (!/\b(?:mon|tue|wed|thu|fri|sat|sun|today|tomorrow|tonight|next|week|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|the \d|\d{1,2}(?:st|nd|rd|th)|\d\/\d|\d{4}-|in \w+|christmas|boxing|easter|new year)/i.test(w)) start = e.start.slice(0, 10) + start.slice(10);
    end = K.addMinutes(start, len);
  } else if (allDay && e.allDay && len > 1440 && K.minutesBetween(start, end) === 1440) end = K.addMinutes(start, len);
  const out = { start, end, allDay, said: K.fmtWhen({ start, end, allDay }) };
  if (K.toDate(end) <= now) return Object.assign(out, { error: "that time has already gone" });
  out.clash = clash(start, end, allDay, e, range); return out;
}

/** ✓: the event moved. A repeating event: this one time goes to a new event of its own, the others stay */
function move(o) {
  const st = o.store || S(), f = st.find(String(o.uid || "")); if (!f) throw Object.assign(new Error("that event is not in the calendar any more"), { status: 404 });
  if (!C().toDate(String(o.start || ""))) throw Object.assign(new Error("start: a local date-time (2026-12-16T10:00) or day"), { status: 400 });
  const t = { start: String(o.start), end: o.end ? String(o.end) : undefined, allDay: !!o.allDay };
  if (f.event.repeat && o.occ) {
    st.del(f.cal, f.event.uid, String(o.occ));
    const e = Object.assign({}, f.event, t, { repeat: null, exdates: [] }); delete e.uid; delete e.created; return st.upsert(f.cal, e);
  }
  return st.upsert(f.cal, Object.assign({}, f.event, t));
}
function cancel(o) {
  const st = o.store || S(), f = st.find(String(o.uid || "")); if (!f) throw Object.assign(new Error("that event is not in the calendar any more"), { status: 404 });
  return st.del(f.cal, f.event.uid, f.event.repeat && o.occ ? String(o.occ) : null);
}
module.exports = { AGE, MAX_FOUND, words, rangesAsked, view, line, lines, RULE, clash, wantsRing, id, parseChanges, retime, move, cancel };
