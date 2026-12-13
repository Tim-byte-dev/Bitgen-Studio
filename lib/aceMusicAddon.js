// bitGen Studio — lib/aceMusicAddon.js (3.357.0): Settings ▸ Add-ons ▸ 🎵 ACE Music V1 Flash - a music model (text + lyrics -> a song,
// 48 kHz stereo) run by audio.cpp, not ComfyUI. Tim: "can you add this as one of our music models please"
// (https://huggingface.co/audio-cpp/ACE-Music-V1-Flash-GGUF).
//
// The model card (checked 13 Dec 2026): a self-contained GGUF packaging of ACE Music v1 Flash (base Qwen3.5-2B; finetune ACE-Music/
// ACE-Music-V1-Flash) - each .gguf holds the language model, text encoders, diffusion transformer, waveform decoder, tokenizers and
// the lyric-language classifier: no Python, no separate VAE. Runtime: audio.cpp (github.com/0xShug0/audio.cpp) `audiocpp_cli --task gen
// --family ace_music` - an initial port NOT in audio.cpp's released prebuilts, so it is BUILT FROM SOURCE here (CMake + a C++ compiler;
// the CUDA toolkit for an NVIDIA card). LICENCE: the ACE Music v1 Flash Community License Agreement (not Apache-2.0) - visible ACE Music
// attribution required, conditions on commercial use and music-generation services: said in the add-on, the style's note and the log.
// The install, into <app>/acemusic/:
//   audio.cpp/      the code (git clone)          build/     its CMake build (audiocpp_cli)
//   models/         the GGUF you tick: q8_0 (6.77 GB, the default), f16 (10.3 GB), q4_0 (4.89 GB - "upload pending" on the card)
// A copy of audiocpp_cli you built yourself: config acemusic.cli (its full path) is used before the add-on's own.
// 3.366.0: a GGUF already in one of ComfyUI's model folders is used from there (inComfyFolders) - the installer does not download it again.
// 3.368.0 (Tim's Install stopped at "audio.cpp has to be BUILT here" - no CMake on his PC): Install first looks for a READY-MADE audio.cpp -
//   the newest release's build for this machine (Windows: CUDA 13.3 for an RTX 50 / a new driver, else 12.4 with its cudart DLLs, Vulkan,
//   CPU; Linux: Vulkan, CPU; macOS: Metal) - unpacked into acemusic/prebuilt/<tag>/ and used only if its program carries ACE Music (the
//   "ace_music" family is compiled in as text). On 13 Dec the newest release, v0.9.8 (8 Dec), predates ACE Music (it is on audio.cpp's main
//   branch): the release checked is remembered (acemusic/prebuilt.json) so the same one is not downloaded again, and Install builds from
//   source when CMake is there, else says what to install (winget lines) - or to press Install again after audio.cpp's next release.
//   pickPrebuilt / cudaLabel / carriesAce (pure), prebuilt(ctx); jobFor's audiocpp.backend (cuda | vulkan | metal | cpu).
// paths / cliPath / modelPath / inComfyFolders / missing / status / install / remove / argv (pure: scripts/test-acemusic357.js, test-acemusic366.js)
"use strict";
const fs = require("fs");
const path = require("path");
const core = require("./core");
const X = require("./setupExec");

