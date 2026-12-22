// bitGen Studio v2 — core state & logic (ported from the standalone server.js;
// server.js itself stays minimal per project rule). Everything here is shared
// by routes/index.js.
const { spawn, spawnSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const gguf = require("./gguf");
const autoAssets = require("./autoAssets");
const crypto = require("crypto");
const { snap4n1Up, MAX_SINGLE_RUN } = require("./framePlan");

const BASE = path.join(__dirname, "..");
// 3.427.0: FIRST - the install folder's own files can be HIDDEN (lib/rootHide.js); on Windows a refused write of one is retried once
// it is shown, for every writer (the settings just below included). Elsewhere nothing changes.
try { require("./rootHide").install(BASE); } catch (e) { /* never blocks the start */ }
// 2.591.0 (Tim: "can we put all the files that are in the app root except for start.bat in a folder call it misc"): the
// entry point, the Python workers, default.settings, quick_prompts.json, the setup scripts and the notes live in misc/
const MISC = path.join(BASE, "misc");
const WORKSPACE = path.join(BASE, "workspace");
const JOBS_DIR = path.join(WORKSPACE, "jobs");
const OUTPUT_DIR = path.join(WORKSPACE, "outputs");
// Settings live in TWO files (2.99.0): default.settings (the defaults, shipped,
// never written by a Save) and custom.settings (only what differs). The old
// config.json is migrated on first boot. See lib/settings.js.
const settingsStore = require("./settings");
// 2.748.0: the API keys - settings/keys.json, encrypted (lib/secrets.js); custom.settings never holds them
const keyStore = require("./secrets").store(BASE);
const DEFAULTS_PATH = path.join(MISC, "default.settings");
const CUSTOM_PATH = path.join(BASE, "custom.settings");
const LEGACY_CONFIG_PATH = path.join(BASE, "config.json");
const MODELS_DIR = path.join(BASE, "models");
const LORAS_DIR = path.join(BASE, "loras");
const LLM_DIR = path.join(BASE, "llm-models");
const ASSETS_DIR = path.join(WORKSPACE, "assets"); // legacy
// 2.583.0 (Team ▸ render farm): the projects folder can be the team's shared one on the NAS (config.projects_dir,
// Settings ▸ Team - read at start, so a change needs a restart). `let`: set once below, after the settings load.
let PROJECTS_DIR = path.join(BASE, "projects");
// Image-generation styles: one readable file per style, styles/<name>.json.
// Top level next to models/ and loras/ because a style IS user content of the
// same kind — something you browse, copy between installs and back up.
const STYLES_DIR = path.join(BASE, "styles");
// ComfyUI graph bindings (2.120.0): one file per wired workflow,
// graphs/<name>.json. Top level for the same reason styles/ is — it is user
// content you browse, copy between installs and back up. lib/comfyGraphs.js
// owns the format; nothing else may write into this folder.
const GRAPHS_DIR = path.join(BASE, "graphs");

let currentProject = "default";
const PKINDS = { images: [".png", ".jpg", ".jpeg", ".webp", ".bmp", ".jxl"],   // 2.479.0: + JPEG XL (lib/jxl.js)
                 video: [".webm", ".avi", ".mp4", ".mov", ".mkv"],
                 sound: [".wav", ".mp3", ".ogg", ".flac", ".m4a", ".opus"] };
function kindOf(ext) {
  for (const [k, exts] of Object.entries(PKINDS)) if (exts.includes(ext)) return k;
  return null;
}
function projDir(name) { return path.join(PROJECTS_DIR, name.replace(/[^A-Za-z0-9._ -]+/g, "_")); }
function ensureProject(name) {
  const d = projDir(name);
  const isNew = !fs.existsSync(d);                    // 2.726.0: a fresh install's first project gets the sample picture
  /* The full tree, present from the FIRST moment a project exists (2.82.0):
     chat for saved conversations, the asset folders, and references with one
     subfolder per reference type. Created here rather than lazily by whichever
     feature touches them first, because "the folder appears when the feature is
     used" reads as "the folder is missing" to anyone looking at the project on
     disk — and this runs on every open too, so projects made by older builds
     grow the new folders the next time they are touched. */
  for (const sub of ["", "output", "video", "images", "sound", "final", "chat",
                     "references",                    // reference GROUPS (<group>.json)
                     // 2.101.0: the project's own reference MEDIA, saved with
                     // the project and reloaded on open — lib/projectRefs.js
                     "reference",
                     "timelines",                     // 2.107.0: named timelines (lib/timelines.js)
                     path.join("reference", "images"),
                     path.join("reference", "videos"),
                     path.join("reference", "audio")])
    fs.mkdirSync(path.join(d, sub), { recursive: true });
  if (isNew) require("./samples").seed(d, PROJECTS_DIR, path.basename(d));
  return d;
}
function pDir(kind) { return path.join(projDir(currentProject), kind); }
/** Every folder a finished job may write into, newest convention first.
 *  A timeline compile lands in the project ROOT as <project>.mp4; generations
 *  go to output/; older builds wrote exports to final/. ONE list, so a new
 *  output location cannot be added without the completion check seeing it —
 *  a job whose file lands somewhere unlisted is marked FAILED despite the
 *  worker exiting 0, which is what happened when compiles first moved. */
function outputDirs(project) {
  const pd = projDir(project || currentProject);           // 2.583.0: a job's own project (a farm job), else the open one
  return [pd, path.join(pd, "output"), path.join(pd, "final")];
}
function outputExists(name, project) {
  return outputDirs(project).some((d) => fs.existsSync(path.join(d, path.basename(name))));
}
/** <project>/temp — the ControlNet chain's staging ground (2.97.1, by
 *  instruction): stage 1's render and the ControlNet pass are saved here as
 *  <date+time>.png before stage 2 finishes into output/ like any image.
 *  DELIBERATELY NOT in outputDirs(): a temp file must never satisfy a job's
 *  completion check, and the gallery must not index it. Created on demand. */
function tempDir() {
  const d = pDir("temp");
  try { fs.mkdirSync(d, { recursive: true }); } catch { /* a race is fine */ }
  return d;
}
/** temp/<YYYYMMDD-HHMMSS[-n]>.png — collision-proof within a second. */
function tempName(ext) {
  const t = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const stem = `${t.getFullYear()}${pad(t.getMonth() + 1)}${pad(t.getDate())}`
    + `-${pad(t.getHours())}${pad(t.getMinutes())}${pad(t.getSeconds())}`;
  const e = String(ext || "png").replace(/^\./, "");
  let name = `${stem}.${e}`;
  for (let n = 1; fs.existsSync(path.join(tempDir(), name)); n++) name = `${stem}-${n}.${e}`;
  return name;
}
function prjPath(name) { return path.join(projDir(name), path.basename(projDir(name)) + ".prj"); }
ensureProject("default");
for (const d of [WORKSPACE, JOBS_DIR, OUTPUT_DIR, MODELS_DIR, LORAS_DIR, LLM_DIR, ASSETS_DIR, STYLES_DIR, GRAPHS_DIR])
  fs.mkdirSync(d, { recursive: true });
// Ship-with styles for the bundled FLUX.2 Klein templates, written once (see
// seedStarters). A fresh install then has a working Style dropdown instead of
// an empty one and a Generate Image button that can only fail.
try { require("./styles").seedStarters(STYLES_DIR); } catch {}

// Relative paths in config.json are relative to the app folder.
const resolvePath = (p) => (path.isAbsolute(p) ? p : path.join(BASE, p));
function resolvedConfig() {
  const cfg = structuredClone(config);
  cfg.sd_cli = resolvePath(cfg.sd_cli);
  if (cfg.lora_dir) cfg.lora_dir = resolvePath(cfg.lora_dir);
  for (const k of Object.keys(cfg.models)) cfg.models[k] = resolvePath(cfg.models[k]);
  return cfg;
}

const DEFAULT_CONFIG = {
  python: process.platform === "win32" ? "python" : "python3",
  sd_cli: "sd-cpp/sd-cli.exe",
  lora_dir: "loras",
  models: {
    fl2va: "models/minimax_h3_fl2va_pruned-Q6_K.gguf",
    ref2va: "models/minimax_h3_ref2va_pruned-Q6_K.gguf",
    text_encoder: "models/qwen3vl_32b_minimax_h3-Q4_K_M.gguf",
    video_vae: "models/minimax_h3_video_vae_fp16.safetensors",
    audio_vae: "models/minimax_h3_audio_vae_fp32.safetensors",
  },
  // Editable because sd.cpp's H3 support is new; check `sd-cli --help`.
  flags: {
    ref_image: "--ref-image",
    first_frame: "--init-img",
    last_frame: "--end-img",
    convert_mode: "--mode convert",   // sd-cli conversion invocation
    convert_type: "--type",           // quant type flag (q8_0 = int8)
    offload_cpu: "--offload-to-cpu",  // park weights in RAM, stream to VRAM
  },
  extra_args: "--diffusion-fa",
  gpu: { diffusion: "cuda0", te: "cpu", vae: "cuda0", vae_tiling: false, offload_cpu: false, cuda_stability: false, engine_env: "" },
  llm: { dir: "llm-models", engine_dir: "llama-cpp", port: 8090,
    autostart: false,   // 2.205.0: start llama-server with the app
    last_file: "",      // the Prompt dock dropdown's choice (what autostart loads)
         device: "cuda1", external_url: "", external_model: "local",
         // 2.148.0: the default reply budget every LLM call falls back to
         // (the ldock slider writes it), and how many transformer layers
         // llama-server keeps on the GPU: -1 = all (the old -ngl 99), >=0 =
         // hybrid GPU + CPU/RAM offload (-ngl N).
         max_tokens: 600, gpu_layers: -1,
         // 3.181.0: MTP draft tokens when the model has an MTP head beside it (mtp-<family>.gguf - Qwen4, Gemma 4); 0 = off
         mtp_draft: 2,
         // 3.182.0: how hard the LLM thinks - the prompt docker's 💭 (lib/llmThink.js): highest / high / medium / low (= off)
         think: "low",
         // 2.152.0: llama-server's own default context is 4096 tokens — the
         // screenplay's system prompt alone can pass that, and a truncated
         // prompt answers with garbage or a refusal. 0 = the model's own
         // training context (llama-server -c 0).
         ctx: 8192,
         // 2.174.0 ("clear the chat context when using models >12gb"): after
         // a SUCCESSFUL screenplay, a picked model at or above this many GiB
         // gets the chat archived and a fresh session — the story already
         // rode into the plan via recall, and a big model's turns are the
         // ones that bloat the next prompt. 0 disables the rotation.
         big_model_gb: 12 },
  // 2.233.0: the VISION model (lib/captioner.js) — a second llama-server that
  // describes pictures attached to the prompt. model/mmproj are absolute
  // paths (the Prompt dock's Vision dropdown writes them); the mmproj is
  // mandatory (no projector = the model cannot see). keep=false stops the
  // server after idle_min minutes without a caption — VRAM courtesy beside
  // the chat model.
  captioner: { model: "", mmproj: "", dir: "", device: "", port: 8199, keep: false, idle_min: 5 },
  // 2.150.0: overrides for the character chain's per-shot settings (steps,
  // length, continuation_mode, context_length, audio_context_length,
  // video_blend_frames, source_reference, generated_continuity). Empty = the
  // MM3 export's own defaults; only keys the export defines are honoured.
  chain: {},
  // A HuggingFace token is only needed for gated or private repos; public
  // downloads work without one. Used by the download worker mode.
  hf: { repo: "Comfy-Org/MiniMax-H3", token: "" },
  engine: { backend: "comfy",           // "sdcli" | "comfy" — SAME as default.settings (2.100.0)
            comfy: { url: "http://127.0.0.1:8188",
                     autostart: false,   // 2.205.0: start ComfyUI with the app
                     restart_on_start: true,   // 2.603.0: a ComfyUI left running at startup is restarted (lib/comfyBoot.js)
                     clear_on_exit: true,      // 2.669.0: misc\clear-comfy.bat when the app exits (lib/exitSweep.js)
                     dir: "",           // ComfyUI install folder (launcher)
                     launch: "",        // optional custom launch command
                     lora_4step: false, // use the workflow's turbo LoRA (fast, lower quality)
                     keep_alive: true,  // leave ComfyUI running when the studio exits
                     // 2.175.0: user-pinned widget values {"Class.input": value},
                     // applied after schema sync — the escape hatch when a
                     // node-pack update adds a widget the export predates
                     widget_overrides: {},
                     // 2.177.0: user bypass list ["ClassName" or "#nodeid"] —
                     // physically removed per run with passthrough rewiring;
                     // enable again by removing the entry
                     node_bypass: [],
                     // 2.98.0: POST /free (unload every model + empty the torch
                     // cache) before each generation, so a 15 s clip is not
                     // squeezed into whatever a day of stills and songs left.
                     free_before_gen: true,
                     // 2.722.0: WHEN - "change" = only when the next render loads other model files (a queue
                     // with one model keeps it on the card); "always" = every render (scripts/comfy_client.py free_mode)
                     free_vram: "change",
                     // 2.99.0: the VRAM-safe single-run ceiling, in frames.
                     // 0 = the model's own ceiling (362). The video worker
                     // LEARNS a lower one when a single run dies of GPU
                     // out-of-memory (it re-plans that render into chunks that
                     // fit and reports the value back over @@CFG), so the next
                     // long clip goes straight to the plan that renders. The
                     // note says when and why; Settings -> ComfyUI can reset it.
                     // 2.99.2: pin the (32B) text encoder in system RAM so it
                     // never competes with the sampler for VRAM. "default"
                     // hands the choice back to ComfyUI's own management.
                     // 2.99.3: OPT-IN. Pinning the 32B encoder in system RAM
                     // costs ~110 s of prompt encoding per run and did NOT fix
                     // Tim's failure (a 3 s clip failed identically), so the
                     // default hands the choice back to ComfyUI. Worth turning
                     // on only when a run really is short of VRAM.
                     clip_device: "default",
                     // 2.708.0 (Tim: "this workflow is meant to work with 16gb vram - minimax"): 16 GB mode - DENO's
                     // R2V Turbo 8+2 recipe on H3 renders (scripts/h3_16gb.py, lib/vram16.js). auto = on when the
                     // card ComfyUI renders on has 16 GB or less; scale = the latent upscale of pass 2 (1.0-2.0);
                     // turbo = pass 1 in 8 steps with the Ref2VA Acc LoRA.
                     vram16: { mode: "auto", scale: 1.5, turbo: true },
                     // 2.99.4 (Tim: "don't do chunks"). OFF = a clip that will
                     // not render is REPORTED, never silently split into
                     // segments with a hand-off seam. The learned VRAM ceiling
                     // is ignored for planning while this is off, so Auto keeps
                     // making one run.
                     chunk_on_oom: false,
                     // 2.100.0: where a ComfyUI that H3 launches writes its
                     // console. "file" = <H3>/comfy.log, tailed into the app
                     // (a file write cannot raise the Windows [Errno 22]
                     // stderr-flush crash a pipe can); "console" = a real
                     // console window of its own, nothing captured.
                     stdio: "file",
                     vram_ceiling: 0,
                     vram_ceiling_note: "",

                     workflows: { t2va: "comfy_workflows/t2va.json",
                                  ref2va: "comfy_workflows/ref2va.json",
                                  fl2va: "comfy_workflows/fl2va.json" } },
            // 2.197.0 (by instruction): render on a RunPod SERVERLESS
            // ComfyUI endpoint (worker-comfyui protocol). When enabled the
            // worker sends the SAME graph it builds locally, refs as base64
            // (~10 MB /run request cap), polls /status, and takes the
            // outputs from the response. endpoint = the endpoint ID;
            // api_key = a RunPod API key; base_url stays default outside
            // tests. A pod running plain ComfyUI needs NONE of this — just
            // point engine.comfy.url at the pod's 8188 proxy (docs/RUNPOD.md).
            runpod: { enabled: false, endpoint: "", api_key: "",
                      poll_seconds: 5, base_url: "https://api.runpod.ai" } },
  // steps 0 = AUTO (2.100.0): the video worker takes the step count from the
  // workflow itself — the turbo LoRA's count (parsed from its file name,
  // "..._8step_...") when Settings -> ComfyUI enables the LoRA, else the
  // template's base literal (20 in the official exports). Tim's own exports
  // run the base model at 20; the old fixed 8 was the LoRA count patched into
  // a base-model run, which underbakes it. A non-zero value is an override.
  defaults: { width: 960, height: 544, frames: 121, steps: 0, seed: -1, format: "mp4" },   // mp4 (2.102.1): webm does not share over Messenger
  // OpenAudio (fish-speech) text-to-speech + voice cloning. dialect picks the
  // request shape: openaudio (tools.api_server) | openai (compatible wrappers)
  // | fishaudio (hosted). See lib/tts.js — they are genuinely different APIs.
  // Local only — each tool gets its own venv, see lib/venv.js for why they are
  // not shared. No URLs, no API keys: nothing leaves this machine.
  // 2.103.0: dock sizes + open/closed/max, restored on open — lib/uiLayout.js
  // confirm_delete (2.223.15): ON = ask + really delete; OFF (the shipped
  // default) = no dialog, gallery deletes move to projects/<n>/recycle_bin
  ui: { confirm_delete: false, expert: false, builtin_dialogs: true, docks: require("./uiLayout").defaults() },   // 2.304.0: + expert; 2.326.0: + builtin_dialogs
  // 2.264.0: OmniVoice is THE speech engine (openaudio removed; a legacy
  // config's engine/venv/checkpoint keys are read over harmlessly).
  tts: { engine: "omnivoice", device: "cuda", timeout_ms: 900000,
         omnivoice: { venv: "", model: "k2-fsa/OmniVoice", num_step: 32 } },
  // Speech-to-text / lyric extraction. Any Whisper server exposing the
  // OpenAI-compatible /v1/audio/transcriptions endpoint. See lib/asr.js.
  // 2.269.0: demucs stem separation (the Stems dock)
  stems: { venv: "", model: "htdemucs", device: "auto", timeout_ms: 1200000 },
  asr: { venv: "", model: "base", model_dir: "", device: "auto",
         compute_type: "", language: "", vad: false, timeout_ms: 1800000 },
  // last opened project — restored on boot so the gallery/timeline keep
  // pointing at the folder your videos were rendered into.
  current_project: "default",
  // 2.583.0: "" = <app>/projects; else a folder (the team's projects folder on the NAS) - read at start
  projects_dir: "",
};

let settingsBase = null;          // the default layer the custom diff is against
function loadConfig() {
  const r = settingsStore.load({ defaults: DEFAULT_CONFIG, defaultsPath: DEFAULTS_PATH,
                                 customPath: CUSTOM_PATH, legacyPath: LEGACY_CONFIG_PATH, secrets: keyStore });
  settingsBase = r.base;
  // Repair a nonsense VRAM ceiling written by 2.99.0-2.99.3 before anything
  // reads it: below the 107f floor it is not a memory limit, it is a bug.
  try {
    const cc = ((r.config.engine || {}).comfy) || {};
    if (+cc.vram_ceiling > 0 && +cc.vram_ceiling < 107) {
      console.log(`[settings] clearing a bogus VRAM ceiling of ${cc.vram_ceiling}f (below the 107f floor)`);
      cc.vram_ceiling = 0; cc.vram_ceiling_note = "";
    }
  } catch { /* never fatal */ }
  for (const n of r.notes) console.log(`[settings] ${n}`);
  return r.config;
}
let config = loadConfig();
/** 2.583.0: the projects folder this run uses: config.projects_dir when it is set and reachable, else <app>/projects (pure
 *  apart from the existence check) - an unreachable NAS at start falls back to the local folder and says so */
function projectsRoot(c, exists) {
  const want = String((c && c.projects_dir) || "").trim();
  if (!want) return path.join(BASE, "projects");
  const abs = path.isAbsolute(want) ? want : path.join(BASE, want);
  const ok = (exists || ((d) => { try { return fs.statSync(d).isDirectory(); } catch { return false; } }))(abs);
  if (!ok) { console.log(`[settings] the projects folder ${abs} is not reachable - using ${path.join(BASE, "projects")} for this run`); return path.join(BASE, "projects"); }
  return abs;
}
PROJECTS_DIR = projectsRoot(config);
const saveConfig = () => settingsStore.save({ config, base: settingsBase, customPath: CUSTOM_PATH, secrets: keyStore });
/** Settings -> General -> Reset: back to default.settings; the open project is kept. */
function resetConfig() {
  config = settingsStore.reset({ base: settingsBase, customPath: CUSTOM_PATH,
                                 current: config, keep: ["current_project"], secrets: keyStore });
  return config;
}
/** Where the layers live (for the UI's General tab and the tests). */
function settingsPaths() {
  return { defaults: DEFAULTS_PATH, custom: CUSTOM_PATH,
           custom_exists: fs.existsSync(CUSTOM_PATH),
           custom_keys: Object.keys(settingsStore.readJson(CUSTOM_PATH) || {}),
           keys: keyStore.file, keys_saved: keyStore.names() };          // 2.748.0: the names only, never a value
}

// Restore the last opened project. Without this the server always came back
// as "default" after a restart while the UI (and your rendered videos) still
// belonged to a named project — the gallery and timeline then read an empty
// projects/default/output.
try {
  const want = config.current_project || "default";
  if (want !== "default" && fs.existsSync(projDir(want))) {
    ensureProject(want);
    currentProject = path.basename(projDir(want));
  }
} catch {}

// ----- Comfy-Org/MiniMax-H3 manifest (ComfyUI repo layout).
// int8_convrot is the repo's recommended quant for the diffusion models;
// fp8_scaled only if convrot can't be used. Sizes approximate (GB).
const MODEL_MANIFEST = [
  // unsloth pre-quantized GGUFs — the known-good baseline set. If a convrot
  // safetensors is rejected (esp. the TEXT ENCODER), swap to these.
  { repo: "unsloth/MiniMax-H3-GGUF", path: "qwen3vl_32b_minimax_h3-Q4_K_M.gguf", gb: 19, tag: "text encoder · GGUF Q4_K_M ✓safe" },
  { repo: "unsloth/MiniMax-H3-GGUF", path: "minimax_h3_ref2va_pruned-Q6_K.gguf", gb: 16, tag: "ref2va pruned · GGUF Q6_K ✓safe" },
  { repo: "unsloth/MiniMax-H3-GGUF", path: "minimax_h3_fl2va_pruned-Q6_K.gguf", gb: 16, tag: "fl2va pruned · GGUF Q6_K ✓safe" },
  { path: "diffusion_models/minimax_h3_fl2va_pruned_int8_convrot.safetensors", gb: 21,  tag: "fl2va pruned · int8_convrot ★" },
  { path: "diffusion_models/minimax_h3_ref2va_pruned_int8_convrot.safetensors", gb: 21, tag: "ref2va pruned · int8_convrot ★" },
  { path: "diffusion_models/minimax_h3_fl2va_int8_convrot.safetensors", gb: 34,  tag: "fl2va full · int8_convrot" },
  { path: "diffusion_models/minimax_h3_ref2va_int8_convrot.safetensors", gb: 34, tag: "ref2va full · int8_convrot" },
  { path: "diffusion_models/minimax_h3_fl2va_pruned_fp8_scaled.safetensors", gb: 21, tag: "fl2va pruned · fp8_scaled" },
  { path: "diffusion_models/minimax_h3_ref2va_pruned_fp8_scaled.safetensors", gb: 21, tag: "ref2va pruned · fp8_scaled" },
  { path: "diffusion_models/minimax_h3_fl2va_pruned_bf16.safetensors", gb: 40, tag: "fl2va pruned · bf16 (convert source)" },
  { path: "diffusion_models/minimax_h3_ref2va_pruned_bf16.safetensors", gb: 40, tag: "ref2va pruned · bf16 (convert source)" },
  { path: "text_encoders/qwen3vl_32b_minimax_h3_int8_convrot.safetensors", gb: 27, tag: "text encoder · int8_convrot (27 GB — too big beside a 21 GB model on 32 GB)" },
  { path: "text_encoders/qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors", gb: 17, tag: "text encoder · nvfp4_awq ★ (the one the shipped workflows load, 2.100.0)" },
  { path: "vae/minimax_h3_video_vae_fp16.safetensors", gb: 1.4, tag: "video VAE" },
  { path: "vae/minimax_h3_audio_vae_fp32.safetensors", gb: 0.4, tag: "audio VAE" },
];

// ------------------------------------------------------------------- jobs
const jobs = new Map();
const order = [];
const queue = [];
let running = null;

// STABLE worker log protocol (UI progress + preview reload depend on these):
//   "[worker] ===== chunk i/N"        -> chunk progress
//   "[worker] joined preview updated" -> job-dir preview.<fmt> was rewritten
const RX_CHUNK = /\[worker\] ===== chunk (\d+)\/(\d+)/;
const RX_JOINED = /\[worker\] joined preview updated/;

function jobDict(job, logFrom = null) {
  const d = {
    id: job.id, status: job.status, project: job.project || null, created: job.created, started: job.started,
    finished: job.finished, output: job.output, outputs: job.outputs || null,
    command: job.command,
    params: job.params, chunk: job.chunk, preview_version: job.preview_version,
    // 2.384.0: what it renders with (seed, cfg, steps, models, loras) and how far it has got (lib/jobMeta)
    meta: require("./jobMeta").metaOf(job), progress: require("./jobMeta").progress(job),
    gallery: job.gallery || 0,                                        // 3.507.0: training samples put in the Gallery so far (lib/trainSamples.js)
    energy: job.energy || null,                                       // 2.517.0: ⚡ what it used (lib/power.js)
    remote: job.remote || null,                                       // 2.583.0: rendering on a team member's PC (lib/farm.js)
    farm: job.farm ? { member: job.farm.member } : null,              // 2.583.0: rendering HERE for a team member
    models_missing: job.models_missing || null,                       // 2.720.0: model files not found after a failed render (lib/modelsFound.js)
    pod_ask: job.pod_ask || null,
    retried_as: job.retried_as || null,                               // 2.774.0: went again on its pod (lib/podRetry.js)
    pod_held: (() => { try { return job.status === "failed" && require("./podRetry").HOLD.has(job.id); } catch { return false; } })(),                                     // 2.763.0: waiting for you to create / pick a pod for its style (lib/stylePods.js)
    pod_note: job.status === "queued" ? job._podNote || null : null,  // 2.763.1: what is happening with its pod while it waits (shown on screen)
  };
  if (logFrom !== null) { const b = job._logBase || 0; d.log = job.log.slice(Math.max(0, logFrom - b)); d.log_next = b + job.log.length; }
  return d;
}

/** 2.770.0 (Tim's line was cut off: "… but the pod'"): a pod's reason with its parts ("why (a; b; c)") one per log line */
function podLines(job, err) {
  const t = String(err || ""), i = t.indexOf(" (");
  if (i > 0 && t.endsWith(")") && t.slice(i + 2, -1).includes("; ")) {
    log(job, "[pod] " + t.slice(0, i) + ":");
    for (const part of t.slice(i + 2, -1).split("; ")) log(job, "[pod]   • " + part);
  } else log(job, "[pod] " + t);
}
function log(job, line) {
  job.log.push(line.replace(/\r?\n$/, ""));
  if (job.log.length > 4000) job._logBase = (job._logBase || 0) + job.log.splice(0, job.log.length - 4000).length;   // 3.506.0: log_next goes on counting (the console stood still after 4000 lines)
  const m = RX_CHUNK.exec(line);
  if (m) job.chunk = { i: +m[1], n: +m[2] };
  if (RX_JOINED.test(line)) job.preview_version += 1;
  try { require("./jobMeta").onLine(job, line); } catch { /* 2.384.0: metadata never breaks a job's log */ }
  try { require("./genStats").onLine(job, line); } catch { /* 2.771.0: 📊 Statistics - when ComfyUI was handed the workflow */ }
}

// job modes that succeed purely on exit code (no video output check)
const TOOL_MODES = ["install_llm", "install_sdcli", "download", "convert",
                    "install_whisper", "install_omnivoice",
                    "install_demucs",    // 2.269.0: stems joins the tool modes
                    "install_aitoolkit", "lora_train",   // 2.520.0: the LoRA trainer (lora_worker.py)
                    "install_unsloth", "ft_llm", "ft_vision", "lora_merge",
                    "amt"];   // 3.11.0: ✍ Continue - its notes are the result (job.dir/amt/notes.json -> routes/amt.js), no file   // 2.521.0: fine-tunes + ⧉ bake (finetune_worker.py)

/**
 * Which worker script runs a mode.
 *
 * Video and images are DELIBERATELY separate processes: worker.py owns the
 * frame grids, the single-run ceiling, chunked hand-off, seam-drop joining and
 * the timeline compile, none of which mean anything for a still image, and all
 * of which would have to grow an "unless it is an image" branch to share one
 * file. Keeping them apart means an image change cannot perturb a render.
 *
 * ONE map, so a new mode cannot be added without deciding which worker runs it
 * — the alternative (an `if` at the spawn site) is exactly how a mode ends up
 * silently handed to the wrong script.
 */
const WORKER_FOR = { image: "image_worker.py", music: "music_worker.py",
                     // 2.120.0: a user-wired ComfyUI graph. Its own worker by the
                     // same rule as the other two — running an arbitrary graph has
                     // nothing to do with frame grids or style validation, and must
                     // not be able to perturb either.
                     graph: "graph_worker.py",
                     // 2.324.0: a CHARACTER SWAP (lib/swap.js) - cuts the
                     // reference window, renders MiniMax_H3_Swap.json, puts
                     // the original audio back
                     swap: "swap_worker.py",
                     // 2.338.0: LTX 2.5 - one mode of Tim's all-in-one canvas,
                     // converted against the live ComfyUI (lib/ltx.js)
                     ltx: "ltx_worker.py", ripple: "ripple_worker.py",   // 2.342.0: Tim's LTX Ripple workflow
                     openjutsu: "openjutsu_worker.py",                 // 2.949.0: the swap dialog's OpenJutsu engine (lib/openjutsu.js)
                     bridge: "bridge_worker.py",                       // 2.358.0: a bridge scene as a standard transition (ffmpeg)
                     wan: "wan_worker.py",                             // 2.368.0: Wan 2.1 / 2.2 (core Wan nodes, lib/wan.js)
                     pan2: "pan2_worker.py",                           // 2.890.0: PAN 2 (ComfyUI's own PAN 2 nodes, lib/pan2.js)
                     longcat: "longcat_worker.py",                     // 2.918.0: LongCat-Video-Avatar 1.6 (the ComfyUI-LongCat-Avatar pack, lib/longcat.js)
                     vrworld: "vr_world_worker.py",                    // 2.368.0: a performer inside a 360 / 180 stereo picture (lib/vrWorld.js)
                     karaoke: "karaoke_worker.py",                     // 2.373.0: a scene's lyrics + bouncing ball, transparent (lib/karaoke.js)
                     imgupscale: "imgupscale_worker.py",               // 2.733.0: a picture upscaled (SeedVR2 / an upscale model / lanczos, lib/imgUpscale.js)
                     seedvr2: "seedvr2_worker.py",                     // 2.400.0: SeedVR2 video upscaling (core ComfyUI nodes, lib/seedvr2.js)
                     dlss5: "dlss5_worker.py",                         // 2.504.0: DLSS 5 enhance / upscale / frame generation (RH DLSS 5, lib/dlss5.js)
                     rtxvfx: "rtxvfx_worker.py",                       // 2.708.0: RTX VFX video finisher (DENO nodes, lib/rtxvfx.js)
                     relayvsr: "relayvsr_worker.py",                   // 2.728.0: RelayVSR video upscaling (core ComfyUI nodes, lib/relayvsr.js)
                     flowhmr: "flowhmr_worker.py",                     // 2.730.0: FlowHMR motion capture (its own venv, lib/flowhmr.js)
                     hyworld: "hyworld_worker.py",                     // 2.975.0: 🧱 Picture → 3D scene's 🌍 walk-in world (HunyuanWorld 1.0, its own venv - lib/hyworldAddon.js)
                     panodepth: "pager_worker.py",                     // 2.994.0: ⛰ Panorama depth - PaGeR in its own venv (lib/pagerAddon.js; non-commercial weights)
                     rig: "rig_worker.py",                             // 2.976.0: 🦴 Rig it - UniRig in its own venv (lib/rigAddon.js)
                     amt: "amt_worker.py",                             // 3.11.0: ✍ Continue - the Anticipatory Music Transformer (lib/amtAddon.js)
                     ming: "ming_worker.py",                           // 3.9.0: 🧩 Ming layered design - Ming-Image (lib/mingAddon.js); 3.12.0: in ComfyUI, or on OpenRouter
                     d3v3: "d3v3_worker.py",                           // 3.7.0: 💎 Fine detail - Direct3D-V3 in its own venv (lib/d3v3Addon.js)
                     d3v311: "d3v311_worker.py",                       // 3.477.0: 💎 Fine detail - Direct3D-V3 1.1 on ComfyUI's built-in nodes (lib/d3v311Addon.js)
                     mesh3d: "mesh3d_worker.py",                       // 2.404.0: a picture -> a .glb (Hunyuan3D / TRELLIS.2, lib/mesh3d.js)
                     lora_train: "lora_worker.py", install_aitoolkit: "lora_worker.py",
                     install_unsloth: "finetune_worker.py", ft_llm: "finetune_worker.py", ft_vision: "finetune_worker.py", lora_merge: "finetune_worker.py" };   // 2.520.0: the LoRA trainer (ai-toolkit, lib/loraTrain.js)
const workerScript = (mode) => path.join(MISC, WORKER_FOR[mode] || "worker.py");
// 2.757.0 (Tim: Settings ▸ API, "so bitgen can truly work without good hardware"): a picture / video / song job whose
// style runs on an API (runs_on "api") is rendered by misc/api_worker.py - the online service, no ComfyUI here
const API_MODES = new Set(["image", "music", "t2va", "fl2va", "ref2va", "i2va"]);
function workerFor(params) {
  const p = params || {}, st = p.video_style || p.style || {};
  if (st && st.runs_on === "api" && API_MODES.has(String(p.mode || ""))) return path.join(MISC, "api_worker.py");
  return workerScript(p.mode);
}
const isApiJob = (params) => /api_worker\.py$/.test(workerFor(params));

/* 2.113.0: every transition is written to the job's PROJECT's jobs.info
   (lib/jobsInfo.js) so the queue reloads with the project. The project is
   remembered on the job at creation — a job keeps belonging to the project
   it was started from even if the user switches projects while it runs. */
const jobsInfo = require("./jobsInfo");
function recordJob(job) {
  if (job && job.discarded) return;
  if (job && job.params && job.params.live) return;   // 2.588.0: ⚡ live renders are throw-away (lib/liveGen.js) - not in jobs.info            // 2.378.0: a job of a project that was reset never writes into the new one
  try { jobsInfo.record(projDir(job.project || currentProject), job); } catch { /* never block a job */ }
}

function makeJob(params, preId = null, preDir = null, opts = null) {
  // 2.583.0: opts.project - a render-farm job runs for ANOTHER member's project (the shared projects folder);
  // opts.farm - {member, machine}: it renders here for them (lib/farmNode.js); opts.local - never sent to the farm
  const o = opts || {};
  const proj = o.project ? path.basename(projDir(o.project)) : currentProject;
  // 2.384.0: a board scene's seed rule (lib/sceneSeed: the card's own seed, the video docker's ⚙ "same seed for every
  // scene", an upscale reusing its take's seed) - set before the job can start
  let seedNote = null;
  try { seedNote = require("./sceneSeed").beforeJob(params, proj); } catch { seedNote = null; }
  const id = preId || crypto.randomBytes(6).toString("hex");
  const dir = preDir || path.join(JOBS_DIR, id);
  fs.mkdirSync(dir, { recursive: true });
  const job = {
    id, dir, status: "queued", project: proj,
    created: Date.now() / 1000, started: null, finished: null,
    output: null, command: null, child: null, log: [],
    chunk: { i: 0, n: 1 }, preview_version: 0,
    params,
  };
  if (o.farm) job.farm = o.farm;
  if (seedNote) job.log.push("[bitgen-studio] " + seedNote);
  // 2.781.0 (Tim: "please add a list of samplers to the basic settings docker"): Basic Settings' sampler / scheduler sent with
  // this render (lib/samplers.js - the X-Bitgen-Sampler header) - the worker writes them into the graph (comfy_client.queue)
  // 2.904.0: a board render (no header - the board's requests, the queued scenes) - Basic Settings' sampler / scheduler kept
  // with the board's render settings while Override style is on (lib/boardBasic.js)
  try { const bn = require("./boardBasic").beforeJob(params, proj); if (bn) job.log.push("[bitgen-studio] " + bn); } catch { /* the style's own */ }
  try { const sp = require("./samplers").current(); if (sp && !params.comfy_sampler) { params.comfy_sampler = sp; job.log.push("[bitgen-studio] Basic Settings: sampler " + (sp.sampler || "the style's own") + ", scheduler " + (sp.scheduler || "the style's own") + (sp.text_encoder ? ", text encoder " + sp.text_encoder + " (PlatoKeys)" : "")); } } catch { /* the style's own */ }
  // 3.15.0 (Tim: "save settings for every queued item separately so queued item doesn't take on settings that change while the
  // queue is running"): the Settings + the H3 size fit as they are NOW go with the job (lib/queueSnap.js)
  try { let fit = params.h3_fit || null; if (!fit) { try { fit = require("./renderSettings").read(projDir(proj)).h3_fit; } catch { fit = null; } }
    require("./queueSnap").take(job, resolvedConfig(), { h3_fit: fit }); } catch { /* the live Settings at its start, as before */ }
  jobs.set(id, job);
  order.push(id);
  // 2.583.0: Team ▸ Render on another member's PC - the job is sent there and mirrored here, so the queue, the scene
  // cards and the finish (assets, the song record) work as for a local job. 2.589.0: the render farm is the optional
  // Team extension (ext/teamdock) - it fills lib/extHooks "farm"; without it every job renders here
  let target = null;
  const farm = require("./extHooks").get("farm");
  if (farm && !o.local && !o.farm) { try { target = farm.route(params); } catch { target = null; } }
  if (target) {
    job.remote = { machine: target.id, name: target.name, member: target.member };
    log(job, `[team] rendering on ${target.name} (${target.member})`);
    recordJob(job);
    farm.dispatch(job, target);
    return job;
  }
  // 2.588.0: o.front - a ⚡ live render goes to the head of the queue (after the running job) - lib/liveGen.js
  if (o.front) queue.unshift(job); else queue.push(job);
  recordJob(job);
  pump();
  return job;
}

let pumpTimer = null;
function pump() {
  if (running || queue.length === 0) return;
  // 2.518.0: the queue preset (lib/queuePresets.js - the menu bar's ⏱): a rest between jobs, a hot GPU = not yet
  if (queue[0] && queue[0].status !== "cancelled" && !["export", "karaoke", "install_aitoolkit", "install_unsloth"].includes((queue[0].params || {}).mode) && !(queue[0].params || {}).live) {   // 2.588.0: + ⚡ live renders   // ffmpeg-only jobs / installs never wait
    let g = null;
    try { g = isApiJob(queue[0].params) ? null : require("./queuePresets").check(); } catch { g = null; }   // 2.757.0: an API_ style - no GPU here to rest
    if (g && g.wait > 0) { if (!pumpTimer) pumpTimer = setTimeout(() => { pumpTimer = null; pump(); }, g.wait); return; }
  }
  // 2.761.0 (Tim: "create a new pod if the pod doesn't exist for the style and start it automatically and upload the models
  // + loras"): a P_ job waits while its pod is started / made again from the style's recipe (lib/podRevive.js)
  { const q0 = queue[0], st0 = q0 && q0.status !== "cancelled" && q0.params && (q0.params.video_style || q0.params.style);
    if (st0 && st0.runs_on === "pod") {
      let g = null; try { g = require("./podRevive").gate(st0); } catch { g = null; }
      if (g) { try { require("./genStats").prepMark(q0); } catch { /* 2.771.0: startup counts from here */ } }
      if (g && g.note && q0._podNote !== g.note) { q0._podNote = g.note; log(q0, "[pod] " + g.note); }
      if (g && g.wait > 0) { if (!pumpTimer) pumpTimer = setTimeout(() => { pumpTimer = null; pump(); }, g.wait); return; }
      if (g && g.error) podLines(q0, g.error);
      if (g && g.pod_id) st0.pod_id = g.pod_id;
      if (g && g.model) st0.model = g.model;   // 2.762.0: Override style's checkpoint by the name it has on the pod
    } else if (st0 && !isApiJob(q0.params)) {
      // 2.763.0 (Tim: "we reuse the same styles, no p_ but when in pod mode we use the pod that uses that style"): in pod
      // mode a style renders on its pod - started / made / made ready first, or the page asks for one (lib/stylePods.js)
      // 2.787.0: a "<pod>/<file>" model / LoRA, or Basic Settings ▸ ☐ Remote + a pod, picks the pod (lib/podPick.js)
      try { const pk = require("./podPick").apply(q0.params); if (pk && !q0._pickSaid) { q0._pickSaid = true; log(q0, "[pod] " + (pk.error || "renders on the pod " + require("./podInv").nameOf(pk.pod_id) + " - " + pk.why)); } } catch { /* the style decides */ }
      let g = null; try { g = require("./stylePods").gate(q0.params); } catch (e) { g = { error: String((e && e.message) || e) }; }
      if (g && g.note && q0._podNote !== g.note) { q0._podNote = g.note; log(q0, "[pod] " + g.note); }
      q0.pod_ask = g && g.ask ? g.ask : null;
      if (g && !g.local) { try { require("./genStats").prepMark(q0); } catch { /* 2.771.0: startup counts from here */ } }
      if (g && g.wait > 0) { if (!pumpTimer) pumpTimer = setTimeout(() => { pumpTimer = null; pump(); }, g.wait); return; }
      // 2.763.1 (Tim: "it says starting in queue but i don't know what it's doing"): a pod that cannot be had FAILS the job
      // with the reason - it is never quietly rendered somewhere else
      if (g && g.error) {
        const j = queue.shift();
        j.status = g.cancelled ? "cancelled" : "failed"; j.finished = Date.now() / 1000; j.pod_ask = null;
        podLines(j, g.error);
        if (!g.cancelled) log(j, "[bitgen-studio] not rendered - its RunPod pod could not be used (above). ☁ Remote ▸ All local renders it on this computer.");
        // 2.774.0 (Tim: "after the pod is setup for the style start the generation …" + "yes, please do that"): held - it goes
        // again by itself when that pod is ready (lib/podRetry.js)
        if (!g.cancelled && g.retry && g.pod_id) { try { require("./podRetry").hold(j, g.pod_id, g.error); } catch { /* without: Generate again */ } }
        recordJob(j);
        try { require("./genStats").recordGen(j); } catch { /* 2.771.0: its startup is in 📊 Statistics too */ }
        return pump();
      }
      else if (g && g.pod_id) { q0.params.pod_job = { pod_id: g.pod_id, port: g.port || 8188 }; if (g.model) { st0.model = g.model; if (st0.basic_model && Array.isArray(st0.phases) && st0.phases[0]) st0.phases[0] = Object.assign({}, st0.phases[0], { model: g.model }); } }   // 2.787.0: + the video model
    } }
  // 2.791.0: ☁ Runs on ▸ "Local - <card>" - the job's kind has a card of its own: its ComfyUI is started / waited for first
  // (lib/gpuCards.js), the job then renders there (gpuSplit.forJob - params.gpu_card)
  { const q0 = queue[0], p0 = q0 && q0.params, s0 = p0 && (p0.video_style || p0.style);
    if (q0 && q0.status !== "cancelled" && p0 && !p0.pod_job && !(s0 && s0.runs_on === "pod") && !isApiJob(p0)) {
      let cg = null; try { cg = require("./gpuCards").gate(p0); } catch (e) { cg = { error: String((e && e.message) || e) }; }
      if (cg && cg.note && q0._cardNote !== cg.note.replace(/ - \d+ s$/, "")) { q0._cardNote = cg.note.replace(/ - \d+ s$/, ""); log(q0, "[gpu] " + cg.note); }
      if (cg && cg.wait > 0) { if (!pumpTimer) pumpTimer = setTimeout(() => { pumpTimer = null; pump(); }, cg.wait); return; }
      if (cg && cg.error) {
        const j = queue.shift();
        j.status = "failed"; j.finished = Date.now() / 1000;
        log(j, "[gpu] " + cg.error); log(j, "[bitgen-studio] not rendered - the graphics card ☁ Runs on picked for it could not be used (above). Plain Local renders it with Settings ▸ ComfyUI's ComfyUI.");
        recordJob(j);
        return pump();
      }
      if (cg && cg.url) p0.gpu_card = { card: cg.card, url: cg.url };
    } }
  // 3.14.1 (Tim's log: "workflow for ref2va not found: ...MMH3_NativeAudio_MV.json"): a style whose graph is converted from
  // its UI export (routes/characters.js CONVERT_STYLES) gets it converted before its job runs - not only from the scene board
  { const q0 = queue[0], p0 = q0 && q0.params;
    if (q0 && q0.status !== "cancelled" && p0 && !p0.pod_job && !isApiJob(p0)) {
      let sc = null; try { sc = require("./styleConvert").gate(p0); } catch (e) { sc = null; }
      if (sc && sc.note && q0._convNote !== sc.note) { q0._convNote = sc.note; log(q0, "[style] " + sc.note); }
      if (sc && sc.wait > 0) { if (!pumpTimer) pumpTimer = setTimeout(() => { pumpTimer = null; pump(); }, sc.wait); return; }
      if (sc && sc.error) {
        const j = queue.shift();
        j.status = "failed"; j.finished = Date.now() / 1000;
        log(j, "[style] " + sc.error); log(j, "[bitgen-studio] not rendered - its ComfyUI graph could not be made (above). Start ComfyUI (it lists the node types) and Generate again.");
        recordJob(j);
        return pump();
      }
    } }
  // 3.504.0 (Tim: "lora started and crashed" + "the entire app crashed"): a training run starts with ComfyUI's models and the chat model
  // unloaded (lib/trainRoom.js)
  { const q0 = queue[0];
    if (q0 && q0.status !== "cancelled") {
      let g = null; try { g = require("./trainRoom").gate(q0); } catch { g = null; }
      if (g) { if (q0._roomNote !== g.note) { q0._roomNote = g.note; log(q0, "[memory] " + g.note); }
        if (!pumpTimer) pumpTimer = setTimeout(() => { pumpTimer = null; pump(); }, g.wait); return; }
    } }
  // 3.507.0 (Tim: "the bake button is not doing anything"): a job ComfyUI does starts ComfyUI first (lib/comfyGate.js)
  { const q0 = queue[0];
    if (q0 && q0.status !== "cancelled") {
      let g = null; try { g = require("./comfyGate").gate(q0); } catch (e) { g = null; }
      if (g && g.note && q0._cgNote !== g.note) { q0._cgNote = g.note; log(q0, "[comfy] " + g.note); }
      if (g && g.wait > 0) { if (!pumpTimer) pumpTimer = setTimeout(() => { pumpTimer = null; pump(); }, g.wait); return; }
      if (g && g.error) { const j = queue.shift(); j.status = "failed"; j.finished = Date.now() / 1000; log(j, "[comfy] " + g.error); recordJob(j); return pump(); }
    } }
  const job = queue.shift();
  if (job.status === "cancelled") return pump();

  running = job;
  job.status = "running";
  job.started = Date.now() / 1000;
  try { job._energy0 = require("./power").mark(); } catch { /* 2.517.0: the energy meters are optional */ }
  try { const n = require("./queuePresets").takeNote(); if (n) log(job, n); } catch { /* 2.518.0 */ }
  recordJob(job);

  const jobFile = path.join(job.dir, "job.json");
  // 2.745.0: Basic Settings ▸ GPU "both" - a job of a ticked kind gets the remote GPU's ComfyUI (lib/gpuSplit.js)
  // 3.15.0: the Settings it was QUEUED with (lib/queueSnap.js); the API keys are today's
  const qs = require("./queueSnap").use(job, resolvedConfig());
  let jobCfg = qs.config;
  if (qs.queued && qs.changed.length) log(job, `[settings] the Settings changed after this was queued (${qs.changed.join(", ")}) - it renders with the ones it was queued with`);
  // 2.757.0: job.json carries only the API key this job needs (an API_ style's own) - no other Settings ▸ API key
  if (jobCfg.apis) { const want = isApiJob(job.params) ? ((job.params.video_style || job.params.style || {}).api_id || "") : "";
    jobCfg.apis = want && jobCfg.apis[want] ? { [want]: jobCfg.apis[want] } : {}; }
  // 2.786.0: a picture / video on OpenRouter (an "openrouter/<id>" model, or ☁ Runs on = OpenRouter - lib/orRender.js) - its key
  const orJob = require("./orRender").jobApis(jobCfg, job.params);
  if (orJob) { const st = job.params.video_style || job.params.style || {}; log(job, `[api] ${st.name || "OpenRouter"} - rendered on OpenRouter (🖥 GPU docker), nothing runs on this computer's graphics card; OpenRouter charges your account`); job._ranOn = { label: (st.name || "OpenRouter"), api: true }; }
  else if (isApiJob(job.params)) { const st = job.params.video_style || job.params.style || {}; log(job, `[api] ${st.name || "an API_ style"} - rendered by the online service in Settings ▸ API, nothing runs on this computer's graphics card`); job._ranOn = { label: (st.name || "API_") + " (Settings ▸ API)", api: true }; }
  else try { const sp = require("./gpuSplit").forJob(jobCfg, job.params); jobCfg = sp.config; if (sp.note) log(job, sp.note); job._gpu = sp.gpu; job._ranOn = require("./gpuSplit").ranOn(jobCfg, sp.gpu); } catch { /* never block a job */ }
  // 3.503.0: a job file that cannot be written fails THIS job with the reason - it used to throw with the job marked running, and the
  // queue behind it never moved again
  try { require("./safeWrite").writeText(jobFile, JSON.stringify({
    params: job.params, config: jobCfg, app_dir: BASE,
    models_dir: MODELS_DIR,
    // A timeline compile is THE project's movie, so it lands in the project
    // root as <project>.mp4 rather than in final/ alongside the numbered
    // renders. routes/index.js serves the project root as the "project" output
    // location so the gallery and player can still reach it.
    output_dir: job.params.mode === "export"
      ? projDir(job.project || currentProject) : path.join(projDir(job.project || currentProject), "output"),   // 2.583.0: the JOB's project
    // 2.301.0: a scene render's LOSSLESS master lands in projects/<p>/raw
    // (scripts/rawmaster.py writes it, lib/rawMaster.js finds it)
    ...(job.params.raw_master ? { raw_dir: path.join(projDir(job.project || currentProject), "raw") } : {}),
    // 2.338.0: the node that runs this server (Electron as node, or node) -
    // ltx_worker.py converts the LTX canvas with the app's own converter
    node_exe: process.execPath,
    // 2.380.0: how an H3 render meets its 32-px steps (the video docker's ⚙ "H3 size": down = 704, up = 736 + crop)
    h3_fit: job.params.h3_fit || qs.h3_fit || (() => {
      try { return require("./renderSettings").read(projDir(job.project || currentProject)).h3_fit; } catch { return "down"; }
    })(),
  }, null, 2), "the queue's job file (job.json)"); }
  catch (e) {
    log(job, "[bitgen-studio] not started - " + e.message);
    job.status = "failed"; job.finished = Date.now() / 1000; running = null;
    recordJob(job);
    return setImmediate(pump);
  }

  // 2.235.0 (Tim verbatim: "keep them both loaded until an image or video
  // model is going to be loaded"): a warm vision model hands its VRAM to
  // the generation job right here, whatever card it sits on — every worker
  // mode loads models except the export compile (ffmpeg only), so export
  // alone skips the free. Lazy require: captioner is a leaf lib, but core
  // must not depend on it at load.
  if (!["export", "karaoke"].includes((job.params || {}).mode) && !isApiJob(job.params)) {   // 2.757.0: an API job keeps the warm models   // 2.373.0: karaoke is ffmpeg only too
    try { require("./captioner").freeForJob(`a ${(job.params || {}).mode || "video"} job is starting`, { getConfig }); }
    catch { /* never block a job on the courtesy */ }
  }

  // 2.308.0 (Tim: "the queued scene doesn't stop running, and next scene is
  // queued even when the comfyui job is completed"): the worker gets NO
  // stdin (the null device) - every ffmpeg / ffprobe it starts inherits
  // that instead of an open pipe to this server that never reaches EOF.
  const child = spawn(config.python, ["-u", workerFor(job.params), jobFile],
                      { cwd: job.dir, stdio: ["ignore", "pipe", "pipe"],
                        ...(require("./trainRoom").isTraining(job.params) ? { detached: true, windowsHide: true } : {}),   // 3.505.0: a training run outlives a crash of the app
                        env: { ...process.env, BITGEN_NODE: process.execPath, ...require("./samplers").envOf(job.params), ...require("./jobEnv").envOf(job.params) } });   // 3.496.0: the trainers' HF token + UTF-8 output (lib/jobEnv.js)   // 2.479.0: scripts/jxl_png.py reads .jxl with it; 2.781.0: BITGEN_SAMPLER / BITGEN_SCHEDULER
  job.child = child;
  try { require("./trainSamples").watch(job, (l) => log(job, l)); } catch { /* 3.507.0: the training samples in the Gallery */ }
  // ...and a job ends when the WORKER exits. "close" waits for every
  // holder of the worker's output pipes; a process the worker left behind
  // (an ffmpeg that outlived it, a tool that forked) kept the job - and so
  // the scene and the render queue behind it - "running" for good. After
  // the exit, give the pipes a moment to drain, then close them ourselves.
  child.on("exit", () => {
    setTimeout(() => {
      if (job.finished) return;
      log(job, "[bitgen-studio] the worker exited but a process it started still held its "
        + "output open - finishing the job anyway");
      try { child.stdout.destroy(); } catch {}
      try { child.stderr.destroy(); } catch {}
    }, 5000).unref();
  });

  let buf = "";
  const onData = (data) => {
    buf += data.toString();
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i); buf = buf.slice(i + 1);
      if (line.startsWith("@@CMD ")) job.command = JSON.parse(line.slice(6));
      // @@CFG <json>: the worker learned something worth keeping (2.99.0: the
      // VRAM-safe single-run ceiling after an out-of-memory re-plan). Only
      // these keys are accepted — a worker must never be able to rewrite
      // arbitrary settings from a log line.
      else if (line.startsWith("@@CFG ")) {
        try {
          const want = (((JSON.parse(line.slice(6)) || {}).engine || {}).comfy) || {};
          const c = config.engine.comfy;
          // 2.99.4: never store a ceiling below the floor. A 5f "ceiling"
          // (what 2.99.1's ladder learned from a NON-memory failure) turns
          // every later render into dozens of hand-offs.
          const v = Math.max(0, Math.round(+want.vram_ceiling));
          if (Number.isFinite(+want.vram_ceiling) && (v === 0 || v >= 107)) c.vram_ceiling = v;
          if (typeof want.vram_ceiling_note === "string") c.vram_ceiling_note = want.vram_ceiling_note.slice(0, 300);
          saveConfig();
        } catch { /* a malformed line is ignored, never fatal */ }
      }
      // @@OUTS carries EVERY file a job produced (an image batch); @@OUT is
      // still the one output the completion check tests for. Order matters:
      // "@@OUTS " also starts with "@@OUT", so it must be tested first or a
      // batch line would be parsed as a filename called `S [...]`.
      else if (line.startsWith("@@OUTS ")) {
        try {
          const arr = JSON.parse(line.slice(7));
          if (Array.isArray(arr)) job.outputs = arr.map((s) => String(s));
        } catch { /* a malformed batch line must not kill the job */ }
      } else if (line.startsWith("@@OUT ")) job.output = line.slice(6).trim();
      else log(job, line);
    }
  };
  child.stdout.on("data", onData);
  child.stderr.on("data", onData);
  child.on("error", (err) => log(job, `[bitgen-studio] failed to start python: ${err.message}`));
  child.on("close", (code) => {
    if (buf) log(job, buf);
    // 2.600.0: Basic Settings ▸ Format ▸ social media - the finished MP4 made ready for the sites BEFORE it is filed
    // (lib/socialFormat.js; the job stays "running" while it converts)
    if (code === 0 && job.status !== "cancelled" && job.params && job.params.social && job.output && !TOOL_MODES.includes(job.params.mode) && !job._social) {
      job._social = true;
      const f = outputDirs(job.project).map((d) => path.join(d, path.basename(job.output))).find((x) => fs.existsSync(x));
      require("./socialFormat").apply(job, f, (l) => log(job, l)).then(() => closed(code), () => closed(code));
      return;
    }
    closed(code);
  });
  function closed(code) {
    job.finished = Date.now() / 1000;
    job.child = null;
    if (job.status === "cancelled") {
      log(job, "[bitgen-studio] cancelled.");
    } else if (code === 0 && TOOL_MODES.includes(job.params.mode)) {
      job.status = "done";
      log(job, "[bitgen-studio] finished.");
    } else if (code === 0 && job.output && outputExists(job.output, job.project)) {
      finishDone(job);
    } else {
      job.status = "failed";
      job.output = null;
      log(job, `[bitgen-studio] worker exited with code ${code}.`);
      // 2.720.0 (Tim: "if worker exits with code 1 , check for models if models are not found ask if user wants to dl models"):
      // the names ComfyUI refused + the job's style's files, against misc/models_found.json -> job.models_missing (the app asks)
      try { require("./modelsFound").afterFail(job, (l) => log(job, l)); } catch { /* never block a job */ }
    }
    // 2.517.0 (Tim: "when a job is completed add total power consumed"): the energy from its start to now (lib/power.js)
    try {
      const pw = require("./power"), e = pw.since(job._energy0);
      delete job._energy0;
      if (e) { job.energy = e; log(job, `[power] ${job._ranOn ? pw.remoteWords(e, job._ranOn, pw.priceOf(config)) : pw.words(e, pw.priceOf(config))}`); }   // 2.518.0: + its cost; 2.749.0: a remote render says so
    } catch { /* never block a job */ }
    try { if (require("./trainRoom").after(job)) log(job, "[memory] ComfyUI is starting again"); } catch { /* 3.504.0 */ }
    recordJob(job);
    try { require("./usageLog").recordJob(job); } catch { /* 2.520.0: the usage log (📊 Usage) never blocks a job */ }
    try { require("./genStats").recordGen(job, { tool: TOOL_MODES.includes((job.params || {}).mode) }); } catch { /* 2.771.0: 📊 Statistics - startup / generation / total */ }
    running = null;
    if (!(job.params || {}).live) { try { require("./queuePresets").finished(); } catch { /* 2.518.0: the rest between jobs starts now */ } }   // 2.588.0: not after a ⚡ live render
    try { if ((job.params || {}).live) require("./liveGen").finished(module.exports, job); } catch { /* 2.588.0: the old live renders go */ }
    pump();
  }
}

