// bitGen Studio — lib/realitaAddon.js (3.543.0): Settings ▸ Add-ons ▸ SenseNova-Realita - a character that talks (a fine-tune of MiniMax H3).
// Tim: "is this worth adding? https://huggingface.co/sensenova" ... "ok, lets go with your suggestion"
//
// Comfy-Org's single-file copy of SenseTime's Realita V1.0 (pruned int8, 21 GB) into ComfyUI's diffusion_models; H3's text encoder and VAEs are
// shared and only downloaded when missing. It is run by bitGen's own ComfyUI node, piece by piece (lib/realita.js) - a plain H3 graph with this
// file gives nothing usable. Weights: MiniMax H3 Community License (like H3 itself).
//   ITEMS / STYLES / wanted(picks) / status(place?) / install(log, picks, deps) / remove(log, place?)
"use strict";
const fs = require("fs");
const path = require("path");

const ITEMS = [
  { id: "model", label: "SenseNova-Realita V1 (pruned int8, 21 GB)", for: "the two H3 Realita video styles", files: ["h3_realita_v1"], dflt: true, need: true },
  { id: "te", label: "Text encoder - H3's Qwen3-VL 32B (nvfp4)", for: "shared with MiniMax H3 - skipped when you have it", files: ["h3_te"], dflt: true, need: true },
  { id: "vae", label: "VAEs - H3 video + audio", for: "shared with MiniMax H3 - skipped when you have them", files: ["h3_vvae", "h3_avae"], dflt: true, need: true },
];
const STYLES = Object.values(require("./realita").STYLES);
const NOTICE = "SenseNova-Realita V1.0 (SenseTime) - MiniMax H3 trained to keep ONE person talking: one picture, one framing, up to 40 s in one go, 4 steps a "
  + "piece. Best with a recording to follow; by itself it can swallow a word, and big movements are not its thing. MiniMax H3 Community License.";

const Models = () => require("./setupModels");
const entry = (id) => Models().byId(id);
const place = () => require("./aiFillAddon").place();
const paths = (pl) => ({ comfyModels: pl.models, app: require("./core").BASE });
const fmt = (b) => require("./aiFillAddon").fmt(b);
const sizeOf = (it) => it.files.reduce((s, id) => s + ((entry(id) || {}).size || 0), 0);
const present = (it, pl) => !!(pl && pl.models) && it.files.every((id) => { const m = entry(id); return !!m && Models().present(m, paths(pl)); });
function wanted(picks) { const p = Array.isArray(picks) ? picks : []; return ITEMS.filter((i) => i.need || p.includes(i.id)).map((i) => i.id); }

function status(pl0) {
  const p = pl0 || place();
  const items = ITEMS.map((it) => ({ id: it.id, label: it.label, for: it.for, dflt: it.dflt, need: !!it.need, size: fmt(sizeOf(it)), present: present(it, p) }));
  const ready = items.every((i) => i.present);
  return { installed: ready, items,
    note: !p.ok ? `ComfyUI not found (${p.error}) - set its folder in Settings ▸ ComfyUI first`
      : ready ? "ready - pick an H3 Realita video style. " + NOTICE
      : (items[0].present ? "the model is in - Install again for H3's own files. " : "not installed. ") + NOTICE };
}

async function install(log, picks, deps) {
  const d = deps || {};
  const pl = d.place || place();
  if (!pl.ok) return { ok: false, error: `ComfyUI not found (${pl.error}) - set its folder in Settings ▸ ComfyUI, then install again` };
  log("[!!] " + NOTICE, false);
  const core = require("./core");
  const token = ((core.getConfig() || {}).hf || {}).token || "";
  const env = Object.assign({}, process.env, { PYTHONUTF8: "1" });
  const dl = d.download || ((m) => { let last = -1; return Models().download(m, { token, paths: paths(pl), python: require("./setupRun").appPython(), log, env, engine: "auto",
    onProgress: (p) => { const pc = p && p.total ? Math.floor((p.got / p.total) * 10) * 10 : -1; if (pc > last) { last = pc; log(`… ${path.basename(m.file)} ${pc} %`, false); } } }); });
  const force = !d.download && require("./reinstallForce").on();
  for (const id of wanted(picks)) {
    const it = ITEMS.find((i) => i.id === id);
    for (const fid of it.files) {
      const m = entry(fid);
      if (!m) { log(`[warn] ${fid} is not in the model list`, true); continue; }
      if (!d.download && !force && Models().present(m, paths(pl))) { log(`[ok] ${path.basename(m.file)} (already there)`, false); continue; }
      log(`[..] ${it.label}: ${m.repo}/${m.file} (${fmt(m.size || 0)})`, false);
      const r = await dl(m);
      if (!r || !r.ok) return { ok: false, error: `${path.basename(m.file)}: ${(r && r.error) || "the download failed"}` };
      log(`[ok] ${path.basename(m.file)}${r.skipped ? " (already there)" : ""}`, false);
    }
  }
  try {
    const made = d.styles ? d.styles(STYLES) : require("./styles").restoreStarters(core.STYLES_DIR, STYLES, "video");
    if (made && made.length) log(`[ok] video style back: ${made.join(", ")}`, false);
  } catch (e) { log(`[warn] the H3 Realita styles: ${e.message}`, true); }
  log("[ok] pick an H3 Realita video style. Close ComfyUI and start it from bitGen once: that puts in bitGen's own node for it", false);
  return { ok: true };
}

async function remove(log, pl0) {
  const pl = pl0 || place();
  if (!pl.models) return { ok: false, error: "ComfyUI's models folder is not known" };
  const m = entry("h3_realita_v1"), p = m ? Models().destPath(m, paths(pl)) : "";
  try { if (p && fs.existsSync(p)) { fs.unlinkSync(p); log(`[ok] deleted ${p}`, false); } } catch (e) { return { ok: false, error: `could not delete ${p}: ${e.message}` }; }
  log("[ok] SenseNova-Realita removed - H3's text encoder and VAEs stay (MiniMax H3 uses them), the styles stay", false);
  return { ok: true };
}

module.exports = { ITEMS, STYLES, NOTICE, wanted, status, install, remove };
