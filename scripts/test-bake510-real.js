#!/usr/bin/env node
/* bitGen Studio 3.510.0 - the REAL ⧉ Bake worker with ComfyUI's REAL code on tiny MOSS-Image models (made by the caller: BAKE_DIR with
 * base_int8 / base_bf16 / lora .safetensors). BAKE_PY = a Python with torch, COMFY_SRC = ComfyUI's folder. Not run without them. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http"), { spawn } = require("child_process"), ROOT = path.join(__dirname, "..");
const { BAKE_PY, COMFY_SRC, BAKE_DIR } = process.env; if (!BAKE_PY || !COMFY_SRC || !BAKE_DIR) { console.log("SKIP: BAKE_PY, COMFY_SRC, BAKE_DIR"); process.exit(0); }
let pass = 0, fail = 0; const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + "\n" + got); } };
const run = (ft) => new Promise((res) => { const f = path.join(BAKE_DIR, "job.json"); fs.writeFileSync(f, JSON.stringify({ params: { mode: "lora_merge", ft } })); let o = ""; const c = spawn("python3", [path.join(ROOT, "misc", "finetune_worker.py"), f]); c.stdout.on("data", (b) => { o += b; }); c.stderr.on("data", (b) => { o += b; }); c.on("close", (code) => res({ code, o })); });
(async () => {
  const dest = path.join(BAKE_DIR, "trained"); fs.rmSync(dest, { recursive: true, force: true }); fs.rmSync(path.join(BAKE_DIR, "baked.json"), { force: true });
  const msg = "Only Tensors of floating point and complex dtype can require gradients\n";
  const srv = http.createServer((q, s) => { s.setHeader("Content-Type", "application/json"); q.resume(); if (/^\/prompt/.test(q.url)) return s.end('{"prompt_id":"p1"}'); if (/^\/history/.test(q.url)) return s.end(JSON.stringify({ p1: { status: { status_str: "error", completed: false, messages: [["execution_start", {}], ["execution_error", { node_type: srv.node, exception_message: msg }]] } } })); s.end("{}"); });
  srv.node = "ModelSave"; await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const ft = (b, x) => Object.assign({ name: "me", out: "me_" + b, cat: "diffusion_models", base: b + ".safetensors", lora: "trained/lora.safetensors", lora_file: path.join(BAKE_DIR, "lora.safetensors"), strength: 1, prefix: "bitgen_bake/me", graph: {}, comfy_url: "http://127.0.0.1:" + srv.address().port, comfy_outputs: [], dest_dir: dest, job_dir: BAKE_DIR, base_file: path.join(BAKE_DIR, b + ".safetensors"), direct: { python: BAKE_PY, comfy_dir: COMFY_SRC, script: path.join(ROOT, "scripts", "bake_model.py") }, compressed: true }, x);
  const a = await run(ft("base_int8")), size = (f) => fs.statSync(f).size; const out = path.join(dest, "me_base_int8.safetensors");
  check("an int8 base: merged and saved, the size of its base, with its card", a.code === 0 && fs.existsSync(out) && Math.abs(size(out) / size(path.join(BAKE_DIR, "base_int8.safetensors")) - 1) < 0.02 && fs.existsSync(out.replace(".safetensors", ".bitgen.json")) && !fs.existsSync(out + ".part"), a.o);
  const b = await run(ft("base_int8", { compressed: false })); check("ComfyUI's own Save node fails (Tim's error): the same job goes on without it - and the first file is kept", b.code === 0 && /could not save it \(ModelSave: Only Tensors/.test(b.o) && fs.existsSync(path.join(dest, "me_base_int8_2.safetensors")), b.o);
  srv.node = "UNETLoader"; const c = await run(ft("base_bf16", { compressed: false })); check("another ComfyUI error: one readable line, no second try", c.code !== 0 && /could not merge - UNETLoader: Only Tensors[^{]*$/m.test(c.o) && !/on the processor/.test(c.o), c.o);
  const d = await run(ft("base_int8", { lora_file: path.join(BAKE_DIR, "base_bf16.safetensors"), out: "wrong" })); check("a LoRA that does not fit: said, nothing left behind", d.code !== 0 && /nothing in this LoRA fits/.test(d.o) && !fs.readdirSync(dest).some((f) => /^wrong/.test(f)), d.o);
  check("the job's list has both bakes", JSON.parse(fs.readFileSync(path.join(BAKE_DIR, "baked.json"), "utf8")).length === 2);
  srv.close(); console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
