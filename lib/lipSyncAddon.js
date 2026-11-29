// bitGen Studio — lib/lipSyncAddon.js (3.32.0, EDITOR-GAP Round 2 item 1b): 👄 LIP SYNC engines for 🌐 Dub. Tim: "add both,
// give the user options, only dl when user selects one to use and it is missing". Three choices, each downloaded only when
// it is picked and not here (Settings ▸ Add-ons ▸ 👄 Lip sync lists them; the Dub dialog's Download / Cancel box asks):
//   latentsync16  LatentSync 1.6 (ByteDance, Apache-2.0) - the sharpest teeth and lips (trained at 512 x 512); 18 GB of VRAM
//   latentsync15  LatentSync 1.5 - the same code, its 256 model: 8 GB of VRAM
//   musetalk      MuseTalk 1.5 (Tencent Music Lyra Lab, MIT) - the fastest; it needs OpenMMLab's mmcv / mmdet / mmpose,
//                 which may have to be built on some systems (the install says so in words if it cannot)
// Into <app>/lipsync/: latentsync/ (one code + one Python for both LatentSync models: checkpoints/latentsync_unet.pt = 1.6,
// checkpoints/latentsync_unet_1.5.pt = 1.5, checkpoints/whisper/tiny.pt) and musetalk/ (code, its models/ and its Python).
//   ITEMS, paths(base), present(id, base), status(base), install(log, picks, deps), remove(log), reqLines(text) (pure)
"use strict";
const fs = require("fs");
const path = require("path");
const core = require("./core");
const X = require("./setupExec");
const SA = () => require("./speechAddons");

const TORCH = ["torch==2.7.1", "torchvision==0.22.1", "torchaudio==2.7.1"];   // cu128 wheels exist: RTX 50 runs
const ITEMS = [
  { id: "latentsync16", engine: "latentsync", label: "LatentSync 1.6 (sharpest - 18 GB of VRAM)", size: "~6 GB (its Python + PyTorch) + the 1.6 model (~5 GB)", dflt: true,
    licence: "Apache-2.0", hf: "ByteDance/LatentSync-1.6", unet: "latentsync_unet.pt" },
  { id: "latentsync15", engine: "latentsync", label: "LatentSync 1.5 (8 GB of VRAM)", size: "~6 GB (its Python + PyTorch, shared with 1.6) + the 1.5 model (~5 GB)",
    licence: "Apache-2.0", hf: "ByteDance/LatentSync-1.5", unet: "latentsync_unet_1.5.pt" },
  { id: "musetalk", engine: "musetalk", label: "MuseTalk 1.5 (fastest - a smaller card)", size: "~7 GB (its Python, PyTorch, OpenMMLab) + its models (~3 GB)",
    licence: "MIT" },
];
const REPOS = { latentsync: "https://github.com/bytedance/LatentSync", musetalk: "https://github.com/TMElyralab/MuseTalk" };
const DROP = /^(torch|torchvision|torchaudio|gradio|xformers|triton|mmcv|mmdet|mmpose|mmengine|openmim)\b/i;
const LINKS = [
  { kind: "pack", label: "LatentSync (GitHub, Apache-2.0)", url: REPOS.latentsync, dest: "lipsync/latentsync" },
  { kind: "model", label: "ByteDance/LatentSync-1.6 / -1.5 (Hugging Face)", url: "https://huggingface.co/ByteDance/LatentSync-1.6", dest: "lipsync/latentsync/checkpoints" },
  { kind: "pack", label: "MuseTalk (GitHub, MIT)", url: REPOS.musetalk, dest: "lipsync/musetalk" },
  { kind: "model", label: "TMElyralab/MuseTalk + sd-vae-ft-mse, whisper-tiny, DWPose, face-parse (Hugging Face)", url: "https://huggingface.co/TMElyralab/MuseTalk", dest: "lipsync/musetalk/models" },
];
const item = (id) => ITEMS.find((i) => i.id === id) || null;
const has = (p) => { try { return fs.statSync(p).size > 0; } catch { return false; } };

