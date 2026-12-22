// bitGen Studio — lib/llmAddon.js (2.586.0): Settings ▸ Add-ons ▸ LLM - the chat / writing LLMs as a DROPDOWN download.
//
// Tim: "what would be the best llm base to build our checkpoint, add it as a download in addons in a dropdown called llm".
// The .gguf goes into the LLM folder (Settings ▸ LLM - llama-server runs it); the LLM dropdown, 🔁 Compare LLMs and the
// 🎓 trainer's base model (lib/finetunePresets.json - the trainer downloads the ORIGINAL weights itself; a .gguf cannot
// be trained) pair with it. Checked against the repos' file lists, 23 Oct 2026:
//   ★ Qwen3.8 27B (unsloth/Qwen3.8-27B-GGUF, Apache 2.0, Aug 2026, dense, 262K context) - the base we recommend
//     for our checkpoint: the newest strong dense model that a 32 GB card can QLoRA-train and a 24 GB card can run
//   Gemma 4 31B (unsloth/gemma-4-31B-it-GGUF, Apache 2.0) - the other strong writer, the same class
//   Gemma 4 12B QAT (unsloth/gemma-4-12B-it-qat-GGUF) - fast, cheap to train with long prompts
//   Qwen3.5 9B / Qwen3 14B, 8B, 4B - the smaller ones (the setup wizard's picks)
// 3.181.0 (Tim: "can we add qwen 4 to the llm folder we set in settings? … with mtp?"): Qwen4 35B-A3B (unsloth, MoE - 3B
//   active, fast) in three quants. Each is TWO files (the weights + its per-layer n-gram table, which llama-server keeps in
//   system RAM - lib/llmFiles.js cpuTensorArgs) plus the shared MTP head (mtp-Qwen4-35B-A3B-Q8_0.gguf - multi-token
//   prediction, Settings ▸ LLM ▸ MTP). An item's files ALL go into the LLM folder; it is there when all of them are.
//   ITEMS                       [{id, label, for, files: [catalog ids], base, rec}]
//   status()                    {installed (any is there), note, items: [{id, label, for, size, present, dflt}]}
//   install(log, picks, deps)   -> {ok, error}  the picked one into the LLM folder (deps: download, dir)
//   remove(log, picks, deps)    -> {ok, error}  the picked one deleted (not one the LLM server is running)
"use strict";
const fs = require("fs");
const path = require("path");

