#!/usr/bin/env node
/* bitGen Studio 3.496.0 - ⧉ Bake gives ComfyUI the file names as ComfyUI itself lists them. Before, the graph said "trained/me.safetensors";
 * ComfyUI on Windows lists "trained\me.safetensors" and refuses any name not in its list ("Value not in list") - so a bake never ran on
 * Tim's PC. misc/finetune_worker.py fix_names reads each loader's list (/object_info/<class>) and uses ComfyUI's own spelling.
 * Runs the REAL worker functions against a stand-in ComfyUI (Windows-style names). */
"use strict";
const path = require("path"), http = require("http");
const { spawnSync, spawn } = require("child_process");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const PY = process.env.PYTHON || (process.platform === "win32" ? "python" : "python3");
const LISTS = {
  LoraLoaderModelOnly: { lora_name: ["trained\\me.safetensors", "other.safetensors"] },
  UNETLoader: { unet_name: ["z_image\\z_image_turbo_bf16.safetensors"] },
  LoraLoader: { lora_name: [["COMBO"], { options: ["trained\\me.safetensors"] }] },     // the newer combo shape: [type, {options}]
  CheckpointLoaderSimple: { ckpt_name: ["sdxl\\base.safetensors"] },
};
(async () => {
  const srv = http.createServer((q, s) => {
    const m = /^\/object_info\/(\w+)$/.exec(q.url);
    s.setHeader("Content-Type", "application/json");
    if (!m || !LISTS[m[1]]) { s.statusCode = 404; return s.end("{}"); }
    const req = {};
    for (const [k, v] of Object.entries(LISTS[m[1]])) req[k] = Array.isArray(v[0]) && v[0][0] === "COMBO" ? ["COMBO", v[1]] : [v];
    s.end(JSON.stringify({ [m[1]]: { input: { required: req } } }));
  });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const base = "http://127.0.0.1:" + srv.address().port;
  // ASYNC: the stand-in ComfyUI answers from this same process, so a blocking spawnSync would starve it
  const run = (graph) => new Promise((res) => {
    let out = "", err = "";
    const c = spawn(PY, ["-c", `import sys, json; sys.path.insert(0, ${JSON.stringify(path.join(ROOT, "misc"))}); import finetune_worker as F
g = json.loads(sys.argv[2]); why = F.fix_names(sys.argv[1], g); print(json.dumps({"why": why, "g": g}))`, base, JSON.stringify(graph)]);
    c.stdout.on("data", (b) => { out += b; }); c.stderr.on("data", (b) => { err += b; });
    c.on("close", () => { try { res(JSON.parse(out.trim().split("\n").pop())); } catch { res({ err }); } });
  });
  try {
    const FT = require(path.join(ROOT, "lib", "fineTune.js"));
    const g1 = FT.mergeGraph({ cat: "diffusion_models", base: "z_image/z_image_turbo_bf16.safetensors", lora: "trained/me.safetensors", strength: 0.8, prefix: "bitgen_bake/me" });
    const r1 = await run(g1);
    check("a diffusion-model bake: UNETLoader + LoraLoaderModelOnly names become ComfyUI's own (backslashes on Windows)",
      !r1.why && r1.g && r1.g["1"].inputs.unet_name === "z_image\\z_image_turbo_bf16.safetensors" && r1.g["2"].inputs.lora_name === "trained\\me.safetensors", r1);
    const g2 = FT.mergeGraph({ cat: "checkpoints", base: "SDXL/BASE.safetensors", lora: "trained/me.safetensors", strength: 1, prefix: "bitgen_bake/x" });
    const r2 = await run(g2);
    check("a checkpoint bake: CheckpointLoaderSimple (any case) + LoraLoader (the newer COMBO list shape)", !r2.why && r2.g["1"].inputs.ckpt_name === "sdxl\\base.safetensors" && r2.g["2"].inputs.lora_name === "trained\\me.safetensors", r2);
    const g3 = FT.mergeGraph({ cat: "diffusion_models", base: "z_image/z_image_turbo_bf16.safetensors", lora: "trained/new.safetensors", strength: 1, prefix: "p" });
    const r3 = await run(g3);
    check("a LoRA ComfyUI does not list yet: a reason (restart / Refresh ComfyUI), nothing sent", /does not list trained\/new\.safetensors.*restart ComfyUI/.test(r3.why || ""), r3);
    const r4 = await run({ 1: { class_type: "SomethingElse", inputs: { x: 1 } }, 2: { class_type: "LoraLoader", inputs: { lora_name: "gone/x.safetensors" } } });
    check("…a ComfyUI that gives no list for a class: the name is sent as it is (no false alarm)", (() => { const s = spawnSync(PY, ["-c", `import sys; sys.path.insert(0, ${JSON.stringify(path.join(ROOT, "misc"))}); import finetune_worker as F; print(F.match_name("a/B.safetensors", ["x", "A\\\\b.safetensors"]))`], { encoding: "utf8" }); return s.stdout.trim() === "A\\b.safetensors"; })() && /does not list/.test(r4.why || ""), r4);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  srv.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
