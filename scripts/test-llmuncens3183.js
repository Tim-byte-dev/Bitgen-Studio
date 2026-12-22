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
  // 3.184.0 (Tim: "maybe hide uncensored models from dl … if user logs into community as admin then show the uncensored models")
  const AG = require(path.join(ROOT, "lib", "adminGate.js")), dir = fs.mkdtempSync(path.join(os.tmpdir(), "llmu-")), got = [], lines = [];
  AG.set(false);
  const hid = L.status(dir).items.filter((i) => /^qwen4u_/.test(i.id)).length, nope = await L.install(() => {}, ["qwen4u_q4km"], { dir, download: async () => { got.push("x"); return { ok: true }; } });
  check("3.184.0: not a Community admin - the uncensored items are not listed, and their download is refused in words (nothing fetched)", hid === 0 && !nope.ok && /only for a bitGen Community admin/.test(nope.error) && !got.length && L.ITEMS.filter((i) => i.adult).map((i) => i.id).join() === "qwen4u_q4km,qwen4u_q6k", nope);
  check("…one the user put in the LLM folder by hand is listed and paired like any other (llmFiles knows nothing of admins)", LF.models(["Qwen4-35B-A3B-Uncensored-Q4_K_M.gguf"]).length === 1 && !/adminGate/.test(fs.readFileSync(path.join(ROOT, "lib", "llmFiles.js"), "utf8")));
  AG.set(true);
  check("a Community admin: both listed", L.status(dir).items.filter((i) => /^qwen4u_/.test(i.id)).length === 2);
  const r = await L.install((l) => lines.push(l), ["qwen4u_q4km"], { dir, download: async (m, p) => { got.push(path.relative(dir, SM.destPath(m, p))); fs.writeFileSync(SM.destPath(m, p), "GGUF"); return { ok: true }; } });
  check("install: the model + its head into the LLM folder; says MTP + llama.cpp; then there", r.ok && got.join() === "Qwen4-35B-A3B-Uncensored-Q4_K_M.gguf,mtp-Qwen4-35B-A3B-Uncensored-Q8_0.gguf,mmproj-Qwen4-35B-A3B-Uncensored-BF16.gguf" && lines.some((l) => /MTP/.test(l)) && lines.some((l) => /Qwen4 support/.test(l)) && L.status(dir).items.find((i) => i.id === "qwen4u_q4km").present, { r, got });
  const G = fs.readFileSync(path.join(ROOT, "lib", "adminGate.js"), "utf8"), RA = fs.readFileSync(path.join(ROOT, "routes", "addons.js"), "utf8");
  check("adminGate: the Community's own 'me' answer (admin: true), kept 10 minutes per sign-in token, signed out = false; /api/addons asks first (4 s at most)",
    /C\(\)\.call\("me", \{\}\)/.test(G) && /j\.admin === true/.test(G) && /TTL = 10 \* 60 \* 1000/.test(G) && /if \(!t\) \{ kept = \{ admin: false/.test(G) && /require\("\.\.\/lib\/adminGate"\)\.refresh\(\), new Promise\(\(r\) => setTimeout\(r, 4000\)\)/.test(RA));
  const ST = fs.readFileSync(path.join(ROOT, "routes", "setup.js"), "utf8");
  check("the setup wizard's models dialog too: the catalog rows are marked adult; /api/setup/models lists them only for an admin, /api/setup/download leaves them out (403 when nothing else is asked)",
    ["llm_qwen4u_q4km", "llm_qwen4u_q6k", "llm_qwen4u_mtp", "llm_qwen4u_eyes"].every((id) => by(id).adult === true) && cat.filter((m) => m.adult).length === 4
    && /rows: admin \? r\.rows : \(r\.rows \|\| \[\]\)\.filter\(\(m\) => !m\.adult\)/.test(ST) && /ids = ids\.filter\(\(id\) => !adult\.includes\(id\)\)/.test(ST) && /status\(403\)/.test(ST));
  AG.clear();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
