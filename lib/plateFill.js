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

/* ---- 3.190.0 (Tim: "please add these * Paint or relight carried through a clip ... * The fluid-effects LoRA add-on")
 * 🎨 Repaint through the shot (scripts/plate_carry.py - LTX Ripple, Tim's workflow) and 🌊 Fluid FX
 * (scripts/fluid_make.py - AInVFX's ainvfx-fluid) */
const RIPPLE_LORA = "LTX25_Ripple_v11.safetensors";
const FLUID_LORA = "ainvfx-fluid.safetensors";
const RIPPLE_PROMPT = "Use the reference video for motion, timing, camera movement, composition, and unchanged scene content, "
  + "while consistently propagating the visual edit established in the first frame throughout the video.";
const num = (v, d, lo, hi) => { const k = Number(v); return Number.isFinite(k) ? Math.max(lo, Math.min(hi, k)) : d; };
const words = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n);
const seedOf = (v) => (Number.isFinite(+v) && +v >= 0 ? Math.floor(+v) % 2147483648 : -1);

/** the repaint request made safe: {prompt (Ripple's own sentence + what changed), short, seed, strength, steps, where} */
function cleanCarry(o) {
  const x = o || {};
  const d = words(x.prompt, 400);
  return { prompt: RIPPLE_PROMPT + (d ? " " + d : ""), short: SHORTS.includes(Math.round(+x.short)) ? Math.round(+x.short) : SHORTS[0],
    seed: seedOf(x.seed), strength: Math.round(num(x.strength, 1.35, 0.5, 2) * 100) / 100, steps: Math.round(num(x.steps, 8, 4, 20)),
    where: x.where === "cut" ? "cut" : "frame" };
}

/** ainvfx-fluid: the model card's sizes, 2 .. 5 s, its colours */
const FLUID_SIZES = [[960, 512], [1024, 576], [576, 1024], [512, 512], [1920, 1088]];
const FLUID_FRAMES = [49, 73, 97, 121];
const FLUID_KINDS = [
  ["smoke plume", "light grey"], ["white steam", "white"], ["heavy dark smoke", "dark grey"], ["fire, flames", "orange + yellow"],
  ["explosion, fireball", "orange + yellow"], ["water splash", "light blue + white"], ["dust cloud", "light grey"],
  ["fog bank", "white"], ["clouds", "white"],
];
/** a keyframe's frame on the model's grid (scripts/plate_graph.fluid_key_frame) */
function fluidKeyFrame(where, n) {
  const N = Math.floor(+n);
  if (where === "start") return 0;
  if (where === "end") return N - 1;
  const t = where === "middle" ? (N - 1) / 2 : +where;
  return 1 + 8 * Math.max(0, Math.min(Math.floor((N - 2) / 8), Math.round((t - 1) / 8)));
}
function cleanFluid(o) {
  const x = o || {};
  const sz = FLUID_SIZES.find((s) => s[0] === Math.round(+x.width) && s[1] === Math.round(+x.height)) || FLUID_SIZES[0];
  const frames = FLUID_FRAMES.includes(Math.round(+x.frames)) ? Math.round(+x.frames) : 121;
  const seen = new Set();
  const keys = (Array.isArray(x.keys) ? x.keys : []).map((k) => ({ name: String((k && k.name) || "").split(/[\\/]/).pop().slice(0, 200),
    frame: fluidKeyFrame(["start", "middle", "end"].includes(k && k.at) ? k.at : +(k && k.frame) || 0, frames) }))
    .filter((k) => k.name && /\.(png|jpe?g|webp)$/i.test(k.name) && !seen.has(k.frame) && seen.add(k.frame));
  return { width: sz[0], height: sz[1], frames, keys, prompt: words(x.prompt, 400) || "smoke plume", seed: seedOf(x.seed) };
}

module.exports = { LORA, LORA_RE, CATALOG_ID, SHORTS, PROMPT, LICENCE, clean,
  RIPPLE_LORA, FLUID_LORA, RIPPLE_PROMPT, cleanCarry, FLUID_SIZES, FLUID_FRAMES, FLUID_KINDS, fluidKeyFrame, cleanFluid };