const REPO = "https://github.com/0xShug0/audio.cpp";
const HF = "https://huggingface.co/audio-cpp/ACE-Music-V1-Flash-GGUF/resolve/main/";
const API = () => (process.env.BITGEN_GH_API || "https://api.github.com").replace(/\/$/, "");   // 3.368.0: the ready-made releases
const OWN = "Tim-byte-dev/Bitgen-Studio";                         // 3.369.0: bitGen's own builds of audio.cpp main (tags audiocpp-<sha>)
const ITEMS = [
  { id: "q8_0", file: "ace-music-v1-flash-q8_0.gguf", label: "Q8_0 (6.77 GB) - the default", size: "6.77 GB", dflt: true },
  { id: "q4_0", file: "ace-music-v1-flash-q4_0.gguf", label: "Q4_0 (4.89 GB) - less VRAM (its upload was pending on 13 Dec)", size: "4.89 GB", dflt: false },
  { id: "f16", file: "ace-music-v1-flash-f16.gguf", label: "F16 (10.3 GB) - full precision", size: "10.3 GB", dflt: false },
];
const LICENSE = "ACE Music v1 Flash Community License Agreement (not Apache-2.0): songs made with it must carry visible ACE Music "
  + "attribution, and commercial use / music-generation services have conditions - read it on the model card before you publish.";
const NOTICE = "🎵 ACE Music V1 Flash writes a whole song - 48 kHz stereo - from a style caption and your lyrics (or an instrumental from the "
  + "caption alone). It runs on this computer through audio.cpp (built from source here - CMake and a C++ compiler; the CUDA toolkit "
  + "for an NVIDIA card). " + LICENSE;
const LINKS = [
  { label: "audio.cpp (GitHub)", url: REPO, kind: "pack", dest: "acemusic/audio.cpp" },
  { label: "audio-cpp/ACE-Music-V1-Flash-GGUF (Hugging Face - its own licence)", url: "https://huggingface.co/audio-cpp/ACE-Music-V1-Flash-GGUF", kind: "model", dest: "acemusic/models" },
];
const has = (p) => { try { return fs.statSync(p).size > 0; } catch { return false; } };

function paths(base) {
  const b = base || process.env.BITGEN_ADDON_BASE || core.BASE, dir = path.join(b, "acemusic");
  return { dir, src: path.join(dir, "audio.cpp"), build: path.join(dir, "build"), models: path.join(dir, "models"), pre: path.join(dir, "prebuilt"), rec: path.join(dir, "prebuilt.json") };
}
/** 3.368.0: what Install found of the ready-made releases: {tag, date, asset, backend, cli, ace} | {} */
function prebuiltRec(base) { try { return JSON.parse(fs.readFileSync(paths(base).rec, "utf8")) || {}; } catch { return {}; } }
/** 3.368.0: the CUDA build for these cards (pure): an RTX 50 (compute 10+) needs 13.3; 7.5+ takes 13.3 with a driver of 580 or newer;
    older cards / drivers take 12.4 (it runs back to Pascal) */
function cudaLabel(gpus) {
  const nv = (gpus || []).filter((g) => g && g.vendor === "nvidia"), cc = Math.max(0, ...nv.map((g) => +g.cc || 0)), drv = Math.max(0, ...nv.map((g) => parseFloat(g.driver) || 0));
  if (cc >= 10) return "13.3";
  return cc >= 7.5 && drv >= 580 ? "13.3" : "12.4";
}
/** 3.368.0: a release's assets -> the builds for this machine, best first: [{asset, extra (the cudart DLLs) | null, backend}] (pure) */
function pickPrebuilt(assets, platform, arch, gpus) {
  const A = assets || [], by = (re) => A.find((a) => re.test(a.name)), out = [];
  const add = (re, backend, extraRe) => { const a = by(re); if (a) out.push({ asset: a, extra: extraRe ? by(extraRe) || null : null, backend }); };
  const nv = (gpus || []).some((g) => g && g.vendor === "nvidia");
  if (platform === "win32") {
    if (nv) { const L = cudaLabel(gpus).replace(".", "\\."); add(new RegExp("^audio-.*-bin-windows-x64-cuda" + L + "\\.zip$"), "cuda", new RegExp("^audio-.*-cudart-windows-x64-cuda" + L + "\\.zip$")); }
    add(/^audio-.*-bin-windows-x64-vulkan\.zip$/, "vulkan"); add(/^audio-.*-bin-windows-x64-cpu\.zip$/, "cpu");
  } else if (platform === "linux") {
    add(/^audio-.*-bin-ubuntu-x64-vulkan\.tar\.gz$/, "vulkan"); add(/^audio-.*-bin-ubuntu-x64-cpu\.tar\.gz$/, "cpu");
  } else if (platform === "darwin") {
    if (arch === "arm64") add(/^audio-.*-bin-macos-arm64-metal\.tar\.gz$/, "metal"); else add(/^audio-.*-bin-macos-x64-cpu\.tar\.gz$/, "cpu");   // (v0.9.8's names)
  }
  return out;
}
/** 3.368.0: does an unpacked build carry ACE Music? - its program files (not the CUDA / Vulkan / C++ runtime DLLs) hold the text
    "ace_music" (the family's name compiled in). -> {cli, ace} */
