#!/usr/bin/env node
/* bitGen Studio — 3.390.0 unit tests: 🔊 the character editor's voice cloner (static/voiceclone.js, window.H3CharVoiceClone). Tim (15 Dec):
 * "can we add voice clone to the character editor docker (omnigen) with the selectable waveform? to make it easier to create a new voice" */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const V = require(path.join(ROOT, "static", "voiceclone.js"));
check("playRange: the selection when there is one, else the whole clip", JSON.stringify(V.playRange({ a: 2, b: 9 }, 12)) === '{"a":2,"b":9,"whole":false}' && V.playRange(null, 12).whole && V.playRange({ a: 1, b: 1.01 }, 12).whole);
check("selText: said back, with advice when short or long", V.selText({ a: 3, b: 9 }) === "3.00s → 9.00s (6.00s)" && /short: 10-30 s/.test(V.selText({ a: 1, b: 2 })) && /long: 10-30 s is plenty/.test(V.selText({ a: 0, b: 50 })) && /drag across/.test(V.selText(null)));
check("voiceName: the character's name in the letters a voice name may have (lib/tts.js VOICE_RE)", V.voiceName("Samantha Guy") === "Samantha Guy" && V.voiceName("Zoë: the 1st!") === "Zo the 1st" && V.voiceName("") === "voice" && V.voiceName("x".repeat(60)).length === 48
  && /^[A-Za-z0-9._ -]{1,48}$/.test(V.voiceName("Kevin O'Brien")));
const pk = V.peaks([0, 0.5, -0.5, 0.25, -1, 1, 0, 0], 4);
check("peaks: [min, max] per column", JSON.stringify(pk) === "[[0,0.5],[-0.5,0.25],[-1,1],[0,0]]", pk);
const IX = rd("static", "index.html"), CH = rd("ext", "videodock", "characters.js"), S = rd("static", "voiceclone.js");
check("the editor: a 🔊 Voice tab (#chTabVoice) and the page loads the cloner", /data-chtab="chTabVoice"[^>]*>🔊 Voice<\/button>/.test(IX) && /<div id="chTabVoice" class="chtab" style="display:none"><\/div>/.test(IX) && /<script src="\/static\/voiceclone\.js"><\/script>/.test(IX));
check("…opening the tab opens the cloner for THAT character (a new one: saved first)", /if \(id === "chTabVoice" && window\.H3CharVoiceClone\) window\.H3CharVoiceClone\.open\(el\("chTabVoice"\), el\("chName"\)\.readOnly \? el\("chName"\)\.value\.trim\(\) : ""\)/.test(CH));
check("its name does not clash with the SFX docker's 🧬 cloner (window.H3VoiceClone)", /root\.H3CharVoiceClone = /.test(S) && !/root\.H3VoiceClone\b/.test(S) && /root\.H3VoiceClone = /.test(rd("ext", "sfxdock", "sfxclone.js")));
check("save = the file + the selection + the words to POST /api/tts/voices, then picked (POST /api/characters/voice/<name>); never without the words",
  /root\.fetch\("\/api\/tts\/voices", \{ method: "POST", body: form\(\{ name: vn, text:/.test(S) && /api\("\/api\/characters\/voice\/" \+ encodeURIComponent\(name\), \{ voice: vn \}\)/.test(S)
  && /fd\.append\("start", S\.sel\.a\); fd\.append\("end", S\.sel\.b\)/.test(S) && /the words first/.test(S));
console.log(`RESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
