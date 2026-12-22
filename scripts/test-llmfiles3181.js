#!/usr/bin/env node
/* bitGen Studio 3.181.0 - Tim: "can we add qwen 4 to the llm folder we set in settings?
 * https://huggingface.co/unsloth/Qwen4-35B-A3B-GGUF/tree/main , with mtp?"
 * lib/llmFiles.js (which .gguf is a model, its parts, its MTP head, the llama-server words), the LLM add-on's Qwen4 items
 * (all three files downloaded into the LLM folder; there only when all are; a removal keeps the MTP head another quant uses),
 * the catalog rows (the repo's own names and sizes), core.ensureLlama's launch (MTP first, then without; the n-gram table on
 * the CPU; the signature), Settings ▸ LLM ▸ MTP, the dropdown lists. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const ROOT = path.join(__dirname, ".."), LF = require(path.join(ROOT, "lib", "llmFiles.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

(async () => {
  const P1 = "Qwen4-35B-A3B-UD-Q4_K_XL-00001-of-00002.gguf", P2 = "Qwen4-35B-A3B-UD-Q4_K_XL-00002-of-00002.gguf", MTP = "mtp-Qwen4-35B-A3B-Q8_0.gguf";
  const folder = [P2, P1, MTP, "mmproj-BF16.gguf", "Qwen3.8-27B-UD-Q4_K_XL.gguf", "gemma-4-12B-it-qat-UD-Q4_K_XL.gguf", "mtp-gemma-4-12B-it.gguf", "notes.txt", "big-00001-of-00003.gguf", "big-00002-of-00003.gguf"];
  check("the dropdown lists what can be loaded: part 1 of a split model, not its part 2, not an MTP head, not a projector, not a .txt",
    LF.models(folder).join() === ["Qwen3.8-27B-UD-Q4_K_XL.gguf", P1, "big-00001-of-00003.gguf", "gemma-4-12B-it-qat-UD-Q4_K_XL.gguf"].sort().join(), LF.models(folder));
  check("partsOf: both Qwen4 parts in order; a part that is missing is left out; one file = itself",
    LF.partsOf(folder, P1).join() === P1 + "," + P2 && LF.partsOf(folder, "big-00001-of-00003.gguf").length === 2 && LF.partsOf(folder, "x.gguf").join() === "x.gguf");
  check("stemOf: the family without split / quant / mtp- (UD- quants too)", LF.stemOf(P1) === "qwen4-35b-a3b" && LF.stemOf(MTP) === "qwen4-35b-a3b" && LF.stemOf("Qwen3-8B-Q4_K_M.gguf") === "qwen3-8b" && LF.stemOf("gemma-4-12B-it-qat-UD-Q4_K_XL.gguf") === "gemma-4-12b-it-qat");
  check("mtpFor: Qwen4's head for any of its quants; Gemma 4 12B's for its own name; none for Qwen3.8 / a QAT name that is not the head's",
    LF.mtpFor(folder, P1) === MTP && LF.mtpFor(folder, "Qwen4-35B-A3B-UD-IQ4_XS-00001-of-00002.gguf") === MTP && LF.mtpFor(folder, "gemma-4-12B-it-UD-Q4_K_XL.gguf") === "mtp-gemma-4-12B-it.gguf"
    && LF.mtpFor(folder, "Qwen3.8-27B-UD-Q4_K_XL.gguf") === "" && LF.mtpFor(folder, "gemma-4-12B-it-qat-UD-Q4_K_XL.gguf") === "");
  check("mtpArgs: --model-draft <head> --spec-type draft-mtp --spec-draft-n-max N (unsloth's MTP guide); 0 / no head = none; 1-8",
    LF.mtpArgs("/m/" + MTP, 2).join(" ") === "--model-draft /m/" + MTP + " --spec-type draft-mtp --spec-draft-n-max 2" && LF.mtpArgs("", 2).length === 0 && LF.mtpArgs("/x", 0).length === 0 && LF.mtpArgs("/x", 99)[5] === "8");
  check("the n-gram table in system RAM: -ot per_layer_token_embd=CPU (the model's engram README)", LF.cpuTensorArgs().join(" ") === "-ot per_layer_token_embd=CPU");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "llmf-")); folder.forEach((f) => fs.writeFileSync(path.join(dir, f), "GGUF" + f));
  check("the folder: modelFiles / mtpFile / totalSize (both parts)", LF.modelFiles(dir).includes(P1) && !LF.modelFiles(dir).includes(P2) && LF.mtpFile(dir, P1) === path.join(dir, MTP) && LF.totalSize(dir, P1) === ("GGUF" + P1).length + ("GGUF" + P2).length);

  /* the add-on */
  const L = require(path.join(ROOT, "lib", "llmAddon.js")), cat = JSON.parse(read("lib/modelCatalog.json")).models, by = (id) => cat.find((m) => m.id === id);
  const q = L.ITEMS.filter((i) => /^qwen4_/.test(i.id));
  check("three Qwen4 items (UD-Q4_K_XL, UD-Q5_K_XL, UD-IQ4_XS), each its two parts + the shared MTP head", q.map((i) => i.id).join() === "qwen4_q4kxl,qwen4_q5kxl,qwen4_iq4xs" && q.every((i) => i.files.length === 3 && i.files[2] === "llm_qwen4_mtp"));
  const want = { llm_qwen4_q4kxl_1: ["UD-Q4_K_XL/" + P1, 24719106144], llm_qwen4_q4kxl_2: ["UD-Q4_K_XL/" + P2, 11520258240], llm_qwen4_iq4xs_1: ["UD-IQ4_XS/Qwen4-35B-A3B-UD-IQ4_XS-00001-of-00002.gguf", 20516282464],
    llm_qwen4_q5kxl_2: ["UD-Q5_K_XL/Qwen4-35B-A3B-UD-Q5_K_XL-00002-of-00002.gguf", 15360344256], llm_qwen4_mtp: ["MTP/" + MTP, 2006805984] };
  check("the catalog rows: the repo's own paths and byte sizes (5 Dec 2026); only part 1 is 'the LLM' (Settings' last file)",
    Object.entries(want).every(([id, [f, sz]]) => by(id) && by(id).repo === "unsloth/Qwen4-35B-A3B-GGUF" && by(id).file === f && by(id).size === sz && by(id).dest === "app/llm-models")
    && by("llm_qwen4_q4kxl_1").llm === true && !by("llm_qwen4_q4kxl_2").llm && !by("llm_qwen4_mtp").llm);
  const ad = fs.mkdtempSync(path.join(os.tmpdir(), "llma-")), SM = require(path.join(ROOT, "lib", "setupModels.js")), got = [], lines = [];
  const r = await L.install((l) => lines.push(l), ["qwen4_q4kxl"], { dir: ad, download: async (m, p) => { got.push(SM.destPath(m, p)); fs.writeFileSync(SM.destPath(m, p), "GGUF"); return { ok: true }; } });
  check("install: part 1, part 2 and the MTP head straight into the LLM folder (no subfolders); says MTP and Qwen4's llama.cpp",
    r.ok && got.map((f) => path.relative(ad, f)).join() === [P1, P2, MTP, "mmproj-Qwen4-35B-A3B-F16.gguf"].join() && lines.some((l) => /MTP/.test(l) && /Settings ▸ LLM ▸ MTP/.test(l)) && lines.some((l) => /recent llama\.cpp with Qwen4 support/.test(l)), { r, got, lines });
  let st = L.status(ad);
  check("status: there (all three files)", st.items.find((i) => i.id === "qwen4_q4kxl").present && !st.items.find((i) => i.id === "qwen4_iq4xs").present);
  fs.unlinkSync(path.join(ad, P2)); st = L.status(ad);
  check("…not there when a part is missing", !st.items.find((i) => i.id === "qwen4_q4kxl").present);
  await L.install(() => {}, ["qwen4_q4kxl"], { dir: ad, download: async (m, p) => { fs.writeFileSync(SM.destPath(m, p), "GGUF"); return { ok: true }; } });
  await L.install(() => {}, ["qwen4_iq4xs"], { dir: ad, download: async (m, p) => { fs.writeFileSync(SM.destPath(m, p), "GGUF"); return { ok: true }; } });
  await L.remove(() => {}, ["qwen4_iq4xs"], { dir: ad });
  const left = fs.readdirSync(ad).sort();
  check("remove: its own parts deleted; the MTP head the Q4_K_XL still uses kept", left.join() === [P1, P2, MTP, "mmproj-Qwen4-35B-A3B-F16.gguf"].sort().join(), left);
  await L.remove(() => {}, ["qwen4_q4kxl"], { dir: ad });
  check("…the last Qwen4 removed: the head goes too", fs.readdirSync(ad).length === 0, fs.readdirSync(ad));

  /* the launch, the settings, the lists (source) */
  const C = read("lib/core.js"), H = read("static/index.html"), RT = read("routes/index.js"), CH = read("lib/llmChat.js");
  check("ensureLlama: the n-gram table on the CPU; its MTP head (Settings' draft tokens, default 2) tried first, then without on an early exit; MTP in the signature; the head counted in the VRAM fit",
    /\]\.concat\(LF\.cpuTensorArgs\(\)\)/.test(C) && (/const tries = mtp \? \[args\.concat\(LF\.mtpArgs\(mtp, mtpN\)\), args\] : \[args\]/.test(C) || /const tries = \(mtp \? \[\{ a: args\.concat\(mmA, LF\.mtpArgs\(mtp, mtpN\)\), mtp: true/.test(C)) && /\|mtp\$\{mtpN\}(`|\|mm:)/.test(C) && (/files: mtp \? \[model, mtp\] : \[model\]/.test(C) || /files: \[model\]\.concat\(mtp \? \[mtp\] : \[\]/.test(C)) && /mtp_draft: 2,/.test(C));
  check("Settings ▸ LLM ▸ MTP (Off / 1-4 tokens ahead) loaded and saved as llm.mtp_draft", /id="s_llmmtp"/.test(H) && /\$\("s_llmmtp"\)\.value = String/.test(H) && /mtp_draft: Math\.max\(0, Math\.min\(4, parseInt\(\$\("s_llmmtp"\)\.value/.test(H));
  check("the LLM dropdown (/api/llms), Start with no model and the chat's cold start list loadable models only; /api/llms says MTP", (RT.match(/llmFiles"\)\.modelFiles\(dir\)/g) || []).length === 2 && /mtp: llama\.mtp \|\| ""/.test(RT) && /require\("\.\/llmFiles"\)\.modelFiles\(dir\)/.test(CH));
  check("nothing in misc/server.js", !/llmFiles|mtp_draft/.test(read("misc/server.js")));
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