const ITEMS = [
  { id: "qwen38_q4xl", label: "★ Qwen3.8 27B - UD-Q4_K_XL (17.6 GB) - the base for our checkpoint", files: ["llm_qwen38_q4xl"], eyes: "llm_qwen38_eyes", base: "qwen38_27b", rec: true,
    for: "Alibaba's newest dense 27B (Aug 2026, Apache 2.0, 262K context): strong writing and instruction following - screenplays, prompts, songs. Runs on a 24 GB card (the second GPU) with room for context; the 🎓 trainer QLoRA-trains its original weights on a 32 GB card" },
  { id: "qwen38_q5xl", label: "Qwen3.8 27B - UD-Q5_K_XL (20.9 GB)", files: ["llm_qwen38_q5xl"], eyes: "llm_qwen38_eyes", base: "qwen38_27b",
    for: "the same model a step closer to full quality - a 24 GB card with a short context, or a 32 GB card" },
  { id: "qwen38_q8", label: "Qwen3.8 27B - Q8_0 (29 GB)", files: ["llm_qwen38_q8"], eyes: "llm_qwen38_eyes", base: "qwen38_27b",
    for: "near full quality - a 32 GB card (the 5090) on its own" },
  { id: "gemma4_31b", label: "Gemma 4 31B - UD-Q4_K_XL (18.8 GB)", files: ["llm_gemma4_31b_q4xl"], eyes: "llm_gemma4_31b_eyes", base: "gemma4_31b",
    for: "Google's largest Gemma 4 (dense 31B, Apache 2.0) - the other strong writer; a 24 GB card. Compare it with Qwen3.8 in 🔁 Compare LLMs before you train" },
  { id: "gemma4_12b", label: "Gemma 4 12B - QAT UD-Q4_K_XL (6.7 GB)", files: ["llm_gemma4_12b_qat"], eyes: "llm_gemma4_12b_eyes", base: "gemma4_12b",
    for: "Gemma 4 12B trained to run at 4-bit - fast, an 8-12 GB card; the quick one to fine-tune (long bitGen prompts fit)" },
  { id: "qwen4_q4kxl", label: "Qwen4 35B-A3B - UD-Q4_K_XL + MTP (38.2 GB: 24.7 on the GPU, 11.5 in RAM)", files: ["llm_qwen4_q4kxl_1", "llm_qwen4_q4kxl_2", "llm_qwen4_mtp"], eyes: "llm_qwen4_eyes", base: "",
    for: "Alibaba's Qwen4 (MoE 35B, 3B active - fast; 1M context, vision-capable) with MTP for faster replies: ~27 GB of VRAM (the 5090) + 11.5 GB of system RAM for its n-gram table. Needs a recent llama.cpp" },
  { id: "qwen4_q5kxl", label: "Qwen4 35B-A3B - UD-Q5_K_XL + MTP (45.2 GB: 27.8 on the GPU, 15.4 in RAM)", files: ["llm_qwen4_q5kxl_1", "llm_qwen4_q5kxl_2", "llm_qwen4_mtp"], eyes: "llm_qwen4_eyes", base: "",
    for: "Qwen4 a step closer to full quality - ~30 GB of VRAM (the 5090, a shorter context) + 15.4 GB of system RAM" },
  { id: "qwen4_iq4xs", label: "Qwen4 35B-A3B - UD-IQ4_XS + MTP (34 GB: 20.5 on the GPU, 11.5 in RAM)", files: ["llm_qwen4_iq4xs_1", "llm_qwen4_iq4xs_2", "llm_qwen4_mtp"], eyes: "llm_qwen4_eyes", base: "",
    for: "the smallest good Qwen4 - ~22.5 GB of VRAM: fits the 3090 (24 GB) with a short context, + 11.5 GB of system RAM" },
  // 3.183.0 (Tim: "https://huggingface.co/OpenUncensored/Qwen4-35B-A3B-Uncensored-GGUF/tree/main, please add this i u think it is safe"):
  //   the repo holds only GGUF files (data - no code runs on load); single files with the n-gram table inside (llmFiles keeps it in RAM)
  // 3.184.0 (Tim: "maybe hide uncensored models from dl, if user adds them to their folder on their own then use them. Au has
  //   strict laws . if user logs into community as admin then show the uncensored models"): adult = listed and downloadable
  //   only for a bitGen Community admin (lib/adminGate.js); one put in the LLM folder by hand is used like any other
  { id: "qwen4u_q4km", adult: true, label: "Qwen4 35B-A3B Uncensored - Q4_K_M + MTP (38 GB: ~22 on the GPU, ~14 in RAM)", files: ["llm_qwen4u_q4km", "llm_qwen4u_mtp"], eyes: "llm_qwen4u_eyes", base: "",
    for: "OpenUncensored's Qwen4 with its refusals removed (abliterated, Apache 2.0): writes anything you ask - dark fiction, violence, adult scenes - without lecturing. Usually a little less sharp than the original; compare them in 🔁 Compare LLMs. Needs a recent llama.cpp" },
  { id: "qwen4u_q6k", adult: true, label: "Qwen4 35B-A3B Uncensored - Q6_K + MTP (53 GB: ~29 on the GPU, ~22 in RAM)", files: ["llm_qwen4u_q6k", "llm_qwen4u_mtp"], eyes: "llm_qwen4u_eyes", base: "",
    for: "the uncensored Qwen4 closer to full quality - the 5090 for the weights, 21.8 GB of system RAM for its n-gram table" },
  { id: "qwen35_9b", label: "Qwen3.5 9B - Q8_0 (9.5 GB)", files: ["llm_qwen35_9b_q8"], eyes: "llm_qwen35_9b_eyes", base: "qwen35_9b",
    for: "a good small model near full quality - a 12 GB card" },
  { id: "qwen3_14b", label: "Qwen3 14B - Q4_K_M (9 GB)", files: ["llm_14b"], base: "",
    for: "the setup wizard's pick for a second GPU with 12 GB+" },
  { id: "qwen3_8b", label: "Qwen3 8B - Q4_K_M (5 GB)", files: ["llm_8b"], base: "", for: "the setup wizard's pick for one 24 GB card" },
  { id: "qwen3_4b", label: "Qwen3 4B - Q4_K_M (2.5 GB)", files: ["llm_4b"], base: "", for: "small - shares one GPU with the video model" },
];
const DEFAULT = "qwen38_q4xl";

