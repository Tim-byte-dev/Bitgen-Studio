#!/usr/bin/env node
/* bitGen Studio 3.496.0 - the LoRA / checkpoint trainer on ai-toolkit's OWN model table, and finding an ai-toolkit installed any way.
 * Tim (21 Dec): "ai toolkit won't install in bitgen or it is giving me the install button even after it is installed. refine the
 * lora creator and checkpoint creator - this has not worked yet". Pure: lib/aitkModels.js (the ui.tsx parser), lib/aitkFind.js
 * (candidates / readyFrom), lib/jobEnv.js, lib/loraTrain.js buildConfig on the table; static/loratrain.js aitkText / checkLines.
 * The table is checked against ai-toolkit's own source facts (the arch names its get_model_class accepts). */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const AM = require(path.join(ROOT, "lib", "aitkModels.js"));
const AF = require(path.join(ROOT, "lib", "aitkFind.js"));
const JE = require(path.join(ROOT, "lib", "jobEnv.js"));
const LT = require(path.join(ROOT, "lib", "loraTrain.js"));
try {
  /* ---- the literal parser */
  const L = (t) => AM.parseLiteral(t).value;
  check("parseLiteral: strings (both quotes), numbers, booleans, null, arrays, objects with bare keys, trailing commas, comments",
    JSON.stringify(L(`{ a: "x", 'b': 'y', n: -1.5e-3, t: true, z: null, l: [1, "two", { c: 3 },], // c\n o: { k: [ ] }, }`)) === JSON.stringify({ a: "x", b: "y", n: -0.0015, t: true, z: null, l: [1, "two", { c: 3 }], o: { k: [] } }));
  check("parseLiteral: ui.tsx's own names (defaultNameOrPath = \"\", defaultLinearRank = 32), undefined kept as a remove marker",
    L("[defaultNameOrPath, defaultLinearRank]").join() === ",32" && L("[undefined, 1]")[0] === AM.UNDEF);
  let threw = false; try { L("someFunction()"); } catch { threw = true; }
  check("parseLiteral: a name it does not know throws (that key is skipped, not guessed)", threw);

  /* ---- ui.tsx */
  const TSX = `import x from "y";
const defaultNameOrPath = "";
const notes = (<p>This model's VAE is "natively" RGBA - it's fine</p>);
export const AI_TOOLKIT_UI_MODELS: ModelArch[] = [
  {
    name: "zimage:turbo",
    label: "Z-Image Turbo (w/ Training Adapter)",
    group: "image",
    defaults: {
      // default updates when [selected, unselected] in the UI
      "config.process[0].model.name_or_path": ["Tongyi-MAI/Z-Image-Turbo", defaultNameOrPath],
      "config.process[0].model.assistant_lora_path": ["ostris/a/b.safetensors", undefined],
      "config.process[0].network.conv": [undefined, 16],
      "config.process[0].sample": defaultIdeogramSamplesConfig(),
      "config.process[0].datasets[x].num_frames": [39, undefined],
      "config.process[0].model.model_kwargs": [{ match_target_res: true }, {}],
    },
    disableSections: ["model.quantize", "train.timestep_type"],
    customThing: (v: boolean, config: JobConfig) => { const k = "it's"; return k; },
  },
  {
    name: "minimax_h3",
    label: "MiniMax-H3",
    group: "video",
    isVideoModel: true,
    gateUrl: "https://huggingface.co/x/y",
    defaults: { "config.process[0].train.timestep_type": ["shift", "sigmoid"] },
  },
];`;
  const M = AM.parseUiTsx(TSX);
  check("parseUiTsx: both models, their labels / groups / video flag / gate, an apostrophe in JSX text does not break it", M.length === 2 && M[0].label === "Z-Image Turbo (w/ Training Adapter)" && M[1].video === true && M[1].gate === "https://huggingface.co/x/y" && M[0].video === false, M.map((m) => [m.name, m.label, m.video]));
  check("parseUiTsx: the PICKED value of each default; a function call skipped (listed); disableSections read",
    M[0].defaults["config.process[0].model.name_or_path"] === "Tongyi-MAI/Z-Image-Turbo" && M[0].defaults["config.process[0].network.conv"] === AM.UNDEF
    && M[0].skipped.join() === "config.process[0].sample" && M[0].disable.join() === "model.quantize,train.timestep_type" && M[0].defaults["config.process[0].model.model_kwargs"].match_target_res === true, M[0]);
  const proc = { model: { conv: 1, qtype: "q", quantize: true }, network: { conv: 16 }, datasets: [{}, {}], train: { timestep_type: "sigmoid" } };
  AM.applyDefaults(proc, M[0].defaults); AM.applyDisabled(proc, M[0].disable);
  check("applyDefaults: paths set (datasets[x] = every dataset), undefined removes the key; applyDisabled: no quantize, no timestep_type",
    proc.model.name_or_path === "Tongyi-MAI/Z-Image-Turbo" && !("conv" in proc.network) && proc.datasets.every((d) => d.num_frames === 39) && !("quantize" in proc.model) && !("qtype" in proc.model) && !("timestep_type" in proc.train), proc);
  check("archOf / familyOf: zimage:turbo -> zimage (z-image), sd15 -> sd1 (ai-toolkit's real arch), minimax_h3 -> h3, flux3 -> flux3, krea2 -> krea, qwen_image_2 -> qwen",
    AM.archOf({ name: "zimage:turbo" }) === "zimage" && AM.archOf({ name: "sd15" }) === "sd1" && AM.familyOf("zimage") === "z-image" && AM.familyOf("minimax_h3") === "h3"
    && AM.familyOf("flux3") === "flux3" && AM.familyOf("krea2") === "krea" && AM.familyOf("qwen_image_2") === "qwen" && AM.familyOf("flux2_klein_4b") === "flux2" && AM.familyOf("nope") === "other");

  /* ---- the snapshot shipped with bitGen (ai-toolkit 8aec173) */
  const snap = JSON.parse(fs.readFileSync(AM.SNAPSHOT, "utf8"));
  const T = AM.fromJson(snap.models);
  const names = T.map((m) => m.name);
  check("the snapshot: ai-toolkit's table (60+ models) incl. the ones Tim uses - FLUX.3 Klein, Krea 2 Turbo, Qwen-Image 2.1, MiniMax H3, Ideogram 4.6, Z-Image Turbo",
    T.length >= 60 && ["flux3", "krea2:turbo", "qwen_image_2", "minimax_h3", "ideogram4.6", "zimage:turbo", "flux2_klein_4b", "sdxl", "sd15"].every((n) => names.includes(n)) && snap.commit, { n: T.length, commit: snap.commit });
  // the arch names ai-toolkit's get_model_class accepts (its AI_TOOLKIT_MODELS classes' arch + LEGACY_ARCHS), from its source at 8aec173
  const KNOWN = ["ace_step_15", "ace_step_15_xl", "anima", "auraflow", "boogu_image", "boogu_image_edit", "chroma", "chroma_radiance", "cogview4", "ernie_image", "f-lite", "fibo2", "flex2", "flux", "flux2", "flux2_klein_4b",
    "flux2_klein_9b", "flux3", "flux_kontext", "hidream", "hidream_e1", "hidream_o1", "ideogram4", "ideogram4.6", "iris3b", "krea2", "ltx2", "ltx2.3", "ltx2.5", "lumina2", "mageflow", "mageflow_edit", "ming_image",
    "minimax_h3", "minimax_h3_image", "minimax_h3_omni", "minimax_h3_ref2va", "minimax_h3_vsa", "moss_image", "nucleus_image", "omnigen2", "ostris_mgit", "p_h3_image", "pixart", "pixart_sigma", "prx_pixel",
    "qwen_image", "qwen_image_2", "qwen_image_edit", "qwen_image_edit_plus", "sd1", "sd2", "sd3", "sdxl", "sensenova_u16", "ssd", "vega", "wan21", "wan21_i2v", "wan22_14b", "wan22_14b_i2v", "wan22_5b",
    "zeta_chroma", "zimage", "zimage_l2p"];
  LT.useTable(T);
  const bad = LT.allPresets(T).map((p) => {
    const c = LT.buildConfig({ name: "t", preset: p.id, kind: p.full ? "ckpt" : "lora" }, { dataset: "d", training_folder: "o" }, T).config.process[0];
    const a = String(c.model.arch || "").split(":")[0].replace(/^flex1$/, "flux");
    return KNOWN.includes(a) && c.model.name_or_path ? null : [p.id, c.model.arch, c.model.name_or_path];
  }).filter(Boolean);
  check("EVERY base model (the curated ones + all of ai-toolkit's other picture / video models) builds a config whose arch ai-toolkit knows and that names its weights", bad.length === 0, bad);
  check("the curated list: Z-Image Turbo first (★), Tim's models next; full fine-tunes say where the result goes", LT.PRESETS[0].id === "zimage_turbo" && LT.PRESETS[0].rec
    && ["flux3_klein", "krea2_turbo", "qwen_image_2", "minimax_h3", "ideogram46"].every((i) => LT.PRESETS.find((p) => p.id === i && !p.full))
    && LT.PRESETS.filter((p) => p.full).every((p) => ["checkpoints", "diffusion_models", ""].includes(p.comfy)));
  const gen = LT.allPresets(T).filter((p) => p.generic);
  check("the rest of ai-toolkit's models are offered too (\"aitk:<name>\", their family, gated ones marked) - no LLM / audio ones", gen.length > 20 && gen.every((p) => p.id === "aitk:" + p.aitk && p.family && !/^(qwen3\d|qwen25_omni|yue|ace_step)/.test(p.aitk)) && gen.some((p) => p.gated), gen.length);

  /* ---- configs as ai-toolkit's own page makes them */
  const P = (id, x) => LT.buildConfig(Object.assign({ name: "t", preset: id, kind: /_ft$/.test(id) ? "ckpt" : "lora" }, x || {}), { dataset: "C:\\j\\dataset", training_folder: "C:\\j\\output" }, T).config.process[0];
  const zt = P("zimage_turbo", { trigger: "t1m" });
  check("Z-Image Turbo: arch zimage:turbo, the v2 training adapter FILE (the old preset had only the folder), weighted timesteps, 9 sample steps at cfg 1",
    zt.model.arch === "zimage:turbo" && zt.model.assistant_lora_path === "ostris/zimage_turbo_training_adapter/zimage_turbo_training_adapter_v2.safetensors" && zt.train.timestep_type === "weighted"
    && zt.sample.sample_steps === 9 && zt.sample.guidance_scale === 1 && zt.trigger_word === "t1m" && zt.datasets[0].folder_path === "C:/j/dataset", zt);
  const sd = P("sd15");
  check("SD 1.5: arch sd1 (\"sd15\" is refused by ai-toolkit), not quantized, ddpm, 512 samples", sd.model.arch === "sd1" && !("quantize" in sd.model) && sd.train.noise_scheduler === "ddpm" && !("timestep_type" in sd.train) && sd.sample.width === 512, sd.model);
  const h3 = P("minimax_h3", { trigger: "zz", sample_prompts: ["[trigger] waves"] });
  check("MiniMax H3: video + sound dataset (39 frames, audio on), the H3 adapter, text embeddings cached -> no trigger_word, the prompts get the word itself",
    h3.model.arch === "minimax_h3" && h3.datasets[0].do_audio === true && h3.datasets[0].num_frames === 39 && /minimax_h3_training_adapter_v3/.test(h3.model.assistant_lora_path)
    && h3.train.cache_text_embeddings === true && h3.trigger_word === undefined && h3.sample.prompts[0] === "zz waves" && h3.network.network_kwargs.ignore_if_contains[0] === "adaln_proj", h3);
  const f3 = P("flux3_klein", { rank: 24, alpha: 12, steps: 900, lr: 0.0002, quantize: false });
  check("FLUX.3 Klein: BFL's base repo, the docker's rank / alpha / steps / lr win, Quantize off removes every qtype, match_target_res kept",
    f3.model.name_or_path === "black-forest-labs/flux-3-image-klein-base" && f3.network.linear === 24 && f3.network.linear_alpha === 12 && f3.train.steps === 900 && f3.train.lr === 0.0002
    && !("qtype" in f3.model) && !("quantize_te" in f3.model) && f3.model.model_kwargs.match_target_res === true, f3);
  const fs1 = P("flux_schnell");
  check("FLUX.1 schnell: ai-toolkit's flux entry + bitGen's own changes (schnell repo, its adapter, 4 steps at cfg 1)", fs1.model.arch === "flux" && /schnell/.test(fs1.model.name_or_path) && /schnell-training-adapter/.test(fs1.model.assistant_lora_path) && fs1.sample.sample_steps === 4, fs1.model);
  const ft = P("sdxl_ft"), kl = P("flux2_klein_4b_ft");
  check("full fine-tunes: no network; SDXL saved as a whole checkpoint (save_format safetensors), klein in diffusers mode (ai-toolkit writes ONE ComfyUI file for it); adafactor",
    !ft.network && ft.save.save_format === "safetensors" && kl.save.save_format === "diffusers" && !kl.network && ft.train.optimizer === "adafactor" && kl.model.arch === "flux2_klein_4b", [ft.save, kl.save]);
  const gk = P("aitk:krea2");
  check("one of ai-toolkit's other models (Krea 2 raw) builds from its table alone", gk.model.arch === "krea2" && gk.model.name_or_path === "krea/Krea-2-Raw" && gk.train.timestep_type === "linear", gk.model);
  check("normalize: an existing job's old preset id still resolves (wan21_14b, lumina2_ft); an unknown one -> the first", LT.normalize({ preset: "wan21_14b" }, T).preset === "wan21_14b" && LT.normalize({ kind: "ckpt", preset: "lumina2_ft" }, T).preset === "lumina2_ft" && LT.normalize({ preset: "gone" }, T).preset === "zimage_turbo");

  /* ---- finding ai-toolkit */
  const D = path.join(path.sep, "app", "ai-toolkit"), V = path.join(path.sep, "app", "venvs", "aitoolkit");
  const has = (set) => (p) => set.includes(p);
  const py = (v, w) => AF.pyIn(v, w);
  const c1 = AF.candidates(D, V, false, has([py(path.join(D, "venv"), false), py(V, false)]));
  check("candidates: ai-toolkit's own .venv / venv first (its manager / README / run_windows.bat), then bitGen's venvs/aitoolkit; only Pythons that exist",
    c1.length === 2 && c1[0].venv === path.join(D, "venv") && c1[1].venv === V && /own venv/.test(c1[0].how), c1);
  const c2 = AF.candidates(D, V, true, has([py(path.join(D, ".venv"), true), "X:\\py\\python.exe"]), "X:\\py\\python.exe");
  check("candidates (Windows): Scripts\\python.exe; a Python you gave comes first", c2[0].python === "X:\\py\\python.exe" && /Scripts/.test(c2[1].python) && /\.venv/.test(c2[1].venv), c2);
  const info = { cloned: true, python: "/p", pyMtime: 5 };
  check("readyFrom: no code = missing, code without Python = no-python (⚙ Install finishes it), no check yet / an old one = checking",
    AF.readyFrom({ cloned: false }, null).state === "missing" && AF.readyFrom({ cloned: true, python: "" }, null).state === "no-python"
    && AF.readyFrom(info, null).state === "checking" && AF.readyFrom(info, { python: "/p", pyMtime: 1, ok: true }).state === "checking" && AF.readyFrom(info, { python: "/q", pyMtime: 5, ok: true }).state === "checking");
  check("readyFrom: a passed check = ready (no marker file needed - the old rule showed ⚙ Install for any ai-toolkit bitGen had not installed itself); a failed one = broken WITH its reason",
    AF.readyFrom(info, { python: "/p", pyMtime: 5, ok: true }).ready === true && AF.readyFrom(info, { python: "/p", pyMtime: 5, ok: false, error: "No module named diffusers" }).why === "it does not start: No module named diffusers");

  /* ---- the environment */
  const e1 = JE.envOf({ mode: "lora_train" }, "hf_x"), e2 = JE.envOf({ mode: "image" }, "hf_x"), e3 = JE.envOf({ mode: "install_aitoolkit" }, "");
  check("jobEnv: training / install jobs get UTF-8 output + the HF token (gated weights); other jobs get nothing; no token = none set",
    e1.HF_TOKEN === "hf_x" && e1.PYTHONUTF8 === "1" && e1.PYTHONIOENCODING === "utf-8" && Object.keys(e2).length === 0 && e3.PYTHONUTF8 === "1" && !("HF_TOKEN" in e3));
  const CORE = fs.readFileSync(path.join(ROOT, "lib", "core.js"), "utf8");
  check("core spawns every worker with jobEnv.envOf (the token in the ENVIRONMENT, not the job's file)", /\.\.\.require\("\.\/jobEnv"\)\.envOf\(job\.params\)/.test(CORE));

  /* ---- the window's lines */
  global.window = undefined;
  const UI = require(path.join(ROOT, "static", "loratrain.js"));
  const at = (a) => UI.aitkText(a);
  check("the window: ready shows PyTorch + the card + how it was found; checking / broken say so (with the reason); missing says where it looked",
    /PyTorch 2\.13\.0.*RTX 5090.*own \.venv/.test(at({ state: "ready", how: "ai-toolkit's own .venv", probe: { torch: "2.13.0", gpu: "RTX 5090" } }).text)
    && at({ state: "checking", how: "x" }).cls === "lwarn" && /but it does not start: boom/.test(at({ state: "broken", how: "x", why: "it does not start: boom" }).text)
    && /looked in D:\\bg\\ai-toolkit/.test(at({ state: "missing", dir: "D:\\bg\\ai-toolkit" }).text));
  const cl = UI.checkLines({ checks: [{ level: "ok", what: "a", detail: "b" }, { level: "bad", what: "the base model", detail: "gated" }] });
  check("🩺 Check lines: ✓ / ✗ with their class", cl[0].text === "✓ a: b" && cl[1].cls === "lbad" && cl[1].text === "✗ the base model: gated");
  check("fitText: a model with no VRAM figure says so (not \"needs about 0 GB\")", /not known/.test(UI.fitText({ vram_gb: 0 }, { name: "x", vram_gb: 32 })));
} catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
