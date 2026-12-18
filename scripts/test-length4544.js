#!/usr/bin/env node
/* 3.454.4 - Tim (18 Dec): "the character videos seem to always be 8 seconds when i ask for 15. (overide in basic settings should always take
 * preference over any other settings to overide the existing settings". lib/characterSelfie.js askedSeconds + prompt(): a length asked in
 * words beats the line's; static/index.html secondsNow(): Basic Settings' ☑ Override = its length, whatever the character's. */
"use strict";
const path = require("path"), fs = require("fs");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const S = require(path.join(ROOT, "lib", "characterSelfie.js")), C = require(path.join(ROOT, "lib", "characters.js")), core = require(path.join(ROOT, "lib", "core.js"));
const NAME = "Len4544 Riley " + process.pid;
(async () => {
  try {
    const cases = { "send me a 15 second video": 15, "make it 20s": 20, "a 15-sec clip of you": 15, "half a minute please": 30, "send me a video": 0, "I have 2 cats": 0, "meet me at 5 pm": 0, "a 12.5 second one": 12.5 };
    const got = Object.fromEntries(Object.keys(cases).map((k) => [k, S.askedSeconds(k)]));
    check("askedSeconds(): a length in words (15 second, 20s, 15-sec, half a minute, 12.5 second) - not counts or times", Object.keys(cases).every((k) => got[k] === cases[k]), got);
    C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, type: "person", llm_file: "x.gguf" }));
    const said = "NOW: on the couch\nSAY: Hi Tim!\nPROMPT: a woman waves at the camera and says \"Hi Tim!\"";
    let j = await S.prompt(core, { name: NAME, kind: "video", turns: [{ role: "user", content: "send me a 15 second video" }], complete: async () => ({ ok: true, text: said }) });
    check("🎥 \"send me a 15 second video\" with a short line: 15 s (asked) - not the line's 8", j.speech && j.speech.seconds === 15 && j.speech.asked === true, j.speech);
    j = await S.prompt(core, { name: NAME, kind: "video", turns: [{ role: "user", content: "send me a video" }], complete: async () => ({ ok: true, text: said }) });
    check("…not asked: as long as its line (8 s here), as before", j.speech && j.speech.seconds === 8 && !j.speech.asked, j.speech);
    const ix = fs.readFileSync(path.join(ROOT, "static", "index.html"), "utf8"), cs = fs.readFileSync(path.join(ROOT, "static", "charselfie.js"), "utf8");
    check("the page: secondsNow() takes a character's length only when Basic Settings' Override is OFF", /function secondsNow\(\) \{ const o = window\.H3GenNow; return o && \+o\.seconds > 0 && o\.selfie === "video" && !ovrStyleOn\(\) \? \+o\.seconds : parseFloat\(\$\("seconds"\)\.value \|\| 0\); \}/.test(ix));
    check("…the job log says which length and why (Override / asked / its line)", /\[selfie\] Override is on - Basic Settings'/.test(ix) && /s - as you asked/.test(ix) && /once\.asked = true/.test(cs) && /asked: !!\(j\.speech && j\.speech\.asked\)/.test(cs));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally { try { C.remove(NAME); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
