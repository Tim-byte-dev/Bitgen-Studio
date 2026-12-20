// bitGen Studio — lib/d3v311Addon.js (3.477.0): Settings ▸ Add-ons ▸ 💎 Fine detail 1.1 (ComfyUI) - Direct3D-V3 1.1 on ComfyUI's
// BUILT-IN nodes (ComfyUI 0.49.0 or newer). Tim: "can you update direct 3d in sketcher please,
// https://github.com/pixelartistry/PixelArtistry-Direct3D-V3-1.1". Only model files: Comfy-Org/Direct3D-v3 (MIT, no account - the DINOv3
// encoder is in it too, no gated download) + Comfy-Org/BiRefNet (shared with 🧊 Convert to 3D). No venv, no flash-attn, no compiling.
// The older 💎 Fine detail (Direct3D-V3) add-on (lib/d3v3Addon.js - version 1.0 in its own Python) stays as the other engine.
//   ITEMS                        [{id, label, for, files: [catalog ids], dflt, need}]
//   wanted(picks) / status(place?) / install(log, picks, deps) / remove(log, place?)
//   have(place?) -> {ok, low, stages: [512, 1024 …], lowStages}   what a run can use (the 512 stage + DINOv3 + BiRefNet = ok)
//   jobParams(picture, coarse, o, place?) -> {params, note} | {error, missing}   one job (misc/d3v311_worker.py, mode "d3v311")
"use strict";
const fs = require("fs");
const path = require("path");

const ITEMS = [
  { id: "base", label: "Direct3D-V3 1.1 - the 512 stage + its picture encoder (DINOv3 ViT-H+)", for: "every run starts at 512", files: ["d3v311_512", "d3v311_dino"], dflt: true, need: true },
  { id: "bg", label: "BiRefNet (the picture's background)", for: "shared with 🧊 Convert to 3D - skipped when you have it", files: ["birefnet"], dflt: true, need: true },
  { id: "s1024", label: "the 1024 stage", for: "Detail 1024 - fine (the default)", files: ["d3v311_1024"], dflt: true },
  { id: "s1536", label: "the 1536 stage", for: "Detail 1536 - finest (about 14 GB of graphics memory on a 16 GB card)", files: ["d3v311_1536"], dflt: false },
  { id: "low", label: "Low memory files (int8) for each stage", for: "the Low memory tick - about half the size", files: ["d3v311_512_int8", "d3v311_1024_int8", "d3v311_1536_int8"], dflt: false },
];
const DEFAULTS = ITEMS.filter((i) => i.dflt).map((i) => i.id);
const NOTICE = "Direct3D-V3 1.1 (DreamTech, MIT) on ComfyUI's built-in nodes - needs ComfyUI 0.49.0 or newer (update it in Settings ▸ ComfyUI). "
  + "The files are Comfy-Org's (no account needed). Measured by others: about 12 minutes to 1536 on a 16 GB card, 25 - 40 GB of RAM.";

const Models = () => require("./setupModels");
const entry = (id) => Models().byId(id);
const place = () => require("./aiFillAddon").place();
const paths = (pl) => ({ comfyModels: pl.models, app: require("./core").BASE });
const fmt = (b) => require("./aiFillAddon").fmt(b);
const sizeOf = (it) => it.files.reduce((s, id) => s + ((entry(id) || {}).size || 0), 0);
const present1 = (id, pl) => { const m = entry(id); return !!(m && pl && pl.models && Models().present(m, paths(pl))); };
function wanted(picks) {
  const p = Array.isArray(picks) && picks.length ? picks : DEFAULTS;
  return ITEMS.filter((i) => i.need || p.includes(i.id)).map((i) => i.id);
}
function have(pl0) {
  const pl = pl0 || place();
  const ok = !!(pl && pl.ok !== false && present1("d3v311_512", pl) && present1("d3v311_dino", pl) && present1("birefnet", pl));
  const stages = [512, 1024, 1536].filter((r) => present1("d3v311_" + r, pl));
  const lowStages = [512, 1024, 1536].filter((r) => present1("d3v311_" + r + "_int8", pl));
  return { ok, stages, lowStages, low: lowStages.includes(512) };
}
function status(pl0) {
  const p = pl0 || place();
  const items = ITEMS.map((it) => ({ id: it.id, label: it.label, for: it.for, dflt: it.dflt, need: !!it.need, size: fmt(sizeOf(it)), present: !!(p && p.models) && it.files.every((f) => present1(f, p)) }));
  const h = have(p);
  return { installed: h.ok, items, stages: h.stages, lowStages: h.lowStages,
    note: !p.ok ? `ComfyUI not found (${p.error}) - set its folder in Settings ▸ ComfyUI first`
      : h.ok ? `ready - 💎 Fine detail in the Sketcher (stages: ${h.stages.join(", ") || "512"}${h.low ? "; Low memory files too" : ""}). ` + NOTICE
      : "not installed. " + NOTICE };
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
  log("[ok] 💎 Fine detail runs on Direct3D-V3 1.1 now - restart ComfyUI if it was running, so it lists the new files", false);
  return { ok: true };
}

