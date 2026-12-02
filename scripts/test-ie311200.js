#!/usr/bin/env node
/* bitGen Studio 3.112.0: LiveSketch's timer (pcvarline.js) and a letter's own size from its node (pctexthand.js) - the
 * last CorelDRAW left-overs. Tim: "finish up the corel gap please". */
"use strict";
const fs = require("fs"), path = require("path");
const V = require("../ext/imageeditdock/pcvarline.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
check("timerSays: within the time = the same curve, after it = a new one", V.timerSays(1000, 1800, 1) === "same" && V.timerSays(1000, 2001, 1) === "new");
check("timerSays: the first stroke (nothing before) = a new curve; timer 0 = by distance only (as before)", V.timerSays(0, 50, 2) === "new" && V.timerSays(1000, 1100, 0) === "distance");
const src = (f) => fs.readFileSync(path.join(__dirname, "../ext/imageeditdock/" + f), "utf8");
const vl = src("pcvarline.js"), th = src("pctexthand.js"), gap = fs.readFileSync(path.join(__dirname, "../docs/CORELDRAW-GAP.md"), "utf8");
check("LiveSketch bar: Timer (s); a stroke within the time away from the curve = another part of it (shape.lsk.more)", /id="lskT"/.test(vl) && /more: \(cur\.shape\.lsk\.more \|\| \[\]\)\.concat\(\[stroke\]\)/.test(vl) && /const pathOf = \(lsk\)/.test(vl));
check("letter nodes' bar: A (the picked letters' own size) through the runs (size), the rest of the text kept", /id="thSz"/.test(th) && /setAll\("letter size", \(\) => \(\{ size:/.test(th));
check("CORELDRAW-GAP: no ❌ left; the 🟡 rows are done", !/\| ❌/.test(gap) && !/🟡 some \|/.test(gap) && !/🟡 lists in the WP layer/.test(gap));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
