/* bitGen Studio — lib/llmFiles.js (3.181.0): THE LLM FOLDER'S FILES - which .gguf is a model you can pick, its other parts,
 * its MTP head, and the extra llama-server words they need.
 *
 * Tim (verbatim): "can we add qwen 4 to the llm folder we set in settings?
 * https://huggingface.co/unsloth/Qwen4-35B-A3B-GGUF/tree/main , with mtp?"
 *
 *   Qwen4 35B-A3B (unsloth) comes as TWO files per quant: -00001-of-00002 = the weights, -00002-of-00002 = its 11.5 GB per-layer
 *   n-gram embedding table ("engram" - the README: keep it in system RAM, -ot per_layer_token_embd=CPU), plus one shared MTP
 *   head, mtp-Qwen4-35B-A3B-Q8_0.gguf (2 GB) - llama-server --model-draft <it> --spec-type draft-mtp --spec-draft-n-max N
 *   (unsloth's MTP guide: start at 2, try 1-6; about 1.4-2.2x faster replies).
 *   The LLM dropdown lists only what can be loaded: no second / third parts (llama.cpp finds them beside part 1), no mtp-
 *   heads, no mmproj projectors.
 *
 * Pure (scripts/test-llmfiles3181.js): isModel, models(names), splitOf, partsOf(names, file), stemOf, mtpFor(names, file),
 *   mtpArgs(mtpPath, n), cpuTensorArgs(). fs: modelFiles(dir), mtpFile(dir, file), totalSize(dir, file).
 */
"use strict";
const fs = require("fs");
const path = require("path");

const SPLIT = /^(.*)-(\d{5})-of-(\d{5})\.gguf$/i;
const QUANT = /[-_.](?:UD[-_])?(?:I?Q\d+(?:_[A-Z0-9]+)*|BF16|F16|F32|MXFP4(?:_MOE)?)$/i;
const base = (f) => path.basename(String(f || ""));
/** a split file -> {stem (before -0000N), no, count} | null */
function splitOf(f) { const m = SPLIT.exec(base(f)); return m ? { stem: m[1], no: +m[2], count: +m[3] } : null; }
const isMtp = (f) => /^mtp[-_]/i.test(base(f));
const isMmproj = (f) => /mmproj/i.test(base(f));
/** a .gguf you can load as an LLM (not a later split part, an MTP head or a vision projector) */
function isModel(f) {
  const b = base(f); if (!/\.gguf$/i.test(b) || isMtp(b) || isMmproj(b)) return false;
  const s = splitOf(b); return !s || s.no === 1;
}
/** the loadable models among a folder's names, sorted */
function models(names) { return (names || []).map(base).filter(isModel).sort(); }
/** every part of a model, in order (one file = [it]; parts that are missing are left out) */
function partsOf(names, file) {
  const b = base(file), s = splitOf(b); if (!s) return [b];
  const have = new Set((names || []).map((x) => base(x).toLowerCase())), out = [];
  for (let i = 1; i <= s.count; i++) { const n = s.stem + "-" + String(i).padStart(5, "0") + "-of-" + String(s.count).padStart(5, "0") + ".gguf"; if (have.has(n.toLowerCase())) out.push(n); }
  return out.length ? out : [b];
}
/** the model's family name: no split, no quant, no ".gguf", no "mtp-" - "Qwen4-35B-A3B-UD-Q4_K_XL-00001-of-00002.gguf" ->
 *  "qwen4-35b-a3b"; "mtp-Qwen4-35B-A3B-Q8_0.gguf" -> "qwen4-35b-a3b" */
function stemOf(f) {
  let b = base(f).replace(/\.gguf$/i, ""); const s = splitOf(b + ".gguf"); if (s) b = s.stem;
  b = b.replace(/^mtp[-_]/i, ""); for (let i = 0; i < 2 && QUANT.test(b); i++) b = b.replace(QUANT, "");
  return b.toLowerCase();
}
/** the MTP head for a model among a folder's names - the mtp-<same family>.gguf | "" */
function mtpFor(names, file) {
  const st = stemOf(file); if (!st) return "";
  const hit = (names || []).map(base).filter((n) => isMtp(n) && /\.gguf$/i.test(n) && stemOf(n) === st).sort();
  // 3.183.0: several heads (OpenUncensored ships BF16 / Q8_0 / Q4_K_M) - Q8_0 first (the size unsloth ships), then Q4, then any
  const rank = (n) => (/Q8_0/i.test(n) ? 0 : /Q4_K/i.test(n) ? 1 : 2);
  return hit.sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : 1))[0] || "";
}
/** llama-server's MTP words (n = draft tokens, 0 = off) */
function mtpArgs(mtpPath, n) {
  const k = Math.max(0, Math.min(8, Math.round(+n || 0))); if (!mtpPath || !k) return [];
  return ["--model-draft", mtpPath, "--spec-type", "draft-mtp", "--spec-draft-n-max", String(k)];
}
/** tables that belong in system RAM: Qwen4's per-layer n-gram embedding (also Gemma 3n's per-layer embedding) - a pattern no
 *  tensor matches does nothing */
function cpuTensorArgs() { return ["-ot", "per_layer_token_embd=CPU"]; }

/* ---------------- the folder */
function names(dir) { try { return fs.readdirSync(dir); } catch { return []; } }
function modelFiles(dir) { return models(names(dir)); }
function mtpFile(dir, file) { const m = mtpFor(names(dir), file); return m ? path.join(dir, m) : ""; }
/** bytes of every part */
function totalSize(dir, file) { return partsOf(names(dir), file).reduce((a, n) => { try { return a + fs.statSync(path.join(dir, n)).size; } catch { return a; } }, 0); }

module.exports = { SPLIT, splitOf, isMtp, isMmproj, isModel, models, partsOf, stemOf, mtpFor, mtpArgs, cpuTensorArgs, modelFiles, mtpFile, totalSize };
