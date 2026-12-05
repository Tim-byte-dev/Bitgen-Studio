"use strict";
/**
 * pano360.js — 360° PANORAMAS FROM PICTURES (2.971.0): the image editor's Image ▸ 🌐 360 Panorama.
 *
 * Tim: "can we add this to image-editor to create 360 panaromic images for mmh3.
 * https://github.com/nomadoor/ComfyUI-Panorama-Stickers?"
 *
 * The node pack's way, without the node pack: the editor (ext/imageeditdock/pcpano.js) projects your pictures onto a
 * 2:1 equirectangular canvas where you place them and paints the rest PURE GREEN; Qwen Image 2.1 with nomadoor's 360
 * panorama outpaint LoRA fills the green into a seamless 360° picture (comfy_workflows/img_qwen21_pano360.json - the
 * pack's own example graph with its Panorama Studio node replaced by that canvas). The result is a world for 🥽 VR World
 * (a MiniMax H3 performer inside it) or any 360 viewer.
 *
 *   TRIGGER     the LoRA's trigger sentence - every prompt starts with it, the description follows
 *   LORA        qwen_image_2_1_360_panorama_outpaint_lora_v0_1.safetensors at 0.8 (its card), the model catalogue's
 *               qwen21_pano360 (the models check offers the download) - Qwen Research License: non-commercial, like
 *               Qwen Image 2.1 itself
 *   SIZES       2048 x 1024 (the card's) and 1408 x 704 (trained at 1408 x 704 / 1088 x 544 - faster)
 *   SEAM        the seam pass: the panorama turned half way round (the left / right join in the middle) with a green
 *               strip over the join - the same model fills it (the pack's Panorama Seam Prep idea); pcpano.js turns it back
 *   pickStyle   the Qwen Image 2.1 edit style (its models), the LoRA added to its LoRAs for this job
 *   jobParams   one mode "image" job: the graph, the green canvas as its picture, 25 steps, cfg 1
 *
 * 3.187.0 (Tim: "go with your suggestion" - a commercial-safe engine from the same author): ENGINES - "qwen" (the above,
 * the default) or "klein4b": FLUX.2 [klein] 4B BASE + nomadoor's flux-2-klein-4B-360-erp-outpaint-lora_V1 at 0.9
 * (huggingface.co/nomadoor/flux-2-klein-4B-360-erp-outpaint-lora - its own graph, comfy_workflows/img_klein4b_pano360.json:
 * the canvas VAE-encoded as latent + reference, 20 steps, cfg 5, euler / simple). Both Apache-2.0: commercial use is fine.
 * It needs no saved style (KLEIN_STYLE is built here - the graph's own loaders); its files are the catalogue's
 * klein4b_base + klein4b_pano360 + nf2_te (qwen_3_4b) + flux2_vae (FILES - the models check before a run). The card:
 * the base model, not a distilled one; mostly real scenery; the seam may still need the seam pass; 2K may want an upscale.
 *   engine(id)  the engine (qwen when unknown)   prompt(desc, engine)   jobParams(style, {engine, …}) - style ignored for klein4b
 */
const TRIGGER = "Fill the green areas to complete a seamless 360° equirectangular panorama.";
const LORA = "qwen_image_2_1_360_panorama_outpaint_lora_v0_1.safetensors";
const LORA_WEIGHT = 0.8;
const WORKFLOW = "comfy_workflows/img_qwen21_pano360.json";
const STYLE_NAME = "Qwen Image 2.1 edit";
const SIZES = [
  { id: "2048", width: 2048, height: 1024, label: "2048 × 1024 - the best (the LoRA's own size)" },
  { id: "1408", width: 1408, height: 704, label: "1408 × 704 - faster" },
];
const MAX_DESC = 1200;
const SEAM_STRIP = 1 / 12;            // the seam pass's green strip: a twelfth of the width, over the join

// 3.187.0: the FLUX.2 Klein 4B engine
const K_TRIGGER = "Fill the green spaces according to the image. Outpaint as a seamless 360 equirectangular panorama (2:1). Keep the horizon level. Match left and right edges.";
const K_LORA = "flux-2-klein-4B-360-erp-outpaint-lora_V1.safetensors";
const K_WORKFLOW = "comfy_workflows/img_klein4b_pano360.json";
const K_NEGATIVE = "text, worst quality, blurry, ugly";
const KLEIN_STYLE = { id: "pano360_klein4b", name: "FLUX.2 Klein 4B base", kind: "image", engine: "comfy", workflow: K_WORKFLOW,
  model: "", vae: "", te: [], loras: [{ path: K_LORA, weight: 0.9 }], steps: 20, cfg: 5, sampler: "euler", scheduler: "simple", negative: K_NEGATIVE };
