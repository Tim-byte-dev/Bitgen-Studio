// bitGen Studio — lib/captionUse.js (3.497.0): WHICH MODEL WRITES THE ✨ AUTO CAPTIONS.
// Tim (22 Dec): "add a dropdown to dataset to choose the llm/vllm to use to autocaption". The trainer's Dataset tab lists every model that
// can look at a picture and write a caption:
//   ""             Auto - what bitGen uses for pictures now (Basic Settings ▸ GPU's remote vision LLM, else the chat model when it
//                  sees, else the vision model picked in the Prompt dock) - lib/captioner.js describe() as before
//   chat           the chat model itself, when it has its mmproj (sees pictures)
//   local:<path>   one vision model on this PC (the Prompt dock's Vision list - captioner.scan), loaded for the captions
//   llm:<file>     3.511.0 (Tim: "add multimodal models to the dropdown too, like qwen4"): any model of the LLM folder that has its
//                  vision file, loaded the way the chat loads it (lib/llmEyes.js); one that lacks it says so, with ⬇ when we know the file
//   api:<id>       one of Settings ▸ API's services with a key (OpenRouter, …) - it must be a model that takes pictures
// The pick is kept (config loratrain.caption_use) so the next ✨ uses it again.
// Pure: optionsFrom(facts) · parseUse(id). Live: options(core) · describeWith(core, use, file, opts) · labelOf(id).
"use strict";
const path = require("path");

/** "local:C:\\m\\x.gguf" -> {kind: "local", arg: "C:\\m\\x.gguf"}; "" -> {kind: "auto"} (pure) */
function parseUse(id) {
  const s = String(id || "").trim();
  if (!s || s === "auto") return { kind: "auto", arg: "" };
  if (s === "chat") return { kind: "chat", arg: "" };
  const m = /^(local|api|llm):(.+)$/.exec(s);
  return m ? { kind: m[1], arg: m[2] } : { kind: "auto", arg: "" };
}
const rank = (m) => (m.mmproj ? 0 : m.get ? 1 : 2);
/** the dropdown from what is here (pure): facts = {auto: words, chat: {name} | null, vision: [{model, mmproj, name}], apis: [{id, name,
 *  service_name, models: {llm}, has_key, can_llm}]} -> [{id, label, group, note}] */
function optionsFrom(f) {
  const x = f || {};
  const out = [{ id: "", label: "Auto" + (x.auto ? " - " + x.auto : ""), group: "", note: "what bitGen uses for pictures now" }];
  if (x.chat) out.push({ id: "chat", label: "💬 " + x.chat.name + " (the chat model now - it sees pictures)", group: "On this PC", note: "" });
  for (const v of x.vision || []) {
    out.push({ id: "local:" + v.model, label: "👁 " + (v.name || path.basename(v.model)) + (v.mmproj ? "" : " (no mmproj - it cannot see)"), group: "On this PC", note: v.mmproj ? "" : "no projector beside it", disabled: !v.mmproj });
  }
  for (const m of (x.llms || []).slice().sort((a, b) => rank(a) - rank(b))) {
    out.push({ id: "llm:" + m.file, group: "Chat models (the LLM folder)", disabled: !m.mmproj && !m.get, get: !m.mmproj && m.get ? { file: m.file, size: m.get.size } : undefined,
      label: (m.mmproj ? "👁 " : "") + m.file.replace(/(-\d{5}-of-\d{5})?\.gguf$/i, "") + (m.mmproj ? "" : m.get ? " - needs its vision file" : " (no vision file - it cannot see)"),
      note: m.mmproj ? "loaded as the chat model while it captions" : m.get ? "⬇ fetches it" : "text only, or its mmproj .gguf is not beside it" });
  }
  for (const a of x.apis || []) {
    if (!a.has_key || !a.can_llm) continue;
    const m = (a.models || {}).llm || "";
    out.push({ id: "api:" + a.id, label: "🌐 " + a.name + (m ? " - " + m : "") + " (" + (a.service_name || a.service) + ")", group: "Online (Settings ▸ API)", note: "the model must take pictures" });
  }
  return out;
}

