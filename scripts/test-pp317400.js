#!/usr/bin/env node
/* bitGen Studio 3.174.0 - ◎ STATION HANDLES while ✎ Path is on (ext/pushpulldock/pppath.js stHandles / hitStation / stDragTo; profOf): each
 * station's ring gets X / Y edge handles, a corner (both, in proportion) and a turn handle (−45° beyond the ring); a drag hits the
 * station's own plane, previews live (PE.stOv) and lands as ONE undo step (setStation with an object); a ⊚ pipe's / a round
 * profile's ring is drawn (profOf: the pipe's profile, circles as two arcs - it threw before). The wiring (the browser test drags). */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const PT = fs.readFileSync(path.join(ROOT, "ext/pushpulldock/pppath.js"), "utf8");
check("stHandles: per station x / y / xy / a in its own turned frame (xr / yr from the station's x, n × x and turn), sizes from its shape or the profile",
  /function stHandles\(so\)/.test(PT) && /kind: "x", p: add\(q\.o, ex\)/.test(PT) && /kind: "xy", p: add\(q\.o, add\(ex, ey\)\)/.test(PT) && /kind: "a", p: add\(q\.o, mul\(sub\(xr, yr\), R \/ Math\.SQRT2\)\)/.test(PT) && /q0\.shape === "rect" \? num\(q0\.sw, w\)/.test(PT));
check("a drag hits the station's plane (the view's ray in the solid's space) -> X / Y % (≥ 1, Shift 0.1), both in proportion, or the turn (1°, Shift 15°); the preview follows (PE.stOv in stationsOf)",
  /function stDragTo\(ev\)/.test(PT) && /const t = dot\(sub\(D\.o, a\), D\.n\) \/ den/.test(PT) && /ov\.sx = Math\.max\(1, rnd\(\(dot\(v, D\.xr\) \/ D\.hx\) \* 100/.test(PT) && /fine \? 15 : 1/.test(PT) && /PE\.stOv && PE\.stOv\.i === i \? Object\.assign/.test(PT));
check("nodes win over station handles; on release ONE undo step (setStation with the values as an object)", /const hs = hitPoint\(ev\) \? null : hitStation\(ev\)/.test(PT) && /setStation\(PE\.sid, D\.i, vals\)/.test(PT) && /else if \(k && typeof k === "object"\) Object\.keys\(k\)/.test(PT));
check("profOf: a pipe's profile made from its size, circles as two arcs (placeSegs) - the rings and the live preview of ⊚ pipes / round profiles", /function profOf\(so, f\)/.test(PT) && /B3\(\)\.pipeProfile\(f, \{\}\)/.test(PT) && /B3\(\)\.placeSegs\(pr\.outer \|\| \[\], 1, 1, 0\)/.test(PT) && (PT.match(/prof = sw && profOf\(so, sw\.f\)/g) || []).length === 2);
check("the handles drawn: green size points, a violet turn point on a dashed line from the ring's middle", /pts\(sz, 0x22c55e, 10\); pts\(tn, 0xa855f7, 12\)/.test(PT) && /LineDashedMaterial\(\{ color: 0xa855f7/.test(PT));
check("nothing in server.js", !/stHandles/.test(fs.readFileSync(path.join(ROOT, "misc/server.js"), "utf8")));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
