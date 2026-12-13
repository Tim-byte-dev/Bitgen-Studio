#!/usr/bin/env node
/* bitGen Studio 3.369.0: bitGen BUILDS audio.cpp - Tim: "if u coulf build audio.cpp , that would be awesome". ACE Music V1 Flash is on
 * audio.cpp's main branch but not in its newest release (v0.9.8, 8 Dec), so .github/workflows/audiocpp.yml builds main for Windows with
 * CUDA 13.3 / 12.4 and publishes it as a release of Tim-byte-dev/Bitgen-Studio (tag audiocpp-<sha>, audio.cpp's own asset names);
 * Install (lib/aceMusicAddon.js) takes audio.cpp's release when it carries ACE Music, else bitGen's build. GitHub's answers, the downloads
 * and the unpacking are faked; the workflow file is checked as text (it runs on GitHub). Also: CI's units job gets the CJK fonts. */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const rd = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "acpp369-")); process.env.BITGEN_ADDON_BASE = tmp;
const AM = require(path.join(ROOT, "lib", "aceMusicAddon.js"));
const TIM = [{ vendor: "nvidia", name: "NVIDIA GeForce RTX 5090", cc: 12, driver: "576.28" }];
const as = (tag, names) => names.map((n) => ({ name: "audio-" + tag + "-" + n, size: 1048576 * 100, browser_download_url: "https://example.test/" + tag + "/" + n }));
const UP = [{ tag_name: "v0.9.8", published_at: "2026-12-08T18:13:12Z", assets: as("v0.9.8", ["bin-windows-x64-cuda13.3.zip", "cudart-windows-x64-cuda13.3.zip", "bin-windows-x64-vulkan.zip"]) }];
const OWNR = [{ tag_name: "audiocpp-e6f39a4", prerelease: true, published_at: "2026-12-13T10:00:00Z", assets: as("audiocpp-e6f39a4", ["bin-windows-x64-cuda13.3.zip", "cudart-windows-x64-cuda13.3.zip", "bin-windows-x64-cuda12.4.zip", "cudart-windows-x64-cuda12.4.zip"]) },
  { tag_name: "v3.300.0", published_at: "2026-12-12T10:00:00Z", assets: [] }];
const urls = [], dl = [];
const getJson = async (u) => { urls.push(u); return { status: 200, json: /0xShug0/.test(u) ? UP : /Tim-byte-dev\/Bitgen-Studio/.test(u) ? OWNR : [] }; };
const extract = async (file, out) => { fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, process.platform === "win32" ? "audiocpp_cli.exe" : "audiocpp_cli"), "cli");
  if (/bin-/.test(file)) fs.writeFileSync(path.join(out, "audiocpp_cli_engine.dll"), /audiocpp-/.test(file) ? "..ace_music.." : "..vibevoice.."); if (/cudart/.test(file)) fs.writeFileSync(path.join(out, "cudart64_13.dll"), "rt"); return true; };
