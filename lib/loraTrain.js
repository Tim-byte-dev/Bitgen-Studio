// bitGen Studio — lib/loraTrain.js (2.520.0): THE LoRA TRAINER - datasets, settings, an ai-toolkit config, the runs.
// Tim (verbatim): "build a lora floating docker for creating lora's like ai toolkit by ostris. keep our theme."
//
//   ENGINE        ostris/ai-toolkit (MIT) - cloned into <app>/ai-toolkit, its own venv venvs/aitoolkit with the PyTorch
//                 build for this card (lib/setupGpu.torchIndexes) + its requirements.txt; ⚙ Install runs it as a queue job
//                 (lora_worker.py install). Training = `python run.py <config.yaml>` (lora_worker.py train)
//   A JOB         projects/<p>/lora/<name>/: job.json (the docker's settings), dataset/ (pictures + same-name .txt captions -
//                 ai-toolkit's format), config.yaml (written at ▶ Start; ✎ your own YAML replaces it: custom.yaml),
//                 output/<name>/ (ai-toolkit's training folder: checkpoints, samples/)
//   BASE MODELS   lib/loraTrainPresets.json (Z-Image Turbo / base, FLUX.1 dev / schnell, Qwen-Image, SDXL, SD 1.5, Chroma,
//                 Wan 2.1) - ai-toolkit's model / train / sample keys, the VRAM each needs
//   THE RESULT    the final <name>.safetensors is copied into ComfyUI's loras folder as trained/<name>.safetensors with a
//                 <name>.bitgen.json card (type, the trigger word as its keyword, how it was trained) + a sample as its
//                 preview - it shows in the 🧩 Model manager's LoRAs at once
//   ELSEWHERE     ⤓ Export job: a .zip of config.yaml (relative paths) + dataset/ for ai-toolkit on another machine
//                 (a RunPod pod - Settings -> Remote generation)
// 2.521.0 (Tim: "can we add a checkpoint finetune option to the lora creator docker to build on existing llm, vision
//   and image models?"): a job has a KIND - lora (as before) / ckpt (a FULL fine-tune of a picture model with ai-toolkit:
//   the presets marked "full" - no network block, every weight, saved in diffusers format and joined into ONE
//   .safetensors in ComfyUI's diffusion_models/trained by lora_worker.py) / llm / vision (lib/fineTune.js - Unsloth).
// 3.496.0 (Tim: "ai toolkit won't install in bitgen or it is giving me the install button even after it is installed. refine the lora
//   creator and checkpoint creator - this has not worked yet"): a job is built from ai-toolkit's OWN model table (lib/aitkModels.js -
//   the installed ai-toolkit's ui.tsx, else bitGen's snapshot) the way its own trainer page builds one; the base models include every
//   picture / video model ai-toolkit has (Tim's FLUX.3 Klein, Krea 2, Qwen-Image 2.1, MiniMax H3, Ideogram 4.6); "sd15" (refused by
//   ai-toolkit) is sd1; a video model's dataset takes clips; ai-toolkit is found however it was installed (lib/aitkFind.js); 🩺 check(name)
//   asks the installed ai-toolkit itself about a job (misc/aitk_probe.py); full fine-tunes say which ComfyUI folder they land in (SDXL: a
//   whole checkpoint).
// Pure (scripts/test-lora520.js, test-aitk496.js): PRESETS, allPresets, DEFAULTS, cleanName, normalize, buildConfig, toYaml, withTrigger, parseSteps,
// finalName.
"use strict";
const fs = require("fs");
const path = require("path");
const SW = require("./safeWrite");   // 3.503.0: a write Windows refuses is tried another way, then named

const AM = require("./aitkModels");
// 3.496.0: the curated base models (lib/loraTrainPresets.json - each names ai-toolkit's own model, `aitk`) + every other picture /
// video model in ai-toolkit's own table ("aitk:<name>") - the INSTALLED ai-toolkit's table when there is one
const TR = require("./trainRefs");
const PRESETS = JSON.parse(fs.readFileSync(path.join(__dirname, "loraTrainPresets.json"), "utf8")).presets;
let TABLE_OVERRIDE = null;
/** ai-toolkit's model table (the installed one's, else bitGen's snapshot); tests set their own with useTable */
function table() {
  if (TABLE_OVERRIDE) return TABLE_OVERRIDE;
  let dir = ""; try { dir = require("./aitkFind").dirFast(); } catch { dir = ""; }
  return AM.load(dir).models;
}
function useTable(models) { TABLE_OVERRIDE = models || null; }
/** every base model: the curated ones, then ai-toolkit's other trainable models (pure given the table) */
function allPresets(models) {
  const T = models || table();
  const used = new Set(PRESETS.filter((p) => !p.full).map((p) => p.aitk));
  // 3.507.0: + the edit models ("instruction") - the dataset has before pictures now (lib/trainRefs.js)
  const extra = T.filter((m) => (AM.trainable(m) || m.group === "experimental" || m.group === "instruction") && !used.has(m.name)).map((m) => ({
    id: "aitk:" + m.name, aitk: m.name, label: m.label + " (ai-toolkit)", family: AM.familyOf(AM.archOf(m)), vram_gb: 0,
    kind: m.video ? "video" : "image", gated: !!m.gate, generic: true, train: { lr: 0.0001, steps: 2000 },
    note: "One of ai-toolkit's own models - its settings are ai-toolkit's defaults for it." + (m.gate ? " Gated: accept its licence on Hugging Face (" + m.gate + ") with your token's account." : ""),
  }));
  // 3.496.0: each one's weights as ai-toolkit would load them (the window's model path placeholder) - from the table
  return PRESETS.concat(extra).map((p) => {
    const e = T.find((m) => m.name === p.aitk);
    const repo = (p.model && p.model.name_or_path) || (e && e.defaults["config.process[0].model.name_or_path"]) || "";
    // 3.498.0: ai-toolkit's RAM layer offloading - only the models its own page offers it for
    return Object.assign({}, p, { repo: typeof repo === "string" ? repo : "", offload: !!(e && (e.extra || []).includes("model.layer_offloading")), refs: TR.kindOf(e) });   // 3.507.0: the pictures an edit model takes
  });
}
const IMG_EXT = /\.(png|jpe?g|webp)$/i;
// 3.496.0: a video model's dataset takes clips too (MiniMax H3, Wan, LTX - ai-toolkit reads them with their sound)
const MEDIA_EXT = /\.(png|jpe?g|webp|mp4|mov|webm|mkv)$/i;
const DEFAULTS = {
  preset: "zimage_turbo", model_path: "", trigger: "", steps: 0, lr: 0, rank: 16, alpha: 16, batch: 1,
  resolutions: [512, 768, 1024], optimizer: "adamw8bit", save_every: 250, keep: 4, keep_all: true, sample_every: 250,
  sample_prompts: ["[trigger] portrait, soft window light", "[trigger] standing in a city street at night, neon signs"],
  low_vram: false, quantize: true, caption_dropout: 0.05, flip: false, device: "cuda:0", trigger_in_captions: true, notes: "",
};
const OPTIMIZERS = ["adamw8bit", "adamw", "prodigy", "adafactor"];
const KINDS = ["lora", "ckpt", "llm", "vision"];
function FTM() { return require("./fineTune"); }
const isFt = (k) => k === "llm" || k === "vision";
/** the picture presets for a kind: lora = the LoRA ones, ckpt = the full fine-tune ones */
const SU = require("./trainSubjects");
function presetsFor(kind, models) { return allPresets(models).filter((p) => !!p.full === (kind === "ckpt")); }

