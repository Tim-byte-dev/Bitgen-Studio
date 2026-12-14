#!/usr/bin/env node
/* bitGen Studio — 3.380.0 unit tests: 🖼 IDEOGRAM 4.6 DEV - the two graphs against ComfyUI's own input names
 * (scripts/fixtures/ideogram46_inputs.json, read from master c377229), the patcher on them (prompt, size, seed, the ✨ Magic
 * Prompt switch, unused picture slots removed with their resize nodes), the reference swap, the starters, the catalogue + add-on,
 * the cards / folders / hardware plan, the doctor's "update ComfyUI" advice, and Ideogram as the 🧩 layered design's picture
 * maker (lib/mingLayers.js, lib/mingAddon.js, misc/ming_worker.py with a stand-in ComfyUI, the dialog's pure check).
 * Tim: "https://huggingface.co/ideogram-ai/Ideogram-4.6-dev-Comfy can we add this , i think we should also be able to make layered
 * pictures with this?" */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const read = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const wf = (n) => JSON.parse(read("comfy_workflows", n));
const nodes = (g) => Object.entries(g).filter(([k]) => !k.startsWith("_"));
const cls = (g, c) => nodes(g).filter(([, v]) => v.class_type === c);
const isLink = (v) => Array.isArray(v) && v.length === 2 && typeof v[0] === "string" && Number.isInteger(v[1]);
const py = (code) => execFileSync("python3", ["-c", "import sys,json; sys.path.insert(0, " + JSON.stringify(path.join(ROOT, "scripts")) + ")\n" + code], { encoding: "utf8" });

const SCH = JSON.parse(read("scripts", "fixtures", "ideogram46_inputs.json"));
const T = wf("img_ideogram46_t2i.json"), E = wf("img_ideogram46_edit.json");

/** every node: a known class; every key one of its inputs (plain / autogrow name / a dynamic option's own); every required
 *  there; a given dynamic combo's option inputs there; force_input ones are links; every link to a node that exists, a slot it has */
function schemaErrors(g) {
  const errs = [];
  for (const [id, n] of nodes(g)) {
    const s = SCH[n.class_type];
    if (!s) { errs.push(`${id}: ${n.class_type} is not a known class`); continue; }
    const ins = n.inputs || {}, plain = [...(s.required || []), ...(s.optional || [])];
    for (const [k, v] of Object.entries(ins)) {
      if (plain.includes(k)) { if ((s.force_input || []).includes(k) && !isLink(v)) errs.push(`${id}.${k} must be a link`); }
      else if (k.includes(".")) {
        const [a, b] = k.split(".");
        const ag = (s.autogrow || {})[a], dy = (s.dynamic || {})[a];
        if (ag) { if (!ag.names.includes(b)) errs.push(`${id}.${k}: not one of ${a}'s names`); if (!isLink(v)) errs.push(`${id}.${k} must be a link`); }
        else if (dy) { const opt = dy[ins[a]]; if (!opt || !opt.includes(b)) errs.push(`${id}.${k}: not an input of ${a} = ${ins[a]}`); }
        else errs.push(`${id}.${k}: ${a} is neither autogrow nor dynamic`);
      } else errs.push(`${id}.${k}: ${n.class_type} has no input "${k}"`);
      if (isLink(v)) { const src = g[v[0]]; if (!src) errs.push(`${id}.${k} -> ${v[0]} (gone)`); else if (SCH[src.class_type] && v[1] >= SCH[src.class_type].outputs) errs.push(`${id}.${k} -> ${v[0]}:${v[1]} (no such output)`); }
    }
    for (const r of s.required || []) if (!(r in ins)) errs.push(`${id}: ${n.class_type} misses "${r}"`);
    for (const [a, opts] of Object.entries(s.dynamic || {})) if (a in ins) { const o = opts[ins[a]]; if (!o) errs.push(`${id}.${a} = ${ins[a]}: not an option`); else for (const sub of o) if (!(`${a}.${sub}` in ins)) errs.push(`${id}: ${a}.${sub} missing`); }
    for (const [k, list] of Object.entries(s.combos || {})) if (k in ins && !isLink(ins[k]) && !list.includes(ins[k])) errs.push(`${id}.${k} = ${ins[k]}: not offered`);
  }
  return errs;
}