/** A job whose output exists: done, its files into the project's assets, a song's record + lyrics. 2.583.0: one
 *  function for a local job and a job rendered on another member's PC (lib/farm.js) - the JOB's project, not the open one.
 *  A job rendered HERE for another member (job.farm) stops at "done": the asking PC files it into its project. */
function finishDone(job) {
  const jp = (k) => path.join(projDir(job.project || currentProject), k);
  if (job.farm) { job.status = "done"; log(job, `[bitgen-studio] done for ${job.farm.member} in ${((job.finished - job.started) / 60).toFixed(1)} min -> ${job.output}`); return; }
      job.status = "done";
      log(job, `[bitgen-studio] done in ${((job.finished - job.started) / 60).toFixed(1)} min -> ${job.output}`);
      // A finished render belongs in the asset dock, not just the gallery.
      // lib/autoAssets.js hard-links it into the project's video assets so it
      // can be dropped on the timeline or used as a continuation source
      // without being hunted down and re-imported by hand. It NEVER throws and
      // never changes job.status: a render that finished has finished, and a
      // missing dock entry must not turn that into a failure.
      // A batch (image generation) produces several files and every one of
      // them belongs in the dock — job.output is only the last. De-duplicated
      // because @@OUT repeats the final @@OUTS entry.
      const produced = [...new Set([...(job.outputs || []), job.output])];
      let soundName = "";
      // 2.329.0: a character-swap DIALOG segment files itself into the
      // project's vidTemp (routes/swapdlg.js) - it is not a Video asset
      if (job.params && job.params.no_assets) produced.length = 0;
      for (const name of produced) {
        const reg = autoAssets.register(name, {
          mode: job.params.mode,
          outputDir: jp("output"),
          videoDir: jp("video"),
          imageDir: jp("images"),
          // a generated SONG (2.90.0) lands in the Sound column, beside the
          // speech the TTS path already writes there
          soundDir: jp("sound"),
        });
        if (reg.kind === "audio" && reg.name) soundName = reg.name;      // 2.373.0: the lyrics file follows it
        const where = reg.kind === "image" ? "Image"
                    : reg.kind === "audio" ? "Sound" : "Video";
        if (reg.added)
          log(job, `[bitgen-studio] added to ${where} assets as "${reg.name}"`
                   + (reg.how === "copy" ? " (copied — could not hard-link)" : ""));
        else if (reg.reason === "error")
          log(job, `[bitgen-studio] could not add it to ${where} assets: ${reg.error}`);
      }
      // 2.250.0 (Tim: "save the filename.ext, song title, lyrics, date
      // created, created by in a file <songname>.music"): a finished MUSIC
      // job writes its render record the moment it exists — the Load
      // dialog's ▶ then plays a RECORDED filename, never a guess. Never
      // throws, never changes job.status (the autoAssets rule).
      if (job.params && job.params.mode === "music") {
        try {
          const audio = produced.find((n) => /\.(flac|mp3|wav)$/i.test(n)) || "";
          const rec = require("./songs").recordRender(projDir(job.project || currentProject), {
            filename: audio,
            title: job.params.title || "",
            lyrics: job.params.prompt || "",
            created_by: job.params.style_name || "bitGen Studio",
          });
          if (rec) log(job, `[bitgen-studio] render recorded -> songs/${rec.file}`);
          // 2.373.0 (Tim: "when bitgen produces a song save the lyrics in a txt file in the project folder"):
          // lyrics/<song>.txt - named after the Sound asset, so the karaoke overlay finds them by the song
          const lyr = require("./karaoke").saveLyrics(projDir(job.project || currentProject), soundName || audio, job.params.prompt || "");
          if (lyr) log(job, `[bitgen-studio] lyrics saved -> lyrics/${lyr}`);
        } catch (e) {
          log(job, `[bitgen-studio] could not write the render record: ${e.message}`);
        }
      }
}

