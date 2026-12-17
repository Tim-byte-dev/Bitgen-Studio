/* bitGen Studio — lib/characterDatasetAuto.js (3.450.0): EVERY PICTURE MADE OF A CHARACTER JOINS ITS DATASET, ITS PROMPT AS THE CAPTION.
 * Tim (17 Dec): "use all the pictures … that are created for that character to add to the dataset, use the prompt as the initial
 * description". A finished 🤳 / 📷 / a video's first photo (lib/characterAlbum.js add) is copied into characters/<name>/dataset/ as
 * made_<time>.<ext> (3.451.3: a video gives one still - addVideo) with a same-name .txt caption - the prompt it was made from (the caption a 🎓 LoRA training starts from - edit it there).
 * Its dataset pictures are its references in later shots (lib/characterSelfie.js refsFor) and its 🎓 training set. On by default; the ☐
 * in the character editor's 🎨 Their model (bitgen/model.json dataset_auto: false) turns it off.
 *   on(name, project) -> bool        add(name, srcPath, prompt, o{project, at}) -> {file, caption} | null (off / no character / not a picture)
 *   caption(prompt) -> the caption (pure: one line, no "Negative:" part, at most 1500 characters) */
"use strict";
const fs = require("fs"), path = require("path");
const PIC = /\.(png|jpe?g|webp)$/i;
function caption(prompt) {
  return String(prompt || "").split(/\n\s*negative\s*:/i)[0].replace(/\s+/g, " ").trim().slice(0, 1500);
}
function on(name, project) {
  try { const CM = require("./characterModel"), m = CM.read(CM.dirOf(name, project).dir); return !(m && m.dataset_auto === false); } catch (e) { return true; }
}
const stamp = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}_${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}${String(d.getSeconds()).padStart(2, "0")}`;
function add(name, srcPath, prompt, o) {
  const x = o || {};
  if (!srcPath || !PIC.test(srcPath) || !fs.existsSync(srcPath)) return null;
  const C = require("./characters"), p = C.readProfile(name, x.project);
  if (!p || !on(p.name, x.project)) return null;
  const dir = C.datasetDir(p.name, x.project); fs.mkdirSync(dir, { recursive: true });
  const at = x.at ? new Date(x.at) : new Date(), ext = path.extname(srcPath).toLowerCase();
  let base = `made_${stamp(at)}${ext}`, n = 2;
  while (fs.existsSync(path.join(dir, base))) base = `made_${stamp(at)}_${n++}${ext}`;
  fs.copyFileSync(srcPath, path.join(dir, base));
  const cap = caption(prompt);
  if (cap) fs.writeFileSync(path.join(dir, base.replace(/\.[^.]+$/, ".txt")), cap, "utf8");
  return { file: base, caption: cap };
}
/** 3.451.3 (Tim: "use all the pictures and/or that are created for that character to add to the dataset"): a VIDEO gives one frame
 *  (at 1 s - the person settled, before the move; the last frame of a very short clip) as made_<time>.png, its caption the prompt marked
 *  as a video still -> {file, caption} | null (off, no character, ffmpeg could not) */
function addVideo(name, videoPath, prompt, o) {
  const x = o || {};
  if (!videoPath || !/\.(mp4|webm|mov|mkv)$/i.test(videoPath) || !fs.existsSync(videoPath)) return null;
  const C = require("./characters"), p = C.readProfile(name, x.project); if (!p || !on(p.name, x.project)) return null;
  let tmp = null;
  try { tmp = (x.extract || require("./sceneRefs").extractFrame)(videoPath, 1.0) || (x.extract || require("./sceneRefs").extractFrame)(videoPath, null); } catch (e) { tmp = null; }
  if (!tmp) return null;
  try { const cap = caption(prompt); return add(p.name, tmp, cap ? cap + " (a still from the video)" : "", x); }
  finally { try { fs.unlinkSync(tmp); } catch (e) { /* gone */ } }
}
module.exports = { on, add, addVideo, caption, PIC };
