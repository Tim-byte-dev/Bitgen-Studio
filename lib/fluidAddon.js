"use strict";
/**
 * bitGen Studio — lib/fluidAddon.js (3.190.0): the add-on "🌊 Fluid FX LoRA (ainvfx-fluid)" - AInVFX's fluid IC-LoRA for
 * LTX 2.5 (the model catalog's ainvfx_fluid: huggingface.co/AInVFX/ainvfx-fluid, ltx-2.5/ainvfx-fluid.safetensors)
 * straight into ComfyUI's loras folder as ainvfx-fluid.safetensors (lib/hfLoraAddon.make). 🌊 Fluid FX uses it.
 * Tim (verbatim): "please add these ... * The fluid-effects LoRA add-on."
 */
const X = require("./plateFill");

module.exports = require("./hfLoraAddon").make({ catalogId: "ainvfx_fluid", lora: X.FLUID_LORA, loraRe: "ainvfx.?fluid",
  label: "the ainvfx-fluid LoRA", use: "🌊 Fluid FX (the timeline)", licence: X.LICENCE });
