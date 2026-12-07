#!/usr/bin/env node
/* bitGen Studio 3.248.0 - the add-on "🎞 H3 multi-pass VAE" (lib/h3MtVaeAddon.js): in the add-ons list, refuses without ComfyUI / without
 * the H3 video VAE, runs scripts/h3_mt_vae.py with ComfyUI's python and the HF token, switches engine.comfy.h3_mt_vae on, a failed
 * conversion says why and switches nothing, remove deletes + switches off; scripts/comfy_client.py swaps the loader in every graph. */
"use strict";
const path = require("path"), fs = require("fs");
const X = require("../lib/h3MtVaeAddon"), A = require("../lib/addons");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
(async () => {
  const it = A.LIST.find((x) => x.id === "h3mtvae");
  check("in the add-ons list: 🎞 H3 multi-pass VAE with what it is for, what it needs, its size and licence", !!it && /multi-pass/.test(it.label) && /5-10 rounds/.test(it.for) && /MiniMax H3 Community License/.test(it.needs) && !!it.size);
  const PL = { models: "/c/models", python: "/c/py" }, have = new Set(), logs = [];
  const log = (t) => logs.push(t);
  let flag = null, ran = null;
  const deps = (o) => Object.assign({ place: PL, exists: (f) => have.has(f.replace(/\\/g, "/")), setFlag: (v) => { flag = v; }, unlink: (f) => have.delete(f.replace(/\\/g, "/")) }, o || {});
  let r = await X.install(log, deps({ place: { models: "", python: "" } }));
  check("no ComfyUI folder: refused in words", !r.ok && /ComfyUI's folder/.test(r.error), r);
  r = await X.install(log, deps());
  check("no H3 video VAE installed: refused in words (install MiniMax H3 first)", !r.ok && /minimax_h3_video_vae_fp16/.test(r.error) && flag === null, r);
  have.add("/c/models/vae/minimax_h3_video_vae_fp16.safetensors");
  r = await X.install(log, deps({ run: async (py, args) => { ran = { py, args }; return { code: 3, tail: "[error] 4 tensors could not be matched for sure - nothing written" }; } }));
  check("a conversion that cannot be sure: the script's words, nothing switched on", !r.ok && /could not be matched/.test(r.error) && flag === null && ran.py === "/c/py" && /h3_mt_vae\.py$/.test(ran.args[0]) && ran.args.includes("/c/models"), { r, ran });
  r = await X.install(log, deps({ run: async () => { have.add("/c/models/vae/minimax_h3_video_vae_mt_fp16.safetensors"); return { code: 0, tail: "[ok] wrote" }; } }));
  check("converted: ok, engine.comfy.h3_mt_vae switched on, the status says every H3 render uses it", r.ok && flag === true && X.status(deps()).installed && /every MiniMax H3 render/.test(X.status(deps()).note), r);
  r = await X.remove(log, deps());
  check("remove: the file deleted, switched off", r.ok && flag === false && !X.status(deps()).installed, r);
  // the graph side (python)
  const out = require("child_process").execFileSync("python3", ["-c", "import sys,json;sys.path.insert(0,'scripts');import comfy_client as C\n"
    + "g={'1':{'class_type':'VAELoader','inputs':{'vae_name':'minimax_h3_video_vae_fp16.safetensors'}},'2':{'class_type':'VAELoader','inputs':{'vae_name':'minimax_h3_audio_vae_fp32.safetensors'}}}\n"
    + "n0=C.h3_mt_vae(json.loads(json.dumps(g)),{})\nn=C.h3_mt_vae(g,{'engine':{'comfy':{'h3_mt_vae':True}}})\nprint(json.dumps([n0,n,g['1']['inputs']['vae_name'],g['2']['inputs']['vae_name']]))"], { cwd: path.join(__dirname, ".."), encoding: "utf8" });
  const j = JSON.parse(out.trim().split("\n").pop());
  check("comfy_client.h3_mt_vae: switched off = nothing; on = the H3 video VAE loader -> the multi-pass file, the audio VAE untouched", j[0] === 0 && j[1] === 1 && j[2] === "minimax_h3_video_vae_mt_fp16.safetensors" && j[3] === "minimax_h3_audio_vae_fp32.safetensors", j);
  const CC = fs.readFileSync(path.join(__dirname, "comfy_client.py"), "utf8");
  check("…called inside clear_before_gen (every worker's step right before /prompt), after the RunPod return, before the VRAM check", /h3_mt_vae\(graph, cfg, say\)/.test(CC) && CC.indexOf("h3_mt_vae(graph, cfg, say)") > CC.indexOf("RunPod Serverless: the endpoint") && CC.indexOf("h3_mt_vae(graph, cfg, say)") < CC.indexOf("mode = free_mode(cfg)\n    if mode == \"off\""));
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
