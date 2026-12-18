"use strict";
/**
 * CHARACTER REFMODS (2.225.0, Tim: "can we use this to create character
 * lora's /refmods in our character creator?" ... "now proceed with the
 * refmod") — the ComfyUI-MiniMaxH3Mod pack extracts NO-TRAINING H3
 * reference mods: refs are VAE-encoded once, saved as tiny .safetensors in
 * ComfyUI's models/refmods/, and injected back through the native refs
 * payload. A character's mod carries their identity, so H3_Video_Ref
 * renders stop spending image slots on sheets.
 *
 * EVERY node/input name below is VERIFIED against the pack's source at the
 * pinned commit (never guessed — the doctrine):
 *
 *   https://github.com/Luisacaotica/ComfyUI-MiniMaxH3Mod
 *   commit cd27d1109a0da5f0a162ab59d53c6507251d4c34   <-- PIN. The repo is
 *   🚧 under construction with a single maintainer; if extraction starts
 *   failing after a pack update, diff the node schemas against this commit.
 *
 *   MiniMaxH3RefModExtract ("Create H3 RefMod"): autogrow image slots
 *     serialize as dotted keys `refs_image.ref_image_0` .. `_15` (0-based —
 *     the SAME io.Autogrow machinery the shipped ref2va.json export proves
 *     with its `ref_images.ref_image_0`); mode "Full Reference" stores the
 *     real VAE encode (max identity — the old name was "full");
 *     concept_type "identity"; ref_resolution 1024; save=true makes the
 *     NODE ITSELF write models/refmods/<name>.safetensors — no Save node
 *     needed. Output 0: H3_REF_MODS.
 *   MiniMaxH3RefModInspect: mods + vae -> ("details", "image_preview",
 *     "audio_preview"); preview "stored" decodes the stored latent's first
 *     frame — wired to SaveImage it gives the extraction job a REAL file
 *     output (graph_worker refuses a graph that produces nothing) AND the
 *     user a picture of what the mod actually holds.
 *   VAELoader vae_name "minimax_h3_video_vae_fp16.safetensors" — cloned
 *     VERBATIM from Tim's own working ref2va.json export (node 119).
 *
 * The RENDER-side splice (Load H3 RefMods + Apply H3 RefMod before the
 * sampler) lives in worker.py `_apply_refmods` — graph surgery is the
 * worker's trade, and one implementation only (the JS/Python no-duplication
 * rule). This file builds the EXTRACTION graph and names things.
 */
const path = require("path");
const fs = require("fs");

const PIN = "54f93eb6569fe35c9303e9bceb1c8b66c5722bbf";   // 3.452.1: checked again (was cd27d1109a0d) - +background_retention, +multiplier
const MAX_REFS = 16;          // the Extract autogrow's max=16 (verified)
const MAX_MOD_SLOTS = 8;      // the Loader's MAX_SLOTS = 8 (verified)
const NONE_SLOT = "(none)";   // the Loader's empty-slot value (verified)
// the H3 video VAE exactly as Tim's working ref2va export loads it
const VAE_NODE = { class_type: "VAELoader",
                   inputs: { vae_name: "minimax_h3_video_vae_fp16.safetensors" } };

/** The character's mod name — stable, tag-safe (letters/digits/_ only),
 *  prefixed so bitGen's mods are recognisable in the pack's dropdown. */
