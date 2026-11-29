// bitGen Studio — lib/lookAddon.js (3.37.0, EDITOR-GAP Round 2 item 5): 🎯 AI FOCUS and 🙂 FACE RETOUCH on video - the parts.
// Settings ▸ Add-ons ▸ 🎯 Focus & face retouch, or the Download / Cancel box the first time a clip asks for one (only the part
// it needs, only when missing - THE RULE of 3.32.0). Into <app>/look/:
//   .venv          Python 3.10 - 3.13: onnxruntime, opencv-python-headless, numpy, huggingface_hub (~90 MB, no PyTorch) -
//                  scripts/look_fx.py is its program; it runs on the CPU (onnxruntime's CPU build)
//   depth/         Depth Anything V2 SMALL as ONNX (onnx-community/depth-anything-v2-small, onnx/model.onnx, 99 MB) - the
//                  Small one only: it is Apache-2.0 (Base / Large are CC-BY-NC - never used)
//   face/          YuNet (opencv/face_detection_yunet, face_detection_yunet_2023mar.onnx, 0.2 MB, MIT) - OpenCV's own face
//                  detector, run by cv2.FaceDetectorYN
//   ITEMS · paths(base) · present(id, base) · status(base) · install(log, picks, deps) · remove(log)
"use strict";
const fs = require("fs");
const path = require("path");
const core = require("./core");
const X = require("./setupExec");
const SA = () => require("./speechAddons");

const PKGS = ["onnxruntime>=1.17", "opencv-python-headless>=4.10", "numpy", "huggingface_hub"];
const ITEMS = [
  { id: "depth", label: "🎯 Focus - Depth Anything V2 Small (depth)", size: "99 MB + the shared packages (~90 MB)", dflt: true,
    repo: "onnx-community/depth-anything-v2-small", file: "onnx/model.onnx", sub: "depth", licence: "Apache-2.0 (the Small model only)" },
  { id: "face", label: "🙂 Face retouch - YuNet (faces)", size: "0.2 MB + the shared packages (~90 MB)", dflt: true,
    repo: "opencv/face_detection_yunet", file: "face_detection_yunet_2023mar.onnx", sub: "face", licence: "MIT (OpenCV Zoo)" },
];
const LINKS = [{ kind: "pack", label: "ONNX Runtime + OpenCV (MIT / Apache-2.0)", url: "https://onnxruntime.ai", dest: "look/.venv" },
               { kind: "model", label: "onnx-community/depth-anything-v2-small (Apache-2.0)", url: "https://huggingface.co/onnx-community/depth-anything-v2-small", dest: "look/depth" },
               { kind: "model", label: "opencv/face_detection_yunet (MIT)", url: "https://huggingface.co/opencv/face_detection_yunet", dest: "look/face" }];
const has = (p) => { try { return fs.statSync(p).size > 0; } catch { return false; } };
const item = (id) => ITEMS.find((i) => i.id === id) || null;

function paths(base) {
  const b = base || process.env.BITGEN_ADDON_BASE || core.BASE, dir = path.join(b, "look"), venv = path.join(dir, ".venv");
  return { dir, venv, python: SA().venvPy(venv), marker: path.join(dir, ".packages.ok"),
           depth: path.join(dir, "depth", "onnx", "model.onnx"), face: path.join(dir, "face", "face_detection_yunet_2023mar.onnx") };
}
function present(id, base) { const p = paths(base); return has(p.python) && has(p.marker) && has(p[id]); }
function status(base) {
  const items = ITEMS.map((i) => ({ id: i.id, label: i.label, size: i.size, dflt: i.dflt, present: present(i.id, base) }));
  const have = items.filter((i) => i.present);
  return { installed: have.length > 0, items,
           note: have.length ? have.map((i) => i.label.replace(/ - .*$/, "")).join(", ") + " ready · " + paths(base).dir : "not installed - each part downloads the first time a clip asks for it" };
}
async function install(log, picks, deps) {
  const d = deps || {}, run = d.run || X.run, p = paths(d.base);
  const want = (Array.isArray(picks) && picks.length ? picks : ITEMS.map((i) => i.id)).filter(item);
  if (!want.length) return { ok: false, error: "pick 🎯 Focus or 🙂 Face retouch" };
  const m = d.machine || (() => { const SR = require("./setupRun"); let gpu = {}; try { gpu = require("./setupGpu").detect(); } catch { gpu = {}; } return { python: SR.appPython(), gpu, env: SR.env() }; })();
  const ctx = Object.assign({ log, run }, m), env = SA().envOf(ctx);
  fs.mkdirSync(p.dir, { recursive: true });
  const v = await (d.venvFor || require("./pyVersion").venvFor)(ctx, { venv: p.venv, want: "3.11", range: "3.10 - 3.13", fits: (x) => x >= 10 && x <= 13, label: "Focus & face retouch", why: "onnxruntime's wheels" });
  if (v.error) return { ok: false, error: v.error };
  if (!has(p.marker)) {
    log("[..] onnxruntime, OpenCV and numpy (~90 MB)", false);
    if (await run(v.python, ["-m", "pip", "install", ...PKGS, "--progress-bar", "off"], { log, env, timeout: 30 * 60000 }) !== 0) return { ok: false, error: "pip could not install onnxruntime / OpenCV - see the log above" };
    fs.writeFileSync(p.marker, new Date().toISOString());
  } else log("[ok] its Python packages", false);
  for (const id of want) {
    const it = item(id);
    if (has(p[id])) { log(`[ok] ${it.label} is already here`, false); continue; }
    const code = `from huggingface_hub import hf_hub_download\nprint(hf_hub_download(${JSON.stringify(it.repo)}, ${JSON.stringify(it.file)}, local_dir=${JSON.stringify(path.join(p.dir, it.sub))}))\n`;
    const g = await (d.hfGet || SA().hfGet)(Object.assign({}, ctx, { env }), v.python, code, `${it.label} (${it.repo}, ${it.licence})`);
    if (g.error) return { ok: false, error: g.error };
  }
  const missing = want.filter((id) => !present(id, d.base));
  if (missing.length) return { ok: false, error: "the install finished but " + missing.join(", ") + " is missing - try again" };
  log(`[ok] ${want.map((id) => item(id).label.replace(/ - .*$/, "")).join(" + ")} installed: ${p.dir}`, false);
  return { ok: true };
}
async function remove(log) {
  const dir = paths().dir;
  log(`[..] removing ${dir}`, false);
  return require("./setupPacks").safeRm(dir, log) ? { ok: true } : { ok: false, error: `could not remove ${dir}` };
}
module.exports = { PKGS, ITEMS, LINKS, paths, present, status, install, remove };
