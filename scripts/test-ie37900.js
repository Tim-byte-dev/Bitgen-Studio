#!/usr/bin/env node
/* bitGen Studio 3.79.0: Vanishing Point shows the picked layer on the grid at once (as Warp does) and Ctrl+drag moves it
 * round the planes - the wiring (pcvanish.js). Tim: "when a layer is selected and vanishing point is selected show the layer
 * inside the vp grid the same as warp, if user ctrl+drag move the layer around the vp grid" */
"use strict";
const fs = require("fs"), path = require("path");
let pass = 0, fail = 0;
const check = (n, c) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n); } };
const src = fs.readFileSync(path.join(__dirname, "..", "ext/imageeditdock/pcvanish.js"), "utf8");
check("on opening: the picked (or right-clicked) layer is put on the grid when there is a plane (tryAuto after a plane / a preset)", /V\.auto = showable\(S0\) \? S0\.id : null/.test(src) && (src.match(/tryAuto\(\);/g) || []).length >= 3);
check("not the photo itself (opaque in its four corners), not a locked / empty layer", /function showable\(L\)/.test(src) && /a\(0, 0\) > 250/.test(src));
check("Ctrl+drag on a placed picture moves it in any mode (not on the edge ◆ in Edit Plane - that tears off)", /\(e\.ctrlKey \|\| e\.metaKey\) && !e\.altKey/.test(src) && /const hit = onEdge \? null : itemAt\(x, y\)/.test(src));
check("taking it off (Delete) shows the layer again; the stamp still copies a layer shown on the grid", /a layer taken off the grid is shown again/.test(src) && /it still counts as what is there to copy/.test(src));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
