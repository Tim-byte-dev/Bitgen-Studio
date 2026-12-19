// bitGen Studio — lib/anyflowAddon.js (3.474.0): Settings ▸ Add-ons ▸ AnyFlow 2 - MiniMax H3 in 4 steps.
//
// Tim: "https://comfyui-wiki.com/en/news/2026-12-03-anyflow-2 , just do the minimax ones".
// AnyFlow 2 (NVIDIA, Apache-2.0) is a set of LoRAs that make a video model good in a few steps. Its H3 Ref2VA one
// (dc-ai/AnyFlow2-LoRA-Collections, H3-Ref2VA-33B/AnyFlow2-H3-Ref2VA-33B-4step.pt, 2.8 GB) is a PyTorch checkpoint for
// AnyFlow's own code, not a ComfyUI LoRA - so after the download scripts/anyflow_convert.py (run with ComfyUI's own
// Python, which has torch) turns it into models/loras/anyflow2/anyflow2_h3_ref2va_4step.safetensors and the .pt is
// deleted. The "H3 AnyFlow (4 steps)" video style (comfy_workflows/h3_anyflow2_ref2va.json) is H3's own Ref2VA graph with
// the LoRA on, 4 steps, euler and shift 12 / 3 - AnyFlow's own settings. H3's model, text encoder and VAEs are shared
// with MiniMax H3 (downloaded only when missing). The T2VA LoRA is not offered: bitGen's H3 text-to-video graph is a
// ComfyUI page file, and the Ref2VA graph already makes video from words alone.
//   ITEMS                        [{id, label, for, files: [catalog ids], dflt, need}]
//   LORA                         the converted file, under ComfyUI's models/loras
//   status(place?)               {installed, note, items: [{id, label, for, size, present, dflt, need}]}
//   install(log, picks, deps)    -> {ok, error}  (deps: place / download / convert (async (src, dst, pl) -> {ok, error}) / styles)
//   remove(log, place?)          -> {ok, error}  (the LoRA only - H3's shared files stay)
//   convertArgs(src, dst, base)  the converter's command line (pure - tested)
"use strict";
const fs = require("fs");
const path = require("path");

const ITEMS = [
  { id: "ref2va", label: "AnyFlow 2 H3 Ref2VA LoRA (4 steps)", for: "the H3 AnyFlow (4 steps) style - 2.8 GB to download, then turned into a ComfyUI LoRA", files: ["anyflow2_h3_ref2va"], dflt: true },
  { id: "model", label: "MiniMax H3 Ref2VA model (int8)", for: "shared with MiniMax H3 - skipped when you have it", files: ["h3_ref2va"], dflt: true, need: true },
  { id: "te", label: "Text encoder - H3's Qwen3-VL 32B (nvfp4)", for: "shared with MiniMax H3 - skipped when you have it", files: ["h3_te"], dflt: true, need: true },
  { id: "vae", label: "VAEs - H3 video + audio", for: "shared with MiniMax H3 - skipped when you have them", files: ["h3_vvae", "h3_avae"], dflt: true, need: true },
];
const DEFAULTS = ITEMS.filter((i) => i.dflt).map((i) => i.id);
const STYLES = ["H3 AnyFlow (4 steps)"];
const LORA = "anyflow2/anyflow2_h3_ref2va_4step.safetensors";      // the graph's lora_name (models/loras/...)
const SCRIPT = "scripts/anyflow_convert.py";

