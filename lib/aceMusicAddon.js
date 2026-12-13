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
// paths / cliPath / modelPath / inComfyFolders / missing / status / install / remove / argv (pure: scripts/test-acemusic357.js, test-acemusic366.js)
"use strict";
const fs = require("fs");
const path = require("path");
const core = require("./core");
const X = require("./setupExec");

const REPO = "https://github.com/0xShug0/audio.cpp";
const HF = "https://huggingface.co/audio-cpp/ACE-Music-V1-Flash-GGUF/resolve/main/";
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
  return { dir, src: path.join(dir, "audio.cpp"), build: path.join(dir, "build"), models: path.join(dir, "models") };
}
/** the audiocpp_cli to run: config acemusic.cli, else the add-on's build (single- or multi-config generators), else null */
function cliPath(base, cfg) {
  const own = String((((cfg || core.getConfig() || {}).acemusic) || {}).cli || "").trim();
  if (own && has(own)) return own;
  const p = paths(base), exe = process.platform === "win32" ? "audiocpp_cli.exe" : "audiocpp_cli";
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
  if (!cliPath(base, o && o.cfg)) out.push({ id: "cli", what: "audio.cpp's audiocpp_cli (built from source)", how: "Install" });
  if (!modelPath(base, o && o.model, o)) out.push({ id: "model", what: "an ACE Music V1 Flash .gguf", how: "Install (tick one)" });
  return out;
}
function status(base) {
  const p = paths(base), items = ITEMS.map((it) => ({ id: it.id, label: it.label, dflt: it.dflt, present: has(path.join(p.models, it.file)), size: it.size, need: false }));
  const m = missing(base);
  if (!m.length) return { installed: true, items, note: "ready - " + path.basename(cliPath(base)) + " + " + items.filter((i) => i.present).map((i) => i.id).join(", ") + " (Settings ▸ Audio ▸ Music styles ▸ the ACE Music V1 Flash style). " + LICENSE };
  return { installed: false, items, note: !fs.existsSync(p.dir) ? "not installed. " + NOTICE : "almost: " + m.map((x) => `${x.what} (${x.how})`).join("; ") };
}
/** ctx = {log, run, gpu, env, base, git, fetchRepo, picks, download} -> {ok, error, missing} */
async function install(ctx) {
  const log = ctx.log || (() => {}), run = ctx.run || X.run, p = paths(ctx.base), dl = ctx.download || X.download;
  const picks = Array.isArray(ctx.picks) && ctx.picks.length ? ctx.picks.filter((id) => ITEMS.some((i) => i.id === id)) : ITEMS.filter((i) => i.dflt).map((i) => i.id);
  log("[!!] " + NOTICE, false);
  fs.mkdirSync(p.models, { recursive: true });
  if (!cliPath(ctx.base, ctx.cfg)) {
    const dirs = (() => { try { return require("./setupRun").runtimeDirs(); } catch { return []; } })();
    const git = ctx.git === undefined ? X.which("git", dirs) : ctx.git, cmake = ctx.cmake === undefined ? X.which("cmake", dirs) : ctx.cmake;
    if (!cmake) return { ok: false, missing: missing(ctx.base, { cfg: ctx.cfg, found: ctx.found }), error: "audio.cpp has to be BUILT here (ACE Music is not in its released prebuilts yet) - it needs CMake and a C++ compiler (Windows: Visual Studio Build Tools with \"Desktop development with C++\"; an NVIDIA card also needs the CUDA toolkit). Install them, then press Install again - or build audio.cpp yourself and put audiocpp_cli's full path in config acemusic.cli" };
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
  const a = [o.cli, "--task", "gen", "--family", "ace_music", "--model", o.model, "--backend", o.cuda ? "cuda" : "cpu", "--threads", String(o.threads || 8),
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
  return { audiocpp: { cli: cliPath(x.base, x.cfg), model: modelPath(x.base, (style || {}).model, x), cuda: JSON.stringify(gpu || {}).includes('"nvidia"'), mem_saver: !!cfg.mem_saver } };
}
module.exports = { REPO, ITEMS, LICENSE, NOTICE, LINKS, paths, cliPath, modelPath, inComfyFolders, missing, status, install, remove, argv, jobFor };
