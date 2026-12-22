// bitGen Studio — lib/trainRefs.js (3.507.0): THE PICTURES AN EDIT MODEL STARTS FROM.
// Tim (22 Dec): "for edit models allow user to add reference images to the prompt inputs. I am not certain what goes into an edit lora yet".
// An edit LoRA learns from PAIRS: the "before" picture(s) + the caption as the instruction -> the dataset picture as the result. Without the
// before pictures ai-toolkit's edit models stop ("Missing control images …"). Two places:
//   the DATASET   each picture's before pictures: <dataset>/.before1|2|3/<the same name>.<ext> - ai-toolkit pairs them by file name
//                 (datasets.control_path / control_path_1..3) and never trains on a folder that starts with a dot
//   the PROMPTS   each sample prompt's reference pictures: <job>/refs/<file> -> sample.samples[].ctrl_img / ctrl_img_1..3
// kindOf(entry)  what a model takes, from ai-toolkit's own table -> {sample: 0|1|3, data: 0|1|3, need, first} (pure); need = it cannot train
//                without pairs; first = an image-to-video model: the picture is the clip's first frame
// match(name, files)  a before picture's name -> the dataset picture it belongs to ("cat_before.png" -> cat.jpg) (pure)
"use strict";
const fs = require("fs");
const path = require("path");
const IMG = /\.(png|jpe?g|webp)$/i, SLOTS = 3;
const stem = (f) => String(f).replace(/\.[^.]+$/, "");
const bad = (m, st) => Object.assign(new Error(m), { status: st || 400 });

function kindOf(entry) {
  const x = (entry && entry.extra) || [], has = (k) => x.includes(k);
  const sample = has("sample.multi_ctrl_imgs") ? 3 : has("sample.ctrl_img") ? 1 : 0;
  const data = has("datasets.multi_control_paths") ? 3 : has("datasets.control_path") ? 1 : 0;
  return { sample, data, need: !!data && (entry.group === "instruction" || /\[Edit Training\]/i.test(entry.label || "")), first: !!sample && !data };
}
function match(name, files) {
  const s = stem(path.basename(name)).toLowerCase(), cut = s.replace(/[\s_.-]*(before|input|source|src|ref|reference|control|original|orig|start)?[\s_.-]*\d?$/, "");
  const by = (k) => files.find((f) => stem(f).toLowerCase() === k);
  return by(s) || (cut && cut !== s ? by(cut) : null) || null;
}
const slotDir = (dir, k) => path.join(dir, ".before" + k);
/** a dataset's before pictures -> {<picture's name without its ending>: [file|"", …3]} */
function list(dir) {
  const out = {};
  for (let k = 1; k <= SLOTS; k++) {
    let f = []; try { f = fs.readdirSync(slotDir(dir, k)).filter((x) => IMG.test(x)); } catch { continue; }
    for (const x of f) (out[stem(x)] = out[stem(x)] || ["", "", ""])[k - 1] = x;
  }
  return out;
}
function aside(dir, k, file) {
  const bin = path.join(dir, ".removed"); fs.mkdirSync(bin, { recursive: true });
  fs.renameSync(path.join(slotDir(dir, k), file), path.join(bin, stem(file) + ".before" + k + "-" + Date.now().toString(36) + path.extname(file)));
}
/** one before picture for a dataset picture; slot 0 = the next free one -> its slot */
function set(dir, file, buf, name, slot, max) {
  if (!IMG.test(name || "")) throw bad("a before picture is a png, jpg or webp");
  if (!buf || !buf.length) throw bad("an empty file");
  if (!fs.existsSync(path.join(dir, path.basename(file)))) throw bad("no picture " + file + " in the dataset", 404);
  const now = list(dir)[stem(path.basename(file))] || ["", "", ""], lim = Math.min(max || SLOTS, SLOTS);
  const k = slot >= 1 && slot <= lim ? slot : now.findIndex((x, i) => !x && i < lim) + 1;
  if (!k) throw bad(lim === 1 ? "this model takes one before picture - take the old one off first" : `${lim} before pictures already`, 409);
  if (now[k - 1]) aside(dir, k, now[k - 1]);
  fs.mkdirSync(slotDir(dir, k), { recursive: true });
  fs.writeFileSync(path.join(slotDir(dir, k), stem(path.basename(file)) + path.extname(name).toLowerCase()), buf);
  return k;
}
/** ✕ off (into .removed/); the later ones move up, so there is no gap */
function unset(dir, file, slot) {
  const s = stem(path.basename(file)), now = list(dir)[s]; if (!now || !now[slot - 1]) return false;
  aside(dir, slot, now[slot - 1]);
  for (let k = slot; k < SLOTS && now[k]; k++) fs.renameSync(path.join(slotDir(dir, k + 1), now[k]), path.join(slotDir(dir, k), now[k]));
  return true;
}
/** a dataset picture taken out: its before pictures go with it */
function drop(dir, file) { const now = list(dir)[stem(path.basename(file))]; if (now) now.forEach((f, i) => { if (f) { try { aside(dir, i + 1, f); } catch { /* left */ } } }); }
/** the folders a run gets (only those with a picture that is still in the dataset) -> [path] in slot order */
function folders(dir, files) {
  const l = list(dir), stems = (files || []).map(stem), out = [];
  for (let k = 1; k <= SLOTS; k++) if (stems.some((s) => l[s] && l[s][k - 1])) out.push(slotDir(dir, k));
  return out;
}
/** the dataset pictures without a before picture */
function without(dir, files) { const l = list(dir); return (files || []).filter((f) => IMG.test(f) && !(l[stem(f)] && l[stem(f)][0])); }

/* ---- a sample prompt's pictures */
const refsDir = (jobDir) => path.join(jobDir, "refs");
function addRef(jobDir, name, buf) {
  if (!IMG.test(name || "")) throw bad("a reference picture is a png, jpg or webp");
  if (!buf || !buf.length) throw bad("an empty file");
  const d = refsDir(jobDir), b = path.basename(name).replace(/[^A-Za-z0-9._-]+/g, "_").replace(/^\.+/, ""), e = path.extname(b); fs.mkdirSync(d, { recursive: true });
  let f = b; for (let i = 2; fs.existsSync(path.join(d, f)); i++) { if (fs.readFileSync(path.join(d, f)).equals(buf)) return f; f = stem(b) + "_" + i + e; }
  fs.writeFileSync(path.join(d, f), buf);
  return f;
}
const cleanRefs = (r) => (Array.isArray(r) ? r : []).map((x) => path.basename(String(x || ""))).filter((x) => IMG.test(x)).slice(0, SLOTS);
/** the sample list for ai-toolkit, or null = no pictures, the plain prompts do (pure) */
function samples(prompts, refs, kind, pathOf) {
  if (!kind.sample || !prompts.some((_p, i) => (refs[i] || []).length)) return null;
  return prompts.map((prompt, i) => {
    const r = (refs[i] || []).slice(0, kind.sample).map(pathOf), o = { prompt };
    if (kind.sample === 1) { if (r[0]) o.ctrl_img = r[0]; } else r.forEach((p, k) => { o["ctrl_img_" + (k + 1)] = p; });
    return o;
  });
}
module.exports = { IMG, SLOTS, kindOf, match, list, set, unset, drop, folders, without, slotDir, refsDir, addRef, cleanRefs, samples };
