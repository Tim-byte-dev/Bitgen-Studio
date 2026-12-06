#!/usr/bin/env node
/* bitGen Studio 3.143.0 - ON-CANVAS HANDLES in the 📏 Sketcher's 🧊 sessions (ppsolid.js) + the size-handle finder moved
 * to the shared core (static/body3d.js sizeRefs - the image editor's pcbodyshape uses it from there). Pins + the shared
 * part; the real run (OpenCascade, the mouse) is scripts/test-pp314300-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const B3 = require("../static/body3d.js"), PS = require("../ext/imageeditdock/pcbodyshape.js");
const SO = fs.readFileSync(path.join(__dirname, "..", "ext/pushpulldock/ppsolid.js"), "utf8");
const ED = fs.readFileSync(path.join(__dirname, "..", "ext/pushpulldock/ppedit.js"), "utf8");
const TL = fs.readFileSync(path.join(__dirname, "..", "ext/pushpulldock/pptools.js"), "utf8");
const BS = fs.readFileSync(path.join(__dirname, "..", "ext/imageeditdock/pcbodyshape.js"), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
function prism(prof, dy) {
  const V = [], T = [], n = prof.length;
  for (const y of [0, dy]) for (const [x, z] of prof) V.push(x, y, z);
  for (let i = 1; i + 1 < n; i++) { T.push(0, i, i + 1); T.push(n, n + i + 1, n + i); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; T.push(i, j, n + j, i, n + j, n + i); }
  return { vertices: Float32Array.from(V), triangles: Uint32Array.from(T) };
}
const cham = prism([[0, 0], [100, 0], [100, 30], [90, 40], [10, 40], [0, 30]], 60);
check("the shared core has the size-handle finder (Body3D.SIZE_K / triDist / meshDist / sizeRefs): a 10 bevel along the top X sides = two handles",
  B3.SIZE_K && B3.SIZE_K.chamfer === 0.5 && Math.abs(B3.SIZE_K.fillet - (1 - Math.SQRT1_2)) < 1e-12 && B3.sizeRefs(cham, "chamfer", "top", 10).length === 2 && B3.sizeRefs(cham, "chamfer", "top", 4).length === 0);
check("…and the image editor uses it from there (pcbodyshape's KF / sizeRefs are the core's)", PS.KF === B3.SIZE_K && PS.sizeRefs(cham, "chamfer", "top", 10).length === 2 && /BDm\(\)\.sizeRefs\(\.\.\.a\)/.test(BS) && !/function sizeRefs\(/.test(BS));
check("the Sketcher's handles: ⬆ an arrow at the profile's middle (Symmetric: half the distance; Two sides: a second arrow down = dist2), ↻ an arc round the axis (OpenCascade's right-hand turn), ◜ ◺ the core's sizeRefs on the preview's mesh, built with the value the mesh was built with",
  /function handles\(s\)/.test(SO) && /z \+ \(f\.dir === "sym" \? v \/ 2 : v\)/.test(SO) && /f\.dir === "two" && d2 != null\) out\.push\(\{ kind: "arrow", k: "dist2"/.test(SO)
  && /sz = d\[0\] \* rh\[1\] - d\[1\] \* rh\[0\]/.test(SO) && /B3\(\)\.sizeRefs\(g\.mesh, f\.type, be, bv\)/.test(SO) && /JSON\.parse\(s\.key \|\| "null"\)/.test(SO));
check("an edit of an Into feature maps its tool's sketch through the combine's steps; a new one uses the session's frame",
  /steps: one \? (f\.steps|B3\(\)\.slideSteps\(f\.slide\)\.concat\(f\.steps \|\| \[\]\)) : null/.test(SO) && /toWorld\(g\.fr, applySteps\(g\.steps, q\)\)/.test(SO) && /if \(s\.mode === "new"\) return \{ fr: s\.fr, sk: s\.sk, f: s\.feat\(s\.d\)/.test(SO));
check("a press on a handle is taken in the capture phase (before the tools and the orbit); an arrow only by its outer part; seen end-on it hides",
  /cv\.addEventListener\("pointerdown", \(e\) => \{[\s\S]{0,200}grabAt\(m\); if \(!hit\) return;\s*e\.stopImmediatePropagation\(\);/.test(SO) && /\}, true\);/.test(SO) && /if \(r\.t > 0\.3 && r\.d < 9\)/.test(SO) && /per < across \* 0\.12\) return null;/.test(SO));
check("the drag sets the session's field (live preview; ✓ OK = one undo step): lengths in a round step of ~4 px (Shift a tenth), never 0 (a size at least one step), angles 1° (Shift 15°)",
  /D\.cur = v; (?:if \(D\.h\.set\) D\.h\.set\(v\); else )?setField\(D\.h\.k, String\(v\)\);/.test(SO) && /const x = 4 \/ Math\.max\(per, 1e-9\)/.test(SO) && /return fine \? st \/ 10 : st;/.test(SO) && /if \(D\.h\.kind === "size"\) v = Math\.max\(st, v\); else if \(v === 0\)/.test(SO) && /best = Math\.round\(best \/ 15\) \* 15/.test(SO));
check("drawn on a 2D canvas over the view (pointer-events: none), each frame while a panel is open; the value beside the pointer while dragging",
  /hud\.id = "ppSolidHud"; hud\.style\.cssText = "position:absolute;left:0;top:0;pointer-events:none/.test(SO) && /if \(U\.sess \|\| drag\) hudRaf = root\.requestAnimationFrame\(hudLoop\)/.test(SO) && /label\(g, t, h\.word \+ " " \+ fmt\(v\)\)/.test(SO) && /hudOn\(\);\s+\/\/ 3\.143\.0/.test(SO));
check("sketch on a face of a solid: a clicked face of a group (a solid) is the sketch plane too, named 'a face of <the solid>'",
  /root\.PPSketchPlane\.set\(p\.n, p\.point, \(root\.PPSolid && root\.PPSolid\.faceLabel && root\.PPSolid\.faceLabel\(M\(\), p\.face\)\) \|\| "a face of the group"\)/.test(ED)
  && /root\.PPSolid\.faceLabel\(V\.M, p\.face\)\) \|\| "a face of the model"/.test(TL) && /return so \? "a face of " \+ so\.name : null;/.test(SO));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