async function remove(log, pl0) {
  const pl = pl0 || place();
  if (!pl.models) return { ok: false, error: "ComfyUI's models folder is not known" };
  let n = 0;
  for (const it of ITEMS) for (const fid of it.files) {
    if (fid === "birefnet") continue;                               // 🧊 Convert to 3D uses it too
    const m = entry(fid), p = m ? Models().destPath(m, paths(pl)) : "";
    try { if (p && fs.existsSync(p)) { fs.unlinkSync(p); n++; log(`[ok] deleted ${p}`, false); } } catch (e) { log(`[warn] could not delete ${p}: ${e.message}`, true); }
  }
  log(`[ok] ${n} Direct3D-V3 1.1 file(s) removed - BiRefNet stays (🧊 Convert to 3D uses it)`, false);
  return { ok: true };
}

const int = (x, lo, hi, d) => { const n = Math.round(+x); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
function jobParams(picture, coarse, o, pl0) {
  const x = o || {};
  if (!picture || !fs.existsSync(picture)) return { error: "that picture is not in this project" };
  if (!coarse || !fs.existsSync(coarse)) return { error: "that rough 3D model is not in this project" };
  if (!/\.(glb|gltf|obj|stl)$/i.test(coarse)) return { error: "the rough model must be a .glb / .gltf / .obj / .stl for ComfyUI (Get 3D Components)" };
  const h = have(pl0);
  if (!h.ok) return { error: "💎 Fine detail 1.1 is not installed - Settings ▸ Add-ons ▸ 💎 Fine detail 1.1 (ComfyUI)", missing: ["d3v311"] };
  const want = [512, 1024, 1536].includes(+x.resolution) ? +x.resolution : 1024;
  const need = (r) => [512, 1024, 1536].filter((s) => s <= r);
  let low = !!x.low && need(want).every((r) => h.lowStages.includes(r));
  const avail = low ? h.lowStages : h.stages;
  let res = want; while (res > 512 && !need(res).every((r) => avail.includes(r))) res = res === 1536 ? 1024 : 512;
  const notes = [];
  if (x.low && !low) notes.push("Low memory: its int8 files are not all there - the full ones are used (Settings ▸ Add-ons ▸ 💎 Fine detail 1.1 ▸ Low memory files)");
  if (res !== want) notes.push(`the ${want} stage is not installed - made at ${res} (Settings ▸ Add-ons ▸ 💎 Fine detail 1.1 ▸ the ${want} stage)`);
  const stem = (String(x.name || path.basename(coarse).replace(/\.[^.]+$/, "")).replace(/[^A-Za-z0-9_-]+/g, "_").replace(/_rough$/, "").slice(0, 60)) || "model";
  const G = require("./d3v311Graph");
  const graph = G.build({ resolution: res, steps: x.steps, cfg: x.cfg, seed: x.seed, faces: x.faces, close: x.close !== false, low, prefix: "bitgen_detail/" + stem });
  const label = "💎 Fine detail 1.1 " + path.basename(coarse) + " (" + res + ")";
  return { note: notes.join("; "), params: { mode: "d3v311", picture, coarse, name: stem, resolution: res, graph, classes: G.classes(), files: G.files({ low }),
    models_dir: x.models_dir || require("./m3d").dir(), prompt: label, label, notes, no_assets: true } };
}

module.exports = { ITEMS, DEFAULTS, NOTICE, wanted, have, status, install, remove, jobParams };
