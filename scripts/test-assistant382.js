#!/usr/bin/env node
/* bitGen Studio — 3.382.0 unit tests: 🗂 THE ASSISTANT SEES THE CALENDAR AND SUGGESTS EVENTS - the calendar block in its talk, the SUGGEST
 * lines turned into suggestions (their times by lib/calendar.js), what it remembers, the card's pure parts, the route. A character of the
 * test's own ("Asst382 Test", removed at the end) and a temp calendar folder; the LLM is a stand-in.
 * Tim: "it can suggest an event and time and i can agree, say make it another time (make it tuesday at 3pm the is be the first tuesday
 * coming) or don't worry about it". */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const ROOT = path.join(__dirname, "..");
process.env.BITGEN_CALENDAR_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "asst382-"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const A = require(path.join(ROOT, "lib", "assistantCal.js"));
const S = require(path.join(ROOT, "lib", "calendarStore.js"));
const Ch = require(path.join(ROOT, "lib", "characters.js"));
const M = require(path.join(ROOT, "lib", "characterMind.js"));
const PA = require(path.join(ROOT, "ext", "promptdock", "ptassistant.js"));
const NOW = new Date(2026, 11, 14, 10, 0);   // Monday 14 Dec 2026, 10:00

// ---- pure
const p1 = A.parseSuggestions("Sure - Tuesday afternoon is free.\nSUGGEST: Dentist | tuesday at 3pm | 45\n- **SUGGEST: Call Sam | tomorrow 9:30**\nSUGGEST: Party | whenever\nAnything else?", NOW);
check("SUGGEST lines become suggestions (a markdown bullet / bold too) and leave the text", p1.text === "Sure - Tuesday afternoon is free.\nAnything else?" && p1.suggestions.length === 3, p1);
check("…\"tuesday at 3pm\" | 45 = the coming Tuesday 3:00 - 3:45; \"tomorrow 9:30\" an hour", p1.suggestions[0].start === "2026-12-15T15:00" && p1.suggestions[0].end === "2026-12-15T15:45" && p1.suggestions[0].title === "Dentist"
  && p1.suggestions[1].title === "Call Sam" && p1.suggestions[1].start === "2026-12-15T09:30" && p1.suggestions[1].end === "2026-12-15T10:30", p1.suggestions);
check("…a time it cannot read comes as a card with the reason (never a guessed time)", p1.suggestions[2].error && !p1.suggestions[2].start, p1.suggestions[2]);
check("at most 5 suggestions; a line with no time is dropped", A.parseSuggestions(Array(8).fill("SUGGEST: a | tomorrow 9am").join("\n"), NOW).suggestions.length === 5 && A.parseSuggestions("SUGGEST: only a title", NOW).suggestions.length === 0);
const ctx = A.contextBlock([{ title: "Gym", start: "2026-12-14T17:00", end: "2026-12-14T18:00", repeat: { freq: "weekly" }, calName: "My calendar" },
  { title: "Lunch", start: "2026-12-16T12:00", end: "2026-12-16T13:00", status: "tentative", location: "Café", calName: "Family" }], NOW);
check("the calendar block: today and the time, each event with its time, place, tentative / repeats, another calendar's name, the SUGGEST format",
  /NOW: Monday 14 December 2026, 10:00 am/.test(ctx) && /Mon 14 Dec, 5:00 pm - 6:00 pm: Gym \[repeats\]/.test(ctx) && /Lunch \(Café\) \[tentative - not agreed yet\] - Family/.test(ctx)
  && /SUGGEST: <title> \| <when in plain words/.test(ctx) && /never say it is booked/.test(ctx), ctx);
