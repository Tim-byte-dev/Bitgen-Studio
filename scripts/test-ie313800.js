#!/usr/bin/env node
/* bitGen Studio 3.138.0 - ON-CANVAS MANIPULATORS in the image editor (pcbodyshape.js): the picked Extrude's depth arrow,
 * pinned. The browser run (a real drag) is scripts/test-ie313800-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const BS = fs.readFileSync(path.join(__dirname, "..", "ext/imageeditdock/pcbodyshape.js"), "utf8");
let pass = 0, fail = 0;
const check = (n, c) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n); } };
check("the arrow belongs to the feature picked in the 3D bar - an Extrude (or a Combine holding one), the Move tool, not suppressed",
  /function arrowOf\((which)?\)/.test(BS) && /\["extrude", "pushface", "edgeface", "vertline"(, "offsetface")?(, "pattern")?(, "plane")?(, "hole")?(, "dimface")?\]\.includes\(fn\.one\.type\)/.test(BS) && /S\.tool !== "move"/.test(BS) && /fn\.f\.off/.test(BS));
check("it stands on the END face (z + depth; a symmetric one: z + depth / 2) at the profile's middle, through the body's place / turn and a combine's steps",
  /one\.dir === "sym" \? z \+ d \/ 2 : z \+ d\]/.test(BS) && /PB\(\)\.itemXf\(ac\)/.test(BS) && /PB\(\)\.applySteps\(f\.steps/.test(BS) && /E\.body\.pointOnCanvas\(L, xf\(/.test(BS));
check("seen end-on it hides (less than 0.02 canvas px a unit)", /if \(!\(per > 0\.02\)\) return null;/.test(BS));
check("the drag: capture listeners (before the Move tool / the body pick), the depth along the arrow (px / px-per-unit), Shift = 0.1 steps, never 0",
  /E\.stage\.addEventListener\("pointerdown", \(e\) => \{\s*(if \(man && man\.Gr && man\.modal\)[^\n]*\n\s*)?if \(e\.button !== 0 \|\| man/.test(BS) && /\}, true\);\s*(E\.stage\.addEventListener\("contextmenu"[^\n]*\n\s*)?E\.stage\.addEventListener\("pointermove"/.test(BS) && /(man\.A|M)\.d \+ along \/ (man\.A|M)\.per, e\.shiftKey/.test(BS) && /Math\.abs\(r\) < \(fine \? 0\.1 : 1\)/.test(BS));
check("let go = setVal(dist) once (one undo step, rebuilt); a press without a move changes nothing", /if \(m\.cur == null \|\| m\.cur === m\.A\.d\) \{ (unLive\(m\.A\.L\); )?E\.drawOverlay\(\); return; \}\s*setVal\(m\.A\.L, m\.A\.fid, ("dist"|m\.A\.k \|\| "dist"), String\(m\.cur\)\)/.test(BS));
check("while dragging: the arrow moved out with a dashed line from the old end face and 'Depth n' beside it", /\(A\.word \|\| "Depth"\) \+ " " \+ man\.cur/.test(BS) && /setLineDash\(\[4 \* p, 3 \* p\]\)/.test(BS));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
