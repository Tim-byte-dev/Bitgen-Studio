#!/usr/bin/env node
/* bitGen Studio 3.160.0 - the PROMPT BOX'S TEXT SIZE slider (ext/promptdock/promptsize.js) + THE DATE AND TIME FOR THE LLM
 * (lib/sysClock.js: the chat's system message and the voice assistant get "NOW (the user's computer): …"). Tim: "add a font size
 * slider for prompt input in prompt docker. tell my llm the date and time of my system". The real run: test-pt316000-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const PS = require(path.join(ROOT, "ext", "promptdock", "promptsize.js")), SC = require(path.join(ROOT, "lib", "sysClock.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
check("promptsize: 70 - 250 % on 5 % steps, junk = 100; 100 % = 0.84rem (the app's textarea size), 200 % = 1.68rem",
  PS.clamp(0) === 100 && PS.clamp("x") === 100 && PS.clamp(40) === 70 && PS.clamp(999) === 250 && PS.clamp(123) === 125 && PS.remOf(100) === 0.84 && PS.remOf(200) === 1.68 && PS.KEY === "h3.prompt.textSize");
const t = Date.UTC(2026, 11, 3, 9, 42);
const l1 = SC.line(t, { ms: t, tz: "Australia/Brisbane", offset: 600 }), l2 = SC.line(t, { tz: "Australia/Sydney" }), l3 = SC.line(t, { offset: 420 });
check("sysClock: the page's zone -> 'Thursday 3 December 2026, 7:42 pm - time zone Australia/Brisbane (UTC+10:00)' + use it, do not guess",
  /^NOW \((the user's computer|read from the user's computer clock)\): Thursday 3 December 2026, 7:42 pm - time zone Australia\/Brisbane \(UTC\+10:00\)\. /.test(l1) && /(do not guess the date|not what you remember)/.test(l1), l1);
check("sysClock: a zone alone gets its own offset that day (Sydney in summer = UTC+11:00); an offset alone is used as it is", /8:42 pm - time zone Australia\/Sydney \(UTC\+11:00\)/.test(l2) && /4:42 pm - UTC\+07:00/.test(l3), [l2, l3]);
const far = SC.line(t, { ms: t - 3 * 864e5, tz: "Australia/Brisbane" });
check("sysClock: a page clock more than a day off is not believed (the computer's clock is used)", /Thursday 3 December 2026/.test(far), far);
check("sysClock: a bad zone / junk is dropped; no page clock = this computer's own zone", SC.clean({ tz: "bad zone!" }) === null && SC.clean({ tz: "Nope/Zone" }) === null && SC.clean("x") === null && /^\n\nNOW \((the user's computer|read from the user's computer clock)\): \w+day/.test(SC.note(null)));
const RI = rd("routes", "index.js"), IDX = rd("static", "index.html"), AV = rd("lib", "appVoice.js"), PD = rd("ext", "promptdock", "dock.html"), PJ = JSON.parse(rd("ext", "promptdock", "ext.json"));
check("wired: /api/chat's system message ends with sysClock.note(context.now); the page sends chatCtx.now {ms, tz, offset}; the voice assistant's note has the time too",
  (/require\("\.\.\/lib\/sysClock"\)\.note\(b\.context && b\.context\.now\)/.test(RI) || /content: SC\.line\(Date\.now\(\), pageClock, pcClock\)/.test(RI)) && /chatCtx\.now = \{ ms: Date\.now\(\), tz: Intl\.DateTimeFormat\(\)\.resolvedOptions\(\)\.timeZone/.test(IDX) && /(require\("\.\/sysClock"\)\.line\(Date\.now\(\), null\)|SC\.line\(Date\.now\(\), null, SC\.lastPc\(\)\))/.test(AV));
check("the prompt menubar: the A ▬ A slider (#promptTextSize 70 - 250) + its % (#promptTextSizeV); promptsize.js loaded last", /id="promptTextSize" min="70" max="250" step="5"/.test(PD) && /id="promptTextSizeV"/.test(PD) && PJ.scripts[PJ.scripts.length - 1] === "promptsize.js");
console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
