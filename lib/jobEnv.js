// bitGen Studio — lib/jobEnv.js (3.496.0): what a queue job's worker gets in its environment beyond the app's own.
// lib/core.js spawns every worker with process.env + samplers.envOf + envOf(params) here. The LoRA trainer's jobs (ai-toolkit)
// need two things the app never gave them:
//   HF_TOKEN   the Hugging Face token from Settings - ai-toolkit downloads the base model itself, and the gated ones
//              (FLUX.1 dev, FLUX.3 Klein, Krea 2, Ideogram 4.6) refuse without it. Passed in the ENVIRONMENT, never written
//              into the job's file (job files are kept with the project).
//   PYTHONUTF8 / PYTHONIOENCODING  Windows: a Python whose output is a pipe writes in the old code page and STOPS with
//              UnicodeEncodeError at the first character it does not have (a progress bar's █, an emoji in a log line).
// Pure: aitkEnv(token) · envOf(params, token).
"use strict";

const TRAIN_MODES = new Set(["install_aitoolkit", "lora_train", "install_unsloth", "ft_llm", "ft_vision"]);
function token() {
  try { return String((((require("./core").getConfig() || {}).hf) || {}).token || "").trim(); } catch { return ""; }
}
/** the environment ai-toolkit runs in (also the probe's): UTF-8 output + the HF token when there is one */
function aitkEnv(tok) {
  const t = tok === undefined ? token() : String(tok || "");
  const e = { PYTHONUTF8: "1", PYTHONIOENCODING: "utf-8" };
  if (t) { e.HF_TOKEN = t; e.HUGGING_FACE_HUB_TOKEN = t; }
  return e;
}
/** a job's extra environment (empty for every other mode) */
function envOf(params, tok) {
  const m = String((params || {}).mode || "");
  return TRAIN_MODES.has(m) ? aitkEnv(tok) : {};
}

module.exports = { TRAIN_MODES, aitkEnv, envOf };
