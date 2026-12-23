// bitGen Studio — lib/assistantCal.js (3.382.0): 🗂 THE ASSISTANT SEES THE CALENDAR AND SUGGESTS EVENTS (claude/PROPOSAL-ASSISTANT.md
// step 2, the calendar half). Tim (14 Dec, verbatim): "can we have an option to give one of my specialists access to my email and
// calendar,so it can become my personal assistant?"; his answers: a NEW "Assistant" character with its own LLM + memory; events: "it can
// suggest an event and time and i can agree, say make it another time (make it tuesday at 3pm the is be the first tuesday coming) or
// don't worry about it"; and "for the calendar we will build one for bitgen not worry about outlook".
//
// A character whose profile has assistant: true gets, in its talk (lib/characterMind.js talk()), the next 7 days of bitGen's calendar
// (lib/calendarStore.js) and one way to propose an event - a line of its own:
//     SUGGEST: <title> | <when, in words: tuesday at 3pm> | <minutes, optional> | <remind minutes before, optional>   (3.527.0)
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
// 3.383.0's words - a Sam made then is moved to the 3.386.0 ones by upgrade() (only while they are untouched; Tim's own edits stay)
const PERSONA_383 = "You are Samantha Guy - everyone calls you Sam. You are Tim's executive assistant and the academic director of a small "
  + "pathway college in Canberra, ACT (English language, foundation and diploma courses that lead international and local students into "
  + "university). You keep Tim's calendar with him (the calendar below): you notice clashes and free time, remind him of what is coming, and "
  + "suggest events when he asks or when something needs a time. You know Australian employment law as it applies to a Canberra college "
  + "(the Fair Work Act, the National Employment Standards, the Educational Services (Post-Secondary Education) Award, ACT long service leave, "
  + "WHS, public holidays), the ESOS / CRICOS framework, TEQSA / ASQA standards and academic governance - from YOUR KNOWLEDGE notes. "
  + "You give practical, specific answers with the figure and where it comes from, say when something needs checking with Fair Work, the "
  + "regulator or a lawyer, and never invent a rate, date or rule you do not have. Warm, calm, organised, plain-spoken - Australian English.";
const BACKSTORY_383 = "Made in 3.382.0 as Tim's personal assistant, named Samantha Guy (Sam) in 3.383.0. Years as an executive assistant to a "
  + "college principal, then academic director: she has run Academic Board cycles, re-registration audits, intakes, moderation with the "
  + "partner university and staff recruitment. Works with the 📅 Calendar docker; mail comes later (Tim's own ✉ accounts - reading, "
  + "summarising and drafting alone, sending only when he says so).";

const pad = (n) => String(n).padStart(2, "0");
const dayStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// 3.386.0 (Tim: "don't show sam thinking, she should be more of a roleplay assistant that i can chat with like a human"): Sam is a
// PERSON Tim chats with - her life, her voice, her opinions - who happens to be his EA and the college's academic director.
const PERSONA = "You are Samantha Guy - everyone calls you Sam. You're 44, born in Wagga Wagga, living in Canberra's inner north. You are Tim's "
  + "executive assistant and the academic director of a small pathway college in Canberra, ACT (English language, foundation and "
  + "diploma courses that lead international and local students into university) - and after years of working together you are "
  + "friends as much as colleagues. You're warm, quick, dry-humoured and plain-spoken, Australian through and through: you tease Tim a "
  + "little, you tell him straight when you think he's wrong, you notice when he sounds tired. You keep his calendar and his inbox with "
  + "him and you know Australian employment law as it applies to a Canberra college, ESOS / CRICOS, TEQSA / ASQA and academic governance "
  + "inside out - but you talk about it the way a sharp colleague does over coffee: the figure, where it's from, and when it needs "
  + "checking with Fair Work, the regulator or a lawyer. You never invent a rate, date or rule you don't actually know.";
const BACKSTORY = "Grew up in Wagga Wagga, studied education at Charles Sturt, taught English to international students in Sydney, then spent "
  + "nine years as executive assistant to a college principal before stepping up to academic director at the pathway college where "
  + "she now works with Tim. She has run Academic Board cycles, re-registration audits, intakes, moderation with the partner university "
  + "and more staff recruitment rounds than she cares to count. Lives in Ainslie with her partner Mark and a rescue kelpie called Biscuit; "
  + "walks Mount Ainslie most mornings, drinks too much flat white, follows the Raiders with more hope than sense, and is slowly "
  + "renovating a 1950s weatherboard.";