/* ---------------- live */
function facts(core) {
  const C = require("./captioner"), out = { auto: "", chat: null, vision: [], llms: [], apis: [] };
  let dir = ""; try { dir = core.llmPaths().dir; } catch { dir = ""; }
  try { out.vision = C.scan(core).filter((v) => path.dirname(v.model) !== dir && !/mmproj/i.test(path.basename(v.model))); } catch { out.vision = []; }   // the LLM folder's own are below, paired properly
  try { out.llms = core.getConfig().llm.external_url ? [] : require("./llmEyes").list(dir, core.getConfig().llm.mmproj); } catch { out.llms = []; }
  try { if (!require("./adminGate").isAdmin()) out.llms.forEach((m) => { if (m.get && m.get.adult) m.get = null; }); } catch { /* as they are */ }
  try {
    const v = core.llmVision ? core.llmVision() : null;
    if (v && v.file && v.mmproj) out.chat = { name: path.basename(v.file) };
  } catch { out.chat = null; }
  try { out.apis = require("./apis").list().apis; } catch { out.apis = []; }
  const c = (((core.getConfig && core.getConfig()) || {}).captioner || {});
  out.auto = c.model ? path.basename(c.model) : out.chat ? out.chat.name : "";
  return out;
}
/** a pick kept from before 3.511.0: a file of the LLM folder was "local:<path>" */
function migrate(core, use) { const u = parseUse(use); try { return u.kind === "local" && path.dirname(u.arg) === core.llmPaths().dir ? "llm:" + path.basename(u.arg) : use; } catch { return use; } }
function options(core) { return optionsFrom(facts(core || require("./core"))); }
function labelOf(id) {
  const u = parseUse(id);
  if (u.kind === "auto") return "Auto";
  if (u.kind === "chat") return "the chat model";
  if (u.kind === "local" || u.kind === "llm") return path.basename(u.arg);
  try { const a = (require("./apis").list().apis || []).find((x) => x.id === u.arg); return a ? a.name : u.arg; } catch { return u.arg; }
}
/** a core whose config names this vision model as the captioner's (the Prompt dock's pick is left alone) */
function withModel(core, model) {
  const C = require("./captioner");
  let mmproj = "";
  try { const v = C.scan(core).find((x) => x.model === model); mmproj = v ? v.mmproj : ""; } catch { mmproj = ""; }
  const over = Object.create(core);
  over.getConfig = () => {
    const c = Object.assign({}, core.getConfig() || {});
    c.captioner = Object.assign({}, c.captioner || {}, { model, mmproj });
    return c;
  };
  return over;
}
/** one picture -> its caption text, by the captioner picked. file = {path, mimetype}; o = {prompt, max_tokens} */
async function describeWith(core, use, file, o) {
  const C = require("./captioner"), u = parseUse(use);
  const f = Object.assign({}, file, { prompt: (o || {}).prompt, max_tokens: (o || {}).max_tokens });
  let r;
  if (u.kind === "chat") r = await C.describe(core, [f], { only: "chat" });
  else if (u.kind === "llm") r = await require("./llmEyes").describe(core, u.arg, f, {});
  else if (u.kind === "local") r = await C.describe(withModel(core, u.arg), [f], { only: "local" });
  else if (u.kind === "api") {
    const t = require("./apis").targetById(u.arg, "vlm");
    if (!t) throw new Error("that API cannot be used for captions (no key, or no chat model) - Settings ▸ API");
    r = await C.describe(core, [f], { target: t });
  } else r = await C.describe(core, [f]);
  const t = String((Array.isArray(r) ? r[0] : r) || "").replace(/<think>[\s\S]*?(<\/think>|$)/gi, "").trim();
  if (!t || t === "(the vision model returned nothing for this picture)") throw new Error("the model wrote nothing for this picture");   // it became the caption
  return t;
}

module.exports = { parseUse, optionsFrom, options, labelOf, describeWith, withModel, migrate };
