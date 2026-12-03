"use strict";
/**
 * motion3d.js — 🎬 3D → VIDEO (3.158.0): a rough 3D render becomes a real-looking MiniMax H3 video.
 *
 * Tim asked whether an H3 "3D to video" ComfyUI workflow was worth adding (amao2001/ganloss-latent-space,
 * workflow/2026-12-02-h3_r2v_3d_to_video.json) - "do both". The idea, rebuilt on bitGen's own pieces (the file is not
 * shipped - its repository has no licence): a grey-box render (simple shapes, a stand-in figure, the camera move - from
 * the image editor's 3D layer, a Blender layer, Unreal) is <Video 1>; the character picture is <Picture 1>; the prompt
 * tells H3 to take only the LAYOUT, the MOVEMENT, the TIMING and the CAMERA PATH from the video (attribute_transfer)
 * and everything you see - people, materials, light, the room - from the picture and the words. H3 makes the sound.
 *
 * It is an ENGINE of the character-swap dialog ("3D → Video (H3)", lib/rippleSwap ENGINES): the same windows /
 * segments / takes, a mode "swap" job through misc/swap_worker.py and the swap style's graph, with
 *   - the prompt below (not the swap template),
 *   - no Character Swap LoRA (it is trained to keep the video's own look),
 *   - keep_audio false: the clip goes in without sound and H3's own audio stays on the take,
 *   - selflift (⚙, optional): facok/comfyui-SelfLift's SelfLiftH3Sampler in place of SamplerCustomAdvanced (the
 *     early steps at half size, finished at full size - scripts/swap_graph.selflift) when ComfyUI has it.
 *   promptFor(text, sound)  the structured prompt (subject_definitions / retention_analysis / summary / soundscape);
 *                           a text that is already one (names <Video 1> + attribute_transfer) goes as it is
 *   jobParams(o)            lib/swap.jobParams + the above; summary(p)
 *   write(deps, input)      ✎ Write prompt for this engine: the vision model describes the character and a frame of
 *                           the 3D clip (what is where and what moves), the LLM writes the structured prompt
 *                           (scripts/test-m3dv315800.js - no model needed)
 */
const swap = require("./swap");
const SP = require("./swapPrompt");

const ENGINE = "h3_3d";
const MAX_LEN = swap.MAX_TEXT;
const DEFAULT_SOUND = "Natural sound of the scene - the movements, contacts and the room. No music, no dialogue.";

const SUBJECT = "<Subject 1> is the character in <Picture 1>. Preserve their face, hair, body build, outfit, colours and accessories in every frame.\n"
  + "<Video 1> is a rough 3D layout render - simple grey shapes, a stand-in figure and the camera move. It gives WHERE things are, HOW they move, WHEN, and the continuous camera path - not how anything looks.";
const RETENTION = "<Subject 1> from <Picture 1> - fully_preserved: identity, hair, outfit and proportions. Generate their gestures, steps and expression from the description.\n"
  + "<Video 1> - attribute_transfer: use its layout, the paths and timing of everything that moves, the stand-in figure's placement and movement, and its uninterrupted camera path. Every grey shape and the stand-in figure are proxies: generate real materials, surfaces, skin, cloth, lighting, contact shadows and the surroundings from the written description.";

/** A text that is already a whole 3D → video prompt (✎ Write prompt's, or the user's own). */
function isFullPrompt(s) {
  const t = SP.fixTags(s);
  return /<Video 1>/.test(t) && /attribute_transfer/i.test(t);
}

/** The prompt: the user's words are the scene (summary + detailed description); sound = the soundscape line. */
function promptFor(text, sound) {
  const t = SP.fixTags(String(text == null ? "" : text).replace(/\r/g, "").trim());
  if (t && isFullPrompt(t)) return t.slice(0, 4000);
  const scene = t || "A photorealistic live-action version of the 3D layout in one continuous take, with natural light and real materials.";
  const snd = String(sound || "").trim() || DEFAULT_SOUND;
  return ["subject_definitions:", SUBJECT, "", "summary:", "[reference generation] " + scene.slice(0, MAX_LEN), "",
    "retention_analysis:", RETENTION, "", "overall_soundscape:", snd.slice(0, 400), "", "non_diegetic_music:", "N/A"].join("\n");
}

