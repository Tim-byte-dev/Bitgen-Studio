// bitGen Studio — lib/characterModel.js (3.426.0): 🎨 A CHARACTER'S OWN MODEL - the picture style (the family of models), the checkpoint
// and the video style that worked best for them, kept with the character so nobody has to remember it.
// Tim (16 Dec, verbatim): "can we add a checkpoint and style(to choose the right family of models) to the character as well so we don't
// have to remember which one worked best for the model?"
//   bitgen/model.json {image_style, image_model, video_style, note}   blank = the prompt docker's / Basic Settings' (as before)
//   clean(o) (pure)                     the four fields, trimmed; a model path without "..", "\" -> "/"
//   choose(m, kind, has) (pure)          -> {style_id, model, note}  what a shot of theirs uses: their style when it still exists (has(id)),
//                                         their checkpoint (pictures only); a style that is gone is left out and the note says so
//   read(dir) / save(dir, o)            the file
//   forRequest(name, kind, project)    -> choose() against the styles there are now (lib/styles.js)
//   fit(m)                              -> {family, ok, why}  does their checkpoint fit their picture style's family (lib/modelFit.js +
//                                         lib/famFilter.js) - the editor warns; a render leaves a checkpoint that does not fit out (as it
//                                         does for Basic Settings' - routes/index.js /api/genimage)
// Used by routes/index.js: /api/genimage (b.character - 🤳 📷, the portrait) takes their style + checkpoint (over the prompt docker's
// style, Basic Settings' checkpoint and the 🧩 model manager's pick); /api/generate (f.character - 🎥 📹) takes their video style.
// lib/characterPortrait.js plan: their picture style first. Pure parts: scripts/test-charmodel426.js.
"use strict";
const fs = require("fs");
const path = require("path");

// 3.430.0 (Tim, 17 Dec, verbatim): "add cfg and steps to the character editor as well. put a checkbox in the character to use character model
// settings if checked use character model settings if not use prompt docker style and if overide is checked use overide settings" ->
// + use (the ☑, on by default), image_cfg / image_steps, video_cfg / video_steps (blank = the style's own). Who decides a render:
// Basic Settings' ☑ Override style (or the 🧩 model manager's Override) > the character's ☑ Use their model settings > the prompt docker's style.
const FIELDS = ["use", "image_style", "image_model", "image_cfg", "image_steps", "video_style", "video_cfg", "video_steps", "note", "dataset_auto",   // 3.450.0: + dataset_auto
  "char_lora", "char_lora_weight", "char_lora_trigger", "char_lora_no_refs"];   // 3.498.0: 👤 their character LoRA (lib/characterLoraFace.js)
const str = (v, n) => String(v == null ? "" : v).replace(/[\r\n]+/g, " ").trim().slice(0, n);
/** a number in [lo, hi] (rounded to `dp` places) or "" (blank = the style's own) - pure */
function num(v, lo, hi, dp) { if (v === "" || v == null) return ""; const n = Number(v); if (!isFinite(n)) return ""; const k = Math.pow(10, dp || 0); return Math.min(hi, Math.max(lo, Math.round(n * k) / k)); }
function clean(o) {
  const x = o || {}, m = str(x.image_model, 300).replace(/\\/g, "/").replace(/^\/+/, "");
  return { use: x.use !== false && x.use !== "false" && x.use !== 0, image_style: str(x.image_style, 120), image_model: m.includes("..") ? "" : m,
    image_cfg: num(x.image_cfg, 0, 30, 2), image_steps: num(x.image_steps, 1, 200, 0), video_style: str(x.video_style, 120),
    video_cfg: num(x.video_cfg, 0, 30, 2), video_steps: num(x.video_steps, 1, 200, 0), note: str(x.note, 300),
    dataset_auto: x.dataset_auto !== false && x.dataset_auto !== "false" && x.dataset_auto !== 0,   // 3.450.0: its new pictures into its dataset
    // 3.498.0 (Tim: "add a character lora input to character editor-models/loras, if a lora is chosen then there will be no need to use
    // reference pictures for the character face or body"): the LoRA of the PERSON (ComfyUI's loras folder), its weight, its trigger word,
    // and whether it replaces the face / body pictures (on by default) - lib/characterLoraFace.js decides per shot
    char_lora: (() => { const l = str(x.char_lora, 300).replace(/\\/g, "/").replace(/^\/+/, ""); return l.includes("..") || (l && !/\.(safetensors|ckpt|pt|bin)$/i.test(l)) ? "" : l; })(),
    char_lora_weight: num(x.char_lora_weight, -4, 4, 2) === "" ? 0.9 : num(x.char_lora_weight, -4, 4, 2),
    char_lora_trigger: str(x.char_lora_trigger, 120),
    char_lora_no_refs: x.char_lora_no_refs !== false && x.char_lora_no_refs !== "false" && x.char_lora_no_refs !== 0 };
}
function choose(m, kind, has) {
  const c = clean(m), k = kind === "video" ? "video" : "image", id = k === "video" ? c.video_style : c.image_style, out = { style_id: "", model: "", cfg: "", steps: "", note: "", use: c.use };
  if (!c.use) return Object.assign(out, { note: "" });   // 3.430.0: ☐ Use their model settings - the prompt docker's style, as for anyone
  const ok = (s) => { try { return !!has(s, k); } catch (e) { return false; } };
  const notes = [];
  if (id) { if (ok(id)) { out.style_id = id; notes.push(`their ${k === "video" ? "video" : "picture"} style`); } else notes.push(`their ${k} style "${id}" is gone - the prompt docker's is used`); }
  if (k === "image" && c.image_model) { out.model = c.image_model; notes.push("their checkpoint " + c.image_model); }
  const cf = k === "video" ? c.video_cfg : c.image_cfg, sp = k === "video" ? c.video_steps : c.image_steps;   // 3.430.0
  if (cf !== "") { out.cfg = cf; notes.push("CFG " + cf); }
  if (sp !== "") { out.steps = sp; notes.push(sp + " steps"); }
  out.note = notes.length ? "🎨 " + notes.join(", ") : "";
  return out;
}
const file = (dir) => path.join(dir, "model.json");
function read(dir) { try { return clean(JSON.parse(fs.readFileSync(file(dir), "utf8"))); } catch (e) { return clean({}); } }
function save(dir, o) { const c = clean(Object.assign(read(dir), o || {})); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file(dir), JSON.stringify(c, null, 1)); return c; }

