"use strict";
/**
 * bitGen Studio — lib/hfLoraAddon.js (3.190.0): ONE LoRA from Hugging Face as an add-on - the model catalog's entry
 * downloaded straight into ComfyUI's loras folder under its own name (lib/setupModels.download, the HF token of
 * Settings ▸ Models). 3.189.0's lib/plateAddon.js made general for Tim's "please add these ... The fluid-effects LoRA
 * add-on": 🧽 AI plate (in-outpainting), 🎨 Repaint (LTX Ripple) and 🌊 Fluid FX (ainvfx-fluid) are each one make().
 *
 * make({catalogId, lora, loraRe, label, use, licence}) -> {find(scan), status(scan), install(log, deps), remove(log, deps)}
 * deps for tests (scripts/test-3189.js, scripts/test-3190.js): place, find, download, python, again.
 */
const fs = require("fs");
const path = require("path");

const Models = () => require("./setupModels");
const place = () => require("./aiFillAddon").place();

function make(spec) {
  const S = spec;
  /** the LoRA in ComfyUI's loras folders: its own name first, else one named like it (the workers' rule) */
  function find(scan) {
    let sc = scan;
    if (!sc) { try { sc = require("./modelCards").comfyScan(); } catch { sc = { categories: {} }; } }
    const files = (((sc.categories || {}).loras || {}).files || []).filter((f) => f && !f.dir);
    const base = (f) => String(f.name || "").replace(/\\/g, "/").split("/").pop();
    const own = files.find((f) => base(f).toLowerCase() === S.lora.toLowerCase());
    const rx = new RegExp(S.loraRe, "i");
    const hit = own || files.find((f) => rx.test(base(f)));
    return hit ? { abs: path.join(hit.root || "", hit.name), name: hit.name, size: hit.size || 0 } : null;
  }
  function status(scan) {
    const f = find(scan);
    return { installed: !!f, note: f ? `ready: ${f.name} in ComfyUI's loras - ${S.use} uses it. ${S.licence}` : "not installed" };
  }
  async function install(log, deps) {
    const d = deps || {};
    const pl = d.place || place();
    if (!pl.models) return { ok: false, error: "set ComfyUI's folder first (Settings ▸ ComfyUI) - the LoRA goes into its models/loras" };
    const m = Models().byId(S.catalogId);
    if (!m) return { ok: false, error: `${S.catalogId} is missing from the model list (lib/modelCatalog.json)` };
    const have = (d.find || find)();
    if (have && !d.again) { log(`[ok] already there: ${have.name}`, false); return { ok: true }; }
    const core = require("./core");
    const token = ((core.getConfig() || {}).hf || {}).token || "";
    const gb = m.size >= 1e9 ? (m.size / 1e9).toFixed(1) + " GB" : Math.round((m.size || 0) / 1e6) + " MB";
    log(`[..] ${m.repo}/${m.file} (${gb}) -> ComfyUI/models/loras`, false);
    let last = -1;
    const r = await (d.download || ((mm, o) => Models().download(mm, o)))(m, { token, paths: { comfyModels: pl.models, app: core.BASE },
      python: d.python || require("./setupRun").appPython(), log, engine: "auto",
      onProgress: (p) => { const pc = p && p.total ? Math.floor((p.got / p.total) * 10) * 10 : -1; if (pc > last) { last = pc; log(`… ${S.lora} ${pc} %`, false); } } });
    if (!r || !r.ok) {
      const e = (r && r.error) || "the download failed";
      return { ok: false, error: /401|403|gated|access|accept/i.test(e)
        ? `${e} - the repo is gated: open huggingface.co/${m.repo}, accept its licence with your account, and put that account's token in Settings ▸ Models`
        : e };
    }
    log(`[ok] ${S.lora}${r.skipped ? " (already there)" : ""} - restart ComfyUI (or press its R) so it lists the LoRA`, false);
    log(`[ok] ${S.licence}`, false);
    return { ok: true };
  }
  async function remove(log, deps) {
    const d = deps || {};
    const f = (d.find || find)();
    if (!f) { log(`[ok] ${S.label} is not there`, false); return { ok: true }; }
    try { fs.unlinkSync(f.abs); log(`[ok] deleted ${f.abs}`, false); }
    catch (e) { return { ok: false, error: `could not delete ${f.abs}: ${e.message}` }; }
    return { ok: true };
  }
  return { find, status, install, remove };
}

module.exports = { make };