// ---- the graphs
check("t2i graph: every class, input name, required input, link and output slot as ComfyUI 0.48.0 has them", schemaErrors(T).length === 0, schemaErrors(T));
check("edit graph: the same (autogrow images.imageN, ResizeImageMaskNode's resize_type.multiple, ReferenceMultiLatent's keep resolution)", schemaErrors(E).length === 0, schemaErrors(E));
check("the schema check catches a wrong name (a guessed input fails it)", (() => { const g = JSON.parse(JSON.stringify(T)); g["12"].inputs.shift = 1; delete g["12"].inputs.mu; return schemaErrors(g).length === 2; })());
check("both: the int8 pair, CLIPLoader type ideogram4, flux2-vae, the Magic Prompt LoRA on the CLIP only (strength_model 0) titled (fixed)",
  [T, E].every((g) => g["1"].inputs.unet_name === "ideogram_4.6_int8_convrot.safetensors" && g["2"].inputs.type === "ideogram4"
    && g["2"].inputs.clip_name === "qwen3vl_8b_int8_convrot.safetensors" && g["3"].inputs.vae_name === "flux2-vae.safetensors"
    && g["4"].inputs.lora_name === "qwen3vl_8b_ideogram_4.6_magic_prompt_lora_bf16.safetensors" && g["4"].inputs.strength_model === 0 && g["4"].inputs.strength_clip === 1
    && /\(fixed\)/.test(g["4"]._meta.title)));
check("both: 12 steps, mu 1.25 / std 2.25 / alpha 0.25, euler, BasicGuider (no cfg), max_length 8192 + the LoRA's sampling (0.7 / 20 / 0.8)",
  [T, E].every((g) => { const s = g["12"].inputs, m = g["8"].inputs; return s.steps === 12 && s.mu === 1.25 && s.std === 2.25 && s.alpha === 0.25 && g["13"].inputs.sampler_name === "euler"
    && cls(g, "BasicGuider").length === 1 && !cls(g, "CFGGuider").length && m.max_length === 8192 && m.temperature === 0.7 && m.top_k === 20 && m.top_p === 0.8; }));
check("both: the caption is encoded by the PLAIN text encoder (node 2), the Magic Prompt reads through the LoRA (4:1); the switch: on_false = the prompt, on_true = the caption",
  [T, E].every((g) => JSON.stringify(g["10"].inputs) === JSON.stringify({ text: ["9", 0], clip: ["2", 0] }) && JSON.stringify(g["8"].inputs.clip) === JSON.stringify(["4", 1])
    && JSON.stringify(g["9"].inputs) === JSON.stringify({ switch: true, on_false: ["5", 0], on_true: ["8", 0] }) && JSON.stringify(g["8"].inputs.prompt) === JSON.stringify(["5", 0])));
check("edit: picture 1 (81 -> 91) sets the size (GetImageSize -> scheduler) and the latent (ReferenceMultiLatent's empty_latent), Snapback's reference = the ORIGINAL 81",
  JSON.stringify(E["20"].inputs.image) === JSON.stringify(["91", 0]) && JSON.stringify(E["12"].inputs.width) === JSON.stringify(["20", 0]) && JSON.stringify(E["12"].inputs.height) === JSON.stringify(["20", 1])
  && JSON.stringify(E["16"].inputs.latent_image) === JSON.stringify(["21", 2]) && JSON.stringify(E["11"].inputs.conditioning) === JSON.stringify(["21", 0])
  && JSON.stringify(E["22"].inputs.reference) === JSON.stringify(["81", 0]) && JSON.stringify(E["18"].inputs.images) === JSON.stringify(["22", 0])
  && E["22"].inputs.change_threshold === 15 && E["22"].inputs.blur === 8 && E["22"].inputs.feather === 60 && E["22"].inputs.shade_match === true);
check("edit: every picture into BOTH the Magic Prompt (image1..4) and ReferenceMultiLatent (image0..3) in the same order, each through its own 32-px resize",
  [1, 2, 3, 4].every((k) => JSON.stringify(E["8"].inputs["images.image" + k]) === JSON.stringify([String(90 + k), 0]) && JSON.stringify(E["21"].inputs["images.image" + (k - 1)]) === JSON.stringify([String(90 + k), 0])
    && E[String(90 + k)].inputs.resize_type === "stretch to multiple" && E[String(90 + k)].inputs["resize_type.multiple"] === 32 && E[String(90 + k)].inputs.scale_method === "lanczos"
    && JSON.stringify(E[String(90 + k)].inputs.input) === JSON.stringify([String(80 + k), 0])));
