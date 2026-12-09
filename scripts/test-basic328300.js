#!/usr/bin/env node
/* bitGen Studio 3.283.0 - Tim: "in basic settings docker show the list of comfy text encoders and llm's from the llm folder set in
 * settings>llm": Basic Settings' Text encoder box (static/index.html #vidTE + #vidTEList, static/basicset.js fillTE: /api/comfymodels'
 * text_encoders + clip, then /api/llms' LLM-folder models; collect() sends text_encoder), lib/basicOverride.js parse (kept when safe),
 * lib/ltx.js passing it on, scripts/basic_apply.py (CLIPLoader clip_name / DualCLIPLoader clip_name1 replaced, a note each). */
"use strict";
const fs = require("fs"), path = require("path"), { spawnSync } = require("child_process");
const ROOT = path.join(__dirname, ".."), read = (...f) => fs.readFileSync(path.join(ROOT, ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const BO = require(path.join(ROOT, "lib", "basicOverride.js"));
check("basicOverride.parse keeps a text encoder (a ComfyUI file name), drops an unsafe one", BO.parse({ override: true, text_encoder: "gemma_3_12B_it.safetensors" }).text_encoder === "gemma_3_12B_it.safetensors" && BO.parse({ override: true, text_encoder: "../../x" }).text_encoder === "" && BO.parse({ override: true }).text_encoder === "");
const py = spawnSync("python3", ["-c", "import sys, json; sys.path.insert(0, 'scripts'); import basic_apply as B; g = {'1': {'class_type': 'CLIPLoader', 'inputs': {'clip_name': 'a.safetensors'}}, '2': {'class_type': 'DualCLIPLoader', 'inputs': {'clip_name1': 'b', 'clip_name2': 'c'}}, '3': {'class_type': 'KSampler', 'inputs': {'steps': 20, 'cfg': 3}}}; n = B.apply(g, {'text_encoder': 'te.safetensors'}); print(json.dumps([g, n, B.apply(json.loads(json.dumps(g)), {})]))"], { cwd: ROOT, encoding: "utf8" });
let r = null; try { r = JSON.parse(py.stdout); } catch (e) { r = null; }
check("basic_apply: the text encoder replaces CLIPLoader's clip_name and DualCLIPLoader's clip_name1 (a note each), nothing else changes; no text encoder = nothing", r && r[0]["1"].inputs.clip_name === "te.safetensors" && r[0]["2"].inputs.clip_name1 === "te.safetensors" && r[0]["2"].inputs.clip_name2 === "c" && r[0]["3"].inputs.steps === 20 && r[1].length === 2 && r[2].length === 0, r || py.stderr);
const I = read("static", "index.html"), BS = read("static", "basicset.js"), LT = read("lib", "ltx.js");
check("the page: Text encoder under Model in Basic Settings (#vidTE + its list)", /id="vidTE" list="vidTEList"/.test(I) && I.indexOf('id="vidTE"') > I.indexOf('id="vidModel"'));
check("basicset.js: the list = ComfyUI's text_encoders + clip, then the LLM folder's models (/api/llms), labelled; kept; sent as text_encoder", /\["text_encoders", "clip"\]/.test(BS) && /fetch\("\/api\/llms"\)/.test(BS) && /LLM folder \(Settings ▸ LLM\)/.test(BS) && /text_encoder: \$\("vidTE"\)/.test(BS) && /setItem\("vidTE"/.test(BS));
check("lib/ltx.js passes the text encoder to the worker's basic", /text_encoder: x\.basic\.text_encoder/.test(LT));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
