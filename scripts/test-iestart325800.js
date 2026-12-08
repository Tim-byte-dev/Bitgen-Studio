#!/usr/bin/env node
/* bitGen Studio 3.258.0 - the image editor starts each part on its own (ext/imageeditdock/imageedit.js guard): no bare
 * `win.X.install(E)` left, the guard notes the failure (E.startFails, logErr into the 🖥 Console, console.error) and the start-up's
 * own last steps (the tool, Layers) are guarded too. */
"use strict";
const fs = require("fs"), path = require("path");
const IE = fs.readFileSync(path.join(__dirname, "..", "ext", "imageeditdock", "imageedit.js"), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const lines = (IE.match(/if \(win\.\w+ && win\.\w+\.install\) win\.\w+\.install\(E\);/g) || []).length;
check("every part (" + lines + ") is guarded: each PC* / IE* install() wrapped once before the start-up (the install lines stay as they were)", lines >= 170
  && /win\.__ieGuard = guard;/.test(IE) && /if \(!\/\^\(PC\|IE\)\[A-Z0-9\]\/\.test\(k\)\) continue;/.test(IE) && /wrapped\.h3Guarded = true/.test(IE)
  && IE.indexOf("win.__ieGuard = guard;") < IE.indexOf("if (win.PCTools && win.PCTools.install) win.PCTools.install(E);"));
check("…guard: E.startFails, the 🖥 Console (logErr) and console.error; the editor goes on", /const startFails = \[\]; E\.startFails = startFails;/.test(IE) && /win\.logErr\("image editor", name \+ " did not start: "/.test(IE) && /console\.error\("\[image editor\] "/.test(IE));
check("…the start-up's last steps guarded too, and a failure said on the status line", /guard\("start", \(\) => \{ setTool\("rect"\); info\(\); renderLayersPanel\(\); \}\)/.test(IE) && /did not start \(\$\{names\}\) - the rest works/.test(IE));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
