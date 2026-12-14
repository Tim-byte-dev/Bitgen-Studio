// bitGen Studio — lib/assistantCal.js (3.382.0): 🗂 THE ASSISTANT SEES THE CALENDAR AND SUGGESTS EVENTS (claude/PROPOSAL-ASSISTANT.md
// step 2, the calendar half). Tim (14 Dec, verbatim): "can we have an option to give one of my specialists access to my email and
// calendar,so it can become my personal assistant?"; his answers: a NEW "Assistant" character with its own LLM + memory; events: "it can
// suggest an event and time and i can agree, say make it another time (make it tuesday at 3pm the is be the first tuesday coming) or
// don't worry about it"; and "for the calendar we will build one for bitgen not worry about outlook".
//
// A character whose profile has assistant: true gets, in its talk (lib/characterMind.js talk()), the next 7 days of bitGen's calendar
// (lib/calendarStore.js) and one way to propose an event - a line of its own:
//     SUGGEST: <title> | <when, in words: tuesday at 3pm> | <minutes, optional>
// The line never reaches the chat: it comes back as a suggestion (its time worked out by lib/calendar.js parseWhen) that the page shows
// as a card - ✓ Agree / ✎ another time (in words) / ✗ Don't worry about it. Nothing is put in the calendar without Tim's ✓.
//   PERSONA, NAME                  the starter "Assistant" character
//   contextBlock(occs, now)        the calendar part of its system prompt (pure)
//   parseSuggestions(reply, now)   -> {text (without the SUGGEST lines), suggestions: [{title, when, minutes, start, end, allDay, said} | {…, error}]} (pure)
//   calendarFor(now)               the next 7 days from bitGen's calendars (the files)
//   ensure(project, name?)         makes the Assistant character when there is none (an existing one gets assistant: true) -> {profile, made}
"use strict";
const NAME = "Assistant";
const PERSONA = "You are Tim's personal assistant inside bitGen Studio. You keep his calendar with him: you know what is in it (the "
  + "calendar below), you notice clashes and free time, you remind him of what is coming, and you suggest events when he asks for one "
  + "or when something he says needs a time (a call to return, a meeting, a deadline). Short, warm, practical - like a good human PA.";
const BACKSTORY = "Made in 3.382.0 to be Tim's personal assistant. Works with the 📅 Calendar docker; mail comes later (his own ✉ "
  + "accounts - reading, summarising and drafting alone, sending only when he says so).";

const pad = (n) => String(n).padStart(2, "0");
const dayStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function contextBlock(occs, now0) {
  const C = require("./calendar");
  const now = now0 instanceof Date ? now0 : new Date(now0 || Date.now());
  const today = `${["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][now.getDay()]} ${now.getDate()} ${C.MONTHS[now.getMonth()].replace(/^./, (c) => c.toUpperCase())} ${now.getFullYear()}, ${C.fmtWhen({ start: C.dtStr(now), end: C.dtStr(now) }).split(", ")[1].split(" - ")[0]}`;
  const lines = (occs || []).slice(0, 60).map((o) => `- ${C.fmtWhen(o)}: ${o.title}${o.location ? " (" + o.location + ")" : ""}${o.status === "tentative" ? " [tentative - not agreed yet]" : ""}${o.repeat ? " [repeats]" : ""}${o.calName && o.calName !== "My calendar" ? " - " + o.calName : ""}`);
  return `NOW: ${today}.\n\nTIM'S CALENDAR, the next 7 days (bitGen's 📅 Calendar - this is all you know of it):\n`
    + (lines.length ? lines.join("\n") : "- nothing yet")
    + "\n\nTO SUGGEST AN EVENT write it on a line of its own, exactly like this (one line per event, at the end of your answer):\n"
    + "SUGGEST: <title> | <when in plain words, e.g. tuesday at 3pm, tomorrow 9:30, 20 dec 2pm> | <how many minutes, optional>\n"
    + "Tim sees it as a card and agrees, gives another time or drops it - so never say it is booked or in the calendar until he has agreed. "
    + "Pick a free time (check the calendar above for clashes). Do not repeat the SUGGEST line in your words.";
}

function parseSuggestions(reply, now0) {
  const C = require("./calendar");
  const now = now0 instanceof Date ? now0 : new Date(now0 || Date.now());
  const out = [], keep = [];
  for (const line of String(reply || "").split(/\r?\n/)) {
    const m = /^[\s*_`>•-]*SUGGEST\s*:\s*(.+?)\s*$/i.exec(line);
    if (!m) { keep.push(line); continue; }
    const parts = m[1].replace(/[*_`]+$/g, "").split("|").map((s) => s.trim());
    const title = (parts[0] || "").replace(/^["']|["']$/g, "").slice(0, 300), when = (parts[1] || "").slice(0, 200), mins = Math.round(+String(parts[2] || "").replace(/[^\d.]/g, ""));
    if (!title || !when || out.length >= 5) continue;
    const r = C.parseWhen(when + (mins > 0 && !/ for /i.test(when) ? ` for ${mins} min` : ""), now);
    out.push(r.ok ? { title, when, minutes: r.minutes, start: r.start, end: r.end, allDay: r.allDay, said: r.said } : { title, when, error: r.error });
  }
  return { text: keep.join("\n").replace(/\n{3,}/g, "\n\n").trim(), suggestions: out };
}

function calendarFor(now0) {
  const now = now0 instanceof Date ? now0 : new Date(now0 || Date.now());
  const S = require("./calendarStore"), C = require("./calendar");
  const from = dayStr(now), to = C.addDays(from, 7);
  return S.range(from, to).filter((o) => C.toDate(o.end) > now);
}

function ensure(project, name0) {
  const Ch = require("./characters"), name = name0 || NAME;   // name0: the tests' own name (never the real Assistant)
  const have = Ch.readProfile(name, project);
  if (have) {
    if (!have.assistant) { have.assistant = true; Ch.writeProfile(have, project); }
    return { profile: Ch.readProfile(name, project), made: false };
  }
  const p = Ch.writeProfile(Object.assign(Ch.blank(name), { name, persona: PERSONA, backstory: BACKSTORY, assistant: true, notes: "🗂 Tim's personal assistant (3.382.0)" }), project);
  return { profile: p, made: true };
}

module.exports = { NAME, PERSONA, BACKSTORY, contextBlock, parseSuggestions, calendarFor, ensure };
