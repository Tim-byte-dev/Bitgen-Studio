#!/usr/bin/env node
/* bitGen Studio — 3.389.0 unit tests: 🗂 SAM ON THE PHONE + 🔊 HER VOICE. Tim (15 Dec, verbatim): "can i talk to sam using my phone, can you
 * make the phone app version for email and calendar please. can i add a voice to sam?"
 *   mobile/www/lib/sam.js pure (days, times, senders, Re:), the app's wiring (the 🗂 tab, show(), the lent helpers)
 *   lib/assistantDecide.js (a card decided on the phone: the event + her line + her turn), ptassistant SAY.sent
 *   lib/characterVoice.js setVoice / designVoice, lib/assistantCal.js VOICE + giveVoice (Sam's voice when she has none)
 * Characters and voices of the test's own, removed after; a temp calendar. */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const ROOT = path.join(__dirname, "..");
process.env.BITGEN_CALENDAR_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "app389-"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const B = require(path.join(ROOT, "mobile", "www", "lib", "sam.js"));
const NOW = new Date(2026, 11, 15, 15, 0);
check("dayLabel: Today · / Tomorrow · / a weekday date", B.dayLabel("2026-12-15", NOW) === "Today · Tue 15 Dec" && B.dayLabel("2026-12-16", NOW) === "Tomorrow · Wed 16 Dec" && B.dayLabel("2026-12-18", NOW) === "Fri 18 Dec");
check("timeOf: 10:00 am / 12:30 pm / 12:05 am / all day", B.timeOf("2026-12-16T10:00") === "10:00 am" && B.timeOf("2026-12-16T12:30") === "12:30 pm" && B.timeOf("2026-12-16T00:05") === "12:05 am" && B.timeOf("2026-12-16", true) === "all day" && B.timeOf("2026-12-16") === "all day");
const G = B.groupDays([{ title: "B", start: "2026-12-16T15:00", cal: "personal", uid: "2" }, { title: "Holiday", start: "2026-12-16", allDay: true, calName: "Family", cal: "fam", uid: "3" },
  { title: "A", start: "2026-12-16T09:30", location: "Room 3", status: "tentative", uid: "1" }, { title: "Z", start: "2026-12-15T17:00", repeat: { freq: "weekly" }, uid: "4" }, { title: "bad", start: "nope" }], NOW);
check("groupDays: by day in order, all-day first then by time, with place / calendar / tentative / repeats; nonsense dropped",
  G.map((g) => g.label).join("|") === "Today · Tue 15 Dec|Tomorrow · Wed 16 Dec" && G[1].items.map((i) => i.title).join() === "Holiday,A,B" && G[1].items[1].where === "Room 3" && G[1].items[1].tentative
  && G[1].items[0].cal === "Family" && G[1].items[0].calId === "fam" && G[0].items[0].repeat && G[1].items[0].time === "all day" && G[1].items[1].time === "9:30 am", G);
check("fromOf: a name as people read it (objects, arrays, \"Name <addr>\" strings)", B.fromOf({ name: "Doe, Ann", address: "a@x" }) === "Doe, Ann" && B.fromOf({ address: "a@x" }) === "a@x" && B.fromOf('"Ann Doe" <a@x>') === "Ann Doe" && B.fromOf([{ name: "A" }, { address: "b@x" }]) === "A, b@x");
check("bareAddr: the address alone (a comma in the name never splits it)", B.bareAddr({ name: "Doe, Ann", address: "ann@uni.edu.au" }) === "ann@uni.edu.au" && B.bareAddr("Doe, Ann <ann@uni.edu.au>") === "ann@uni.edu.au" && B.bareAddr([{ address: "x@y" }]) === "x@y");
check("mailWhen: the time today, the day this year, the year before; replySubject adds Re: once", B.mailWhen(new Date(2026, 11, 15, 9, 41).toISOString(), NOW) === "9:41 am" && B.mailWhen(new Date(2026, 11, 12, 9).toISOString(), NOW) === "Sat 12 Dec"
  && B.mailWhen(new Date(2025, 11, 14).toISOString(), NOW) === "14 Dec 2025" && B.replySubject("Visa") === "Re: Visa" && B.replySubject("RE: Visa") === "RE: Visa");
