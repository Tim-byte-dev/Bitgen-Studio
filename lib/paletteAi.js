// lib/paletteAi.js — ✨ PALETTES FROM WORDS (3.118.0) for Recolor Artwork (ext/imageeditdock/pcrecolor.js).
// Tim (verbatim): "then move on to next" - docs/ILLUSTRATOR-GAP.md Round E item 4: Recolor Artwork + palettes from words,
// written by the LOCAL LLM (lib/llmChat - like lib/docAi.js), offline.
//   wordsToPalettes({words, n, count}) -> {palettes: [{name, colors: ["#rrggbb" × n]}]}   n = 2..12 colours each,
//                                         count = 1..6 palettes; the LLM answers with ONE JSON object, cleaned here
//   llmReady() -> {installed}             is there an LLM to ask (a .gguf in the LLM folder with the engine, an external
//                                         server, or the GPU docker's remote one) - the page's ⬇ Download / Cancel box asks it
// Pure (Node: scripts/test-ie311800.js): cleanHex, cleanPalettes, prompt.
"use strict";
const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });
const clip = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
let completeFn = null;
function setComplete(fn) { completeFn = fn; }
async function call(o) { return completeFn ? completeFn(o) : require("./llmChat").complete(require("./core"), o); }
const NAMED = { black: "#000000", white: "#ffffff", red: "#ff0000", green: "#008000", blue: "#0000ff", yellow: "#ffff00", orange: "#ffa500", purple: "#800080", pink: "#ffc0cb", brown: "#a52a2a", grey: "#808080", gray: "#808080", navy: "#000080", teal: "#008080", gold: "#ffd700" };
/** a colour as the LLM may write it -> "#rrggbb" or null */
function cleanHex(c) {
  const s = String(c == null ? "" : c).trim().toLowerCase();
  let m = /^#?([0-9a-f]{6})$/.exec(s); if (m) return "#" + m[1];
  m = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(s); if (m) return "#" + m[1] + m[1] + m[2] + m[2] + m[3] + m[3];
  m = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/.exec(s);
  if (m) return "#" + [m[1], m[2], m[3]].map((v) => Math.max(0, Math.min(255, +v)).toString(16).padStart(2, "0")).join("");
  return NAMED[s] || null;
}
/** the LLM's answer (parsed) -> up to `count` palettes of exactly n distinct colours (shorter ones dropped, longer cut) */
function cleanPalettes(o, n, count) {
  const list = Array.isArray(o) ? o : o && Array.isArray(o.palettes) ? o.palettes : [];
  const out = [];
  for (const p of list) {
    const cols = (Array.isArray(p) ? p : p && Array.isArray(p.colors || p.colours) ? p.colors || p.colours : []).map((c) => cleanHex(c && typeof c === "object" ? c.hex || c.color : c)).filter(Boolean);
    const uniq = cols.filter((c, i) => cols.indexOf(c) === i);
    if (uniq.length < Math.min(n, 2)) continue;
    out.push({ name: clip((p && p.name) || "Palette " + (out.length + 1), 60), colors: uniq.slice(0, n) });
    if (out.length >= count) break;
  }
  return out;
}
const SYSTEM = `You are a colour designer. From a description, make colour palettes for artwork.
Answer with ONE JSON object and nothing else:
{"palettes": [{"name": "a short name", "colors": ["#rrggbb", "#rrggbb", ...]}]}
Every colour is a 6-digit hex code. Order each palette's colours from the darkest to the lightest.
Make the palettes different from each other (mood, contrast, temperature) but all true to the description.`;
function prompt(words, n, count) { return `Make ${count} palettes of exactly ${n} colours each for: ${words}`; }
async function wordsToPalettes(o) {
  const a = o || {}, words = clip(a.words, 400);
  if (!words) throw bad("say what the colours should feel like (\"sunset over the sea\", \"a calm forest morning\")");
  const n = Math.max(2, Math.min(12, Math.round(+a.n || 5))), count = Math.max(1, Math.min(6, Math.round(+a.count || 4)));
  const r = await call({ messages: [{ role: "system", content: SYSTEM }, { role: "user", content: prompt(words, n, count) }], temperature: 0.8, max_tokens: 1500 });
  if (!r || !r.ok) throw bad("the LLM did not answer" + (r && r.error ? ": " + r.error : ""), 502);
  const plan = require("./slideAi").parsePlan(r.text);
  const palettes = cleanPalettes(plan, n, count);
  if (!palettes.length) throw bad("the LLM's answer had no palettes in it - try again", 502);
  return { palettes };
}
/** is there an LLM to ask? (a model + the engine here, or an external / remote one) */
function llmReady() {
  const core = require("./core"), fs = require("fs");
  try {
    const cfg = core.getConfig();
    if (cfg && cfg.llm && cfg.llm.external_url) return { installed: true, how: "external" };
    try { if (require("./gpuSplit").llmRoute("llm") === "remote") return { installed: true, how: "remote" }; } catch (e) { /* no GPU docker */ }
    const { dir, exe } = core.llmPaths();
    let files = []; try { files = fs.readdirSync(dir).filter((f) => f.toLowerCase().endsWith(".gguf")); } catch (e) { /* no folder yet */ }
    return { installed: files.length > 0 && fs.existsSync(exe), models: files.length, engine: fs.existsSync(exe) };
  } catch (e) { return { installed: true, how: "unknown" }; }   // cannot tell = let the page ask (the error says what is wrong)
}
module.exports = { cleanHex, cleanPalettes, prompt, wordsToPalettes, llmReady, setComplete, SYSTEM };
