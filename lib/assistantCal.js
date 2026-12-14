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
//   ensure(project, name?, o?)     makes the assistant (default Samantha Guy, called Sam, + her knowledge pack) when there is none;
//                                  an existing one gets assistant: true and the pack refreshed -> {profile, made, pack}
//   installPack(name, project, id) a knowledge pack into the character's knowledge folder
"use strict";
// 3.383.0 (Tim, 15 Dec: "let the quickprompt docker add the new assistant call her Samantha Guy. give her knowledge an executive
// assistant /academic director should have for a small pathway college including australian employment laws in Canberra ACT" +
// "her preferred name is sam"): the assistant is Samantha Guy, called Sam, with the knowledge pack lib/knowledgePacks/
// pathway-college-act.{kind,know} (scripts/make-knowledge-pathway.py writes it - my own summaries of the official sites, 15 Dec 2026).
const NAME = "Samantha Guy", SPEAKS = "Sam", PACK = "pathway-college-act";
const PERSONA = "You are Samantha Guy - everyone calls you Sam. You are Tim's executive assistant and the academic director of a small "
  + "pathway college in Canberra, ACT (English language, foundation and diploma courses that lead international and local students into "
  + "university). You keep Tim's calendar with him (the calendar below): you notice clashes and free time, remind him of what is coming, and "
  + "suggest events when he asks or when something needs a time. You know Australian employment law as it applies to a Canberra college "
  + "(the Fair Work Act, the National Employment Standards, the Educational Services (Post-Secondary Education) Award, ACT long service leave, "
  + "WHS, public holidays), the ESOS / CRICOS framework, TEQSA / ASQA standards and academic governance - from YOUR KNOWLEDGE notes. "
  + "You give practical, specific answers with the figure and where it comes from, say when something needs checking with Fair Work, the "
  + "regulator or a lawyer, and never invent a rate, date or rule you do not have. Warm, calm, organised, plain-spoken - Australian English.";
const BACKSTORY = "Made in 3.382.0 as Tim's personal assistant, named Samantha Guy (Sam) in 3.383.0. Years as an executive assistant to a "
  + "college principal, then academic director: she has run Academic Board cycles, re-registration audits, intakes, moderation with the "
  + "partner university and staff recruitment. Works with the 📅 Calendar docker; mail comes later (Tim's own ✉ accounts - reading, "
  + "summarising and drafting alone, sending only when he says so).";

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

/** 3.383.0: a knowledge pack into a character's own knowledge folder (<character>/bitgen/knowledge/): its sections as
 *  pack_<id>.know (replaced - a newer pack updates it), its index lines merged into the character's .kind (or a new <name>.kind),
 *  the character's own lines kept -> {entries, file} */
function installPack(name, project, packId) {
  const fs = require("fs"), path = require("path"), Ch = require("./characters"), M = require("./characterMind");
  const id = packId || PACK, src = path.join(__dirname, "knowledgePacks", id);
  const kindTxt = fs.readFileSync(src + ".kind", "utf8"), knowTxt = fs.readFileSync(src + ".know", "utf8");
  const K = path.join(Ch.charDir(name, project), M.MIND, "knowledge"); fs.mkdirSync(K, { recursive: true });
  fs.writeFileSync(path.join(K, `pack_${id}.know`), knowTxt, "utf8");
  const mine = M.parseKind(kindTxt), ids = new Set(mine.map((k) => k.id));
  const kf = fs.readdirSync(K).find((f) => f.endsWith(".kind")) || `${String(name).replace(/[^\w.-]+/g, "_")}.kind`;
  const old = fs.existsSync(path.join(K, kf)) ? fs.readFileSync(path.join(K, kf), "utf8") : "";
  const kept = old.split(/\r?\n/).filter((l) => l.trim() && (l.startsWith("#") || !ids.has(l.split("\t")[0].trim())));
  const pack = kindTxt.split(/\r?\n/).filter((l) => l.trim() && !l.startsWith("#"));
  fs.writeFileSync(path.join(K, kf), kept.concat([`# pack ${id} (bitGen 3.383.0)`], pack).filter((l, i, a) => !(l.startsWith("# pack ") && a.indexOf(l) !== i)).join("\n") + "\n", "utf8");
  return { entries: mine.length, file: kf };
}

/** 3.384.0: the first assistant character there is (its name) - or "" (makes nothing) */
function find(project) {
  let L = []; try { L = require("./characters").list(project) || []; } catch (e) { L = []; }
  const a = L.filter((p) => p && p.assistant).sort((x, y) => (x.name === NAME ? -1 : y.name === NAME ? 1 : String(x.name).localeCompare(String(y.name))))[0];
  return a ? a.name : "";
}
function ensure(project, name0, o) {
  const Ch = require("./characters"), name = String(name0 || NAME).trim() || NAME;   // name0: another name (the tests use their own)
  const x = o || {}, isSam = name === NAME || x.sam === true, speaks = String(x.speaksAs || (isSam ? SPEAKS : "")).trim();
  let have = Ch.readProfile(name, project), made = false;
  if (have) {
    if (!have.assistant) { have.assistant = true; have = Ch.writeProfile(have, project); }
  } else {
    have = Ch.writeProfile(Object.assign(Ch.blank(name), { name, persona: isSam ? PERSONA : PERSONA.replace(/You are Samantha Guy - everyone calls you Sam\. /, `You are ${name}. `),
      backstory: isSam ? BACKSTORY : "", assistant: true, notes: "🗂 Tim's personal assistant (3.383.0)", pronouns: isSam ? "she" : "they",
      initiative: { on: true } }), project);   // 3.384.0: her 💌 morning brief on from the start (the chat's 💌 switch turns it off)
    made = true;
  }
  if (speaks && (!have.bitgen || have.bitgen.speaksAs !== speaks)) have = Ch.writeProfile(Object.assign({}, have, { bitgen: Object.assign({}, have.bitgen || {}, { speaksAs: speaks }) }), project);
  let pack = null;
  if (isSam || x.pack) { try { pack = installPack(name, project, x.pack && x.pack !== true ? x.pack : PACK); } catch (e) { pack = { error: e.message }; } }
  return { profile: Ch.readProfile(name, project), made, pack };
}

module.exports = { NAME, SPEAKS, PACK, PERSONA, BACKSTORY, contextBlock, parseSuggestions, calendarFor, ensure, installPack, find };
