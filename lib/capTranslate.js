// bitGen Studio — lib/capTranslate.js (3.22.0): the timeline's captions TRANSLATED by the app's own language model.
//
// Tim: "lets get started in your order" - docs/EDITOR-GAP.md Round 1, item 2: caption translation (local LLM),
// bilingual captions and an .srt per language.
//
//   LANGS                       the languages offered ([code, English name]) - any other code / name can be typed
//   nameOf(code)                "es" -> "Spanish" (a typed name is kept)
//   cleanCode(code)             a safe language code ("pt-BR", "zh-CN", "es") or ""
//   translate(texts, {to, from}) -> {texts, missing}   one batch (at most MAX lines) through lib/llmChat.complete (llama-
//                               server here, the external endpoint, or the GPU docker - whatever the prompt docker uses).
//                               The lines go numbered and come back numbered; one the model drops is asked again on
//                               its own, and still missing keeps the original words (counted in `missing`).
// The panel (ext/timelinedock/captions.js) sends the cues a batch at a time so it can show how far it is; the
// translations live on each cue (cue.tr = {code: text}) so they keep its times. routes/captions.js serves this.
"use strict";

const MAX = 40;
const LANGS = [["en", "English"], ["es", "Spanish"], ["fr", "French"], ["de", "German"], ["it", "Italian"], ["pt", "Portuguese"],
  ["pt-BR", "Brazilian Portuguese"], ["nl", "Dutch"], ["ru", "Russian"], ["uk", "Ukrainian"], ["pl", "Polish"], ["tr", "Turkish"],
  ["ar", "Arabic"], ["hi", "Hindi"], ["th", "Thai"], ["vi", "Vietnamese"], ["id", "Indonesian"], ["ms", "Malay"], ["tl", "Filipino"],
  ["ja", "Japanese"], ["ko", "Korean"], ["zh-CN", "Chinese (Simplified)"], ["zh-TW", "Chinese (Traditional)"], ["sv", "Swedish"],
  ["el", "Greek"], ["he", "Hebrew"]];

function cleanCode(code) {
  const c = String(code || "").trim().replace(/_/g, "-");
  return /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,4})?$/.test(c) ? c : "";
}
function nameOf(code) {
  const c = String(code || "").trim();
  const hit = LANGS.find((l) => l[0].toLowerCase() === c.toLowerCase());
  return hit ? hit[1] : c.replace(/[^\p{L} ()-]/gu, "").slice(0, 40);
}

let completeFn = null;
function setComplete(fn) { completeFn = fn; }
async function ask(messages) {
  const o = { messages, temperature: 0.2, max_tokens: 2400 };
  const r = completeFn ? await completeFn(o) : await require("./llmChat").complete(require("./core"), o);
  if (!r || !r.ok) {
    const e = new Error("the language model did not answer: " + ((r && r.error) || "no reply") + " - load one in the prompt docker (or Settings → LLM)");
    e.status = (r && r.status) || 502; throw e;
  }
  const strip = require("./llmChat").stripThinking;
  return String(strip ? strip(r.text || "") : (r.text || ""));
}

function system(to, from) {
  return "You translate video subtitles" + (from ? " from " + from : "") + " into " + to + ". "
    + "Each input line starts with its number. Answer with exactly the same numbers, one line each, in the same order, "
    + "each followed by the translation of that line only. Keep every line about as short as the original - it is a "
    + "subtitle on screen. Do not merge, split, explain or add notes; keep names as they are. Output only the numbered lines.";
}
/** "3. text" / "3) text" / "3: text" / "3 | text" -> {3: "text"} */
function parse(reply) {
  const out = {};
  String(reply || "").split(/\r?\n/).forEach((l) => {
    const m = /^\s*\**\s*(\d{1,3})\s*\**\s*[.):|\-–]\s*(.*?)\s*$/.exec(l);
    const t = m ? m[2].replace(/^\*+\s*/, "").replace(/^["“]|["”]$/g, "").trim() : "";
    if (t && !(m[1] in out)) out[m[1]] = t;
  });
  return out;
}

async function translate(texts, opts) {
  const o = opts || {};
  const to = nameOf(o.to);
  if (!to) { const e = new Error("which language to translate into?"); e.status = 400; throw e; }
  const from = o.from ? nameOf(o.from) : "";
  const src = (Array.isArray(texts) ? texts : []).slice(0, MAX).map((t) => String(t || "").replace(/\s*\n\s*/g, " / ").trim().slice(0, 400));
  if (!src.length) return { texts: [], missing: 0 };
  const sys = { role: "system", content: system(to, from) };
  const got = parse(await ask([sys, { role: "user", content: src.map((t, i) => (i + 1) + ". " + t).join("\n") }]));
  const out = src.map((t, i) => got[String(i + 1)]);
  // a line the model dropped (or merged): asked again on its own
  for (let i = 0; i < out.length; i++) {
    if (out[i] || !src[i]) continue;
    try { const one = parse(await ask([sys, { role: "user", content: "1. " + src[i] }]))["1"]; if (one) out[i] = one; } catch { /* keep the original */ }
  }
  let missing = 0;
  const res = out.map((t, i) => { if (t) return t.replace(/ \/ /g, "\n").slice(0, 400); if (src[i]) missing++; return src[i]; });
  return { texts: res, missing };
}

module.exports = { MAX, LANGS, cleanCode, nameOf, parse, translate, setComplete };
