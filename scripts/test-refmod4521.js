#!/usr/bin/env node
// 3.452.1 - the RefMod extraction fits the pack ComfyUI has (lib/refmods.js). Tim (18 Dec): "refmod fails, do i need to install
// anything?" - the setup installs ComfyUI-MiniMaxH3Mod's CURRENT version, which had added two REQUIRED inputs to its Create node
// (background_retention, multiplier); bitGen's graph (pinned to an older commit) lacked them -> ComfyUI refused every extraction.
"use strict";
const path = require("path"), ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const ok = (c, m, got) => { if (c) { pass++; console.log("PASS", m); } else { fail++; console.log("FAIL", m, got === undefined ? "" : JSON.stringify(got).slice(0, 500)); } };
const R = require(path.join(ROOT, "lib/refmods"));
(async () => {
  const b = R.extractGraph("Riley", ["/d/1.png", "/d/2.png", "/d/3.png"], { description: "a woman" });
  const ex = b.graph.extract.inputs;
  // MiniMaxH3RefModExtract's REQUIRED widget inputs at the pack's commit 54f93eb (nodes.py, read 18 Dec 2026)
  const REQ = ["name", "mode", "concept_type", "background_retention", "ref_resolution", "pool_h", "pool_w", "latent_frames", "identity", "merge", "motion_only", "multiplier", "max_tokens", "description", "save"];
  ok(REQ.every((k) => ex[k] !== undefined), "every required input of the current Create H3 RefMod node is sent (background_retention, multiplier were missing)", REQ.filter((k) => ex[k] === undefined));
  ok(ex.background_retention === 0 && ex.multiplier === 1 && R.PIN.startsWith("54f93eb"), "…at the pack's own defaults; the pin is the commit checked");
  ok(ex.mode === "Full Reference" && ex.concept_type === "identity" && ["refs_image.ref_image_0", "refs_image.ref_image_1", "refs_image.ref_image_2"].every((k) => Array.isArray(ex[k])), "mode Full Reference, concept identity, 0-based image slots - all still valid (the pack's own tests feed ref_image_0)");
  // the schema sync - for the pack's next change
  const info = { MiniMaxH3RefModExtract: { input: { required: { name: ["STRING", {}], mode: [["Compressed Reference", "Full Reference", "training", "encode"], {}], concept_type: [["generic", "identity"], {}], brand_new: ["INT", { default: 7 }], brand_combo: [["a", "b"], {}], vae: ["VAE"] },
      optional: { refs_image: ["COMFY_AUTOGROW_V3", { template: { prefix: "ref_image_", min: 0, max: 16 } }] } } },
    VAELoader: { input: { required: { vae_name: [["MiniMax-H3-Video-VAE-fp16.safetensors", "ae.safetensors"]] } } } };
  const s = R.syncToSchema(b.graph, info);
  ok(s.graph.extract.inputs.brand_new === 7 && s.graph.extract.inputs.brand_combo === "a" && !("vae" in s.graph.extract.inputs && !Array.isArray(s.graph.extract.inputs.vae)), "a new required input: its default (a choice: the first); a link input (VAE) is never filled", s.changes);
  ok(s.graph.vae.inputs.vae_name === "MiniMax-H3-Video-VAE-fp16.safetensors" && s.changes.some((c) => /vae_name/.test(c)), "the H3 VAE under another file name: the one ComfyUI has");
  ok(s.graph.extract.inputs.mode === "Full Reference" && Object.keys(s.graph.extract.inputs).filter((k) => /ref_image/.test(k)).join() === "refs_image.ref_image_0,refs_image.ref_image_1,refs_image.ref_image_2", "valid values stay as they are; slots stay 0-based");
  const s2 = R.syncToSchema(b.graph, { MiniMaxH3RefModExtract: { input: { required: { mode: [["training", "encode"], {}] }, optional: { refs: ["COMFY_AUTOGROW_V3", { template: { prefix: "image_", min: 0 } }] } } } });
  ok(s2.graph.extract.inputs.mode === "encode" && s2.graph.extract.inputs["refs.image_0"] && !s2.graph.extract.inputs["refs_image.ref_image_0"], "if \"Full Reference\" ever goes: encode; a renamed slot group / prefix is followed", s2.changes);
  const s3 = R.syncToSchema(b.graph, { VAELoader: { input: { required: {} } } });
  ok(s3.missing.join() === "MiniMaxH3RefModExtract,MiniMaxH3RefModInspect" && /ComfyUI-MiniMaxH3Mod/.test(R.PACK_MISSING), "ComfyUI without the pack: missing - the routes say which pack to install", s3.missing);
  const off = await R.syncWithComfy(b.graph, { objectInfo: async () => { throw new Error("ECONNREFUSED"); } });
  ok(off.offline && off.graph === b.graph, "ComfyUI not answering: the graph as built (the job waits for ComfyUI)");
  const on = await R.syncWithComfy(b.graph, { objectInfo: async () => info });
  ok(!on.offline && on.graph.extract.inputs.brand_new === 7, "ComfyUI answering: fitted");
  const fs = require("fs"), RC = fs.readFileSync(path.join(ROOT, "routes/characters.js"), "utf8"), RL = fs.readFileSync(path.join(ROOT, "routes/refmodLib.js"), "utf8");
  ok(/await refmods\.syncWithComfy\(built\.graph\)/.test(RC) && /RMs\.syncWithComfy\(ex\.params\.graph\)/.test(RL), "both extraction routes (the editor's 🧬 / 🗂, the RefMod manager) fit their graph first");
  console.log(`RESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
