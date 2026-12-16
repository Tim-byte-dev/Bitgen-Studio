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

const FIELDS = ["image_style", "image_model", "video_style", "note"];
const str = (v, n) => String(v == null ? "" : v).replace(/[\r\n]+/g, " ").trim().slice(0, n);
function clean(o) {
  const x = o || {}, m = str(x.image_model, 300).replace(/\\/g, "/").replace(/^\/+/, "");
  return { image_style: str(x.image_style, 120), image_model: m.includes("..") ? "" : m, video_style: str(x.video_style, 120), note: str(x.note, 300) };
}
function choose(m, kind, has) {
  const c = clean(m), k = kind === "video" ? "video" : "image", id = k === "video" ? c.video_style : c.image_style, out = { style_id: "", model: "", note: "" };
  const ok = (s) => { try { return !!has(s, k); } catch (e) { return false; } };
  const notes = [];
  if (id) { if (ok(id)) { out.style_id = id; notes.push(`their ${k === "video" ? "video" : "picture"} style`); } else notes.push(`their ${k} style "${id}" is gone - the prompt docker's is used`); }
  if (k === "image" && c.image_model) { out.model = c.image_model; notes.push("their checkpoint " + c.image_model); }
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
module.exports = { FIELDS, clean, choose, read, save, styleOf, styleLists, dirOf, forRequest, fit };
