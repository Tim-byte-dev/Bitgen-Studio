#!/usr/bin/env node
/* bitGen Studio 3.372.0: 🔊 a character speaks in its own voice (lib/characterVoice.js, routes/characterVoice.js, static/charvoice.js, the
 * 👥 Room + 🏛 council). Tim (14 Dec): "characters speaking their own voices". The voice: the profile's tts_voice, else a saved voice with
 * its name, else its own voice clip cloned (tts.speak opts.ref); the words cleaned (no code blocks / markdown / *actions*). lib/characters
 * and lib/tts are stubbed here (require cache) - no TTS engine runs. */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cv372-")); fs.writeFileSync(path.join(tmp, "kev.wav"), "RIFF");
const PROFILES = { Kevin: { name: "Kevin", voices: ["kev.wav"] }, Ann: { name: "Ann", voices: [], tts_voice: "Warm" }, Bo: { name: "Bo", voices: [] }, Zed: { name: "Zed", voices: ["gone.wav"] } };
const SAVED = { Warm: { name: "Warm" }, Bo: { name: "Bo" } };
const calls = [];
require.cache[require.resolve(path.join(ROOT, "lib", "characters.js"))] = { exports: { readProfile: (n) => PROFILES[n] || null, charDir: () => tmp } };
require.cache[require.resolve(path.join(ROOT, "lib", "tts.js"))] = { exports: { readVoice: (n) => SAVED[n] || null, speak: async (text, voice, stem, opts) => { calls.push({ text, voice, stem, opts }); return { name: stem + ".wav", kind: "sound" }; } } };
const CV = require(path.join(ROOT, "lib", "characterVoice.js"));
(async () => {
  check("spoken: code blocks, *actions*, (laughs), list marks and markdown links out; **bold** words kept", CV.spoken("Hi! *smiles* I am **Kevin**. (laughs) ```a prompt```\n- see [this](http://x)") === "Hi! I am Kevin. see this", CV.spoken("Hi! *smiles* I am **Kevin**. (laughs) ```a prompt```\n- see [this](http://x)"));
  check("spoken: at most 1200 letters", CV.spoken("a ".repeat(2000)).length <= 1200);
  check("voiceOf: a picked saved voice first (Ann ▸ Warm)", CV.voiceOf("Ann").how === "picked" && CV.voiceOf("Ann").voice === "Warm");
  check("voiceOf: a saved voice with the character's own name (Bo)", CV.voiceOf("Bo").how === "named" && CV.voiceOf("Bo").voice === "Bo");
  check("voiceOf: else its own voice clip (Kevin ▸ kev.wav)", CV.voiceOf("Kevin").how === "clip" && CV.voiceOf("Kevin").clip === path.join(tmp, "kev.wav"));
  check("voiceOf: a clip that is not there / no character = none, with a reason", CV.voiceOf("Zed").how === "none" && /no voice yet/.test(CV.voiceOf("Zed").why) && CV.voiceOf("Nobody").how === "none");
  let r = await CV.speakAs("Kevin", "Hello there *waves*");
  check("speakAs Kevin: tts.speak with no saved voice and opts.ref = his clip (cloned for the line), the words cleaned, a file named for him", calls[0].voice === null && calls[0].opts.ref.path === path.join(tmp, "kev.wav") && calls[0].text === "Hello there" && /^Kevin_says_\d{14}$/.test(calls[0].stem) && r.how === "clip" && r.who === "Kevin", calls[0]);
  r = await CV.speakAs("Ann", "Morning.");
  check("speakAs Ann: her picked saved voice", calls[1].voice === "Warm" && !calls[1].opts && r.how === "picked", calls[1]);
  let err = ""; try { await CV.speakAs("Zed", "hi"); } catch (e) { err = e.message; }
  check("speakAs with no voice: refused with the reason", /no voice yet/.test(err), err);
  const T = fs.readFileSync(path.join(ROOT, "lib", "tts.js"), "utf8"), RI = fs.readFileSync(path.join(ROOT, "routes", "index.js"), "utf8"), RV = fs.readFileSync(path.join(ROOT, "routes", "characterVoice.js"), "utf8");
  const RM = fs.readFileSync(path.join(ROOT, "ext", "roomdock", "roomdock.js"), "utf8"), PG = fs.readFileSync(path.join(ROOT, "ext", "promptdock", "ptgoal.js"), "utf8"), IX = fs.readFileSync(path.join(ROOT, "static", "index.html"), "utf8");
  check("tts.speak: opts.ref = a clip cloned for one line (kind clone, its path, no saved voice)", /opts\.ref && opts\.ref\.path && fs\.existsSync\(opts\.ref\.path\) \? \{ kind: "clone"/.test(T));
  check("routes: /api/characters/voice/:name + POST /api/characters/speak, mounted from routes/index.js (not misc/server.js)", /\/api\/characters\/speak/.test(RV) && /\/api\/characters\/voice\/:name/.test(RV) && /require\("\.\/characterVoice"\)\.mount\(app\)/.test(RI) && !/characterVoice/.test(fs.readFileSync(path.join(ROOT, "misc", "server.js"), "utf8")));
  check("the 👥 Room speaks each reply (H3CharVoice.say) and has the 🔊 switch on its bar", /root\.H3CharVoice\.say\(j\.name, j\.reply\)/.test(RM) && /b\.id = "rmVoice"/.test(RM));
  check("the 🏛 council's lines on the goal card are spoken once each (dataset.said)", /root\.H3CharVoice\.say\(T\[k\]\.who, T\[k\]\.text\)/.test(PG) && /d\.dataset\.said = String\(T\.length\)/.test(PG));
  check("static/charvoice.js is loaded by the page", /<script src="\/static\/charvoice\.js"><\/script>/.test(IX));
  const CVJ = require(path.join(ROOT, "static", "charvoice.js"));
  check("charvoice.js: its switch's storage key", CVJ.KEY === "h3.charVoice");
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
