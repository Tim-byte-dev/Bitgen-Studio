#!/usr/bin/env node
/* bitGen Studio 3.183.0 - Tim: "https://huggingface.co/OpenUncensored/Qwen4-35B-A3B-Uncensored-GGUF/tree/main, please add this i u
 * think it is safe". The repo (5 Dec 2026) holds only GGUF files; the add-on's two items (Q4_K_M / Q6_K + the Q8_0 MTP head), the
 * catalog rows (names + byte sizes), the head paired by name (Q8_0 chosen among several), install into the LLM folder. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const ROOT = path.join(__dirname, ".."), LF = require(path.join(ROOT, "lib", "llmFiles.js")), L = require(path.join(ROOT, "lib", "llmAddon.js"));
const SM = require(path.join(ROOT, "lib", "setupModels.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
(async () => {
  const cat = JSON.parse(fs.readFileSync(path.join(ROOT, "lib", "modelCatalog.json"), "utf8")).models, by = (id) => cat.find((m) => m.id === id);
  const want = { llm_qwen4u_q4km: ["Qwen4-35B-A3B-Uncensored-Q4_K_M.gguf", 36007915296, true], llm_qwen4u_q6k: ["Qwen4-35B-A3B-Uncensored-Q6_K.gguf", 51009596992, true], llm_qwen4u_mtp: ["mtp-Qwen4-35B-A3B-Uncensored-Q8_0.gguf", 2018664608, false] };
  check("the catalog: OpenUncensored's repo, its own names and byte sizes; the two models are LLMs, the head is not",
    Object.entries(want).every(([id, [f, sz, llm]]) => by(id) && by(id).repo === "OpenUncensored/Qwen4-35B-A3B-Uncensored-GGUF" && by(id).file === f && by(id).size === sz && !!by(id).llm === llm && by(id).dest === "app/llm-models"));
  const it = L.ITEMS.filter((i) => /^qwen4u_/.test(i.id));
  check("two add-on items, each the model + the shared MTP head; they say what uncensored means", it.map((i) => i.id + ":" + i.files.join("+")).join() === "qwen4u_q4km:llm_qwen4u_q4km+llm_qwen4u_mtp,qwen4u_q6k:llm_qwen4u_q6k+llm_qwen4u_mtp" && /refusals removed/.test(it[0].for));
  const names = ["Qwen4-35B-A3B-Uncensored-Q4_K_M.gguf", "mtp-Qwen4-35B-A3B-Uncensored-BF16.gguf", "mtp-Qwen4-35B-A3B-Uncensored-Q4_K_M.gguf", "mtp-Qwen4-35B-A3B-Uncensored-Q8_0.gguf", "Qwen4-35B-A3B-UD-Q4_K_XL-00001-of-00002.gguf", "mtp-Qwen4-35B-A3B-Q8_0.gguf"];
  check("the head paired by name: the uncensored model gets ITS head (Q8_0 among BF16 / Q4_K_M / Q8_0), unsloth's Qwen4 keeps its own",
    LF.mtpFor(names, names[0]) === "mtp-Qwen4-35B-A3B-Uncensored-Q8_0.gguf" && LF.mtpFor(names, names[4]) === "mtp-Qwen4-35B-A3B-Q8_0.gguf" && LF.models(names).join() === [names[4], names[0]].join());
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "llmu-")), got = [], lines = [];
  const r = await L.install((l) => lines.push(l), ["qwen4u_q4km"], { dir, download: async (m, p) => { got.push(path.relative(dir, SM.destPath(m, p))); fs.writeFileSync(SM.destPath(m, p), "GGUF"); return { ok: true }; } });
  check("install: the model + its head into the LLM folder; says MTP + llama.cpp; then there", r.ok && got.join() === "Qwen4-35B-A3B-Uncensored-Q4_K_M.gguf,mtp-Qwen4-35B-A3B-Uncensored-Q8_0.gguf" && lines.some((l) => /MTP/.test(l)) && lines.some((l) => /Qwen4 support/.test(l)) && L.status(dir).items.find((i) => i.id === "qwen4u_q4km").present, { r, got });
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
