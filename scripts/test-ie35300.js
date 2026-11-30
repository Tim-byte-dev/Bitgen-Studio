#!/usr/bin/env node
/* bitGen Studio — 3.53.0: ✨ RESTYLE (pcrestyle.js), ✨ RECOMPOSE (pcrecompose.js), ✨ SELECT PEOPLE & DETAILS (pcpeople.js) -
 * IMAGE-EDITOR-GAP Round 2 item 7. Tim (verbatim): "continue please" */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), X = path.join(ROOT, "ext", "imageeditdock");
const RS = require(path.join(X, "pcrestyle.js")), RC = require(path.join(X, "pcrecompose.js")), PP = require(path.join(X, "pcpeople.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

/* ---- Restyle */
check("twelve looks, each with words for the model", RS.LOOKS.length === 12 && RS.LOOKS.every((l) => l[0] && l[1] && l[2].length > 15));
check("promptFor: the look, then your words, then 'keep the composition'", RS.promptFor("oil", "at night") === "the same picture as an oil painting, visible brush strokes, rich colour, canvas texture, at night, the same subjects, layout and composition");
check("promptFor: only your words", RS.promptFor("", "a mosaic") === "the same picture as a mosaic, the same subjects, layout and composition");
check("strengthFor: 5..95; Keep the composition = at most 70", RS.strengthFor(90, false) === 90 && RS.strengthFor(90, true) === 70 && RS.strengthFor(2, false) === 5 && RS.strengthFor(40, true) === 40);

/* ---- Recompose */
check("parseRatio: 16:9, 4x5, 1.5; bad = 0", Math.abs(RC.parseRatio("16:9") - 16 / 9) < 1e-9 && RC.parseRatio("4x5") === 0.8 && RC.parseRatio("1.5") === 1.5 && RC.parseRatio("cat") === 0);
const a = RC.recomposeSize(400, 300, 1), b = RC.recomposeSize(400, 300, 16 / 9), c = RC.recomposeSize(400, 300, 9 / 16);
check("recomposeSize: the canvas only GROWS to the shape (nothing cut off)", a.W === 400 && a.H === 400 && b.W === 533 && b.H === 300 && c.W === 400 && c.H === 711, { a, b, c });
const pl = RC.placeOf(400, 300, 400, 400, 0.5, 0), pc = RC.placeOf(400, 300, 400, 400, 0.5, 0.5);
check("placeOf: as Canvas Size anchors it (top / middle)", pl.y === 0 && pc.y === 50 && pc.x === 0);
const m = RC.newRoomMask(10, 6, 10, 10, 0.5, 0.5, 1), at = (x, y) => m[y * 10 + x];
check("newRoomMask: the new strips (top + bottom) marked, reaching 1 px into the picture there - not at the sides with no new room",
  at(5, 0) === 255 && at(5, 1) === 255 && at(5, 2) === 255 && at(5, 3) === 0 && at(5, 6) === 0 && at(5, 7) === 255 && at(5, 9) === 255 && at(0, 5) === 0 && at(9, 5) === 0);
const m2 = RC.newRoomMask(6, 10, 10, 10, 0, 0.5, 2);
check("newRoomMask anchored left: only the right strip (+ 2 px in)", m2[5 * 10 + 0] === 0 && m2[5 * 10 + 3] === 0 && m2[5 * 10 + 4] === 255 && m2[5 * 10 + 9] === 255);

/* ---- People & Details */
check("ten parts asked for by words (person, face, hair, skin, eyes, mouth, top, bottom, shoes, accessories)", PP.PARTS.map((p) => p[0]).join() === "person,face,hair,skin,eyes,mouth,top,bottom,shoes,accessories" && PP.wordsOf("hair") === "hair" && /glasses/.test(PP.wordsOf("accessories")));
check("union: the larger of the two at each point (a copy)", PP.union(new Uint8Array([0, 200, 10]), new Uint8Array([100, 50, 0])).join() === "100,200,10");

/* ---- the page */
const rs = read("ext/imageeditdock/pcrestyle.js"), rc = read("ext/imageeditdock/pcrecompose.js"), pp = read("ext/imageeditdock/pcpeople.js"), ie = read("ext/imageeditdock/imageedit.js"), ext = JSON.parse(read("ext/imageeditdock/ext.json")).scripts;
check("Image ▸ ✨ Restyle… = a ✨ Refine at the Intensity, the result a new layer", /addCmd\("image\.restyle", "✨ Restyle…"/.test(rs) && /mode: "refine", strength, prompt, direct: true/.test(rs));
check("Image ▸ ✨ Recompose… = Canvas Size to the shape, then the new room outpainted (runAI expand with the room as the mask)", /addCmd\("image\.recompose", "✨ Recompose…"/.test(rc) && /E\.img\.canvas\(W, H, ax, ay\)/.test(rc) && /mode: "generate", fillKind: "expand", mask/.test(rc));
check("Select ▸ ✨ People & Details… = Segment Anything by words per part; the selection by its op; channels when asked", /addCmd\("sel\.people", "✨ People & Details…"/.test(pp) && /E\.segRequest\("text", \{ prompt: p\[2\]/.test(pp) && /E\.applyShape\(r\.all, o\.op/.test(pp) && /S\.channels = S\.channels\.concat/.test(pp));
check("ext.json (… pclightai, pcrestyle, pcrecompose, pcpeople) + installed", ext.indexOf("pcrestyle.js") === ext.indexOf("pclightai.js") + 1 && ext.indexOf("pcrecompose.js") === ext.indexOf("pcrestyle.js") + 1 && ext.indexOf("pcpeople.js") === ext.indexOf("pcrecompose.js") + 1
  && /PCRestyle\.install\(E\)/.test(ie) && /PCRecompose\.install\(E\)/.test(ie) && /PCPeople\.install\(E\)/.test(ie));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
