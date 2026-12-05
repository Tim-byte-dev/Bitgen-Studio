"use strict";
/**
 * bitGen Studio — lib/plateFill.js (3.189.0): 🧽 AI PLATE - the timeline 🩹 Remove's Way "ltx".
 *
 * Tim (verbatim): "can we add lora to addons? and automate it's dl and rename in the right folder..and
 * https://github.com/AInVFX/ainvfx-paintaplate" -> "go with your suggestions".
 *
 * Paint-a-Plate's clean pass made our own: the hole bitGen already tracks through the shot (🧍 the cut-out / ✒ the
 * masks), the frame you ✎ painted clean (optional), LTX 2.5 with Lightricks' in-outpainting IC-LoRA in ComfyUI
 * painting what is behind it for 5 s at a time (scripts/plate_fill.py, scripts/plate_graph.py), the rest of the
 * frame and the sound as they were. Started by lib/sceneTools.fill (method "ltx"); the LoRA is the add-on
 * "🧽 AI plate LoRA" (lib/plateAddon.js).
 *
 * clean(o) -> {prompt, short, seed, strength}: what the panel may send, made safe (pure - scripts/test-3189.js).
 */
const LORA = "ltx-2.3-22b-ic-lora-in-outpainting-0.9.safetensors";
const LORA_RE = "in.?outpaint";
const CATALOG_ID = "ltx_inout";
const SHORTS = [544, 704, 768];
const PROMPT = "a clean plate of the same shot: the background continues naturally where the object was, same light, same camera move";
const LICENCE = "Lightricks' LTX-2 Community License (free for people and companies under US$10 M a year)";

function clean(o) {
  const x = o || {};
  const n = (v, d, lo, hi) => { const k = Number(v); return Number.isFinite(k) ? Math.max(lo, Math.min(hi, k)) : d; };
  const short = SHORTS.includes(Math.round(+x.short)) ? Math.round(+x.short) : SHORTS[0];
  const prompt = String(x.prompt == null ? "" : x.prompt).replace(/\s+/g, " ").trim().slice(0, 600) || PROMPT;
  const seed = Number.isFinite(+x.seed) && +x.seed >= 0 ? Math.floor(+x.seed) % 2147483648 : -1;
  return { prompt, short, seed, strength: Math.round(n(x.strength, 0.7, 0.3, 1) * 100) / 100 };
}

module.exports = { LORA, LORA_RE, CATALOG_ID, SHORTS, PROMPT, LICENCE, clean };
