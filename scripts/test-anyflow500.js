#!/usr/bin/env node
/* bitGen Studio 3.500.0 - the H3 AnyFlow style defaults to 16 steps (Tim, 22 Dec: "16 steps look good and keeps to the prompt" ->
 * "set the style's default to 16 for now"). lib/styles.js: the starter's phase 1 = 16 steps (picking the style puts them in Basic
 * Settings); STYLE_FIXES / applyFixes: an install that already has the style gets 16 once - unless its steps were set by hand.
 * The Python half (AnyFlow's own schedule, the LoRA never bypassed): python3 scripts/test-anyflow500.py */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const S = require(path.join(ROOT, "lib", "styles.js"));
const T = fs.mkdtempSync(path.join(os.tmpdir(), "af500-"));
try {
  const st = S.STARTER_STYLES.find((x) => x.name === "H3 AnyFlow (4 steps)"), n = S.normalize(st, null);
  check("the starter: phase 1 = 16 steps (picking it puts 16 in Basic Settings)", n.phases[0].steps === 16 && S.ANYFLOW_DEFAULT_STEPS === 16, n.phases);
  const vd = path.join(T, "video"); fs.mkdirSync(vd, { recursive: true });
  const file = path.join(vd, "H3 AnyFlow (4 steps).json");
  const put = (phases) => fs.writeFileSync(file, JSON.stringify({ name: "H3 AnyFlow (4 steps)", kind: "video", arch: "minimax-h3", workflow: "comfy_workflows/h3_anyflow2_ref2va.json", phases }));
  put([{ model: "", steps: null, cfg: null, dtype: "" }]);
  const seen = []; const d1 = S.applyFixes(T, seen), got = JSON.parse(fs.readFileSync(file, "utf8"));
  check("an install that has the style (no steps of its own): 16 once, the rest of the phase kept; the tag remembered", d1.join() === "H3 AnyFlow (4 steps)" && got.phases[0].steps === 16 && got.phases[0].dtype === "" && seen.includes("fix:3.500.0:anyflow16"), { d1, got, seen });
  put([{ model: "", steps: null }]);
  check("…once only (the tag seen: not again)", S.applyFixes(T, seen).length === 0 && JSON.parse(fs.readFileSync(file, "utf8")).phases[0].steps === null);
  put([{ model: "", steps: 8 }]);
  check("steps he set himself (8): left as they are", S.applyFixes(T, []).length === 0 && JSON.parse(fs.readFileSync(file, "utf8")).phases[0].steps === 8);
  const src = fs.readFileSync(path.join(ROOT, "lib", "styles.js"), "utf8");
  check("seedStarters runs the fixes (once per tag, like RESEED)", /applyFixes\(dir, seen\);/.test(src));
} catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
fs.rmSync(T, { recursive: true, force: true });
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
