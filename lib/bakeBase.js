// bitGen Studio — lib/bakeBase.js (3.510.0): THE BASE MODEL OF A ⧉ BAKE - what number format it is in, and what a merge without the ComfyUI
// server needs. Tim (22 Dec): "the bake failed … ModelSave … Only Tensors of floating point and complex dtype can require gradients" -
// ComfyUI's Save node cannot write a compressed (int8 …) model it holds on the graphics card. scripts/bake_model.py does it on the processor.
//   kindOf(file) -> {label, compressed}      from the .safetensors header only (a few KB; remembered until the file changes)
//   fileOf(cat, name) -> the full path       direct() -> {python, comfy_dir, script} | null
"use strict";
const fs = require("fs"), path = require("path");
const seen = new Map(), FLOAT = { F64: "fp64", F32: "fp32", F16: "fp16", BF16: "bf16", F8_E4M3: "fp8", F8_E5M2: "fp8" };
function header(file) {
  const fd = fs.openSync(file, "r");
  try {
    const h8 = Buffer.alloc(8); fs.readSync(fd, h8, 0, 8, 0);
    const n = Number(h8.readBigUInt64LE(0)); if (n < 2 || n > 64 * 1024 * 1024) return null;
    const b = Buffer.alloc(n); fs.readSync(fd, b, 0, n, 8); return JSON.parse(b.toString("utf8"));
  } finally { fs.closeSync(fd); }
}
/** a header -> {label: "bf16" | "fp8" | "int8" …, compressed: its weights are whole numbers} - by where most of the bytes are */
function kindOfHeader(h) {
  const by = {};
  for (const [k, t] of Object.entries(h || {})) {
    if (k === "__metadata__" || !t || !t.dtype) continue;
    const o = t.data_offsets || [0, 0]; by[t.dtype] = (by[t.dtype] || 0) + (o[1] - o[0]);
  }
  const top = Object.keys(by).sort((a, b) => by[b] - by[a])[0] || "";
  // some whole-number weights are enough: ComfyUI's Save stops at the first one
  const total = Object.values(by).reduce((a, b) => a + b, 0), whole = (by.I8 || 0) + (by.U8 || 0);
  const compressed = whole > total * 0.02;
  return { label: compressed ? ((by.U8 || 0) > (by.I8 || 0) ? "4-bit" : "int8") : (FLOAT[top] || String(top).toLowerCase()), compressed };
}
function kindOf(file) {
  try {
    if (!/\.(safetensors|sft)$/i.test(file)) return { label: "", compressed: false };
    const st = fs.statSync(file), key = file + "|" + st.size + "|" + st.mtimeMs;
    if (!seen.has(key)) seen.set(key, kindOfHeader(header(file)));
    return seen.get(key);
  } catch { return { label: "", compressed: false }; }
}
function roots(cat, scan) {
  let sc = scan; if (!sc) { try { sc = require("./modelCards").comfyScan(); } catch { sc = {}; } }
  return ((((sc || {}).categories || {})[cat]) || {}).roots || [];
}
function fileOf(cat, name, scan) {
  const rel = String(name).split(/[\\/]/).join(path.sep);
  for (const r of roots(cat, scan)) {
    const f = path.join(typeof r === "string" ? r : (r.dir || r.path || ""), rel);
    try { if (fs.statSync(f).isFile()) return f; } catch { /* the next folder */ }
  }
  return "";
}
const isFile = (f) => { try { return fs.statSync(f).isFile(); } catch { return false; } };
/** ComfyUI's own Python: beside its code or one folder up (portable), or its venv; else the app's (a ComfyUI started by hand with it) */
function pythonOf(d) {
  const win = process.platform === "win32", exe = win ? "python.exe" : "python";
  for (const at of [d, path.dirname(d)]) {
    for (const p of ["python_embeded", win ? "venv/Scripts" : "venv/bin", win ? ".venv/Scripts" : ".venv/bin"]) { const f = path.join(at, p, exe); if (isFile(f)) return f; }
  }
  return require("./core").getConfig().python || "";
}
/** what scripts/bake_model.py is run with: ComfyUI's own Python and its folder (null = no ComfyUI on this computer) */
function direct(dir) {
  const core = require("./core");
  let at = dir; if (!at) { try { at = require("./comfyDetect").scanTarget((core.getConfig().engine || {}).comfy || {}).dirAbs; } catch { at = ""; } }   // not set in Settings: the one found on this computer
  const d = at ? [at, path.join(at, "ComfyUI")].find((x) => isFile(path.join(x, "main.py"))) : "";
  const python = d ? pythonOf(d) : "";
  return python ? { python, comfy_dir: d, script: path.join(core.BASE, "scripts", "bake_model.py") } : null;
}
module.exports = { kindOfHeader, kindOf, fileOf, direct };
