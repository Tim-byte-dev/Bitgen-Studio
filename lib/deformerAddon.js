// bitGen Studio — lib/deformerAddon.js (3.478.0): Settings ▸ Add-ons ▸ 🎼 12 stems (DeFormer) - the Edit Booth splits a song into up to
// twelve instrument layers instead of demucs' two (vocals / instrumental) or four.
// Tim: "https://facebookresearch.github.io/DeFormer/ can you add this to audio-edit booth? is it worth it?"
//
// DeFormer (Or Tal, Yossi Adi - Meta FAIR / the Hebrew University; github.com/facebookresearch/DeFormer, checked at its v1.0.0): code AND
// weights CC BY-NC 4.0 (non-commercial). The weights facebook/DeFormer are GATED on Hugging Face (accept the terms with your account, your
// token in Settings ▸ Paths ▸ Hugging Face). The stems, in its order: drums, bass, vocals, piano, ac_guitar, e_guitar, wind, pitched_perc,
// keys, sitar, sfx, strings (44.1 kHz stereo). Its own figures (MoisesDB, cSDR): drums / bass / vocals 9.6 - 13.6 dB, guitars / wind 4 - 5,
// piano / keys / strings 2 - 3, pitched percussion and sfx under 1 dB (little more than noise).
//   S  deformer_s.pt   46M,  184 MB - runs on the CPU too (slowly)
//   M  deformer_m.pt  153M,  610 MB - the best of the four on both of its tables (the default)
// The install, into <app>/deformer/:
//   DeFormer/  the code (git clone; its package is used from there - torch, torchaudio, soundfile, numpy are all it imports to separate)
//   .venv/     Python 3.12 (3.10 - 3.12): torch 2.8.0 + torchaudio 2.8.0 for this card (cu128 on NVIDIA, else the CPU wheels), soundfile,
//              numpy, huggingface_hub (pixi + its CUDA 13.2 lock are Linux / H100 - not needed to separate)
//   the weights: the Hugging Face cache (hf_hub_download), one marker each
// paths / missing / status / install / remove / ckptOf (pure parts: scripts/test-deformer478.js)
"use strict";
const fs = require("fs");
const path = require("path");
const core = require("./core");
const X = require("./setupExec");
const SA = () => require("./speechAddons");

const REPO = "https://github.com/facebookresearch/DeFormer";
const HF = "facebook/DeFormer";
const TORCH = ["torch==2.8.0", "torchaudio==2.8.0"];
const PKGS = ["soundfile>=0.12", "numpy>=1.24,<3", "huggingface_hub"];
const STEMS = ["drums", "bass", "vocals", "piano", "ac_guitar", "e_guitar", "wind", "pitched_perc", "keys", "sitar", "sfx", "strings"];
const NICE = { drums: "drums", bass: "bass", vocals: "vocals", piano: "piano", ac_guitar: "acoustic guitar", e_guitar: "electric guitar", wind: "wind",
  pitched_perc: "pitched percussion", keys: "keys", sitar: "sitar", sfx: "sound effects", strings: "strings" };
const ITEMS = [
  { id: "m", label: "DeFormer-M (153M, 610 MB) - the best", for: "facebook/DeFormer deformer_m.pt - an NVIDIA card is quickest", file: "deformer_m.pt", dflt: true, size: "610 MB" },
  { id: "s", label: "DeFormer-S (46M, 184 MB) - smaller, the CPU too", for: "facebook/DeFormer deformer_s.pt - a little less clean", file: "deformer_s.pt", dflt: false, size: "184 MB" },
];
const NOTICE = "DeFormer (Meta FAIR, code and weights CC BY-NC 4.0 - non-commercial use only) splits a song into up to 12 instrument layers. "
  + "Drums, bass and vocals come out clean; guitars and wind fairly; piano, keys and strings with bleed; pitched percussion and sound effects poorly.";