const ST = () => require("./styles"), CORE = () => require("./core");
function styleOf(id, kind) {
  if (!id) return null;
  try { const k = kind === "video" ? "video" : "image", s = ST().read(CORE().STYLES_DIR, k).find((x) => x && x.id === String(id)); return s && !s.chain && !s.swap ? s : null; } catch (e) { return null; }
}
/** the styles their 🎨 can pick: {image: [{id, name, family}], video: [...]} (not a ControlNet chain / character-swap style) */
function styleLists() {
  const out = { image: [], video: [] };
  for (const k of ["image", "video"]) {
    let L = []; try { L = ST().read(CORE().STYLES_DIR, k); } catch (e) { L = []; }
    for (const s of L) { if (!s || !s.id || s.chain || s.swap) continue; let fam = ""; try { fam = require("./famFilter").rule(s, k).labels.join(" / "); } catch (e) { fam = ""; } out[k].push({ id: s.id, name: s.name || s.id, family: fam, remote: String(s.runs_on || "local") !== "local" }); }
  }
  return out;
}
function dirOf(name, project) {
  const p = require("./characters").readProfile(String(name || ""), project);
  if (!p) throw Object.assign(new Error("no character " + name), { status: 404 });
  return { p, dir: require("./characterMind").mindDir(p.name, project) };
}
function forRequest(name, kind, project) {
  const { dir } = dirOf(name, project);
  return choose(read(dir), kind, (id, k) => !!styleOf(id, k));
}
function fit(m) {
  const c = clean(m), st = c.image_style ? styleOf(c.image_style, "image") : null;
  let family = "";
  try { const FF = require("./famFilter"); family = FF.rule(st, "image").labels.join(" / "); } catch (e) { family = ""; }
  if (!c.image_model) return { family, ok: true, why: "" };
  if (!st) return { family, ok: true, why: "" };
  try { const MF = require("./modelFit"), r = MF.fit(st, c.image_model); return { family, ok: !!r.ok, why: r.ok ? "" : MF.note(st, r, c.image_model) }; } catch (e) { return { family, ok: true, why: "" }; }
}
/* 3.465.0: which style a shot of theirs really renders with - the page decides from it whether to send the reference pictures (it used the
 * prompt docker's: a character on qwen2_1 shot while the docker was on Krea 2 had its pictures left out before they were sent). The same rule
 * as routes/index.js /api/genimage: Override on = their style only when ☐ Use model (theirModel - lib/characterOverride.js); off = their style
 * when they have one; else the prompt docker's.
 *   styleWins(cm, ovr, theirModel) (pure)   -> their style id or "" (= the prompt docker's)
 *   effective(name, kind, dockId, ovr)       -> {style_id, theirs}   (GET /api/characters/model/effective - routes/characterModel.js) */
function styleWins(cm, ovr, theirModel) { const id = String((cm && cm.style_id) || ""); return ovr ? (theirModel ? id : "") : id; }
function effective(name, kind, dockId, ovr, project) {
  let cm = null; try { cm = forRequest(name, kind, project); } catch (e) { cm = null; }
  let theirModel = !ovr; try { theirModel = require("./characterOverride").now(!!ovr, kind).theirModel; } catch (e) { theirModel = !ovr; }
  const id = styleWins(cm, !!ovr, theirModel);
  return { style_id: id || String(dockId || ""), theirs: !!id };
}
module.exports = { FIELDS, num, clean, choose, read, save, styleOf, styleLists, dirOf, forRequest, fit, styleWins, effective };
