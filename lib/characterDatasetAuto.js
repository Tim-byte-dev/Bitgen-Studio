/* bitGen Studio — lib/characterDatasetAuto.js (3.450.0): EVERY PICTURE MADE OF A CHARACTER JOINS ITS DATASET, ITS PROMPT AS THE CAPTION.
 * Tim (17 Dec): "use all the pictures … that are created for that character to add to the dataset, use the prompt as the initial
 * description". A finished 🤳 / 📷 / a video's first photo (lib/characterAlbum.js add) is copied into characters/<name>/dataset/ as
 * made_<time>.<ext> with a same-name .txt caption - the prompt it was made from (the caption a 🎓 LoRA training starts from - edit it there).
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
module.exports = { on, add, caption, PIC };