/** 3.159.0: which style a 3D → Video segment renders with - the prompt bar's swap style, else the Singularity one
 *  (mmh3_3d_singularity), else lib/swap's choice (mmh3_chr_swap / the built-in graph). -> {style, workflow, note} */
const STYLE_NAME = "mmh3_3d_singularity";
function resolveStyle(list, wantId, base) {
  const all = Array.isArray(list) ? list : [];
  const want = wantId ? all.find((st) => st.id === String(wantId)) : null;
  if (want && swap.isSwapStyle(want, base)) return swap.resolveStyle(all, wantId, base);
  const sg = all.find((st) => st.name === STYLE_NAME && swap.isSwapStyle(st, base));
  if (sg) return { style: sg, workflow: swap.styleWorkflow(sg, base), note: `style "${sg.name}"` };
  return swap.resolveStyle(all, wantId, base);
}

/** The swap job + the 3D → video differences, or {error}. o = lib/swap.jobParams's input + {sound, selflift}. */
function jobParams(o) {
  const x = o || {};
  if (x.vr) return { error: "3D → Video renders flat video - turn VR off" };
  const p = swap.jobParams(Object.assign({}, x, { text: "" }));
  if (p.error) return { error: p.error.replace("a character swap needs a reference VIDEO", "3D → Video needs the 3D render as a VIDEO").replace("a reference PICTURE of the new character", "a PICTURE of the character (the look)") };
  return Object.assign(p, {
    prompt: promptFor(x.text, x.sound), user_text: String(x.text || "").trim().slice(0, MAX_LEN),
    motion3d: true, swap_lora: false, keep_audio: false, selflift: x.selflift === true,
  });
}

function summary(p) {
  const w = p.dur ? `${p.start}s + ${p.dur}s` : (p.start ? `from ${p.start}s` : "from the start");
  return `3D → Video: ${require("path").basename(p.video)} (${w}) as the layout / motion / camera, ${require("path").basename(p.image)} as the look`
    + (p.video_style_name ? `, style ${p.video_style_name}` : "") + (p.quality ? `, quality ${p.quality}` : "")
    + (p.selflift ? ", SelfLift sampler when ComfyUI has it" : "") + `, short side ${p.short_side}, up to ${p.ceiling} frames; H3 makes the sound`;
}

/* ---- ✎ Write prompt (the dialog's button with this engine) ---- */
const LAYOUT_Q = "This is one frame of a rough 3D LAYOUT render (grey or flat-coloured shapes, maybe a simple stand-in human figure). "
  + "Say what each shape most likely stands for in a real scene (a table, dominoes, a car, a wall, a person ...), where things are "
  + "in the frame, and where the camera is (height, angle). Then one short line on what kind of place it could be. Plain sentences, "
  + "no preamble, at most 90 words.";

function messages(o) {
  const x = o || {};
  const sys = ["You write prompts for MiniMax H3 reference-to-video that turn a rough 3D layout render (<Video 1>) into a "
    + "photorealistic shot with the character in <Picture 1>. Write EXACTLY these sections, in this order, each heading on its own line: "
    + "subject_definitions: / summary: / retention_analysis: / detailed_description: / overall_soundscape: / non_diegetic_music:.",
  "subject_definitions names <Subject 1> = the character in <Picture 1> and says <Video 1> gives the layout, movement, timing and camera path. "
    + "summary starts with \"[reference generation]\" and tells the shot in 2-4 sentences. retention_analysis has two lines: <Subject 1> from "
    + "<Picture 1> - fully_preserved: ... and <Video 1> - attribute_transfer: ... (layout, motion paths, timing, camera path; the grey shapes "
    + "and the stand-in figure are proxies - real materials, light and surroundings come from the words). detailed_description: the place, "
    + "light, materials and each real object the shapes stand for, concrete and visual. overall_soundscape: the sounds in sync with the action. "
    + "non_diegetic_music: N/A unless the user asks for music.",
  "Answer with the prompt ONLY: no heading, no quotes, no explanation, no code fence."].join("\n\n");
  const lines = ["Write the 3D → video prompt.", "", "THE CHARACTER (<Picture 1>):",
    x.character || "(the picture could not be described - call them \"the character in <Picture 1>\" and do not invent their looks)",
    "", "THE 3D LAYOUT (<Video 1>, one frame):", x.layout || "(no frame description - keep to the user's words for the place)"];
  const w = String(x.wishes || "").trim();
  if (w) lines.push("", isFullPrompt(w) ? "THE USER'S PREVIOUS PROMPT (rewrite it with the descriptions above; keep every wish):" : "THE USER'S OWN WISHES (the scene, the action, the sound - fold them in):", w.slice(0, MAX_LEN));
  return [{ role: "system", content: sys }, { role: "user", content: lines.join("\n") }];
}