const Models = () => require("./setupModels");
const entry = (id) => Models().byId(id);
const fmt = (b) => require("./aiFillAddon").fmt(b);
/** the LLM folder (Settings ▸ LLM) */
function llmDir() { try { return require("./core").llmPaths().dir; } catch { return path.join(require("./core").BASE, "llm-models"); } }
/** a catalog entry placed straight into the LLM folder - wherever Settings ▸ LLM points (pure apart from the dir) */
function inDir(m, dir) { return { entry: Object.assign({}, m, { dest: "app" }), paths: { app: dir, comfyModels: "" } }; }
const fileOf = (it, dir) => { const m = entry(it.files[0]); return m ? path.join(dir, m.as || path.basename(m.file)) : ""; };
/** 3.181.0: every file of an item, in the LLM folder */
const filesOf = (it, dir, eyes) => it.files.concat(eyes && it.eyes ? [it.eyes] : []).map((id) => { const m = entry(id); return m ? path.join(dir, m.as || path.basename(m.file)) : ""; }).filter(Boolean);
const sizeOf = (it) => it.files.concat(it.eyes ? [it.eyes] : []).reduce((a, id) => a + ((entry(id) || {}).size || 0), 0);
const there = (f) => { try { return fs.statSync(f).size > 0; } catch { return false; } };
/** the one picked (the dropdown) - an unknown id = the default (pure) */
function picked(picks) { const p = Array.isArray(picks) ? picks : []; const it = ITEMS.find((i) => p.includes(i.id)); return it || ITEMS.find((i) => i.id === DEFAULT); }

/** 3.184.0: the items this PC may see - the adult ones only for a Community admin */
const shown = () => { const admin = (() => { try { return require("./adminGate").isAdmin(); } catch (e) { return false; } })(); return ITEMS.filter((it) => !it.adult || admin); };
function status(dir0) {
  const dir = dir0 || llmDir();
  const items = shown().map((it) => {
    const fs0 = filesOf(it, dir), present = fs0.length === it.files.length && fs0.every(there);   // 3.181.0: all of its files
    const blind = present && it.eyes && !filesOf(it, dir, true).every(there);   // 3.511.0: put there before its vision file came with it
    return { id: it.id, label: it.label + (blind ? " - no vision file yet: Install again adds it" : ""), for: it.for, size: fmt(sizeOf(it)), present, dflt: it.id === DEFAULT, rec: !!it.rec };
  });
  const have = items.filter((i) => i.present);
  return { installed: have.length > 0, items, select: true,
    note: have.length ? "in the LLM folder: " + have.map((i) => i.label.replace(/^★ /, "").replace(/ - the base for our checkpoint$/, "")).join(", ") + " - pick it in the prompt docker's LLM dropdown"
      : "none of these yet - the LLM folder: " + dir };
}

