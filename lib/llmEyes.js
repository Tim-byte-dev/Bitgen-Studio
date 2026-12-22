// bitGen Studio — lib/llmEyes.js (3.511.0): THE LLM FOLDER'S MODELS THAT CAN SEE - as captioners, and their missing vision files.
// Tim (22 Dec): "for the captioning add multimodal models to the dropdown too, like qwen4". The ✨ captioner list had the vision folder and
// the chat model of the moment only. Every model of the LLM folder is looked at here: it sees when its projector (mmproj) is beside it
// (lib/llmFiles.js mmprojFor - never a guess). FOUND: our Qwen4 / Qwen3.8 / Gemma 4 / Qwen3.5 downloads never brought that file, so those
// models were blind; needs() names it and get() fetches it.
//   list(dir, choice) -> [{file, size, mmproj, get: {id, size} | null}]   needs(file) -> the catalog entry of its projector | null
//   describe(core, name, file, o) -> text   get(file) / state()           (routes/llmEyes.js)
"use strict";
const fs = require("fs"), path = require("path"), LF = require("./llmFiles");
const EYES = ["llm_qwen4u_eyes", "llm_qwen4_eyes", "llm_qwen38_eyes", "llm_gemma4_31b_eyes", "llm_gemma4_12b_eyes", "llm_qwen35_9b_eyes"];   // the longest family name first
const entry = (id) => require("./setupModels").byId(id);
const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
/** the projector that belongs to a model file, by its family name (a fine-tune that keeps the name has the same eyes) */
function needs(file) {
  const st = norm(LF.stemOf(file));
  for (const id of EYES) { const m = entry(id); if (m && st.startsWith(norm(LF.mmStem(m.as || m.file)))) return m; }
  return null;
}
const heads = new Map();                                            // a GGUF's names, read once per file version
function namesOf(p) {
  let k = p; try { const s = fs.statSync(p); k = p + "|" + s.size + "|" + s.mtimeMs; } catch { return null; }
  if (!heads.has(k)) heads.set(k, require("./gguf").strings(p, ["general.name", "general.basename"]));
  return heads.get(k);
}
function list(dir, choice) {
  let all = []; try { all = fs.readdirSync(dir); } catch { return []; }
  return LF.models(all).map((file) => {
    const mm = LF.mmprojFor(all, file, { choice, namesOf: (n) => namesOf(path.join(dir, n)) });
    const m = mm ? null : needs(file);
    return { file, size: LF.totalSize(dir, file), mmproj: mm, get: m ? { id: m.id, size: m.size, adult: !!m.adult } : null };
  });
}
const dirOf = (core) => core.llmPaths().dir;
/** loaded as the chat model is (its card, its layers, one model at a time) and asked about one picture; the chat loads its own again */
async function describe(core, name, file, o) {
  const fatal = (m) => Object.assign(new Error(m), { fatal: true });      // the next picture would fail the same way
  const C = require("./captioner"), f = path.basename(name);
  try { if (C.sameGpu(core) && (C.state() || {}).proc) C.stop(); await core.ensureLlama(f); } catch (e) { throw fatal(`${f}: ${(e && e.message) || e}`); }
  const st = core.llamaState() || {};
  if (!st.mmproj) throw fatal(`${f} cannot see pictures here - ${LF.mmprojFile(dirOf(core), f, ((core.getConfig() || {}).llm || {}).mmproj) ? "llama.cpp would not start with its vision file: update it (Settings ▸ LLM, or misc\\get-llama.ps1)" : "its vision file (mmproj) is not beside it in the LLM folder"}`);
  return C.describe(core, [Object.assign({}, file, o)], { only: "llm", eyes: { port: core.getConfig().llm.port, label: f } });
}

/* ---------------- ⬇ the vision file */
const S = { busy: false, file: "", got: 0, total: 0, error: "", done: "" };
const state = () => Object.assign({}, S);
function get(name, deps) {
  if (S.busy) return state();
  const d = deps || {}, core = d.core || require("./core"), file = path.basename(String(name || "")), m = needs(file);
  if (!m) { const e = new Error("bitGen knows no vision file for " + file + " - put its mmproj .gguf beside it in the LLM folder"); e.status = 404; throw e; }
  if (m.adult && !(d.admin !== undefined ? d.admin : require("./adminGate").isAdmin())) { const e = new Error("that model's files are only for a bitGen Community admin"); e.status = 403; throw e; }
  const dir = dirOf(core); if (!fs.existsSync(path.join(dir, file))) { const e = new Error(file + " is not in the LLM folder"); e.status = 404; throw e; }
  Object.assign(S, { busy: true, file, got: 0, total: m.size, error: "", done: "" });
  const dl = d.download || require("./setupModels").download;
  Promise.resolve().then(() => dl(Object.assign({}, m, { dest: "app" }), { token: ((core.getConfig() || {}).hf || {}).token || "", paths: { app: dir, comfyModels: "" }, python: require("./setupRun").appPython(),
    log: (t) => console.log("[llm eyes] " + t), env: Object.assign({}, process.env, { PYTHONUTF8: "1" }), engine: "auto", onProgress: (p) => { S.got = p.got || 0; S.total = p.total || S.total; } }))
    .then((r) => { if (r && r.ok) S.done = m.as || path.basename(m.file); else S.error = (r && r.error) || "the download failed"; }, (e) => { S.error = String((e && e.message) || e); })
    .then(() => { S.busy = false; });
  return state();
}
module.exports = { EYES, needs, list, describe, get, state };
