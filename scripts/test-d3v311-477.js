#!/usr/bin/env node
/* 3.477.0 - Tim (21 Dec): "can you update direct 3d in sketcher please, https://github.com/pixelartistry/PixelArtistry-Direct3D-V3-1.1".
 * Direct3D-V3 1.1 is built into ComfyUI 0.49.0+: 💎 Fine detail's default engine is now a ComfyUI job (lib/d3v311Graph.js - the graph,
 * lib/d3v311Addon.js - Settings ▸ Add-ons ▸ 💎 Fine detail 1.1 = Comfy-Org's model files only, misc/d3v311_worker.py - the job,
 * routes/d3v3.js engine "comfy" | "own"). The graph's input names were checked against ComfyUI 0.49.0's own node source when written. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os"), cp = require("child_process");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const G = require(path.join(ROOT, "lib", "d3v311Graph.js")), A = require(path.join(ROOT, "lib", "d3v311Addon.js"));
const Models = require(path.join(ROOT, "lib", "setupModels.js"));
const byCls = (g, c) => Object.keys(g).filter((k) => g[k].class_type === c);
(async () => {
  try {
    /* 1 the graph */
    const g = G.build({ resolution: 1536, steps: 15, cfg: 4, seed: 7, faces: 500000, picture: "p.png", model: "3d/m.glb", prefix: "bitgen_detail/vase" });
    check("1536: three stages, each its own 1.1 model (512 / 1024 / 1536 bf16)", byCls(g, "UNETLoader").map((k) => g[k].inputs.unet_name).join() === "direct3d_v3_1.1_512_bf16.safetensors,direct3d_v3_1.1_1024_bf16.safetensors,direct3d_v3_1.1_1536_bf16.safetensors");
    check("...the cascade: Conditioning at 512 (picture + its cut-out + DINOv3 + the rough MESH), Upsample 1024 then 1536, each from the stage before",
      g.cond.inputs.resolution === "512" && JSON.stringify(g.cond.inputs.mesh) === '["mesh",0]' && JSON.stringify(g.cond.inputs.front_mask) === '["mask",0]' && g.dino.inputs.clip_name === "dino_v3_vit_h_bf16.safetensors"
      && JSON.stringify(g.up1024.inputs.samples) === '["ks512",0]' && JSON.stringify(g.up1536.inputs.samples) === '["ks1024",0]' && JSON.stringify(g.up1536.inputs.positive) === '["up1024",0]' && JSON.stringify(g.dec.inputs.samples) === '["ks1536",0]');
    check("...the 1.1 pack's settings: CFG Override 4 from 10 % to 90 %, KSampler cfg 1 / lcm / simple / 15 steps, PyTorch attention on the 1536 model",
      ["512", "1024", "1536"].every((r) => g["cfg" + r].inputs.cfg === 4 && g["cfg" + r].inputs.start_percent === 0.1 && g["cfg" + r].inputs.end_percent === 0.9 && g["ks" + r].inputs.cfg === 1 && g["ks" + r].inputs.sampler_name === "lcm" && g["ks" + r].inputs.scheduler === "simple" && g["ks" + r].inputs.steps === 15 && g["ks" + r].inputs.seed === 7)
      && g.attn1536.inputs.attention === "pytorch attention" && JSON.stringify(g.cfg1536.inputs.model) === '["attn1536",0]');
    check("...the rough model: Load 3D (Advanced) from input/3d -> Get 3D Components (a MESH)", g.m3d.inputs.model_file === "3d/m.glb" && JSON.stringify(g.mesh.inputs.model_3d) === '["m3d",0]' && typeof g.m3d.inputs.viewport_state === "object");
    check("...one closed solid: Remesh (solid, fill 20 - its sub-inputs as sign_mode.*) at the stage's size, then Decimate to 500 000 (midpoint), SaveGLB",
      g.remesh.inputs.sign_mode === "solid" && g.remesh.inputs["sign_mode.fill"] === 20 && g.remesh.inputs.resolution === 1536 && g.dec2.inputs.target_face_count === 500000 && g.dec2.inputs.placement_mode === "midpoint" && JSON.stringify(g.save.inputs.mesh) === '["dec2",0]' && g.save.inputs.filename_prefix === "bitgen_detail/vase");
    const g2 = G.build({ resolution: 512, faces: "all", close: false, low: true });
    check("512, all faces, not closed, Low memory: one stage on the int8 file, the raw surface straight to SaveGLB", byCls(g2, "UNETLoader").length === 1 && g2.unet512.inputs.unet_name === "direct3d_v3_1.1_512_int8_convrot.safetensors" && !g2.remesh && !g2.dec2 && JSON.stringify(g2.save.inputs.mesh) === '["dec",0]' && g2.pic.inputs.image === "{{PICTURE}}" && g2.m3d.inputs.model_file === "{{MODEL}}");
    const all = new Set(Object.values(g).map((n) => n.class_type));
    check("classes(): every node class the graph uses (the worker checks them against ComfyUI)", [...all].every((c) => G.classes().includes(c)));
    const links = Object.values(g).flatMap((n) => Object.values(n.inputs).filter((v) => Array.isArray(v) && v.length === 2 && typeof v[0] === "string"));
    check("every link points at a node of the graph", links.every((l) => g[l[0]]), links.filter((l) => !g[l[0]]));

    /* 2 the add-on */
    const cat = JSON.parse(fs.readFileSync(path.join(ROOT, "lib", "modelCatalog.json"), "utf8"));
    const ids = ["d3v311_dino", "d3v311_512", "d3v311_1024", "d3v311_1536", "d3v311_512_int8", "d3v311_1024_int8", "d3v311_1536_int8"];
    check("the model list: Comfy-Org/Direct3D-v3's files (no account), each in its ComfyUI folder", ids.every((id) => { const m = cat.models.find((x) => x.id === id); return m && m.repo === "Comfy-Org/Direct3D-v3" && (/^clip_vision\//.test(m.file) ? m.dest === "comfy/clip_vision" : m.dest === "comfy/diffusion_models"); }));
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "d311-")), pl = { ok: true, models: tmp };
    try {
      const s0 = A.status(pl);
      check("status: not installed; base (512 + DINOv3) + BiRefNet needed, 1024 ticked, 1536 and Low memory files not", !s0.installed && s0.items.filter((i) => i.need).map((i) => i.id).join() === "base,bg" && s0.items.filter((i) => i.dflt).map((i) => i.id).join() === "base,bg,s1024", s0.items);
      const got = [];
      const put = (m) => { const p = Models.destPath(m, { comfyModels: tmp, app: ROOT }); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, "x"); };
      const r = await A.install(() => {}, ["s1024"], { place: pl, download: async (m) => { put(m); got.push(m.id); return { ok: true }; } });
      check("install (the defaults): the 512 stage, DINOv3, BiRefNet, the 1024 stage", r.ok && got.join() === "d3v311_512,d3v311_dino,birefnet,d3v311_1024", got);
      const h = A.have(pl);
      check("have(): ok, stages 512 + 1024, no Low memory files", h.ok && h.stages.join() === "512,1024" && !h.low, h);
      const pic = path.join(tmp, "p.png"), glb = path.join(tmp, "vase_rough.glb"); fs.writeFileSync(pic, "x"); fs.writeFileSync(glb, "glTF");
      const j = A.jobParams(pic, glb, { resolution: 1536, low: true, faces: 200000 }, pl);
      check("a job asked at 1536 + Low memory with neither there: made at 1024 on the full files, both said", j.params && j.params.resolution === 1024 && j.params.graph.unet1024.inputs.unet_name === "direct3d_v3_1.1_1024_bf16.safetensors" && !j.params.graph.unet1536 && /int8 files are not all there/.test(j.note) && /1536 stage is not installed - made at 1024/.test(j.note), j.note);
      check("...mode d3v311, <name> without _rough, models3d, the classes + files for the worker", j.params.mode === "d3v311" && j.params.name === "vase" && j.params.classes.includes("Direct3DV3Conditioning") && j.params.files.dino === "dino_v3_vit_h_bf16.safetensors" && j.params.graph.save.inputs.filename_prefix === "bitgen_detail/vase");
      fs.writeFileSync(glb.replace(".glb", ".ply"), "ply");
      check("a .ply rough model refused (Get 3D Components reads glb / gltf / obj / stl)", /\.glb \/ \.gltf \/ \.obj \/ \.stl/.test(A.jobParams(pic, glb.replace(".glb", ".ply"), {}, pl).error || ""), A.jobParams(pic, glb.replace(".glb", ".ply"), {}, pl));
      const none = A.jobParams(pic, glb, {}, { ok: true, models: tmp + "-none" });
      check("not installed: {error, missing} -> the route answers 409 needs d3v311", /not installed/.test(none.error) && none.missing, none);
      const rm = []; await A.remove((l) => rm.push(l), pl);
      check("remove: its files go, BiRefNet stays (🧊 Convert to 3D uses it)", !A.have(pl).stages.length && Models.present(Models.byId("birefnet"), { comfyModels: tmp, app: ROOT }), rm);
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
    check("add-ons list: 💎 Fine detail 1.1 (ComfyUI) registered; the older one says 1.0", require(path.join(ROOT, "lib", "addons.js")).LIST.some((a) => a.id === "d3v311" && /1\.1/.test(a.label)) && /1\.0/.test(require(path.join(ROOT, "lib", "addons.js")).LIST.find((a) => a.id === "d3v3").label));
    check("the job runs misc/d3v311_worker.py (lib/core.js)", /d3v311: "d3v311_worker\.py"/.test(fs.readFileSync(path.join(ROOT, "lib", "core.js"), "utf8")) && fs.existsSync(path.join(ROOT, "misc", "d3v311_worker.py")));

    /* 3 the worker's pure parts (Python) */
    const py = ["python3", "python"].find((p) => { try { cp.execFileSync(p, ["-c", "1"]); return true; } catch { return false; } });
    if (py) {
      const code = "import sys, json; sys.path.insert(0, sys.argv[1]); sys.path.insert(0, sys.argv[2]); import d3v311_worker as W; g = json.loads(sys.argv[3]);"
        + " f = W.fill(g, 'up.png', '3d/up.glb');"
        + " info = {'UNETLoader': {'input': {'required': {'unet_name': [['direct3d_v3_1.1_512_bf16.safetensors']]}}}, 'CLIPVisionLoader': {'input': {'required': {'clip_name': [['dino_v3_vit_h_bf16.safetensors']]}}}, 'LoadBackgroundRemovalModel': {'input': {'required': {'bg_removal_name': [[]]}}}};"
        + " print(json.dumps([f['pic']['inputs']['image'], f['m3d']['inputs']['model_file'], W.missing_files(info, {'dino': 'dino_v3_vit_h_bf16.safetensors', 'bg': 'birefnet.safetensors'}, g)]))";
      const out = JSON.parse(cp.execFileSync(py, ["-I", "-c", code, path.join(ROOT, "misc"), path.join(ROOT, "scripts"), JSON.stringify(G.build({ resolution: 1024 }))]).toString().trim().split("\n").pop());
      check("worker: the uploads' names put where {{PICTURE}} / {{MODEL}} were; the files ComfyUI does not list named (the 1024 stage, BiRefNet)",
        out[0] === "up.png" && out[1] === "3d/up.glb" && out[2].join() === "diffusion_models/direct3d_v3_1.1_1024_bf16.safetensors,background_removal/birefnet.safetensors", out);
    } else check("worker pure parts (no Python here - skipped)", true);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
