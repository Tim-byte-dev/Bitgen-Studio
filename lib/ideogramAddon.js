// bitGen Studio — lib/ideogramAddon.js (3.380.0): Settings ▸ Add-ons ▸ 🖼 Ideogram 4.6 - download its model files.
//
// Tim (verbatim): "https://huggingface.co/ideogram-ai/Ideogram-4.6-dev-Comfy can we add this , i think we should also be able to
// make layered pictures with this?"
// Ideogram 4.6 dev (~9.3B) runs in ComfyUI's OWN nodes from 0.48.0 (comfy_extras/nodes_ideogram4.py - no node pack). The files
// (lib/modelCatalog.json group "images"): the int8 diffusion model (a 24 GB card) or bf16 (80 GB cards), Comfy-Org's Qwen3-VL 8B
// int8 text encoder, the Magic Prompt LoRA (on the text encoder only) and the FLUX.2 VAE (already there with FLUX.2 / 3 Klein).
// ideogram-ai/Ideogram-4.6-dev-Comfy is GATED: accept its terms on Hugging Face with the account of the token in Settings ▸
// Paths ▸ Hugging Face. Licence "Ideogram 4.6 Non-Commercial": non-commercial use, and commercial use while yearly revenue (with
// affiliates) is under US$1M; an API / hosted service needs a deal with Ideogram - said in the add-on's text and on the box.
// The two styles ("Ideogram 4.6", "Ideogram 4.6 edit" - comfy_workflows/img_ideogram46_*.json) are put back when missing.
// Not in any install package (lib/hwPlan.js img_ideogram has no pkg) - the licence is the user's call.
//   ITEMS                        [{id, label, for, files: [catalog ids], dflt, need}]
//   status(place?)               {installed, note, items: [{id, label, for, size, present, dflt, need}]}
//   wanted(picks)                the picks + what every style needs (pure)
//   install(log, picks, deps)    -> {ok, error}  (deps: place / download / styles)
//   remove(log, place?)          -> {ok, error}  (the Ideogram files; the FLUX.2 VAE stays)
"use strict";
const fs = require("fs");
const path = require("path");

const ITEMS = [
  { id: "int8", label: "Ideogram 4.6 dev (int8, 8.9 GB)", for: "the Ideogram 4.6 + Ideogram 4.6 edit styles - for a 24 GB card (gated)", files: ["ideogram46"], dflt: true },
  { id: "bf16", label: "Ideogram 4.6 dev (bf16, 17.3 GB)", for: "optional - full precision for 80 GB cards; pick it as the style's Model", files: ["ideogram46_bf16"], dflt: false },
  { id: "te", label: "Text encoder - Qwen3-VL 8B int8", for: "needed by every Ideogram style (it also runs the ✨ Magic Prompt)", files: ["ideogram46_te"], dflt: true, need: true },
  { id: "magic", label: "✨ Magic Prompt LoRA", for: "needed by every Ideogram style - turns the prompt into the caption Ideogram reads (gated)", files: ["ideogram46_magic"], dflt: true, need: true },
  { id: "vae", label: "VAE - FLUX.2", for: "needed by every Ideogram style (FLUX.2 / FLUX 3 Klein share it)", files: ["flux2_vae"], dflt: true, need: true },
];
const DEFAULTS = ITEMS.filter((i) => i.dflt).map((i) => i.id);
const STYLES = ["Ideogram 4.6", "Ideogram 4.6 edit"];
const MODEL_IDS = ["int8", "bf16"];
const LICENCE = "Ideogram 4.6 Non-Commercial licence: non-commercial use, and commercial use while your yearly revenue (with affiliates) is under US$1M; offering it as an API / hosted service needs a deal with Ideogram";
const GATED = "the Hugging Face repo is gated - accept its terms at https://huggingface.co/ideogram-ai/Ideogram-4.6-dev-Comfy with the account of your token (Settings ▸ Paths ▸ Hugging Face) first";

const Models = () => require("./setupModels");
const entry = (id) => Models().byId(id);
const place = () => require("./aiFillAddon").place();
const paths = (pl) => ({ comfyModels: pl.models, app: require("./core").BASE });
const sizeOf = (it) => it.files.reduce((s, id) => s + ((entry(id) || {}).size || 0), 0);
const fmt = (b) => require("./aiFillAddon").fmt(b);

/** the picks + what every style needs, known ids only, in the list's order (pure) */
function wanted(picks) {
  const p = Array.isArray(picks) && picks.length ? picks : DEFAULTS;
  return ITEMS.filter((i) => i.need || p.includes(i.id)).map((i) => i.id);
}

