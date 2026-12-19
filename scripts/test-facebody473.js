#!/usr/bin/env node
/* 3.473.0 - Tim (20 Dec): "when making the character pictures, image1 will be the face, image2 will be the body, try to keep both the same".
 * lib/picNumbers.js (a person ref with part face / body), lib/characterSelfie.js refsFor (her first picture = face, second = body),
 * lib/shotSteps.js (after the first step: the picture so far 1, face 2, body 3), static/charselfie.js picResolve = resolve. */
"use strict";
const path = require("path"), fs = require("fs"), vm = require("vm");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const N = require(path.join(ROOT, "lib", "picNumbers.js")), SS = require(path.join(ROOT, "lib", "shotSteps.js"));
const R = [{ role: "person", part: "face" }, { role: "person", part: "body" }, { role: "clothing", why: "what it has on - Red dress" }];
const p = N.number("A selfie of a 24-year-old woman on the couch.", R, {});
check("her face picture is image 1, her body picture image 2 - said at her and at the end (keep both the same)",
  N.resolve(p, { 1: 1, 2: 2, 3: 3 }) === "A selfie of the 24-year-old woman (face in image 1, body in image 2) wearing the red dress in image 3 on the couch. The face exactly as in image 1. The body exactly as in image 2 - keep both the same.", N.resolve(p, { 1: 1, 2: 2, 3: 3 }));
check("…a body picture that did not load: only the face is said", N.resolve(p, { 1: 1, 3: 2 }) === "A selfie of the 24-year-old woman in image 1 wearing the red dress in image 2 on the couch. The face exactly as in image 1.", N.resolve(p, { 1: 1, 3: 2 }));
const src = fs.readFileSync(path.join(ROOT, "static", "charselfie.js"), "utf8");
const page = vm.runInNewContext(src.slice(src.indexOf("  function picResolve(prompt, map) {"), src.indexOf("  function numbered(prompt, list, only) {")) + "; picResolve");
check("the page's picResolve = resolve (face / body too)", [{ 1: 1, 2: 2, 3: 3 }, { 1: 1, 3: 2 }, { 2: 1 }, {}].every((m) => page(p, m) === N.resolve(p, m)));
check("refsFor: her first picture = part face, her second = part body", /part: i \? "body" : "face"/.test(fs.readFileSync(path.join(ROOT, "lib", "characterSelfie.js"), "utf8")));
const st = SS.plan({ prompt: "x", two: [{ role: "person", url: "/a" }, { role: "person", url: "/b" }], locs: [{ role: "environment", why: "Kitchen", url: "/k" }], noun: "woman", her: "her" });
check("steps after the first: so far (1), her face (2), her body (3) - \"her face exactly as in image 2 and her body exactly as in image 3 - keep both the same\"",
  st[1].refs.map((r) => r.from || r.role).join() === "prev,face,body,environment" && /her face exactly as in image \u27e62\u27e7 and her body exactly as in image \u27e63\u27e7 - keep both the same/.test(st[1].prompt), st[1]);
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
