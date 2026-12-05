"use strict";
/**
 * bitGen Studio — lib/repaintAddon.js (3.190.0): the add-on "🎨 Repaint LoRA (LTX Ripple)" - WepeNerd's LTX Ripple
 * IC-LoRA (the model catalog's ltx_ripple) that 🎨 Repaint through the shot (and the swap dialog's LTX Ripple engine)
 * needs, from Hugging Face straight into ComfyUI's loras folder (lib/hfLoraAddon.make).
 * Tim (verbatim): "please add these * Paint or relight carried through a clip ...".
 */
const X = require("./plateFill");

module.exports = require("./hfLoraAddon").make({ catalogId: "ltx_ripple", lora: X.RIPPLE_LORA, loraRe: "ripple",
  label: "the LTX Ripple LoRA", use: "🎨 Repaint through the shot (and the swap dialog's LTX Ripple)", licence: X.LICENCE });
