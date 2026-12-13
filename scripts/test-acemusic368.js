#!/usr/bin/env node
/* bitGen Studio 3.368.0: 🎵 ACE Music V1 Flash - Install takes a READY-MADE audio.cpp when its newest release carries ACE Music, so no
 * compilers are needed. Tim's Install stopped at "audio.cpp has to be BUILT here (ACE Music is not in its release[d prebuilts]" - no CMake
 * on his PC. The release assets below are audio.cpp v0.9.8's real names (8 Dec 2026); the downloads, unpacking and GitHub's answer are
 * faked in a temp folder. RTX 5090 (compute 12.0) + RTX 3090 = Tim's machine. */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const rd = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "acm368-")); process.env.BITGEN_ADDON_BASE = tmp;
const AM = require(path.join(ROOT, "lib", "aceMusicAddon.js"));
const NAMES = ["bin-macos-arm64-metal.tar.gz", "bin-macos-x64-cpu.tar.gz", "bin-ubuntu-x64-cpu.tar.gz", "bin-ubuntu-x64-cuda12.8-colab.tar.gz", "bin-ubuntu-x64-vulkan.tar.gz",
  "bin-windows-x64-cpu-portable.zip", "bin-windows-x64-cpu.zip", "bin-windows-x64-cuda12.4.zip", "bin-windows-x64-cuda13.3.zip", "bin-windows-x64-vulkan-portable.zip", "bin-windows-x64-vulkan.zip",
  "cudart-windows-x64-cuda12.4.zip", "cudart-windows-x64-cuda13.3.zip", "lib-windows-x64-cuda13.3.zip"];
