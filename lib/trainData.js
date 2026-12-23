// bitGen Studio — lib/trainData.js (3.514.0): A RUN TRAINS ON THE PICTURES YOU SEE IN ITS DATASET - ALL OF THEM, ONLY THEM, AS THEY ARE NOW.
// Tim (23 Dec): "the qwen2.1 lora looks like it used the reference images for the dataset not the actual dataset". Ways that could happen:
//   · ai-toolkit keeps each picture's encoded form in <dataset>/_latent_cache under its NAME and SIZE, not its content: a picture replaced by
//     another of the same name and size was still trained as the old one        -> freshen(): a changed picture's cached form is deleted
//   · it reads every folder INSIDE the dataset too (a character's dataset/clothing), our list and count show the top one only
//                                                                             -> staged(): a folder with only what the list shows
//   · ▶ Start carried a run on from its last save after the pictures were swapped (only the settings were compared)
//                                                                             -> lib/trainRun.js swapped(): most of them other pictures = step 0
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const MEDIA = /\.(png|jpe?g|webp|mp4|mov|webm|mkv)$/i, CACHES = ["_latent_cache", "_clip_vision_cache", "_t_e_cache"], RECORD = ".bitgen-pictures.json";
const stem = (f) => String(f).replace(/\.[^.]+$/, ""), rx = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const ls = (d) => { try { return fs.readdirSync(d); } catch { return []; } };
/** a file's content as a short word (a clip over 64 MB: its size, first and last MB) */
function print(file) {
  const size = fs.statSync(file).size, h = crypto.createHash("md5").update(String(size));
  if (size <= 64 * 1048576) return h.update(fs.readFileSync(file)).digest("hex");
  const fd = fs.openSync(file, "r"), b = Buffer.alloc(1048576);
  try { fs.readSync(fd, b, 0, b.length, 0); h.update(b); fs.readSync(fd, b, 0, b.length, size - b.length); h.update(b); } finally { fs.closeSync(fd); }
  return h.digest("hex");
}
/** {name: word} of a dataset's pictures; an edit model's before pictures as ".before1/<name>" */
function prints(dir) {
  const out = {};
  for (const d of ["", ".before1", ".before2", ".before3"]) for (const f of ls(path.join(dir, d))) if (MEDIA.test(f) && !f.startsWith(".")) { try { out[(d ? d + "/" : "") + f] = print(path.join(dir, d, f)); } catch { /* going */ } }
  return out;
}
/** the cached forms of pictures that are not the ones they were made from, deleted -> how many pictures. now = prints(dir) */
function freshen(dir, now) {
  let old = {}; try { old = JSON.parse(fs.readFileSync(path.join(dir, RECORD), "utf8")) || {}; } catch { old = {}; }
  const hit = new Set();
  for (const k of Object.keys(now)) {
    if (old[k] === now[k]) continue;
    const sub = path.dirname(k), re = new RegExp("^" + rx(stem(path.basename(k))) + "_[A-Za-z0-9_-]{22}\\.safetensors$");
    for (const at of new Set([path.join(dir, sub), dir])) for (const c of CACHES) for (const f of ls(path.join(at, c))) if (re.test(f)) { fs.rmSync(path.join(at, c, f), { force: true }); hit.add(k); }
  }
  fs.writeFileSync(path.join(dir, RECORD), JSON.stringify(now));
  return hit.size;
}
/** folders inside the dataset with pictures in them that the dataset's list does not show */
function hidden(dir) {
  const has = (d, n) => n < 6 && ls(d).some((f) => { if (f.startsWith(".")) return false; const p = path.join(d, f); try { return fs.statSync(p).isDirectory() ? has(p, n + 1) : MEDIA.test(f); } catch { return false; } });
  return ls(dir).filter((f) => !f.startsWith(".") && !CACHES.includes(f)).filter((f) => { try { return fs.statSync(path.join(dir, f)).isDirectory() && has(path.join(dir, f), 0); } catch { return false; } });
}
/** 3.519.0: caption(text) = what the run's own copy of each caption says (your folder's files are not written to)
 *  the folder the run reads: the dataset itself, or (it has such folders) <job>/dataset_run with only its own pictures and captions, linked */
function staged(dir, jobDir, files, caption) {
  const show = files ? new Set(files) : null, extra = show ? ls(dir).filter((f) => MEDIA.test(f) && !f.startsWith(".") && !show.has(f)) : [];
  const inside = hidden(dir).map((f) => f + "/").concat(extra); if (!inside.length && !caption) return { dir, left: [] };
  const to = path.join(jobDir, "dataset_run"); fs.mkdirSync(to, { recursive: true });
  for (const f of ls(to)) if (!CACHES.includes(f) && f !== RECORD) fs.rmSync(path.join(to, f), { recursive: true, force: true });
  for (const f of ls(dir)) {
    if (f.startsWith(".") || extra.includes(f) || !(MEDIA.test(f) || /\.txt$/i.test(f))) continue;
    if (caption && /\.txt$/i.test(f)) continue;                 // (written below - a link would change the original)
    try { fs.linkSync(path.join(dir, f), path.join(to, f)); } catch { fs.copyFileSync(path.join(dir, f), path.join(to, f)); }
  }
  if (caption) for (const f of ls(to)) if (MEDIA.test(f)) { let c = ""; try { c = fs.readFileSync(path.join(dir, stem(f) + ".txt"), "utf8"); } catch { c = ""; } fs.writeFileSync(path.join(to, stem(f) + ".txt"), caption(c)); }
  return { dir: to, left: inside };
}
/** before ▶ Start -> {dir (what ai-toolkit reads), prints, notes} */
function ready(dir, jobDir, label, files, caption) {
  const notes = [], s = staged(dir, jobDir, files, caption), now = prints(s.dir), names = Object.keys(now).filter((k) => !k.includes("/")), n = freshen(s.dir, now);
  notes.push(`the pictures: ${names.length} from ${label} (${dir}) - ${names.slice(0, 6).join(", ")}${names.length > 6 ? ", …" : ""}`);
  if (s.left.length) notes.push(`not trained on: ${s.left.join(", ")} (${s.left.length > 1 ? "they are" : "it is"} not in the dataset's list)`);
  if (n) notes.push(`${n} picture(s) are new or changed since they were last encoded - encoded again`);
  return { dir: s.dir, prints: now, notes };
}
module.exports = { RECORD, prints, freshen, hidden, staged, ready };
