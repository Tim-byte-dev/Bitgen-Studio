// bitGen Studio — lib/trainSets.js (3.497.0): TRAINING DATASETS ON THEIR OWN, not inside a job.
// Tim (22 Dec): "no job yet + pictures should create a dataset not job. allow user to open and edit saved datasets" + "add a dropdown to
// dataset to choose the llm/vllm to use to autocaption. allow user to stop autocaptioning in progress".
// A dataset is a folder of pictures / clips, each with its caption beside it (picture.png + picture.txt - what ai-toolkit trains on).
// A training job POINTS at one (its settings.dataset = a ref), so one dataset feeds many jobs and outlives them. Refs:
//   ds:<name>      the app's own datasets/<name> (lib/datasets.js's folder - the character-sheet creator's Dataset tab uses it too)
//   char:<name>    a character's dataset (characters/<name>/dataset - its pictures and the 🤳 shots added to it)
//   env:<id>       a 🌍 location's dataset (environments/<location>/dataset - its 🗂 Create dataset)
//   job:<name>     a job's own dataset folder (jobs made before 3.497.0, and the character editor's 🎓 Make the training job)
//   dir:<id>       3.519.0 (Tim: "add folder select to dataset choice in lora creator so i can use a dataset from previously installed ai-toolkit"):
//                  any folder on this PC, used where it is (config loratrain.set_dirs [{id, name, path}] - only folders picked there are readable)
//   aitk:<name>    a dataset of the ai-toolkit bitGen uses (<ai-toolkit>/datasets/<name>) - in the list by itself
// Removing a picture MOVES it (with its caption) into the dataset's .removed/ - never deleted; removing a ds: dataset moves its folder
// into datasets/.removed/. ✨ Auto caption runs one picture at a time with the captioner picked (lib/captionUse.js) and can be ⏹ stopped.
// Pure: parseRef, refOf, captionFor, MEDIA / IMG. Live functions take resolvers (tests give their own). Tests: scripts/test-trainsets497.js.
"use strict";
const fs = require("fs");
const path = require("path");

const MEDIA = /\.(png|jpe?g|webp|mp4|mov|webm|mkv)$/i;
const IMG = /\.(png|jpe?g|webp)$/i;
const KIND_WORD = { ds: "📁", char: "👤", env: "🌍", job: "🎓", dir: "📂", aitk: "🧰" };
const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9 ._-]{0,63}$/;

/** "ds:riley" -> {kind: "ds", id: "riley"} - null when it is not a ref (pure) */
function parseRef(ref) {
  const m = /^(ds|char|env|job|dir|aitk):(.+)$/.exec(String(ref || "").trim());
  if (!m) return null;
  const id = m[2].trim();
  if (!id || /[\\/]|\.\./.test(id)) return null;
  return { kind: m[1], id };
}
const refOf = (kind, id) => kind + ":" + id;
/** a dataset name typed by the user -> its ds: name, or the reason (pure) */
function cleanSetName(n) {
  const s = String(n || "").trim().replace(/\s+/g, " ");
  if (!NAME_RE.test(s)) { const e = new Error("a dataset name: 1-64 letters, digits, spaces, . _ - (starting with a letter or digit)"); e.status = 400; throw e; }
  return s;
}
/** a dataset file name, never outside its folder (pure) */
function safeFile(f) {
  const b = path.basename(String(f || ""));
  if (!b || b.startsWith(".") || b !== String(f || "") || !(MEDIA.test(b) || /\.txt$/i.test(b))) { const e = new Error("not a dataset file"); e.status = 400; throw e; }
  return b;
}
/** the caption a picture gets from the captioner's text: one line, trimmed, the trigger in front when a job asks (pure) */
function captionFor(text, trigger) {
  const c = String(text || "").replace(/\s+/g, " ").trim();
  if (!c) return "";
  const t = String(trigger || "").trim();
  if (!t || new RegExp("(^|[\\s,])" + t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "([\\s,.]|$)", "i").test(c)) return c;
  return `${t}, ${c}`;
}

