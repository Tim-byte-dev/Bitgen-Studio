"use strict";
/**
 * bitGen Studio — lib/plateAddon.js (3.189.0): the add-on "🧽 AI plate LoRA (LTX)" - Lightricks' in-outpainting
 * IC-LoRA that 🩹 Remove's AI plate Way needs (lib/plateFill.js), from Hugging Face straight into ComfyUI's loras
 * folder under its own name (the model catalog's ltx_inout). 3.190.0: one lib/hfLoraAddon.make (the Repaint and
 * Fluid FX LoRAs are the same kind of add-on).
 *
 * Tim (verbatim): "can we add lora to addons? and automate it's dl and rename in the right folder".
 * find(scan) / status() / install(log, deps) / remove(log, deps) - deps for tests (scripts/test-3189.js).
 */
const X = require("./plateFill");

module.exports = require("./hfLoraAddon").make({ catalogId: X.CATALOG_ID, lora: X.LORA, loraRe: X.LORA_RE,
  label: "the AI plate LoRA", use: "🩹 Remove ▸ Way ▸ 🧽 AI plate", licence: X.LICENCE });