function killTree(job) {
  if (!job.child) return;
  if (process.platform === "win32")
    spawnSync("taskkill", ["/pid", String(job.child.pid), "/T", "/F"]);
  else job.child.kill("SIGTERM");
}

// ---------------------------------------------------------------- probing
const durCache = new Map();
function probeDuration(p) {
  const key = p + ":" + fs.statSync(p).mtimeMs;
  if (durCache.has(key)) return durCache.get(key);
  const r = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p], { encoding: "utf8" });
  const d = r.status === 0 ? parseFloat(r.stdout) || null : null;
  durCache.set(key, d);
  return d;
}

/** Does the file carry an AUDIO stream? true/false, or null when ffprobe is
 *  unavailable (2.161.0, Tim: "the sound doesn't work" — a silent take must
 *  SAY it is silent, or a graph problem masquerades as a speaker problem). */
function probeAudio(p) {
  try {
    const key = "a:" + p + ":" + fs.statSync(p).mtimeMs;
    if (durCache.has(key)) return durCache.get(key);
    const r = spawnSync("ffprobe", ["-v", "error", "-select_streams", "a",
                                    "-show_entries", "stream=codec_type",
                                    "-of", "csv=p=0", p], { encoding: "utf8" });
    const a = r.status === 0 ? /audio/.test(r.stdout) : null;
    durCache.set(key, a);
    return a;
  } catch { return null; }
}