check("an empty calendar says so", /- nothing yet/.test(A.contextBlock([], NOW)));
check("the card: title, the time said back, ✓ Agree / ✎ Another time / ✗ Don't worry about it; a bad time = ✓ off", /✓ Agree/.test(PA.cardHtml(p1.suggestions[0], 0)) && /Tue 15 Dec, 3:00 pm - 3:45 pm/.test(PA.cardHtml(p1.suggestions[0], 0))
  && /✎ Another time/.test(PA.cardHtml(p1.suggestions[0], 0)) && /Don't worry about it/.test(PA.cardHtml(p1.suggestions[0], 0)) && /paok" disabled/.test(PA.cardHtml(p1.suggestions[2], 2)));
// 3.388.0: what she SAYS after a decision (Tim: "no worries tim, i've added …" - random, not a programmed line); her turn in the talk
check("what the Assistant says: agreed / moved / dropped - the item and the time in her words, never \"(Tim agreed …)\"",
  /"Dentist"/.test(PA.sayLine("ok", "Dentist", "tomorrow at 3:00 pm")) && /tomorrow at 3:00 pm/.test(PA.sayLine("ok", "Dentist", "tomorrow at 3:00 pm")) && /"Dentist".*Wed 16 Dec|Wed 16 Dec.*"Dentist"/.test(PA.sayLine("move", "Dentist", "Wed 16 Dec"))
  && /"Dentist"/.test(PA.sayLine("no", "Dentist")) && ![PA.sayLine("ok", "Dentist", "x"), PA.sayLine("move", "Dentist", "x"), PA.sayLine("no", "Dentist")].some((t) => /\(Tim /.test(t)));

// ---- the talk, with a stand-in LLM
const NAME = "Asst382 Test", OTHER = "Asst382 Other", ENS = "Asst382 Ensure";
(async () => {
  try {
    S.upsert("personal", { title: "Dentist check", start: "2026-12-15T15:00", location: "Main St" });
    S.upsert("personal", { title: "Long ago", start: "2026-11-01T09:00" });
    Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, persona: A.PERSONA, assistant: true, llm_file: "stand-in.gguf" }));
    Ch.writeProfile(Object.assign(Ch.blank(OTHER), { name: OTHER, persona: "a pirate", llm_file: "stand-in.gguf" }));
    let seen = null;
    const complete = async (o) => { seen = o.messages[0].content; return { ok: true, text: "Tuesday at 3 you have the dentist. How about Wednesday?\nSUGGEST: Haircut | wednesday at 11am | 30" }; };
    const r = await M.talk({ BASE: ROOT, llmPaths: () => ({ dir: os.tmpdir() }) }, { name: NAME, text: "book me a haircut this week", turns: [], now: NOW, complete });
    check("the Assistant's talk: its prompt has the next 7 days (the dentist, not last month) and the SUGGEST format", /TIM'S CALENDAR/.test(seen) && /Tue 15 Dec, 3:00 pm - 4:00 pm: Dentist check \(Main St\)/.test(seen) && !/Long ago/.test(seen) && /SUGGEST:/.test(seen), seen && seen.slice(-900));
    check("…its answer without the SUGGEST line, and the suggestion (Wednesday 11:00 - 11:30)", r.ok && r.reply === "Tuesday at 3 you have the dentist. How about Wednesday?" && r.suggestions.length === 1 && r.suggestions[0].title === "Haircut"
      && r.suggestions[0].start === "2026-12-16T11:00" && r.suggestions[0].end === "2026-12-16T11:30", r);
    check("…nothing goes into the calendar by itself (Tim agrees first)", !S.range("2026-12-14", "2026-12-21").some((o) => o.title === "Haircut"));
    const mind = M.mindOf ? M.mindOf(NAME) : null, histDir = path.join(Ch.charDir(NAME), "bitgen", "history");
    const hist = fs.existsSync(histDir) ? M.historyDays(path.dirname(histDir)).map((d) => fs.readFileSync(d.file, "utf8")).join("\n") : "";   // 3.431.0: years / months / days
    check("…it remembers what it suggested (in its own history)", /suggested for the calendar: Haircut - Wed 16 Dec, 11:00 am - 11:30 am/.test(hist), { hist: hist.slice(-400), mind: !!mind });
    seen = null;
    const r2 = await M.talk({ BASE: ROOT, llmPaths: () => ({ dir: os.tmpdir() }) }, { name: OTHER, text: "hello", turns: [], now: NOW, complete });
    check("another character sees no calendar and its SUGGEST-looking text stays as it is", !/TIM'S CALENDAR/.test(seen) && /SUGGEST: Haircut/.test(r2.reply) && !(r2.suggestions || []).length, r2);
    const e1 = A.ensure(undefined, ENS), e2 = A.ensure(undefined, ENS);
    check("ensure: makes the assistant character once (assistant: true, its persona), the second time finds it", e1.made && !e2.made && e1.profile.assistant === true && /executive assistant/.test(e1.profile.persona) && e2.profile.name === e1.profile.name);
    // the route
    const H = {}; require(path.join(ROOT, "routes", "characterTalk.js")).mount({ get: (p, ...f) => { H["GET " + p] = f[f.length - 1]; }, post: (p, ...f) => { H["POST " + p] = f[f.length - 1]; } });
    check("POST /api/assistant/ensure is mounted beside the talk", typeof H["POST /api/assistant/ensure"] === "function" && typeof H["POST /api/characters/talk"] === "function");
    const src = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
    check("the chat shows the cards under the Assistant's answer (static/index.html -> H3Assistant.cards); pttalk passes the suggestions on",
      /H3Assistant\.cards\(el, r\.suggestions, r\.who\)/.test(src("static/index.html")) && /suggestions: j\.suggestions \|\| \[\]/.test(src("ext/promptdock/pttalk.js")) && /"ptassistant\.js"/.test(src("ext/promptdock/ext.json")));
    check("the calendar docker has 🗂 Assistant (H3Assistant.ensure)", /id="calAsst"/.test(src("ext/calendardock/dock.html")) && /H3Assistant\.ensure\(\)/.test(src("ext/calendardock/calendardock.js")));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  for (const n of [NAME, OTHER, ENS]) { try { Ch.remove(n); } catch (e) { /* gone */ } }
  fs.rmSync(process.env.BITGEN_CALENDAR_DIR, { recursive: true, force: true });
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
