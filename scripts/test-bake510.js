#!/usr/bin/env node
/* bitGen Studio 3.510.0 - ⧉ Bake with a compressed base ("the bake failed … ModelSave … can require gradients", Tim): its number format is
 * read from the file, the job carries what the merge without ComfyUI's Save node needs, and ComfyUI is not started for it. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), ROOT = path.join(__dirname, ".."), B = require(path.join(ROOT, "lib", "bakeBase.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + "\n      got " + JSON.stringify(got)); } };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bake510-"));
const file = (n, t) => { let at = 0; const h = { __metadata__: { format: "pt" } }; for (const [k, d, size] of t) { h[k] = { dtype: d, shape: [size], data_offsets: [at, at + size] }; at += size; } const b = Buffer.from(JSON.stringify(h)), l = Buffer.alloc(8); l.writeBigUInt64LE(BigInt(b.length)); const f = path.join(dir, n); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.concat([l, b, Buffer.alloc(at)])); return f; };
const int8 = file("models/sub/a_int8.safetensors", [["l.0.weight", "I8", 9000], ["l.0.weight_scale", "F32", 4], ["n.weight", "BF16", 900], ["l.0.comfy_quant", "U8", 60]]);
const mix = file("b.safetensors", [["l.0.weight", "I8", 2000], ["n.weight", "F32", 9000]]), bf = file("c.safetensors", [["l.weight", "BF16", 9000], ["ids", "I64", 8]]), four = file("d.safetensors", [["l.weight", "U8", 9000]]), f8 = file("e.safetensors", [["l.weight", "F8_E4M3", 9000], ["l.comfy_quant", "U8", 60]]);
const k = [int8, mix, bf, four, f8].map((f) => { const r = B.kindOf(f); return r.label + (r.compressed ? "!" : ""); });
check("the number format is read from the file; whole-number weights are 'compressed'", k.join(" ") === "int8! int8! bf16 4-bit! fp8", k);
fs.writeFileSync(path.join(dir, "bad.safetensors"), "nope"); check("a broken or missing file: no format, no crash", [path.join(dir, "bad.safetensors"), path.join(dir, "gone.safetensors"), path.join(dir, "x.gguf")].every((f) => B.kindOf(f).label === ""));
const scan = { categories: { diffusion_models: { roots: [{ dir: path.join(dir, "none") }, { dir: path.join(dir, "models") }] } } };
check("the base's own file is found in any of ComfyUI's folders, either slash", B.fileOf("diffusion_models", "sub\\a_int8.safetensors", scan) === int8 && B.fileOf("diffusion_models", "sub/zz.safetensors", scan) === "");
fs.mkdirSync(path.join(dir, "portable", "ComfyUI"), { recursive: true }); fs.writeFileSync(path.join(dir, "portable", "ComfyUI", "main.py"), "");
const d = B.direct(path.join(dir, "portable")); check("the portable ComfyUI's inner folder is the code's; no ComfyUI = null", d && d.comfy_dir === path.join(dir, "portable", "ComfyUI") && fs.existsSync(d.script) && B.direct(dir) === null, d);
const G = require(path.join(ROOT, "lib", "comfyGate.js")), never = { status: async () => ({}), ensure: async () => ({}) };
const g = (ft) => G.gate({ params: { mode: "lora_merge", ft } }, { comfy: never });
check("a compressed base does not wait for ComfyUI; a plain one does", g({ compressed: true, direct: d }) === null && !!g({ compressed: false, direct: d }).wait && !!g({ compressed: true, direct: null }).wait);
fs.rmSync(dir, { recursive: true, force: true });
console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
