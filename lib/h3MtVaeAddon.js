"use strict";
/**
 * bitGen Studio — lib/h3MtVaeAddon.js (3.248.0): the add-on "🎞 H3 multi-pass VAE" - lovartai/H3-VAE-MT, MiniMax H3's video VAE with
 * only its decoder fine-tuned so a clip that goes through H3 again and again (a swap, a swap of the result, an extend …) loses less
 * each round. Tim: "https://huggingface.co/lovartai/H3-VAE-MT would this be worthwhile?" -> "yeh, maybe just put it in the addons list".
 *   install  ComfyUI's own python runs scripts/h3_mt_vae.py: the Diffusers vae/ downloaded (HF token from Settings ▸ Models), every
 *            tensor matched onto the installed minimax_h3_video_vae_fp16.safetensors by its values, written next to it as
 *            minimax_h3_video_vae_mt_fp16.safetensors; then config engine.comfy.h3_mt_vae = true - every H3 render's video VAE
 *            loader uses it (scripts/comfy_client.py h3_mt_vae, in clear_before_gen). The audio VAE stays the original.
 *   remove   the file deleted, the switch off - H3 decodes with the original again.
 * deps for tests (scripts/test-h3mtvae324800.js): place, run, exists, unlink, setFlag.
 */
const fs = require("fs");
const path = require("path");

const OUT = "minimax_h3_video_vae_mt_fp16.safetensors", ORIG = "minimax_h3_video_vae_fp16.safetensors";
const LICENCE = "MiniMax H3 Community License (the same as MiniMax H3 itself) - lovartai/H3-VAE-MT on Hugging Face";
const place = () => require("./aiFillAddon").place();
const fileOf = (pl) => (pl && pl.models ? path.join(pl.models, "vae", OUT) : "");

function setFlag(on) {
  const core = require("./core"), c = core.getConfig() || {};
  c.engine = c.engine || {}; c.engine.comfy = c.engine.comfy || {};
  if (!!c.engine.comfy.h3_mt_vae === !!on) return;
  c.engine.comfy.h3_mt_vae = !!on; core.setConfig(c);
}
function status(deps) {
  const d = deps || {}, pl = d.place || place(), f = fileOf(pl), ex = d.exists || fs.existsSync;
  const there = !!f && ex(f);
  return { installed: there, note: there ? `ready: ${OUT} in ComfyUI's models/vae - every MiniMax H3 render decodes its video with it (the audio VAE stays the original). Remove it to go back. ${LICENCE}` : "not installed" };
}
/** ComfyUI's python runs the converter; its lines go to the log */
function runPy(py, args, env, log) {
  return new Promise((resolve) => {
    const cp = require("child_process").spawn(py, args, { env: Object.assign({}, process.env, env), windowsHide: true });
    let tail = "";
    const line = (b) => String(b).split(/\r?\n/).forEach((l) => { if (l.trim()) { tail = l; log(l, false); } });
    cp.stdout.on("data", line); cp.stderr.on("data", line);
    cp.on("error", (e) => resolve({ code: -1, tail: e.message }));
    cp.on("close", (code) => resolve({ code, tail }));
  });
}
async function install(log, deps) {
  const d = deps || {}, pl = d.place || place(), ex = d.exists || fs.existsSync;
  if (!pl.models || !pl.python) return { ok: false, error: "set ComfyUI's folder first (Settings ▸ ComfyUI) - the VAE goes into its models/vae and its python converts it" };
  if (!ex(path.join(pl.models, "vae", ORIG))) return { ok: false, error: `${ORIG} is not in ComfyUI's models/vae - install MiniMax H3 first (Model catalog ▸ MiniMax H3 video VAE)` };
  if (ex(fileOf(pl)) && !d.again) { (d.setFlag || setFlag)(true); log(`[ok] already there: ${OUT} - switched on`, false); return { ok: true }; }
  const core = require("./core"), token = ((core.getConfig() || {}).hf || {}).token || "";
  log("[..] lovartai/H3-VAE-MT - the video VAE only (several GB; the repo is 11 GB with its audio VAE, which bitGen does not use)", false);
  const r = await (d.run || runPy)(pl.python, [path.join(core.BASE, "scripts", "h3_mt_vae.py"), "--models", pl.models], token ? { HF_TOKEN: token } : {}, log);
  if (r.code !== 0 || !ex(fileOf(pl))) return { ok: false, error: (r.tail || "the conversion failed").replace(/^\[error\]\s*/, "") };
  (d.setFlag || setFlag)(true);
  log(`[ok] every MiniMax H3 render now decodes its video with ${OUT} (Remove the add-on to go back)`, false);
  log(`[ok] ${LICENCE}`, false);
  return { ok: true };
}
async function remove(log, deps) {
  const d = deps || {}, pl = d.place || place(), f = fileOf(pl), ex = d.exists || fs.existsSync;
  (d.setFlag || setFlag)(false);
  if (!f || !ex(f)) { log("[ok] the H3 multi-pass VAE is not there - H3 uses the original VAE", false); return { ok: true }; }
  try { (d.unlink || fs.unlinkSync)(f); log(`[ok] deleted ${f} - H3 uses the original VAE again`, false); }
  catch (e) { return { ok: false, error: `could not delete ${f}: ${e.message}` }; }
  return { ok: true };
}
module.exports = { OUT, ORIG, LICENCE, status, install, remove, setFlag };