/* ---------------- where each kind lives (live; tests replace R) */
function core() { return require("./core"); }
const R = {
  dsRoot: () => core().resolvePath("datasets"),
  charDir: (name) => require("./characters").datasetDir(name),
  charList: () => { try { return require("./characters").list().map((p) => p.name); } catch { return []; } },
  envList: () => { try { return require("./envLibrary").locations().map((l) => ({ id: l.id, name: l.name, dir: path.join(l.dir, "dataset") })); } catch { return []; } },
  jobDir: (name) => path.join(require("./loraTrain").jobDir(name), "dataset"),
  jobList: () => { try { return require("./loraTrain").list().filter((j) => j.kind !== "llm" && !(j.settings || {}).dataset).map((j) => j.name); } catch { return []; } },
};
/* 3.519.0: folders picked on this PC, and ai-toolkit's own datasets */
Object.assign(R, {
  folders: () => { try { const l = ((core().getConfig() || {}).loratrain || {}).set_dirs; return Array.isArray(l) ? l.filter((x) => x && x.id && x.path) : []; } catch { return []; } },
  saveFolders: (l) => { const c = core().getConfig() || {}; c.loratrain = Object.assign({}, c.loratrain || {}, { set_dirs: l }); core().setConfig(c); },
  aitkSets: () => { try { return path.join(require("./aitkFind").dirFast(), "datasets"); } catch { return ""; } },
});
const isDir = (d) => { try { return fs.statSync(d).isDirectory(); } catch { return false; } };
/** the folders right inside one that hold pictures / clips (not .hidden ones, nor ai-toolkit's _latent_cache and the like) */
function inside(d) {
  let l = []; try { l = fs.readdirSync(d).filter((f) => !/^[._]/.test(f) && isDir(path.join(d, f))); } catch { l = []; }
  return l.filter((f) => mediaIn(path.join(d, f)).length).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).slice(0, 300).map((f) => path.join(d, f));
}
const samePath = (a, b) => { const n = (x) => { const r = path.resolve(x); return process.platform === "win32" ? r.toLowerCase() : r; }; return n(a) === n(b); };
/** the datasets in a folder that was picked: the folder itself, or the ones in it - an ai-toolkit (its datasets/), a folder of datasets */
function datasetsIn(p) {
  const kit = path.join(p, "datasets"), isKit = fs.existsSync(path.join(p, "run.py")) || fs.existsSync(path.join(p, "toolkit"));
  if (isDir(kit) && (isKit || !mediaIn(p).length)) { const l = inside(kit); if (l.length) return l; }
  if (isKit) { const e = new Error("that ai-toolkit has no pictures in its datasets folder (" + kit + ") - if its datasets are kept somewhere else, pick that folder"); e.status = 400; throw e; }
  if (/^datasets$/i.test(path.basename(p))) { const l = inside(p); if (l.length) return l; }
  if (mediaIn(p).length) return [p];
  const l = inside(p);
  if (!l.length) { const e = new Error("no pictures or clips in " + p + " (png, jpg, webp, mp4, mov, webm, mkv)"); e.status = 400; throw e; }
  return l;
}
/** 📂 a folder on this PC as a dataset (or every dataset in it) -> [ref]; nothing is copied. One already in the list is that one */
function addFolder(p0) {
  const s = String(p0 || "").trim().replace(/^["']+|["']+$/g, "");
  if (!s || !path.isAbsolute(s)) { const e = new Error("pick a folder (its whole path)"); e.status = 400; throw e; }
  const p = path.resolve(s);
  if (!isDir(p)) { const e = new Error("no such folder: " + p); e.status = 404; throw e; }
  const list = R.folders().slice(), refs = []; let made = 0;
  for (const d of datasetsIn(p)) {
    const name = path.basename(d) || d, up = path.dirname(d);
    if (samePath(up, R.dsRoot()) && NAME_RE.test(name)) { refs.push(refOf("ds", name)); continue; }
    if (R.aitkSets() && samePath(up, R.aitkSets()) && parseRef(refOf("aitk", name))) { refs.push(refOf("aitk", name)); continue; }
    const had = list.find((x) => samePath(x.path, d));
    if (had) { refs.push(refOf("dir", had.id)); continue; }
    // the same folder always gets the same id: taken off the list and added again, its jobs find it again
    const id = (name.replace(/[^\p{L}\p{N} ._-]+/gu, "_").replace(/\.{2,}/g, ".").trim().slice(0, 40) || "folder") + "-" + require("crypto").createHash("md5").update(path.resolve(d)).digest("hex").slice(0, 6);
    list.push({ id, name, path: d }); made++; refs.push(refOf("dir", id));
  }
  if (made) R.saveFolders(list);
  return refs;
}
/** the folder of a dataset ref - throws for an unknown one */
function dirOf(ref) {
  const r = parseRef(ref);
  if (!r) { const e = new Error("not a dataset: " + ref); e.status = 400; throw e; }
  if (r.kind === "ds") return path.join(R.dsRoot(), cleanSetName(r.id));
  if (r.kind === "char") return R.charDir(r.id);
  if (r.kind === "job") return R.jobDir(r.id);
  if (r.kind === "dir") { const x = R.folders().find((f) => f.id === r.id); if (!x) { const e = new Error("that folder is not in the dataset list any more - 📂 Folder… adds it again"); e.status = 404; throw e; } return x.path; }
  if (r.kind === "aitk") return path.join(R.aitkSets(), r.id);
  const l = R.envList().find((x) => x.id === r.id);
  if (!l) { const e = new Error("no location " + r.id); e.status = 404; throw e; }
  return l.dir;
}
function mediaIn(d) { try { return fs.readdirSync(d).filter((f) => MEDIA.test(f) && !f.startsWith(".")).sort(); } catch { return []; } }
/** what is in one dataset -> [{file, caption, size, kind: image | video}] */
function files(ref) {
  const d = dirOf(ref), before = require("./trainRefs").list(d);   // 3.507.0: an edit model's before pictures
  return mediaIn(d).filter((f) => !sheet(parseRef(ref), f)).map((f) => {
    let caption = ""; try { caption = fs.readFileSync(path.join(d, f.replace(/\.[^.]+$/, ".txt")), "utf8"); } catch { caption = ""; }
    let size = 0; try { size = fs.statSync(path.join(d, f)).size; } catch { size = 0; }
    return { file: f, caption, size, kind: IMG.test(f) ? "image" : "video", before: (before[f.replace(/\.[^.]+$/, "")] || []).filter(Boolean) };
  });
}
/** 3.514.0: a character's composite.png is its pictures stitched side by side (for the video models) - not a picture to train on */
const sheet = (r, f) => !!r && r.kind === "char" && f === "composite.png";
function countOf(d, r) {
  const m = mediaIn(d).filter((f) => !sheet(r, f));
  let cap = 0;
  for (const f of m) { try { if (fs.readFileSync(path.join(d, f.replace(/\.[^.]+$/, ".txt")), "utf8").trim()) cap++; } catch { /* none */ } }
  return { count: m.length, captioned: cap };
}
/** every dataset there is: the app's own (even empty), then characters', locations' and older jobs' that have pictures */
function sets() {
  const out = [];
  let names = [];
  try { names = fs.readdirSync(R.dsRoot(), { withFileTypes: true }).filter((e) => e.isDirectory() && NAME_RE.test(e.name)).map((e) => e.name).sort((a, b) => a.localeCompare(b)); } catch { names = []; }
  for (const n of names) out.push(Object.assign({ ref: refOf("ds", n), kind: "ds", name: n, label: KIND_WORD.ds + " " + n }, countOf(path.join(R.dsRoot(), n))));
  // 3.519.0: the ai-toolkit's own, then the folders picked (one that is away - an unplugged drive - stays, and says so)
  for (const d of R.aitkSets() ? inside(R.aitkSets()) : []) { const n = path.basename(d); if (parseRef(refOf("aitk", n))) out.push(Object.assign({ ref: refOf("aitk", n), kind: "aitk", name: n, label: KIND_WORD.aitk + " " + n + " (ai-toolkit)", path: d }, countOf(d))); }
  for (const x of R.folders()) { const twin = R.folders().some((y) => y !== x && y.name === x.name); out.push(Object.assign({ ref: refOf("dir", x.id), kind: "dir", name: x.name, label: KIND_WORD.dir + " " + x.name + (twin ? " - " + path.basename(path.dirname(x.path)) : "") + (isDir(x.path) ? "" : " (the folder is not there now)"), path: x.path }, countOf(x.path))); }
  for (const n of R.charList()) { let d; try { d = R.charDir(n); } catch { continue; } const c = countOf(d, { kind: "char" }); if (c.count) out.push(Object.assign({ ref: refOf("char", n), kind: "char", name: n, label: KIND_WORD.char + " " + n + " (character)" }, c)); }
  for (const l of R.envList()) { const c = countOf(l.dir); if (c.count) out.push(Object.assign({ ref: refOf("env", l.id), kind: "env", name: l.name, label: KIND_WORD.env + " " + l.name + " (location)" }, c)); }
  for (const n of R.jobList()) { const c = countOf(R.jobDir(n)); if (c.count) out.push(Object.assign({ ref: refOf("job", n), kind: "job", name: n, label: KIND_WORD.job + " " + n + " (a job's own pictures)" }, c)); }
  return out;
}
/** ＋ a new dataset of the app's own -> its ref (an existing name is simply opened) */
function create(name) {
  const n = cleanSetName(name);
  fs.mkdirSync(path.join(R.dsRoot(), n), { recursive: true });
  return refOf("ds", n);
}
/** 🗑 a dataset of the app's own: its folder moved into datasets/.removed/ (characters' / locations' / jobs' are not removed here) */
function drop(ref) {
  const r = parseRef(ref);
  if (r && r.kind === "dir") { const l = R.folders(); if (!l.some((x) => x.id === r.id)) return false; R.saveFolders(l.filter((x) => x.id !== r.id)); return true; }   // 3.519.0: off the list - the folder itself is not touched
  if (!r || r.kind !== "ds") { const e = new Error("only a dataset of the trainer's own can be removed here (a character's / location's belongs to it)"); e.status = 400; throw e; }
  const d = dirOf(ref);
  if (!fs.existsSync(d)) return false;
  const bin = path.join(R.dsRoot(), ".removed");
  fs.mkdirSync(bin, { recursive: true });
  fs.renameSync(d, path.join(bin, r.id + "-" + new Date().toISOString().replace(/[:.]/g, "-")));
  return true;
}
/** 3.500.0 (Tim: "rename dataset"): ✏ a dataset of the app's own gets a new name - its folder moved (pictures, captions, .removed and all)
 *  -> its new ref. A name already taken is refused (a change of case only is allowed); not while ✨ captioning runs on it. The jobs that
 *  train on it are pointed at the new name by the caller (lib/loraTrain.js retarget). */
function rename(ref, name) {
  const r = parseRef(ref);
  if (!r || r.kind !== "ds") { const e = new Error("only a dataset of the trainer's own can be renamed here (a character's / location's is named by it)"); e.status = 400; throw e; }
  const n = cleanSetName(name), from = dirOf(ref), to = path.join(R.dsRoot(), n);
  if (!fs.existsSync(from)) { const e = new Error("no dataset called " + r.id); e.status = 404; throw e; }
  if (n === r.id) return refOf("ds", n);
  if (CAP.busy && CAP.ref === ref) { const e = new Error("✨ captioning is running on it - ⏹ Stop first"); e.status = 409; throw e; }
  let taken = []; try { taken = fs.readdirSync(R.dsRoot()).filter((x) => x.toLowerCase() === n.toLowerCase() && x !== r.id); } catch { taken = []; }
  if (taken.length) { const e = new Error("there is already a dataset called " + taken[0]); e.status = 409; throw e; }
  const tmp = path.join(R.dsRoot(), ".rename-" + Date.now());   // a change of case only works on Windows' file system through a step aside
  fs.renameSync(from, tmp); fs.renameSync(tmp, to);
  return refOf("ds", n);
}
/** a picture / clip in (a name already there gets _2, _3 …) -> the stored name */
function add(ref, fileName, buf) {
  if (!buf || !buf.length) { const e = new Error("an empty file"); e.status = 400; throw e; }
  const d = dirOf(ref);
  fs.mkdirSync(d, { recursive: true });
  let b = String(path.basename(String(fileName || "image.png"))).replace(/[^A-Za-z0-9._-]+/g, "_").replace(/^\.+/, "");
  if (!MEDIA.test(b)) { const e = new Error("pictures (png, jpg, webp) or clips (mp4, mov, webm, mkv) only"); e.status = 400; throw e; }
  const stem = b.replace(/\.[^.]+$/, ""), ext = path.extname(b);
  for (let i = 2; fs.existsSync(path.join(d, b)); i++) b = `${stem}_${i}${ext}`;
  fs.writeFileSync(path.join(d, b), buf);
  return b;
}
function setCaption(ref, file, text) {
  const d = dirOf(ref), f = safeFile(file);
  if (!MEDIA.test(f) || !fs.existsSync(path.join(d, f))) { const e = new Error("no such picture: " + f); e.status = 404; throw e; }
  require("./safeWrite").writeText(path.join(d, f.replace(/\.[^.]+$/, ".txt")), String(text || "").replace(/\r?\n+/g, " ").trim().slice(0, 4000), "the caption of " + f);   // 3.503.0
  return true;
}
/** ✕ a picture out: moved (with its caption) into the dataset's .removed/ */
function remove(ref, file) {
  const d = dirOf(ref), f = safeFile(file);
  if (!MEDIA.test(f)) { const e = new Error("not a picture"); e.status = 400; throw e; }
  const bin = path.join(d, ".removed");
  fs.mkdirSync(bin, { recursive: true });
  require("./trainRefs").drop(d, f);   // 3.507.0
  for (const x of [f, f.replace(/\.[^.]+$/, ".txt")]) { try { if (fs.existsSync(path.join(d, x))) fs.renameSync(path.join(d, x), path.join(bin, x)); } catch { /* left */ } }
  return true;
}
/** the full path of one file (the route sends it) - null when it is not there */
function filePath(ref, file) { const p = path.join(dirOf(ref), safeFile(file)); return fs.existsSync(p) ? p : null; }

/* ---------------- ✨ auto caption (one at a time, stoppable) */
const PROMPT = "Write a training caption for this picture in one plain sentence: the subject, what they wear / hold, the pose, the setting, the light and the style. No preamble.";
const CAP = { busy: false, stop: false, done: 0, total: 0, error: "", ref: "", use: "", label: "", current: "", stopped: false, started: 0, ended: 0, failed: 0 };
/** o = {overwrite, use (lib/captionUse.js id), trigger, prompt, max_tokens} -> the state; describe(file, o) is injectable (tests) */
function autoCaption(ref, o, describe) {
  if (CAP.busy) { const e = new Error("captioning is already running (" + CAP.done + " / " + CAP.total + ") - ⏹ Stop it first"); e.status = 409; throw e; }
  const x = o || {};
  const d = dirOf(ref);
  const todo = files(ref).filter((f) => f.kind === "image" && (x.overwrite || !f.caption.trim()));   // clips are captioned by hand
  const U = require("./captionUse");
  const use = String(x.use || "");
  Object.assign(CAP, { started: Date.now(), ended: 0, failed: 0, busy: true, stop: false, stopped: false, done: 0, total: todo.length, error: "", ref, set: ((sets().find((t) => t.ref === ref) || {}).name) || "", use, label: U.labelOf(use), current: "" });
  const run = describe || ((file, opts) => U.describeWith(core(), use, file, opts));
  (async () => {
    for (const im of todo) {
      if (CAP.stop) { CAP.stopped = true; break; }
      CAP.current = im.file;
      try {
        const mt = /\.png$/i.test(im.file) ? "image/png" : /\.webp$/i.test(im.file) ? "image/webp" : "image/jpeg";
        const text = await run({ path: path.join(d, im.file), mimetype: mt }, { prompt: x.prompt || PROMPT, max_tokens: x.max_tokens || 160 });
        const c = captionFor(text, x.trigger);
        if (c) setCaption(ref, im.file, c);
      } catch (e) { CAP.failed++; CAP.error = String((e && e.message) || e); if (e && e.fatal) break; }   // 3.511.0: a model that will not load is not loaded again for each picture
      CAP.done++;
    }
    CAP.busy = false; CAP.current = ""; CAP.ended = Date.now();
  })();
  return state();
}
/** ⏹ stop after the picture being described now */
function stopCaption() { if (CAP.busy) CAP.stop = true; return state(); }
function state() { return Object.assign({}, CAP); }

module.exports = { addFolder, datasetsIn, MEDIA, IMG, PROMPT, R, parseRef, refOf, cleanSetName, safeFile, captionFor, dirOf, files, sets, create, drop, rename, add, setCaption, remove, filePath,
  autoCaption, stopCaption, state };