check("both name where they come from (the template + the ComfyUI commit) and the licence", [T, E].every((g) => { const c = g._comment.join(" "); return /workflow_templates/.test(c) && /c377229/.test(c) && /Non-Commercial/.test(c) && /US\$1M/.test(c) && /0\.48\.0/.test(c); }));

// ---- the patcher on the real graphs
const P = JSON.parse(py(`import comfy_image as ci
def ld(f): return {k: v for k, v in json.load(open(${JSON.stringify(path.join(ROOT, "comfy_workflows"))} + "/" + f)).items() if not k.startswith("_")}
t, rt = ci.patch(ld("img_ideogram46_t2i.json"), {"kind": "image", "steps": 12, "magic_prompt": True}, {"prompt": "a shop sign that reads \\"OPEN\\"", "width": 1152, "height": 1728, "seed": 7, "batch": 2})
t2, rt2 = ci.patch(ld("img_ideogram46_t2i.json"), {"kind": "image", "magic_prompt": False}, {"prompt": "x", "seed": 1})
e, re_ = ci.patch(ld("img_ideogram46_edit.json"), {"kind": "image"}, {"prompt": "make the coat green", "images": ["a.png", "b.png"], "seed": 3})
e1, re1 = ci.patch(ld("img_ideogram46_edit.json"), {"kind": "image"}, {"prompt": "x", "images": ["a.png"], "seed": 3})
try:
    ci.patch(ld("img_ideogram46_edit.json"), {"kind": "image"}, {"prompt": "x", "images": [], "seed": 3}); none = "ran"
except ci.PatchError as ex:
    none = str(ex)
print(json.dumps({"t": t, "rt": rt, "t2": t2, "rt2": rt2, "e": e, "re": re_, "e1": e1, "none": none}))`));
check("t2i: the prompt lands in node 5 (the primitive feeding the Magic Prompt AND the switch), never on a link", P.t["5"].inputs.value === "a shop sign that reads \"OPEN\"" && P.t["10"].inputs.text[0] === "9", P.rt);
check("t2i: the size on the two PrimitiveInts (latent + scheduler + Magic Prompt follow), the seed on the Magic Prompt AND the noise, the batch on the latent",
  P.t["6"].inputs.value === 1152 && P.t["7"].inputs.value === 1728 && P.t["8"].inputs.seed === 7 && P.t["14"].inputs.noise_seed === 7 && P.t["15"].inputs.batch_size === 2, P.rt);
check("✨ Magic Prompt: on keeps the switch on; magic_prompt false turns it off (the prompt verbatim) and says so in the report",
  P.t["9"].inputs.switch === true && P.t2["9"].inputs.switch === false && P.rt2.some((l) => /Magic Prompt off/.test(l)), P.rt2);
check("the fixed LoRA is never a style's LoRA slot (no LoRA report, still in the graph)", !P.rt.some((l) => /LoRA node/.test(l)) && P.t["4"] && P.t["4"].inputs.lora_name.includes("magic_prompt"));
check("edit, 2 pictures: slots 81 / 82 filled; 83 / 84 AND their resize nodes 93 / 94 removed, their images.* keys dropped from both nodes",
  P.e["81"].inputs.image === "a.png" && P.e["82"].inputs.image === "b.png" && !P.e["83"] && !P.e["84"] && !P.e["93"] && !P.e["94"]
  && Object.keys(P.e["8"].inputs).filter((k) => k.startsWith("images.")).join() === "images.image1,images.image2"
  && Object.keys(P.e["21"].inputs).filter((k) => k.startsWith("images.")).join() === "images.image0,images.image1", P.re);
check("edit, after the patch: still valid against ComfyUI's inputs (no link to a node that is gone) - with 2 pictures and with 1",
  schemaErrors(P.e).length === 0 && schemaErrors(P.e1).length === 0 && !P.e1["92"] && P.e1["91"], schemaErrors(P.e).concat(schemaErrors(P.e1)));
