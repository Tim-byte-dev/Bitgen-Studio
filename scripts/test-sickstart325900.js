#!/usr/bin/env node
/* bitGen Studio 3.259.0 - the page's start-up survives the image editor (static/index.html: mountImageEditor in try/catch, logged,
 * window.H3StartErrors) and only a start that went well is kept in settings\kept (static/settingskeep.js: errors before the page
 * stands, the image editor's startFails, the dockers never up = sick - no save, no closing beacon, a note; 💾 Keep now still can). */
"use strict";
const fs = require("fs"), path = require("path");
const rd = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n); } };
const IX = rd("static", "index.html"), SK = rd("static", "settingskeep.js");
const at = IX.indexOf("window.mountImageEditor()"), line = IX.slice(IX.lastIndexOf("\n", at), IX.indexOf("\n", at));
check("index.html: the image editor's start is in try / catch (logErr + H3StartErrors), before dsBoot / refreshStats / refreshStyles",
  /try \{ if \(window\.mountImageEditor\) window\.mountImageEditor\(\); \} catch \(e\) \{ logErr\("image editor"/.test(line) && /H3StartErrors/.test(line)
  && at < IX.indexOf("  dsBoot();") && at < IX.indexOf("refreshStats(); refreshHealth()") && at < IX.indexOf("  refreshStyles();"));
check("settingskeep: a sick start (errors before ready, the editor's startFails, H3StartErrors, no dsReady) is not kept - keepNow / the beacon skip it, a note says so; forced Keep now still works",
  /var startErrs = \[\], sick = false;/.test(SK) && /if \(sick && !force\) return Promise\.resolve\(status\);/.test(SK) && /status\.frozen \|\| sick\) return;/.test(SK)
  && /ie\.startFails/.test(SK) && /H3StartErrors/.test(SK) && /the dockers did not come up/.test(SK) && /were NOT overwritten by this start/.test(SK));
check("settingskeep's pure part unchanged (sig)", typeof require("../static/settingskeep.js").sig === "function");
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
