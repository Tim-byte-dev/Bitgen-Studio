#!/usr/bin/env node
/* bitGen Studio 3.364.0: ✏ EDIT IN THE LLM CHAT (the quick prompt) - Tim: "the quick prompt should also have an edit mode to edit layers in
 * image-editor". It had ✏ Edit (3.285.0) but only as the image editor's chat; opened from the status bar before a docker was clicked it
 * stayed on 💬 General (Image / Video / LLM). Now: it opens as the image editor's when a picture is open there, and a General chat follows
 * the docker you click into (a docker's own chat stays locked). Pure: static/quickchat.js startCtx; the real run: test-llmchat364-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const Q = require(path.join(ROOT, "static", "quickchat.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
check("startCtx: opened from the image editor = its chat; else the last docker clicked; nothing clicked yet + a picture open in the image editor = its chat; else General",
  Q.startCtx({ ieFocus: true, last: "timeline" }) === "imageedit" && Q.startCtx({ last: "timeline", iePicture: true }) === "timeline" && Q.startCtx({ last: "general", iePicture: true }) === "imageedit"
  && Q.startCtx({ last: "general", iePicture: false }) === "general" && Q.startCtx({}) === "general");
check("the image editor's chat has ✏ Edit first (then Refine, New background, Image, LLM); General has none", Q.typesFor("imageedit")[0] === "edit" && !Q.typesFor("general").includes("edit"));
const src = fs.readFileSync(path.join(ROOT, "static", "quickchat.js"), "utf8");
check("wired: opening uses startCtx with iePicture (a picture open, the docker showing); a General chat follows the docker clicked, a docker's own stays locked",
  /setCtx\(startCtx\(\{ last: S\.last, iePicture: iePicture\(\) \}\)\)/.test(src) && /if \(S\.auto && S\.built && \(!isOpen\(\) \|\| S\.ctx === "general"\)\) setCtx\(c\);/.test(src) && /const iePicture = \(\) =>/.test(src));
check("the website's Lighting pictures are here for its sync (docs/images/lighting-setup / -off / -on.png)", ["lighting-setup", "lighting-off", "lighting-on"].every((n) => fs.existsSync(path.join(ROOT, "docs", "images", n + ".png"))));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
