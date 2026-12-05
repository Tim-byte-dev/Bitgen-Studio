"use strict";
/**
 * bitGen Studio — lib/plateAddon.js (3.189.0): the add-on "🧽 AI plate LoRA (LTX)" - Lightricks' in-outpainting
 * IC-LoRA that 🩹 Remove's AI plate Way needs (lib/plateFill.js), from Hugging Face straight into ComfyUI's loras
 * folder under its own name (the model catalog's ltx_inout - lib/setupModels.download, the HF token of
 * Settings ▸ Models, as the PlatoKeys add-on does).
 *
 * Tim (verbatim): "can we add lora to addons? and automate it's dl and rename in the right folder".
 * find(scan) / status() / install(log, deps) / remove(log, deps) - deps for tests (scripts/test-3189.js).
 */
const fs = require("fs");
const path = require("path");
const X = require("./plateFill");

const Models = () => require("./setupModels");
const place = () => require("./aiFillAddon").place();

/** the LoRA in ComfyUI's loras folders: its own name first, else one named like it (the worker's rule) */
function find(scan) {
  let sc = scan;
  if (!sc) { try { sc = require("./modelCards").comfyScan(); } catch { sc = { categories: {} }; } }
  const files = (((sc.categories || {}).loras || {}).files || []).filter((f) => f && !f.dir);
  const base = (f) => String(f.name || "").replace(/\\/g, "/").split("/").pop();
  const own = files.find((f) => base(f).toLowerCase() === X.LORA.toLowerCase());
  const rx = new RegExp(X.LORA_RE, "i");
  const hit = own || files.find((f) => rx.test(base(f)) && /ltx/i.test(String(f.name)));
  return hit ? { abs: path.join(hit.root || "", hit.name), name: hit.name, size: hit.size || 0 } : null;
}

function status(scan) {
  const f = find(scan);
  return { installed: !!f, note: f ? `ready: ${f.name} in ComfyUI's loras - 🩹 Remove ▸ Way ▸ 🧽 AI plate uses it. ${X.LICENCE}` : "not installed" };
}

async function install(log, deps) {
  const d = deps || {};
  const pl = d.place || place();
  if (!pl.models) return { ok: false, error: "set ComfyUI's folder first (Settings ▸ ComfyUI) - the LoRA goes into its models/loras" };
  const m = Models().byId(X.CATALOG_ID);
  if (!m) return { ok: false, error: `${X.CATALOG_ID} is missing from the model list (lib/modelCatalog.json)` };
  const have = (d.find || find)();
  if (have && !d.again) { log(`[ok] already there: ${have.name}`, false); return { ok: true }; }
  const core = require("./core");
  const token = ((core.getConfig() || {}).hf || {}).token || "";
  log(`[..] ${m.repo}/${m.file} (${(m.size / 1e9).toFixed(1)} GB) -> ComfyUI/models/loras`, false);
  let last = -1;
  const r = await (d.download || ((mm, o) => Models().download(mm, o)))(m, { token, paths: { comfyModels: pl.models, app: core.BASE },
    python: d.python || require("./setupRun").appPython(), log, engine: "auto",
    onProgress: (p) => { const pc = p && p.total ? Math.floor((p.got / p.total) * 10) * 10 : -1; if (pc > last) { last = pc; log(`… ${X.LORA} ${pc} %`, false); } } });
  if (!r || !r.ok) {
    const e = (r && r.error) || "the download failed";
    return { ok: false, error: /401|403|gated|access|accept/i.test(e)
      ? `${e} - the repo is gated: open huggingface.co/${m.repo}, accept its licence with your account, and put that account's token in Settings ▸ Models`
      : e };
  }
  log(`[ok] ${X.LORA}${r.skipped ? " (already there)" : ""} - restart ComfyUI (or press its R) so it lists the LoRA`, false);
  log(`[ok] ${X.LICENCE}`, false);
  return { ok: true };
}

async function remove(log, deps) {
  const d = deps || {};
  const f = (d.find || find)();
  if (!f) { log("[ok] the AI plate LoRA is not there", false); return { ok: true }; }
  try { fs.unlinkSync(f.abs); log(`[ok] deleted ${f.abs}`, false); }
  catch (e) { return { ok: false, error: `could not delete ${f.abs}: ${e.message}` }; }
  return { ok: true };
}

module.exports = { find, status, install, remove };