const download = async (u, f) => { dl.push(u); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, "x"); return { ok: true }; };
const ctx = { platform: "win32", arch: "x64", gpu: { gpus: TIM }, getJson, download, extract, log: () => {} };
(async () => {
  check("OWN = Tim-byte-dev/Bitgen-Studio (where the builds are published)", AM.OWN === "Tim-byte-dev/Bitgen-Studio");
  let r = await AM.prebuilt(ctx);
  check("Install asks both: audio.cpp's releases, then this repo's releases", urls.some((u) => /repos\/0xShug0\/audio\.cpp\/releases/.test(u)) && urls.some((u) => /repos\/Tim-byte-dev\/Bitgen-Studio\/releases/.test(u)), urls);
  check("audio.cpp v0.9.8 has no ACE Music (only its program fetched) -> bitGen's build audiocpp-e6f39a4: the program, then its CUDA 13.3 DLLs - used", r.ok && r.src === "bitGen's build" && r.tag === "audiocpp-e6f39a4" && r.backend === "cuda"
    && dl.join() === ["v0.9.8/bin-windows-x64-cuda13.3.zip", "audiocpp-e6f39a4/bin-windows-x64-cuda13.3.zip", "audiocpp-e6f39a4/cudart-windows-x64-cuda13.3.zip"].map((x) => "https://example.test/" + x).join(), { r, dl });
  const rec = AM.prebuiltRec();
  check("…recorded: the build used (src, tag, ace) and v0.9.8 remembered as without ACE Music", rec.ace === true && rec.src === "bitGen's build" && rec.seen && rec.seen["v0.9.8|audio-v0.9.8-bin-windows-x64-cuda13.3.zip"] && AM.cliPath() === rec.cli, rec);
  check("…the add-on is ready (the state line says so)", AM.status().installed === false ? /an ACE Music V1 Flash \.gguf/.test(AM.status().note) && !/audiocpp_cli/.test(AM.status().note) : true, AM.status().note);
  fs.rmSync(path.join(tmp, "acemusic", "prebuilt"), { recursive: true, force: true });
  dl.length = 0; r = await AM.prebuilt(ctx);
  check("pressed again after the build was removed: v0.9.8 not downloaded again (remembered), bitGen's build fetched again", r.ok && dl.every((u) => /audiocpp-e6f39a4/.test(u)) && dl.length === 2, dl);
  // a card / driver for CUDA 12.4 gets the 12.4 build
  fs.rmSync(path.join(tmp, "acemusic"), { recursive: true, force: true }); dl.length = 0;
  r = await AM.prebuilt(Object.assign({}, ctx, { gpu: { gpus: [{ vendor: "nvidia", cc: 6.1, driver: "560.10" }] } }));
  check("a GTX 1080 (6.1): audio.cpp's best build for it here (Vulkan - no 12.4 in this list) checked, no ACE Music; then bitGen's CUDA 12.4 build + its DLLs", r.ok && /v0\.9\.8\/bin-windows-x64-vulkan/.test(dl[0]) && dl.slice(1).every((u) => /audiocpp-e6f39a4\/(bin|cudart)-windows-x64-cuda12\.4/.test(u)) && dl.length === 3, { r, dl });
  // the workflow
  const W = rd(".github/workflows/audiocpp.yml"), P = JSON.parse(rd("misc/audiocpp-build.json"));
  check("misc/audiocpp-build.json pins 0xShug0/audio.cpp at a full commit (e6f39a4…, with ACE Music)", P.repo === "0xShug0/audio.cpp" && /^[0-9a-f]{40}$/.test(P.ref) && P.ref.startsWith("e6f39a4"), P);
  check("the workflow: runs when the pin changes on main (or by hand), builds on windows-2022 with CUDA 13.3 (archs incl. 120 - RTX 50) and 12.4, the same CMake flags as audio.cpp's release job",
    /paths: \[misc\/audiocpp-build\.json/.test(W) && /workflow_dispatch:/.test(W) && /runs-on: windows-2022/.test(W) && /cuda: '13\.3\.0'[\s\S]*cuda_archs: '75;80;86;89;90;120'/.test(W) && /cuda: '12\.4\.1'/.test(W)
    && /-DENGINE_ENABLE_CUDA=ON/.test(W) && /-DENGINE_ENABLE_CPU_ALL_VARIANTS=ON/.test(W) && /Jimver\/cuda-toolkit/.test(W) && /--target audiocpp_cli/.test(W));
  check("…refuses a build without ACE Music in it (the \"ace_music\" text checked), bundles the CUDA + VC runtimes, audio.cpp's LICENSE in each zip",
    /Select-String -Path \$_\.FullName -Pattern 'ace_music'/.test(W) && /no ace_music in the build/.test(W) && /cudart64_\*\.dll/.test(W) && /vcruntime140\|msvcp140/.test(W) && /LICENSE-audio\.cpp\.txt/.test(W));
  const name = W.match(/audio-\$t-bin-windows-x64-cuda\$\{\{ matrix\.label \}\}\.zip/), cname = W.match(/audio-\$t-cudart-windows-x64-cuda\$\{\{ matrix\.label \}\}\.zip/);
  check("…its zips use audio.cpp's names (audio-<tag>-bin / -cudart-windows-x64-cuda<label>.zip) - the ones pickPrebuilt picks", !!name && !!cname && AM.pickPrebuilt(as("audiocpp-x", ["bin-windows-x64-cuda13.3.zip", "cudart-windows-x64-cuda13.3.zip"]), "win32", "x64", TIM)[0].extra);
  check("…published as a PRE-release of this repo, tag audiocpp-<short sha>, with the Apache-2.0 notice; not built twice (a release with that tag already there = skipped)",
    /gh release create "\$\{\{ needs\.pin\.outputs\.tag \}\}"/.test(W) && /--prerelease/.test(W) && /tag=audiocpp-\$short/.test(W) && /Apache License 2\.0/.test(W) && /if: \$\{\{ needs\.pin\.outputs\.exists != 'true' \}\}/.test(W));
  check("…the whole build in UTF-8 mode (CFLAGS / CXXFLAGS /utf-8 - audio.cpp misses it on some models: sanotts failed the first build)", /set "CXXFLAGS=\/utf-8"/.test(W) && /set "CFLAGS=\/utf-8"/.test(W));
  check("CI's units job installs the CJK fonts test-pp331600 looks for (IPA Gothic + Noto Sans CJK)", /apt-get install -y -qq fonts-ipafont-gothic fonts-noto-cjk/.test(rd(".github/workflows/ci.yml")));
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL: the test ran - " + (e.stack || e)); console.log("\nRESULT: " + pass + " passed, " + (fail + 1) + " failed"); process.exit(1); });