function modName(name) {
  const s = String(name || "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  return "bitgen_" + (s || "character");
}

// 3.452.3 (Tim: "when a new refmod is made for the character make it's filename character name + n (n increments)"):
//   riley_1, riley_2 … - a new extraction never writes over the last one; n = one past the highest already in ComfyUI's models/refmods
//   (or past the one the profile rides when the folder cannot be read). bitgen_<name> (before 3.452.3) still counts as theirs.
const slug = (name) => String(name || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "character";
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** 3.455.1 (Tim: "refmods should only use images i added myself"): a dataset picture bitGen added by itself from a shot (pure) */
const autoAdded = (file) => /^made_/i.test(String(file || ""));
/** n of one of the character's numbered mods (riley_3 -> 3), else 0 */
function modNumber(name, mod) { const m = new RegExp("^" + esc(slug(name)) + "_(\\d+)$").exec(String(mod || "").split("/").pop()); return m ? +m[1] : 0; }
/** is this mod the character's own - riley_<n> or the old bitgen_riley */
function isOwn(name, mod) { const b = String(mod || "").split("/").pop(); return modNumber(name, b) > 0 || b === modName(name); }
/** the next numbered name: <name>_<n>, n one past the highest in refmodsDir (and past `current`) */
function nextModName(name, refmodsDir, current) {
  let top = modNumber(name, current);
  const walk = (d, depth) => { let L = []; try { L = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; }
    for (const e of L) { if (e.isDirectory()) { if (depth < 2) walk(path.join(d, e.name), depth + 1); } else if (/\.safetensors$/i.test(e.name)) top = Math.max(top, modNumber(name, e.name.replace(/\.safetensors$/i, ""))); } };
  for (const d of [].concat(refmodsDir || [])) if (d) walk(d, 0);   // 3.453.0: ComfyUI's models/refmods + the character's own folder
  return slug(name) + "_" + (top + 1);
}

/**
 * Build the extraction graph for one character. `files` = absolute paths of
 * the training pictures (the dataset folder's walk, capped at the pack's 16
 * image slots — the caller says when some stayed out). Returns
 * { graph, uploads, name } where uploads is graph_worker's own
 * [{node, input, path, kind}] contract: the worker uploads each file to
 * ComfyUI and writes the returned name into that node input.
 */
function extractGraph(character, files, opts) {
  const o = opts || {};
  const name = o.name || modName(character);
  const refs = (files || []).slice(0, MAX_REFS);
  if (refs.length < 1) throw new Error("no training pictures — the dataset folder is empty");
  const g = {};
  const uploads = [];
  const extractInputs = {
    name,
    mode: "Full Reference",           // the real encode: max identity
    concept_type: "identity",
    ref_resolution: 1024,
    pool_h: 16, pool_w: 16,           // Compressed-mode dials; inert here
    latent_frames: 16,
    identity: 0,                      // refinement steps — Compressed only
    merge: false, motion_only: false,
    max_tokens: 0,
    subfolder: "",                    // flat: the Loader's dropdown lists it plainly
    description: String(o.description || "").slice(0, 300),
    save: true,                       // the node writes models/refmods/<name>.safetensors
    budget_policy: "truncate",
    // 3.452.1 (Tim: "refmod fails, do i need to install anything?"): two REQUIRED inputs the pack added after the old pin - without
    // them ComfyUI refused every extraction ("Required input is missing"). Defaults as the pack's own (nodes.py @ 54f93eb).
    background_retention: 0.0,        // a subject mask's outside kept at full blur (no mask here - inert)
    multiplier: 1,                    // one copy of each ref
  };
  refs.forEach((f, i) => {
    const id = "img_" + i;
    g[id] = { class_type: "LoadImage", inputs: { image: path.basename(f) } };
    // 0-based dotted autogrow keys — the ref2va export's own serialization
    extractInputs["refs_image.ref_image_" + i] = [id, 0];
    uploads.push({ node: id, input: "image", path: f, kind: "image" });
  });
  g.vae = { class_type: VAE_NODE.class_type,
            inputs: { ...VAE_NODE.inputs } };
  extractInputs.vae = ["vae", 0];
  g.extract = { class_type: "MiniMaxH3RefModExtract", inputs: extractInputs };
  // the PREVIEW tail: decode the stored latent's first frame and save it —
  // the job's one real file (graph_worker requires one) and the user's
  // window into what the mod holds
  g.inspect = { class_type: "MiniMaxH3RefModInspect",
                inputs: { mods: ["extract", 0], index: 0, preview: "stored",
                          strength: 0.5, vae: ["vae", 0],
                          visual_preview: "first_frame" } };
  g.save = { class_type: "SaveImage",
             inputs: { images: ["inspect", 1],
                       filename_prefix: "refmod_" + name } };
  return { graph: g, uploads, name };
}

/* 3.452.1 (Tim: "refmod fails, do i need to install anything?"): the pack moved on since the PIN. The
 * setup installs the pack's CURRENT version - it had added two REQUIRED inputs (background_retention, multiplier), so ComfyUI refused the
 * old pin's graph. Those are sent now; syncToSchema also fits the built graph to the pack ComfyUI actually has (its /object_info) for the
 * next change: the slot group / prefix, combo values (mode, concept_type, the H3 VAE's file name) and any required input the graph lacks
 * (its default, else the first choice). Pure; info = /object_info (or the part of it for these classes).
 *   -> {graph, changes: ["…"]}  (a class ComfyUI does not know -> {graph unchanged, missing: [class]}) */
const specOf = (v) => (Array.isArray(v) ? v : [v, {}]);
function inputsOf(ci) { const I = (ci && ci.input) || {}; return Object.assign({}, I.required || {}, I.optional || {}); }
function choicesOf(spec) { const [t, o] = specOf(spec); if (Array.isArray(t)) return t.map(String); if (o && Array.isArray(o.options)) return o.options.map(String); if (t === "COMBO" && o && Array.isArray(o.values)) return o.values.map(String); return null; }
function defaultOf(spec) { const [t, o] = specOf(spec); if (o && o.default !== undefined) return o.default; const c = choicesOf(spec); if (c && c.length) return c[0]; if (t === "INT" || t === "FLOAT") return (o && o.min) || 0; if (t === "BOOLEAN") return false; if (t === "STRING") return ""; return undefined; }
/** the autogrow image group: [group, prefix, first index] from the class's inputs (pure) */
function slotShape(ci) {
  const I = inputsOf(ci);
  let group = "refs_image";
  // the autogrow group whose template is for pictures (its name or its prefix says image - not the video one)
  for (const [k, v] of Object.entries(I)) { const j = JSON.stringify(v), pf = (/"prefix"\s*:\s*"([^"]+)"/.exec(j) || [])[1] || "";
    if (/AUTOGROW|autogrow|template/i.test(j) && /image/i.test(k + " " + pf) && !/video/i.test(k + " " + pf)) { group = k; break; } }
  const pm = /"prefix"\s*:\s*"([^"]+)"/.exec(JSON.stringify(I[group] || {}));
  return { group, prefix: pm ? pm[1] : "ref_image_" };
}
function syncToSchema(graph, info) {
  const g = JSON.parse(JSON.stringify(graph || {})), changes = [], missing = [];
  for (const [id, node] of Object.entries(g)) {
    const ci = info && info[node.class_type];
    if (!ci) { if (/^MiniMaxH3RefMod/.test(node.class_type)) missing.push(node.class_type); continue; }
    const I = inputsOf(ci), req = ((ci.input || {}).required) || {};
    if (node.class_type === "MiniMaxH3RefModExtract") {
      // the image slots stay 0-based (ComfyUI's Autogrow; the pack's own tests feed ref_image_0) - only a renamed GROUP / prefix is followed
      const sh = slotShape(ci), old = Object.keys(node.inputs).filter((k) => /ref_image_\d+$/.test(k)).sort((a, b) => +a.match(/(\d+)$/)[1] - +b.match(/(\d+)$/)[1]);
      const want = old.map((k, i) => `${sh.group}.${sh.prefix}${i}`);
      if (old.join() !== want.join()) { const vals = old.map((k) => node.inputs[k]); old.forEach((k) => delete node.inputs[k]); want.forEach((k, i) => { node.inputs[k] = vals[i]; }); changes.push(`image slots ${old[0]} … -> ${want[0]} …`); }
    }
    for (const [k, spec] of Object.entries(I)) {
      const ch = choicesOf(spec);
      if (ch && node.inputs[k] !== undefined && !Array.isArray(node.inputs[k]) && !ch.includes(String(node.inputs[k]))) {
        const was = String(node.inputs[k]), lw = was.toLowerCase();
        const pick = (k === "mode" && ch.find((c) => /^(encode|full)$/i.test(c))) || ch.find((c) => c.toLowerCase() === lw) || ch.find((c) => lw.includes(c.toLowerCase()) || c.toLowerCase().includes(lw))
          || (k === "vae_name" && ch.find((c) => /h3|minimax/i.test(c) && /vae/i.test(c))) || (k === "concept_type" && (ch.find((c) => /identity|character|subject/i.test(c)) || ch[0])) || null;
        if (pick && pick !== was) { node.inputs[k] = pick; changes.push(`${node.class_type}.${k}: ${was} -> ${pick}`); }
      }
    }
    for (const [k, spec] of Object.entries(req)) {
      if (node.inputs[k] !== undefined) continue;
      const [t] = specOf(spec); if (typeof t === "string" && /^[A-Z_0-9]+$/.test(t) && !["INT", "FLOAT", "STRING", "BOOLEAN", "COMBO"].includes(t)) continue;   // a link input (IMAGE, VAE …) - the graph wires its own
      const d = defaultOf(spec); if (d === undefined) continue;
      node.inputs[k] = d; changes.push(`${node.class_type}.${k} (new) = ${JSON.stringify(d)}`);
    }
  }
  return { graph: g, changes, missing };
}