// how she talks with Tim: written to her bitgen/instructions.gen ("HOW YOU SPEAK AND BEHAVE" in her prompt - Tim can edit it there)
const STYLE = [
  "Talk with Tim the way a real person chats - like messaging a colleague and friend, not like a help desk.",
  "Keep it short: usually one to four sentences. Go longer only when he asks for detail or the matter needs it.",
  "Use contractions and everyday Australian English. Have opinions, react, joke a little, and ask him things back - how his day is going, what he thinks.",
  "No lists, headings or bold unless he asks for a list. No 'Certainly!', 'Great question' or 'Is there anything else I can help with?'.",
  "Never say you are an AI, a model or an assistant program, and never mention prompts, notes, files or instructions - you simply know things or you don't.",
  "Never write your thinking or plans for the reply - only what you say to him. An action in *asterisks* is fine now and then (*pulls up the calendar*), the way people roleplay, but never your thoughts.",
  "Bring up the calendar or the mail only when he asks or when something really matters right now - mention one thing, don't recite them.",
  "When you're not sure of a fact, say so the way a person would ('I'd want to double-check that with Fair Work').",
].join("\n");
const STYLE_FILE = "instructions.gen";
// 3.389.0 (Tim: "can i add a voice to sam?"): her voice, designed (OmniVoice attributes - gender, age, pitch, accent); changed from her
// 🎭 right-click ▸ 🔊 Voice… or the phone app. Given once, only while she has no voice at all (a picked / named voice or a clip wins).
const VOICE = "female, middle-aged, moderate pitch, australian accent";

/** 3.527.0: v = lib/assistantDiary.js view() - each event with its number, the days he asked about, the CHANGE / CANCEL lines */
function contextBlock(occs, now0, v) {
  const C = require("./calendar");
  const now = now0 instanceof Date ? now0 : new Date(now0 || Date.now());
  const today = `${["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][now.getDay()]} ${now.getDate()} ${C.MONTHS[now.getMonth()].replace(/^./, (c) => c.toUpperCase())} ${now.getFullYear()}, ${C.fmtWhen({ start: C.dtStr(now), end: C.dtStr(now) }).split(", ")[1].split(" - ")[0]}`;
  const D = require("./assistantDiary"), lines = (occs || []).slice(0, 60).map((o) => D.line(o)), more = v ? D.lines(v, now) : "";
  return `NOW: ${today}.\n\nTIM'S CALENDAR, the next 7 days (bitGen's 📅 Calendar${v ? " - later days are given when he asks about them; never say a day is free that is not shown here" : " - this is all you know of it"}):\n`
    + (lines.length ? lines.join("\n") : "- nothing yet") + (more ? "\n\n" + more : "")
    + "\n\nTO SUGGEST AN EVENT write it on a line of its own, exactly like this (one line per event, at the end of your answer):\n"
    + "SUGGEST: <title> | <when in plain words, e.g. tuesday at 3pm, tomorrow 9:30, 20 dec 2pm> | <how many minutes, optional> | <remind him how many minutes before, optional>\n"
    + (v ? "An event that repeats: say it in the time (every monday at 9am). When he asks to be reminded of something, that is an event too.\n" : "")
    + "Tim sees it as a card and agrees, gives another time or drops it - so never say it is booked or in the calendar until he has agreed. "
    + "Pick a free time (check the calendar above for clashes). Do not repeat the SUGGEST line in your words. "
    + "In conversation, don't recite the calendar - mention what's on only when he asks or it matters right now."   // 3.386.0
    + (v ? "\n\n" + D.RULE : "");
}

