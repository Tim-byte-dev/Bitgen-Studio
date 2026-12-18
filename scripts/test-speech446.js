#!/usr/bin/env node
/* bitGen Studio - 3.446.0 🎥 A CHARACTER'S VIDEO SAYS ITS LINE AND STOPS. Tim (17 Dec, verbatim, with Kevin's 15 s video): "this is kevin, he continues
 * to speak the instructions to minimax after his brief". The look lines (Always the same man… Right now…) were added AFTER his quoted line and
 * the clip ran 15 s for a 3 s line - MiniMax H3 read on. lib/characterSelfie.js speechLast (one line, LAST, then silence; seconds that fit),
 * prompt() (speech + seconds back for a video), static/charselfie.js + static/index.html (the render's own length, Basic Settings untouched). */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const S = require(path.join(ROOT, "lib", "characterSelfie.js")), VS = require(path.join(ROOT, "lib", "voiceStyle.js")), C = require(path.join(ROOT, "lib", "characters.js")), core = require(path.join(ROOT, "lib", "core.js"));
const NAME = "Speech446 Kevin " + process.pid;
(async () => {
  try {
    const P1 = 'A 41-year-old man films a selfie video at his desk. He leans in and says "Hey Tim, the poster is coming along - come and have a look!" then tilts the phone to the whiteboard. Always the same 41-year-old man: short grey hair (his face, body, hair and head exactly as in the reference pictures). Right now: a denim shirt, hair dry.';
    const r1 = S.speechLast(P1, "Here you go!", "man"), lines = r1.prompt.split("\n");
    check("speechLast(): the quoted line taken out of the action and put LAST - after the look lines; then he stops (silence to the end)",
      r1.line === "Hey Tim, the poster is coming along - come and have a look!" && !/says "/.test(lines[0]) && /Right now: a denim shirt, hair dry\.$/.test(lines[0])
      && lines[1] === "He looks into the lens and says, warmly:" && lines[2] === '"Hey Tim, the poster is coming along - come and have a look!"' && /^Then he stops talking and smiles, his lips closed - silence to the end\.$/.test(lines[3]) && lines.length === 4, r1.prompt);
    const f1 = VS.formatSpeech(r1.prompt, { audioNames: [] }).text;
    check("…what the render gets (MiniMax H3 dialogue): ONE <d> line, nothing but the silent beat after it (no look lines to read out)", (f1.match(/<d>\[English\]/g) || []).length === 1 && /<d>\[English\] Hey Tim, the poster is coming along - come and have a look!<\/d>\nThen he stops talking/.test(f1) && !/<\/d>[\s\S]*Always the same/.test(f1), f1.slice(-300));
    check("…seconds for the line and room to move (12 words -> 9 s, not the 15 s of Basic Settings); 8 - 15 s (3.447.0: 5 s was too short)", r1.seconds === 9 && S.speechLast('He says "Hi there!"', "", "man").seconds === 8, r1.seconds);
    const r2 = S.speechLast('She waves and says "Morning!" then says "look at the sea, it is so calm today" while "golden light" fills the frame.', "x", "woman");
    check("several quotes: the first real line spoken (2+ words), every other quoted bit out of the action; she / her", r2.line === "look at the sea, it is so calm today" && !/"/.test(r2.prompt.split("\n")[0]) && /^She looks into the lens/.test(r2.prompt.split("\n")[1]) && /her lips closed/.test(r2.prompt), r2);
    const r3 = S.speechLast("A man films a selfie video in his kitchen, smiling.", "Dinner's nearly ready, come home soon", "man");
    check("no quote in the prompt: its SAY line is spoken", r3.line === "Dinner's nearly ready, come home soon" && /"Dinner's nearly ready, come home soon"/.test(r3.prompt));
    const long = "word ".repeat(40).trim(), r4 = S.speechLast(`He says "${long}"`, "", "man");
    check("a long line is cut to " + S.MAX_WORDS + " words; at most 15 s", r4.line.split(/\s+/).length <= S.MAX_WORDS && r4.seconds <= 15, r4);
    const r5 = S.speechLast("He grins at the camera: “Told you it would work.” Then he laughs.", "", "man");
    check("curly quotes and ': \"…\"' handled", r5.line === "Told you it would work." && !/[“”]/.test(r5.prompt.split("\n")[0]) && /He grins at the camera\. Then he laughs\./.test(r5.prompt.split("\n")[0]), r5.prompt);
    // 3.447.0 (Tim: "it just said a man in his mid to late fifties exactly as in the reference pictures")
    const k1 = S.speechLast('A man "in his mid to late fifties, exactly as in the reference pictures" films a selfie video at his desk. He grins and waves.', "Hey Tim, the poster is nearly done!", "man");
    check("3.447.0 - his model's quote around his DESCRIPTION is never spoken: his SAY line is; the description out of the action", k1.line === "Hey Tim, the poster is nearly done!" && !/fifties|reference/.test(k1.prompt), k1);
    check("describes(): the look / 'year-old' / 'exactly as' / a third-person 'a man …' are descriptions; 'Hey Tim, come and see' is not", S.describes("a man in his fifties") && S.describes("exactly as in the reference pictures") && S.describes("a 41-year-old man") && !S.describes("Hey Tim, come and see") && !S.describes("A big day - you'll love it"));
    const k2 = S.speechLast('He films a selfie video, "a weathered man with grey stubble".', "A man in his fifties waving", "man");
    check("…no real line at all: no speech - he smiles without a word, silence to the end", k2.line === "" && /He smiles into the lens without a word - silence to the end\.$/.test(k2.prompt) && !/weathered|fifties/.test(k2.prompt), k2);
    // prompt(): a video gets the speech last + its seconds; a photo is as before
    C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, persona: "A graphic designer.", age: 41, pronouns: "he/him", llm_file: "kev.gguf", bitgen: { speaksAs: "Kev" } }));
    const complete = async () => ({ ok: true, text: 'NOW: nothing\nSAY: Look what I am making!\nFRAME: a selfie of a 41-year-old man at his desk.\nPROMPT: a 41-year-old man films a selfie video at his desk and says "Hey Tim, come and see the poster" then turns the phone to the whiteboard.' });
    const v = await S.prompt(core, { name: NAME, kind: "video", complete });
    check("prompt(video): the action + the line LAST, NO look lines (3.447.0 - the first-frame photo carries the look; its FRAME keeps them), speech {line, seconds}", v.ok && v.speech && v.speech.line === "Hey Tim, come and see the poster" && v.speech.seconds >= 8 && v.speech.seconds <= 15
      && /Then he stops talking and smiles, his lips closed - silence to the end\.$/.test(v.prompt) && !/Always the same|Right now:|reference pictures/.test(v.prompt) && /Always the same/.test(v.frame), { prompt: v.prompt, frame: v.frame });
    const ph = await S.prompt(core, { name: NAME, kind: "image", complete: async () => ({ ok: true, text: "NOW: nothing\nSAY: Hi\nPROMPT: a selfie of a 41-year-old man at his desk." }) });
    check("…'they' for a character without pronouns: 'They look… say… stop… smile'", /^They look into the lens and say, warmly:$/m.test(S.speechLast('x says "hi you"', "", "person").prompt) && /Then they stop talking and smile, their lips closed/.test(S.speechLast('x says "hi you"', "", "person").prompt));
    check("prompt(image): no speech, no silent beat - as before", ph.ok && !ph.speech && !/says, warmly|silence to the end/.test(ph.prompt));
    const CS = fs.readFileSync(path.join(ROOT, "static", "charselfie.js"), "utf8"), IX = fs.readFileSync(path.join(ROOT, "static", "index.html"), "utf8");
    check("the page: the video render carries the length (once.seconds - both the plain and the photo-first video); secondsNow() reads it, the Basic Settings box is never changed",
      /if \(k === "video" && j\.speech\) \{ once\.seconds = j\.speech\.seconds;/.test(CS) && /mode: "fl2va", from: pic, seconds: j\.speech \? j\.speech\.seconds : undefined/.test(CS)   /* 3.454.4: + asked; Override wins (test-length4544) */ && /function secondsNow\(\) \{ const o = window\.H3GenNow; return o && \+o\.seconds > 0 && o\.selfie === "video"/.test(IX)
      && /function framesFromSeconds\(\) \{\n  const s = secondsNow\(\);/.test(IX) && !/secBox\.value =/.test(IX));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally { try { C.remove(NAME); } catch (e) { /* fine */ } }
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
