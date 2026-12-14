#!/usr/bin/env node
/* bitGen Studio — 3.381.0 unit tests: 📅 BITGEN'S OWN CALENDAR - the words ("tuesday at 3pm" = the coming Tuesday), repeats, reminders,
 * iCalendar both ways (lib/calendar.js), the files (lib/calendarStore.js in a temp folder), the routes (routes/calendar.js, called
 * in-process) and the docker's pure layout (ext/calendardock/calendardock.js).
 * Tim: "we need to create a calendar inside bitgen" / "for the calendar we will build one for bitgen not worry about outlook". */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "cal381-"));
process.env.BITGEN_CALENDAR_DIR = TMP;
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const C = require(path.join(ROOT, "lib", "calendar.js"));
const S = require(path.join(ROOT, "lib", "calendarStore.js"));
const K = require(path.join(ROOT, "ext", "calendardock", "calendardock.js"));

// ---- the words: "now" is Monday 14 Dec 2026, 10:00
const NOW = new Date(2026, 11, 14, 10, 0);
const P = (t, n) => C.parseWhen(t, n || NOW);
check("\"make it tuesday at 3pm\" = the coming Tuesday at 3 pm, an hour (Tim's words)", P("make it tuesday at 3pm").start === "2026-12-15T15:00" && P("make it tuesday at 3pm").end === "2026-12-15T16:00");
check("a weekday that is today: today while the time is ahead (monday at 11), else next week (monday at 9)", P("monday at 11").start === "2026-12-14T11:00" && P("monday at 9").start === "2026-12-21T09:00");
check("\"next monday 3pm\" on a Monday = a week on; \"tue 3:30pm for 30 min\" = 30 minutes", P("next monday 3pm").start === "2026-12-21T15:00" && P("tue 3:30pm for 30 min").end === "2026-12-15T16:00");
check("tomorrow 9:30 / today 4pm / in 2 hours (to the next 5 minutes) / noon / at 3 (= 3 pm)",
  P("tomorrow 9:30").start === "2026-12-15T09:30" && P("today 4pm").start === "2026-12-14T16:00" && P("in 2 hours").start === "2026-12-14T12:00" && P("noon").start === "2026-12-14T12:00" && P("at 3").start === "2026-12-14T15:00");
check("dates: 20 dec 2pm, dec 31st 2027 at 11:59pm, 25/12 (day first - Australia), 2026-12-24 18:00",
  P("20 dec 2pm").start === "2026-12-20T14:00" && P("dec 31st 2027 at 11:59pm").start === "2027-12-31T23:59" && P("25/12").start === "2026-12-25" && P("25/12").allDay && P("2026-12-24 18:00").start === "2026-12-24T18:00");
check("a date already past this year = next year (3 jan)", P("3 jan 10am").start === "2027-01-03T10:00");
check("all day: \"friday all day\", a day alone (in 3 days), a length alone starts 9 am (next friday for 2 hours)",
  P("friday all day").start === "2026-12-18" && P("friday all day").end === "2026-12-19" && P("in 3 days").allDay && P("next friday for 2 hours").start === "2026-12-18T09:00" && P("next friday for 2 hours").end === "2026-12-18T11:00");
check("a time alone already past = tomorrow (8am at 10:00)", P("8am").start === "2026-12-15T08:00");
check("nonsense is refused in words, never a guess", !P("whenever").ok && /say a day and a time/.test(P("whenever").error) && !P("").ok);
check("said back for the box: \"Tue 15 Dec, 3:00 pm - 4:00 pm\"", P("tuesday at 3pm").said === "Tue 15 Dec, 3:00 pm - 4:00 pm", P("tuesday at 3pm").said);

// ---- events and repeats
const ev = (o) => C.normEvent(o, NOW.getTime());
check("normEvent: an hour by default, a title, all day ends the day AFTER, a bad start = null",
  ev({ start: "2026-12-15T15:00" }).end === "2026-12-15T16:00" && ev({ start: "2026-12-15T15:00" }).title === "(no title)" && ev({ start: "2026-12-20", allDay: true }).end === "2026-12-21" && ev({ start: "soon" }) === null);