check("edit: the core nodes survive the slot removal (guider, sampler, Magic Prompt, Snapback, save)", ["8", "9", "10", "11", "16", "17", "18", "20", "21", "22"].every((k) => P.e1[k]));
check("edit with no picture: refused in words (picture 1 is the one edited)", /none was given/.test(P.none), P.none);

// ---- the reference swap, the starters, the catalogue
const R = require(path.join(ROOT, "lib", "imageRefs.js"));
const st = { engine: "comfy", arch: "ideogram46", workflow: "comfy_workflows/img_ideogram46_t2i.json" };
const sw = R.resolve(st, 2, ROOT), no = R.resolve(st, 0, ROOT);
check("a text-to-image Ideogram style given pictures runs the Ideogram edit graph (and says why); none = its own graph",
  sw.swapped && /img_ideogram46_edit\.json$/.test(sw.workflow) && sw.slots === 4 && /picture 1 is the one edited/.test(sw.note) && !no.swapped && no.workflow === st.workflow, sw);
check("never onto a FLUX graph: a FLUX.2 Klein style still swaps to FLUX graphs", !/ideogram/.test(R.resolve({ engine: "comfy", arch: "flux2klein9b", workflow: "comfy_workflows/img_flux2_klein_9b_t2i.json" }, 1, ROOT).workflow));
const S = require(path.join(ROOT, "lib", "styles.js"));
const ID = S.STARTER_STYLES.filter((x) => /^Ideogram 4\.6/.test(x.name));
check("starters: \"Ideogram 4.6\" (12 steps, cfg 1, 1024²) + \"Ideogram 4.6 edit\" on the ideogram46 arch, their graphs exist",
  ID.length === 2 && ID.every((x) => x.arch === "ideogram46" && x.engine === "comfy" && x.steps === 12 && x.cfg === 1 && fs.existsSync(path.join(ROOT, x.workflow))), ID);
check("the style keeps magic_prompt on its arch only (default on; false kept) - another arch drops it",
  S.normalize({ name: "a", kind: "image", arch: "ideogram46" }, null).magic_prompt === true
  && S.normalize({ name: "a", kind: "image", arch: "ideogram46", magic_prompt: false }, null).magic_prompt === false
  && !("magic_prompt" in S.normalize({ name: "a", kind: "image", arch: "sdxl", magic_prompt: false }, null)));
const A = S.archById("ideogram46");
check("the arch: ComfyUI only, no negative, 12 steps / cfg 1 / euler, Qwen3-VL 8B + flux2-vae hints, the licence in its note",
  A && A.comfy_only && A.negative === false && A.defaults.steps === 12 && A.defaults.cfg === 1 && A.defaults.sampler === "euler" && /qwen3vl_8b/.test(A.te[0].hint) && /flux2-vae/.test(A.vae.hint) && /US\$1M/.test(A.note), A);
const CAT = JSON.parse(read("lib", "modelCatalog.json")).models, by = (id) => CAT.find((m) => m.id === id);
check("catalogue: the int8 model + LoRA from the gated ideogram-ai repo, the text encoder from Comfy-Org/Qwen3-VL, names exactly as the graphs load them",
  by("ideogram46").repo === "ideogram-ai/Ideogram-4.6-dev-Comfy" && by("ideogram46").as === T["1"].inputs.unet_name && by("ideogram46").dest === "comfy/diffusion_models"
  && by("ideogram46_te").repo === "Comfy-Org/Qwen3-VL" && by("ideogram46_te").as === T["2"].inputs.clip_name && by("ideogram46_te").dest === "comfy/text_encoders"
  && by("ideogram46_magic").as === T["4"].inputs.lora_name && by("ideogram46_magic").dest === "comfy/loras" && by("ideogram46_bf16").optional === true
  && /gated/.test(by("ideogram46").for) && /US\$1M/.test(by("ideogram46").for) && by("flux2_vae"));
const MC = require(path.join(ROOT, "lib", "modelCards.js"));
const nf = MC.nameFamily || (MC._t && MC._t.nameFamily), bf = MC.baseFamily || (MC._t && MC._t.baseFamily);
check("model cards: the files and \"Ideogram 4.6\" are the ideogram family (not qwen - the LoRA's name starts qwen3vl)",
  typeof nf === "function" && nf("ideogram_4.6_int8_convrot.safetensors") === "ideogram" && nf("loras/qwen3vl_8b_ideogram_4.6_magic_prompt_lora_bf16.safetensors") === "ideogram"
  && typeof bf === "function" && bf("Ideogram 4.6") === "ideogram" && MC.FAMILIES.ideogram.arch === "ideogram46", Object.keys(MC));
