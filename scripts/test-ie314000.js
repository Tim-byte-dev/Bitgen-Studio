#!/usr/bin/env node
/* bitGen Studio 3.140.0 - a REVOLVE's angle handle on the image editor's canvas (pcbodyshape.js arcOf), pinned. The real
 * drag (OpenCascade) is scripts/test-ie314000-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const BS = fs.readFileSync(path.join(__dirname, "..", "ext/imageeditdock/pcbodyshape.js"), "utf8");
let pass = 0, fail = 0;
const check = (n, c) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n); } };
check("the handle belongs to the Revolve picked in the 3D bar (a shape's axis: left / right / bottom / top), the Move tool", /function arcOf\(\)/.test(BS) && /fn\.one\.type !== "revolve"/.test(BS) && /sk\.shapeAxes\[one\.axis\]/.test(BS));
check("it is the profile's middle carried round the axis (right-hand turn: r̂ cos t + (d × r̂) sin t), through the body's place / turn and a combine's steps",
  /const rh = \[rv\[0\] \/ r, rv\[1\] \/ r\], sz = d\[0\] \* rh\[1\] - d\[1\] \* rh\[0\]/.test(BS) && /z \+ sz \* r \* Math\.sin\(t\)/.test(BS) && /E\.body\.pointOnCanvas\(L, xf\(q\[0\], q\[1\], q\[2\]\)\)/.test(BS));
check("an arc from 0 to the angle + a round handle; 'Angle n°' while dragging", /"Angle " \+ man\.cur \+ "°"/.test(BS) && /R\.at\(\(cur \* i\) \/ n\)/.test(BS));
check("the drag: the angle whose handle is nearest the pointer within half a turn (1°; Shift = 15°), −360 … 360, never 0; let go = setVal(angle) once",
  /for \(let a = from - 180; a <= from \+ 180; a \+= 1\)/.test(BS) && /Math\.round\(best \/ 15\) \* 15/.test(BS) && /Math\.max\(-360, Math\.min\(360, best\)\)/.test(BS) && /setVal\(m\.R\.L, m\.R\.fid, "angle", String\(m\.cur\)\)/.test(BS));
check("the press tries the angle handle before the depth arrow (both capture, before the Move tool)", /const p = E\.pos\(e\), (z = S\.zoom \|\| 1, )?R = arcOf\(\)[^\n]*\n?(\s*const Gq = grabOf\(\)[^\n]*\n)?\s*if \(R && nearArc\(R, p, (S\.zoom \|\| 1|z)\)\)/.test(BS));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
