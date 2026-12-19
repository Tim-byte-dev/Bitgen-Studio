#!/usr/bin/env node
/* 3.474.0 - Tim (20 Dec): "https://comfyui-wiki.com/en/news/2026-12-03-anyflow-2 , just do the minimax ones".
 * NVIDIA's AnyFlow 2 LoRA for MiniMax H3 Ref2VA: Settings ▸ Add-ons ▸ AnyFlow 2 (lib/anyflowAddon.js) downloads the .pt, turns it into a
 * ComfyUI LoRA (scripts/anyflow_convert.py with ComfyUI's Python) and puts back the "H3 AnyFlow (4 steps)" video style
 * (comfy_workflows/h3_anyflow2_ref2va.json = H3's own ref2va graph, the LoRA on, 4 steps, euler, shift 12 / 3). */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os"), cp = require("child_process");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const rd = (...a) => fs.readFileSync(path.join(ROOT, ...a), "utf8");
(async () => {
  try {
    /* 1 the graph */
    const wf = JSON.parse(rd("comfy_workflows", "h3_anyflow2_ref2va.json")), base = JSON.parse(rd("comfy_workflows", "ref2va.json"));
    const byCls = (g, c) => Object.keys(g).filter((k) => g[k].class_type === c);
    const lora = wf[byCls(wf, "LoraLoaderModelOnly")[0]], shift = wf[byCls(wf, "MiniMaxH3SigmaShift")[0]];
    check("the graph: an API graph, H3's own ref2va nodes plus one MiniMaxH3SigmaShift", Object.values(wf).every((v) => v && v.class_type && v.inputs)
      && Object.keys(wf).length === Object.keys(base).length + 1 && byCls(wf, "MiniMaxH3ReferenceToVideo").length === 1 && byCls(wf, "MiniMaxH3SigmaShift").length === 1);
    check("the LoRA switch is on and loads the converted AnyFlow LoRA", wf["146"].inputs.value === true && lora.inputs.lora_name === "anyflow2/anyflow2_h3_ref2va_4step.safetensors", lora);
    check("AnyFlow's own settings: shift 12 (video) / 3 (audio) on the LoRA'd model, 4 steps, euler", shift.inputs.shift_video === 12 && shift.inputs.shift_audio === 3
      && JSON.stringify(shift.inputs.model) === JSON.stringify(["145", 0]) && JSON.stringify(wf["141"].inputs.on_true) === JSON.stringify([byCls(wf, "MiniMaxH3SigmaShift")[0], 0])
      && wf["144"].inputs.value === 4 && wf["123"].inputs.sampler_name === "euler", { shift: shift.inputs, sw: wf["141"].inputs });
    check("...the rest of H3's graph is untouched (same model file, same prompt / reference nodes)", wf["127"].inputs.unet_name === base["127"].inputs.unet_name
      && JSON.stringify(wf[byCls(wf, "MiniMaxH3ReferenceToVideo")[0]].inputs) === JSON.stringify(base[byCls(base, "MiniMaxH3ReferenceToVideo")[0]].inputs));
    check("its own file name prefix (the takes say AnyFlow)", /AnyFlow/.test(JSON.stringify(wf["92"].inputs)));

    /* 2 the style + the board */
    const ST = require(path.join(ROOT, "lib", "styles.js")), SD = fs.mkdtempSync(path.join(os.tmpdir(), "st474-"));
    try {
      const made = ST.restoreStarters(SD, ["H3 AnyFlow (4 steps)"], "video");
      const st = ST.read(SD).find((x) => x.name === "H3 AnyFlow (4 steps)");
      check("the starter video style H3 AnyFlow (4 steps) - minimax-h3, the shipped graph", made.includes("H3 AnyFlow (4 steps)") && st && st.kind === "video" && st.arch === "minimax-h3" && st.workflow === "comfy_workflows/h3_anyflow2_ref2va.json", st);
      check("a character video in it gets the H3 reference prompt and pictures (3.471.0 h3Ref)", require(path.join(ROOT, "lib", "videoStyleKind.js")).h3Ref(st.id, { core: { STYLES_DIR: SD } }) === true);
    } finally { fs.rmSync(SD, { recursive: true, force: true }); }
    const EV = require(path.join(ROOT, "lib", "extendVideo.js"));
    check("the board renders it like H3_Video_Ref with its own graph", EV.isRefFlow("H3 AnyFlow (4 steps)") && EV.refWorkflow("H3 AnyFlow (4 steps)") === "h3_anyflow2_ref2va.json" && EV.refWorkflow("H3_Video_Ref") === "ref2va.json");
    check("the StoryBoard's Workflow list offers it", /\["H3 AnyFlow \(4 steps\)", "H3 AnyFlow · ref2va 4-step"\]/.test(rd("ext", "videodock", "characters.js")));

    /* 3 the model list */
    const cat = JSON.parse(rd("lib", "modelCatalog.json")), m = cat.models.find((x) => x.id === "anyflow2_h3_ref2va");
    check("the model list: NVIDIA's file from dc-ai/AnyFlow2-LoRA-Collections, kept OUT of models/loras (ComfyUI would list the raw .pt)",
      m && m.repo === "dc-ai/AnyFlow2-LoRA-Collections" && m.file === "H3-Ref2VA-33B/AnyFlow2-H3-Ref2VA-33B-4step.pt" && m.dest === "comfy/anyflow2" && cat.groups.some((g) => g.id === m.group), m);

    /* 4 the add-on */
    const FA = require(path.join(ROOT, "lib", "anyflowAddon.js"));
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "af474-")), pl = { ok: true, models: tmp, python: "py" };
    try {
      const s0 = FA.status(pl);
      check("status: not installed; the LoRA + H3's model, encoder and VAEs (shared - only when missing)", !s0.installed && s0.items.map((i) => i.id).join() === "ref2va,model,te,vae" && s0.items.filter((i) => i.need).length === 3, s0);
      check("wanted: H3's files always, the LoRA by default", FA.wanted([]).join() === "ref2va,model,te,vae" && FA.wanted(["x"]).join() === "model,te,vae");
      const got = [], conv = [], logs = [];
      const r = await FA.install((l) => logs.push(l), [], { place: pl, keepPt: false, styles: () => ["H3 AnyFlow (4 steps)"],
        download: async (mm) => { const p = require(path.join(ROOT, "lib", "setupModels.js")).destPath(mm, { comfyModels: tmp, app: ROOT }); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, "x"); got.push(mm.id); return { ok: true }; },
        convert: async (src, dst) => { conv.push([src, dst]); fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.writeFileSync(dst, "lora"); return { ok: true, pairs: 480, matched: 480 }; } });
      check("install: H3's shared files first (the converter checks the LoRA against the model), then the LoRA", r.ok && got.join() === "h3_ref2va,h3_te,h3_vvae,h3_avae,anyflow2_h3_ref2va", { r, got });
      check("...the .pt is converted into models/loras/anyflow2/anyflow2_h3_ref2va_4step.safetensors (the graph's lora_name), then deleted",
        conv.length === 1 && /anyflow2[\\/]AnyFlow2-H3-Ref2VA-33B-4step\.pt$/.test(conv[0][0]) && conv[0][1] === path.join(tmp, "loras", "anyflow2", "anyflow2_h3_ref2va_4step.safetensors")
        && !fs.existsSync(conv[0][0]) && logs.some((l) => /480 layers, 480 found in H3's model/.test(l)) && logs.some((l) => /video style back: H3 AnyFlow/.test(l)), { conv, logs });
      check("status after: installed (the LoRA counts by the converted file - the .pt is gone)", FA.status(pl).installed && /ready/.test(FA.status(pl).note));
      const bad = await FA.install(() => {}, ["ref2va"], { place: Object.assign({}, pl, { models: tmp + "-2" }), styles: () => [], download: async () => ({ ok: true }), convert: async () => ({ ok: false, error: "no torch" }) });
      check("a failed conversion says so and keeps the .pt (Install again retries)", !bad.ok && /converting the LoRA: no torch.*the \.pt stays/.test(bad.error), bad);
      const rm = []; await FA.remove((l) => rm.push(l), pl);
      check("remove: the LoRA goes, H3's shared files stay", !fs.existsSync(FA.loraPath(pl)) && fs.existsSync(path.join(tmp, "diffusion_models", "minimax_h3_ref2va_pruned_int8_convrot.safetensors")), rm);
      check("not ComfyUI: says where to set it", /ComfyUI not found/.test(FA.status({ ok: false, error: "no dir" }).note));
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); fs.rmSync(tmp + "-2", { recursive: true, force: true }); }
    check("the converter's command line", FA.convertArgs("a.pt", "b.safetensors", "m.safetensors").join(" ") === "scripts/anyflow_convert.py a.pt b.safetensors --base m.safetensors" && FA.convertArgs("a", "b").length === 3);
    check("add-ons list: AnyFlow 2 registered", require(path.join(ROOT, "lib", "addons.js")).LIST.some((a) => a.id === "anyflow2" && /4 steps/.test(a.label)));

    /* 5 the converter's key names (pure Python - no torch needed for this part) */
    const py = ["python3", "python"].find((p) => { try { cp.execFileSync(p, ["-c", "1"]); return true; } catch { return false; } });
    if (py) {
      const code = "import sys, json; sys.path.insert(0, sys.argv[1]); import anyflow_convert as A; print(json.dumps([A.clean_key(k) for k in sys.argv[2:]]))";
      const out = JSON.parse(cp.execFileSync(py, ["-I", "-c", code, path.join(ROOT, "scripts"),
        "base_model.model.transformer_blocks.3.attn.to_q.lora_A.real.weight", "base_model.model.transformer_blocks.3.ff.net.2.lora_B.real.weight",
        "base_model.model.proj_out.basis_proj.lora_B.real.weight", "base_model.model.transformer_blocks.3.attn.to_q.base_layer.weight"]).toString());
      check("converter: PEFT 'real' adapter keys -> module + half; an expanded head (basis_proj) -> the plain head; base weights skipped",
        JSON.stringify(out) === JSON.stringify([["transformer_blocks.3.attn.to_q", "lora_A"], ["transformer_blocks.3.ff.net.2", "lora_B"], ["proj_out", "lora_Bx"], [null, null]]), out);
    } else check("converter key names (no Python here - skipped)", true);
    check("converter: writes diffusion_model.<module>.lora_A / lora_B / alpha (ComfyUI's LoRA loader names) from the 'ema' weights",
      /diffusion_model\.\{mod\}\.lora_A\.weight/.test(rd("scripts", "anyflow_convert.py")) && /diffusion_model\.\{mod\}\.alpha/.test(rd("scripts", "anyflow_convert.py")) && /opt\.get\("weight", "ema"\)/.test(rd("scripts", "anyflow_convert.py")));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