const ENGINES = [
  { id: "qwen", label: "Qwen Image 2.1 - non-commercial", trigger: TRIGGER, lora: LORA, lora_weight: LORA_WEIGHT, commercial: false,
    licence: "Qwen Image 2.1 with nomadoor's 360 panorama outpaint LoRA (v0.1) - the Qwen Research License." },
  { id: "klein4b", label: "FLUX.2 Klein 4B - commercial use OK", trigger: K_TRIGGER, lora: K_LORA, lora_weight: 0.9, commercial: true,
    licence: "FLUX.2 [klein] 4B base with nomadoor's 360 ERP outpaint LoRA (V1) - both Apache-2.0: commercial use is fine. Its first run downloads the 4B base model (7.8 GB) if it is not there.",
    files: [{ name: "flux-2-klein-base-4b.safetensors", cat: "diffusion_models" }, { name: K_LORA, cat: "loras" },
            { name: "qwen_3_4b.safetensors", cat: "text_encoders" }, { name: "flux2-vae.safetensors", cat: "vae" }] },
];
function engine(id) { return ENGINES.find((e) => e.id === String(id || "")) || ENGINES[0]; }

/** the description, tidied: no trigger twice, one line, at most MAX_DESC characters */
function cleanDesc(d, eng) {
  const T = engine(eng).trigger;
  let s = String(d == null ? "" : d).replace(/\s+/g, " ").trim();
  for (const t of [T, TRIGGER, K_TRIGGER]) if (s.toLowerCase().startsWith(t.toLowerCase())) { s = s.slice(t.length).trim(); break; }
  return s.slice(0, MAX_DESC);
}
/** the prompt: the engine's trigger, then the description (where it is, what is round it, where the light comes from) */
function prompt(desc, eng) { const T = engine(eng).trigger, d = cleanDesc(desc, eng); return d ? T + " " + d : T; }
function size(id) { return SIZES.find((s) => s.id === String(id)) || SIZES[0]; }
/** the Qwen Image 2.1 edit style among `list` (by name, else a Qwen 2.1 edit graph with no LoRA of its own) */
function pickStyle(list) {
  const all = Array.isArray(list) ? list : [];
  return all.find((s) => s && s.name === STYLE_NAME && s.kind !== "video")
    || all.find((s) => s && /img_qwen21_edit\.json$/.test(String(s.workflow || "")) && !(s.loras || []).length)
    || null;
}
/** the style for this job: the edit style's models + the panorama LoRA (no other LoRA - Turbo8 would fight it) */
function withLora(style) {
  if (!style) return null;
  return Object.assign({}, style, { loras: [{ path: LORA, weight: LORA_WEIGHT }], steps: 25, cfg: 1, workflow: WORKFLOW });
}
/** one image job's parameters (core.makeJob) */
function jobParams(style, o) {
  const q = o || {}, s = size(q.size), k = engine(q.engine).id === "klein4b";
  const st = k ? Object.assign({}, KLEIN_STYLE) : withLora(style);
  return {
    mode: "image", prompt: prompt(q.desc, k ? "klein4b" : "qwen"), style: st, style_id: k ? undefined : style.id,
    style_name: "🌐 360 panorama (" + st.name + " + the 360 outpaint LoRA)", pano360_engine: k ? "klein4b" : "qwen",
    ...(k ? { negative: K_NEGATIVE } : {}),
    width: s.width, height: s.height, batch: 1, workflow: k ? K_WORKFLOW : WORKFLOW, images: [q.file],
    workflow_note: q.seam ? "360 panorama - the seam pass (the join in the middle, filled)" : "360 panorama - the green filled into a seamless 360° picture",
    no_assets: true, pano360: q.seam ? "seam" : "make",
  };
}

module.exports = { TRIGGER, LORA, LORA_WEIGHT, WORKFLOW, STYLE_NAME, SIZES, SEAM_STRIP, MAX_DESC, cleanDesc, prompt, size, pickStyle, withLora, jobParams,
  K_TRIGGER, K_LORA, K_WORKFLOW, K_NEGATIVE, KLEIN_STYLE, ENGINES, engine };
