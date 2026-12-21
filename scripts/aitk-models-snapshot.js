#!/usr/bin/env node
/* bitGen Studio 3.496.0 - writes lib/aitkModels.json: ai-toolkit's own model table (extensions_built_in/diffusion_models/ui.tsx),
 * read by lib/aitkModels.js. bitGen uses an INSTALLED ai-toolkit's own table when it has one; this snapshot is for before the
 * install (the trainer window's list) and for ai-toolkits too old to have the table.
 *   node scripts/aitk-models-snapshot.js <an ai-toolkit checkout> */
"use strict";
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const A = require(path.join(__dirname, "..", "lib", "aitkModels.js"));
const dir = process.argv[2];
if (!dir) { console.error("usage: node scripts/aitk-models-snapshot.js <ai-toolkit checkout>"); process.exit(2); }
const text = fs.readFileSync(path.join(dir, "extensions_built_in", "diffusion_models", "ui.tsx"), "utf8");
const models = A.parseUiTsx(text);
let commit = "", date = "";
try { commit = execFileSync("git", ["-C", dir, "log", "-1", "--format=%h"]).toString().trim(); date = execFileSync("git", ["-C", dir, "log", "-1", "--format=%cs"]).toString().trim(); } catch { /* not a git checkout */ }
const out = { _comment: "ai-toolkit's own model table (extensions_built_in/diffusion_models/ui.tsx) - the PICKED defaults of each model. Written by scripts/aitk-models-snapshot.js; read by lib/aitkModels.js when the installed ai-toolkit has no table of its own.",
  commit, date, models: A.toJson(models) };
fs.writeFileSync(A.SNAPSHOT, JSON.stringify(out, null, 1) + "\n");
const skipped = models.filter((m) => m.skipped.length).map((m) => m.name + ": " + m.skipped.join(", "));
console.log(`${models.length} models from ai-toolkit ${commit} (${date}) -> ${A.SNAPSHOT}` + (skipped.length ? "\nkeys skipped (not plain values):\n  " + skipped.join("\n  ") : ""));
