// bitGen Studio - ITS OWN COMFYUI NODES (3.541.0). Tim: "yes but build our own custom nodes under bitgen studio".
//
// comfy_nodes/ComfyUI-bitGen-Studio is part of bitGen (MIT). It is copied into the user's ComfyUI each time bitGen starts it
// (lib/comfy.js start) and again whenever bitGen's copy is the newer one; ComfyUI reads its nodes when it starts.
//   PACK                      the folder in the app and its name in custom_nodes
//   put(customNodes, log)     -> {ok, updated, skipped, error}; never throws
"use strict";
const fs = require("fs");
const path = require("path");

const PACK = { id: "bitgen", folder: "ComfyUI-bitGen-Studio", bundled: "comfy_nodes/ComfyUI-bitGen-Studio" };

function put(customNodes, log, base) {
  const say = log || (() => {});
  try {
    if (!customNodes || !fs.existsSync(customNodes)) return { ok: false, error: "no custom_nodes folder" };
    if (fs.existsSync(path.join(customNodes, PACK.folder + ".disabled"))) return { ok: true, skipped: true, off: true };   // switched off by the user
    const r = require("./setupPacks").syncBundled(PACK, customNodes, { base });
    if (!r.ok) say(`[comfy] bitGen's own nodes could not be put into ComfyUI: ${r.error}`);
    else if (!r.skipped) say(`[comfy] bitGen's own nodes ${r.updated ? "updated" : "put into ComfyUI"} (${PACK.folder})`);
    return r;
  } catch (e) { say(`[comfy] bitGen's own nodes could not be put into ComfyUI: ${e.message || e}`); return { ok: false, error: String(e.message || e) }; }
}
module.exports = { PACK, put };