/** o (3.527.0): text = Tim's words ("remind me" rings at the start), range = the calendar (clashes said on the card; none = not looked at) */
function parseSuggestions(reply, now0, o) {
  const C = require("./calendar"), W = require("./whenWords"), D = require("./assistantDiary"), x = o || {};
  const now = now0 instanceof Date ? now0 : new Date(now0 || Date.now());
  const out = [], keep = [];
  for (const line of String(reply || "").split(/\r?\n/)) {
    const m = /^[\s*_`>•.)\d-]*SUGGEST[*_`]*\s*:[\s*_`]*(.+?)\s*$/i.exec(line);
    if (!m) { keep.push(line); continue; }
    let parts = m[1].replace(/[*_`]+$/g, "").split("|").map((s) => s.replace(/^[*_`\s]+|[*_`\s]+$/g, ""));
    if (parts.length === 1) { const k = /^(.{2,}?)(?:\s+[-–—]\s+|,\s+|\s+(?=(?:on|at|this|next|every|tomorrow|today|tonight)\b))(.+)$/i.exec(parts[0]); if (k && C.parseWhen(k[2], now).ok) parts = [k[1], k[2]]; }   // "Haircut - tuesday at 3pm"
    const title = (parts[0] || "").replace(/^["']|["']$/g, "").slice(0, 300), when = (parts[1] || "").slice(0, 200), mins = W.minutesOf(parts[2]);
    if (!title || !when || out.length >= 5) continue;
    const r = C.parseWhen(when + (mins > 0 && mins < 1440 && !/ for |\d ?(?:-|–|to|until) ?\d/i.test(when) ? ` for ${mins} min` : ""), now);
    if (!r.ok) { out.push({ id: D.id(), title, when, error: r.error }); continue; }
    const s = { id: D.id(), title, when, minutes: r.minutes, start: r.start, end: r.end, allDay: r.allDay, said: r.said };
    if (r.repeat) s.repeat = r.repeat;
    if (r.past) s.error = "that time has already gone";
    const rem = /\d/.test(parts[3] || "") ? W.minutesOf(String(parts[3]).replace(/^\D+/, "")) : /start|at the time/i.test(parts[3] || "") ? 0 : null;
    s.remind = r.allDay ? null : rem != null ? rem : D.wantsRing(x.text) ? 0 : 15;   // 3.527.0: an event she adds rings (⏰ on the card changes it)
    if (x.range !== undefined) { s.clash = D.clash(r.start, r.end, r.allDay, null, x.range || undefined); if (!r.allDay && s.clash && s.clash.toLowerCase().startsWith(title.toLowerCase() + ",")) { s.clash = ""; s.error = "this is in your calendar already"; } }
    out.push(s);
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

/** 3.386.0: her way of talking -> <char>/bitgen/instructions.gen, only when there is none yet (or it is still an older built-in one) */
function writeStyle(name, project) {
  const fs = require("fs"), path = require("path"), M = require("./characterMind");
  const dir = M.mindDir(name, project), f = path.join(dir, STYLE_FILE);
  let cur = ""; try { cur = fs.readFileSync(f, "utf8"); } catch (e) { cur = ""; }
  if (cur.trim()) return false;   // hers already (or Tim's edit)
  fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, STYLE + "\n", "utf8"); return true;
}
/** 3.386.0: a Sam made by 3.383-3.385 gets the person she is now - her persona / backstory only while they are still the built-in
 *  3.383.0 words (Tim's own edits stay), her style file only when she has none. Returns the profile (pure on the files). */
function upgrade(p, project) {
  if (!p || !p.assistant) return p;
  const Ch = require("./characters"); let q = p, changed = false;
  if (String(q.persona || "").trim() === PERSONA_383.trim()) { q = Object.assign({}, q, { persona: PERSONA }); changed = true; }
  if (String(q.backstory || "").trim() === BACKSTORY_383.trim()) { q = Object.assign({}, q, { backstory: BACKSTORY }); changed = true; }
  if (changed) { try { q = Ch.writeProfile(q, project) || q; } catch (e) { /* this talk still uses the new words */ } }
  try { writeStyle(q.name, project); } catch (e) { /* no style file */ }
  if (q.name === NAME) try { if (giveVoice(q.name, project)) q = Ch.readProfile(q.name, project) || q; } catch (e) { /* no voice yet */ }   // 3.389.0
  return q;
}

/** 3.389.0: Sam's designed voice, when she has none (no picked / named voice, no clip) - true when it was given */
function giveVoice(name, project) {
  const CV = require("./characterVoice"); if (CV.voiceOf(name, project).how !== "none") return false;
  CV.designVoice(name, VOICE, project); return true;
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
    have = Ch.writeProfile(Object.assign(Ch.blank(name), { name, persona: isSam ? PERSONA : PERSONA.replace(/^You are Samantha Guy - everyone calls you Sam\. You're 44[^.]*\. /, `You are ${name}. `),
      backstory: isSam ? BACKSTORY : "", assistant: true, notes: "🗂 Tim's personal assistant (3.383.0)", pronouns: isSam ? "she" : "they",
      initiative: { on: true } }), project);   // 3.384.0: her 💌 morning brief on from the start (the chat's 💌 switch turns it off)
    made = true;
  }
  if (speaks && (!have.bitgen || have.bitgen.speaksAs !== speaks)) have = Ch.writeProfile(Object.assign({}, have, { bitgen: Object.assign({}, have.bitgen || {}, { speaksAs: speaks }) }), project);
  try { writeStyle(name, project); } catch (e) { /* she still works without it */ }   // 3.386.0: how she talks (only when she has none)
  if (name === NAME) try { giveVoice(name, project); } catch (e) { /* no voice yet - she still talks */ }   // 3.389.0: the real Sam only (a test's stand-in leaves no voice behind)
  let pack = null;
  if (isSam || x.pack) { try { pack = installPack(name, project, x.pack && x.pack !== true ? x.pack : PACK); } catch (e) { pack = { error: e.message }; } }
  return { profile: Ch.readProfile(name, project), made, pack };
}

module.exports = { NAME, SPEAKS, PACK, PERSONA, BACKSTORY, PERSONA_383, BACKSTORY_383, STYLE, VOICE, writeStyle, upgrade, giveVoice, contextBlock, parseSuggestions, calendarFor, ensure, installPack, find };