async function install(log, picks, deps) {
  const d = deps || {};
  const dir = d.dir || llmDir();
  const it = picked(picks);
  if (it.adult && !shown().includes(it)) return { ok: false, error: "that model is only for a bitGen Community admin - sign in to the Community as one (an uncensored model you put in the LLM folder yourself is used as it is)" };
  const ids = it.files.concat(it.eyes ? [it.eyes] : []), all = ids.map(entry);   // 3.511.0: + its vision file, so it can see pictures
  const bad = ids.find((id, k) => !all[k]); if (bad) return { ok: false, error: bad + " is not in the model list" };
  const m = all[0];
  try { fs.mkdirSync(dir, { recursive: true }); } catch (e) { return { ok: false, error: `the LLM folder ${dir}: ${e.message}` }; }
  const core = require("./core");
  const token = ((core.getConfig() || {}).hf || {}).token || "";
  const env = Object.assign({}, process.env, { PYTHONUTF8: "1", PIP_DISABLE_PIP_VERSION_CHECK: "1" });
  const dl = d.download || ((mm, pp) => { let last = -1; return Models().download(mm, { token, paths: pp, python: require("./setupRun").appPython(), log, env, engine: "auto",
    onProgress: (p) => { const pc = p && p.total ? Math.floor((p.got / p.total) * 10) * 10 : -1; if (pc > last) { last = pc; log(`… ${path.basename(mm.file)} ${pc} %`, false); } } }); });
  for (const mm of all) {                                              // 3.181.0: every file of it (a split model's parts, its MTP head)
    const place = inDir(mm, dir);
    log(`[..] ${it.label.replace(/^★ /, "")}: ${mm.repo}/${mm.file} -> ${dir}`, false);
    const r = await dl(place.entry, place.paths);
    if (!r || !r.ok) return { ok: false, error: `${path.basename(mm.file)}: ${(r && r.error) || "the download failed"}` };
    if (all.length > 1) log(`[ok] ${path.basename(mm.file)}${r.skipped ? " (already there)" : ""}`, false);
  }
  log(`[ok] ${path.basename(m.file)} is in the LLM folder - pick it in the prompt docker's LLM dropdown (or 🔁 Compare LLMs it with the others)`, false);
  if (all.some((x) => /(^|\/)mtp-/i.test(x.file))) log("[ok] its MTP head is beside it - Settings ▸ LLM ▸ MTP (2 tokens ahead) makes replies about 1.4-2.2x faster; an older llama.cpp loads it without", false);
  if (/Qwen4/i.test(m.file)) log("[ok] Qwen4 needs a recent llama.cpp with Qwen4 support - update it (misc\\get-llama.ps1, or Settings ▸ LLM) if it will not load; its n-gram table stays in system RAM", false);
  if (/Qwen3\.8|gemma-4/i.test(m.file)) log("[ok] Qwen3.8 / Gemma 4 need a recent llama.cpp - if the LLM will not load, update it (misc\\get-llama.ps1, or Settings ▸ LLM)", false);
  if (it.base) log(`[ok] to build your own from it: 🎓 LoRA trainer ▸ an LLM job ▸ Base model "${it.base}" (the trainer downloads the original weights - a .gguf cannot be trained)`, false);
  return { ok: true };
}

async function remove(log, picks, deps) {
  const d = deps || {};
  const dir = d.dir || llmDir();
  const it = picked(picks);
  const f = fileOf(it, dir);
  if (!f || !fs.existsSync(f)) { log(`[ok] ${path.basename(f || it.id)} is not in the LLM folder`, false); return { ok: true }; }
  let running = ""; try { const st = require("./core").llamaState() || {}; running = st.proc ? String(st.file || "") : ""; } catch { running = ""; }
  if (running && path.basename(running) === path.basename(f)) return { ok: false, error: `${path.basename(f)} is the LLM running now - pick another in the LLM dropdown (or stop it) first` };
  // 3.181.0: all of its files - but not one another item that is still there shares (Qwen4's MTP head)
  const keep = new Set(); ITEMS.forEach((o) => { if (o.id !== it.id && fs.existsSync(fileOf(o, dir))) filesOf(o, dir, true).forEach((x) => keep.add(x)); });
  for (const g of filesOf(it, dir, true)) {
    if (keep.has(g) || !fs.existsSync(g)) continue;
    try { fs.unlinkSync(g); log(`[ok] deleted ${g}`, false); } catch (e) { return { ok: false, error: `could not delete ${g}: ${e.message}` }; }
  }
  return { ok: true };
}

module.exports = { ITEMS, DEFAULT, picked, inDir, filesOf, status, install, remove, llmDir };
