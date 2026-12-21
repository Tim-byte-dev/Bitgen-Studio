// bitGen Studio — lib/characterLoraFace.js (3.498.0): A CHARACTER LORA IN PLACE OF THEIR FACE / BODY PICTURES.
// Tim (22 Dec): "add a character lora input to character editor-models/loras, if a lora is chosen then there will be no need to use reference
// pictures for the character face or body". The character editor ▸ 🧬 Model & LoRAs ▸ 🎨 Their model ▸ 👤 Character LoRA (model.json
// char_lora / char_lora_weight / char_lora_trigger / char_lora_no_refs - lib/characterModel.js). It rides EVERY shot of theirs (their own -
// lib/characterLoras.js ofShot adds it with its trigger word), and while it rides their face and body pictures are not sent (images 1 / 2 -
// lib/characterSelfie.js refsFor) - their clothes, the place, their things and yours still are. It does NOT replace them when:
//   · "No face / body pictures" is unticked
//   · Basic Settings' Override + ☑ Use temporary LoRAs leaves the character's LoRAs out (lib/characterOverride.js)
//   · the LoRA is of another model family than the style the shot renders with (a FLUX.2 Klein LoRA on a MiniMax H3 video - it would
//     not ride: lib/characterLoras.js fitting), so the pictures carry who they are as before
//   · (a reference-model video with no other picture keeps their face - ref2va takes at least one)
// Pure: decide(o) · strip(prompt). Live: forShot(name, kind, styleId, override, project). Tests: scripts/test-charlora498.js.
"use strict";

/** o = {model (characterModel.clean), kind, style (a style object | null), theirLoras (bool), fits (bool | null = unknown family)} ->
 *  {on, path, why} (pure) */
function decide(o) {
  const x = o || {}, m = x.model || {};
  if (!m.char_lora) return { on: false, path: "", why: "" };
  const path = m.char_lora;
  if (m.char_lora_no_refs === false) return { on: false, path, why: "their LoRA rides with their pictures (\"no face / body pictures\" is off)" };
  if (x.theirLoras === false) return { on: false, path, why: "Basic Settings' Override leaves their LoRA out - their pictures are used" };
  if (x.fits === false) return { on: false, path, why: "their LoRA is not of this " + (x.kind === "video" ? "video" : "picture") + " model's family - their pictures are used" };
  return { on: true, path, why: "their LoRA is who they are - no face / body pictures" };
}
/** the "(her face, body, hair and head exactly as in the reference pictures)" of lib/characterSelfie.js sameLine out of a prompt (pure) */
function strip(prompt) {
  return String(prompt || "").replace(/\s*\((?:her|his|their) face, body, hair and head exactly as in the reference pictures\)/g, "");
}

/* ---------------- live */
function forShot(name, kind, styleId, override, project) {
  const k = kind === "video" ? "video" : "image";
  let model = null;
  try { const CM = require("./characterModel"); model = CM.read(CM.dirOf(name, project).dir); } catch { model = null; }
  if (!model || !model.char_lora) return { on: false, path: "", why: "" };
  let theirLoras = true;
  try { theirLoras = require("./characterOverride").now(!!override, k).theirLoras !== false; } catch { theirLoras = true; }
  let fits = null;
  try {
    const st = styleId ? require("./characterModel").styleOf(styleId, k) : null;
    if (st) fits = require("./characterLoras").fitting([{ path: model.char_lora, weight: model.char_lora_weight }], st, k).loras.length > 0;
  } catch { fits = null; }
  return decide({ model, kind: k, theirLoras, fits });
}
/** their character LoRA as a lib/characterLoras.js entry (their own - it always rides) - null when none */
function entryOf(model) {
  const m = model || {};
  if (!m.char_lora) return null;
  return { id: "char_lora", for: "self", item: "", path: m.char_lora, weight: m.char_lora_weight === "" || m.char_lora_weight == null ? 0.9 : m.char_lora_weight, kind: "both", trigger: m.char_lora_trigger || "", keywords: [], cat: "" };
}

module.exports = { decide, strip, forShot, entryOf };
