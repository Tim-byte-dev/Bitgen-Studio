// bitGen Studio — lib/characterOverride.js (3.455.1): WHO DECIDES a character's shot when Basic Settings' ☑ Override is on.
//
// Tim (18 Dec): "overide should drop the characters own loras but only if use lora in basic settings is checked. If use model is checked use
// the overide model if not use the characters model. overide without loras and models can still change steps, duration, size, aspect ratio,
// cfg, sampler, scheduler and text encoder"
//   Override off                     the character's own model settings (style / checkpoint / CFG / steps) and its 🧬 LoRAs, as before
//   Override on + ☑ Use model        Basic Settings' model (the character's style / checkpoint left out)
//   Override on + ☐ Use model        the character's own style / checkpoint - its CFG / steps NOT (Basic Settings' win)
//   Override on + ☑ Use temp LoRAs   Basic Settings' LoRAs - the character's own 🧬 LoRAs dropped
//   Override on + ☐ Use temp LoRAs   the character's own 🧬 LoRAs ride
//   Override on, always              Basic Settings' steps, length, size, aspect, CFG, sampler, scheduler, text encoder
// The ticks are lib/basicUse.js (config.basic_use: image_model / image_loras / video_model / video_loras - on unless unticked).
"use strict";

/** (pure) -> {theirModel, theirTuning, theirLoras, note} for a shot of `kind` ("image" | "video") */
function decide(override, use, kind) {
  const k = kind === "image" ? "image" : "video", u = use || {};
  const useModel = u[k + "_model"] !== false, useLoras = u[k + "_loras"] !== false;
  if (!override) return { theirModel: true, theirTuning: true, theirLoras: true, note: "" };
  const parts = [useModel ? "Basic Settings' model" : "their own model (Use model is off)", useLoras ? "Basic Settings' LoRAs, not theirs" : "their own LoRAs (Use temporary LoRAs is off)"];
  return { theirModel: !useModel, theirTuning: false, theirLoras: !useLoras, note: "🎨 Override is on - " + parts.join(", ") + "; Basic Settings' steps / CFG / size / sampler" };
}
/** the server's view: the override flag + the saved ticks */
function now(override, kind) { let u = {}; try { u = require("./basicUse").get(); } catch (e) { u = {}; } return decide(!!override, u, kind); }
module.exports = { decide, now };