const Models = () => require("./setupModels");
const entry = (id) => Models().byId(id);
const place = () => require("./aiFillAddon").place();
const paths = (pl) => ({ comfyModels: pl.models, app: require("./core").BASE });
const fmt = (b) => require("./aiFillAddon").fmt(b);
const loraPath = (pl) => (pl && pl.models ? path.join(pl.models, "loras", ...LORA.split("/")) : "");
const sizeOf = (it) => it.files.reduce((s, id) => s + ((entry(id) || {}).size || 0), 0);
function wanted(picks) {
  const p = Array.isArray(picks) && picks.length ? picks : DEFAULTS;
  return ITEMS.filter((i) => i.need || p.includes(i.id)).map((i) => i.id);
}
const isFile = (p) => { try { return !!p && fs.statSync(p).size > 0; } catch { return false; } };
/** an item is there: the LoRA = the converted file (the .pt is gone after converting); the rest = their catalog files */
function present(it, pl) {
  if (!pl || !pl.models) return false;
  if (it.id === "ref2va") return isFile(loraPath(pl));
  return it.files.every((id) => { const m = entry(id); return !!m && Models().present(m, paths(pl)); });
}

function status(pl0) {
  const p = pl0 || place();
  const items = ITEMS.map((it) => ({ id: it.id, label: it.label, for: it.for, dflt: it.dflt, need: !!it.need, size: fmt(sizeOf(it)), present: present(it, p) }));
  const has = (id) => (items.find((x) => x.id === id) || {}).present;
  const ready = ["ref2va", "model", "te", "vae"].every(has);
  return { installed: ready, items,
    note: !p.ok ? `ComfyUI not found (${p.error}) - set its folder in Settings ▸ ComfyUI first`
      : ready ? "ready - pick the H3 AnyFlow (4 steps) video style"
      : has("ref2va") ? "the LoRA is in - Install again for H3's own files"
      : "not installed" };
}

function convertArgs(src, dst, base) {
  const a = [SCRIPT, src, dst];
  if (base) a.push("--base", base);
  return a;
}

/** run the converter with ComfyUI's Python -> {ok, error, pairs, matched} */
function convert(src, dst, pl, log) {
  return new Promise((resolve) => {
    const core = require("./core");
    const py = pl.python || (() => { try { return require("./comfy").comfyPython().exe; } catch { return ""; } })();
    if (!py) return resolve({ ok: false, error: "ComfyUI's Python was not found - it is needed to convert the LoRA (it has torch)" });
    const bm = entry("h3_ref2va");
    const base = bm ? Models().destPath(bm, paths(pl)) : "";
    const args = convertArgs(src, dst, isFile(base) ? base : "");
    args[0] = path.join(core.BASE, SCRIPT);
    const ch = require("child_process").spawn(py, args, { env: Object.assign({}, process.env, { PYTHONUTF8: "1" }), windowsHide: true });
    let out = "", err = "";
    ch.stdout.on("data", (d) => { out += d; });
    ch.stderr.on("data", (d) => { err += d; });
    ch.on("error", (e) => resolve({ ok: false, error: e.message }));
    ch.on("close", (code) => {
      const line = out.trim().split(/\r?\n/).pop() || "";
      let j = null; try { j = JSON.parse(line); } catch { j = null; }
      if (code === 0 && j && j.ok) return resolve({ ok: true, pairs: j.pairs, matched: j.matched, note: j.note });
      if (log && err) log(err.trim().split(/\r?\n/).slice(-4).join(" | "), true);
      resolve({ ok: false, error: (j && (j.error || j.note)) || `the converter stopped (exit ${code})` });
    });
  });
}