function carriesAce(dir) {
  const exe = process.platform === "win32" ? "audiocpp_cli.exe" : "audiocpp_cli";
  let cli = "", ace = false; const stack = [dir];
  while (stack.length) {
    const d = stack.pop(); let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { continue; }
    for (const e of ents) {
      const f = path.join(d, e.name);
      if (e.isDirectory()) { if (!/^(model_specs|tools|docs)$/i.test(e.name)) stack.push(f); continue; }
      if (e.name === exe || e.name === "audiocpp_cli") cli = cli || f;
      // any program file but the CUDA / Vulkan / C++ runtimes (under 700 MB) - the family may sit in the CLI or in a library beside it
      if (!ace && /(\.exe|\.dll|\.so(\.\d+)*|\.dylib|^[^.]+)$/i.test(e.name) && !/^(lib)?(cu|nv|vulkan|msvcp|vcruntime|concrt|gomp|stdc\+\+|omp)/i.test(e.name)) {
        try { if (fs.statSync(f).size < 700 * 1048576 && fs.readFileSync(f).indexOf("ace_music") >= 0) ace = true; } catch { /* unreadable */ }
      }
    }
  }
  return { cli, ace };
}
/** the audiocpp_cli to run: config acemusic.cli, else the add-on's build (single- or multi-config generators), else null */
function cliPath(base, cfg) {
  const own = String((((cfg || core.getConfig() || {}).acemusic) || {}).cli || "").trim();
  if (own && has(own)) return own;
  const p = paths(base), exe = process.platform === "win32" ? "audiocpp_cli.exe" : "audiocpp_cli";
  const pr = prebuiltRec(base); if (pr.ace && pr.cli && has(pr.cli)) return pr.cli;           // 3.368.0: a ready-made release that carries ACE Music
  for (const c of [["bin", exe], ["bin", "Release", exe], ["Release", exe], [exe]]) { const f = path.join(p.build, ...c); if (has(f)) return f; }
  return null;
}
/** 3.366.0: a GGUF already in one of ComfyUI's model folders (misc/models_found.json - lib/modelsFound.js) -> its full path | null.
 *  Tim downloaded ace-music-v1-flash-q8_0.gguf next to his ComfyUI models; ComfyUI cannot load it, but audio.cpp can - no second
 *  6.77 GB copy. found = the found-models list (tests) */
function inComfyFolders(name, found) {
  const n = path.basename(String(name || "")); if (!n) return null;
  let list = found;
  if (!list) { try { list = require("./modelsFound").read(); } catch { list = null; } }
  for (const m of ((list && list.models) || [])) {
    if (!m || !m.root || path.basename(String(m.name || "")) !== n) continue;
    const f = path.join(m.root, m.name); if (has(f)) return f;
  }
  return null;
}
/** the model file: a name / path the style gives (models/ or absolute), else the first ticked one present (q8_0, q4_0, f16) - in
 *  <app>/acemusic/models first, then (3.366.0) in ComfyUI's model folders. o.found: the found-models list (tests) */