// ------------------------------------------------------------------ stats
let prevCpu = os.cpus().map((c) => ({ ...c.times }));
let gpuCache = { at: 0, gpus: [] };
function cpuPercent() {
  const now = os.cpus().map((c) => ({ ...c.times }));
  let idle = 0, total = 0;
  now.forEach((c, i) => {
    const p = prevCpu[i] || c;
    for (const k of Object.keys(c)) total += c[k] - (p[k] || 0);
    idle += c.idle - (p.idle || 0);
  });
  prevCpu = now;
  return total > 0 ? Math.round((1 - idle / total) * 100) : 0;
}
function readGpus() {
  if (Date.now() - gpuCache.at < 2000) return Promise.resolve(gpuCache.gpus);
  return new Promise((resolve) => {
    const p = spawn("nvidia-smi", [
      "--query-gpu=name,memory.used,memory.total,utilization.gpu,temperature.gpu",
      "--format=csv,noheader,nounits"]);
    let out = "";
    p.stdout.on("data", (d) => (out += d));
    const done = () => {
      const gpus = out.trim().split("\n").filter(Boolean).map((line) => {
        const [name, used, total, util, temp] = line.split(",").map((x) => x.trim());
        return { name, mem_used: +used, mem_total: +total, util: +util, temp: +temp };
      });
      gpuCache = { at: Date.now(), gpus };
      resolve(gpus);
    };
    p.on("close", done);
    p.on("error", () => { gpuCache = { at: Date.now(), gpus: [] }; resolve([]); });
    setTimeout(() => { try { p.kill(); } catch {} }, 3000);
  });
}
let cpuTempCache = { at: 0, v: null };
function readCpuTemp() {
  if (Date.now() - cpuTempCache.at < 5000) return Promise.resolve(cpuTempCache.v);
  return new Promise((resolve) => {
    const done = (v) => { cpuTempCache = { at: Date.now(), v }; resolve(v); };
    if (process.platform === "linux") {
      try {
        const base = "/sys/class/thermal";
        let best = null;
        for (const z of fs.readdirSync(base).filter((d) => d.startsWith("thermal_zone"))) {
          const t = parseInt(fs.readFileSync(path.join(base, z, "temp"), "utf8"), 10) / 1000;
          const type = fs.readFileSync(path.join(base, z, "type"), "utf8").trim();
          if (!isNaN(t) && t > 1 && (best === null || /pkg|cpu|core/i.test(type))) best = t;
        }
        return done(best);
      } catch { return done(null); }
    }
    if (process.platform === "win32") {
      const p = spawn("powershell", ["-NoProfile", "-Command",
        "(Get-CimInstance -Namespace root/wmi -ClassName MSAcpi_ThermalZoneTemperature -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty CurrentTemperature)"]);
      let out = "";
      p.stdout.on("data", (d) => (out += d));
      p.on("close", () => {
        const raw = parseInt(out.trim(), 10);
        done(raw > 0 ? Math.round((raw / 10 - 273.15) * 10) / 10 : null);
      });
      p.on("error", () => done(null));
      setTimeout(() => { try { p.kill(); } catch {} done(null); }, 4000);
      return;
    }
    done(null);
  });
}

