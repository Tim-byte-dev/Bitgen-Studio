#!/usr/bin/env node
/* bitGen Studio 3.353.0: FX layers told apart in the Layers panel (E.ui.rowBadges - pcui.js asks, pcpuzzle.js answers: 🪟 FX / ⤴ FX), ➕ Make
 * it an FX layer on the 🧩 bar for an effect made ON a layer before 3.352, a 🎛 preset on one moves it first; and the ✨ Photo test's stale
 * reference fixed (a "location" reference has been the PLACE since 2.996.0). The real run: test-fx353-ui.js, test-ui987-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 400))); } };
const rd = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const UI = rd("ext/imageeditdock/pcui.js"), PZ = rd("ext/imageeditdock/pcpuzzle.js"), IE = rd("ext/imageeditdock/imageedit.js"), T987 = rd("scripts/test-ui987-ui.js"), RL = rd("ext/pushpulldock/ppreal.js");
check("pcui.js: other files' chips on a layer row (E.ui.rowBadges), a broken one never breaks the panel", /for \(const bf of E\.ui\.rowBadges \|\| \[\]\) \{ try \{ const bd = bf\(Ly, i\); if \(bd\) row\.appendChild\(bd\); \} catch \(e\)/.test(UI));
check("pcpuzzle.js: 🪟 FX on an FX layer, ⤴ FX on the layer it is drawn from - a click = the FX layer with the 🧩 tool; styled .pzfx",
  /\(E\.ui\.rowBadges = E\.ui\.rowBadges \|\| \[\]\)\.push\(\(Ly\) =>/.test(PZ) && /b\.textContent = word\(o\.look\)\.split\(" "\)\[0\] \+ " FX";/.test(PZ) && /b\.textContent = "⤴ FX";/.test(PZ) && /E\.setTool\("puzzle"\)/.test(PZ) && /\.kxlayer \.pzfx\{/.test(IE));
check("➕ Make it an FX layer (data-pzb=tofx) when the layer has the effect ON it -> toFx; a 🎛 preset on one: toFx first, the preset on the FX layer",
  /btn\("tofx", "➕ Make it an FX layer"/.test(PZ) && /if \(k === "tofx"\) \{ busy\("Moving the effect to its own FX layer", \(\) => toFx\(L\(\)\)\); return; \}/.test(PZ) && /const T = was\.src \? L : toFx\(L\); if \(T\) put\(T, p2, false, "🎛 " \+ pr\.name\);/.test(PZ));
check("✨ Photo: a location / environment reference is the PLACE (2.996.0), so the test's step-1 reference is a person and a location one is checked to stay out of step 1",
  /ENV_RE = \/\^\(environment\|background\|location\|place\|scene\|setting\)\$\/i/.test(RL) && /role: o\.role \|\| "person"/.test(T987) && /shoot\("a red brick cottage at dusk", true, "location"\)/.test(T987) && /\{img3\\\} is a reference for the model itself/.test(T987));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