const gym = ev({ title: "Gym", start: "2026-12-14T07:00", repeat: { freq: "weekly", byday: ["MO", "WE", "FR"] }, remind: [15] });
const occ = C.expand([gym], "2026-12-14", "2026-12-28").map((o) => o.start);
check("weekly on Mon / Wed / Fri: six times in two weeks", occ.join() === "2026-12-14T07:00,2026-12-16T07:00,2026-12-18T07:00,2026-12-21T07:00,2026-12-23T07:00,2026-12-25T07:00", occ);
const rent = ev({ title: "Rent", start: "2026-01-31", allDay: true, repeat: { freq: "monthly" } });
check("monthly on the 31st skips the shorter months (as iCalendar does)", C.expand([rent], "2026-01-01", "2027-01-01").map((o) => o.start).join() === "2026-01-31,2026-03-31,2026-05-31,2026-07-31,2026-08-31,2026-10-31,2026-12-31");
const bday = ev({ title: "Leap", start: "2024-02-29", allDay: true, repeat: { freq: "yearly" } });
check("yearly on 29 Feb: only leap years", C.expand([bday], "2024-01-01", "2033-01-01").map((o) => o.start.slice(0, 4)).join() === "2024,2028,2032");
const two = ev({ title: "x", start: "2026-12-14T08:00", repeat: { freq: "daily", interval: 2, count: 3 } });
const til = ev({ title: "y", start: "2026-12-14T08:00", repeat: { freq: "daily", until: "2026-12-16" } });
check("every 2 days, 3 times; daily until the 16th (inclusive)", C.expand([two], "2026-12-01", "2027-01-01").map((o) => o.start.slice(8, 10)).join() === "14,16,18" && C.expand([til], "2026-12-01", "2027-01-01").length === 3);
const ex = ev(Object.assign({}, gym, { exdates: ["2026-12-16T07:00"] }));
check("an exception takes one time out", !C.expand([ex], "2026-12-14", "2026-12-21").some((o) => o.start === "2026-12-16T07:00") && C.expand([ex], "2026-12-14", "2026-12-21").length === 2);
const trip = ev({ title: "Trip", start: "2026-12-20", end: "2026-12-23", allDay: true });
check("a 3-day trip shows in a range that starts in its middle; an event ending exactly at the range start does not",
  C.expand([trip], "2026-12-21", "2026-12-22").length === 1 && C.expand([ev({ start: "2026-12-13T23:00", end: "2026-12-14T00:00" })], "2026-12-14", "2026-12-15").length === 0);
check("fmtWhen: all day / several days", C.fmtWhen(trip) === "Sun 20 Dec (3 days)" && C.fmtWhen(ev({ start: "2026-12-20", allDay: true })) === "Sun 20 Dec (all day)");

// ---- reminders
const at = (h, m, d) => new Date(2026, 11, d || 16, h, m).getTime();
const due = C.dueReminders([gym], at(6, 40), at(6, 46));
check("a 15-minute reminder of the Wednesday 7:00 gym is due between 6:40 and 6:46 (once)", due.length === 1 && due[0].start === "2026-12-16T07:00" && due[0].at === at(6, 45) && due[0].minutes === 15, due);
check("…and not again in the next minute", C.dueReminders([gym], at(6, 46), at(6, 47)).length === 0);
const allR = ev({ title: "Bin day", start: "2026-12-17", allDay: true, remind: [0] });
check("an all-day reminder rings at 9 am that day", C.dueReminders([allR], at(8, 59, 17), at(9, 0, 17)).length === 1);

// ---- iCalendar
const long = ev({ title: "Café meeting, with notes; and a comma", start: "2026-12-18T10:00", notes: "line one\nline two — ünïcödé ".repeat(6), location: "Pattaya, TH", remind: [30], status: "tentative" });
const ics = C.toICS({ name: "Tim's", events: [gym, rent, long] });
check("toICS: CRLF lines no longer than 75 bytes, a VCALENDAR with PRODID, floating and VALUE=DATE times, RRULE + BYDAY, VALARM",
  /^BEGIN:VCALENDAR\r\n/.test(ics) && ics.split("\r\n").every((l) => Buffer.byteLength(l) <= 75) && /PRODID:-\/\/bitGen Studio/.test(ics)
  && /DTSTART:20261214T070000\r\n/.test(ics) && /DTSTART;VALUE=DATE:20260131/.test(ics) && /RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR/.test(ics) && /TRIGGER:-PT15M/.test(ics) && /STATUS:TENTATIVE/.test(ics));