// ---------------------------------------------- managed llama-server (LLM)
let llama = { proc: null, file: null, ready: false };
function llmPaths() {
  const dir = path.isAbsolute(config.llm.dir) ? config.llm.dir : path.join(BASE, config.llm.dir);
  const eng = path.isAbsolute(config.llm.engine_dir) ? config.llm.engine_dir : path.join(BASE, config.llm.engine_dir);
  const exe = path.join(eng, process.platform === "win32" ? "llama-server.exe" : "llama-server");
  return { dir, eng, exe };
}
/** 2.258.0 (Tim: "clear vram, ram and cache on the gpu and cpu that is
 *  loading a model first switching models, don't add to the vram stack
 *  until it is cleared"): wait until a killed model's GPU memory has
 *  actually been RELEASED before any new allocation. taskkill returns
 *  before the driver finishes draining, so back-to-back stop+spawn briefly
 *  stacks BOTH models — the OOM/sysmem-spill Tim sees. This polls
 *  nvidia-smi's memory.used for the card until the reading stops falling
 *  (two stable reads = settled), capped at 10s; no nvidia-smi = a 1.5s
 *  blind grace. RAM is freed by the process death itself; the .gguf's
 *  page cache is the OS's to reclaim (dropping it needs admin and only
 *  slows the reload). */
