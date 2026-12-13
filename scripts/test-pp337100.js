#!/usr/bin/env node
/* bitGen Studio 3.371.0: ppfacedrag.js's pure part - a face's tilt (Alt+drag) and in-plane scale (Ctrl+drag) in the 📏 Sketcher, and
 * the wiring (pptools: the Alt / Ctrl press waits on a solid's face, a click is replayed; one picked face's drag = its Push/Pull;
 * ppedit: a mesh face Alt = turn, Ctrl = scale; ppmoveparts showFn / commitFn). */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), F = require(path.join(ROOT, "ext", "pushpulldock", "ppfacedrag.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const near = (a, b, e = 1e-9) => a.every((x, i) => Math.abs(x - b[i]) < e);
const rd = (f) => fs.readFileSync(path.join(ROOT, "ext", "pushpulldock", f), "utf8");
// a face at x = 0.5 (normal +X), middle [0.5, 0, 0.5]
const n = [1, 0, 0], c = [0.5, 0, 0.5];
check("rotAxis: a quarter turn round Z through the origin", near(F.rotAxis([1, 0, 0], [0, 0, 0], [0, 0, 1], 90), [0, 1, 0], 1e-12));
check("rotAxis: the axis's own points stay", near(F.rotAxis([0.5, 0, 0.9], c, [0, 0, 1], 33), [0.5, 0, 0.9], 1e-12));
const ax = F.tiltAxis(n, [0, 0, 0.3]);   // dragged up (+Z) on the face
check("tiltAxis: in the face's plane, across the drag (dragged along Z -> the axis is ±Y)", ax && Math.abs(ax[0]) < 1e-12 && Math.abs(Math.abs(ax[1]) - 1) < 1e-12 && Math.abs(ax[2]) < 1e-12, ax);
const top = F.rotAxis([0.5, 0, 1], c, ax, 10), bot = F.rotAxis([0.5, 0, 0], c, ax, 10);
check("…+deg lifts the side dragged toward OUT along the normal (the top edge out, the bottom in)", top[0] > 0.5 && bot[0] < 0.5, { top, bot });
check("tiltAxis: a drag along the normal only (no in-plane part) gives none", F.tiltAxis(n, [0.2, 0, 0]) === null);
check("scaleIn: twice as big in the plane round the middle", near(F.scaleIn([0.5, 0.5, 1], c, n, 2), [0.5, 1, 1.5], 1e-12));
check("scaleIn: the height off the plane kept", near(F.scaleIn([0.7, 0.5, 1], c, n, 2), [0.7, 1, 1.5], 1e-12));
check("scaleFactor: twice as far from the middle on screen = 2", F.scaleFactor([100, 100], [150, 100], [200, 100]) === 2);
check("scaleFactor: closer = smaller, clamped at 0.05", Math.abs(F.scaleFactor([100, 100], [150, 100], [125, 100]) - 0.5) < 1e-12 && F.scaleFactor([100, 100], [150, 100], [100, 100]) === 0.05);
check("scaleFactor: pressed on the middle - right / up = bigger", F.scaleFactor([100, 100], [101, 100], [151, 100]) > 1 && F.scaleFactor([100, 100], [101, 100], [101, 50]) > 1);
check("stepDeg: 1° steps, Shift free (0.1°)", F.stepDeg(12.6) === 13 && F.stepDeg(12.64, true) === 12.6);
check("stepK: 1 % steps, Shift free (0.1 %)", F.stepK(1.234) === 1.23 && F.stepK(1.2344, true) === 1.234 && F.stepK(0.01) === 0.05);
check("worldN: a solid turned 90° round Z - its local +X is world +Y", near(F.worldN({ R: [[0, 1, 0], [-1, 0, 0], [0, 0, 1]] }, [1, 0, 0]), [0, 1, 0], 1e-12));
const T = rd("pptools.js"), E = rd("ppedit.js"), MP = rd("ppmoveparts.js"), J = JSON.parse(rd("ext.json"));
check("pptools: an Alt / Ctrl press on a solid's face waits (PPFaceDrag.pending), a click without a drag is replayed (fdSkip)", /PPFaceDrag\.pending\(ev, V, ev\.altKey \? "tilt" : "scale"\)/.test(T) && /fdSkip = true; try \{ down\(d\.ev0\); up\(ev\); \}/.test(T));
check("pptools: ONE picked face of a solid pressed in the auto ✥ Move waits (FW); once it moves = ➤ Select's drag (its Push/Pull, kept picked); a click is replayed (✥ ⇄ ⟳)", /pk\.length === 1 && pk\[0\]\.kind === "face"\) \{ FW = \{ ev0: ev/.test(T) && /ctx\.keepPickOnce = true; try \{ use\("select"\); down\(e0\); \}/.test(T) && /fwSkip = true; try \{ down\(e0\); up\(ev\); \}/.test(T));
check("pptools: Esc / reset puts a tilt / scale back", /function reset\(\) \{ FW = null; if \(FD && root\.PPFaceDrag\) \{ root\.PPFaceDrag\.cancel\(FD\)/.test(T));
check("ppedit: a mesh face - Alt+drag turns, Ctrl+drag scales (was Ctrl = turn)", /ev\.altKey \? "turn" : ev\.ctrlKey \|\| ev\.metaKey \? "mscale" : "extrude"/.test(E) && /D\.mode === "mscale"/.test(E));
check("ppmoveparts: showFn + commitFn (each corner by its own vector, ONE moveCorners step)", /const showFn = \(h, fn\)/.test(MP) && /function commitFn\(h, fn, label\)/.test(MP) && /showFn, back, commit, commitFn/.test(MP));
check("ext.json loads ppfacedrag.js after ppmoveparts.js (and ppaibuild.js - test-pp320100 keeps those two together)", (() => { const L = J.scripts || J.files || []; return L.indexOf("ppfacedrag.js") > L.indexOf("ppmoveparts.js") && L.indexOf("ppaibuild.js") === L.indexOf("ppmoveparts.js") + 1; })());
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
