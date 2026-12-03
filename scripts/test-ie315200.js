#!/usr/bin/env node
/* bitGen Studio 3.152.0 - MORE HOLES BY CLICKING (pcbodyshape.js): with a Hole the bar's feature and "＋ click = a hole" on, a
 * click on a face / plane of its body adds a spot (canvasToFace, one undo step), a click on a hole adds none, Alt+click a hole's
 * rim or middle takes it out (the last = the feature goes); the holes are marked on the canvas. Pins; the real run:
 * scripts/test-ie315200-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const BS = fs.readFileSync(path.join(__dirname, "..", "ext/imageeditdock/pcbodyshape.js"), "utf8");
let pass = 0, fail = 0;
const check = (n, c) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n); } };
check("pickPress asks holePress first (any Pick mode - before the 'body' mode return), Alt presses reach it through the document's capture",
  /if \(e\.button === 0 && !man && S\.tool === "move" && E\.pos && holePress\(e\)\) return;[^\n]*\n\s+if \(e\.button !== 0 \|\| man \|\| U3\.mode === "body"/.test(BS));
check("holeNow: only with '＋ click = a hole' on (remembered, on by default) and a Hole (not off) in the bar", /function holeNow\(L\) \{ if \(!U3\.holeAdd/.test(BS) && /U3\.holeAdd = store\.get\("bar3d\.holeAdd", true\) !== false/.test(BS) && /fn\.f\.type === "hole" && !fn\.f\.off/.test(BS));
check("a click on a face of the hole's body: a new spot on that face's plane (canvasToFace) - not on a hole already; Alt+click a hole (inside its rim / 8 px of its middle) = out, the last = the feature goes",
  /const hit = pickAt\(L, q, "face"\); if \(!hit \|\| hit\.bid !== fn\.ac\.id\) return false;/.test(BS) && /if \(at >= 0\) \{ say\("⊙ there is a hole there already/.test(BS) && /d <= Math\.max\(m\.rad, 8 \/ z\)/.test(BS) && /if \(pts\.length\) f\.pts = pts; else b2\.features = b2\.features\.filter\(\(x\) => x !== f\);/.test(BS));
check("the bar: '＋ click = a hole (N)' (#pc3dHoleAdd); the holes marked (rims + a cross) while it is on", /"pc3dHoleAdd"/.test(BS) && /"＋ click = a hole \(" \+ \(one\.pts \|\| \[\]\)\.length \+ "\)"/.test(BS) && /function holeMarks\(L, ac, f\)/.test(BS));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