/** ComfyUI's /object_info read (10 s) and the graph fitted to it -> {graph, changes, missing, offline}; ComfyUI not answering = the graph as
 *  built (offline: true - the job waits for ComfyUI and reports what it refuses) */
async function syncWithComfy(graph, o) {
  let info = null;
  try { info = await ((o && o.objectInfo) || require("./comfy").objectInfo)(10000); } catch (e) { return { graph, changes: [], missing: [], offline: true }; }
  return Object.assign(syncToSchema(graph, info), { offline: false });
}
/** the words when ComfyUI lacks the pack's nodes */
const PACK_MISSING = "ComfyUI does not have the RefMod nodes (MiniMaxH3RefModExtract) - install the node pack ComfyUI-MiniMaxH3Mod "
  + "(github.com/Luisacaotica/ComfyUI-MiniMaxH3Mod) into ComfyUI's custom_nodes (Settings ▸ ComfyUI ▸ the node packs, or ComfyUI-Manager), then restart ComfyUI";

/** Where a mod lands inside a ComfyUI install (verified: common.py
 *  refmods_dir -> models/refmods, created on first run). */
function modPath(comfyDir, name) {
  return path.join(comfyDir, "models", "refmods", String(name) + ".safetensors");
}

module.exports = { syncWithComfy, PACK_MISSING, syncToSchema, slotShape, PIN, MAX_REFS, MAX_MOD_SLOTS, NONE_SLOT,
                   modName, extractGraph, modPath, modNumber, isOwn, nextModName, autoAdded };
