#!/usr/bin/env node
/* bitGen Studio — 3.410.0 🎥 New angle: ✨ Sharper (a second pass - scripts/h3_16gb.py) and ⧉ the cut-away (only the range, on a
 * new layer above the clip). The pure parts of lib/crossView.js + ext/timelinedock/tlangle.js; the graph side is
 * scripts/test-crossview409.py. Tim (verbatim): "check to see if any open items need doing first then build your 3 ideas". */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const rd = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const CV = require(path.join(ROOT, "lib", "crossView.js"));
const A = require(path.join(ROOT, "ext", "timelinedock", "tlangle.js"));

check("sharp: off / 1.5 / 2 only, the same on both sides", [0, 1.5, 2, 3, "1.5", "x", -1].every((v) => CV.clean({ sharp: v }).sharp === A.clean({ sharp: v }).sharp)
  && CV.clean({ sharp: 3 }).sharp === 0 && CV.clean({ sharp: "2" }).sharp === 2 && JSON.stringify(CV.SHARPS) === "[0,1.5,2]");
check("out: clip (the default) or range, the same on both sides", CV.clean({}).out === "clip" && CV.clean({ out: "range" }).out === "range" && CV.clean({ out: "bogus" }).out === "clip"
  && A.clean({ out: "range" }).out === "range" && A.clean({}).out === "clip");
const rq = A.request({ name: "a.mp4", src: "video" }, A.clean({ sharp: 1.5, out: "range" }), [0, 4]);
check("the request carries sharp and out", rq.body.sharp === 1.5 && rq.body.out === "range", rq.body);
const c = { name: "shot_angle0123456789.mp4", src: "final", start: 10, in: 2, out: 9, tf: { x: 40, y: -10, scale: 1.2, rot: 3 }, angle: { of: "shot.mp4", file: "shot_angle0123456789.mp4" } };
const nc = A.cutaway(c, { file: "shot_angle99_cut.mp4", from: 3, to: 7.25 });
check("cut-away: at the range's time on the timeline (start + from - in), the range's length, the clip's place and source folder",
  nc.start === 11 && nc.dur === 4.25 && nc.in === 0 && nc.out === 4.25 && nc.src === "final" && nc.tf.x === 40 && nc.tf.scale === 1.2 && nc.angleOf === "shot.mp4" && nc.tf !== c.tf, nc);
check("cut-away: nothing to place without a file", A.cutaway(c, {}) === null && A.cutaway(null, { file: "x" }) === null);
// the file names
const L = rd("lib/crossView.js");
check("the cut-away's file is <clip>_angle<hash>_cut.mp4; its warp is named like the clip one's; the hash covers sharp + out",
  /\+ \(f\.out === "range" \? "_cut" : ""\)/.test(L) && /\.replace\(\/_cut\$\/, ""\) \+ "_warp\.mp4"/.test(L) && /f\.strength, f\.sharp, f\.out\]/.test(L));
// the dialog
const T = rd("ext/timelinedock/tlangle.js");
check("the dialog: ✨ sharper off / ×1.5 / ×2, result ▣ in the clip / ⧉ a cut-away on a new layer, kept on the clip", /id="tlAgSharp"/.test(T) && /name="tlAgOut" value="clip"/.test(T) && /value="range"/.test(T) && /sharp: g\("tlAgSharp"\)\.value/.test(T));
check("✨ sharper asks for 16 GB mode's files first (Cancel = one pass); a cut-away goes on C.newLayer", /H3NeedInstall\.ensure\("vram16"/.test(T) && /q\.body\.sharp = 0/.test(T) && /C\(\)\.newLayer\("video", nc,/.test(T));
check("the install box knows vram16 (GET /api/vram16, the add-on)", /vram16: \{[^}]*status: "\/api\/vram16", addon: "vram16" \}/.test(rd("static/needinstall.js")));
check("the worker: sharp through h3_16gb.apply (pass 2 from the CrossView LoRA), the range written alone with its own sound",
  /G\.sharp_patch\(graph, H16\.apply, so\)/.test(rd("scripts/crossview_make.py")) && /audio_range=\(a, n \/ float\(G\.FPS\)\)/.test(rd("scripts/crossview_make.py"))
  && /g\[first\]\["inputs"\]\["model"\] = \[cv\[0\], 0\]/.test(rd("scripts/crossview_graph.py")));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