const GATED = "the DeFormer weights are GATED: open https://huggingface.co/" + HF + ", accept its terms with your account, put your Hugging Face token in "
  + "Settings ▸ Paths ▸ Hugging Face, then Install again";
const LINKS = [
  { label: "DeFormer (GitHub, CC BY-NC 4.0)", url: REPO, kind: "pack", dest: "deformer/DeFormer" },
  { label: "DeFormer weights (Hugging Face, gated, CC BY-NC 4.0)", url: "https://huggingface.co/" + HF, kind: "model", dest: "the Hugging Face cache" },
];

function paths(base) {
  const b = base || process.env.BITGEN_ADDON_BASE || core.BASE;
  const dir = path.join(b, "deformer"), src = path.join(dir, "DeFormer"), venv = path.join(dir, ".venv");
  return { dir, src, venv, python: SA().venvPy(venv), pkg: path.join(src, "deformer", "inference.py"), marker: (id) => path.join(dir, id + ".ok") };
}
const has = (p) => { try { return fs.statSync(p).size > 0; } catch { return false; } };
const read = (p) => { try { return fs.readFileSync(p, "utf8").trim(); } catch { return ""; } };
/** the checkpoint file a model id was saved to (its marker holds the path hf_hub_download gave) */
function ckptOf(id, base) { const f = read(paths(base).marker("w_" + id)); return f && has(f) ? f : ""; }
function haveModels(base) { const o = {}; for (const it of ITEMS) o[it.id] = !!ckptOf(it.id, base); return o; }
function missing(base, o) {
  const p = paths(base), out = [];
  if (!has(p.python)) out.push({ id: "venv", what: "its Python 3.12", how: "Install" });
  if (!has(p.pkg)) out.push({ id: "code", what: "the DeFormer code", how: "Install" });
  if (!has(p.marker("packages"))) out.push({ id: "packages", what: "its Python packages", how: "Install" });
  const w = haveModels(base);
  if (o && o.model) { if (!w[o.model]) out.push({ id: "w_" + o.model, what: "DeFormer-" + o.model.toUpperCase(), how: "Install (tick it)" }); }
  else if (!ITEMS.some((i) => w[i.id])) out.push({ id: "w_any", what: "a model (DeFormer-M or -S - gated: accept its terms on Hugging Face)", how: "Install" });
  return out;
}
function ready(base) { return !missing(base).length; }
function status(base) {
  const w = haveModels(base), items = ITEMS.map((it) => ({ id: it.id, label: it.label, for: it.for, dflt: it.dflt, need: false, present: w[it.id], size: it.size }));
  if (ready(base)) return { installed: true, items, models: ITEMS.filter((i) => w[i.id]).map((i) => i.id), note: "ready - Edit Booth ▸ 🎼 12 stems (" + ITEMS.filter((i) => w[i.id]).map((i) => "DeFormer-" + i.id.toUpperCase()).join(", ") + "). " + NOTICE };
  return { installed: false, items, models: [], note: !fs.existsSync(paths(base).dir) ? "not installed. " + NOTICE : "almost: " + missing(base).map((x) => `${x.what} (${x.how})`).join("; ") };
}
const dl = (file) => `from huggingface_hub import hf_hub_download\nprint(hf_hub_download(${JSON.stringify(HF)}, ${JSON.stringify(file)}))`;

