// bitGen Studio — lib/d3v311Graph.js (3.477.0): the ComfyUI graph of 💎 Fine detail on Direct3D-V3 1.1 - ComfyUI's BUILT-IN nodes
// (0.49.0+: comfy_extras/nodes_direct3d_v3.py), so no venv, no flash-attn and no gated DINOv3 download any more.
// Tim: "can you update direct 3d in sketcher please, https://github.com/pixelartistry/PixelArtistry-Direct3D-V3-1.1" - that pack's
// workflows (MIT) run 1.1 in ComfyUI; its settings are the ones used here: each stage its own model with CFG Override 4 from 10 % to
// 90 % of the steps, KSampler cfg 1 / lcm / simple, 15 steps a stage, PyTorch attention on the 1536 model, the raw surface then
// Remesh (solid, fill 20) and Decimate (midpoint). The rough model is bitGen's own (a project .glb - 🧊 Convert to 3D or yours):
// Load 3D (Advanced) reads it from ComfyUI's input/3d, Get 3D Components makes it a MESH (the same frame SaveGLB wrote it in).
//   STAGES                     [512, 1024, 1536]
//   files(o)                   {dino, bg, unet: {512, 1024, 1536}} - the file names (int8 when o.low)
//   classes()                  the node classes it needs (the worker checks them against ComfyUI)
//   build(o) -> API graph      o = {picture, model, resolution, steps, cfg, seed, faces (0 = all), close, low, prefix}
//                              picture / model: the names ComfyUI gave the uploads ("{{PICTURE}}" / "{{MODEL}}" until then)
"use strict";
const STAGES = [512, 1024, 1536];
const CLASSES = ["LoadImage", "LoadBackgroundRemovalModel", "RemoveBackground", "CLIPVisionLoader", "Load3DAdvanced", "Get3DComponents",
  "Direct3DV3Conditioning", "Direct3DV3UpsampleStage", "Direct3DV3Decode", "UNETLoader", "CFGOverride", "ModelAttentionBackend", "KSampler",
  "RemeshMesh", "DecimateMesh", "SaveGLB"];

function files(o) {
  const low = !!(o && o.low);
  const unet = {}; for (const r of STAGES) unet[r] = `direct3d_v3_1.1_${r}_${low ? "int8_convrot" : "bf16"}.safetensors`;
  return { dino: "dino_v3_vit_h_bf16.safetensors", bg: "birefnet.safetensors", unet };
}
const classes = () => CLASSES.slice();
const int = (x, lo, hi, d) => { const n = Math.round(+x); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

function build(o) {
  const x = o || {};
  const res = STAGES.includes(+x.resolution) ? +x.resolution : 1024;
  const steps = int(x.steps, 1, 50, 15), seed = int(x.seed, 0, 2 ** 31 - 1, 2026);
  const cfg = Number.isFinite(+x.cfg) ? Math.min(15, Math.max(0, +x.cfg)) : 4;
  const F = files(x), g = {};
  g.pic = { class_type: "LoadImage", inputs: { image: x.picture || "{{PICTURE}}" }, _meta: { title: "the picture" } };
  g.bgm = { class_type: "LoadBackgroundRemovalModel", inputs: { bg_removal_name: F.bg } };
  g.mask = { class_type: "RemoveBackground", inputs: { bg_removal_model: ["bgm", 0], image: ["pic", 0] }, _meta: { title: "its cut-out" } };
  g.dino = { class_type: "CLIPVisionLoader", inputs: { clip_name: F.dino } };
  g.m3d = { class_type: "Load3DAdvanced", inputs: { model_file: x.model || "{{MODEL}}", viewport_state: {}, width: 1024, height: 1024 }, _meta: { title: "the rough model" } };
  g.mesh = { class_type: "Get3DComponents", inputs: { model_3d: ["m3d", 0] } };
  g.cond = { class_type: "Direct3DV3Conditioning", inputs: { clip_vision: ["dino", 0], resolution: "512", mesh: ["mesh", 0], front_image: ["pic", 0], front_mask: ["mask", 0] } };
  let prev = "cond";
  for (const r of STAGES.filter((s) => s <= res)) {
    if (r > 512) { g["up" + r] = { class_type: "Direct3DV3UpsampleStage", inputs: { positive: [prev, 0], samples: ["ks" + (r === 1024 ? 512 : 1024), 0], resolution: String(r) } }; prev = "up" + r; }
    g["unet" + r] = { class_type: "UNETLoader", inputs: { unet_name: F.unet[r], weight_dtype: "default" }, _meta: { title: "Direct3D-V3 1.1 · " + r } };
    let model = ["unet" + r, 0];
    if (r === 1536) { g.attn1536 = { class_type: "ModelAttentionBackend", inputs: { model, attention: "pytorch attention" } }; model = ["attn1536", 0]; }
    g["cfg" + r] = { class_type: "CFGOverride", inputs: { model, cfg, start_percent: 0.1, end_percent: 0.9 } };
    g["ks" + r] = { class_type: "KSampler", inputs: { model: ["cfg" + r, 0], seed, steps, cfg: 1, sampler_name: "lcm", scheduler: "simple", positive: [prev, 0], negative: [prev, 1], latent_image: [prev, 2], denoise: 1 }, _meta: { title: "stage " + r } };
  }
  g.dec = { class_type: "Direct3DV3Decode", inputs: { samples: ["ks" + res, 0] } };
  let out = ["dec", 0];
  if (x.close !== false) {
    g.remesh = { class_type: "RemeshMesh", inputs: { mesh: out, resolution: res, sign_mode: "solid", "sign_mode.fill": 20, "sign_mode.qef": false, band: 1, project_back: 0, fix_poles: false, smooth_iters: 0, drop_small_components: 0, precluster_max_verts: 20000000 }, _meta: { title: "one closed solid" } };
    out = ["remesh", 0];
  }
  const faces = x.faces === "all" || +x.faces === 0 ? 0 : int(x.faces, 10000, 50000000, 500000);
  if (faces) { g.dec2 = { class_type: "DecimateMesh", inputs: { mesh: out, target_face_count: faces, placement_mode: "midpoint" } }; out = ["dec2", 0]; }
  g.save = { class_type: "SaveGLB", inputs: { mesh: out, filename_prefix: x.prefix || "bitgen_detail/model" } };
  return g;
}

module.exports = { STAGES, files, classes, build };
