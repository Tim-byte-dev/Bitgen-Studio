"use strict";
/**
 * ltx360.js — 🌐 360 VIDEO FROM TEXT (3.188.0): LTX 2.3 + a 360 panorama LoRA, its seam closed after.
 *
 * Tim: "yeh build it but make our own and try to fix the seam" (after 3.187.0's look at nomadoor's
 * LTX-2.3_360vr_distilled_3stage example). Our own way, on bitGen's LTX 2.3 style (Comfy-Org's template, lib/ltxOfficial
 * via ltx_worker.py) instead of that example's graph: the prompt docker's 🌐 360 switch (static/ltx360.js) on an LTX 2.3
 * style, Text or Image to video, sends pano360=1 to POST /api/ltx (routes/ltx.js) and this
 *   - puts the LoRA's trigger in front of the words ("A 360-degree panoramic video, …"),
 *   - makes the size 2:1 (the long side kept, 768 - 2048, multiples of 64 - LTX wants 32s; 2:1 halves stay whole),
 *   - asks ltx_worker.py for the LoRA (params.pano_lora: LTX2.3_360vr.safetensors at 0.6 - found in ComfyUI's loras by
 *     its name, else any *360*vr* LoRA; none = the job stops and says where to get it),
 *   - and marks the job (params.pano360 {seam: true, mode: "mono360"}): after the render scripts/pano360_seam.py closes
 *     the join (the repeated strip past 360° cross-faded onto the start, then a feathered band) and puts the spherical
 *     v1 box in (a 360 player / headset opens it as 360). Seam off = only the metadata.
 * The LoRA (civitai.com/models/2327337, "360 degree panoramic shot (LTX 2.3)" by Ragamuffin20, 643 MB) states NO licence
 * on its page - LICENCE below says so wherever it is offered. Its maker: no seamless join (hence the fixer), 0.6 - 1
 * works, 2:1.
 *   apply(p, {seam}) -> {notes} | {error}    the job params from lib/ltx.jobParams, changed in place
 *   size(w, h)  prompt(text)  MODES (t2v, i2v)
 */
const LORA = "LTX2.3_360vr.safetensors";
const LORA_WEIGHT = 0.6;
const LORA_RE = "360.?vr|360.?pano|panoram";          // any LoRA named like it (a renamed download)
const TRIGGER = "A 360-degree panoramic video";
const PAGE = "https://civitai.com/models/2327337/360-degree-panoramic-shot-ltx-23";
const LICENCE = "The 360 LoRA's page states no licence - treat it as personal use until its maker says more.";
const MODES = ["t2v", "i2v"];

/** 2:1 from the docker's size: the long side kept (768 - 2048), a multiple of 64 so the half is a multiple of 32 */
function size(w, h) {
  const L = Math.max(+w || 0, +h || 0) || 1536;
  const W = Math.max(768, Math.min(2048, Math.round(L / 64) * 64));
  return { width: W, height: W / 2 };
}
/** the trigger first (not twice) */
function prompt(text) {
  const t = String(text == null ? "" : text).trim();
  if (t.toLowerCase().startsWith(TRIGGER.toLowerCase())) return t;
  return t ? `${TRIGGER}, ${t.replace(/^[,.\s]+/, "")}` : TRIGGER + ".";
}
/** the LTX job params (lib/ltx.jobParams) made a 360 job */
function apply(p, o) {
  const q = o || {};
  if (!p || p.error) return { error: (p && p.error) || "no job" };
  if (p.ltx_family !== "ltx23") return { error: "🌐 360 needs an LTX 2.3 style (its 360 LoRA is made for LTX 2.3)" };
  if (!MODES.includes(p.ltx_mode)) return { error: `🌐 360 renders Text or Image to video - not ${p.ltx_label || p.ltx_mode}` };
  const sz = size(p.width, p.height);
  const notes = [];
  if (sz.width !== p.width || sz.height !== p.height) notes.push(`360: ${p.width}x${p.height} -> ${sz.width}x${sz.height} (2:1 equirectangular)`);
  p.width = sz.width; p.height = sz.height;
  p.prompt = prompt(p.prompt);
  p.pano_lora = { path: LORA, weight: LORA_WEIGHT, re: LORA_RE, page: PAGE };
  p.pano360 = { seam: q.seam !== false, mode: "mono360" };
  notes.push(`360: the 360 LoRA (${LORA} @ ${LORA_WEIGHT}), the seam ${p.pano360.seam ? "closed after the render" : "left as rendered"}, 360 metadata`);
  p.ltx_label = (p.ltx_label || "") + " · 🌐 360";
  return { notes };
}

module.exports = { LORA, LORA_WEIGHT, LORA_RE, TRIGGER, PAGE, LICENCE, MODES, size, prompt, apply };