/** ctx = {log, run, python, gpu, env, base, git, fetchRepo, hfToken, picks} -> {ok, error, missing} */
async function install(ctx) {
  const log = ctx.log || (() => {}), run = ctx.run || X.run, p = paths(ctx.base);
  const picks = Array.isArray(ctx.picks) && ctx.picks.length ? ctx.picks.filter((id) => ITEMS.some((i) => i.id === id)) : ITEMS.filter((i) => i.dflt).map((i) => i.id);
  const env = Object.assign({}, SA().envOf(ctx), ctx.hfToken ? { HF_TOKEN: ctx.hfToken } : {});
  log("[!!] " + NOTICE, false);
  fs.mkdirSync(p.dir, { recursive: true });
  if (!has(p.pkg)) {
    const git = ctx.git === undefined ? X.which("git", require("./setupRun").runtimeDirs()) : ctx.git;
    const fetchRepo = ctx.fetchRepo || require("./setupPacks").fetchRepo;
    log(`[..] the DeFormer code (${REPO})`, false);
    const fr = await fetchRepo(REPO + ".git", p.src, { log, git, env });
    if (!fr.ok || !has(p.pkg)) return { ok: false, error: "could not fetch DeFormer: " + (fr.error || "deformer/inference.py is not in it") };
  } else log(`[ok] the code is there: ${p.src}`, false);
  const v = await require("./pyVersion").venvFor(ctx, { venv: p.venv, want: "3.12", range: "3.10 - 3.12", fits: (m) => m >= 10 && m <= 12, label: "🎼 12 stems", why: "PyTorch's wheels" });
  if (v.error) return { ok: false, error: v.error };
  if (!has(p.marker("packages"))) {
    const t = await SA().installTorch(Object.assign({}, ctx, { env }), v.python, TORCH); if (t.error) return { ok: false, error: t.error };
    log(`[..] its Python packages (${PKGS.join(" ")})`, false);
    if (await run(v.python, ["-m", "pip", "install", ...PKGS, "--progress-bar", "off"], { log, env, timeout: 30 * 60000 }) !== 0) return { ok: false, error: "pip could not install its packages - see the log above" };
    fs.writeFileSync(p.marker("packages"), new Date().toISOString());
  } else log("[ok] its Python packages", false);
  const H = Object.assign({}, ctx, { env });
  for (const it of ITEMS) {
    if (!picks.includes(it.id)) { if (!ckptOf(it.id, ctx.base)) log(`[--] ${it.label}: not ticked - skipped`, false); continue; }
    if (ckptOf(it.id, ctx.base)) { log(`[ok] ${it.label}`, false); continue; }
    let file = "";
    const grab = (l, e) => { const t = String(l).trim(); if (/\.pt$/.test(t) && /[\\/]/.test(t)) file = t; log(l, e); };   // hf_hub_download prints its path
    const g = await SA().hfGet(Object.assign({}, H, { log: grab }), v.python, dl(it.file), `${it.label} (${HF})`);
    if (g.error) return { ok: false, missing: missing(ctx.base), error: "could not download DeFormer-" + it.id.toUpperCase() + " - " + GATED };
    if (!file) file = await capture(run, v.python, dl(it.file), env);
    if (!has(file)) return { ok: false, missing: missing(ctx.base), error: `${it.file} downloaded but its path was not found - Install again` };
    fs.writeFileSync(p.marker("w_" + it.id), file);
  }
  log(`[ok] 🎼 12 stems installed: ${p.dir}. Edit Booth ▸ pick a layer with a song ▸ 🎼 12 stems`, false);
  return { ok: true };
}
/** the last line a python -c printed (hf_hub_download's path - it is already in the cache, so this is quick) */
async function capture(run, python, code, env) {
  let last = "";
  await run(python, ["-c", code], { env, timeout: 10 * 60000, log: (l) => { const s = String(l).trim(); if (/\.pt$/.test(s)) last = s; } });
  return last;
}
function remove() {
  return async (log) => {
    const d = paths().dir;
    log(`[..] removing ${d} (the weights stay in the Hugging Face cache)`, false);
    const ok = require("./setupPacks").safeRm(d, log);
    return ok ? { ok: true } : { ok: false, error: `could not remove ${d} - close anything using it and try again` };
  };
}

module.exports = { REPO, HF, TORCH, PKGS, STEMS, NICE, ITEMS, NOTICE, GATED, LINKS, paths, missing, haveModels, ckptOf, ready, status, install, remove };
