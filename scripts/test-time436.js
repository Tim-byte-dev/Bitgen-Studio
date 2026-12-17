#!/usr/bin/env node
/* bitGen Studio - 3.436.0 ⏳ A CHARACTER'S SENSE OF TIME (lib/timeSense.js; lib/characterMind.js systemPrompt + talk, lib/characterInitiative.js).
 * Tim (17 Dec, verbatim): "can we make it so the character has temporal awareness?". The moment (weekday, date, time, part of the day, season -
 * southern in Australia), the week spelled out, the coming dates, how long since the last talk, each memory's age - into a real talk(). */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const T = require(path.join(ROOT, "lib", "timeSense.js"));
const NOW = new Date(2026, 11, 17, 15, 5);   // Thu 17 Dec 2026, 3:05 pm
check("partOfDay: the middle of the night, early morning, morning, around midday, afternoon, early evening, evening, late at night",
  [2, 6, 9, 12, 15, 18, 20, 23].map(T.partOfDay).join("|") === "the middle of the night|early morning|morning|around midday|afternoon|early evening|evening|late at night");
check("southern(): Australia / Auckland / Buenos Aires / Johannesburg yes; London / New York / Bangkok no",
  ["Australia/Sydney", "Pacific/Auckland", "America/Argentina/Buenos_Aires", "Africa/Johannesburg"].every(T.southern) && !["Europe/London", "America/New_York", "Asia/Bangkok", ""].some(T.southern));
check("season: December = summer in Sydney, winter in London; July the other way round", T.season(NOW, true) === "summer" && T.season(NOW, false) === "winter" && T.season(new Date(2026, 6, 1), true) === "winter");
check("easter(): 2024 31 Mar, 2025 20 Apr, 2026 5 Apr, 2027 28 Mar", [2024, 2025, 2026, 2027].map((y) => T.easter(y)).map((d) => d.getMonth() + 1 + "/" + d.getDate()).join() === "3/31,4/20,4/5,3/28");
const au = T.coming(new Date(2027, 0, 20), "Australia/Sydney", 30).map((c) => c.name), uk = T.coming(new Date(2027, 0, 20), "Europe/London", 30).map((c) => c.name);
check("coming(): Australia Day in Australia only", au.includes("Australia Day") && !uk.includes("Australia Day"), { au, uk });
const cs = [[new Date(2026, 11, 17, 15, 1), "a few minutes ago"], [new Date(2026, 11, 17, 14, 30), "35 minutes ago"], [new Date(2026, 11, 17, 9, 10), "6 hours ago"],
  [new Date(2026, 11, 16, 19), "yesterday evening"], [new Date(2026, 11, 16, 23), "last night"], [new Date(2026, 11, 14, 20), "3 days ago (Mon 14 Dec)"],
  [new Date(2026, 11, 8), "last week (Tue 8 Dec)"], [new Date(2026, 10, 20), "4 weeks ago (Fri 20 Nov)"], [new Date(2026, 6, 1), "6 months ago (July)"], [new Date(2024, 1, 1), "2 years ago (2024)"]];
const bad = cs.filter(([t, w]) => T.ago(t, NOW) !== w).map(([t, w]) => [t.toString().slice(0, 21), w, T.ago(t, NOW)]);
check("ago(): in words people use - a few minutes, 35 minutes, 6 hours, yesterday evening, last night, 3 days (with the day), last week, weeks, months, years", !bad.length, bad);
const B = T.block(NOW, { tz: "Australia/Sydney" });
check("block(): the moment - weekday, date, time, part of the day, season (southern)", /^NOW: Thursday 17 December 2026, 3:05 pm - afternoon, summer \(southern hemisphere\)\./.test(B), B);
check("…yesterday, today and the next 7 days spelled out (so 'next Tuesday' is read, not guessed)", /Yesterday was Wed 16 Dec\. Today is Thu 17 Dec\. The next 7 days: Fri 18 Dec, Sat 19 Dec, Sun 20 Dec, Mon 21 Dec, Tue 22 Dec, Wed 23 Dec, Thu 24 Dec\./.test(B), B);
check("…the coming dates: Christmas Day is in 8 days (Fri 25 Dec)", /COMING UP: Christmas Eve is in 7 days \(Thu 24 Dec\); Christmas Day is in 8 days \(Fri 25 Dec\)/.test(B), B);
check("…and how to use it: let it show naturally, do not announce it, never guess a weekday", /Let it show naturally - a greeting that fits the hour, tired late at night/.test(B) && /do not announce the date or the time unless it matters/.test(B) && /never guess a weekday/.test(B));
const tt = T.turnTimes("2026-12-14", "Conversation\n\n[8:02:11 pm] You: hi\n\n[8:02:15 pm] Maya: hello\n\n[12:30:00 am] You: late one\n\n");
check("turnTimes(): a day file's [h:mm:ss am/pm] Who: lines -> times (12 am = midnight)", tt.length === 3 && tt[0].at.getHours() === 20 && tt[1].who === "Maya" && tt[2].at.getHours() === 0, tt);
const at = (d, h, m) => ({ at: new Date(2026, 11, d, h, m) });
const s1 = T.sessions([at(14, 20, 0), at(14, 20, 5), at(17, 14, 40), at(17, 14, 50), at(17, 15, 0)], NOW), s2 = T.sessions([at(14, 20, 0), at(14, 20, 5)], NOW), s3 = T.sessions([], NOW);
check("sessions(): in a conversation (started 2:40 pm; before it Mon 8:05 pm); a new one after a gap; the first ever",
  s1.current.getHours() === 14 && s1.current.getMinutes() === 40 && s1.before.getDate() === 14 && s2.current === null && s2.before.getDate() === 14 && s3.first === true, { s1, s2, s3 });
