#!/usr/bin/env node
/* bitGen Studio - 3.436.0 Basic Settings ▸ Text encoder lists EVERY encoder. Tim (17 Dec, verbatim): "i still can't see any text encoders
 * in the dropdown in basic settings". lib/platoKeys.js stem / allOf / options (the CLIPLoader + CLIPLoaderGGUF lists), static/samplerset.js
 * teGroups / teLabel / asking again; also runs scripts/test-te436.py (the graph half). */
"use strict";
const fs = require("fs"), path = require("path"), { execFileSync, spawnSync } = require("child_process");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 800))); } };
const PK = require(path.join(ROOT, "lib", "platoKeys.js")), UI = require(path.join(ROOT, "static", "samplerset.js"));
const NAMES = ["qwen3vl_8b_int8_convrot.safetensors", "qwen3vl_8b_bf16.safetensors", "Qwen3-VL-8B-Instruct-Q4_K_M.gguf", "umt5_xxl_fp8_e4m3fn_scaled.safetensors", "umt5-xxl-encoder-Q8_0.gguf",
  "t5-v1_1-xxl-encoder-Q5_K_M.gguf", "t5xxl_fp16.safetensors", "qwen_3_4b.safetensors", "qwen3_4b_fp8_mixed.safetensors", "qwen3.5_2b_bf16.safetensors", "clip_l.safetensors", "gemma-3-12b-it-Q4_K_M.gguf"];
const py = JSON.parse(execFileSync("python3", ["-c", "import sys,json; sys.path.insert(0, sys.argv[2]); import plato_keys_apply as P; print(json.dumps([P.stem(n) for n in json.loads(sys.argv[1])]))", JSON.stringify(NAMES), __dirname]).toString());
check("stem: the page's list and the worker agree on which encoder a file is (12 names)", JSON.stringify(NAMES.map(PK.stem)) === JSON.stringify(py), [NAMES.map(PK.stem), py]);
(async () => {
  // a ComfyUI with NO PlatoKeys nodes or keys (Tim's case: the old list was empty) + ComfyUI-GGUF
  const OI = { CLIPLoader: { input: { required: { clip_name: [["qwen3vl_8b_int8_convrot.safetensors", "umt5_xxl_fp8_e4m3fn_scaled.safetensors", "clip_l.safetensors"]], type: [["wan", "flux", "ideogram4"]] } } },
    CLIPLoaderGGUF: { input: { required: { clip_name: [["umt5-xxl-encoder-Q8_0.gguf"]], type: [["wan", "flux"]] } } } };
  const fetch = async (u) => { const cls = decodeURIComponent(u.split("/object_info/")[1]); return { ok: true, json: async () => (OI[cls] ? { [cls]: OI[cls] } : {}) }; };
  const op = await PK.options({ urls: ["http://comfy:1/"], fetch, refresh: true });
  check("options(): no PlatoKeys at all - still every encoder ComfyUI has (3 + the GGUF one), none keyed, no note", op.online && op.encoders.length === 4 && op.keyed === 0 && op.note === ""
    && op.encoders.some((e) => e.file === "umt5-xxl-encoder-Q8_0.gguf" && e.gguf && e.stem === "umt5xxl"), op);
  const off = await PK.options({ urls: ["http://x:1"], fetch: async () => { throw new Error("down"); }, refresh: true });
  check("…ComfyUI not answering: empty, the note says to start it", !off.online && !off.encoders.length && /start it to see its text encoders/.test(off.note), off);
  const g = UI.teGroups([{ file: "qwen3.5_2b_bf16.safetensors", labels: ["MOSS-Image"] }, { file: "clip_l.safetensors", labels: [] }, { file: "t5xxl_fp16.safetensors" }]);
  check("teGroups: 🔑 keyed first, then every other encoder", g.length === 2 && /^🔑 With a key/.test(g[0].label) && g[0].items.length === 1 && /^Text encoders - for a style that uses the same encoder/.test(g[1].label) && g[1].items.length === 2, g);
  const S = fs.readFileSync(path.join(ROOT, "static", "samplerset.js"), "utf8");
  check("the page: <optgroup>s, asked again every 20 s while ComfyUI does not answer and on opening an empty list",
    /teGroups\(L\)\.forEach\(function \(g\) \{[\s\S]{0,120}createElement\("optgroup"\)/.test(S) && /if \(!j\.online\) relistTe\._t = setTimeout\(relistTe, 20000\)/.test(S) && /addEventListener\("mousedown", function \(\) \{ if \(!\(TES\.encoders \|\| \[\]\)\.length\) relistTe\(\); \}\)/.test(S));
  const r = spawnSync("python3", [path.join(__dirname, "test-te436.py")], { encoding: "utf8" }), m = /RESULT: (\d+) passed, (\d+) failed/.exec(r.stdout || "");
  check("the graph half (test-te436.py) passes", m && +m[2] === 0 && +m[1] >= 8, (r.stdout || "").split("\n").filter((l) => /FAIL|RESULT/.test(l)).concat(r.stderr || ""));
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