function status(pl0) {
  const p = pl0 || place();
  const items = ITEMS.map((it) => ({ id: it.id, label: it.label, for: it.for, dflt: it.dflt, need: !!it.need, size: fmt(sizeOf(it)),
    present: !!p.models && it.files.every((id) => { const m = entry(id); return !!m && Models().present(m, paths(p)); }) }));
  const has = (id) => (items.find((x) => x.id === id) || {}).present;
  const ready = MODEL_IDS.some(has) && has("te") && has("magic") && has("vae");
  return { installed: ready, items, licence: LICENCE,
    note: !p.ok ? `ComfyUI not found (${p.error}) - set its folder in Settings ▸ ComfyUI first`
      : ready ? "ready: " + items.filter((i) => i.present).map((i) => i.label.replace(/ \(.*\)$/, "")).join(", ") + " - the Ideogram 4.6 styles (the Image docker; ComfyUI 0.48.0 or newer)"
      : items.some((i) => i.present) ? "partly downloaded - Install again for the rest" : "not installed - " + GATED };
}

async function install(log, picks, deps) {
  const d = deps || {};
  const pl = d.place || place();
  if (!pl.ok) return { ok: false, error: `ComfyUI not found (${pl.error}) - set its folder in Settings ▸ ComfyUI, then install again` };
  const want = wanted(picks);
  if (!want.some((id) => MODEL_IDS.includes(id))) return { ok: false, error: "tick an Ideogram 4.6 model (int8 or bf16)" };
  const core = require("./core");
  const env = Object.assign({}, process.env, { PYTHONUTF8: "1", PIP_DISABLE_PIP_VERSION_CHECK: "1" });
  const token = ((core.getConfig() || {}).hf || {}).token || "";
  log(`[..] ${LICENCE}`, false);
  if (!token) log(`[warn] no Hugging Face token - ${GATED}`, true);
  const dl = d.download || ((m) => { let last = -1; return Models().download(m, { token, paths: paths(pl), python: require("./setupRun").appPython(), log, env, engine: "auto",
    onProgress: (p) => { const pc = p && p.total ? Math.floor((p.got / p.total) * 10) * 10 : -1; if (pc > last) { last = pc; log(`… ${m.as || path.basename(m.file)} ${pc} %`, false); } } }); });
  for (const id of want) {
    const it = ITEMS.find((i) => i.id === id);
    for (const fid of it.files) {
      const m = entry(fid);
      if (!m) { log(`[warn] ${fid} is not in the model list`, true); continue; }
      log(`[..] ${it.label}: ${m.repo}/${m.file} (${fmt(m.size || 0)})`, false);
      const r = await dl(m);
      if (!r || !r.ok) {
        const why = (r && r.error) || "the download failed";
        return { ok: false, error: `${m.as || path.basename(m.file)}: ${why}${/ideogram-ai\//.test(m.repo) && /401|403|gated|unauthori[sz]ed/i.test(why) ? " - " + GATED : ""}` };
      }
      log(`[ok] ${m.as || path.basename(m.file)}${r.skipped ? " (already there)" : ""}`, false);
    }
  }
  try {
    const made = d.styles ? d.styles(STYLES) : require("./styles").restoreStarters(core.STYLES_DIR, STYLES, "image");
    if (made && made.length) log(`[ok] image styles back: ${made.join(", ")}`, false);
  } catch (e) { log(`[warn] the Ideogram styles: ${e.message}`, true); }
  if (want.includes("bf16") && !want.includes("int8")) log("[ok] bf16 only: pick ideogram_4.6_bf16.safetensors as the Ideogram styles' Model in Settings ▸ Image (they load the int8 file)", false);
  log("[ok] Ideogram 4.6 is ready - pick the Ideogram 4.6 style in the Image docker (needs ComfyUI 0.48.0 or newer - update it if a picture says \"ideogram4\" is not offered)", false);
  return { ok: true };
}

async function remove(log, pl0) {
  const pl = pl0 || place();
  if (!pl.models) return { ok: false, error: "ComfyUI's models folder is not known" };
  let n = 0;
  for (const it of ITEMS) for (const fid of it.files) {
    if (it.id === "vae") continue;                          // the FLUX.2 VAE: FLUX.2 / FLUX 3 Klein use it too
    const m = entry(fid); if (!m) continue;
    const p = Models().destPath(m, paths(pl));
    try { if (p && fs.existsSync(p)) { fs.unlinkSync(p); n++; log(`[ok] deleted ${p}`, false); } }
    catch (e) { log(`[warn] could not delete ${p}: ${e.message}`, true); }
  }
  log(`[ok] ${n} Ideogram file(s) removed - the styles and the FLUX.2 VAE stay`, false);
  return { ok: true };
}

module.exports = { ITEMS, DEFAULTS, STYLES, MODEL_IDS, LICENCE, GATED, wanted, status, install, remove };
