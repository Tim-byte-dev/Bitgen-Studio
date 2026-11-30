#!/usr/bin/env node
/* bitGen Studio — 3.50.0: the 🩹 REMOVE TOOL + ✨ FIND DISTRACTIONS (pcremove.js, IMAGE-EDITOR-GAP Round 2 item 5) and full
 * screen Tab / Shift+Tab (pcui.js). Tim (verbatim): "in fullscreen mode tab button will return to normal mode, shift+tab
 * will toggle toolbox + properties and continue with round 2" */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), X = path.join(ROOT, "ext", "imageeditdock");
const RM = require(path.join(X, "pcremove.js")), U = require(path.join(X, "pcui.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const W = 20, H = 20, m = new Uint8Array(W * H); m[5 * W + 10] = 255;
const on = (a, x, y) => a[y * W + x] > 127;
const g1 = RM.grow(m, W, H, 2, 0), g2 = RM.grow(m, W, H, 1, 6);
check("grow: a square round every painted pixel", on(g1, 8, 3) && on(g1, 12, 7) && !on(g1, 13, 5) && !on(g1, 10, 8));
check("grow + down: further down (the shadow / reflection), not further up", on(g2, 10, 12) && !on(g2, 10, 13) && !on(g2, 10, 3) && on(g2, 11, 11));
check("grow 0 = a copy", RM.grow(m, W, H, 0, 0).join() === m.join());
check("unionInto / anyOn", RM.unionInto(new Uint8Array(4), new Uint8Array([0, 200, 0, 0]))[1] === 200 && RM.anyOn(m) && !RM.anyOn(new Uint8Array(9)));
check("the distractions: people, wires and cables, text and signs, cars, litter - asked by words", RM.DISTRACTIONS.map((d) => d[0]).join() === "people,wires,text,cars,litter" && RM.wordsFor(["wires", "people"]).join("|") === "person|power line . wire . cable");
const tools = U.GROUPS.filter(Boolean).flatMap((g) => g.tools.map(([id]) => id)), J = U.GROUPS.find((g) => g && g.k === "j");
check("the Remove tool: second in J after Spot Healing (Photoshop's order), with an icon", J.tools[1][0] === "remove" && !!U.ICON.remove && tools.includes("remove"));
const src = read("ext/imageeditdock/pcremove.js"), ie = read("ext/imageeditdock/imageedit.js"), ui = read("ext/imageeditdock/pcui.js"), ext = JSON.parse(read("ext/imageeditdock/ext.json")).scripts;
check("runAI takes opt.mask (where to work) before the selection - the selection is not used or changed", /let sel = opt\.mask && opt\.mask\.length === S\.w \* S\.h \? Uint8Array\.from\(opt\.mask\) : hasSel\(\)/.test(ie));
check("✨ AI mode runs ✨ Remove with the strokes as the mask; ⚡ Quick = the content-aware fill here (this layer / a new layer)", /E\.runAI\(\{ mode: "remove", mask: area \}\)/.test(src) && /R\.inpaint\(id\.data, S\.w, S\.h, area/.test(src) && /E\.makeLayer\("Removed"/.test(src));
check("✨ Find distractions: Segment Anything by words (E.segRequest text), the found areas in red, ✓ Remove takes them", /E\.segRequest\("text", \{ prompt: w/.test(src) && /addCmd\("edit\.finddistract"/.test(src) && /id="prmGo"/.test(src));
check("ext.json + installed", ext.indexOf("pcremove.js") === ext.indexOf("pcexportplus.js") + 1 && /PCRemove\.install\(E\)/.test(ie));
check("full screen: Tab leaves it (and shows what Shift+Tab hid), Shift+Tab hides / shows the toolbox + the panels together", /if \(doc\.body\.classList\.contains\("ie-full"\)\) \{\s*if \(!e\.shiftKey\)/.test(ui) && /kx\.classList\.toggle\("tools-off", hide\); kx\.classList\.toggle\("side-off", hide\)/.test(ui) && /E\.setFull\(false\)/.test(ui));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