const assets = (tag) => NAMES.map((n) => ({ name: "audio-" + tag + "-" + n, size: 1048576 * 100, browser_download_url: "https://example.test/" + tag + "/" + n }));
const TIM = [{ vendor: "nvidia", name: "NVIDIA GeForce RTX 5090", cc: 12, driver: "576.28" }, { vendor: "nvidia", name: "NVIDIA GeForce RTX 3090", cc: 8.6, driver: "576.28" }];
(async () => {
  check("cudaLabel: an RTX 5090 (compute 12) needs CUDA 13.3 - the 12.4 build has no code for it", AM.cudaLabel(TIM) === "13.3");
  check("…an RTX 3090 alone: 13.3 with a driver of 580+, else 12.4; a GTX 1080 (6.1): 12.4", AM.cudaLabel([{ vendor: "nvidia", cc: 8.6, driver: "591.44" }]) === "13.3" && AM.cudaLabel([{ vendor: "nvidia", cc: 8.6, driver: "560.94" }]) === "12.4" && AM.cudaLabel([{ vendor: "nvidia", cc: 6.1, driver: "591" }]) === "12.4");
  let pk = AM.pickPrebuilt(assets("v0.9.8"), "win32", "x64", TIM);
  check("pickPrebuilt (Windows, Tim's cards): CUDA 13.3 + its cudart DLLs first, then Vulkan, then CPU (never the -portable or lib packages)", pk.map((x) => x.backend + ":" + x.asset.name.replace("audio-v0.9.8-", "") + (x.extra ? "+" + x.extra.name.replace("audio-v0.9.8-", "") : "")).join(" | ") === "cuda:bin-windows-x64-cuda13.3.zip+cudart-windows-x64-cuda13.3.zip | vulkan:bin-windows-x64-vulkan.zip | cpu:bin-windows-x64-cpu.zip", pk.map((x) => x.asset.name));
  check("…no NVIDIA card: Vulkan first; Linux: Vulkan, CPU (tar.gz); a Mac: Metal (Apple silicon) / CPU (Intel)", AM.pickPrebuilt(assets("t"), "win32", "x64", [])[0].backend === "vulkan" && AM.pickPrebuilt(assets("t"), "linux", "x64", TIM).map((x) => x.backend).join() === "vulkan,cpu"
    && AM.pickPrebuilt(assets("t"), "darwin", "arm64", [])[0].backend === "metal" && AM.pickPrebuilt(assets("t"), "darwin", "x64", [])[0].asset.name === "audio-t-bin-macos-x64-cpu.tar.gz");
  // carriesAce: the program files hold the family name as text; a model_specs entry alone does not count
  const d1 = path.join(tmp, "c1"); fs.mkdirSync(path.join(d1, "model_specs"), { recursive: true }); fs.writeFileSync(path.join(d1, "audiocpp_cli.exe"), "MZ cli"); fs.writeFileSync(path.join(d1, "audiocpp_cli"), "cli"); fs.writeFileSync(path.join(d1, "model_specs", "ace_music.json"), "{\"family\":\"ace_music\"}");
  check("carriesAce: a build without it - its CLI found, no ACE Music (a model_specs file does not count)", !!AM.carriesAce(d1).cli && AM.carriesAce(d1).ace === false, AM.carriesAce(d1));
  fs.writeFileSync(path.join(d1, "audiocpp.dll"), Buffer.concat([Buffer.from("MZ"), Buffer.alloc(5000), Buffer.from("ace_music"), Buffer.alloc(50)]));
  check("…with audiocpp.dll carrying \"ace_music\": ACE Music there", AM.carriesAce(d1).ace === true);
  // prebuilt(): v0.9.8 has no ACE Music -> said, remembered, the CUDA DLLs never fetched, the folder removed
  const dl = [], mk = (withAce) => async (file, out) => { fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, process.platform === "win32" ? "audiocpp_cli.exe" : "audiocpp_cli"), "cli"); if (/bin-/.test(file)) fs.writeFileSync(path.join(out, "audiocpp.dll"), withAce ? "..ace_music.." : "..vibevoice.."); if (/cudart/.test(file)) fs.writeFileSync(path.join(out, "cudart64_13.dll"), "rt"); return true; };
  let rel = [{ tag_name: "v0.9.8", published_at: "2026-12-08T18:13:12Z", assets: assets("v0.9.8") }];
  const base = { platform: "win32", arch: "x64", gpu: { gpus: TIM }, getJson: async () => ({ status: 200, json: rel }), download: async (u, f) => { dl.push(u); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, "x"); return { ok: true }; } };
  let r = await AM.prebuilt(Object.assign({ extract: mk(false) }, base));
  const rec = AM.prebuiltRec();
  check("prebuilt: v0.9.8 (8 Dec) - only the 274 MB program downloaded and checked: no ACE Music, said in words; the CUDA DLLs (549 MB) never fetched", r.ok === false && /v0\.9\.8 \(2026-12-08\),? does not have ACE Music yet/.test(r.why) && dl.length === 1 && /cuda13\.3\.zip$/.test(dl[0]), { r, dl });
  check("…remembered (prebuilt.json: tag, ace false, the day checked), its folder removed", rec.tag === "v0.9.8" && rec.ace === false && /^\d{4}-\d\d-\d\d$/.test(rec.checked) && !fs.existsSync(path.join(tmp, "acemusic", "prebuilt", "v0.9.8")), rec);
  r = await AM.prebuilt(Object.assign({ extract: mk(false) }, base));
  check("…pressed again with the same newest release: not downloaded again, \"checked before\"", r.ok === false && /checked before/.test(r.why) && dl.length === 1, r);
  check("…the add-on's state line says it: audio.cpp's newest release v0.9.8 has no ACE Music yet", /newest release v0\.9\.8 \(2026-12-08\) has no ACE Music yet/.test(AM.status().note), AM.status().note);
  // the next release carries it: the program, then its cudart DLLs; used by the job with --backend cuda
  rel = [{ tag_name: "v0.9.9", published_at: "2026-12-15T10:00:00Z", assets: assets("v0.9.9") }];
  r = await AM.prebuilt(Object.assign({ extract: mk(true) }, base));
  const cli = AM.cliPath();
  check("a release WITH ACE Music: the program and then its CUDA DLLs into acemusic/prebuilt/v0.9.9/, used from there", r.ok && r.backend === "cuda" && dl.length === 3 && /cudart-windows-x64-cuda13\.3/.test(dl[2]) && cli === r.cli && fs.existsSync(path.join(tmp, "acemusic", "prebuilt", "v0.9.9", "cudart64_13.dll")), { r, dl, cli });
  const models = path.join(tmp, "acemusic", "models"); fs.mkdirSync(models, { recursive: true }); fs.writeFileSync(path.join(models, "ace-music-v1-flash-q8_0.gguf"), "GGUF");
  const arch = JSON.parse(rd("lib/musicArch.json")).archs.find((a) => a.id === "ace-music-v1-flash");
  const job = AM.jobFor({ model: "ace-music-v1-flash-q8_0.gguf" }, arch, { cfg: { acemusic: {} }, gpu: { gpus: TIM, vendor: "nvidia" } });
  check("jobFor: the ready-made CLI, its backend (cuda) on the job; argv says --backend cuda", job.audiocpp && job.audiocpp.cli === cli && job.audiocpp.backend === "cuda" && AM.argv(Object.assign({ caption: "x", seconds: 30, seed: 1, out: "o.wav" }, job.audiocpp)).join(" ").includes("--backend cuda"), job);
  check("…a Vulkan build says vulkan (argv --backend vulkan); the worker passes backend through", AM.argv({ cli: "c", model: "m", backend: "vulkan", caption: "x", seconds: 30, seed: 1, out: "o" }).join(" ").includes("--backend vulkan") && /ac\.get\("backend"\) or \("cuda" if ac\.get\("cuda"\) else "cpu"\)/.test(rd("misc/music_worker.py")));
  // install(): no ready-made with ACE Music and no CMake -> the why + what to install (winget lines) + "press Install again after the next release"
  fs.rmSync(path.join(tmp, "acemusic"), { recursive: true, force: true });
  rel = [{ tag_name: "v0.9.8", published_at: "2026-12-08T18:13:12Z", assets: assets("v0.9.8") }];
  const logs = []; r = await AM.install(Object.assign({ extract: mk(false), cmake: null, git: null, cfg: { acemusic: {} }, log: (l) => logs.push(l) }, base));
  check("install, no CMake: says the newest release lacks ACE Music, then the winget lines (CMake, VS Build Tools C++, CUDA 12.8+ for an RTX 50), or press Install again after the next release",
    r.ok === false && /v0\.9\.8 \(2026-12-08\),? does not have ACE Music yet/.test(r.error) && /winget install Kitware\.CMake/.test(r.error) && /Microsoft\.VisualStudio\.2022\.BuildTools/.test(r.error) && /VCTools/.test(r.error) && /winget install Nvidia\.CUDA/.test(r.error) && /next release/.test(r.error) && logs.some((l) => /no ready-made audio\.cpp with ACE Music/.test(l)), r.error);
  rel = [{ tag_name: "v0.9.9", published_at: "2026-12-15T10:00:00Z", assets: assets("v0.9.9") }];
  r = await AM.install(Object.assign({ extract: mk(true), cmake: null, git: null, cfg: { acemusic: {} }, picks: ["q8_0"], log: () => {}, found: { models: [] } }, base, { download: async (u, f) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, "x"); return { ok: true }; } }));
  check("install with a release that carries ACE Music: no CMake needed - installed (the CLI ready-made, the GGUF downloaded)", r.ok === true && !!AM.cliPath(), r);
  const AD = rd("lib/addons.js");
  check("Settings ▸ Add-ons says it: a ready-made release when it carries ACE Music, else built (CUDA 12.8+ for an RTX 50)", /Install takes (its newest ready-made release when that release carries ACE Music|a ready-made build with ACE Music)/.test(AD) && /12\.8\+ for an RTX 50/.test(AD));
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL: the test ran - " + (e.stack || e)); console.log("\nRESULT: " + pass + " passed, " + (fail + 1) + " failed"); process.exit(1); });
