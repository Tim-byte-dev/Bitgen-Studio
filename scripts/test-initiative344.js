#!/usr/bin/env node
/* bitGen Studio — 3.344.0: 💌 a character may message Tim first (lib/characterInitiative.js, routes/characterTalk.js,
 * ext/promptdock/ptinitiative.js; claude/PROPOSAL-LIVING-CHARACTERS.md stage 6): off until Tim turns it on; once a day, 09:00-21:00,
 * 3 h apart; written by its own LLM; remembered. A made-up character; its LLM stood in for. Run: node scripts/test-initiative344.js */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 800))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const I = require("../lib/characterInitiative");
const M = require("../lib/characterMind");
const C = require("../lib/characters");
const core = require("../lib/core");
const PI = require("../ext/promptdock/ptinitiative.js");
const N = "Ivy Inittest" + process.pid;
const at = (h, m, day) => new Date(2026, 11, day || 12, h, m || 0, 0);

(async () => {
try {
  const base = { on: true, llm_file: "ivy.gguf", sent: [] };
  check("allowed: off by default; needs its own LLM; only 09:00-21:00", !I.allowed({}, at(10)).ok && I.allowed({}, at(10)).why === "off" && I.allowed(Object.assign({}, base, { llm_file: "" }), at(10)).why === "no LLM of its own"
    && I.allowed(base, at(8, 59)).why === "outside the hours" && I.allowed(base, at(21)).why === "outside the hours" && I.allowed(base, at(9)).ok && I.allowed(base, at(20, 59)).ok);
  check("…at most once a day (yesterday's message does not count today); the 3-hour gap is kept too",
    I.allowed(Object.assign({}, base, { sent: [at(10).toISOString()] }), at(18)).why === "already today" && I.allowed(Object.assign({}, base, { sent: [at(20, 30, 11).toISOString()] }), at(9, 15)).ok
    && I.GAP_H === 3 && I.PER_DAY === 1);
  const om = I.openerMessages({ name: "Ivy" }, "You: we planted tulips", at(10));
  check("openerMessages: what it remembers, YOU start the talk, one or two sentences, no invented facts, not pushy", /we planted tulips/.test(om[0].content) && /YOU are starting a conversation with Tim/.test(om[0].content) && /one or two sentences/.test(om[0].content) && /Do not invent facts about him/.test(om[0].content) && /do not be pushy/.test(om[0].content));
  check("ptinitiative idleEnough: only after 4 idle minutes and when nothing is busy", PI.idleEnough(0, 4 * 60e3, false) && !PI.idleEnough(0, 3 * 60e3, false) && !PI.idleEnough(0, 10 * 60e3, true));

  C.writeProfile(Object.assign(C.blank(N), { persona: "A gardener who loves tulips." }));
  check("a new character: off (not due)", I.stateOf(N).on === false && !I.due(undefined, at(10)).includes(N));
  let seen = null; const fake = (t) => async (o) => { seen = o; return { ok: true, text: t }; };
  let r = await I.compose(core, { name: N, now: at(10), complete: fake("x") });
  check("compose while off: nothing, its LLM not asked", r.ok === false && r.why === "off" && seen === null, r);
  I.setOn(N, true);
  check("turned on but without its own LLM: still not due", I.stateOf(N).on === true && !I.due(undefined, at(10)).includes(N));
  M.setLlm(N, "ivy.gguf");
  check("on, with its own LLM, at 10:00: due", I.due(undefined, at(10)).includes(N) && !I.due(undefined, at(22)).includes(N));
  M.remember(M.mindDir(N), "Ivy", "we planted the red tulips by the gate", "They will be lovely in spring.", at(9, 0, 11));
  r = await I.compose(core, { name: N, now: at(10), complete: fake('Ivy Inittest' + process.pid + ': "Have the red tulips by the gate come up yet?"') });
  check("compose: ITS OWN LLM, its prompt + what it remembers; the message cleaned (no name, no quotes)", r.ok && seen.llm_file === "ivy.gguf" && /You are Ivy Inittest/.test(seen.messages[0].content) && /red tulips by the gate/.test(seen.messages[1].content) && r.text === "Have the red tulips by the gate come up yet?", { r, m: seen && seen.messages[1].content });
  const h = fs.readFileSync(path.join(M.mindDir(N), "history", "2026", "12", "2026-12-12.hist"), "utf8") /* 3.431.0 */;
  check("…remembered in its own history (its own line - it spoke first), and logged", /\] Ivy: Have the red tulips/.test(h) && I.stateOf(N).sent.length === 1, h);
  check("…not due again today (once a day), due again tomorrow after 9", !I.due(undefined, at(15)).includes(N) && I.due(undefined, at(9, 30, 13)).includes(N));
  I.setOn(N, false);
  check("turned off: never due", !I.due(undefined, at(9, 30, 13)).includes(N));
  const rt = read("routes/characterTalk.js");
  check("the routes in routes/characterTalk.js (not server.js): GET / POST /api/characters/initiative, GET …/due, POST …/compose",
    /app\.get\("\/api\/characters\/initiative\/due"/.test(rt) && /app\.get\("\/api\/characters\/initiative"/.test(rt) && /app\.post\("\/api\/characters\/initiative"/.test(rt) && /app\.post\("\/api\/characters\/initiative\/compose"/.test(rt) && !/characterInitiative/.test(read("misc/server.js")));
  const pd = JSON.parse(read("ext/promptdock/ext.json")).scripts;
  check("ext.json: ptinitiative.js after ptcouncil.js; the chat bar's 💌 #chatInit after 🌱, before the note",
    pd.indexOf("ptinitiative.js") === pd.indexOf("ptcouncil.js") + 1 && /id="chatLearn"[\s\S]*id="chatInit"[\s\S]*id="chatnote"/.test(read("ext/chatdock/dock.html")));
} catch (e) { fail++; console.log("FAIL: " + (e && e.stack || e)); }
finally { try { C.remove(N); } catch (e) { /* fine */ } }
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
})();