const IX = rd("mobile", "www", "index.html"), AJ = rd("mobile", "www", "app.js"), SJ = rd("mobile", "www", "lib", "sam.js");
check("the app: 🗂 Sam is a tab (after 🎙 Talk) with 💬 / 📅 / ✉, lib/sam.js loaded before app.js; show() knows \"sam\"; app.js lends api / record / sendVoice / speak / hush / soundUrl",
  /<button data-v="talk">🎙<span>Talk<\/span><\/button>\s*<button data-v="sam">🗂<span>Sam<\/span><\/button>/.test(IX) && /id="v-sam"/.test(IX) && /data-p="chat"/.test(IX) && /data-p="cal"/.test(IX) && /data-p="mail"/.test(IX)
  && IX.indexOf("lib/sam.js") < IX.indexOf('src="app.js"') && /"talk", "sam"(?:, "map")?\]\.forEach/.test(AJ) && /BGSam\.open\(\)/.test(AJ) && /BGSam\.mount\(\{ api: api, record: record, sendVoice: sendVoice, speak: speak, hush: hush, soundUrl: soundUrl(?:, openPdf: openPdf)?[\s,]/.test(AJ));   // 3.399.0: + openPdf (📄 her report); 3.400.0: + "map", follow
check("her voice from the PC: /passets/sound/<file> with the key on the Wi-Fi / Cloudflare, a Blob through the relay; no voice -> the phone's voice",
  /path \+ "\?bgk=" \+ encodeURIComponent\(S\.key\)/.test(AJ) && /relayFile\(path\)\.then\(function \(b\) \{ return URL\.createObjectURL\(b\); \}\)/.test(AJ) && /X\.speak\(text\);/.test(SJ) && /\/api\/characters\/speak/.test(SJ));
check("the phone never sends mail by itself: 📤 Send asks first (\"Send this to …?\"); Sam's cards only draft",
  /window\.confirm\("Send this to " \+ b\.to \+ "\?"\)/.test(SJ) && (SJ.match(/\/send"/g) || []).length === 1);
// the PC: a card decided on the phone
const P = require(path.join(ROOT, "ext", "promptdock", "ptassistant.js"));
check("her 'sent' lines (a reply sent from the phone): several, with the subject", P.SAY.sent.length >= 3 && P.SAY.sent.every((t) => /"\{t\}"/.test(t)));
const D = require(path.join(ROOT, "lib", "assistantDecide.js")), saved = [], S = require(path.join(ROOT, "lib", "calendarStore.js"));
const quick = { decide: (n, t, r) => saved.push({ n, t, r }) };
const d1 = D.decide({ name: "Sam", kind: "ok", title: "Dentist", start: "2026-12-16T15:00", end: "2026-12-16T15:30" }, { quick, now: NOW, rnd: 0 });
const ev = S.range("2026-12-16", "2026-12-16T23:59").find((e) => e.title === "Dentist");
check("decide ok: the event in My calendar, her line (\"…tomorrow at 3:00 pm\"), kept as HER turn", d1.ok && ev && ev.start === "2026-12-16T15:00" && ev.end === "2026-12-16T15:30" && /"Dentist"/.test(d1.line) && /tomorrow at 3:00 pm/.test(d1.line) && saved[0].r === "assistant" && saved[0].t === d1.line && saved[0].n === "Sam", { d1, ev, saved });
const d2 = D.decide({ name: "Sam", kind: "no", title: "Gym" }, { quick }), d3 = D.decide({ name: "Sam", kind: "sent", title: "Visa letter" }, { quick });
check("decide no / sent: no event, her line", d2.ok && !d2.event && /"Gym"/.test(d2.line) && d3.ok && /"Visa letter"/.test(d3.line) && P.SAY.sent.some((t) => d3.line === t.replace("{t}", "Visa letter").replace("{tim}", "Tim")) && S.range("2026-12-01", "2026-12-31T23:59").length === 1);
let e1 = null; try { D.decide({ name: "Sam", kind: "nonsense", title: "x" }, { quick }); } catch (e) { e1 = e; }
let e2 = null; try { D.decide({ name: "Sam", kind: "ok", title: "x", start: "soon" }, { quick }); } catch (e) { e2 = e; }
check("…refused: an unknown kind, an ok without a real start (400)", e1 && e1.status === 400 && e2 && e2.status === 400);
check("the route: POST /api/assistant/decide (routes/characterTalk.js, not server.js)", /app\.post\("\/api\/assistant\/decide"/.test(rd("routes", "characterTalk.js")) && !/assistant\/decide/.test(rd("misc", "server.js")));
// 🔊 voices
const Ch = require(path.join(ROOT, "lib", "characters.js")), CV = require(path.join(ROOT, "lib", "characterVoice.js")), A = require(path.join(ROOT, "lib", "assistantCal.js")), tts = require(path.join(ROOT, "lib", "tts.js"));
const N1 = "Voice389 One", N2 = "Voice389 Two";
try {
  Ch.writeProfile(Object.assign(Ch.blank(N1), { name: N1 })); Ch.writeProfile(Object.assign(Ch.blank(N2), { name: N2 }));
  check("a character with no voice: how none", CV.voiceOf(N1).how === "none");
  const v1 = CV.designVoice(N1, "female, middle-aged, moderate pitch, australian accent");
  const meta = tts.listVoices().find((v) => v.name === N1);
  check("designVoice: a designed voice saved under its name (OmniVoice's words) and PICKED for it", v1.ok && v1.how === "picked" && v1.voice === N1 && meta && meta.kind === "design" && meta.instruct === "female, middle-aged, moderate pitch, australian accent" && Ch.readProfile(N1).tts_voice === N1, { v1, meta });
  const v2 = CV.setVoice(N2, N1);
  check("setVoice: another character can speak with that saved voice; \"\" = none picked again", v2.how === "picked" && v2.voice === N1 && CV.setVoice(N2, "").how === "none");
  let e3 = null; try { CV.setVoice(N2, "No Such Voice 389"); } catch (e) { e3 = e; }
  let e4 = null; try { CV.designVoice(N2, ""); } catch (e) { e4 = e; }
  check("…refused: a voice that is not saved; a description that is empty", e3 && /no saved voice/.test(e3.message) && e4 && /describe the voice/.test(e4.message));
  check("Sam's own voice: \"female, middle-aged, moderate pitch, australian accent\"; giveVoice only when she has none", A.VOICE === "female, middle-aged, moderate pitch, australian accent" && A.giveVoice(N1) === false);
  Ch.writeProfile(Object.assign({}, Ch.readProfile(N2), { tts_voice: "" }));
  check("…giveVoice on a voiceless one: designed + picked", A.giveVoice(N2) === true && CV.voiceOf(N2).how === "picked" && (tts.listVoices().find((v) => v.name === N2) || {}).instruct === A.VOICE);
  check("ensure gives the REAL Sam her voice (a test's stand-in leaves none behind); upgrade gives a Sam made before 3.389.0 hers",
    /if \(name === NAME\) try \{ giveVoice\(name, project\); \}/.test(rd("lib", "assistantCal.js")) && /if \(q\.name === NAME\) try \{ if \(giveVoice\(q\.name, project\)\)/.test(rd("lib", "assistantCal.js")));
  const R = rd("routes", "characterVoice.js");
  check("the routes: POST /api/characters/voice/:name {voice} and …/design {instruct}", /app\.post\("\/api\/characters\/voice\/:name", /.test(R) && /app\.post\("\/api\/characters\/voice\/:name\/design"/.test(R));
} catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
for (const n of [N1, N2]) { try { tts.deleteVoice(n); } catch (e) { /* */ } try { Ch.remove(n); } catch (e) { /* */ } }
check("…cleaned up: the test's voices are gone", !tts.listVoices().some((v) => /^Voice389/.test(v.name)));
fs.rmSync(process.env.BITGEN_CALENDAR_DIR, { recursive: true, force: true });
console.log(`RESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
