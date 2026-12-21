#!/usr/bin/env node
/* 3.489.0 - Tim (21 Dec): "don't show the step pictures in the gallery o chat, only show the final image in the gallery". lib/outputSteps.js
 * (_steps.json in an outputs folder), GET /api/outputs leaving them out (routes/index.js; ?steps=1 lists them), static/charselfie.js marking
 * a shot's 🪜 steps before the last and a video's picture first (never handed to the chat). The browser side: test-steps472-ui, test-450-ui. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const S = require(path.join(ROOT, "lib", "outputSteps.js"));
const T = fs.mkdtempSync(path.join(os.tmpdir(), "steps489-"));
try {
  check("nothing marked: an empty list", S.list(T).size === 0 && !S.isStep(T, "a.png"));
  const r = S.mark(T, ["a.png", "sub/../b.jpg", "c.mp4", ""]);
  check("mark: pictures only (a video is never a step), by their file name; kept in _steps.json", r.marked === 2 && S.isStep(T, "a.png") && S.isStep(T, "b.jpg") && !S.isStep(T, "c.mp4") && fs.existsSync(path.join(T, "_steps.json")));
  S.mark(T, ["a.png", "d.webp"]);
  check("…again: added once each", [...S.list(T)].sort().join() === "a.png,b.jpg,d.webp");
  const RI = fs.readFileSync(path.join(ROOT, "routes", "index.js"), "utf8"), CS = fs.readFileSync(path.join(ROOT, "static", "charselfie.js"), "utf8");
  check("GET /api/outputs leaves the steps out (?steps=1 lists them); POST /api/outputs/steps marks them", /const steps = req\.query\.steps === "1" \? new Set\(\) : STEPS\.list\(dir\);/.test(RI) && /\|\| steps\.has\(f\)\) continue;/.test(RI) && /app\.post\("\/api\/outputs\/steps"/.test(RI));
  check("the page: a step before the last is marked (the last goes to the chat); a video's picture first is marked, not handed to the chat",
    /if \(last && kind === "image" && x\.onMedia\) x\.onMedia\(\[pic\]\); else asStep\(pic\);/.test(CS) && /\.then\(\(pic\) => \{ asStep\(pic\); step2\(pic\); \}\)/.test(CS) && /asStep\(pics\); step2\(pics\[0\] \|\| ""\);/.test(CS));
} catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
finally { fs.rmSync(T, { recursive: true, force: true }); }
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