function modelPath(base, want, o) {
  const p = paths(base), w = String(want || "").trim(), found = o && o.found;
  if (w) { if (path.isAbsolute(w) && has(w)) return w; const f = path.join(p.models, path.basename(w)); if (has(f)) return f; }
  for (const it of ITEMS) { const f = path.join(p.models, it.file); if (has(f)) return f; }
  if (w && /\.gguf$/i.test(w)) { const c = inComfyFolders(w, found); if (c) return c; }
  for (const it of ITEMS) { const c = inComfyFolders(it.file, found); if (c) return c; }
  return null;
}
function missing(base, o) {
  const out = [];
  if (!cliPath(base, o && o.cfg)) out.push({ id: "cli", what: "audio.cpp's audiocpp_cli (a ready-made release with ACE Music, else built from source)", how: "Install" });
  if (!modelPath(base, o && o.model, o)) out.push({ id: "model", what: "an ACE Music V1 Flash .gguf", how: "Install (tick one)" });
  return out;
}
function status(base) {
  const p = paths(base), items = ITEMS.map((it) => ({ id: it.id, label: it.label, dflt: it.dflt, present: has(path.join(p.models, it.file)) || !!inComfyFolders(it.file), size: it.size, need: false }));   // 3.368.0: + one in a ComfyUI models folder
  const m = missing(base), pr = prebuiltRec(base);
  const seen = pr.tag && pr.ace === false ? " · " + (pr.src === "bitGen's build" ? "bitGen's build " : "audio.cpp's newest release ") + pr.tag + " (" + pr.date + ") has no ACE Music yet (checked " + pr.checked + ")" : "";   // 3.368.0
  if (!m.length) return { installed: true, items, note: "ready - " + path.basename(cliPath(base)) + " + " + items.filter((i) => i.present).map((i) => i.id).join(", ") + " (Settings ▸ Audio ▸ Music styles ▸ the ACE Music V1 Flash style). " + LICENSE };
  return { installed: false, items, note: !fs.existsSync(p.dir) ? "not installed. " + NOTICE : "almost: " + m.map((x) => `${x.what} (${x.how})`).join("; ") + seen };
}
/** 3.368.0: why it cannot be built here, and what to do - the ready-made check's answer first, then the tools (winget lines on Windows) */
function buildNeeds(ctx, pre) {
  const win = (ctx.platform || process.platform) === "win32", nv = JSON.stringify(ctx.gpu || {}).includes('"nvidia"');
  const head = pre && !pre.ok ? pre.why + ". " : "";
  // 3.370.1: bitGen's own build not published yet - the easy way first (Tim's log only offered compilers)
  const wait = pre && !pre.ok && pre.ownNone === true ? "Easiest: press Install again once bitGen's audio.cpp build is published (github.com/" + OWN + "/releases, \"audio.cpp … ACE Music\") - it downloads ready-made, no compilers. " : "";
  const tools = win ? "To build it here instead, install (then press Install again): CMake - winget install Kitware.CMake; the C++ compiler - winget install Microsoft.VisualStudio.2022.BuildTools --override \"--quiet --wait --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended\"" + (nv ? "; the CUDA toolkit (12.8 or newer for an RTX 50) - winget install Nvidia.CUDA" : "") + ". Or press Install again after audio.cpp's next release - when a release carries ACE Music, Install downloads it ready-made, no compilers."
    : "To build it here instead: CMake and a C++ compiler" + (nv ? " (and the CUDA toolkit)" : "") + " - then press Install again; or press Install again after audio.cpp's next release (a ready-made build with ACE Music needs no compilers).";
  return head + wait + tools;
}
/** 3.368.0: unpack a release archive: .zip -> the system unzip (keeps exec bits) else lib/unzip; .tar.gz -> tar */
async function unpack(file, out, ctx) {
  fs.mkdirSync(out, { recursive: true });
  if (/\.tar\.gz$/i.test(file)) return (await (ctx.run || X.run)("tar", ["-xzf", file, "-C", out], { log: ctx.log })) === 0;
  const uz = process.platform === "win32" ? null : X.which("unzip");
  if (uz && (await (ctx.run || X.run)(uz, ["-q", "-o", file, "-d", out], { log: ctx.log })) === 0) return true;
  require("./unzip").extract(file, out); return true;
}
/** 3.368.0: a READY-MADE audio.cpp for this machine, kept only if it carries ACE Music. 3.369.0 (Tim: "if u coulf build audio.cpp , that
    would be awesome"): from audio.cpp's own newest release first, then bitGen's own builds of audio.cpp main (releases of OWN tagged
    audiocpp-<sha> - .github/workflows/audiocpp.yml). A release found without ACE Music is remembered (rec.seen) and not downloaded again.
    ctx = {log, base, gpu, getJson, download, extract(file, out), platform, arch} -> {ok, cli, backend, tag, src} | {ok: false, why, tag} */
