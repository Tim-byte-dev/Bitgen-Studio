#!/usr/bin/env node
/* 3.479.0 - Tim (21 Dec): "can you add this as well please if it is worth it. https://huggingface.co/DataifyResearch/Minimax-h3_Singularity_V3".
 * DataifyResearch's fine-tune of MiniMax H3 Ref2VA (+ FL2VA weights) as its own video style: Settings ▸ Add-ons ▸ H3 Singularity V3
 * (lib/singularityAddon.js), comfy_workflows/h3_singularity_ref2va.json (= H3's ref2va.json, the model file changed), the board renders it. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const rd = (...a) => fs.readFileSync(path.join(ROOT, ...a), "utf8");
(async () => {
  try {
    const wf = JSON.parse(rd("comfy_workflows", "h3_singularity_ref2va.json")), base = JSON.parse(rd("comfy_workflows", "ref2va.json"));
    const diff = Object.keys(base).filter((k) => JSON.stringify(base[k].inputs) !== JSON.stringify((wf[k] || {}).inputs));
    check("the graph: H3's own ref2va, only the model file and the file name prefix changed", Object.keys(wf).length === Object.keys(base).length && diff.sort().join() === "127,92" && wf["127"].inputs.unet_name === "Minimax-h3_Singularity_ref2va_v3_pruned_int8.safetensors" && /H3_Singularity/.test(wf["92"].inputs.filename_prefix), diff);
    const ST = require(path.join(ROOT, "lib", "styles.js")), SD = fs.mkdtempSync(path.join(os.tmpdir(), "st479-"));
    try {
      const made = ST.restoreStarters(SD, ["H3 Singularity V3"], "video"), st = ST.read(SD).find((x) => x.name === "H3 Singularity V3");
      check("the starter video style H3 Singularity V3 - minimax-h3, the shipped graph", made.includes("H3 Singularity V3") && st && st.arch === "minimax-h3" && st.workflow === "comfy_workflows/h3_singularity_ref2va.json", st);
      check("…a character video in it gets the H3 reference prompt and pictures (h3Ref)", require(path.join(ROOT, "lib", "videoStyleKind.js")).h3Ref(st.id, { core: { STYLES_DIR: SD } }) === true);
    } finally { fs.rmSync(SD, { recursive: true, force: true }); }
    const EV = require(path.join(ROOT, "lib", "extendVideo.js"));
    check("the board renders it like H3_Video_Ref with its own graph; the StoryBoard's Workflow list offers it", EV.isRefFlow("H3 Singularity V3") && EV.refWorkflow("H3 Singularity V3") === "h3_singularity_ref2va.json" && /\["H3 Singularity V3", "H3 Singularity V3 · ref2va fine-tune"\]/.test(rd("ext", "videodock", "characters.js")));
    const cat = JSON.parse(rd("lib", "modelCatalog.json")), m = cat.models.find((x) => x.id === "h3_singularity_v3");
    check("the model list: DataifyResearch's pruned int8 file into ComfyUI's diffusion_models (the unpruned 34 GB not offered)", m && m.repo === "DataifyResearch/Minimax-h3_Singularity_V3" && m.file === "Minimax-h3_Singularity_ref2va_v3_pruned_int8.safetensors" && m.dest === "comfy/diffusion_models" && cat.groups.some((g) => g.id === m.group) && !cat.models.some((x) => /Singularity_ref2va_v3_int8/.test(x.file)));
    const A = require(path.join(ROOT, "lib", "singularityAddon.js"));
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sg479-")), pl = { ok: true, models: tmp };
    try {
      const s0 = A.status(pl);
      check("status: not installed; the model + H3's encoder and VAEs (shared); it says it follows the pictures less closely", !s0.installed && s0.items.map((i) => i.id).join() === "model,te,vae" && /follows the reference pictures LESS closely/.test(s0.note) && /Community License/.test(s0.note), s0);
      const got = [];
      const r = await A.install(() => {}, [], { place: pl, styles: () => ["H3 Singularity V3"], download: async (mm) => { const p = require(path.join(ROOT, "lib", "setupModels.js")).destPath(mm, { comfyModels: tmp, app: ROOT }); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, "x"); got.push(mm.id); return { ok: true }; } });
      check("install: the model, H3's encoder and VAEs; then ready", r.ok && got.join() === "h3_singularity_v3,h3_te,h3_vvae,h3_avae" && A.status(pl).installed, got);
      const lg = []; await A.remove((l) => lg.push(l), pl);
      check("remove: the model goes, H3's shared files stay", !A.status(pl).items[0].present && A.status(pl).items[1].present, lg);
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
    check("Settings ▸ Add-ons lists it; the board's note says what it trades", require(path.join(ROOT, "lib", "addons.js")).LIST.some((a) => a.id === "singularity") && /follows the "\s*\+ "pictures less closely/.test(rd("routes", "characters.js").replace(/\n\s*/g, " ")));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
