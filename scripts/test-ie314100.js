#!/usr/bin/env node
/* bitGen Studio 3.141.0 - SKETCH ON A FACE in the image editor (pcbodyshape.js), pinned + PCBody.applySteps' scale step.
 * The real run (OpenCascade, a turned face) is scripts/test-ie314100-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const PB = require("../ext/imageeditdock/pcbody.js");
const BS = fs.readFileSync(path.join(__dirname, "..", "ext/imageeditdock/pcbodyshape.js"), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const q = PB.applySteps([["s", 2], ["t", [1, 0, 0]]], [1, 1, 1]);
check("PCBody.applySteps takes ['s', k] (a shape put on a face is scaled into the body's units): (1,1,1) ×2 + (1,0,0) = (3,2,2)", JSON.stringify(q) === "[3,2,2]", q);
check("a face picked: ✎ Sketch on face (the face = the drawing plane, the view looks at it) and ⊥ Look at", /btn\("✎ Sketch on face"/.test(BS) && /btn\("⊥ Look at"/.test(BS) && /U3\.plane = \{ L: L\.id, bid: pk\.bid, o: pk\.ref\.p, n: pk\.ref\.n, mode: "join"/.test(BS));
check("Look at: the screen's z = the face's outward normal (through the body's turn), up = the model's up where it can be (eulerOf of [right, up, N])",
  /const right = v3\.cross\(up, N\), e = PB\(\)\.eulerOf\(\[right, up, N\]\)/.test(BS) && /return \{ pitch: e\[0\], yaw: e\[1\], roll: e\[2\] \}/.test(BS));
check("a canvas point -> the body's space along the view's line of sight onto the face plane; edge-on = refused", /function canvasToFace\(L, b, c, o, n\)/.test(BS) && /if \(Math\.abs\(den\) < 1e-6\) return null;/.test(BS) && /that face is edge-on in this view/.test(BS));
check("the steps: the shape's sketch space (box bottom-left, Y up) -> scale, turns X / Y / Z, move onto the face; drawn at a slant = a warning", /function faceSteps\(L, b, shapeL\)/.test(BS) && /out\.push\(\["s", /.test(BS) && /U3\.skew = /.test(BS) && /drawn with the face at a slant/.test(BS));
check("the 3D bar's Extrude / Revolve / Fillet / Chamfer and the Loft / Sweep dialogs put the shape ON the face: a combine feature (Join / Cut - a cut extrudes INTO the body), the shape hidden, the feature picked (its arrow / handle drag it)",
  /if \(planeNow\(\)\) return toFace\(\[f\]\.concat\(more\), \[L\], L\);/.test(BS) && /E\.bar3d\.toFace\(\[f\], shapes, f\.type === "sweep" \? shapes\[1\] : shapes\[0\]\)/.test(BS)
  && /type: "combine", mode, name: f0\.name\.replace/.test(BS) && /if \(mode === "cut" && f0\.type === "extrude"/.test(BS) && /hideIn\(shapes\)/.test(BS) && /U3\.feat\[L\.id \+ "\/" \+ b2\.id\] = cf\.id;/.test(BS));
check("a shape picked while on a face: '✎ on a face of …', Join / Cut, ✕ off (no Into)", /"✎ on a face of "/.test(BS) && /"pc3dFaceMode"/.test(BS) && /"pc3dFaceOff"/.test(BS));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