async function gpuSettle(dev) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  if (!dev || !String(dev).startsWith("cuda")) { await sleep(500); return; }
  const idx = String(dev).replace("cuda", "") || "0";
  let prev = Infinity, stable = 0;
  const t0 = Date.now();
  while (Date.now() - t0 < 10000) {
    let used = null;
    try {
      const out = spawnSync("nvidia-smi",
        ["--query-gpu=memory.used", "--format=csv,noheader,nounits", "-i", idx],
        { encoding: "utf8", timeout: 3000 });
      used = parseInt(String(out.stdout || "").trim(), 10);
    } catch { /* no nvidia-smi on this box */ }
    if (!Number.isFinite(used)) { await sleep(1500); return; }
    if (used >= prev && ++stable >= 2) return;
    if (used < prev) stable = 0;
    prev = used;
    await sleep(500);
  }
}

function stopLlama() {
  if (llama.proc) {
    if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(llama.proc.pid), "/T", "/F"]);
    else llama.proc.kill("SIGTERM");
  }
  llama = { proc: null, file: null, ready: false };
}
async function llamaHealthy() {
  try {
    const r = await fetch(`http://127.0.0.1:${config.llm.port}/health`, { signal: AbortSignal.timeout(1500) });
    return r.ok;
  } catch { return false; }
}
/** 3.249.0: can the chat model see? {file, mmproj, running} - the running one's projector, else the chosen model's (no launch) */
function llmVision() {
  const file = (llama.proc && llama.file) || String((config.llm || {}).last_file || "");
  if (!file || (config.llm || {}).external_url) return { file: "", mmproj: "", running: false };
  if (llama.proc && llama.file === file && llama.ready) return { file, mmproj: llama.mmproj || "", running: true };
  try { const LF = require("./llmFiles"), d = llmPaths().dir, m = LF.mmprojFile(d, path.join(d, path.basename(file)), config.llm.mmproj); return { file, mmproj: m ? path.basename(m) : "", running: false }; }
  catch { return { file, mmproj: "", running: false }; }
}
// 3.449.1: two asks for the same model while it loads used to BOTH load it - the second stopped the first one's starting server (its
// health check not yet ok), the first then saw it "die" and loaded it again without its MTP head … One load at a time: an ask that comes
// while a load is under way waits for that load, then checks again.
let llamaLoading = null;
async function ensureLlama(file) {
  while (llamaLoading) { try { await llamaLoading; } catch (e) { /* its own caller is told */ } }
  const p = ensureLlamaNow(file);
  llamaLoading = p;
  try { return await p; } finally { if (llamaLoading === p) llamaLoading = null; }
}
async function ensureLlamaNow(file) {
  const env = { ...process.env };
  // 2.794.0: ☁ Runs on ▸ LLM ▸ Local - <card> (lib/cardUse.js) comes first - that card, numbered as nvidia-smi numbers it
  const CU = require("./cardUse"), pick = CU.pickNow("llm");
  const dev = pick != null ? "cuda" + pick : (config.llm.device || "cuda1");
  if (pick != null) env.CUDA_DEVICE_ORDER = "PCI_BUS_ID";
  // 2.148.0, by instruction ("use the gpu + cpu/ram offloading"): -ngl says
  // how many transformer layers sit in VRAM; the rest stream from system RAM.
  // gpu_layers -1 (or absent/junk) keeps the old all-on-GPU behavior.
  const nl = parseInt(config.llm.gpu_layers, 10);
  const layers = Number.isFinite(nl) && nl >= 0 ? nl : 99;
  const ownLayers = Number.isFinite(nl) && nl >= 0 && nl < 99;   // 2.794.0: a number of your own is kept; else layers that fit
  const nc = parseInt(config.llm.ctx, 10);
  const ctx = Number.isFinite(nc) && nc >= 0 ? nc : 8192;
  // THE LAUNCH SIGNATURE (2.157.0, Tim: "i have set the context to 64k — is
  // the slider working?"): it saved and the launch line used it, but a
  // RUNNING model was reused on a file match alone, so the old -c kept
  // serving until the next model swap. A settings change is a reason to
  // restart — the signature says so.
  // 3.181.0 (Tim: "can we add qwen 4 … with mtp?"): an MTP head beside the model (mtp-<its family>.gguf - lib/llmFiles.js) =
  // multi-token prediction (llama-server --spec-type draft-mtp); llm.mtp_draft tokens, 0 = off
  const LF = require("./llmFiles"), nd = parseInt(config.llm.mtp_draft, 10), mtpN = Number.isFinite(nd) && nd >= 0 ? Math.min(8, nd) : 2;
  // 3.249.0 (Tim: "when using a multimodal llm like nemotron use that model to analyze pictures"): its vision projector (mmproj)
  // beside it = llama-server --mmproj - the chat model then sees the pictures itself (lib/captioner.js asks it first)
  const mmPath = (() => { try { const d0 = llmPaths().dir; return LF.mmprojFile(d0, path.join(d0, path.basename(file)), config.llm.mmproj); } catch { return ""; } })();
  const sig = `${dev}|${config.llm.port}|${ctx}|${layers}|${CU.offloadNow() ? "offload" : "card-only"}|mtp${mtpN}|mm:${path.basename(mmPath)}`;
  if (llama.file === file && llama.sig === sig && llama.proc
      && (await llamaHealthy())) return;
  // 2.258.0: the old model must be GONE — VRAM drained on ITS card (the
  // sig remembers which), RAM released with the process — before the new
  // one allocates a byte. Cold start (nothing running) skips the wait.
  const hadProc = !!llama.proc;
  const oldDev = hadProc && llama.sig ? String(llama.sig).split("|")[0] : dev;
  stopLlama();
  if (hadProc) await gpuSettle(oldDev);
  const { dir, exe } = llmPaths();
  if (!fs.existsSync(exe)) throw new Error(`llama-server not found at ${exe} — run misc\\get-llama.ps1 or set the engine folder in Settings → LLM.`);
  const model = path.join(dir, path.basename(file));
  if (!fs.existsSync(model)) throw new Error(`model not found: ${model}`);
  // THE 118-GB 13B (2.193.0, Tim: "why is chronos hermes 13b and synthia
  // 13b using 23gb vram on the 3090 and 118gb system ram"): the Settings
  // ctx — set to 64k+ for the 26B, whose GQA keeps KV cheap — was passed
  // to EVERY model. A Llama-2-era 13B has 40 FULL KV heads (~0.8 MB of KV
  // per token): a 128k -c allocates ~100 GB, fills the card and spills the
  // rest into system RAM via the driver's sysmem fallback, for context the
  // model never trained past 4k on. The .gguf header carries the trained
  // context and attention shape, so the launcher asks the FILE and clamps;
  // llm.ctx_force launches as configured for rope-scaled finetunes.
  const shape = gguf.llmShape(model);
  const clamped = gguf.clampCtx(ctx, shape, !!config.llm.ctx_force);
  if (clamped.note) console.log(`[llm] ${path.basename(model)}: ${clamped.note}`);
  const ctxEff = clamped.ctx;
  const args = ["-m", model, "--port", String(config.llm.port), "--host", "127.0.0.1",
                "-c", String(ctxEff)].concat(LF.cpuTensorArgs());   // 3.181.0: Qwen4's 11.5 GB n-gram table in system RAM (its README)
  const mtp = mtpN ? LF.mtpFile(dir, model) : "";
  let ngl = layers;
  if (dev !== "cpu" && !ownLayers) {
    // 2.794.0: as many layers as the card's free VRAM holds (the old model has left it - gpuSettle above); offload off = an error
    const fit = await CU.layersNow(dev, { files: [model].concat(mtp ? [mtp] : [], mmPath ? [mmPath] : []), layers: (shape || {}).layers, kvBytes: shape && shape.kvBytesPerToken ? shape.kvBytesPerToken * ctxEff : 0, name: path.basename(model) });
    if (fit.error) throw new Error(fit.error);
    ngl = fit.ngl;
    if (fit.note && !fit.all) console.log(`[llm] ${fit.note}`);
  }
  if (dev === "cpu") args.push("-ngl", "0");
  else { env.CUDA_VISIBLE_DEVICES = dev.replace("cuda", ""); args.push("-ngl", String(ngl)); }
  // 3.181.0: with its MTP head first; an engine too old for MTP (it exits at once on the unknown words) = loaded again without
  // 3.249.0: + its vision projector; an engine / projector that will not start with it = loaded again without (no eyes, still a chat)
  const mmA = mmPath ? ["--mmproj", mmPath] : [];
  const tries = (mtp ? [{ a: args.concat(mmA, LF.mtpArgs(mtp, mtpN)), mtp: true, mm: !!mmPath }, { a: args.concat(mmA), mtp: false, mm: !!mmPath }] : [{ a: args.concat(mmA), mtp: false, mm: !!mmPath }])
    .concat(mmPath ? [{ a: args, mtp: false, mm: false }] : []);
  for (let t = 0; t < tries.length; t++) {
    const proc = spawn(exe, tries[t].a, { env, stdio: "ignore" });
    proc.on("exit", () => { if (llama.proc === proc) llama = { proc: null, file: null, ready: false }; });
    llama = { proc, file, sig, ready: false, mtp: tries[t].mtp ? path.basename(mtp) : "", mmproj: tries[t].mm ? path.basename(mmPath) : "" };
    const deadline = Date.now() + 180000;
    let died = false;
    while (Date.now() < deadline) {
      if (!llama.proc || llama.proc !== proc) { died = true; break; }
      if (await llamaHealthy()) { llama.ready = true; if (llama.mtp) console.log(`[llm] ${path.basename(model)}: MTP on (${llama.mtp}, ${mtpN} draft tokens)`); if (llama.mmproj) console.log(`[llm] ${path.basename(model)}: sees pictures (${llama.mmproj}) - it describes them itself`); return; }
      await new Promise((r) => setTimeout(r, 1000));
    }
    if (died && t + 1 < tries.length) { console.log(`[llm] ${path.basename(model)}: llama-server would not start with ${tries[t].mtp ? "MTP" : "its vision projector " + path.basename(mmPath)} - loading it without (update llama.cpp: misc\\get-llama.ps1)`); if (dev !== "cpu") await gpuSettle(dev); continue; }
    if (died) throw new Error("llama-server exited while loading — wrong build or not enough memory?" + (/qwen4/i.test(model) ? " (Qwen4 needs a recent llama.cpp with Qwen4 support - misc\\get-llama.ps1)" : ""));
    stopLlama();
    throw new Error("llama-server did not become ready within 3 minutes");
  }
}