async function prebuilt(ctx) {
  const log = ctx.log || (() => {}), p = paths(ctx.base), plat = ctx.platform || process.platform, arch = ctx.arch || process.arch;
  const gj = ctx.getJson || X.getJson, cands = [], whys = [];
  let ownNone = false;   // 3.370.1: true = bitGen's own audio.cpp build is not published yet (still building on GitHub, or not started)
  const up = await gj(API() + "/repos/0xShug0/audio.cpp/releases?per_page=5", {});
  if (up.status === 200 && Array.isArray(up.json) && up.json.length) { const rel = up.json.find((x) => x && !x.draft && !x.prerelease) || up.json[0]; cands.push({ rel, src: "audio.cpp" }); }
  else whys.push("GitHub did not list audio.cpp's releases (" + (up.status || up.error || "no answer") + ")");
  const own = await gj(API() + "/repos/" + OWN + "/releases?per_page=30", {});
  if (own.status === 200 && Array.isArray(own.json)) { const rel = own.json.filter((x) => x && !x.draft && /^audiocpp-/.test(String(x.tag_name || ""))).sort((a, b) => String(b.published_at || "").localeCompare(String(a.published_at || "")))[0]; if (rel) cands.push({ rel, src: "bitGen's build" }); else ownNone = true; }
  else ownNone = "unlisted";   // 3.370.1: GitHub did not answer for bitGen's releases
  if (ownNone === true) whys.push("bitGen's own audio.cpp build (with ACE Music) is not published yet - it is built on GitHub and takes a few hours");
  else if (ownNone) whys.push("GitHub did not list bitGen's releases (" + (own.status || own.error || "no answer") + ")");
  if (!cands.length) return { ok: false, ownNone, why: whys.join("; ") || "no audio.cpp releases found" };
  const old = prebuiltRec(ctx.base), seen = Object.assign({}, old.seen || {});
  if (old.tag && old.asset && old.ace === false) seen[old.tag + "|" + old.asset] = { date: old.date, checked: old.checked };   // (a 3.368.0 record)
  let lastNo = null;
  for (const c of cands) {
    const tag = String(c.rel.tag_name || ""), date = String(c.rel.published_at || "").slice(0, 10), picks = pickPrebuilt(c.rel.assets, plat, arch, (ctx.gpu || {}).gpus);
    if (!picks.length) { whys.push(c.src + " " + tag + " has no build for " + plat + " / " + arch); continue; }
    const pk = picks[0], key = tag + "|" + pk.asset.name;
    if (seen[key]) { lastNo = { tag, date: seen[key].date || date, src: c.src, checked: seen[key].checked }; whys.push(c.src + " " + tag + " (" + (seen[key].date || date) + ") does not have ACE Music - checked before (" + (seen[key].checked || "") + ")"); continue; }
    const r = await fetchBuild(ctx, c, pk, tag, date, p, log);
    if (r.ok) {
      const rec = { tag, date, src: c.src, asset: pk.asset.name, backend: pk.backend, cli: r.cli, ace: true, checked: new Date().toISOString().slice(0, 10), seen };
      try { fs.writeFileSync(p.rec, JSON.stringify(rec, null, 1)); } catch { /* used this time anyway */ }
      log("[ok] audio.cpp " + tag + " ready-made (" + c.src + ", " + pk.backend + "): " + r.cli, false);
      return { ok: true, cli: r.cli, backend: pk.backend, tag, src: c.src };
    }
    if (r.noAce) { seen[key] = { date, checked: new Date().toISOString().slice(0, 10) }; lastNo = { tag, date, src: c.src, checked: seen[key].checked }; }
    whys.push(r.why);
  }
  const rec = lastNo ? { tag: lastNo.tag, date: lastNo.date, src: lastNo.src, ace: false, checked: lastNo.checked, seen } : { ace: false, seen };
  try { fs.writeFileSync(p.rec, JSON.stringify(rec, null, 1)); } catch { /* the next Install checks again */ }
  return { ok: false, ownNone, tag: lastNo ? lastNo.tag : "", why: whys.join("; ") };
}
/** 3.369.0: download + unpack one release's build into acemusic/prebuilt/<tag>/ - the program first, checked for ACE Music, then its cudart
    DLLs. -> {ok, cli} | {ok: false, noAce, why} (a build without ACE Music is removed) */
