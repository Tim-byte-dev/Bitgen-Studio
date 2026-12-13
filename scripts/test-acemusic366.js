#!/usr/bin/env node
/* bitGen Studio 3.366.0: 🎵 ACE Music V1 Flash is rendered by audio.cpp - Generate no longer sends it through ComfyUI's checks.
 * Tim: "Model will be refused by ComfyUI. you have: ace-music-v1-flash-q8_0.gguf wanted: a diffusion_models (unet_name) - i don't think
 * comyfyui works with this it looks like it has an audio.cpp, should we try that way?" - it already ran on audio.cpp (3.357.0), but the
 * page took the saved style's engine ("comfy" for every music style) instead of its arch's, started ComfyUI and checked the GGUF against
 * its lists. Also: a GGUF already in one of ComfyUI's model folders is used from there (no second 6.77 GB download). */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const rd = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
(async () => {
  // ---- the engine rule (static/muaudiocpp.js, pure)
  global.window = {}; require(path.join(ROOT, "static", "muaudiocpp.js")); const MU = global.window.H3MuAudiocpp;
  const cat = JSON.parse(rd("lib/musicArch.json")), flash = cat.archs.find((a) => a.id === "ace-music-v1-flash"), step = cat.archs.find((a) => a.id === "ace-step-1.5");
  check("engineOf: an ACE Music V1 Flash style saved with engine \"comfy\" (as every music style is) renders on audiocpp - its arch says so", MU.engineOf({ arch: "ace-music-v1-flash", engine: "comfy" }, flash) === "audiocpp");
  check("…an ACE-Step style stays on ComfyUI; an arch with another id is not believed (the style's own engine); nothing = comfy",
    MU.engineOf({ arch: "ace-step-1.5", engine: "comfy" }, step) === "comfy" && MU.engineOf({ arch: "ace-step-1.5", engine: "comfy" }, flash) === "comfy" && MU.engineOf({}, null) === "comfy");
  // ---- the page: Generate Music asks the arch first, skips ComfyUI for audio.cpp
  const H = rd("static/index.html"), i = H.indexOf("async function startMusicJob"), body = H.slice(i, H.indexOf("\n}\n", i));
  check("startMusicJob: the engine from H3MuAudiocpp.engineOf(style, its arch); ComfyUI started, pods asked and comfyPreflight run only for a ComfyUI style",
    /const engM = window\.H3MuAudiocpp \? H3MuAudiocpp\.engineOf\(st, muArchOf\(st\.arch\)\)/.test(body) && /await loadMuCat\(\);/.test(body)
    && /if \(viaComfy && !onPodM && !\(await ensureComfyReady\(/.test(body) && /const why = onPodM \|\| !viaComfy \? null : await comfyPreflight\(st\)/.test(body) && /const onPodM = viaComfy &&/.test(body), body.slice(0, 900));
  // ---- the GGUF in a ComfyUI models folder
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "acm366-")); process.env.BITGEN_ADDON_BASE = path.join(tmp, "app");
  const AM = require(path.join(ROOT, "lib", "aceMusicAddon.js"));
  const croot = path.join(tmp, "ComfyUI", "models", "diffusion_models"); fs.mkdirSync(croot, { recursive: true });
  fs.writeFileSync(path.join(croot, "ace-music-v1-flash-q8_0.gguf"), "GGUF");
  const found = { models: [{ name: "ace-music-v1-flash-q8_0.gguf", cat: "diffusion_models", root: croot }, { name: "other.gguf", cat: "diffusion_models", root: croot }] };
  check("inComfyFolders: the GGUF next to ComfyUI's models -> its full path; one that is listed but gone -> null", AM.inComfyFolders("ace-music-v1-flash-q8_0.gguf", found) === path.join(croot, "ace-music-v1-flash-q8_0.gguf") && AM.inComfyFolders("other.gguf", found) === null);
  check("modelPath: nothing in <app>/acemusic/models -> the one in ComfyUI's folder (the style's name, or the first ITEM there)",
    AM.modelPath(undefined, "ace-music-v1-flash-q8_0.gguf", { found }) === path.join(croot, "ace-music-v1-flash-q8_0.gguf") && AM.modelPath(undefined, "", { found }) === path.join(croot, "ace-music-v1-flash-q8_0.gguf"));
  const own = path.join(tmp, "app", "acemusic", "models"); fs.mkdirSync(own, { recursive: true }); fs.writeFileSync(path.join(own, "ace-music-v1-flash-f16.gguf"), "GGUF");
  check("…the add-on's own folder still comes first", AM.modelPath(undefined, "ace-music-v1-flash-f16.gguf", { found }) === path.join(own, "ace-music-v1-flash-f16.gguf"));
  fs.unlinkSync(path.join(own, "ace-music-v1-flash-f16.gguf"));
  const cli = path.join(tmp, "audiocpp_cli"); fs.writeFileSync(cli, "x"); const cfg = { acemusic: { cli } };
  check("missing(): with the CLI built and the GGUF only in ComfyUI's folder - nothing missing", AM.missing(undefined, { cfg, found }).length === 0, AM.missing(undefined, { cfg, found }));
  const job = AM.jobFor({ model: "ace-music-v1-flash-q8_0.gguf" }, flash, { cfg, found, gpu: { vendor: "nvidia" } });
  check("jobFor: the job carries the ComfyUI folder's GGUF and the CLI", job.audiocpp && job.audiocpp.model === path.join(croot, "ace-music-v1-flash-q8_0.gguf") && job.audiocpp.cli === cli, job);
  const logs = [], dls = [];
  const r = await AM.install({ base: undefined, cfg, found, picks: ["q8_0"], log: (l) => logs.push(l), download: async (u, f) => { dls.push(u); return { ok: true }; } });
  check("install: Q8_0 ticked but already in ComfyUI's folder - not downloaded again, the log says where it is used from", dls.length === 0 && logs.some((l) => /using the one in ComfyUI's models folder/.test(l)) && r.ok === true, { dls, logs: logs.slice(-3), r });
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL: the test ran - " + (e.stack || e)); console.log("\nRESULT: " + pass + " passed, " + (fail + 1) + " failed"); process.exit(1); });
