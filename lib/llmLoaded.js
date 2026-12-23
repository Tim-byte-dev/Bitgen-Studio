/* bitGen Studio — lib/llmLoaded.js (3.451.4): IS A CHARACTER'S LLM THE ONE LOADED NOW?
 * Tim (18 Dec): "only allow messages from characters that are loaded" - a character writing first (💌 a message, 🤳 / 🎥 a selfie of its
 * own) used to load ITS model, unloading the one Tim was talking on (his next message waited 30 - 60 s to load it back). Now only a
 * character whose LLM is already up may write first; the others wait until Tim talks to them (their model loads then).
 *   up(p, o{core, state, remote}) -> Promise<true | false>
 *     true:  its LLM is the local llama-server's loaded model (its llm_file, or none of its own = whatever is loaded)
 *            or the LLM is not local at all (Settings' external URL, the 🖥 GPU docker's remote / API source) - nothing to swap
 *     false: nothing is loaded, or another model is
 *   filter(names, project, o) -> Promise<the names whose LLM is up> */
"use strict";
async function remoteLlm(core) {
  try { const c = (core || require("./core")).getConfig(); if (c && c.llm && c.llm.external_url) return true; } catch (e) { /* local */ }
  try { if (await require("./gpuSplit").llmTarget("llm")) return true; } catch (e) { /* local */ }
  return false;
}
async function up(p, o) {
  const x = o || {}, core = x.core || require("./core");
  if (!p) return false;
  if (x.remote != null ? x.remote : await remoteLlm(core)) return true;
  let st = x.state; if (!st) { try { st = core.llamaState() || {}; } catch (e) { st = {}; } }
  if (!st.proc || !st.file) return false;
  if (!p.llm_file || p.llm_prompt) return true;   // 3.527.0: 🧭 the prompt docker's LLM = the one loaded
  const base = (f) => String(f || "").split(/[\\/]/).pop().toLowerCase();   // Windows or not
  return base(p.llm_file) === base(st.file);
}
async function filter(names, project, o) {
  const C = require("./characters"), x = Object.assign({}, o || {}), out = [];
  if (x.remote == null) x.remote = await remoteLlm(x.core);
  for (const n of names || []) { try { if (await up(C.readProfile(n, project), x)) out.push(n); } catch (e) { /* not up */ } }
  return out;
}
module.exports = { up, filter, remoteLlm };
