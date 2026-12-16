// bitGen Studio — lib/crossViewAddon.js (3.409.0): Settings ▸ Add-ons ▸ 🎥 New angle - what the timeline's 🎥 New angle needs.
//
// Tim (verbatim): "great please add it and add a visual aid to show camera movements" (about
// huggingface.co/Cseti/MiniMax-H3_Ref2VA-LoRA-CrossView-Warp_v1).
// The parts: cseti007's ComfyUI-CrossViewWarp node pack (Apache-2.0, no extra packages - lib/nodePacks.json id "crossview",
// cloned by lib/setupPacks.js), Cseti's CrossView-Warp LoRA (lib/modelCatalog.json h3_crossview, MiniMax H3 Community
// License), MoGe-2 (moge2_vitl - ComfyUI's own Run MoGe Inference reads it from models/geometry_estimation) and the H3 DMD
// Ref2VA 8-step turbo LoRA (h3_dmd_ref - Quality Fast; Full runs without it). MiniMax H3 Ref2VA itself (the video's model,
// text encoder, VAEs) is the video's own - checked, downloaded only when it is missing. ComfyUI restarted once for the pack.
//   ITEMS                        [{id, label, for, files | pack: true, need}]
//   status(place?)               {installed, pack, note, items: [{id, label, for, size, present, need}]}
//   install(log, picks, deps)    -> {ok, error}   (deps: place / packInstall / download / comfy - the tests pass fakes)
//   remove(log, place?)          -> {ok, error}   (the LoRA + MoGe; the pack, the turbo LoRA and H3 stay)
"use strict";
const fs = require("fs");
const path = require("path");

const ITEMS = [
  { id: "pack", label: "CrossView Warp (ComfyUI node pack, cseti007)", for: "reprojects the clip into the new camera position", pack: true, need: true },
  { id: "lora", label: "H3 CrossView-Warp LoRA (Cseti)", for: "paints the new view - MiniMax H3 Community License", files: ["h3_crossview"], need: true },
  { id: "moge", label: "MoGe-2 geometry model", for: "the clip's depth in metres, for the warp", files: ["moge2_vitl"], need: true },
  { id: "dmd", label: "H3 DMD Ref2VA 8-step turbo LoRA", for: "Quality Fast (8 steps) - Full runs without it", files: ["h3_dmd_ref"], need: false },
  { id: "h3", label: "MiniMax H3 Ref2VA (model, text encoder, VAEs)", for: "the video's own files - skipped when you have them", files: ["h3_ref2va", "h3_te", "h3_vvae", "h3_avae"], need: true },
];
const PACK_ID = "crossview";
const LICENCE = "the CrossView-Warp LoRA is under the MiniMax H3 Community License (huggingface.co/Cseti/MiniMax-H3_Ref2VA-LoRA-CrossView-Warp_v1); the warp node is Apache-2.0 (github.com/cseti007/ComfyUI-CrossViewWarp)";

const Models = () => require("./setupModels");
const Packs = () => require("./setupPacks");
const entry = (id) => Models().byId(id);
const place = () => require("./aiFillAddon").place();
const fmt = (b) => require("./aiFillAddon").fmt(b);
const paths = (pl) => ({ comfyModels: pl.models, app: require("./core").BASE });
const sizeOf = (it) => (it.files || []).reduce((s, id) => s + ((entry(id) || {}).size || 0), 0);
const packRow = (pl) => (pl.customNodes ? Packs().status(pl.customNodes).find((x) => x.id === PACK_ID) : null);
const has = (pl, it) => !!pl.models && (it.files || []).every((id) => { const m = entry(id); return !!m && Models().present(m, paths(pl)); });

function status(pl0) {
  const p = pl0 || place();
  const pack = packRow(p);
  const packOk = !!(pack && pack.present);
  const items = ITEMS.map((it) => ({ id: it.id, label: it.label, for: it.for, need: it.need, dflt: true,
    size: it.pack ? "under 1 MB" : fmt(sizeOf(it)), present: it.pack ? packOk : has(p, it) }));
  const ready = items.every((i) => i.present || !i.need);
  return { installed: ready, pack: packOk, fast: !!(items.find((i) => i.id === "dmd") || {}).present, items, licence: LICENCE,
    note: !p.ok ? `ComfyUI not found (${p.error}) - set its folder in Settings ▸ ComfyUI first`
      : ready ? "ready - right-click a video clip on the timeline ▸ 🎥 New angle (ComfyUI restarted once after the pack came)"
      : items.some((i) => i.present) ? "partly installed - Install again for the rest" : "not installed" };
}

