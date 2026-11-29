#!/usr/bin/env node
/* bitGen Studio — 3.18.3: static/zoneguard.js - a docking highlight (the blue drop box) never stays behind (the browser side:
 * scripts/test-ui31803-ui.js). Tim: "there is a blue bounding box around the references docker it doesn't go away". */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n); } };
const G = fs.readFileSync(path.join(ROOT, "static/zoneguard.js"), "utf8"), H = fs.readFileSync(path.join(ROOT, "static/index.html"), "utf8");
check("it knows every docking highlight: the blue #dgZone / #dfZone boxes, #pfZone, the orange #h3fpZone line, the .drop / .dg-target outlines, a dock's .droptarget",
  /"dgZone", "dfZone", "pfZone", "h3fpZone"/.test(G) && /\.h3fp\.drop/.test(G) && /\.h3fp\.dg-target/.test(G) && /\.dock\.droptarget/.test(G));
check("clears them when the pointer moves with NO button held, a drag is cancelled, the window loses focus / is hidden, Esc", /e\.buttons === 0 && stuck\(\)\.length/.test(G) && /"pointercancel"/.test(G) && /"blur"/.test(G) && /visibilitychange/.test(G) && /e\.key === "Escape"/.test(G));
check("loaded after the docking scripts (dockfloat.js, dgdock.js)", H.indexOf("/static/zoneguard.js") > H.indexOf("/static/dgdock.js") && H.indexOf("/static/dgdock.js") > H.indexOf("/static/dockfloat.js"));
console.log("\n" + pass + " passed, " + fail + " failed");
console.log("RESULT: " + fail + " failed");
process.exit(fail ? 1 : 0);
