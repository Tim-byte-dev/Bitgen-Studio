#!/usr/bin/env node
/* bitGen Studio 3.188.1 — Settings ▸ Add-ons ▸ 🌐 360 video LoRA (LTX 2.3) (lib/ltx360Addon.js, lib/civitai.js download {as}).
 * Tim: "can we add lora to addons? and automate it's dl and rename in the right folder". A stand-in Civitai (its API's
 * model answer + a download that runs) and a scratch loras folder: the newest version asked for, downloaded AS
 * LTX2.3_360vr.safetensors, the log follows it; already there = nothing downloaded; a failed download said; 🗑 Remove takes
 * the file and its card files; find() = the worker's rule (its own name, else a 360vr LTX one). */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const AO = require(path.join(ROOT, "lib", "ltx360Addon.js"));
const scan = (files, root) => ({ categories: { loras: { roots: [{ dir: root, exists: true }], files: files.map((name) => ({ name, size: 10, root })) } } });

check("find: its own name in a subfolder (ComfyUI's spelling), else an LTX one named 360vr, else none (the Qwen 360 LoRA never)",
  AO.find(scan(["LTX-2/LTX2.3_360vr.safetensors", "x.safetensors"], "/c/loras")).name === "LTX-2/LTX2.3_360vr.safetensors"
  && AO.find(scan(["my/ltx23_360vr_v2.safetensors"], "/r")).name === "my/ltx23_360vr_v2.safetensors"
  && AO.find(scan(["qwen_image_2_1_360_panorama_outpaint_lora_v0_1.safetensors"], "/r")) === null);

(async () => {
  // a stand-in Civitai: the model answer + a download that finishes after a few polls
  const asked = [], started = [];
  let dl = null;
  const civ = {
    api: async (p) => { asked.push(p); return { id: AO.MODEL_ID, modelVersions: [{ id: 2601234, name: "360v1.0" }, { id: 1, name: "old" }] }; },
    download: (o) => { started.push(o); dl = { id: "d9", status: "downloading", got: 0, total: 1000, file: o.as }; return { ok: true, download: dl }; },
    downloads: () => { if (dl.status === "downloading") { dl.got += 400; if (dl.got >= 1000) { dl.status = "done"; dl.dest = "/c/loras/" + dl.file; } } return [dl]; },
  };
  const lines = [];
  let r = await AO.install((l) => lines.push(l), { civitai: civ, find: () => null, wait: async () => {} });
  check("⤓ Install: Civitai's model 2327337 asked, its NEWEST version downloaded AS LTX2.3_360vr.safetensors (into ComfyUI's loras by lib/civitai)",
    r.ok && asked[0] === "/models/2327337" && started[0].version_id === 2601234 && started[0].as === "LTX2.3_360vr.safetensors", { r, asked, started });
  check("…the log: the version, the progress, where it went, what uses it, the licence", lines.some((l) => /version 360v1\.0/.test(l)) && lines.some((l) => /^… \d+ %/.test(l))
    && lines.some((l) => /\[ok\] LTX2\.3_360vr\.safetensors in \/c\/loras/.test(l)) && lines.some((l) => /🌐 360 switch/.test(l) && /no licence/.test(l)), lines);
  r = await AO.install(() => {}, { civitai: { api: async () => { throw new Error("no"); } }, find: () => ({ name: "LTX2.3_360vr.safetensors" }) });
  check("…already there: nothing asked or downloaded", r.ok);
  dl = null;
  const civF = Object.assign({}, civ, { download: (o) => { dl = { id: "d10", status: "failed", error: "this model needs you signed in - set your Civitai key", file: o.as }; return { ok: true, download: dl }; }, downloads: () => [dl] });
  r = await AO.install(() => {}, { civitai: civF, find: () => null, wait: async () => {} });
  check("…a failed download: its reason said (e.g. the Civitai key)", !r.ok && /Civitai key/.test(r.error), r);
  r = await AO.install(() => {}, { civitai: { api: async () => ({ modelVersions: [] }) }, find: () => null });
  check("…no version on Civitai: said", !r.ok && /no version/.test(r.error), r);

  // 🗑 Remove: the file + lib/civitai's card files beside it
  const t = fs.mkdtempSync(path.join(os.tmpdir(), "ltx360ao-"));
  const f = path.join(t, "LTX2.3_360vr.safetensors");
  for (const p of [f, path.join(t, "LTX2.3_360vr.bitgen.json"), path.join(t, "LTX2.3_360vr.preview.jpg"), path.join(t, "keep.safetensors")]) fs.writeFileSync(p, "x");
  const MC = require(path.join(ROOT, "lib", "modelCards.js")); const keep = MC.comfyScan;
  MC.comfyScan = () => scan(["LTX2.3_360vr.safetensors", "keep.safetensors"], t);
  try {
    check("status: installed when the file is in ComfyUI's loras (the switch, the licence said)", AO.status().installed && /🌐 360 switch/.test(AO.status().note) && /no licence/.test(AO.status().note));
    const rl = []; r = await AO.remove((l) => rl.push(l));
    check("🗑 Remove: the LoRA and its .bitgen.json / .preview gone, other LoRAs left", r.ok && !fs.existsSync(f) && !fs.existsSync(path.join(t, "LTX2.3_360vr.bitgen.json")) && !fs.existsSync(path.join(t, "LTX2.3_360vr.preview.jpg")) && fs.existsSync(path.join(t, "keep.safetensors")), rl);
  } finally { MC.comfyScan = keep; fs.rmSync(t, { recursive: true, force: true }); }

  // lib/civitai.download {as}
  const CV = require(path.join(ROOT, "lib", "civitai.js"));
  check("civitai.download {as}: not a model file name -> refused before anything starts", /model file name/.test(CV.download({ version_id: "5", as: "notes.txt" }).error || ""));
  const src = fs.readFileSync(path.join(ROOT, "lib", "civitai.js"), "utf8");
  check("…runDl saves under d.as when given (else Civitai's own name), the same-name rules unchanged", /let name = d\.as \|\| safeName\(file\.name\)/.test(src) && /_v\$\{d\.version_id\}/.test(src));
  const A = require(path.join(ROOT, "lib", "addons.js")), it = A.LIST.find((x) => x.id === "ltx360");
  check("Settings ▸ Add-ons lists it: 🌐 360 video LoRA (LTX 2.3), 643 MB, the Civitai key + no-licence words, install / remove",
    it && /🌐 360 video LoRA/.test(it.label) && it.size === "643 MB" && /Civitai/.test(it.needs) && /no licence/.test(it.needs) && typeof it.install === "function" && typeof it.remove === "function");
  check("ltx_worker.py's stop points at the add-on", /Settings ▸ Add-ons ▸ 🌐 360 video LoRA \(LTX 2\.3\) ▸ ⤓ Install/.test(fs.readFileSync(path.join(ROOT, "misc", "ltx_worker.py"), "utf8")));
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