function paths(base) {
  const b = base || process.env.BITGEN_ADDON_BASE || core.BASE, root = path.join(b, "lipsync");
  const eng = (e) => { const dir = path.join(root, e), venv = path.join(dir, ".venv"); return { dir, src: dir, venv, python: SA().venvPy(venv), marker: (k) => path.join(dir, "." + k + ".ok") }; };
  return { root, latentsync: eng("latentsync"), musetalk: eng("musetalk") };
}
/** the files one choice needs */
function files(id, base) {
  const p = paths(base), it = item(id); if (!it) return [];
  if (it.engine === "latentsync") return [path.join(p.latentsync.dir, "scripts", "inference.py"), path.join(p.latentsync.dir, "checkpoints", it.unet), path.join(p.latentsync.dir, "checkpoints", "whisper", "tiny.pt"), p.latentsync.marker("packages"), p.latentsync.python];
  const m = path.join(p.musetalk.dir, "models");
  return [path.join(p.musetalk.dir, "scripts", "inference.py"), path.join(m, "musetalkV15", "unet.pth"), path.join(m, "musetalkV15", "musetalk.json"), path.join(m, "sd-vae-ft-mse", "config.json"),
    path.join(m, "whisper", "config.json"), path.join(m, "dwpose", "dw-ll_ucoco_384.pth"), path.join(m, "face-parse-bisent", "79999_iter.pth"), path.join(m, "face-parse-bisent", "resnet18-5c106cde.pth"),
    p.musetalk.marker("packages"), p.musetalk.python];
}
function present(id, base) { const f = files(id, base); return f.length > 0 && f.every(has); }
function status(base) {
  const items = ITEMS.map((i) => ({ id: i.id, label: i.label, size: i.size, dflt: !!i.dflt, present: present(i.id, base) }));
  const have = items.filter((i) => i.present);
  return { installed: have.length > 0, items, note: have.length ? have.map((i) => i.label.replace(/ \(.*\)$/, "")).join(", ") + " · " + paths(base).root : "not installed - each choice downloads when you first use it" };
}
function reqLines(text) {
  return String(text || "").split(/\r?\n/).map((l) => l.replace(/#.*$/, "").trim()).filter((l) => l && !/^-/.test(l) && !DROP.test(l));
}

async function engineBase(ctx, e) {
  const log = ctx.log, run = ctx.run || X.run, p = paths(ctx.base)[e], env = SA().envOf(ctx);
  fs.mkdirSync(p.dir, { recursive: true });
  if (!has(path.join(p.dir, "scripts", "inference.py"))) {
    const git = ctx.git === undefined ? X.which("git", require("./setupRun").runtimeDirs()) : ctx.git;
    const fetchRepo = ctx.fetchRepo || require("./setupPacks").fetchRepo;
    log(`[..] the ${e === "musetalk" ? "MuseTalk" : "LatentSync"} code (${REPOS[e]})`, false);
    const tmp = p.dir + ".src";
    fs.rmSync(tmp, { recursive: true, force: true });
    const fr = await fetchRepo(REPOS[e] + ".git", tmp, { log, git, env });
    if (!fr.ok || !has(path.join(tmp, "scripts", "inference.py"))) return { error: `could not fetch ${REPOS[e]}: ` + (fr.error || "scripts/inference.py is not in it") };
    for (const f of fs.readdirSync(tmp)) { const to = path.join(p.dir, f); if (!fs.existsSync(to)) fs.renameSync(path.join(tmp, f), to); }
    fs.rmSync(tmp, { recursive: true, force: true });
  } else log(`[ok] the code is there: ${p.dir}`, false);
  const v = await require("./pyVersion").venvFor(ctx, { venv: p.venv, want: "3.10", range: "3.10 - 3.11", fits: (m) => m >= 10 && m <= 11, label: e === "musetalk" ? "MuseTalk" : "LatentSync", why: "its authors use Python 3.10" });
  if (v.error) return { error: v.error };
  if (!has(p.marker("packages"))) {
    const t = await SA().installTorch(Object.assign({}, ctx, { env }), v.python, TORCH); if (t.error) return { error: t.error };
    let req = []; try { req = reqLines(fs.readFileSync(path.join(p.dir, "requirements.txt"), "utf8")); } catch { req = []; }
    req = [...new Set(req.concat(["huggingface_hub"]))];
    const rf = path.join(p.dir, "requirements-bitgen.txt"); fs.writeFileSync(rf, req.join("\n") + "\n");
    log(`[..] its Python packages (${req.length})`, false);
    if (await run(v.python, ["-m", "pip", "install", "-r", rf, "--progress-bar", "off"], { log, env, timeout: 60 * 60000 }) !== 0) return { error: "pip could not install its packages - see the log above" };
    if (e === "musetalk") {
      log("[..] OpenMMLab (mmengine, mmcv, mmdet, mmpose) for MuseTalk's face landmarks", false);
      const mim = (args) => run(v.python, ["-m", "mim", "install", ...args], { log, env, timeout: 90 * 60000 });
      if (await run(v.python, ["-m", "pip", "install", "openmim", "--progress-bar", "off"], { log, env, timeout: 20 * 60000 }) !== 0
        || await mim(["mmengine"]) !== 0 || await mim(["mmcv>=2.0.1"]) !== 0 || await mim(["mmdet>=3.1.0"]) !== 0 || await mim(["mmpose>=1.1.0"]) !== 0)
        return { error: "MuseTalk needs OpenMMLab's mmcv, and there is no ready-made one for this PyTorch / system (building it needs a C++ compiler and the CUDA toolkit) - use LatentSync instead, or see the log above" };
    }
    fs.writeFileSync(p.marker("packages"), new Date().toISOString());
  } else log("[ok] its Python packages", false);
  return { ok: true, python: v.python, dir: p.dir, env };
}
/** the Python that downloads one choice's models into its folder (pure: tests) */
function modelsCode(it, dir) {
  if (it.engine === "latentsync") {
    const ck = path.join(dir, "checkpoints");
    const code = "import os, shutil\nfrom huggingface_hub import hf_hub_download\n"
      + `ck = ${JSON.stringify(ck)}\nos.makedirs(os.path.join(ck, 'whisper'), exist_ok=True)\n`
      + `p = hf_hub_download(${JSON.stringify(it.hf)}, 'latentsync_unet.pt', local_dir=ck + '/.dl_${it.id}')\nshutil.move(p, os.path.join(ck, ${JSON.stringify(it.unet)}))\n`
      + `w = os.path.join(ck, 'whisper', 'tiny.pt')\nif not os.path.exists(w):\n    q = hf_hub_download(${JSON.stringify(it.hf)}, 'whisper/tiny.pt', local_dir=ck + '/.dl_${it.id}')\n    shutil.move(q, w)\n`
      + `shutil.rmtree(ck + '/.dl_${it.id}', ignore_errors=True)\nprint('ok', ck)\n`;
    return code;
  }
  const m = path.join(dir, "models");
  return "import os, shutil, urllib.request\nfrom huggingface_hub import hf_hub_download\n"
    + `m = ${JSON.stringify(m)}\n`
    + "def get(repo, f, to):\n    dest = os.path.join(m, to)\n    if os.path.exists(dest): return\n    os.makedirs(os.path.dirname(dest), exist_ok=True)\n"
    + "    p = hf_hub_download(repo, f, local_dir=os.path.join(m, '.dl'))\n    shutil.move(p, dest)\n    print('ok', to)\n"
    + "for f in ['musetalkV15/unet.pth', 'musetalkV15/musetalk.json']: get('TMElyralab/MuseTalk', f, f)\n"
    + "for f in ['config.json', 'diffusion_pytorch_model.bin']: get('stabilityai/sd-vae-ft-mse', f, 'sd-vae-ft-mse/' + f)\n"
    + "for f in ['config.json', 'pytorch_model.bin', 'preprocessor_config.json']: get('openai/whisper-tiny', f, 'whisper/' + f)\n"
    + "get('yzd-v/DWPose', 'dw-ll_ucoco_384.pth', 'dwpose/dw-ll_ucoco_384.pth')\n"
    + "get('ManyOtherFunctions/face-parse-bisent', '79999_iter.pth', 'face-parse-bisent/79999_iter.pth')\n"
    + "r = os.path.join(m, 'face-parse-bisent', 'resnet18-5c106cde.pth')\n"
    + "if not os.path.exists(r):\n    urllib.request.urlretrieve('https://download.pytorch.org/models/resnet18-5c106cde.pth', r)\n    print('ok resnet18')\n"
    + "shutil.rmtree(os.path.join(m, '.dl'), ignore_errors=True)\n";
}
async function getModels(ctx, it, b) {
  const tok = ctx.hfToken ? { HF_TOKEN: ctx.hfToken } : {};
  const c2 = Object.assign({}, ctx, { env: Object.assign({}, b.env, tok) });
  const what = it.engine === "latentsync" ? `the ${it.label.replace(/ \(.*\)$/, "")} model (${it.hf})` : "MuseTalk 1.5's models (TMElyralab/MuseTalk, sd-vae-ft-mse, whisper-tiny, DWPose, face-parse-bisent, resnet18)";
  return (ctx.hfGet || SA().hfGet)(c2, b.python, modelsCode(it, b.dir), what);
}

/** picks = the choices to download (only these - nothing else is fetched) */
async function install(log, picks, deps) {
  const d = deps || {};
  const want = (Array.isArray(picks) && picks.length ? picks : ITEMS.filter((i) => i.dflt).map((i) => i.id)).filter((id) => item(id));
  if (!want.length) return { ok: false, error: "pick a lip sync engine" };
  const m = d.machine || (() => { const SR = require("./setupRun"); let gpu = {}; try { gpu = require("./setupGpu").detect(); } catch { gpu = {}; } return { python: SR.appPython(), gpu, env: SR.env() }; })();
  const tok = d.hfToken !== undefined ? d.hfToken : (((core.getConfig() || {}).hf || {}).token || "");
  const ctx = Object.assign({ log, run: d.run || X.run, fetchRepo: d.fetchRepo, git: d.git, base: d.base, hfToken: tok, hfGet: d.hfGet }, m);
  const errors = [];
  for (const id of want) {
    const it = item(id);
    if (present(id, d.base)) { log(`[ok] ${it.label} is already here`, false); continue; }
    log(`[..] ${it.label} - ${it.licence}`, false);
    const b = await (d.engineBase || engineBase)(ctx, it.engine);
    if (b.error) { errors.push(`${it.label}: ${b.error}`); continue; }
    const g = await getModels(ctx, it, b);
    if (g.error) { errors.push(`${it.label}: ${g.error}`); continue; }
    if (!present(id, d.base)) { errors.push(`${it.label}: the download finished but files are missing (${files(id, d.base).filter((f) => !has(f)).map((f) => path.basename(f)).join(", ")})`); continue; }
    log(`[ok] ${it.label} installed`, false);
  }
  return errors.length ? { ok: false, error: errors.join(" · ") } : { ok: true };
}
async function remove(log) {
  const d = paths().root;
  log(`[..] removing ${d}`, false);
  const ok = require("./setupPacks").safeRm(d, log);
  return ok ? { ok: true } : { ok: false, error: `could not remove ${d} - close anything using it and try again` };
}

module.exports = { ITEMS, REPOS, TORCH, LINKS, item, paths, files, present, status, reqLines, modelsCode, install, remove };