/** a job / file name that is safe as a folder and a LoRA file */
function cleanName(n) { return String(n || "").trim().replace(/[^A-Za-z0-9_-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 60); }
const num = (v, lo, hi, d) => { const x = Number(v); return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };
/** the docker's settings, cleaned (absent = the default / the preset's) */
/** 3.497.0: the dataset a job trains on - a ref (lib/trainSets.js: ds: / char: / env: / job:) or "" = the job's own folder (pure) */
function dsOf(s) { const d = String((s || {}).dataset || "").trim().slice(0, 300); return /^(ds|char|env|job|dir|aitk):./.test(d) ? d : ""; }
function normalize(s, models) {
  const kind = KINDS.includes((s || {}).kind) ? s.kind : "lora";
  if (isFt(kind)) return Object.assign(FTM().normalizeFt(Object.assign({}, s, { kind }), kind), kind === "vision" ? { dataset: dsOf(s) } : {});
  const subject = SU.clean((s || {}).subject);   // 3.515.0: what it learns (lib/trainSubjects.js)
  const o = Object.assign({}, DEFAULTS, subject ? { sample_prompts: SU.samples(subject) } : {}, s || {});
  const list = presetsFor(kind, models);
  const pre = list.find((p) => p.id === o.preset) || list[0];
  const res = (Array.isArray(o.resolutions) ? o.resolutions : String(o.resolutions || "").split(/[ ,]+/)).map(Number).filter((x) => [256, 512, 768, 1024, 1280, 1536].includes(x));
  return {
    name: cleanName(o.name), kind, preset: pre.id, model_path: String(o.model_path || "").trim().slice(0, 400),
    trigger: String(o.trigger || "").trim().replace(/[\r\n]+/g, " ").slice(0, 60),
    steps: Math.round(num(o.steps, 0, 100000, 0)) || pre.train.steps || 2000, lr: num(o.lr, 0, 1, 0) || pre.train.lr || 0.0001,
    rank: Math.round(num(o.rank, 1, 256, 16)), alpha: Math.round(num(o.alpha, 1, 256, 16)), batch: Math.round(num(o.batch, 1, 16, 1)),
    resolutions: res.length ? [...new Set(res)].sort((a, b) => a - b) : [512, 768, 1024],
    // a full fine-tune trains with the preset's optimizer (adafactor - parameter swapping only works with it)
    optimizer: pre.full ? (pre.train.optimizer || "adafactor") : OPTIMIZERS.includes(o.optimizer) ? o.optimizer : "adamw8bit",
    param_swap: !!(pre.full && o.param_swap), swap_factor: num(o.swap_factor, 0.05, 1, 0.9),
    save_every: Math.round(num(o.save_every, 50, 100000, 250)), keep: Math.round(num(o.keep, 1, 100, 4)), keep_all: o.keep_all !== false,   // 3.522.0 (Tim: "keep lora saves"): every numbered save stays (jobs from before too)
    sample_every: Math.round(num(o.sample_every, 0, 100000, 250)),
    // 3.507.0: each prompt with its reference pictures (sample_refs[i] = file names in <job>/refs) - an empty prompt goes with its pictures
    ...(() => { const p = (Array.isArray(o.sample_prompts) ? o.sample_prompts : String(o.sample_prompts || "").split(/\r?\n/)).map((x, i) => [String(x).trim(), TR.cleanRefs((o.sample_refs || [])[i])]).filter((x) => x[0]).slice(0, 8);
      return { sample_prompts: p.map((x) => x[0]), sample_refs: p.map((x) => x[1]) }; })(),
    low_vram: !!o.low_vram, quantize: o.quantize !== false, caption_dropout: num(o.caption_dropout, 0, 0.5, 0.05), flip: !!o.flip,
    device: /^(cuda:\d+|cpu|mps)$/.test(String(o.device)) ? String(o.device) : "cuda:0", trigger_in_captions: o.trigger_in_captions !== false,
    notes: String(o.notes || "").slice(0, 2000), dataset: dsOf(o), subject,
    // 3.498.0 (Tim: "add option for cpu/ram offloading"): ai-toolkit's layer offloading - the layers wait in RAM and come to the card as
    // they are needed (less VRAM, slower); how much of the transformer / text encoder (0-100 %)
    layer_offload: !!o.layer_offload, offload_tr: Math.round(num(o.offload_tr, 0, 100, 100)), offload_te: Math.round(num(o.offload_te, 0, 100, 100)),
  };
}
/** a caption with the trigger word in front (once) */
function withTrigger(caption, trigger) {
  const c = String(caption || "").trim(), t = String(trigger || "").trim();
  if (!t) return c;
  if (new RegExp("(^|[\\s,])" + t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "([\\s,.]|$)", "i").test(c)) return c;
  return c ? `${t}, ${c}` : t;
}
/** a deep merge of plain objects (arrays and values replace) */
function merge(into, from) {
  for (const [k, v] of Object.entries(from || {})) {
    if (v && typeof v === "object" && !Array.isArray(v) && into[k] && typeof into[k] === "object" && !Array.isArray(into[k])) merge(into[k], v);
    else into[k] = AM.clone(v);
  }
  return into;
}
/** the ai-toolkit job for these settings: paths = {dataset, training_folder} (forward slashes) -> the config object.
 *  3.496.0: built the way ai-toolkit's own trainer page builds it - its default job, then the model's entry in ai-toolkit's
 *  own table (lib/aitkModels.js), then the preset's own changes, then the docker's settings. models = the table (tests). */
function buildConfig(settings, paths, models) {
  const s = normalize(settings, models);
  const list = allPresets(models);
  const pre = list.find((p) => p.id === s.preset) || list[0];
  const entry = (models || table()).find((m) => m.name === pre.aitk) || null;
  const fwd = (p) => String(p || "").replace(/\\/g, "/");
  const ds = { folder_path: fwd(paths && paths.dataset || "dataset"), caption_ext: "txt", caption_dropout_rate: s.caption_dropout,
    shuffle_tokens: false, cache_latents_to_disk: true, resolution: s.resolutions };
  // ai-toolkit's own default job (ui/src/app/jobs/new/jobConfig.ts) - the parts a picture / video LoRA uses
  const proc = {
    type: "sd_trainer", training_folder: fwd(paths && paths.training_folder || "output"), device: s.device,
    network: { type: "lora", linear: 32, linear_alpha: 32 },
    save: { dtype: "bf16", save_every: 250, max_step_saves_to_keep: 4 },
    datasets: [ds],
    train: { batch_size: 1, steps: 3000, gradient_accumulation: 1, train_unet: true, train_text_encoder: false, gradient_checkpointing: true,
      noise_scheduler: "flowmatch", optimizer: "adamw8bit", timestep_type: "sigmoid", content_or_style: "balanced",
      optimizer_params: { weight_decay: 0.0001 }, unload_text_encoder: false, cache_text_embeddings: false, lr: 0.0001,
      ema_config: { use_ema: false, ema_decay: 0.99 }, dtype: "bf16", loss_type: "mse" },
    model: { name_or_path: "", quantize: true, qtype: "qfloat8", quantize_te: true, qtype_te: "qfloat8", arch: "", low_vram: false, model_kwargs: {} },
    sample: { sampler: "flowmatch", sample_every: 250, width: 1024, height: 1024, prompts: [], neg: "", seed: 42, walk_seed: true, guidance_scale: 4, sample_steps: 25 },
  };
  if (pre.kind === "video") ds.num_frames = 1;        // ai-toolkit's default: a still picture is one frame (the table sets clips' own)
  if (entry) { proc.model.arch = entry.name; AM.applyDefaults(proc, entry.defaults); AM.applyDisabled(proc, entry.disable); }
  merge(proc.model, pre.model); merge(proc.train, pre.train); merge(proc.sample, pre.sample);
  if (proc.model.arch) proc.model.arch = String(proc.model.arch).replace(/^sd15$/, "sd1");      // ai-toolkit's own page sends "sd15" - not an arch it knows
  if (!proc.model.arch) delete proc.model.arch;
  if (s.model_path) proc.model.name_or_path = fwd(s.model_path);
  if (!s.quantize) for (const k of ["quantize", "qtype", "quantize_te", "qtype_te"]) delete proc.model[k];
  if (s.low_vram) proc.model.low_vram = true;
  // 3.498.0: RAM layer offloading (a model ai-toolkit's page offers it for - or one bitGen's table does not know)
  if (s.layer_offload && (!entry || (entry.extra || []).includes("model.layer_offloading"))) {
    Object.assign(proc.model, { layer_offloading: true, layer_offloading_transformer_percent: s.offload_tr / 100, layer_offloading_text_encoder_percent: s.offload_te / 100 });
  }
  if (!Object.keys(proc.model.model_kwargs || {}).length) delete proc.model.model_kwargs;
  // the docker's own settings
  Object.assign(proc.train, { batch_size: s.batch, steps: s.steps, lr: s.lr });
  if (pre.full) {
    delete proc.network;
    proc.train.optimizer = s.optimizer;
    if (s.param_swap) Object.assign(proc.train, { do_paramiter_swapping: true, paramiter_swapping_factor: s.swap_factor });
    proc.save = { dtype: "bf16", save_every: s.save_every, max_step_saves_to_keep: Math.min(s.keep, 3), save_format: pre.save_format || "diffusers" };
  } else {
    proc.train.optimizer = s.optimizer;
    proc.network.linear = s.rank; proc.network.linear_alpha = s.alpha;
    proc.save = { dtype: "bf16", save_every: s.save_every, max_step_saves_to_keep: s.keep_all ? 9999 : s.keep };
  }
  for (const d of proc.datasets) { d.caption_dropout_rate = s.caption_dropout; d.resolution = s.resolutions; if (s.flip) d.flip_x = true; }
  const cacheTe = !!proc.train.cache_text_embeddings;
  // caching the text embeddings cannot use trigger_word (ai-toolkit) - the trigger is in the captions instead
  if (s.trigger && !cacheTe) proc.trigger_word = s.trigger;
  const prompts = (s.sample_prompts.length ? s.sample_prompts : DEFAULTS.sample_prompts)
    .map((p) => (cacheTe || !s.trigger ? p.replace(/\[trigger\]/g, s.trigger || "").replace(/^\s*,?\s*/, "") : p));
  // 3.507.0: the before pictures of the dataset, and each prompt's reference pictures (lib/trainRefs.js)
  const kind = TR.kindOf(entry), before = ((paths && paths.before) || []).map(fwd);
  if (kind.data && before.length) for (const d of proc.datasets) { if (kind.data === 1) d.control_path = before[0]; else before.forEach((p, i) => { d["control_path_" + (i + 1)] = p; }); }
  const withRefs = TR.samples(prompts, s.sample_refs, kind, (f) => fwd((paths && paths.refs || "refs") + "/" + f));
  if (s.sample_every > 0) { Object.assign(proc.sample, { sample_every: s.sample_every, prompts }); if (withRefs) { delete proc.sample.prompts; proc.sample.samples = withRefs; } }
  else delete proc.sample;
  const order = ["type", "training_folder", "device", "trigger_word", "network", "save", "datasets", "train", "model", "sample"];
  const out = {}; for (const k of order) if (proc[k] !== undefined) out[k] = proc[k];
  for (const k of Object.keys(proc)) if (!(k in out)) out[k] = proc[k];
  return { job: "extension", config: { name: s.name || "my_lora", process: [out] }, meta: { name: "[name]", version: "1.0", made_by: "bitGen Studio" } };
}
/** a YAML emitter for the config's shapes (maps, lists of scalars inline, lists of maps as blocks) */
function toYaml(v, ind) {
  const pad = " ".repeat(ind || 0);
  const scalar = (x) => {
    if (x === null || x === undefined) return "null";
    if (typeof x === "boolean") return x ? "true" : "false";
    // PyYAML reads "1e-05" as a string - small numbers are written out in full
    if (typeof x === "number") return Number.isInteger(x) ? String(x) : /e/i.test(String(x)) ? x.toFixed(12).replace(/0+$/, "") : String(x);
    return JSON.stringify(String(x));
  };
  if (Array.isArray(v)) {
    if (v.every((x) => x === null || typeof x !== "object")) return "[" + v.map(scalar).join(", ") + "]";
    return v.map((x) => { const body = toYaml(x, (ind || 0) + 2).replace(/^\s+/, ""); return `\n${pad}- ${body}`; }).join("");
  }
  if (v && typeof v === "object") {
    return Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x], i) => {
      const key = /^[A-Za-z_][A-Za-z0-9_]*$/.test(k) ? k : JSON.stringify(k);
      const lead = i === 0 && ind ? "" : (i === 0 ? "" : "\n") + pad;
      if (x && typeof x === "object" && !(Array.isArray(x) && x.every((y) => y === null || typeof y !== "object")))
        return `${i === 0 ? (ind ? "" : "") : "\n" + pad}${i === 0 && ind ? "" : ""}${key}:` + (Array.isArray(x) ? toYaml(x, ind || 0) : "\n" + " ".repeat((ind || 0) + 2) + toYaml(x, (ind || 0) + 2));
      return `${lead}${key}: ${Array.isArray(x) ? toYaml(x, ind) : scalar(x)}`;
    }).join("").replace(/^\n/, "");
  }
  return scalar(v);
}
/** "my_lora:  12%|█▏ | 240/2000 [05:12<38:00, 1.3s/it, lr: 1.0e-04 loss: 3.2e-01]" -> {step, total, loss} | null */
function parseSteps(line) {
  const m = /(\d+)\/(\d+)\s*\[/.exec(String(line || ""));
  if (!m) return null;
  const l = /loss[:=]\s*([0-9.eE+-]+)/.exec(line);
  return { step: +m[1], total: +m[2], loss: l ? +l[1] : null };
}
/** the finished LoRA in a training folder: <name>.safetensors, else the newest checkpoint */
function finalName(files, name) {
  const f = (files || []).filter((x) => /\.safetensors$/i.test(x));
  if (f.includes(name + ".safetensors")) return name + ".safetensors";
  return f.filter((x) => x.startsWith(name + "_")).sort().pop() || f.sort().pop() || null;
}

/* ---------------- live */
function core() { return require("./core"); }
function root() { return path.join(core().projDir(core().getProject()), "lora"); }
function jobDir(name) { const n = cleanName(name); if (!n) { const e = new Error("a job needs a name (letters, digits, _ -)"); e.status = 400; throw e; } return path.join(root(), n); }
/** 3.496.0: where ai-toolkit is and whether it starts (lib/aitkFind.js - its own .venv / venv, bitGen's venvs/aitoolkit, a
 *  folder of your own; a background check that it really loads) */
function aitk(opts) { return require("./aitkFind").find(opts); }
function readJson(p, d) { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return d; } }
/** 3.497.0: the dataset ref a job trains on (its own folder when it names none) */
function refOf(name) {
  const n = cleanName(name);
  return dsOf(readJson(path.join(jobDir(n), "job.json"), {})) || "job:" + n;
}
/** the job's dataset folder (lib/trainSets.js) */
function dsDir(name) { return require("./trainSets").dirOf(refOf(name)); }
/** a job's pictures / clips with their captions - from the dataset it trains on (an empty list when that dataset is gone) */
function dataset(name) {
  try { return require("./trainSets").files(refOf(name)).map((x) => ({ file: x.file, caption: x.caption, size: x.size })); } catch { return []; }
}
function runInfo(name, kind) {
  if (isFt(kind)) return Object.assign({}, FTM().runInfo(jobDir(name)), { last: require("./trainRoom").last(jobDir(name)) });
  const n = cleanName(name), out = path.join(jobDir(n), "output", n);
  try { require("./trainSamples").sync(jobDir(n), n); } catch { /* 3.507.0: samples made while the app was closed */ }
  let files = [], samples = [];
  try { files = fs.readdirSync(out).filter((f) => /\.safetensors$/i.test(f)).sort(); } catch { files = []; }
  try { samples = fs.readdirSync(path.join(out, "samples")).filter((f) => IMG_EXT.test(f) || /\.(mp4|webm)$/i.test(f)).sort(); } catch { samples = []; }
  return { checkpoints: files, samples: samples.slice(-60), final: finalName(files, n), installed: readJson(path.join(jobDir(n), "installed.json"), null),
    last: require("./trainRoom").last(jobDir(n)) };   // 3.504.0: the last run's log, from the disk
}
/** 3.500.0: a dataset renamed - every job that trained on the old ref trains on the new one -> [job names] */
function retarget(from, to) {
  const out = [];
  let names = []; try { names = fs.readdirSync(root()).filter((d) => fs.existsSync(path.join(root(), d, "job.json"))); } catch { names = []; }
  for (const n of names) {
    const f = path.join(root(), n, "job.json"), s = readJson(f, null);
    if (s && s.dataset === from) { s.dataset = to; SW.writeText(f, JSON.stringify(s, null, 2), `the settings of ${n} (job.json)`); out.push(n); }
  }
  return out;
}
function list() {
  let names = [];
  try { names = fs.readdirSync(root()).filter((d) => fs.existsSync(path.join(root(), d, "job.json"))).sort(); } catch { names = []; }
  return names.map((n) => {
    const s = readJson(path.join(root(), n, "job.json"), {});
    const st = normalize(Object.assign({}, s, { name: n }));
    const ft = isFt(st.kind);
    return { name: n, kind: st.kind, settings: st, images: dataset(n).length, examples: st.kind === "llm" ? FTM().readChat(path.join(root(), n)).length : dataset(n).filter((x) => x.caption.trim()).length,
      prefs: st.kind === "llm" ? FTM().readPrefs(path.join(root(), n)).length : 0,      // 2.585.0: preference pairs (DPO / ORPO)
      custom_yaml: fs.existsSync(path.join(root(), n, ft ? "custom.json" : "custom.yaml")), run: runInfo(n, st.kind) };
  });
}
function save(settings) {
  // 3.497.0: settings without a dataset keep the one the job has (a form that does not show it must not unhook it)
  const given = settings || {};
  if (!("dataset" in given)) { try { const old = readJson(path.join(jobDir(given.name), "job.json"), {}); if (old.dataset) settings = Object.assign({}, given, { dataset: old.dataset }); } catch { /* a new job */ } }
  const s = normalize(settings);
  const d = jobDir(s.name);
  fs.mkdirSync(path.join(d, "dataset"), { recursive: true });
  SW.writeText(path.join(d, "job.json"), JSON.stringify(s, null, 2), "the job's settings (job.json)");   // 3.503.0
  return s;
}
/** 3.515.0 (Tim: "save datasets for non character models in root/datasets/data set name"): a job's own pictures moved to datasets/<its name>
 *  - the job, and any other that trained on them, goes on with them there -> the new ref */
