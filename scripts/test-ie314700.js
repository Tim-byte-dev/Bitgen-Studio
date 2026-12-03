#!/usr/bin/env node
/* bitGen Studio 3.147.0 - EDITABLE 3D TEXT in the image editor (pcbodyshape.js / pcbody.js): a text layer is a profile of its own
 * (its letters' outlines - async from the font file - kept per layer, read again when the text changes, the 3D layers checked
 * again when they are in), T Text on face makes a TEXT layer, the 3D bar's Text / Font / Size edit it. Pins; the real run:
 * scripts/test-ie314700-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const BS = fs.readFileSync(path.join(__dirname, "..", "ext/imageeditdock/pcbodyshape.js"), "utf8"), PB = fs.readFileSync(path.join(__dirname, "..", "ext/imageeditdock/pcbody.js"), "utf8");
let pass = 0, fail = 0;
const check = (n, c) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n); } };
check("a text layer is a profile (not on a path / vertical / warped): isShape takes it, sketchOf reads its outlines", /const isText = \(L\) => !!L && L\.type === "text" && !!L\.text && !L\.text\.path && !L\.text\.vertical && !L\.text\.warp;/.test(BS) && /\|\| isText\(L\);/.test(BS) && /const path = isText\(L\) \? textPath\(L\) : PP\(\)\.fromShape\(L\.shape\)/.test(BS));
check("its outlines kept per layer by the text's JSON; a change reads them again (async, the last ones meanwhile); when in, an overlay draw -> the 3D layers checked again", /const textCache = new Map\(\);/.test(BS) && /function textPath\(L\)/.test(BS) && /E\.type\.outlinesOf\(JSON\.parse\(key\)\)/.test(BS) && /if \(E\.drawOverlay\) E\.drawOverlay\(\);/.test(BS));
check("pcbody: a body's sketch may be a text layer (else its own copy)", /\(L\.type === "text" && L\.text\)\) && E\.bodyShape\) \{ const s = E\.bodyShape\.sketchOf\(L\); if \(s\) return s; \}/.test(PB));
check("T Text on face makes a TEXT layer placed so its outlines sit in the face's middle (its outlines known at once)", /N = E\.makeLayer\("T " \+ o\.str\.slice\(0, 24\), S\.w, S\.h, "text"\); N\.text = t;/.test(BS) && /t\.x = \(\+t\.x \|\| 0\) \+ dx; t\.y = \(\+t\.y \|\| 0\) \+ dy;/.test(BS) && /textCache\.set\(N\.id, \{ key: JSON\.stringify\(N\.text\), path \}\);/.test(BS));
check("the 3D bar: a feature whose profile is a text layer shows Text / Font / Size - a change = one undo step (renamed 'T …'), the body follows", /if \(isText\(TL\)\) \{/.test(BS) && /"pc3dText"/.test(BS) && /"pc3dTextFont"/.test(BS) && /"pc3dTextSize"/.test(BS) && /function editText\(TL, o\)/.test(BS) && /E\.structOp\("edit the 3D text"/.test(BS));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
