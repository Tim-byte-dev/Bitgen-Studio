#!/usr/bin/env node
/* bitGen Studio — 3.212.0: 〰 Artistic Media ALONG A PATH (ext/imageeditdock/pcdraw.js alongPts + alongPath) - the pure part and
 * the hooks. Tim: "can i have a brush follow a path like artistic text in coreldraw". */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const D = require("../ext/imageeditdock/pcdraw.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const pts = D.alongPts([[0, 0], [10, 0], [10, 7]], 2);
check("alongPts: a polyline as points every 2 px (17 px long = 9 + the end), pressure 0.5, the corner's turn kept", pts.length === 10 && pts.every((q) => q[2] === 0.5) && pts[5][0] === 10 && pts[5][1] === 0 && pts[9][0] === 10 && pts[9][1] === 7, pts);
const gaps = pts.slice(1, -1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]));
check("…evenly (each step 2 px along the line)", gaps.every((g) => Math.abs(g - 2) < 1e-6 || g < 2), gaps);
check("alongPts: nothing / a point = no stroke", D.alongPts([], 2).length === 0 && D.alongPts([[1, 1]], 2).length === 0);
const SRC = fs.readFileSync(path.join(ROOT, "ext/imageeditdock/pcdraw.js"), "utf8");
check("the Artistic Media bar: 〰 Along a path (#cdMAlong) -> alongPath: the picked path (work / saved) or the active line / curve layer, one stroke layer per part, one undo step, the stroke's points kept (media.along)",
  /id="cdMAlong"/.test(SRC) && /al\.onclick = \(\) => alongPath\(\);/.test(SRC) && /V\.once\("artistic media along a path"/.test(SRC) && /L\.shape\.media = Object\.assign\(\{ pts, o, along: from \}, ref \? \{ src: ref, sub: k \} : \{\}\);/.test(SRC) && /alongPts\(Q\.flatten\(sub, 0\.25\), 2\)/.test(SRC));
check("3.213.0 LIVE: the stroke keeps its source (src = work / saved / layer + sub) and is laid again when that part changes - checked before each screen render (D.render) and on the overlay (a path re-draws only there), first sight = as made",
  /function liveFollow\(\)/.test(SRC) && /if \(was === undefined\) continue;/.test(SRC) && /D\.render = function \(d, env\)/.test(SRC) && /E\.overlayHooks\.push\(\(\) => \{ if \(liveBusy\) return;/.test(SRC) && /r\.k === "work" \? S\.work : r\.k === "saved"/.test(SRC));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
