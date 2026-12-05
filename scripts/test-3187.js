#!/usr/bin/env node
/* bitGen Studio 3.187.0 — 🌐 360 Panorama's FLUX.2 Klein 4B engine (lib/pano360.js, routes/pano360.js,
 * comfy_workflows/img_klein4b_pano360.json, the catalogue). Tim: "go with your suggestion" - FLUX.2 [klein] 4B base + nomadoor's
 * Apache-2.0 360 ERP outpaint LoRA next to the (non-commercial) Qwen Image 2.1 one. The graph is nomadoor's own
 * (huggingface.co/nomadoor/flux-2-klein-4B-360-erp-outpaint-lora workflow/…json): checked node by node, patched by the real
 * patcher (python); the job's parameters; the route with core.makeJob caught; every file has a download in the catalogue. */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const http = require("http");
const { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const P = require(path.join(ROOT, "lib", "pano360.js"));

// ---- the engines
check("ENGINES: qwen first (the default, non-commercial), klein4b (commercial OK) with its four files",
  P.ENGINES.map((e) => e.id).join() === "qwen,klein4b" && P.engine("").id === "qwen" && P.engine("nope").id === "qwen" && P.engine("klein4b").commercial === true
  && P.engine("qwen").commercial === false && P.engine("klein4b").files.map((f) => f.cat).sort().join() === "diffusion_models,loras,text_encoders,vae");
check("the prompt: each engine's own trigger first (Klein: nomadoor's), the words after; a pasted trigger is not doubled",
  P.prompt("a beach", "klein4b") === P.K_TRIGGER + " a beach" && P.prompt("a beach") === P.TRIGGER + " a beach"
  && P.prompt(P.K_TRIGGER + " a beach", "klein4b") === P.K_TRIGGER + " a beach" && P.prompt("", "klein4b") === P.K_TRIGGER);
const qs = { id: "st_q", name: "Qwen Image 2.1 edit", workflow: "comfy_workflows/img_qwen21_edit.json", steps: 25 };
const q = P.jobParams(qs, { desc: "x", size: "2048", file: "/t/c.png" });
const k = P.jobParams(null, { desc: "x", size: "1408", file: "/t/c.png", engine: "klein4b", seam: true });
check("jobParams qwen: unchanged (its graph, the Qwen LoRA at 0.8, the style's id)", q.workflow === P.WORKFLOW && q.style.loras[0].path === P.LORA && q.style.loras[0].weight === 0.8 && q.style_id === "st_q" && q.pano360_engine === "qwen");
check("jobParams klein4b: no saved style needed - its own (graph, LoRA 0.9, 20 steps, cfg 5, euler / simple, the negative), the size, the seam pass",
  k.workflow === P.K_WORKFLOW && k.style.workflow === P.K_WORKFLOW && k.style.loras[0].path === "flux-2-klein-4B-360-erp-outpaint-lora_V1.safetensors" && k.style.loras[0].weight === 0.9
  && k.style.steps === 20 && k.style.cfg === 5 && k.style.engine === "comfy" && k.style_id === undefined && k.negative === "text, worst quality, blurry, ugly"
  && k.width === 1408 && k.height === 704 && k.pano360 === "seam" && k.mode === "image" && k.images[0] === "/t/c.png" && k.pano360_engine === "klein4b", k);

// ---- the graph = nomadoor's
const G = JSON.parse(fs.readFileSync(path.join(ROOT, P.K_WORKFLOW), "utf8"));
const by = (ct) => Object.entries(G).filter(([id, n]) => id[0] !== "_" && n.class_type === ct);
const ks = by("KSampler")[0][1].inputs, refs = by("ReferenceLatent").map(([, n]) => n.inputs);
check("the graph: the BASE 4B, its LoRA at 0.9 (model only), Qwen3 4B as type flux2, the FLUX.2 VAE",
  by("UNETLoader")[0][1].inputs.unet_name === "flux-2-klein-base-4b.safetensors" && by("LoraLoaderModelOnly")[0][1].inputs.lora_name === P.K_LORA && by("LoraLoaderModelOnly")[0][1].inputs.strength_model === 0.9
  && by("CLIPLoader")[0][1].inputs.clip_name === "qwen_3_4b.safetensors" && by("CLIPLoader")[0][1].inputs.type === "flux2" && by("VAELoader")[0][1].inputs.vae_name === "flux2-vae.safetensors");
check("…the canvas (LoadImage) VAE-encoded as the latent AND the reference of both prompts; KSampler 20 steps, cfg 5, euler / simple, denoise 1",
  ks.steps === 20 && ks.cfg === 5 && ks.sampler_name === "euler" && ks.scheduler === "simple" && ks.denoise === 1 && refs.length === 2
  && refs.every((r) => r.latent[0] === ks.latent_image[0]) && G[ks.latent_image[0]].class_type === "VAEEncode" && G[G[ks.latent_image[0]].inputs.pixels[0]].class_type === "LoadImage"
  && G[ks.positive[0]].class_type === "ReferenceLatent" && G[ks.negative[0]].class_type === "ReferenceLatent");
let pat = null;
try {
  pat = JSON.parse(execFileSync("python3", ["-c", `
import json, sys
sys.path.insert(0, ${JSON.stringify(path.join(ROOT, "scripts"))})
import comfy_image as C
g = C.load_workflow(${JSON.stringify(path.join(ROOT, P.K_WORKFLOW))})
st = json.loads(sys.argv[1]); pr = json.loads(sys.argv[2])
g2, rep = C.patch(g, st, pr)
print(json.dumps({"rep": rep, "pos": g2["6"]["inputs"]["text"], "neg": g2["33"]["inputs"]["text"], "img": g2["21"]["inputs"]["image"], "seed": g2["13"]["inputs"]["seed"], "lora": g2["11"]["inputs"]["lora_name"]}))
`, JSON.stringify(k.style), JSON.stringify({ prompt: k.prompt, negative: k.negative, width: k.width, height: k.height, seed: 9, batch: 1, images: ["up_1.png"] })], { encoding: "utf8" }));
} catch (e) { pat = { error: String(e.message || e).slice(0, 400) }; }
check("the real patcher (scripts/comfy_image.py): the prompt into the positive, the negative kept, the canvas into the LoadImage, the seed, the LoRA slot",
  pat && pat.pos === k.prompt && pat.neg === k.negative && pat.img === "up_1.png" && pat.seed === 9 && pat.lora === P.K_LORA, pat);

// ---- the catalogue: every file can be downloaded
const MF = require(path.join(ROOT, "lib", "modelsFound.js")), CAT = require(path.join(ROOT, "lib", "setupModels.js")).CATALOG;
const src = P.engine("klein4b").files.map((f) => MF.sourceOf(f.name, CAT));
check("the catalogue has a download for each Klein file (klein4b_base 7.75 GB Apache-2.0 BFL repo, klein4b_pano360, nf2_te, flux2_vae)",
  src.every(Boolean) && src.map((s) => s.id).join() === "klein4b_base,klein4b_pano360,nf2_te,flux2_vae" && src[0].repo === "black-forest-labs/FLUX.2-klein-base-4B" && src[0].size === 7751105712
  && src[1].repo === "nomadoor/flux-2-klein-4B-360-erp-outpaint-lora", src);

// ---- the route (core.makeJob caught - nothing rendered)
(async () => {
  const core = require(path.join(ROOT, "lib", "core.js"));
  const made = []; const keep = core.makeJob; core.makeJob = (p) => { made.push(p); return { id: "j" + made.length }; };
  const express = require("express"), app = express(); app.use(express.json()); require(path.join(ROOT, "routes", "pano360.js")).mount(app);
  const srv = http.createServer(app); await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const U = "http://127.0.0.1:" + srv.address().port + "/api/pano360";
  try {
    const g = await (await fetch(U)).json();
    check("GET /api/pano360: + engines (qwen, klein4b with its licence and files)", g.ok && g.engines.map((e) => e.id).join() === "qwen,klein4b" && /Apache-2\.0/.test(g.engines[1].licence) && g.engines[1].files.length === 4, g.engines);
    const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(200)]);
    const fd = new FormData(); fd.append("canvas", new Blob([png], { type: "image/png" }), "pano360.png"); fd.append("desc", "a rocky coast"); fd.append("size", "1408"); fd.append("engine", "klein4b"); fd.append("seed", "5");
    const r = await (await fetch(U, { method: "POST", body: fd })).json();
    const p = made[0] || {};
    check("POST engine=klein4b: one image job with the Klein graph + its style (no Qwen style asked for), the canvas saved, engine said back",
      r.engine === "klein4b" && r.jobs && r.jobs[0].id === "j1" && p.workflow === P.K_WORKFLOW && p.style && p.style.name === "FLUX.2 Klein 4B base" && p.seed === 5
      && p.width === 1408 && p.images && fs.existsSync(p.images[0]) && /^Fill the green spaces/.test(p.prompt), { r, p });
    try { if (p.images) fs.unlinkSync(p.images[0]); } catch { /* fine */ }
    const fd2 = new FormData(); fd2.append("canvas", new Blob([png], { type: "image/png" }), "pano360.png"); fd2.append("engine", "zzz");
    const r2 = await fetch(U, { method: "POST", body: fd2 }), j2 = await r2.json();
    const p2 = made[1];
    check("…an unknown engine = Qwen Image 2.1 (as before): its style, or the old refusal when that style is missing",
      (p2 && p2.workflow === P.WORKFLOW && p2.pano360_engine === "qwen") || (r2.status === 400 && /Qwen Image 2\.1 edit style/.test(j2.error)), { status: r2.status, j2, p2: p2 && p2.workflow });
    try { if (p2 && p2.images) fs.unlinkSync(p2.images[0]); } catch { /* fine */ }
  } catch (e) { check("the route run finished", false, String(e && e.stack || e)); }
  finally { core.makeJob = keep; srv.close(); }
  check("nothing in misc/server.js", !fs.readFileSync(path.join(ROOT, "misc", "server.js"), "utf8").includes("pano360"));
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