const back = C.fromICS(ics), lb = back.events.find((e) => e.uid === long.uid);
check("…and back: the same events (title with ; and , and notes with new lines and accents unfolded / unescaped, the reminder, tentative)",
  back.name === "Tim's" && back.events.length === 3 && lb.title === long.title && lb.notes === long.notes.replace(/\r\n?/g, "\n").slice(0, 4000) && lb.location === "Pattaya, TH" && lb.remind[0] === 30 && lb.status === "tentative"
  && JSON.stringify(back.events.find((e) => e.uid === gym.uid).repeat) === JSON.stringify(gym.repeat), lb);
const GOOG = ["BEGIN:VCALENDAR", "X-WR-CALNAME:Work", "BEGIN:VEVENT", "UID:abc@google.com", "DTSTART:20261215T050000Z", "DURATION:PT90M", "SUMMARY:Stand-up",
  "RRULE:FREQ=WEEKLY;BYDAY=TU,TH;COUNT=4", "BEGIN:VALARM", "TRIGGER:-P1D", "ACTION:DISPLAY", "END:VALARM", "END:VEVENT",
  "BEGIN:VEVENT", "UID:tz1", "DTSTART;TZID=Australia/Sydney:20261220T090000", "DTEND;TZID=Australia/Sydney:20261220T093000", "SUMMARY:Call", "END:VEVENT",
  "BEGIN:VEVENT", "UID:od", "DTSTART;VALUE=DATE:20261224", "SUMMARY:Christmas Eve", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
const g = C.fromICS(GOOG), su = g.events.find((e) => e.uid === "abc@google.com"), utc = new Date(Date.UTC(2026, 11, 15, 5, 0));
check("import: a UTC time becomes this computer's time, DURATION gives the end, COUNT / BYDAY kept, a -P1D alarm = 1440 min",
  su.start === C.dtStr(utc) && C.minutesBetween(su.start, su.end) === 90 && su.repeat.count === 4 && su.repeat.byday.join() === "2,4" && su.remind[0] === 1440, su);
check("import: a TZID time read as written (and said in the notes); a date with no end = one day", g.events.find((e) => e.uid === "tz1").start === "2026-12-20T09:00"
  && g.notes.some((n) => /time zone/.test(n)) && g.events.find((e) => e.uid === "od").end === "2026-12-25" && g.name === "Work", g.notes);

// ---- the files
const L0 = S.list();
check("store: the first look makes \"My calendar\" (personal.ics) in the calendar folder", L0.length === 1 && L0[0].id === "personal" && L0[0].name === "My calendar" && fs.existsSync(path.join(TMP, "personal.ics")));
const work = S.create("Work stuff");
check("store: a new calendar gets its own file, id and another colour", work.id === "work-stuff" && work.color !== L0[0].color && S.list().length === 2);
const a = S.upsert("personal", { title: "Dentist", start: "2026-12-15T15:00", remind: [60] });
const a2 = S.upsert("personal", { uid: a.uid, title: "Dentist (moved)", start: "2026-12-16T11:00" });
check("store: upsert adds, then changes the same event (uid kept, created kept, the reminder kept)", a2.uid === a.uid && a2.created === a.created && a2.title === "Dentist (moved)" && S.load("personal").events.length === 1 && a2.remind[0] === 60);
const r1 = S.upsert("work-stuff", { title: "Stand-up", start: "2026-12-14T09:00", minutes: 15, repeat: { freq: "daily", count: 5 } });
const rg = S.range("2026-12-14", "2026-12-21");
check("store: range = every calendar's occurrences with the calendar's id / name / colour, sorted", rg.length === 6 && rg[0].title === "Stand-up" && rg[0].cal === "work-stuff" && rg[0].color === work.color && rg.some((o) => o.title === "Dentist (moved)" && o.calName === "My calendar"), rg.map((o) => o.title + o.start));
check("store: range of one calendar only", S.range("2026-12-14", "2026-12-21", ["personal"]).length === 1);
S.del("work-stuff", r1.uid, "2026-12-15T09:00");
check("store: deleting ONE time of a repeat = an exception; the others stay", S.range("2026-12-14", "2026-12-21", ["work-stuff"]).length === 4 && S.load("work-stuff").events[0].exdates.includes("2026-12-15T09:00"));
check("store: due() across calendars - the dentist's 1-hour reminder at 10:00", (() => { const d = S.due(new Date(2026, 11, 16, 9, 59).getTime(), new Date(2026, 11, 16, 10, 0).getTime()); return d.length === 1 && d[0].title === "Dentist (moved)" && d[0].cal === "personal"; })());
const imp = S.importIcs("work-stuff", GOOG), imp2 = S.importIcs("work-stuff", GOOG);
check("store: import merges by UID (3 new, then 3 updated), notes passed on", imp.added === 3 && imp.changed === 0 && imp2.added === 0 && imp2.changed === 3 && imp.notes.length >= 1 && S.load("work-stuff").events.length === 4);
const exp = S.exportIcs("work-stuff");
check("store: export = the calendar as .ics text that reads back the same", exp.name === "Work stuff" && C.fromICS(exp.text).events.length === 4);
S.update("work-stuff", { name: "Work", color: "#123456" });
check("store: rename + recolour kept in the file (X-BITGEN-COLOR)", S.load("work-stuff").name === "Work" && S.load("work-stuff").color === "#123456" && /X-BITGEN-COLOR:#123456/.test(fs.readFileSync(path.join(TMP, "work-stuff.ics"), "utf8")));
S.remove("work-stuff");
check("store: remove moves the file to calendar/removed/ (never deleted); the last calendar stays", !fs.existsSync(path.join(TMP, "work-stuff.ics")) && fs.readdirSync(path.join(TMP, "removed")).length === 1
  && (() => { try { S.remove("personal"); return false; } catch (e) { return /last calendar/.test(e.message) && e.status === 400; } })());
check("store: a bad id is a 404, never a path outside the folder", (() => { try { S.load("../x"); return false; } catch (e) { return e.status === 404; } })());
check("store: no stray temp files left", !fs.readdirSync(TMP).some((f) => /\.tmp/.test(f)));

// ---- the routes, called in-process (no server started)
const H = {}; const app = { get: (p, ...f) => { H["GET " + p] = f[f.length - 1]; }, post: (p, ...f) => { H["POST " + p] = f[f.length - 1]; } };
require(path.join(ROOT, "routes", "calendar.js")).mount(app);
const call = (k, q, body, params) => { let out = null; const res = { statusCode: 200, headers: {}, status(c) { this.statusCode = c; return this; }, json(j) { out = { code: this.statusCode, j }; }, setHeader(a, b) { this.headers[a] = b; }, send(t) { out = { code: this.statusCode, text: t, headers: this.headers }; } };
  H[k]({ query: q || {}, body: body || {}, params: params || {} }, res); return out; };
check("routes: GET cals, POST event, GET events, POST parse, GET due, export, import, delete - all mounted",
  ["GET /api/calendar/cals", "POST /api/calendar/cals", "POST /api/calendar/cals/:id", "POST /api/calendar/cals/:id/remove", "GET /api/calendar/events", "POST /api/calendar/event", "POST /api/calendar/event/delete",
    "POST /api/calendar/parse", "GET /api/calendar/due", "GET /api/calendar/export", "POST /api/calendar/import"].every((k) => typeof H[k] === "function"), Object.keys(H));
const pr = call("POST /api/calendar/parse", null, { text: "tuesday at 3pm", now: NOW.getTime() });
check("routes: parse uses the page's clock (now) - Tuesday 15 Dec 3 pm", pr.j.ok && pr.j.start === "2026-12-15T15:00", pr);
const fam = call("POST /api/calendar/cals", null, { name: "Family" }).j.cal;
const added = call("POST /api/calendar/event", null, { cal: "personal", event: { title: "Lunch", start: "2026-12-17T12:00" } }).j.event;
call("POST /api/calendar/event", null, { cal: fam.id, event: { uid: added.uid, title: "Lunch with Lili", start: "2026-12-17T12:30" } });
check("routes: changing an event's calendar moves it (gone from the old one)", !S.load("personal").events.some((e) => e.uid === added.uid) && S.load(fam.id).events.some((e) => e.uid === added.uid && e.title === "Lunch with Lili"));
const evs = call("GET /api/calendar/events", { from: "2026-12-14", to: "2026-12-21", cals: fam.id + ",personal" });
check("routes: events of the shown calendars in the week", evs.code === 200 && evs.j.events.length === 2, evs);
check("routes: a bad range is a 400 in words", call("GET /api/calendar/events", { from: "x", to: "y" }).code === 400);
const ex1 = call("GET /api/calendar/export", { cal: fam.id });
check("routes: export is a text/calendar download named after the calendar", /text\/calendar/.test(ex1.headers["Content-Type"]) && /family\.ics/.test(ex1.headers["Content-Disposition"]) && /SUMMARY:Lunch with Lili/.test(ex1.text));
check("routes: import of a file with no events = a 400 in words", call("POST /api/calendar/import", null, { cal: "personal", ics: "BEGIN:VCALENDAR\r\nEND:VCALENDAR" }).code === 400);
const dd = call("GET /api/calendar/due", { from: String(new Date(2026, 11, 16, 9, 59).getTime()), to: String(new Date(2026, 11, 16, 10, 0).getTime()) });
check("routes: due returns the reminders in the window", dd.j.due.length === 1 && dd.j.due[0].title === "Dentist (moved)", dd);
check("routes: delete", call("POST /api/calendar/event/delete", null, { cal: fam.id, uid: added.uid }).j.gone === 1 && !S.load(fam.id).events.length);

// ---- the docker's pure parts
const md = K.monthDays("2026-12-16");
check("month page: 42 days from the Monday on or before the 1st (30 Nov 2026)", md.length === 42 && md[0] === "2026-11-30" && md[41] === "2027-01-10");
check("ranges: day / week (Monday to Monday) / month page", JSON.stringify(K.rangeOf("day", "2026-12-16")) === JSON.stringify({ from: "2026-12-16", to: "2026-12-17" })
  && JSON.stringify(K.rangeOf("week", "2026-12-16")) === JSON.stringify({ from: "2026-12-14", to: "2026-12-21" }) && K.rangeOf("month", "2026-12-16").to === "2027-01-11");
check("◀ ▶: a day, a week, a month (to the 1st)", K.shift("day", "2026-12-31", 1) === "2027-01-01" && K.shift("week", "2026-12-16", -1) === "2026-12-09" && K.shift("month", "2026-01-31", 1) === "2026-02-01");
check("titles", K.titleOf("week", "2026-12-16") === "14 - 20 Dec 2026" && K.titleOf("week", "2026-12-30") === "28 Dec - 3 Jan 2027" && K.titleOf("month", "2026-12-16") === "December 2026" && K.titleOf("day", "2026-12-16") === "Wed 16 Dec 2026");
const lay = K.layoutDay([{ start: "2026-12-16T09:00", end: "2026-12-16T10:00" }, { start: "2026-12-16T09:30", end: "2026-12-16T11:00" }, { start: "2026-12-16T12:00", end: "2026-12-16T12:05" }, { start: "2026-12-15T23:00", end: "2026-12-16T01:00" }, { start: "2026-12-16", end: "2026-12-17", allDay: true }], "2026-12-16");
check("day layout: overlapping events side by side (2 columns), a lone one full width, short ones at least 15 min tall, last night's tail from midnight, all-day left out",
  lay.length === 4 && lay.filter((b) => b.cols === 2).length === 2 && lay.find((b) => b.top === 720).cols === 1 && lay.find((b) => b.top === 720).height === 15 && lay[0].top === 0 && lay[0].height === 60, lay.map((b) => [b.top, b.height, b.col, b.cols]));
check("the docker: ext.json order 93 (beside ✉ Mail), its page + script", JSON.parse(fs.readFileSync(path.join(ROOT, "ext", "calendardock", "ext.json"), "utf8")).order === 93 && /id="calendardock"/.test(fs.readFileSync(path.join(ROOT, "ext", "calendardock", "dock.html"), "utf8")));
check("calendar/ is gitignored (your events never go in the repo) in both copies", /^calendar\/$/m.test(fs.readFileSync(path.join(ROOT, ".gitignore"), "utf8")) && /^calendar\/$/m.test(fs.readFileSync(path.join(ROOT, "misc", "_gitignore"), "utf8")));
fs.rmSync(TMP, { recursive: true, force: true });
console.log(`RESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