/** does the running ComfyUI have the warp + MoGe + H3 Add Guide nodes? */
async function comfySupport(o) {
  const opt = o || {};
  let url = opt.url != null ? String(opt.url) : "";
  if (opt.url == null) { try { url = require("./comfy").comfyCfg().url; } catch (e) { url = ""; } }
  const f = opt.fetch || (typeof fetch === "function" ? fetch : null);
  if (!url || !f) return { online: false, warp: false, moge: false, guide: false };
  const one = async (cls) => {
    const r = await f(`${url}/object_info/${encodeURIComponent(cls)}`, { signal: AbortSignal.timeout(opt.timeout || 4000) });
    if (!r.ok) return false;
    const j = await r.json().catch(() => null);
    return !!(j && j[cls]);
  };
  try { return { online: true, warp: await one("CrossViewWarp"), moge: await one("MoGeInference"), guide: await one("MiniMaxH3AddGuide") }; }
  catch (e) { return { online: false, warp: false, moge: false, guide: false }; }
}

async function install(log, picks, deps) {
  const d = deps || {};
  const pl = d.place || place();
  if (!pl.ok) return { ok: false, error: `ComfyUI not found (${pl.error}) - set its folder in Settings ▸ ComfyUI, then install again` };
  const core = require("./core");
  const X = require("./setupExec");
  const env = Object.assign({}, process.env, { PYTHONUTF8: "1", PIP_DISABLE_PIP_VERSION_CHECK: "1" });
  log(`[ok] 🎥 New angle - ${LICENCE}`, false);
  const want = new Set(Array.isArray(picks) && picks.length ? picks.concat(ITEMS.filter((i) => i.need).map((i) => i.id)) : ITEMS.map((i) => i.id));
  // 1 the node pack
  let newPack = false;
  const pack = packRow(pl);
  if (!pack) return { ok: false, error: "the CrossView Warp pack is not in the node pack list" };
  if (pack.present) log(`[ok] ${pack.folder} is in ComfyUI already`, false);
  else {
    log(`[..] node pack ${pack.folder} (${pack.url})`, false);
    const packInstall = d.packInstall || ((pk) => Packs().install(pk, pl.customNodes, { git: X.which("git", require("./setupRun").runtimeDirs()), python: pl.python, log, env }));
    const r = await packInstall(pack);
    if (!r || !r.ok) return { ok: false, error: `${pack.folder} did not install: ${(r && r.error) || "see the log"}` };
    newPack = true;
  }
  // 2 the model files
  const token = ((core.getConfig() || {}).hf || {}).token || "";
  const dl = d.download || ((m) => { let last = -1; return Models().download(m, { token, paths: paths(pl), python: require("./setupRun").appPython(), log, env, engine: "auto",
    onProgress: (p) => { const pc = p && p.total ? Math.floor((p.got / p.total) * 10) * 10 : -1; if (pc > last) { last = pc; log(`… ${m.as || path.basename(m.file)} ${pc} %`, false); } } }); });
  for (const it of ITEMS) {
    if (it.pack || !want.has(it.id)) continue;
    for (const fid of it.files) {
      const m = entry(fid);
      if (!m) { log(`[warn] ${fid} is not in the model list`, true); continue; }
      if (Models().present(m, paths(pl))) { log(`[ok] ${m.as || path.basename(m.file)} (already there)`, false); continue; }
      log(`[..] ${it.label}: ${m.repo}/${m.file} (about ${fmt(m.size || 0)})`, false);
      const r = await dl(m);
      if (!r || !r.ok) return { ok: false, error: `${m.as || path.basename(m.file)}: ${(r && r.error) || "the download failed"}` };
      log(`[ok] ${m.as || path.basename(m.file)}${r.skipped ? " (already there)" : ""}`, false);
    }
  }
  const cs = await (d.comfy || comfySupport)();
  if (newPack || (cs.online && !cs.warp)) log("[ok] restart ComfyUI once (the ComfyUI docker's ⟳ Restart, or close and start the app) so it loads the CrossView Warp pack", false);
  if (cs.online && (!cs.moge || !cs.guide)) log("[warn] this ComfyUI has no " + [!cs.moge && "Run MoGe Inference", !cs.guide && "MiniMax H3 Add Guide"].filter(Boolean).join(" / ") + " node - update ComfyUI (Settings ▸ ComfyUI ▸ ⤓ Update ComfyUI), then restart it", true);
  log("[ok] 🎥 New angle is ready - right-click a video clip on the timeline", false);
  return { ok: true };
}

async function remove(log, pl0) {
  const pl = pl0 || place();
  if (!pl.models) return { ok: false, error: "ComfyUI's models folder is not known" };
  let n = 0;
  for (const it of ITEMS.filter((i) => i.id === "lora" || i.id === "moge")) {
    for (const fid of it.files) {
      const m = entry(fid); if (!m) continue;
      const p = Models().destPath(m, paths(pl));
      try { if (p && fs.existsSync(p)) { fs.unlinkSync(p); n++; log(`[ok] deleted ${p}`, false); } }
      catch (e) { log(`[warn] could not delete ${p}: ${e.message}`, true); }
    }
  }
  log(`[ok] ${n} file(s) removed - the DMD turbo LoRA and MiniMax H3 stay (other styles use them), the node pack stays in ComfyUI's custom_nodes`, false);
  return { ok: true };
}

module.exports = { ITEMS, PACK_ID, LICENCE, status, install, remove, comfySupport };
