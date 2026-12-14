#!/usr/bin/env node
/* bitGen Studio — 3.384.0 unit tests: 🗂 SAM'S ☀ MORNING BRIEF + ⏰ REMINDERS IN HER VOICE. An assistant's 💌 (lib/characterInitiative.js
 * compose) is the morning brief from the calendar (lib/assistantCal.js contextBlock) with SUGGEST lines as cards; Sam's brief is on from
 * the start; GET /api/assistant names the assistant; the chat shows the brief with cards and says it in her voice; calendar reminders are
 * said by her. A character of the test's own (Sam's setup, {sam: true}) and a temp calendar; the LLM is a stand-in.
 * PROPOSAL-ASSISTANT.md: "its 💌 initiative (a morning brief: today's events + mail flagged 2-3)" - mail is still to come. */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const ROOT = path.join(__dirname, "..");
process.env.BITGEN_CALENDAR_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "brief384-"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const I = require(path.join(ROOT, "lib", "characterInitiative.js"));
const A = require(path.join(ROOT, "lib", "assistantCal.js"));
const S = require(path.join(ROOT, "lib", "calendarStore.js"));
const Ch = require(path.join(ROOT, "lib", "characters.js"));
const NOW = new Date(2026, 11, 16, 9, 30), NAME = "Brief384 Sam", OTHER = "Brief384 Other";

const bm = I.briefMessages("TIM'S CALENDAR …", NOW)[0].content;
check("the brief's ask: the calendar first, today's events in order with times / places / tentative, what to prepare, clashes, tomorrow's first, never invent, under 120 words",
  bm.startsWith("TIM'S CALENDAR") && /MORNING BRIEF/.test(bm) && /in order with their times and places/.test(bm) && /tentative/.test(bm) && /prepare/.test(bm) && /clashes/.test(bm) && /tomorrow's first event/.test(bm) && /never invent an event/.test(bm) && /under 120 words/.test(bm));
(async () => {
  try {
    S.upsert("personal", { title: "Academic Board", start: "2026-12-16T14:00", location: "Room 3" });
    S.upsert("personal", { title: "Payroll run", start: "2026-12-17T09:00" });
    const e = A.ensure(undefined, NAME, { sam: true });
    check("a new assistant has its ☀ morning brief on from the start (💌 switch)", e.made && e.profile.initiative && e.profile.initiative.on === true);
    Ch.writeProfile(Object.assign({}, Ch.readProfile(NAME), { llm_file: "stand-in.gguf" }));
    Ch.writeProfile(Object.assign(Ch.blank(OTHER), { name: OTHER, llm_file: "stand-in.gguf", initiative: { on: true } }));
    check("GET /api/assistant's finder names an assistant (not the ordinary character)", (() => { const n = A.find(); return !!n && Ch.readProfile(n).assistant === true && n !== OTHER; })(), A.find());
    let seen = null;
    const complete = async (o) => { seen = o; return { ok: true, text: "Morning Tim. Academic Board at 2 pm in Room 3 - the papers went out last week. Tomorrow starts with the payroll run at 9.\nSUGGEST: Read the Board papers | today 11am | 45" }; };
    const r = await I.compose({ BASE: ROOT }, { name: NAME, now: NOW, complete });
    const sys = seen.messages[0].content, user = seen.messages[1].content;
    check("compose for an assistant: the brief (not an opener) - today's and tomorrow's events in its ask, temperature 0.7 (3.386.0: warmer), room for 120 words",
      /Wed 16 Dec, 2:00 pm - 3:00 pm: Academic Board \(Room 3\)/.test(user) && /Thu 17 Dec, 9:00 am/.test(user) && /MORNING BRIEF/.test(user) && !/something you care about came to mind/.test(user) && seen.temperature === 0.7 && seen.max_tokens === 320 && /people call you Sam/.test(sys), { user: user.slice(0, 400), t: seen.temperature });
    check("…the brief comes back without the SUGGEST line, as a brief, said as Sam, with the suggestion as a card (today 11:00 - 11:45)",
      r.ok && r.brief === true && r.speaksAs === "Sam" && !/SUGGEST/.test(r.text) && /Academic Board at 2 pm/.test(r.text) && r.suggestions.length === 1 && r.suggestions[0].start === "2026-12-16T11:00" && r.suggestions[0].end === "2026-12-16T11:45", r);
    check("…once a day (the 💌 rules: a second try the same day is refused)", (await I.compose({ BASE: ROOT }, { name: NAME, now: new Date(2026, 11, 16, 15, 0), complete })).why === "already today");
    check("…and nothing went into the calendar by itself", !S.range("2026-12-16", "2026-12-17").some((o) => /Board papers/.test(o.title)));
    seen = null;
    const r2 = await I.compose({ BASE: ROOT }, { name: OTHER, now: NOW, complete: async (o) => { seen = o; return { ok: true, text: "I was thinking about kites." }; } });
    check("an ordinary character's 💌 is unchanged (its opener, no calendar, no brief)", r2.ok && !r2.brief && /something you care about came to mind/.test(seen.messages[1].content) && !/TIM'S CALENDAR/.test(seen.messages[1].content));
    const H = {}; require(path.join(ROOT, "routes", "characterTalk.js")).mount({ get: (p, ...f) => { H["GET " + p] = f[f.length - 1]; }, post: (p, ...f) => { H["POST " + p] = f[f.length - 1]; } });
    let out = null; H["GET /api/assistant"]({ query: {} }, { status() { return this; }, json(j) { out = j; } });
    check("GET /api/assistant -> {name, speaksAs}", out && out.name && typeof out.speaksAs === "string" && (out.name !== NAME || out.speaksAs === "Sam"), out);
    const PI = rd("ext", "promptdock", "ptinitiative.js"), CD = rd("ext", "calendardock", "calendardock.js");
    check("the chat shows it as ☀ <Sam>'s morning brief, with its event cards, said in her 🔊 voice", /☀ \$\{x\.speaksAs \|\| name\}'s morning brief/.test(PI) && /H3Assistant\.cards\(el, x\.suggestions, name\)/.test(PI) && /H3CharVoice\.say\(name, text\)/.test(PI) && /show\(j\.name, j\.text, j\)/.test(PI));
    check("⏰ calendar reminders are said by the assistant in her voice (GET /api/assistant, H3CharVoice.say)", /api\("\/api\/assistant"\)/.test(CD) && /H3CharVoice\.say\(a\.name, `Tim, \$\{d\.title\} \$\{when\}/.test(CD));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  for (const n of [NAME, OTHER]) { try { Ch.remove(n); } catch (e) { /* gone */ } }
  fs.rmSync(process.env.BITGEN_CALENDAR_DIR, { recursive: true, force: true });
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