// ---------------------------------------------- server-side path browser
// Browsers can't return real OS paths from a native picker, so Settings uses
// an in-app browser backed by this listing (localhost-only app by design).
function fsBrowse(dirRaw, extsCsv) {
  const exts = String(extsCsv || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  let dir = dirRaw ? resolvePath(dirRaw) : BASE;
  try { if (fs.existsSync(dir) && fs.statSync(dir).isFile()) dir = path.dirname(dir); } catch {}
  let guard = 0;
  while (!fs.existsSync(dir) && guard++ < 40) {          // climb to nearest existing ancestor
    const up = path.dirname(dir);
    if (up === dir) break;
    dir = up;
  }
  const dirs = [], files = [];
  let error = null;
  try {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (dirs.length + files.length > 2000) break;
      if (e.isDirectory()) dirs.push(e.name);
      else if (e.isFile()) {
        const ext = path.extname(e.name).toLowerCase();
        if (exts.length && !exts.includes(ext)) continue;
        let size = null;
        try { size = fs.statSync(path.join(dir, e.name)).size; } catch {}
        files.push({ name: e.name, size });
      }
    }
    const ci = (a, b) => a.toLowerCase().localeCompare(b.toLowerCase());
    dirs.sort(ci);
    files.sort((a, b) => ci(a.name, b.name));
  } catch (e) { error = e.message; }
  const parent = path.dirname(dir);
  let drives = null;
  if (process.platform === "win32") {
    drives = [];
    for (let c = 65; c <= 90; c++) {
      const d = String.fromCharCode(c) + ":\\";
      try { if (fs.existsSync(d)) drives.push(d); } catch {}
    }
  }
  return { dir, parent: parent === dir ? null : parent, drives, dirs, files,
           base: BASE, sep: path.sep, error };
}