function toShared(name) {
  const n0 = cleanName(name), own = path.join(jobDir(n0), "dataset"), me = "job:" + n0, T = require("./trainSets");
  const e = (m, c) => Object.assign(new Error(m), { status: c });
  if (!fs.existsSync(path.join(jobDir(n0), "job.json"))) throw e("no job " + n0, 404);
  if (T.state().busy && T.state().ref === me) throw e("✨ captioning is running on them - ⏹ Stop first", 409);
  const uses = list().filter((j) => refOf(j.name) === me).map((j) => j.name);
  if ([...core().jobs.values()].some((j) => j.lora && uses.includes(j.lora.name) && /^(running|queued)$/.test(j.status))) throw e("it is training on them - move them when the run has ended", 409);
  { const o = require("./trainRoom").orphan(core()); if (o && uses.includes(o.name)) throw e("it is still training on them - move them when the run has ended", 409); }
  let n = n0; for (let i = 2; fs.existsSync(path.join(T.R.dsRoot(), n)); i++) n = n0 + "_" + i;
  fs.mkdirSync(own, { recursive: true }); fs.mkdirSync(T.R.dsRoot(), { recursive: true });
  fs.renameSync(own, path.join(T.R.dsRoot(), n)); fs.mkdirSync(own, { recursive: true });
  const f = path.join(jobDir(n0), "job.json"), s = readJson(f, {});
  if (!dsOf(s)) { s.dataset = "ds:" + n; SW.writeText(f, JSON.stringify(s, null, 2), "the job's settings (job.json)"); }
  retarget(me, "ds:" + n);
  return "ds:" + n;
}
function remove(name) {
  const d = jobDir(name); if (!fs.existsSync(d)) return false;
  // 3.514.0: other jobs can train on this one's own pictures (＋ New job with them open) - then they are kept, as a dataset of its name
  const me = "job:" + cleanName(name), used = list().some((j) => j.settings.dataset === me), own = path.join(d, "dataset");
  if (used && fs.existsSync(own)) { const T = require("./trainSets"); let n = cleanName(name); for (let i = 2; fs.existsSync(path.join(T.R.dsRoot(), n)); i++) n = cleanName(name) + "_" + i; fs.mkdirSync(T.R.dsRoot(), { recursive: true }); fs.renameSync(own, path.join(T.R.dsRoot(), n)); retarget(me, "ds:" + n); }
  fs.rmSync(d, { recursive: true, force: true }); return true; }
