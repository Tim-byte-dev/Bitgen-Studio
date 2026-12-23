#!/usr/bin/env node
/* bitGen Studio — 3.424.0 unit tests: 🧬 A CHARACTER'S LoRAs IN STORYBOARD SCENES. Tim (16 Dec, verbatim): "can you add it for storyboard
 * scenes".
 * lib/characterLoras.js forCast / namesIn (who rides: the picked cast, else the characters the scene's words name; their own LoRAs + the
 * things the scene names; ≤ 6; notes), routes/characters.js (the chain, ref2va and LTX scene paths take them + the trigger words). */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const L = require(path.join(ROOT, "lib", "characterLoras.js"));

const ANN = { name: "Ann Lee" }, BOB = { name: "Robert Stone", bitgen: { speaksAs: "Bob" } }, CY = { name: "Cy Park" };
const files = {
  "Ann Lee": [{ for: "self", path: "chars/ann.safetensors", weight: 0.8, kind: "both", trigger: "annlee" }, { for: "assets.info", item: "red bike", path: "things/bike.safetensors", weight: 0.6, kind: "video", trigger: "redbike" }],
  "Robert Stone": [{ for: "self", path: "chars/bob.safetensors", weight: 0.7, kind: "both", trigger: "bobstone" }, { for: "self", path: "chars/bob_still.safetensors", weight: 0.7, kind: "image", trigger: "" }],
  "Cy Park": [{ for: "self", path: "chars/cy.safetensors", weight: 0.7, kind: "both", trigger: "" }],
};
const deps = (picked) => ({ activeIds: () => picked, cast: () => [ANN, BOB, CY], list: (dir) => files[Object.keys(files).find((k) => dir.includes(k.replace(/ /g, "")) || dir.includes(k))] || [] });
// the mind folder names the character (characters/<id>/bitgen) - find its files by the name in the path
const M = require(path.join(ROOT, "lib", "characterMind.js"));
const byDir = {}; for (const p of [ANN, BOB, CY]) byDir[M.mindDir(p.name)] = files[p.name];
const dep = (picked) => Object.assign(deps(picked), { list: (dir) => byDir[dir] || [] });

const a = L.forCast(undefined, "Ann rides her red bike past Bob's house", "video", dep(null));
check("no cast picked: the characters the scene names (Ann, and Bob by what he is called) - not Cy; Ann's bike (a video LoRA) rides too",
  a.loras.map((x) => x.path).join() === "chars/ann.safetensors,things/bike.safetensors,chars/bob.safetensors" && a.triggers.join() === "annlee,redbike,bobstone", a);
check("…the notes say whose LoRA and what for", a.notes.join(" | ") === "Ann Lee: LoRA chars/ann.safetensors @ 0.8 | Ann Lee: LoRA things/bike.safetensors @ 0.6 (red bike) | Robert Stone: LoRA chars/bob.safetensors @ 0.7", a.notes);
const b = L.forCast(undefined, "<subject 1> walks into the room", "video", dep(["x"]));
check("a cast picked for the board: all of it rides (the scene may name them as <subject n>); pictures-only LoRAs stay out of a video",
  b.loras.map((x) => x.path).join() === "chars/ann.safetensors,chars/bob.safetensors,chars/cy.safetensors" && !b.loras.some((x) => /still/.test(x.path)), b);
check("nobody named, no cast picked: none", L.forCast(undefined, "the city at night", "video", dep(null)).loras.length === 0);
check("namesIn: whole words - the full name, the first name or what they are called", L.namesIn("Ann walks", ANN) && !L.namesIn("Annabel walks", ANN) && L.namesIn("bob waves", BOB) && L.namesIn("Robert Stone waves", BOB) && !L.namesIn("Bobby waves", BOB));
const many = {}; for (let i = 0; i < 4; i++) byDir[M.mindDir("Many" + i)] = [{ for: "self", path: `m${i}a.safetensors`, weight: 0.5, kind: "both" }, { for: "self", path: `m${i}b.safetensors`, weight: 0.5, kind: "both" }];
const mc = L.forCast(undefined, "x", "video", { activeIds: () => ["all"], cast: () => [0, 1, 2, 3].map((i) => ({ name: "Many" + i })), list: (dir) => byDir[dir] || [] });
check("at most 6 together", mc.loras.length === 6, mc.loras.length);

const RC = rd("routes", "characters.js");
check("the chain path (queueScene): the cast's LoRAs join the video LoRAs, their notes, the trigger words in the prompt (and the long run's)",
  /const castL = (require\("\.\.\/lib\/scenePlace"\)\.withPlace\()?require\("\.\.\/lib\/characterLoras"\)\.forCast\(project, \(r\.prompt \|\| \[\]\)\.join\(" "\), "video"\)(, r, "video"\))?;[^\n]*\n  const extraV = \(require\("\.\.\/lib\/basicUse"\)\.loras\("video"\) \? tempLoras\.read\(core\.projDir\(project \|\| core\.getProject\(\)\), "video"\) : \[\]\)\.concat\(tempLoras\.normalize\(castL\.loras\)\);/.test(RC)
  && /let notes = \[\.\.\.castL\.notes\];/.test(RC) && /prompt: (?:require\("\.\.\/lib\/naturalLook"\)\.scene\()?require\("\.\.\/lib\/characterLoras"\)\.withTriggers\(jobPrompt, castL\.triggers\)(?:, castL\))?,/.test(RC) && /H3L\.params\(\{ prompt: (?:require\("\.\.\/lib\/naturalLook"\)\.scene\()?require\("\.\.\/lib\/characterLoras"\)\.withTriggers\(jobPrompt, castL\.triggers\)/.test(RC));
check("the ref2va path (queueRefScene): the same LoRAs + notes + triggers", (RC.match(/const castL = (require\("\.\.\/lib\/scenePlace"\)\.withPlace\()?require\("\.\.\/lib\/characterLoras"\)\.forCast/g) || []).length === 3 /* 3.501.0: + the place's LoRAs */ && /const notes = \[\.\.\.castL\.notes\];/.test(RC) && /\|\| \("scene " \+ n\)\)\.replace\([^\n]*, castL\.triggers\)/.test(RC));
check("the LTX path: the cast's LoRAs whatever Override says, the triggers as a prompt line, the notes", /\(rsRec && rsRec\.basic_override && require\("\.\.\/lib\/basicUse"\)\.loras\("video"\) \? tempLoras\.read\(core\.projDir\(project \|\| core\.getProject\(\)\), "video"\) : \[\]\)\.concat\(tempLoras\.normalize\(castL\.loras\)\)/.test(RC)
  && /ltxScenes\.plan\(\{ r: castL\.triggers\.length \? Object\.assign\(\{\}, (r|rN), \{ prompt: \(\1\.prompt \|\| \[\]\)\.concat\(\[castL\.triggers\.join\(", "\)\]\) \}\) : \1,/.test(RC) && /\.\.\.\(rs\.notes \|\| \[\]\), \.\.\.castL\.notes\]/.test(RC));
console.log(`RESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