(async () => {
  const C = require(path.join(ROOT, "lib", "characters.js")), M = require(path.join(ROOT, "lib", "characterMind.js")), HS = require(path.join(ROOT, "lib", "historyStore.js")), core = require(path.join(ROOT, "lib", "core.js"));
  const NAME = "T436 Wren Clocksworth";
  try {
    try { C.remove(NAME); } catch (e) { /* none */ }
    C.writeProfile(Object.assign(C.blank(NAME), { persona: "A cheerful bookbinder." }));
    const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
    check("since(): no history - the first time you talk", /first time you have talked/.test(T.since(dir, NOW)));
    HS.writeDay(dir, "2026-12-14", "[8:02:11 pm] You: the gold leaf for the spine arrived\n\n[8:02:15 pm] Wren: Lovely - I'll use it on the Dickens.\n\n", ["gold", "leaf", "spine"], "Conversation with Wren\n\n");
    check("since(): a new conversation - 'you last talked 3 days ago (Mon 14 Dec), in the evening'", T.since(dir, NOW) === "You last talked with them 3 days ago (Mon 14 Dec), in the evening. This is a new conversation.", T.since(dir, NOW));
    HS.writeDay(dir, "2026-12-17", "[2:45:00 pm] You: morning!\n\n[2:45:04 pm] Wren: Hello!\n\n", ["hello"]);
    check("since(): mid-conversation - 'this conversation started 20 minutes ago (at 2:45 pm); before that 3 days ago'", /^This conversation started 20 minutes ago \(at 2:45 pm\)\. Before that you last talked with them 3 days ago \(Mon 14 Dec\), in the evening\.$/.test(T.since(dir, NOW)), T.since(dir, NOW));
    M.setLlm(NAME, "/models/wren.gguf");
    let seen = null;
    const r = await M.talk(core, { name: NAME, text: "did the gold leaf for the spine work out?", now: NOW, complete: async (o) => { seen = o; return { ok: true, text: "It did!" }; } });
    const sys = (seen && seen.messages && seen.messages[0].content) || "";
    check("talk(): the system prompt has the moment, the week and the coming dates", r.ok && /NOW: Thursday 17 December 2026, 3:05 pm - afternoon/.test(sys) && /The next 7 days: Fri 18 Dec/.test(sys) && /Christmas Day is in 8 days/.test(sys), sys.slice(0, 600));
    check("…how long since you last talked", /SINCE YOU LAST TALKED: This conversation started 20 minutes ago \(at 2:45 pm\)\. Before that you last talked with them 3 days ago/.test(sys), sys.slice(sys.indexOf("SINCE"), sys.indexOf("SINCE") + 300));
    check("…and the recalled memory's age ('3 days ago (Mon 14 Dec)')", /\[2026-12-14 8:02:11 pm, 3 days ago \(Mon 14 Dec\)\] You: the gold leaf for the spine arrived/.test(sys), sys.slice(sys.indexOf("FROM YOUR MEMORY"), sys.indexOf("FROM YOUR MEMORY") + 400));
    const IN = fs.readFileSync(path.join(ROOT, "lib", "characterInitiative.js"), "utf8");
    check("💌 a letter it writes first knows how long it has been (characterInitiative: since)", /SINCE YOU LAST TALKED: " \+ require\("\.\/timeSense"\)\.since\(dir, d, \{ days \}\)/.test(IN));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally { try { C.remove(NAME); } catch (e) { /* fine */ } }
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