async function fetchBuild(ctx, c, pk, tag, date, p, log) {
  const dir = path.join(p.pre, tag.replace(/[^\w.-]/g, "_")), tmp = path.join(p.dir, ".dl");
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  // the program first (about 270 MB for CUDA 13.3) - checked for ACE Music before the CUDA runtime DLLs (about 550 MB) are fetched
  const fetchOne = async (a) => {
    const f = path.join(tmp, a.name); log("[..] audio.cpp " + tag + " (" + c.src + ", " + date + "), ready-made: " + a.name + (a.size ? " (" + Math.round(a.size / 1048576) + " MB)" : ""), false);
    let last = -1; const d = await (ctx.download || X.download)(a.browser_download_url, f, { onProgress: ({ got, total }) => { const pc = total ? Math.floor((got / total) * 100) : 0; if (pc >= last + 10) { last = pc; log("[..] " + a.name + " " + pc + " %", false); } } });
    if (!d.ok) return a.name + ": " + (d.error || "the download failed");
    try { if (!(await (ctx.extract ? ctx.extract(f, dir) : unpack(f, dir, ctx)))) throw new Error("could not unpack it"); } catch (e) { return a.name + ": " + (e.message || e); }
    try { fs.unlinkSync(f); } catch { /* fine */ }
    return "";
  };
  let err = await fetchOne(pk.asset);
  if (!err && pk.extra && carriesAce(dir).ace) err = await fetchOne(pk.extra);
  fs.rmSync(tmp, { recursive: true, force: true });
  if (err) { fs.rmSync(dir, { recursive: true, force: true }); return { ok: false, why: err }; }
  const k = carriesAce(dir);
  if (!(k.ace && k.cli)) {
    fs.rmSync(dir, { recursive: true, force: true });
    return { ok: false, noAce: !!k.cli, why: !k.cli ? pk.asset.name + " has no audiocpp_cli in it" : c.src + " " + tag + " (" + date + ") does not have ACE Music yet" + (c.src === "audio.cpp" ? " (it is on audio.cpp's main branch, not in a release)" : "") };
  }
  if (process.platform !== "win32") { try { fs.chmodSync(k.cli, 0o755); } catch { /* fine */ } }
  return { ok: true, cli: k.cli };
}
/** ctx = {log, run, gpu, env, base, git, fetchRepo, picks, download} -> {ok, error, missing} */
async function install(ctx) {
  const log = ctx.log || (() => {}), run = ctx.run || X.run, p = paths(ctx.base), dl = ctx.download || X.download;
  const picks = Array.isArray(ctx.picks) && ctx.picks.length ? ctx.picks.filter((id) => ITEMS.some((i) => i.id === id)) : ITEMS.filter((i) => i.dflt).map((i) => i.id);
  log("[!!] " + NOTICE, false);
  fs.mkdirSync(p.models, { recursive: true });
  let pre = null;
  if (!cliPath(ctx.base, ctx.cfg) && ctx.prebuilt !== false) {        // 3.368.0: a ready-made audio.cpp first - no compilers needed
    pre = await prebuilt(ctx);
    if (!pre.ok) log("[--] no ready-made audio.cpp with ACE Music: " + pre.why, false);
  }
  if (!cliPath(ctx.base, ctx.cfg)) {
    const dirs = (() => { try { return require("./setupRun").runtimeDirs(); } catch { return []; } })();
    const git = ctx.git === undefined ? X.which("git", dirs) : ctx.git, cmake = ctx.cmake === undefined ? X.which("cmake", dirs) : ctx.cmake;
    if (!cmake) return { ok: false, missing: missing(ctx.base, { cfg: ctx.cfg, found: ctx.found }), error: buildNeeds(ctx, pre) };
    if (!has(path.join(p.src, "CMakeLists.txt"))) {
      const fetchRepo = ctx.fetchRepo || require("./setupPacks").fetchRepo;
      log(`[..] the audio.cpp code (${REPO})`, false);
      const fr = await fetchRepo(REPO + ".git", p.src, { log, git, env: ctx.env });
      if (!fr.ok || !has(path.join(p.src, "CMakeLists.txt"))) return { ok: false, error: "could not fetch audio.cpp: " + (fr.error || "no CMakeLists.txt in it") };
    } else log(`[ok] the audio.cpp code is there: ${p.src}`, false);
    const nv = JSON.stringify(ctx.gpu || {}).includes('"nvidia"');
    log(`[..] building audio.cpp (${nv ? "CUDA - the NVIDIA card" : "the CPU"}) - this takes a while`, false);
    const conf = ["-S", p.src, "-B", p.build, "-DCMAKE_BUILD_TYPE=Release"].concat(nv ? ["-DGGML_CUDA=ON"] : []);
    if (await run(cmake, conf, { log, env: ctx.env, timeout: 30 * 60000 }) !== 0) return { ok: false, error: "CMake could not configure audio.cpp - see the log (a C++ compiler" + (nv ? " and the CUDA toolkit" : "") + " must be installed)" };
    if (await run(cmake, ["--build", p.build, "--config", "Release", "-j", "--target", "audiocpp_cli"], { log, env: ctx.env, timeout: 120 * 60000 }) !== 0) return { ok: false, error: "audio.cpp did not build - see the log" };
    if (!cliPath(ctx.base, ctx.cfg)) return { ok: false, error: "audio.cpp built, but audiocpp_cli is not where bitGen looks (" + p.build + "/bin) - put its full path in config acemusic.cli" };
    log(`[ok] audiocpp_cli: ${cliPath(ctx.base, ctx.cfg)}`, false);
  } else log(`[ok] audiocpp_cli: ${cliPath(ctx.base, ctx.cfg)}`, false);
  const tok = ctx.hfToken ? { Authorization: "Bearer " + ctx.hfToken } : {};
  for (const it of ITEMS) {
    const f = path.join(p.models, it.file);
    if (!picks.includes(it.id)) { if (!has(f)) log(`[--] ${it.label}: not ticked - skipped`, false); continue; }
    if (has(f)) { log(`[ok] ${it.file}`, false); continue; }
    const there = inComfyFolders(it.file, ctx.found);                    // 3.366.0: already downloaded next to ComfyUI's models - used from there
    if (there) { log(`[ok] ${it.file}: using the one in ComfyUI's models folder (${there}) - no second download`, false); continue; }
    log(`[..] ${it.file} (${it.size})`, false);
    let last = -1; const r = await dl(HF + it.file, f, { headers: tok, onProgress: ({ got, total }) => { const pc = total ? Math.floor((got / total) * 100) : 0; if (pc >= last + 5) { last = pc; log(`[..] ${it.file} ${pc} %`, false); } } });
    if (!r.ok) return { ok: false, missing: missing(ctx.base, { cfg: ctx.cfg, found: ctx.found }), error: `${it.file}: ${r.error || "the download failed"}` + (it.id === "q4_0" ? " (its upload was still pending on the model card)" : "") };
  }
  log(`[ok] 🎵 ACE Music V1 Flash installed: ${p.dir}. Settings ▸ Audio ▸ Music styles ▸ ACE Music V1 Flash. ${LICENSE}`, false);
  return { ok: !missing(ctx.base, { cfg: ctx.cfg, found: ctx.found }).length, missing: missing(ctx.base, { cfg: ctx.cfg, found: ctx.found }), error: missing(ctx.base, { cfg: ctx.cfg, found: ctx.found }).length ? "still missing: " + missing(ctx.base, { cfg: ctx.cfg, found: ctx.found }).map((m) => m.what).join(", ") : undefined };
}
function remove() {
  return async (log) => { const d = paths().dir; log(`[..] removing ${d}`, false); const ok = require("./setupPacks").safeRm(d, log); return ok ? { ok: true } : { ok: false, error: `could not remove ${d} - close anything using it and try again` }; };
}
/** the command line one song needs (pure): o = {cli, model, caption, lyrics, seconds, seed, out, cuda, threads, memSaver} */
function argv(o) {
  const a = [o.cli, "--task", "gen", "--family", "ace_music", "--model", o.model, "--backend", o.backend || (o.cuda ? "cuda" : "cpu"), "--threads", String(o.threads || 8),
    "--text", String(o.caption || "").trim() || "instrumental music", "--request-option", "duration_sec=" + Math.max(5, Math.min(600, Math.round(+o.seconds || 30))), "--seed", String(o.seed), "--out", o.out];
  if (String(o.lyrics || "").trim()) a.push("--request-option", "lyrics=" + String(o.lyrics).trim());
  if (o.memSaver) a.push("--session-option", "mem_saver=true");
  return a;
}
/** the music route's step for an audio.cpp arch: style + arch -> {} (another engine) | {audiocpp:{cli, model, cuda, mem_saver}} | {error, missing, status} */
function jobFor(style, arch, o) {
  if (!arch || arch.engine !== "audiocpp") return {};
  const x = o || {}, miss = missing(x.base, { model: (style || {}).model, cfg: x.cfg, found: x.found });
  if (miss.length) return { error: "🎵 ACE Music V1 Flash needs its add-on - Settings ▸ Add-ons ▸ 🎵 ACE Music V1 Flash: " + miss.map((m) => m.what).join(", ") + " missing", missing: miss, status: 409 };
  let gpu = x.gpu; if (gpu === undefined) { try { gpu = require("./setupGpu").detect(); } catch { gpu = {}; } }
  const cfg = ((x.cfg || core.getConfig() || {}).acemusic) || {};
  const cli = cliPath(x.base, x.cfg), pr = prebuiltRec(x.base), nv = JSON.stringify(gpu || {}).includes('"nvidia"');
  const backend = pr.ace && pr.cli === cli && pr.backend ? pr.backend : nv ? "cuda" : "cpu";      // 3.368.0: a ready-made build says its own
  return { audiocpp: { cli, model: modelPath(x.base, (style || {}).model, x), cuda: backend === "cuda", backend, mem_saver: !!cfg.mem_saver } };
}
module.exports = { OWN, fetchBuild, REPO, ITEMS, LICENSE, NOTICE, LINKS, paths, cliPath, modelPath, inComfyFolders, cudaLabel, pickPrebuilt, carriesAce, prebuilt, prebuiltRec, buildNeeds, missing, status, install, remove, argv, jobFor };
