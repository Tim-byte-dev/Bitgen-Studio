#!/usr/bin/env node
/* bitGen Studio 3.137.0 - THE 🧊 3D BAR in the image editor (pcbodyshape.js bar3d) + the view cube top left (pcbody.js):
 * the wiring, pinned. The browser run is scripts/test-ie313700-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const src = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
let pass = 0, fail = 0;
const check = (n, c) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n); } };
const BS = src("ext/imageeditdock/pcbodyshape.js"), BD = src("ext/imageeditdock/pcbody.js");
check("the bar is built at install (after E.bodyShape) and floats over the canvas top (absolute, in kx - the canvas never jumps)",
  /E\.bodyShape = \{[^}]*\};\n    bar3d\(\);/.test(BS) && /#pc3dRow\{display:none;position:absolute/.test(BS) && /\(E\.kx \|\| after\.parentNode\)\.appendChild\(row\)/.test(BS));
check("a shape picked: ⬆ ↻ ◜ ◺ at once (no dialog), ⧖ Loft… / ➰ Sweep… dialogs, Into (the last 3D layer by default)",
  /btn\("⬆ Extrude"[^\n]*quick\("extrude"\)/.test(BS) && /btn\("↻ Revolve"[^\n]*quick\("revolve"\)/.test(BS) && /quick\("fillet"\)/.test(BS) && /quick\("chamfer"\)/.test(BS)
  && /btn\("⧖ Loft…"/.test(BS) && /btn\("➰ Sweep…"/.test(BS) && /store\.get\("bar3d\.into", "last"\)/.test(BS));
check("non-destructive: the shape is HIDDEN inside the same undo step (the entry's after re-taken), never changed", /e\.after = E\.snapStruct\(\)/.test(BS) && /for \(const l of shapes\) l\.visible = false;/.test(BS));
check("Fillet / Chamfer on a shape that already made a body: added to that body (bodyUsing)", /const u = bodyUsing\(L\.id\); if \(u\) \{[^}]*return addFeat\(u\.L, type\)/.test(BS));
check("a 3D layer picked: Body ▾, Feature ▾ + its values (each change = E.body.commit, one undo step), on / ✎, ◜ ◺ ▢ add at once, ⊕ Combine…, ⌂",
  /sel\("Body"/.test(BS) && /"pc3dFeat"/.test(BS) && /return E\.body\.commit\(T, b2, "🧊 " \+ \(one\.name/.test(BS) && /"pc3dOn"/.test(BS) && /addFeat\(L, "shell"\)/.test(BS) && /btn\("⊕ Combine…"/.test(BS));
check("the arrow keys with a 3D layer picked = the Sketcher's (E.ui.key wrapped: pan a tenth / Shift a third, Ctrl+↑↓ ×1.15, Ctrl+← fit, Ctrl+→ zoom to it)",
  /E\.ui\.key = \(e\) => \{[\s\S]{0,200}E\.body\.isBody\(L\) && !e\.altKey && \/\^Arrow/.test(BS) && /const d = e\.shiftKey \? 1 \/ 3 : 0\.1;/.test(BS) && /Math\.pow\(1\.15, k === "ArrowUp" \? m : -m\)/.test(BS) && /E\.fitView\(\); return true;/.test(BS) && /E\.zoomToSel\(\); return true;/.test(BS));
check("the view cube: top RIGHT of the canvas again (3.139.0 - Tim: consistent), pushed under the 3D bar when the bar reaches it", /const cl = r\.right - kr\.left - CUBE - 14/.test(BD) && /getElementById\("pc3dRow"\)/.test(BD) && /Math\.max\(22, under\)/.test(BD));
check("no ComfyUI / AI in the 3D bar (no server calls at all - OpenCascade in the page)", !/fetch\(|\/api\//.test(BS.slice(BS.indexOf("THE 🧊 3D BAR"))));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
