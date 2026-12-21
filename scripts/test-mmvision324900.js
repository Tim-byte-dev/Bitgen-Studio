#!/usr/bin/env node
/* bitGen Studio 3.249.0 - a multimodal chat model (Nemotron 3 Omni, Qwen3-VL, Gemma …) describes the pictures itself: its vision
 * projector paired by GGUF names / family name / the only one (lib/llmFiles.js mmprojFor, lib/gguf.js strings), launched with
 * --mmproj (lib/core.js ensureLlama + llmVision), lib/captioner.js describe asks the chat model first (chatEyes); and the Community
 * docker's 🧪 button (static/community.js testingView). */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const L = require("../lib/llmFiles"), G = require("../lib/gguf");
const read = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };

// a tiny GGUF with string metadata (version 3: magic, u32 ver, u64 tensors, u64 kv, then key/type/value)
function gguf(file, kv) {
  const parts = [Buffer.from("GGUF", "latin1")]; const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b; }; const u64 = (n) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(n)); return b; };
  const s = (t) => { const b = Buffer.from(t, "utf8"); return Buffer.concat([u64(b.length), b]); };
  parts.push(u32(3), u64(0), u64(Object.keys(kv).length + 1), s("general.alignment"), u32(4), u32(32));
  for (const [k, v] of Object.entries(kv)) parts.push(s(k), u32(8), s(v));
  fs.writeFileSync(file, Buffer.concat(parts));
}
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mmv-"));
try {
  gguf(path.join(dir, "NVIDIA-Nemotron-3-Nano-Omni-30B-A3B-Reasoning-UD-Q4_K_M.gguf"), { "general.basename": "NVIDIA-Nemotron-3-Nano-Omni", "general.name": "Nemotron 3 Nano Omni" });
  gguf(path.join(dir, "mmproj-F16.gguf"), { "general.basename": "NVIDIA-Nemotron-3-Nano-Omni", "clip.projector_type": "radio" });
  gguf(path.join(dir, "Qwen4-35B-A3B-Q4_K_M.gguf"), { "general.basename": "Qwen4-35B-A3B" });
  check("gguf.strings reads string metadata past other keys", (G.strings(path.join(dir, "mmproj-F16.gguf"), ["general.basename"]) || {})["general.basename"] === "NVIDIA-Nemotron-3-Nano-Omni");
  check("Nemotron + unsloth's plain mmproj-F16.gguf beside a text-only Qwen4: paired by their GGUF names (the Qwen4 gets none)",
    path.basename(L.mmprojFile(dir, path.join(dir, "NVIDIA-Nemotron-3-Nano-Omni-30B-A3B-Reasoning-UD-Q4_K_M.gguf"))) === "mmproj-F16.gguf" && L.mmprojFile(dir, path.join(dir, "Qwen4-35B-A3B-Q4_K_M.gguf")) === "");
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
const n2 = ["Qwen3-VL-8B-Instruct-Q4_K_M.gguf", "mmproj-Qwen3-VL-8B-Instruct-F16.gguf", "gemma-4-12b-it-Q4_K_M.gguf", "gemma-4-12b-it-mmproj-bf16.gguf", "Qwen4-35B-A3B-Q4_K_M.gguf"];
check("by family name: Qwen3-VL ↔ mmproj-Qwen3-VL-8B-Instruct-F16, Gemma ↔ gemma-…-mmproj-bf16; a text model none", L.mmprojFor(n2, n2[0]) === n2[1] && L.mmprojFor(n2, n2[2]) === n2[3] && L.mmprojFor(n2, n2[4]) === "");
check("one plain projector + one model = that one; + another model family = no guess", L.mmprojFor(["Nemo-X-Q4_K_M.gguf", "mmproj-F16.gguf"], "Nemo-X-Q4_K_M.gguf") === "mmproj-F16.gguf" && L.mmprojFor(["Nemo-X-Q4_K_M.gguf", "Other-Q4_K_M.gguf", "mmproj-F16.gguf"], "Nemo-X-Q4_K_M.gguf") === "");
check("llm.mmproj: a named file wins, \"none\" = no eyes, a missing name = none", L.mmprojFor(n2, n2[4], { choice: "mmproj-Qwen3-VL-8B-Instruct-F16.gguf" }) === n2[1] && L.mmprojFor(n2, n2[0], { choice: "none" }) === "" && L.mmprojFor(n2, n2[0], { choice: "gone.gguf" }) === "");
check("the projector is never offered as a chat model", !L.models(n2).some((n) => /mmproj/i.test(n)));
(async () => {
  const C = require("../lib/captioner");
  const mk = (v, state, extra) => { const calls = []; return { calls, core: Object.assign({ getConfig: () => ({ llm: Object.assign({ port: 8090 }, extra || {}), captioner: {} }), llmVision: () => v, ensureLlama: async (f) => calls.push(f), llamaState: () => state }) }; };
  let m = mk({ file: "Nemotron.gguf", mmproj: "mmproj-F16.gguf" }, { mmproj: "mmproj-F16.gguf" });
  const e1 = await C.chatEyes(m.core);
  check("chatEyes: the chat model has its projector = it is loaded and asked (its port)", e1 && e1.port === 8090 && m.calls[0] === "Nemotron.gguf", { e1, calls: m.calls });
  m = mk({ file: "Nemotron.gguf", mmproj: "mmproj-F16.gguf" }, { mmproj: "" });
  check("…llama-server would not start with the projector = the separate vision model as before", (await C.chatEyes(m.core)) === null);
  m = mk({ file: "Qwen4.gguf", mmproj: "" }, {});
  check("…a text-only chat model = the separate vision model, nothing loaded", (await C.chatEyes(m.core)) === null && m.calls.length === 0);
  m = mk({ file: "Nemotron.gguf", mmproj: "mmproj-F16.gguf" }, { mmproj: "mmproj-F16.gguf" }, { vision_from_chat: false });
  check("…llm.vision_from_chat false = the separate vision model", (await C.chatEyes(m.core)) === null && m.calls.length === 0);
  const CO = read("lib", "core.js"), CA = read("lib", "captioner.js"), CM = read("static", "community.js");
  check("core: --mmproj beside the model (in the launch signature, the VRAM fit), a start without it when it fails; llmVision exported",
    /\["--mmproj", mmPath\]/.test(CO) && /\|mm:\$\{path\.basename\(mmPath\)\}/.test(CO) && /mmPath \? \[mmPath\] : \[\]/.test(CO) && /concat\(mmPath \? \[\{ a: args, mtp: false, mm: false \}\] : \[\]\)/.test(CO) && /llmVision, ensureLlama/.test(CO));
  check("captioner.describe: the chat model first (no separate model loaded or unloaded), RunPod / the API source as before", /eyes = await chatEyes\(core(, o\.only === "chat")?\)/.test(CA)   /* 3.497.0: the ✨ dropdown can ask for it */ && /if \(!remote && !eyes\) await ensure\(core\)/.test(CA) && /if \(eyes\) \{ vlog/.test(CA));
  check("Community: a 🧪 button in the docker's head (🧪 Releases for an admin) opens Testing + Testers and releases; a non-admin is told who the admins are", /id: "cmTestBtn"/.test(CM) && /function testingView\(\)/.test(CM) && /S\.admin \? "🧪 Releases" : "🧪"/.test(CM) && /config\.php 'admins' list/.test(CM) && (CM.match(/testingSections\(pad\)/g) || []).length === 3);
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
