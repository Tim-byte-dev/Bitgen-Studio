// bitGen Studio — lib/speakersAddon.js (3.33.0, EDITOR-GAP Round 2 item 2): 🗣 SPEAKER DETECTION - who speaks when.
// Settings ▸ Add-ons ▸ 🗣 Speaker detection, or the Download / Cancel box the first time captions are made per speaker
// (downloaded only then). Into <app>/speakers/: .venv (Python 3.10 - 3.12, PyTorch + torchaudio + SpeechBrain) and ecapa/
// (speechbrain/spkrec-ecapa-voxceleb - the voice fingerprint model, Apache-2.0, ~80 MB, not gated). It runs on the CPU too
// (a few seconds a minute of speech); scripts/speakers_local.py is its program.
//   paths(base), present(base), status(base), install(log, deps), remove(log)
"use strict";
const fs = require("fs");
const path = require("path");
const core = require("./core");
const X = require("./setupExec");
const SA = () => require("./speechAddons");

const HF = "speechbrain/spkrec-ecapa-voxceleb";
const TORCH = ["torch==2.7.1", "torchaudio==2.7.1"];
const PKGS = ["speechbrain>=1.0.0,<2", "huggingface_hub", "numpy", "soundfile"];
const LINKS = [{ kind: "pack", label: "SpeechBrain (Apache-2.0)", url: "https://github.com/speechbrain/speechbrain", dest: "speakers/.venv" },
               { kind: "model", label: HF + " (Hugging Face, Apache-2.0)", url: "https://huggingface.co/" + HF, dest: "speakers/ecapa" }];
const has = (p) => { try { return fs.statSync(p).size > 0; } catch { return false; } };

function paths(base) {
  const b = base || process.env.BITGEN_ADDON_BASE || core.BASE, dir = path.join(b, "speakers"), venv = path.join(dir, ".venv");
  return { dir, venv, python: SA().venvPy(venv), model: path.join(dir, "ecapa"), marker: path.join(dir, ".packages.ok") };
}
function present(base) { const p = paths(base); return has(p.python) && has(p.marker) && has(path.join(p.model, "hyperparams.yaml")) && has(path.join(p.model, "embedding_model.ckpt")); }
function status(base) {
  return present(base) ? { installed: true, note: "ready - 🗣 per speaker in the timeline's 💬 Captions · " + paths(base).dir }
    : { installed: false, note: "not installed - it downloads the first time you make captions per speaker (~2 GB with PyTorch)" };
}
async function install(log, deps) {
  const d = deps || {}, run = d.run || X.run, p = paths(d.base);
  const m = d.machine || (() => { const SR = require("./setupRun"); let gpu = {}; try { gpu = require("./setupGpu").detect(); } catch { gpu = {}; } return { python: SR.appPython(), gpu, env: SR.env() }; })();
  const ctx = Object.assign({ log, run }, m), env = SA().envOf(ctx);
  fs.mkdirSync(p.dir, { recursive: true });
  const v = await (d.venvFor || require("./pyVersion").venvFor)(ctx, { venv: p.venv, want: "3.11", range: "3.10 - 3.12", fits: (x) => x >= 10 && x <= 12, label: "Speaker detection", why: "SpeechBrain's PyTorch wheels" });
  if (v.error) return { ok: false, error: v.error };
  if (!has(p.marker)) {
    const t = await (d.installTorch || SA().installTorch)(Object.assign({}, ctx, { env }), v.python, TORCH); if (t.error) return { ok: false, error: t.error };
    log(`[..] SpeechBrain and its packages`, false);
    if (await run(v.python, ["-m", "pip", "install", ...PKGS, "--progress-bar", "off"], { log, env, timeout: 30 * 60000 }) !== 0) return { ok: false, error: "pip could not install SpeechBrain - see the log above" };
    fs.writeFileSync(p.marker, new Date().toISOString());
  } else log("[ok] its Python packages", false);
  if (!has(path.join(p.model, "embedding_model.ckpt"))) {
    const code = `from huggingface_hub import snapshot_download\nprint(snapshot_download(${JSON.stringify(HF)}, local_dir=${JSON.stringify(p.model)}))\n`;
    const g = await (d.hfGet || SA().hfGet)(Object.assign({}, ctx, { env }), v.python, code, "the voice fingerprint model (" + HF + ")");
    if (g.error) return { ok: false, error: g.error };
  } else log("[ok] the voice fingerprint model", false);
  if (!present(d.base)) return { ok: false, error: "the install finished but the model or packages are missing - try again" };
  log(`[ok] Speaker detection installed: ${p.dir}`, false);
  return { ok: true };
}
async function remove(log) {
  const dir = paths().dir;
  log(`[..] removing ${dir}`, false);
  return require("./setupPacks").safeRm(dir, log) ? { ok: true } : { ok: false, error: `could not remove ${dir}` };
}
module.exports = { HF, TORCH, PKGS, LINKS, paths, present, status, install, remove };