module.exports = {
  BASE, MISC, workerScript, workerFor, isApiJob, WORKSPACE, JOBS_DIR, OUTPUT_DIR, MODELS_DIR, LORAS_DIR, LLM_DIR, STYLES_DIR, GRAPHS_DIR,
  ASSETS_DIR, PROJECTS_DIR, PKINDS, kindOf, outputDirs, outputExists,
  projDir, ensureProject, pDir, prjPath, tempDir, tempName,
  getProject: () => currentProject,
  setProject: (n) => {
    currentProject = path.basename(projDir(n));
    durCache.clear();
    config.current_project = currentProject;   // survives an app restart
    saveConfig();
  },
  getConfig: () => config, setConfig: (c) => { config = c; saveConfig(); },
  resetConfig, settingsPaths, settingsStore, keyStore,
  resolvedConfig, resolvePath, DEFAULT_CONFIG, MODEL_MANIFEST, MAX_SINGLE_RUN, snap4n1Up,
  jobs, order, queue, isRunning: () => running, jobDict, makeJob, killTree, recordJob, finishDone, log, projectsRoot,
  probeDuration, probeAudio, cpuPercent, readGpus, readCpuTemp,
  llmPaths, llmVision, ensureLlama, stopLlama, gpuSettle, llamaState: () => llama,
  fsBrowse,
};