function safeFile(f) { const b = path.basename(String(f || "")); if (!b || b.startsWith(".") || !(MEDIA_EXT.test(b) || /\.txt$/i.test(b))) { const e = new Error("not a dataset file"); e.status = 400; throw e; } return b; }
/** a picture into the dataset (buffer + name); an existing name gets _2, _3 ... */
/** a picture into the job's dataset (an existing name gets _2, _3 ...) - 3.497.0: whichever dataset it trains on */
function addImage(name, fileName, buf) { return require("./trainSets").add(refOf(name), fileName, buf); }
function setCaption(name, file, caption) { return require("./trainSets").setCaption(refOf(name), file, caption); }
function removeImage(name, file) { return require("./trainSets").remove(refOf(name), file); }
function safeDsDir(n) { try { return dsDir(n); } catch { return path.join(jobDir(n), "dataset"); } }
function yamlFor(name, opts) {
  const d = jobDir(name), s = normalize(Object.assign(readJson(path.join(d, "job.json"), {}), { name: cleanName(name) }));
  if (isFt(s.kind)) {      // 2.521.0: an LLM / vision job's config is Unsloth's run as JSON (scripts/ft_unsloth.py)
    if (!(opts && opts.generated) && fs.existsSync(path.join(d, "custom.json"))) return { yaml: fs.readFileSync(path.join(d, "custom.json"), "utf8"), custom: true, format: "json" };
    const rel = opts && opts.relative;
    const cfg = FTM().buildFtConfig(s, rel ? { data: "dataset/chat.jsonl", prefs: "dataset/prefs.jsonl", images: "dataset", output: "output" }
      : { data: FTM().chatFile(d), prefs: FTM().prefsFile(d), images: s.kind === "vision" ? safeDsDir(name) : path.join(d, "dataset"), output: path.join(d, "output") });
    return { yaml: JSON.stringify(cfg, null, 2) + "\n", custom: false, format: "json" };
  }
  if (!(opts && opts.generated) && fs.existsSync(path.join(d, "custom.yaml"))) return { yaml: fs.readFileSync(path.join(d, "custom.yaml"), "utf8"), custom: true };
  const rel = opts && opts.relative;
  const before = TR.folders(safeDsDir(name), dataset(name).map((x) => x.file));
  const cfg = buildConfig(s, rel ? { dataset: "dataset", training_folder: "output", before: before.map((p) => path.basename(p).slice(1)), refs: "refs" } : { dataset: (opts && opts.dataset) || safeDsDir(name), training_folder: path.join(d, "output"), before, refs: TR.refsDir(d) });
  return { yaml: "# made by bitGen Studio's LoRA trainer (ai-toolkit)\n" + toYaml(cfg) + "\n", custom: false };
}
function setYaml(name, yaml) {
  const d0 = jobDir(name), k = normalize(readJson(path.join(d0, "job.json"), {})).kind;
  const p = path.join(d0, isFt(k) ? "custom.json" : "custom.yaml");
  if (isFt(k) && yaml) { try { JSON.parse(String(yaml)); } catch (e) { const er = new Error("not valid JSON: " + e.message); er.status = 400; throw er; } }
  if (yaml == null || yaml === "") { try { fs.unlinkSync(p); } catch { /* none */ } return false; }
  SW.writeText(p, String(yaml).slice(0, 200000), "your YAML");
  return true;
}
/** the ComfyUI loras folder a finished LoRA goes to */
function lorasDir() {
  try {
    const sc = require("./modelCards").comfyScan(), mi = require("./modelInstall");
    const t = mi.pickTarget((((sc.categories || {}).loras) || {}).roots || []);
    return t ? t.dir : "";
  } catch { return ""; }
}
/** ▶ Start: check, put the trigger in the captions (when asked), write config.yaml, queue the run -> the job */
function start(name, opts) {
  { const o = require("./trainRoom").orphan(core()); if (o) { const e = new Error(`${o.name} is still training from before bitGen was restarted - let it finish or ⏹ stop it first (Run & samples of ${o.name})`); e.status = 409; throw e; } }   // 3.505.0
  const n = cleanName(name), d = jobDir(n);
  const s = normalize(Object.assign(readJson(path.join(d, "job.json"), {}), { name: n }));
  if (isFt(s.kind)) return FTM().start(n, s, d, dataset(n), yamlFor(n).yaml);
  const a = aitk();
  if (!a.ready) {
    const e = new Error(a.state === "checking" ? "ai-toolkit is being checked (a few seconds) - try ▶ Start again in a moment"
      : a.state === "broken" ? "ai-toolkit " + a.why + " - ⟳ Reinstall ai-toolkit" : "ai-toolkit is not installed yet - ⚙ Install ai-toolkit first (a queue job, ~10 GB)");
    e.status = 409; throw e;
  }
  const imgs = dataset(n);
  if (!imgs.length) { const e = new Error("the dataset is empty - add pictures first (10-30 is a good start)"); e.status = 400; throw e; }
  { const why = pairsMissing(n, s); if (why) { const e = new Error(why); e.status = 400; throw e; } }   // 3.507.0
  // 3.497.0: a SHARED dataset (ds: / char: / env:) is not written to - ai-toolkit puts the trigger word in front of each caption itself;
  // only a model that caches its text embeddings (no trigger_word there) needs it in the files
  const own = "ds:" + n, shared = refOf(n) !== "job:" + n && !(refOf(n) === own && !list().some((j) => j.name !== n && j.settings.dataset === own));   // 3.515.0: datasets/<its name> that no other job uses is its own;   // 3.514.0: another job's own pictures are shared too
  const cacheTe = !!((buildConfig(s, {}).config.process[0].train || {}).cache_text_embeddings);
  const soft = [];   // 3.500.1: steps that must not block a start - said in the job's notes instead
  const away = /^(dir|aitk):/.test(refOf(n)), put = !!(s.trigger && s.trigger_in_captions && (!shared || cacheTe));   // 3.519.0: a folder of yours: its caption files stay as they are, the run gets its own with the word in
  if (put && !away) for (const im of imgs) { const c = withTrigger(im.caption, s.trigger); if (c !== im.caption.trim()) { try { setCaption(n, im.file, c); } catch (e) { soft.push(`the trigger word could not be written into ${im.file}'s caption (${e.code || e.message}) - ai-toolkit adds it itself`); } } }
  // 3.514.0: what the run reads is what the dataset shows (lib/trainData.js)
  let data = null; try { data = require("./trainData").ready(dsDir(n), d, refOf(n) === "job:" + n ? n + "'s own pictures" : refOf(n).replace(/^ds:/, "datasets/").replace(/^\w+:/, ""), imgs.map((x) => x.file), put && away ? (c) => withTrigger(c, s.trigger) : null); soft.push(...data.notes); } catch (e) { soft.push("the pictures could not be compared with the last run's (" + (e.code || e.message) + ")"); }
  const y = yamlFor(n, data ? { dataset: data.dir } : undefined);
  if (y.custom) { const fp = (/folder_path:\s*["']?([^"'\n]+)/.exec(y.yaml) || [])[1]; if (fp && path.resolve(fp.trim()) !== path.resolve(dsDir(n))) soft.push(`your own YAML trains on another folder: ${fp.trim()}`); }
  // 3.503.0: a refused config.yaml (Tim's EBADF) is written beside the queue's jobs instead - the run only needs its path
  let cfgFile = path.join(d, "config.yaml");
  try { SW.writeText(cfgFile, y.yaml, "the training config (config.yaml)"); }
  catch (e) {
    if (!SW.refused(e)) throw e;
    const dir2 = path.join(core().JOBS_DIR, "lora-config"); fs.mkdirSync(dir2, { recursive: true });
    cfgFile = path.join(dir2, `${n}-${Date.now().toString(36)}.yaml`);
    SW.writeText(cfgFile, y.yaml, "the training config");
    soft.push(`Windows refused to write config.yaml in the job's folder (${e.code}) - this run uses ${cfgFile}`);
  }
  // 3.498.0 (Tim: "Bitgen crashed on run for lora creator, bad optimizer file"): never resume from another run's saves / a broken
  // optimizer.pt (lib/trainRun.js); the signature is the job's settings (with your own YAML too - change the job's settings with it)
  const proc = buildConfig(s, {}).config.process[0];
  try { const TS = require("./trainSamples"); TS.sync(d, n); if (TS.clear(d, n)) soft.push("the last run's samples were cleared - they are in the Gallery"); } catch (e) { soft.push("the last run's samples could not be cleared (" + (e.code || e.message) + ")"); }   // 3.508.0
  let prep; try { prep = require("./trainRun").prepare(path.join(d, "output", n), require("./trainRun").sigOf(proc), { fresh: !!(opts && opts.fresh), data: data && data.prints,
    newer: (t) => { let k = 0; for (const im of imgs) { try { const st = fs.statSync(path.join(dsDir(n), im.file)); if (Math.max(st.mtimeMs, st.birthtimeMs || 0) > t) k++; } catch { /* gone */ } } return !!t && k * 2 > imgs.length; } }); }
  catch (e) { prep = { notes: [`the last run's saves could not be checked (${e.code || ""} ${e.message}) - if it stops on the optimizer file, 🧹 Start fresh`], moved: "", continued: false }; }   // 3.500.1
  if (prep.continued && !proc.save.save_format) { try { const k = require("./loraSaves").keepFinal(n, s.steps); if (k) soft.push("the LoRA the last run ended with is kept as " + k); } catch (e) { soft.push("the last run's LoRA could not be kept as a numbered save (" + (e.code || e.message) + ")"); } }   // 3.522.0: this run writes over it at its end
  prep.notes = soft.concat(prep.notes);
  const all = allPresets(), pre = all.find((p) => p.id === s.preset) || all[0];
  const C = core();
  const comfyCat = pre.full ? (pre.comfy == null ? "diffusion_models" : pre.comfy) : "loras";
  const job = C.makeJob({ mode: "lora_train", prompt: `${pre.full ? "Fine-tune" : "LoRA"} ${n} (${pre.label.replace(/ \(.*$/, "").replace(/ - full fine-tune.*$/, "")}, ${s.steps} steps, ${imgs.length} pictures)`, no_assets: true,
    lora: { name: n, config: cfgFile, aitk_dir: a.dir, python: a.python, job_dir: d, output: path.join(d, "output", n),
            loras_dir: lorasDir(), family: pre.family, base: pre.label, trigger: s.trigger, steps: s.steps, images: imgs.length, custom_yaml: y.custom,
            full: !!pre.full, models_dir: pre.full && comfyCat ? modelsDir(comfyCat) : "", comfy_cat: comfyCat, vram: pre.vram_gb || 0, notes: prep.notes, log: require("./trainRoom").newLog(d), state: require("./trainRoom").stateFile(C) } });   // 3.504.0: its log on the disk
  return { job: C.jobDict(job), custom_yaml: y.custom, notes: prep.notes, continued: prep.continued };
}
/** a ComfyUI models folder (checkpoints / diffusion_models) a full fine-tune goes to */
function modelsDir(cat) {
  try {
    const sc = require("./modelCards").comfyScan(), mi = require("./modelInstall");
    const t = mi.pickTarget((((sc.categories || {})[cat]) || {}).roots || []);
    return t ? t.dir : "";
  } catch { return ""; }
}
/** 🩺 Check before training: the job's config as ▶ Start would write it, read by the installed ai-toolkit itself
 *  (misc/aitk_probe.py --job) -> {ok, checks: [{level, what, detail}]} */
/** 3.507.0: an edit model cannot start: dataset pictures without a before picture, prompts without a reference picture -> why | "" */
function pairsMissing(n, s) {
  if (fs.existsSync(path.join(jobDir(n), "custom.yaml"))) return "";
  const pre = allPresets().find((p) => p.id === s.preset); if (!pre || !pre.refs || !pre.refs.need) return "";
  const files = dataset(n).map((x) => x.file), no = TR.without(safeDsDir(n), files);
  if (no.length) return `${pre.label} is an edit model: it learns from pairs, and ${no.length} of ${files.length} pictures have no "before" picture (${no.slice(0, 3).join(", ")}${no.length > 3 ? " …" : ""}) - Dataset ▸ ＋ before under a picture, or ⇤ Before pictures… for all`;
  const p = s.sample_every > 0 ? s.sample_prompts.findIndex((_x, i) => !(s.sample_refs[i] || []).some((f) => fs.existsSync(path.join(TR.refsDir(jobDir(n)), f)))) : -1;
  return p >= 0 ? `${pre.label} is an edit model: sample prompt ${p + 1} needs a picture to edit - Job ▸ Sample prompts ▸ 🖼＋ (or Samples every = 0)` : "";
}
async function check(name) {
  const n = cleanName(name), d = jobDir(n);
  const s = normalize(Object.assign(readJson(path.join(d, "job.json"), {}), { name: n }));
  if (isFt(s.kind)) { const e = new Error("🩺 Check is for picture / video jobs (ai-toolkit)"); e.status = 400; throw e; }
  const a = aitk();
  if (!a.ready) return { ok: false, checks: [{ level: "bad", what: "ai-toolkit", detail: a.state === "checking" ? "being checked - try again in a moment" : a.why }] };
  const f = path.join(d, "config.check.yaml");
  SW.writeText(f, yamlFor(n).yaml, "the config to check");
  const all = allPresets(), pre = all.find((p) => p.id === s.preset) || all[0];
  const r = await require("./aitkFind").checkJob(a, f, pre.vram_gb || 0);
  try { fs.unlinkSync(f); } catch { /* gone */ }
  if (pre.refs && pre.refs.need && r && Array.isArray(r.checks)) { const why = pairsMissing(n, s); r.checks.push({ level: why ? "bad" : "ok", what: "the before pictures", detail: why || "every picture and every sample prompt has one" }); if (why) r.ok = false; }   // 3.507.0
  return r;
}
/** ⚙ Install ai-toolkit (a queue job); engine "unsloth" = the LLM / vision fine-tuner (lib/fineTune.js) */
function install(engine) {
  if (engine === "unsloth") return FTM().install();
  const C = core(), a = aitk({ check: false }), G = require("./setupGpu");
  const p = G.detect();
  const job = C.makeJob({ mode: "install_aitoolkit", prompt: "Install ai-toolkit (the LoRA trainer)", no_assets: true,
    lora: { aitk_dir: a.dir, venv: require("./venv").venvDir("aitoolkit"), python: a.python, torch: (p.torch || [])[0] || "", cuda: !!p.cuda } });
  return { job: C.jobDict(job) };
}
/** ⤓ Export: config.yaml (relative paths) + dataset/ as a zip */
function exportZip(name) {
  const n = cleanName(name), d = jobDir(n);
  const k = normalize(readJson(path.join(d, "job.json"), {})).kind;
  if (isFt(k)) {
    const e = [{ name: `${n}/config.json`, data: yamlFor(n, { relative: true, generated: !fs.existsSync(path.join(d, "custom.json")) }).yaml }];
    if (k === "llm") { try { e.push({ name: `${n}/dataset/chat.jsonl`, data: fs.readFileSync(FTM().chatFile(d)) }); } catch { /* no chats */ } }
    else for (const im of dataset(n)) { e.push({ name: `${n}/dataset/${im.file}`, data: fs.readFileSync(path.join(safeDsDir(n), im.file)) }); e.push({ name: `${n}/dataset/${im.file.replace(/\.[^.]+$/, ".txt")}`, data: im.caption || "" }); }
    let sc = ""; try { sc = fs.readFileSync(path.join(core().BASE, "scripts", "ft_unsloth.py")); } catch { sc = ""; }
    if (sc) e.push({ name: `${n}/ft_unsloth.py`, data: sc });
    e.push({ name: `${n}/README.txt`, data: `bitGen Studio ${k === "llm" ? "LLM" : "vision"} fine-tune "${n}" for Unsloth (unsloth.ai).\nOn the other machine: pip install unsloth (uv pip install unsloth --torch-backend=auto), cd into this folder and run\n  python ft_unsloth.py config.json\nThe merged model lands in output/merged - convert it with llama.cpp's convert_hf_to_gguf.py (${k === "vision" ? "and --mmproj for the projector" : "then llama-quantize"}).\n` });
    return { name: `${n}-${k}-job.zip`, data: require("./zipWrite").zip(e) };
  }
  const entries = [{ name: `${n}/config.yaml`, data: yamlFor(n, { relative: true, generated: !fs.existsSync(path.join(d, "custom.yaml")) }).yaml }];
  for (const im of dataset(n)) {
    entries.push({ name: `${n}/dataset/${im.file}`, data: fs.readFileSync(path.join(safeDsDir(n), im.file)) });
    entries.push({ name: `${n}/dataset/${im.file.replace(/\.[^.]+$/, ".txt")}`, data: im.caption || "" });
  }
  for (const p of TR.folders(safeDsDir(n), dataset(n).map((x) => x.file))) for (const f of fs.readdirSync(p)) if (TR.IMG.test(f)) entries.push({ name: `${n}/${path.basename(p).slice(1)}/${f}`, data: fs.readFileSync(path.join(p, f)) });   // 3.507.0
  for (const f of new Set([].concat(...normalize(readJson(path.join(d, "job.json"), {})).sample_refs))) { try { entries.push({ name: `${n}/refs/${f}`, data: fs.readFileSync(path.join(TR.refsDir(d), f)) }); } catch { /* gone */ } }
  entries.push({ name: `${n}/README.txt`, data: `bitGen Studio LoRA job "${n}" for ai-toolkit (github.com/ostris/ai-toolkit).\nOn the other machine: put this folder next to ai-toolkit, cd into it and run\n  python <ai-toolkit>/run.py config.yaml\nThe LoRA lands in output/${n}/${n}.safetensors - copy it into ComfyUI/models/loras.\n` });
  return { name: `${n}-lora-job.zip`, data: require("./zipWrite").zip(entries) };
}
/** ✨ captions for a job's dataset (3.497.0: lib/trainSets.js - the captioner picked, stoppable; the job's trigger / instruction) */
function autoCaption(name, overwrite, use) {
  const n = cleanName(name), s = normalize(readJson(path.join(jobDir(n), "job.json"), {}));
  const o = { overwrite: !!overwrite, use: use !== undefined ? use : String(((core().getConfig() || {}).loratrain || {}).caption_use || "") };
  if (s.kind === "vision") Object.assign(o, { prompt: s.instruction, max_tokens: 400 });
  else { if (s.trigger && s.trigger_in_captions) o.trigger = s.trigger; o.prompt = SU.ask(s.subject); }
  return require("./trainSets").autoCaption(refOf(n), o);
}
function captionState() { return require("./trainSets").state(); }

module.exports = { PRESETS, allPresets, useTable, table, merge, toShared, DEFAULTS, OPTIMIZERS, KINDS, presetsFor, modelsDir, cleanName, normalize, withTrigger, buildConfig, toYaml, parseSteps, finalName,
  root, jobDir, aitk, dataset, retarget, runInfo, list, save, remove, addImage, setCaption, removeImage, yamlFor, setYaml, lorasDir, start, install,
  exportZip, autoCaption, captionState, IMG_EXT, MEDIA_EXT, check, dsOf, refOf, dsDir };
