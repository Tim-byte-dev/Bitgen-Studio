#!/usr/bin/env node
/* bitGen Studio 3.159.0 - THE SINGULARITY H3 MODEL + PIKA'S FLEX TURBO LoRA for 🎬 3D → Video (and every H3 swap): Tim linked
 * huggingface.co/Pika-Labs/Pika-H3-Flex-Turbo-LoRA and huggingface.co/DeepBeepMeep/MiniMax-H3 after 3.158 asked where the 3D-to-video
 * workflow's "Singularity v1.3" model and "pika_h3_flex_turbo_8step_hd_ref2va" LoRA come from. The download list (the original
 * repos: WarmBloodAban/Minimax-h3_Singularity, Pika-Labs), the style mmh3_3d_singularity that 3D → Video picks, Quality ▸ Pika
 * Turbo. The graph side: scripts/test-m3dv315900.py. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const C = require(path.join(ROOT, "lib", "modelCatalog.json")), by = (id) => C.models.find((m) => m.id === id);
const sg = by("h3_singularity_v13"), p8 = by("pika_turbo_8hd_r2v"), p4 = by("pika_turbo_4_r2v_lite");
check("the download list (Setup ▸ Models ▸ Video extras): Singularity ref2va v1.3 pruned int8 from its author's repo into diffusion_models - the exact name the workflow loads",
  sg && sg.group === "video_extra" && sg.repo === "WarmBloodAban/Minimax-h3_Singularity" && sg.file === "Minimax-h3_Singularity_ref2va_Pruned_v1.3_int8.safetensors" && sg.dest === "comfy/diffusion_models", sg);
check("…and Pika's Flex Turbo LoRAs (8-step HD ref2va 3.9 GB, the 4-step ref2va lite 0.3 GB) into loras/minimax-h3",
  p8 && p8.repo === "Pika-Labs/Pika-H3-Flex-Turbo-LoRA" && p8.file === "pika_h3_flex_turbo_8step_hd_ref2va.safetensors" && p8.dest === "comfy/loras/minimax-h3"
  && p4 && p4.file === "pika_h3_flex_turbo_4step_ref2va_lite_r32.safetensors" && p4.size < 4e8, { p8, p4 });
const ST = require(path.join(ROOT, "lib", "styles.js"));
const starter = (ST.STARTER_STYLES || []).find((s) => s.name === "mmh3_3d_singularity");
const norm = starter && ST.normalize(starter, null);
check("the starter style mmh3_3d_singularity: a swap style (role swap, the swap graph) whose phase 1 model is the Singularity file",
  norm && norm.kind === "video" && norm.role === "swap" && norm.workflows.ref2va === "comfy_workflows/MiniMax_H3_Swap.json" && norm.phases[0].model === sg.file, norm);
const M3 = require(path.join(ROOT, "lib", "motion3d.js"));
const S1 = Object.assign({}, norm, { id: "sing" }), S2 = Object.assign({}, ST.normalize((ST.STARTER_STYLES || []).find((s) => s.name === "mmh3_chr_swap"), null), { id: "chr" }), PL = { id: "plain", name: "plain", kind: "video" };
const r1 = M3.resolveStyle([S1, S2, PL], "", ROOT), r2 = M3.resolveStyle([S1, S2, PL], "chr", ROOT), r3 = M3.resolveStyle([S2, PL], "plain", ROOT);
check("3D → Video's style: the prompt bar's swap style when it is one; else mmh3_3d_singularity; else lib/swap's (mmh3_chr_swap)",
  r1.style.id === "sing" && r2.style.id === "chr" && r3.style.id === "chr" && /MiniMax_H3_Swap\.json$/.test(r1.workflow), [r1.note, r2.note, r3.note]);
const SW = require(path.join(ROOT, "lib", "swap.js")), SS = require(path.join(ROOT, "lib", "swapSession.js"));
check("Quality ▸ Pika Turbo: in lib/swap QUALITIES, the record keeps it, the dialog lists it", SW.qualityOf("pika") === "pika" && SS.QUALITY_IDS.includes("pika")
  && /<option value="pika">Pika Turbo \(8 steps HD\)<\/option>/.test(rd("static", "swapdlg.js")));
const W = rd("misc", "swap_worker.py"), RT = rd("routes", "swapdlg.js");
check("swap_worker: Pika's LoRA found in ComfyUI's list for Quality pika; a style model ComfyUI lacks dropped before the style is applied; routes: the 3D engine resolves its style through lib/motion3d",
  /SG\.find_pika_lora\(lora_list\(base\)\) if str\(quality or ""\)\.lower\(\) == "pika"/.test(W) && /vstyle, mnote = style_models_present\(base, params\.get\("video_style"\)\)/.test(W)
  && W.indexOf("style_models_present(base") < W.indexOf("apply_style(graph, vstyle)") && /\(m3 \? M3 : swap\)\.resolveStyle\(/.test(RT));
check("the 3D engine's message names the Singularity style and Pika Turbo", /mmh3_3d_singularity style \(the Singularity H3 model/.test(rd("static", "swapdlg.js")) && /Quality ▸ Pika Turbo = Pika/.test(rd("static", "swapdlg.js")));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
