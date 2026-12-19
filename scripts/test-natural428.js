#!/usr/bin/env node
/* bitGen Studio — 3.428.0 unit tests: 🙂 CHARACTERS LOOK NATURAL. Tim (17 Dec, verbatim): "can we have the characters look natural for the
 * videos and pictures, no blushing , or flush face. they are starting to look like santa."
 * lib/naturalLook.js (clean, natural, negative, scene), the routes (/api/genimage + /api/generate with a character, the three StoryBoard
 * scene paths), lib/characterLook.js (no "flushed"), lib/characterSelfie.js (the shot writer told), lib/characterLoras.js forCast who. */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const N = require(path.join(ROOT, "lib", "naturalLook.js"));
const C = (t) => N.clean(t);
check("rosy cheeks out, the rest kept", C("Ann smiling at the beach, rosy cheeks, golden hour") === "Ann smiling at the beach, golden hour", C("Ann smiling at the beach, rosy cheeks, golden hour"));
check("a verb with its adverb and 'and': \"she blushes deeply and looks away\" -> \"she looks away\"", C("she blushes deeply and looks away") === "she looks away");
check("\"flushed and sweaty\" -> \"sweaty\"", C("selfie after a run, flushed and sweaty, hair messy") === "selfie after a run, sweaty, hair messy");
check("\"with a slight blush on her cheeks\" goes whole", C("a warm smile with a slight blush on her cheeks, soft window light") === "a warm smile, soft window light");
check("\"his cheeks turning red\" / \"her face flushed with excitement\" go whole", C("his cheeks turning red, laughing") === "laughing" && C("her face flushed with excitement, eyes bright") === "eyes bright");
check("sun-kissed skin, a red nose from the cold, a blushing bride", C("sun-kissed skin, freckles, wet hair") === "freckles, wet hair" && C("red nose from the cold, scarf") === "scarf" && C("blushing bride") === "bride");
check("\"Sam laughs, blushing slightly, and waves\" reads on", C("Sam laughs, blushing slightly, and waves") === "Sam laughs, and waves", C("Sam laughs, blushing slightly, and waves"));
check("left alone: red clothes, a pink scarf, a warm smile, flushing a toilet, nothing to clean", C("Ann in a red dress with a pink scarf") === "Ann in a red dress with a pink scarf" && C("warm smile, soft light") === "warm smile, soft light" && C("She flushed the toilet.") === "She flushed the toilet." && C("Kevin at his desk, focused") === "Kevin at his desk, focused");
check("natural(): clean + one line asking for natural skin (once; never the word 'blush' in the prompt)", N.natural("Ann at the beach, rosy cheeks") === "Ann at the beach, realistic skin texture with fine pores, matte natural skin" && N.natural(N.natural("Ann")) === N.natural("Ann") && !/blush/i.test(N.natural("x")) && N.natural("") === "");
check("negative(): the blush words added once, after what was there", N.negative("blurry, low quality") === "blurry, low quality, " + N.NEG.join(", ") && N.negative(N.negative("")) === N.NEG.join(", ") && N.NEG.includes("rosy cheeks") && N.NEG.includes("red nose"));
check("scene(): natural only when the scene has a character in it", N.scene("a beach, rosy cheeks", { who: ["Ann"] }) === "a beach, realistic skin texture with fine pores, matte natural skin" && N.scene("a beach, rosy cheeks", { who: [] }) === "a beach, rosy cheeks" && N.scene("x", null) === "x");
const IX = rd("routes", "index.js"), RC = rd("routes", "characters.js");
check("/api/genimage + /api/generate: a character's shot (🤳 🎥 📷 📹, the portrait) - natural prompt + the negative", /if \(b\.character\) \{ try \{ const NL = require\("\.\.\/lib\/naturalLook"\); prompt = NL\.natural\(prompt\); b\.negative = NL\.negative\(b\.negative\);/.test(IX) && /if \(f\.character\) \{ try \{ const NL = require\("\.\.\/lib\/naturalLook"\); prompt = NL\.natural\(prompt\); f\.negative = NL\.negative\(f\.negative\);/.test(IX));
check("StoryBoard: the chain, ref2va and LTX scene paths with a character look natural", (RC.match(/require\("\.\.\/lib\/naturalLook"\)\.scene\(require\("\.\.\/lib\/characterLoras"\)\.withTriggers\(/g) || []).length === 3 && /const rN = castL\.who && castL\.who\.length \?/.test(RC) && /who: who\.map\(\(p\) => p\.name\)/.test(rd("lib", "characterLoras.js")));
check("the look no longer says \"flushed\" after a workout", !/"flushed and sweaty"/.test(rd("lib", "characterLook.js")) && /"a little sweaty"/.test(rd("lib", "characterLook.js")));
const S = require(path.join(ROOT, "lib", "characterSelfie.js"));
check("the shot writer (selfie, video selfie, Tim's photo, Tim's film) is told: natural, never blushing / flushed", ["image", "video", "photo", "film"].every((k) => /natural matte skin with real texture \(pores, fine lines\) - never blushing, flushed or red-cheeked/ /* 3.462.0 */.test(S.ASK[k])));
console.log(`RESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