function clean(reply) {
  let t = String(reply == null ? "" : reply).replace(/\r/g, "");
  t = t.replace(/<think>[\s\S]*?<\/think>/gi, "").replace(/^[\s\S]*<\/think>/i, "");
  const fence = t.match(/```[a-z]*\s*\n?([\s\S]*?)```/i);
  if (fence && isFullPrompt(fence[1])) t = fence[1];
  t = SP.fixTags(t.replace(/```[a-z]*/gi, "").trim()).replace(/^(here(?:'s| is)[^\n:]*:)\s*/i, "").replace(/\n{3,}/g, "\n\n").trim();
  return isFullPrompt(t) && /<Picture 1>/.test(t) ? t.slice(0, 4000) : "";
}

/** The descriptions folded into the fixed prompt (no LLM / an unusable answer). */
function compose(o) {
  const x = o || {};
  const c = String(x.character || "").trim().replace(/\s+/g, " ");
  const l = String(x.layout || "").trim().replace(/\s+/g, " ");
  const w = String(x.wishes || "").trim();
  const scene = [w && !isFullPrompt(w) ? w : "", l ? "The 3D layout shows: " + l : "", c ? "The character: " + c : ""].filter(Boolean).join(" ");
  return promptFor(scene, "");
}

/** deps = {describe(files) -> [texts], complete(opts) -> {ok, text, error}}; input = {picture, frame, wishes, llm_file}. */
async function write(deps, input) {
  const d = deps || {}, x = input || {}, notes = [];
  let character = "", layout = "";
  const files = [Object.assign({ prompt: SP.CHARACTER_Q, max_tokens: 450, originalname: "the character" }, x.picture || {})];
  if (x.frame) files.push(Object.assign({ prompt: LAYOUT_Q, max_tokens: 220, originalname: "a frame of the 3D render" }, x.frame));
  try {
    const out = await d.describe(files);
    character = String((out || [])[0] || "").trim(); if (/^\(the vision model returned nothing/i.test(character)) character = "";
    layout = x.frame ? String((out || [])[1] || "").trim() : "";
    if (!character) notes.push("the vision model said nothing about the picture");
  } catch (e) { notes.push("the pictures were not described - " + String((e && e.message) || e)); }
  const msgs = messages({ character, layout, wishes: x.wishes });
  let r; try { r = await d.complete({ messages: msgs, temperature: 0.5, max_tokens: 900, llm_file: x.llm_file }); } catch (e) { r = { ok: false, error: String((e && e.message) || e) }; }
  let prompt = r && r.ok ? clean(r.text) : "", fallback = false;
  if (!prompt) { fallback = true; prompt = compose({ character, layout, wishes: x.wishes }); notes.push(r && r.ok ? "the LLM's answer was not a 3D → video prompt - composed one from the descriptions" : "the LLM did not answer - " + String((r && r.error) || "no reply") + " - composed the prompt from the descriptions"); }
  if (!character && !layout && !(r && r.ok)) { const e = new Error("could not write the prompt: " + notes.join("; ")); e.status = 502; throw e; }
  return { prompt, fallback, character, layout, described: !!character, framed: !!layout, notes, messages: msgs };
}

module.exports = { STYLE_NAME, resolveStyle, ENGINE, DEFAULT_SOUND, SUBJECT, RETENTION, LAYOUT_Q, isFullPrompt, promptFor, jobParams, summary, messages, clean, compose, write };
