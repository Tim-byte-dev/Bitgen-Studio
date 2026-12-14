#!/usr/bin/env node
/* bitGen Studio 3.374.2: a layer picked in the Layers panel = the Move tool (ext/imageeditdock/pcpickmove.js; the real clicks in
 * test-pickmove3742-ui). Tim (14 Dec): "when a layer is selected the move/transform tool must also be selected automatically this makes a
 * more comfortable ux" */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), read = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const P = require(path.join(ROOT, "ext", "imageeditdock", "pcpickmove.js"));
const base = { tool: "brush", mask: false, typing: false, on: true, fromPanel: true, changed: true };
check("a different layer picked in Layers with the Brush: the Move tool", P.wants(base) === true);
check("…not when it came from elsewhere (a tool, an undo, a new layer - no press on a Layers row)", P.wants(Object.assign({}, base, { fromPanel: false })) === false);
check("…not when nothing ends up picked", P.wants(Object.assign({}, base, { changed: false })) === false);
check("…not for a click on the mask (painting a mask)", P.wants(Object.assign({}, base, { mask: true })) === false);
check("…not while words are typed", P.wants(Object.assign({}, base, { typing: true })) === false);
check("…not when View ▸ Pick a layer = Move tool is off", P.wants(Object.assign({}, base, { on: false })) === false);
check("…nothing to do when it is already Move or the ⊞ grid's Move", P.wants(Object.assign({}, base, { tool: "move" })) === false && P.wants(Object.assign({}, base, { tool: "vanishpt" })) === false);
const X = JSON.parse(read("ext", "imageeditdock", "ext.json")), list = JSON.stringify(X);
check("ext.json loads pcpickmove.js right after pcpropsauto.js", /"pcpropsauto\.js","pcpickmove\.js"/.test(list.replace(/\s/g, "")));
check("imageedit.js installs it right after PCPropsAuto", /PCPropsAuto\.install\(E\);[^\n]*\n\s*if \(win\.PCPickMove && win\.PCPickMove\.install\) win\.PCPickMove\.install\(E\);/.test(read("ext", "imageeditdock", "imageedit.js")));
const M = read("ext", "imageeditdock", "pcpickmove.js");
check("pcpickmove: a press on a .kxlayer row (not its eye / buttons) marks the pick; View ▸ 🖐 Pick a layer = Move tool (ui.pickMove)", /closest\("\.kxlayer"\)/.test(M) && /closest\("button, input, select, \.eye, \.vis, \.lk"\)/.test(M) && /addCmd\("view\.pickmove"/.test(M) && /"ui\.pickMove", true/.test(M));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