async function install(log, picks, deps) {
  const d = deps || {};
  const pl = d.place || place();
  if (!pl.ok) return { ok: false, error: `ComfyUI not found (${pl.error}) - set its folder in Settings ▸ ComfyUI, then install again` };
  const want = wanted(picks);
  const core = require("./core");
  const token = ((core.getConfig() || {}).hf || {}).token || "";
  const env = Object.assign({}, process.env, { PYTHONUTF8: "1" });
  const dl = d.download || ((m) => { let last = -1; return Models().download(m, { token, paths: paths(pl), python: require("./setupRun").appPython(), log, env, engine: "auto",
    onProgress: (p) => { const pc = p && p.total ? Math.floor((p.got / p.total) * 10) * 10 : -1; if (pc > last) { last = pc; log(`… ${m.as || path.basename(m.file)} ${pc} %`, false); } } }); });
  const force = !d.download && require("./reinstallForce").on();
  // H3's shared files first - the converter reads the model's names to check the LoRA fits it
  for (const id of want.filter((x) => x !== "ref2va").concat(want.includes("ref2va") ? ["ref2va"] : [])) {
    const it = ITEMS.find((i) => i.id === id);
    if (id === "ref2va" && !force && present(it, pl)) { log(`[ok] ${LORA} (already there)`, false); continue; }
    for (const fid of it.files) {
      const m = entry(fid);
      if (!m) { log(`[warn] ${fid} is not in the model list`, true); continue; }
      if (!d.download && !force && Models().present(m, paths(pl))) { log(`[ok] ${m.as || path.basename(m.file)} (already there)`, false); }
      else {
        log(`[..] ${it.label}: ${m.repo}/${m.file} (${fmt(m.size || 0)})`, false);
        const r = await dl(m);
        if (!r || !r.ok) return { ok: false, error: `${m.as || path.basename(m.file)}: ${(r && r.error) || "the download failed"}` };
        log(`[ok] ${m.as || path.basename(m.file)}${r.skipped ? " (already there)" : ""}`, false);
      }
      if (id !== "ref2va") continue;
      const src = Models().destPath(m, paths(pl));
      const dst = loraPath(pl);
      log("[..] turning the AnyFlow checkpoint into a ComfyUI LoRA (a minute or two) …", false);
      const c = await (d.convert || ((a, b, p) => convert(a, b, p, log)))(src, dst, pl);
      if (!c || !c.ok) return { ok: false, error: `converting the LoRA: ${(c && c.error) || "it failed"} - the .pt stays in ${path.dirname(src)}; Install again to retry` };
      log(`[ok] ${LORA}: ${c.pairs || "?"} layers` + (c.matched != null ? `, ${c.matched} found in H3's model` : ""), false);
      if (c.matched === 0) log("[warn] none of the LoRA's layers have H3's names - the style will run as plain H3 in 4 steps; please report it", true);
      try { if (!d.keepPt && src && fs.existsSync(src)) { fs.unlinkSync(src); log("[ok] the 2.8 GB .pt deleted (the LoRA has it all)", false); } }
      catch (e) { log(`[warn] could not delete ${src}: ${e.message}`, true); }
    }
  }
  try {
    const made = d.styles ? d.styles(STYLES) : require("./styles").restoreStarters(core.STYLES_DIR, STYLES, "video");
    if (made && made.length) log(`[ok] video style back: ${made.join(", ")}`, false);
  } catch (e) { log(`[warn] the H3 AnyFlow style: ${e.message}`, true); }
  log("[ok] pick the H3 AnyFlow (4 steps) video style and Generate - restart ComfyUI if it does not list the new LoRA", false);
  return { ok: true };
}

async function remove(log, pl0) {
  const pl = pl0 || place();
  if (!pl.models) return { ok: false, error: "ComfyUI's models folder is not known" };
  let n = 0;
  const m = entry("anyflow2_h3_ref2va");
  for (const p of [loraPath(pl), m ? Models().destPath(m, paths(pl)) : ""]) {
    try { if (p && fs.existsSync(p)) { fs.unlinkSync(p); n++; log(`[ok] deleted ${p}`, false); } }
    catch (e) { log(`[warn] could not delete ${p}: ${e.message}`, true); }
  }
  log(`[ok] ${n} AnyFlow file(s) removed - H3's model, text encoder and VAEs stay (MiniMax H3 uses them), the style stays`, false);
  return { ok: true };
}

module.exports = { ITEMS, DEFAULTS, STYLES, LORA, SCRIPT, wanted, status, install, remove, convertArgs, loraPath };