const MF = require(path.join(ROOT, "lib", "modelFolders.js"));
check("download folders: an Ideogram file has its own type", MF.typeOf("ideogram") === "ideogram" && MF.labelOf ? /Ideogram/.test(MF.labelOf(MF.keyOf("image", "ideogram", "model"))) : MF.typeOf("ideogram") === "ideogram");
const H = require(path.join(ROOT, "lib", "hwPlan.js"));
const big = H.fromAnswers({ gpu: "rtx5090", ram_gb: 128 }, "win32");
const caps = H.capabilities(big, "full"), row = caps.find((r) => r.id === "img_ideogram");
let pm = []; try { pm = H.packageModels(big, "full", {}); } catch (e) { pm = ["error " + e.message]; }
check("hardware plan: Ideogram 4.6 is a row (✓ on a 32 GB card) but never pre-ticked by a package (its licence is the user's call)",
  row && row.state === "yes" && !row.included && row.later && !pm.includes("ideogram46") && !pm.includes("ideogram46_magic"), { row, pm: pm.filter((x) => /ideo/.test(x)) });
const D = require(path.join(ROOT, "lib", "styleDoctor.js"));
const adv = D.explain("Prompt outputs failed validation: CLIPLoader:\n- Value not in list [type] = ideogram4");
check("the doctor: an old ComfyUI refusing type ideogram4 = update ComfyUI (Ideogram 4.6 needs 0.48.0)", /0\.48\.0/.test(JSON.stringify(adv)) && /Update ComfyUI/.test(JSON.stringify(adv)), adv);
check("comfy_client's NEEDS_COMFY names Ideogram 4.6 / 0.48.0 for CLIPLoader type ideogram4", /\("CLIPLoader", "type", "ideogram4"\): \("Ideogram 4\.6", "0\.48\.0"/.test(read("scripts", "comfy_client.py")));
const CORE = JSON.parse(read("lib", "comfyCoreNodes.json")).versions.latest.nodes;
check("lib/comfyCoreNodes.json latest (master 2026-12-14) has the Ideogram nodes - a missing one means \"update ComfyUI\", not a node pack",
  ["Ideogram46MagicPrompt", "Ideogram46Snapback", "Ideogram4Scheduler", "ReferenceMultiLatent", "ComfySwitchNode"].every((n) => CORE.includes(n)));

// ---- the add-on
const IA = require(path.join(ROOT, "lib", "ideogramAddon.js"));
check("add-on: what every style needs is always fetched (text encoder, Magic Prompt LoRA, FLUX.2 VAE) + the int8 model by default",
  JSON.stringify(IA.wanted([])) === JSON.stringify(["int8", "te", "magic", "vae"]) && JSON.stringify(IA.wanted(["bf16"])) === JSON.stringify(["bf16", "te", "magic", "vae"]));
const AD = require(path.join(ROOT, "lib", "addons.js")).LIST.find((x) => x.id === "ideogram46");
check("Settings ▸ Add-ons: 🖼 Ideogram 4.6 - its ticks go to the install, the licence and the gated repo are said", AD && /picks/.test(AD.install.toString()) && /Non-Commercial/.test(AD.for) && /gated/.test(AD.needs) && /0\.48\.0/.test(AD.needs));
(async () => {
  const got = [], logs = [];
  const r = await IA.install((l) => logs.push(l), ["int8"], { place: { ok: true, models: os.tmpdir() }, download: async (m) => { got.push(m.id); return { ok: true }; }, styles: (n) => n });
  check("install: downloads model + encoder + LoRA + VAE, puts both styles back, says the licence", r.ok && JSON.stringify(got) === JSON.stringify(["ideogram46", "ideogram46_te", "ideogram46_magic", "flux2_vae"])
    && logs.some((l) => /Non-Commercial/.test(l)) && logs.some((l) => /Ideogram 4\.6, Ideogram 4\.6 edit/.test(l)), { got, logs });
  const r2 = await IA.install(() => {}, ["int8"], { place: { ok: true, models: os.tmpdir() }, download: async () => ({ ok: false, error: "401 Unauthorized" }), styles: () => [] });
  check("install: a 401 from the gated repo says to accept its terms with the token's account", !r2.ok && /accept its terms/.test(r2.error), r2);
  const r3 = await IA.install(() => {}, [], { place: { ok: false, error: "no folder" } });
  check("install: no ComfyUI folder = said, nothing fetched", !r3.ok && /ComfyUI not found/.test(r3.error));

  // ---- 🧩 layered designs with Ideogram as the picture maker
  const ML = require(path.join(ROOT, "lib", "mingLayers.js"));
  const rows = [{ name: "Headline", desc: "The words \"SUMMER SALE\" in bold white #FFFFFF", where: "top" }, { name: "Background", desc: "An orange to pink gradient.", where: "all" }];
  const ip = ML.ideogramPrompt(rows, { style: "flat vector poster", lighting: "soft daylight" });
  check("the list as Ideogram's prompt: the background first, the words in quotes kept, where each part sits, the hex kept, parts kept apart",
    ip.indexOf("Background") < ip.indexOf("Headline") && /"SUMMER SALE"/.test(ip) && /along the top/.test(ip) && /#FFFFFF/.test(ip) && /flat vector poster/.test(ip) && /soft daylight/.test(ip) && /apart/.test(ip), ip);
  const MA = require(path.join(ROOT, "lib", "mingAddon.js"));
  const pl = { ok: true, models: fs.mkdtempSync(path.join(os.tmpdir(), "ideo380-")) };
  const jp = MA.jobParams({ rows, engine: "comfy", maker: "ideogram46", split: false, w: 1600, h: 900, place: pl, ideogramStatus: () => ({ installed: true }), magic_prompt: false });
  check("job: maker ideogram46 - Ideogram's prompt instead of Ming's JSON, no Ming design files needed, Magic Prompt carried, labelled",
    jp.params && jp.params.maker === "ideogram46" && jp.params.ideogram_prompt && jp.params.t2i_prompt === null && jp.params.magic_prompt === false && /Ideogram 4\.6/.test(jp.params.label) && jp.params.width % 16 === 0, jp);
  const jn = MA.jobParams({ rows, engine: "comfy", maker: "ideogram46", split: false, place: pl, ideogramStatus: () => ({ installed: false }) });
  check("job: Ideogram's files missing = 409 needs ideogram46 (the page opens its Download box)", jn.status === 409 && jn.needs === "ideogram46", jn);
  const jo = MA.jobParams({ rows, engine: "openrouter", maker: "ideogram46", orKey: "k" });
  check("job: Ideogram + ☁ OpenRouter refused in words (it draws in ComfyUI here)", jo.status === 400 && /ComfyUI on this computer/.test(jo.error), jo);
  const js = MA.jobParams({ rows, engine: "comfy", maker: "ming", split: false, place: { ok: false } });
  check("job: Ming-Image as the maker is unchanged (its JSON prompt, maker ming)", js.params && js.params.maker === "ming" && /canvas_settings/.test(js.params.t2i_prompt) && !js.params.ideogram_prompt, js);
  check("the route passes maker + magic_prompt and the job's own needs on a 409", /maker: b\.maker, magic_prompt: b\.magic_prompt/.test(read("routes", "ming.js")) && /jp\.needs \|\| A\.ID/.test(read("routes", "ming.js")));

  // the worker with a stand-in ComfyUI: Ideogram's graph is queued (patched), then Ming's layer split gets its picture
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "ideo380w-"));
  const params = Object.assign({}, MA.jobParams({ rows, engine: "comfy", maker: "ideogram46", split: true, w: 1024, h: 1024, place: { ok: false }, magic_prompt: true }).params);
  const W = JSON.parse(execFileSync("python3", ["-c", `
import sys, json, types
from pathlib import Path
sys.path.insert(0, ${JSON.stringify(path.join(ROOT, "misc"))}); sys.path.insert(0, ${JSON.stringify(path.join(ROOT, "scripts"))})
import ming_worker as W
work = Path(${JSON.stringify(work)})
queued, uploads = [], []
cc = types.SimpleNamespace(
  ComfyError=Exception, base_url=lambda cfg: "http://stub", preflight=lambda b: None,
  missing_classes=lambda b, g: [], object_info=lambda b: {}, canonicalise_combos=lambda b, g: [], clear_before_gen=lambda *a: None,
  output_images=lambda outs: outs, upload_image=lambda b, f: (uploads.append(f), "up.png")[1],
  download=lambda b, it, f: Path(f).write_bytes(b"\\x89PNG fake"))
def run(c, b, g, say, tag):
    queued.append(g); return "pid", [{"filename": "o%d.png" % i} for i in range(3 if "layers" in tag else 1)]
cp = types.SimpleNamespace(run=run)
mg = types.SimpleNamespace(REQUIRED=["X"], REQUIRED_LAYERS=["Y"], UPDATE="update",
  pick=lambda u, c, v, need, prec: {"layer": "L", "layer_te": "LT", "vae": "V", "need": need},
  build_layers=lambda o: ({"1": {"class_type": "MingLayer", "inputs": {"image": o["image"]}}}, []), layer_items=lambda got, n: got[1:])
W._comfy_mods = lambda: (cc, cp, mg)
W.say = lambda line: None
p = json.loads(${JSON.stringify(JSON.stringify(params))})
flat, layers = W.comfy(p, {"config": {}}, work)
first = queued[0]
print(json.dumps({"n": len(queued), "classes": sorted({n["class_type"] for n in first.values()}), "prompt": first["5"]["inputs"]["value"],
  "w": first["6"]["inputs"]["value"], "switch": first["9"]["inputs"]["switch"], "uploads": [Path(u).name for u in uploads], "flat": Path(flat).name, "layers": len(layers),
  "second": queued[1]["1"]["class_type"]}))
`], { encoding: "utf8" }));
  check("worker: Ideogram's graph goes first (patched - the list's prompt in node 5, the job's size, Magic Prompt on), then Ming's split of THAT picture",
    W.n === 2 && W.classes.includes("Ideogram46MagicPrompt") && W.prompt === params.ideogram_prompt && W.w === params.width && W.switch === true
    && W.uploads[0] === W.flat && W.flat === "design_00.png" && W.second === "MingLayer" && W.layers === 2, W);

  const PM = require(path.join(ROOT, "ext", "imageeditdock", "pcming.js"));
  check("dialog: \"Picture by\" offers Ming-Image and Ideogram 4.6; Ideogram with ☁ OpenRouter is caught before sending",
    PM.MAKERS.ming && /Ideogram 4\.6/.test(PM.MAKERS.ideogram46) && /ComfyUI on this computer/.test(PM.check({ mode: "make", rows, maker: "ideogram46", engine: "openrouter" }))
    && PM.check({ mode: "make", rows, maker: "ideogram46", engine: "comfy" }) === "" && PM.check({ mode: "split", rows, hasPicture: true, maker: "ideogram46", engine: "openrouter" }) === "");
  const pmSrc = read("ext", "imageeditdock", "pcming.js");
  check("dialog: a 409 needs ideogram46 opens the Download / Cancel box (H3NeedInstall ideogram46) and goes on once", /j\.needs === "ideogram46"/.test(pmSrc) && /NI\.ensure\("ideogram46"/.test(pmSrc) && /retried: true/.test(pmSrc));
  const ni = read("static", "needinstall.js");
  check("the Download box knows ideogram46 (its add-on, ticks, GET /api/ideogram, the licence)", /ideogram46: \{[\s\S]*?status: "\/api\/ideogram", addon: "ideogram46", choose: true/.test(ni) && /Non-Commercial/.test(ni.split("ideogram46:")[1].slice(0, 900)));
  check("GET /api/ideogram is a route of its own, mounted from routes/index.js (never server.js)", /require\("\.\/ideogram"\)\.mount\(app\)/.test(read("routes", "index.js")) && /\/api\/ideogram/.test(read("routes", "ideogram.js")));
  check("the style editor has the ✨ Magic Prompt switch, shown on the ideogram46 arch only, saved as magic_prompt",
    /id="s_stmagic"/.test(read("static", "index.html")) && /arch\.id === "ideogram46"/.test(read("static", "index.html")) && /magic_prompt: \$\("s_stmagic"\)\.checked/.test(read("static", "index.html")));
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL: crashed " + (e.stack || e)); console.log(`RESULT: ${pass} passed, ${fail + 1} failed`); process.exit(1); });
