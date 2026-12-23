// bitGen Studio — lib/loraSaves.js (3.522.0): THE SAVES OF A LoRA RUN - every step it saved, listed; the one that suits is kept.
// Tim (23 Dec): "in lora creator keep lora saves (lora_500) etc. and show list to user, show delete button and save button to each saved
// lora, sometimes a lora is better after 2000 steps than 3000 so allow the user to choose the one that suits them, save it to the last
// saved folder if the save button is pressed, if shift+save button let user choose the folder to save in and filename."
//
//   WHERE     ai-toolkit writes <job>/output/<name>/<name>_000000500.safetensors … and <name>.safetensors at the end. It deletes all but
//             the last N numbered ones after each save (max_step_saves_to_keep - 4 was bitGen's default): lib/loraTrain.js keeps them all
//             now (keep_all). Runs moved aside (🧹 Start fresh, another model …) are in <job>/output/.old/<name>-<time> - listed too.
//   SAMPLES   each save with the pictures the run made at that step (the same step, the nearest in time; none at it = the nearest step's)
//   💾 SAVE   a copy into the last folder a LoRA was saved in (config loratrain.save_dir; the first time ComfyUI's loras/trained) as
//             <name>_<step>.safetensors - a taken name gets " (2)"; Shift+Save sends dest (the Save As dialog's folder + name). Written as
//             .part and renamed, so ComfyUI never sees half a file. In a ComfyUI LoRA folder it gets its Model manager card (the trigger
//             word) and its step's sample as its picture.
//   🗑        that file alone. No numbered or final save left = the optimizer's state goes too (it belongs to them).
// Pure: stepOf(file, name), pickSamples(save, samples, steps), fileName(name, save). Live: list(job), save(job, o), remove(job, o), sampleFile(job, run, f).
"use strict";
const fs = require("fs");
const path = require("path");
const LT = () => require("./loraTrain");
const core = () => require("./core");
const bad = (msg, status, extra) => Object.assign(new Error(msg), { status: status || 400 }, extra || {});
const ST = /\.safetensors$/i, PIC = /\.(png|jpe?g|webp|mp4|webm)$/i;

/** the step in a save's name: riley_000002000.safetensors -> 2000; riley.safetensors (the end of the run) -> null; another file -> undefined */
function stepOf(file, name) {
  if (file === name + ".safetensors") return null;
  const m = file.startsWith(name + "_") && /^(\d{3,12})\.safetensors$/i.exec(file.slice(name.length + 1));
  return m ? +m[1] : undefined;
}
/** the name 💾 gives it */
function fileName(name, s) { return `${name}_${s.step != null ? s.step : "final"}.safetensors`; }
/** a sample's step and which prompt it is: 1766370000__000000250_0.png */
function sampleOf(f) { const m = /_(\d{6,})_(\d+)\.\w+$/.exec(f); return m ? { step: +m[1], n: +m[2] } : null; }
/** the pictures for a save: one a prompt, of its own step (else the nearest step made), made nearest to it in time.
 *  samples [{file, run, step, n, at}] -> {step, pics [samples]} */
function pickSamples(save, samples) {
  if (save.step == null || !samples.length) return { step: null, pics: [] };
  let best = Infinity; for (const s of samples) best = Math.min(best, Math.abs(s.step - save.step));
  // a step on each side as near: the later one
  const st = Math.max(...samples.filter((s) => Math.abs(s.step - save.step) === best).map((s) => s.step)), by = {};
  for (const s of samples) if (s.step === st && (!by[s.n] || Math.abs(s.at - save.at) < Math.abs(by[s.n].at - save.at))) by[s.n] = s;
  return { step: st, pics: Object.keys(by).map((k) => by[k]).sort((a, b) => a.n - b.n) };
}

/** a .safetensors' header: {whole (the file is all there), step} - kept by path + size + time */
const seen = new Map();
function headOf(f, st) {
  const key = f + "|" + st.size + "|" + st.mtimeMs; if (seen.has(key)) return seen.get(key);
  let out = { whole: false, step: null };
  try {
    const fd = fs.openSync(f, "r");
    try {
      const b = Buffer.alloc(8); fs.readSync(fd, b, 0, 8, 0); const n = Number(b.readBigUInt64LE(0));
      if (n > 1 && n < 100 * 1024 * 1024 && n + 8 <= st.size) {
        const h = Buffer.alloc(n); fs.readSync(fd, h, 0, n, 8); const j = JSON.parse(h.toString("utf8"));
        let end = 0; for (const [k, v] of Object.entries(j)) if (k !== "__metadata__" && v && Array.isArray(v.data_offsets)) end = Math.max(end, v.data_offsets[1]);
        out.whole = st.size >= 8 + n + end;
        try { const t = JSON.parse((j.__metadata__ || {}).training_info || "null"); if (t && Number.isFinite(+t.step)) out.step = +t.step; } catch { /* not ai-toolkit's */ }
      }
    } finally { fs.closeSync(fd); }
  } catch { out = { whole: false, step: null }; }
  if (seen.size > 500) seen.clear(); if (out.whole) seen.set(key, out);
  return out;
}
const outDir = (job) => path.join(LT().jobDir(job), "output");
/** the run's folder: "" = the one there now, else a name in output/.old */
function runDir(job, run) {
  const n = LT().cleanName(job), r = String(run || ""); if (!r) return path.join(outDir(n), n);
  if (r !== path.basename(r) || r.startsWith(".") || !r.startsWith(n + "-")) throw bad("no such run");
  return path.join(outDir(n), ".old", r);
}
function savedList(job) { try { const l = JSON.parse(fs.readFileSync(path.join(LT().jobDir(job), "saved.json"), "utf8")); return Array.isArray(l) ? l : []; } catch { return []; } }
function oldRuns(n) { try { return fs.readdirSync(path.join(outDir(n), ".old")).filter((d) => d.startsWith(n + "-")).sort().reverse(); } catch { return []; } }

/** where 💾 puts it: {dir, ready, own} - the last folder, else ComfyUI's loras/trained ("" = none yet: the dialog asks) */
function target() {
  const d = String(((core().getConfig() || {}).loratrain || {}).save_dir || "");
  try { if (d && fs.statSync(d).isDirectory()) return { dir: d, ready: true, own: true }; } catch { /* gone */ }
  const l = LT().lorasDir(); return { dir: l ? path.join(l, "trained") : "", ready: !!l, own: false, gone: d };
}
function list(job) {
  const n = LT().cleanName(job); if (!fs.existsSync(path.join(LT().jobDir(n), "job.json"))) throw bad("no such job", 404);
  const kept = savedList(n).filter((x) => { try { return fs.statSync(x.path).size === x.size; } catch { return false; } });
  const olds = oldRuns(n), all = [];
  // the samples of every run of this job (▶ Start moves the last run's into .old/<name>-samples-<time>)
  for (const [run, dir] of [["", path.join(runDir(n), "samples")], ...olds.map((o) => [o, /-samples-/.test(o) ? path.join(outDir(n), ".old", o) : path.join(outDir(n), ".old", o, "samples")])]) {
    let fl = []; try { fl = fs.readdirSync(dir); } catch { continue; }
    for (const f of fl) { const s = PIC.test(f) && sampleOf(f); if (!s) continue; try { all.push(Object.assign(s, { file: f, run, at: fs.statSync(path.join(dir, f)).mtimeMs })); } catch { /* gone */ } }
  }
  const read = (run) => {
    const dir = runDir(n, run); let fl = []; try { fl = fs.readdirSync(dir); } catch { return null; }
    const saves = [];
    for (const f of fl) {
      const step = ST.test(f) ? stepOf(f, n) : undefined; if (step === undefined) continue;
      let st; try { st = fs.statSync(path.join(dir, f)); } catch { continue; }
      const h = headOf(path.join(dir, f), st), s = { file: f, step: step === null ? h.step : step, final: step === null, size: st.size, at: st.mtimeMs, whole: h.whole };
      saves.push(s);
    }
    if (!saves.length) return null;
    saves.sort((a, b) => (a.final ? 1 : 0) - (b.final ? 1 : 0) || a.step - b.step);
    // an earlier run's saves only take pictures made about when they were (the same step of a later run is another LoRA)
    const t0 = Math.min(...saves.map((s) => s.at)) - 3 * 3600e3, t1 = Math.max(...saves.map((s) => s.at)) + 3 * 3600e3;
    const mine = all.filter((x) => x.at >= t0 && x.at <= t1);
    for (const s of saves) { const p = pickSamples(s, mine); s.sample_step = p.step; s.samples = p.pics.map((x) => ({ file: x.file, run: x.run, n: x.n })); s.saved = kept.filter((k) => k.from === s.file && k.src_size === s.size && Math.abs(k.src_at - s.at) < 2).map((k) => k.path); }
    return { run, saves, size: saves.reduce((a, s) => a + s.size, 0), at: Math.max(...saves.map((s) => s.at)) };
  };
  const now = read("");
  return { name: n, saves: now ? now.saves : [], size: now ? now.size : 0, old: olds.filter((o) => !/-samples-/.test(o)).map(read).filter(Boolean), to: target() };
}
function find(job, o) {
  const n = LT().cleanName(job), f = String((o || {}).file || "");
  if (f !== path.basename(f) || !ST.test(f) || stepOf(f, n) === undefined) throw bad("no such save");
  const p = path.join(runDir(n, (o || {}).run), f); let st; try { st = fs.statSync(p); } catch { throw bad("that save is not there any more", 404); }
  const h = headOf(p, st); return { n, f, p, st, whole: h.whole, step: stepOf(f, n) === null ? h.step : stepOf(f, n), final: stepOf(f, n) === null };
}
function sampleFile(job, run, file) {
  const n = LT().cleanName(job), r = String(run || ""), f = String(file || ""); if (f !== path.basename(f) || !PIC.test(f)) return null;
  const d = runDir(n, r), p = /-samples-/.test(r) ? path.join(d, f) : path.join(d, "samples", f); return fs.existsSync(p) ? p : null;
}
/** ComfyUI's LoRA folders */
function loraRoots() { try { return ((((require("./modelCards").comfyScan().categories || {}).loras) || {}).roots || []).map((r) => (r && (r.dir || r.path)) || r).filter((x) => typeof x === "string"); } catch { return []; } }
function inside(dir, root) { const r = path.relative(path.resolve(root), path.resolve(dir)); return r === "" || (!r.startsWith("..") && !path.isAbsolute(r)); }

/** 💾 o = {file, run, dest (Save As: folder + name), overwrite} -> {path, dir, name, comfy, same} */
async function save(job, o) {
  const s = find(job, o), S = require("./saveAs");
  if (!s.whole) throw bad("this save is still being written - try again in a moment", 409);
  let dir, name;
  if (o.dest) {
    const d = path.resolve(String(o.dest)); dir = path.dirname(d); name = S.safeName(path.basename(d), fileName(s.n, s)); if (!ST.test(name)) name += ".safetensors";
    if (!fs.existsSync(dir)) throw bad("there is no folder " + dir);
  } else {
    const t = target(); if (!t.dir) throw bad("no folder yet - pick one", 409, { need_dir: true });
    dir = t.dir; name = fileName(s.n, s); fs.mkdirSync(dir, { recursive: true });
    const had = savedList(s.n).find((k) => k.from === s.f && k.src_size === s.st.size && Math.abs(k.src_at - s.st.mtimeMs) < 2 && path.dirname(k.path) === dir && (() => { try { return fs.statSync(k.path).size === k.size; } catch { return false; } })());
    if (had) return { path: had.path, dir, name: path.basename(had.path), same: true, comfy: loraRoots().concat(LT().lorasDir() || []).some((r) => inside(dir, r)) };
  }
  let dest = path.join(dir, name);
  if (path.resolve(dest) === path.resolve(s.p)) throw bad("that is the save itself - pick another folder or name");
  if (inside(dir, outDir(s.n))) throw bad("that is the run's own folder - pick another one (what is in there can be taken for one of its saves)");
  if (fs.existsSync(dest) && !o.overwrite) { if (o.dest) throw bad(name + " is already in that folder", 409, { exists: true }); name = S.freeName(dir, name); dest = path.join(dir, name); }
  try { const f = fs.statfsSync(dir); if (f.bavail * f.bsize < s.st.size + 50 * 1048576) throw bad(`not enough room on that drive: the LoRA is ${Math.round(s.st.size / 1048576)} MB`); } catch (e) { if (e.status) throw e; }
  const part = dest + ".part";
  try { await fs.promises.copyFile(s.p, part); fs.renameSync(part, dest); }
  catch (e) { try { fs.unlinkSync(part); } catch { /* none */ } throw bad("the LoRA could not be saved in " + dir + ": " + (e.code === "EACCES" || e.code === "EPERM" || e.code === "EBADF" ? "Windows (or the folder's rights) refused it" + (fs.existsSync(dest) ? " - is it in use? Close ComfyUI, or save under another name" : "") : e.message), 500); }
  const size = fs.statSync(dest).size, c = core().getConfig() || {};
  if (o.dest && (c.loratrain || {}).save_dir !== dir) { c.loratrain = Object.assign({}, c.loratrain || {}, { save_dir: dir }); core().setConfig(c); }
  const rec = savedList(s.n).filter((k) => k.path !== dest); rec.push({ from: s.f, src_size: s.st.size, src_at: s.st.mtimeMs, step: s.step, path: dest, size, when: new Date().toISOString() });
  try { require("./safeWrite").writeText(path.join(LT().jobDir(s.n), "saved.json"), JSON.stringify(rec.slice(-300), null, 1), "the list of saved LoRAs"); } catch { /* the LoRA itself is saved */ }
  const comfy = loraRoots().concat(LT().lorasDir() || []).some((r) => inside(dir, r));
  if (comfy) { try { card(s, dest, o); } catch { /* the LoRA itself is saved */ } try { require("./modelCards").invalidate(); } catch { /* fine */ } }
  return { path: dest, dir, name, comfy, same: false };
}
/** its Model manager card + its step's sample as its picture (as the trainer's own copy gets them - misc/lora_worker.py finish) */
function card(s, dest, o) {
  const L = LT(), set = (L.list().find((j) => j.name === s.n) || {}).settings || {}, pre = L.allPresets().find((p) => p.id === set.preset) || {}, stem = dest.replace(ST, "");
  let old = {}; try { old = (JSON.parse(fs.readFileSync(stem + ".bitgen.json", "utf8")) || {}).user || {}; } catch { old = {}; }
  const user = Object.assign({ title: path.basename(stem), family: pre.family || "", keywords: set.trigger ? [set.trigger] : [], released: new Date().toISOString().slice(0, 10) }, old,
    { description: `Trained in bitGen Studio's LoRA trainer (ai-toolkit) on ${pre.label || "its base model"}: ${s.step != null ? "step " + s.step : "the end of the run"}${set.steps ? " of " + set.steps : ""}${set.trigger ? `, trigger word "${set.trigger}"` : ""}. From ${s.f}.` });
  fs.writeFileSync(stem + ".bitgen.json", JSON.stringify({ v: 1, user }, null, 2));
  const l = list(s.n), row = (o.run ? (l.old.find((r) => r.run === o.run) || {}).saves || [] : l.saves).find((x) => x.file === s.f), p = ((row || {}).samples || []).find((x) => /\.(png|jpe?g|webp)$/i.test(x.file));
  const from = p && sampleFile(s.n, p.run, p.file); if (!from) return;
  for (const e of [".jpeg", ".png", ".webp", ".jpg"]) try { fs.unlinkSync(stem + ".preview" + e); } catch { /* none */ }
  fs.copyFileSync(from, stem + ".preview" + path.extname(from).toLowerCase().replace(".jpg", ".jpeg"));
}
/** 🗑 one save (the copies made with 💾 stay) */
function remove(job, o) {
  const s = find(job, o), dir = path.dirname(s.p);
  if (!s.whole && Date.now() - s.st.mtimeMs < 120000) throw bad("this save is still being written - try again in a moment", 409);
  try { fs.unlinkSync(s.p); } catch (e) { throw bad("it could not be deleted: " + (e.code === "EBUSY" || e.code === "EPERM" || e.code === "EACCES" ? "another program is using it" : e.message), 500); }
  let left = []; try { left = fs.readdirSync(dir).filter((f) => ST.test(f) && stepOf(f, s.n) !== undefined); } catch { left = []; }
  if (!left.length) try { fs.unlinkSync(path.join(dir, "optimizer.pt")); } catch { /* none, or in use */ }   // else the next run took it for a new LoRA's
  return { ok: true, freed: s.st.size, left: left.length };
}
/** before a run goes on with more steps: its last end (<name>.safetensors - written over at the new end) becomes a numbered save -> the name | "" */
function keepFinal(job, steps) {
  const n = LT().cleanName(job), dir = path.join(outDir(n), n), f = path.join(dir, n + ".safetensors"); let st; try { st = fs.statSync(f); } catch { return ""; }
  const h = headOf(f, st); if (!h.whole || h.step == null || !(steps > h.step)) return "";
  const to = `${n}_${String(h.step).padStart(9, "0")}.safetensors`; if (fs.existsSync(path.join(dir, to))) return "";
  fs.renameSync(f, path.join(dir, to)); return to;
}
module.exports = { stepOf, fileName, sampleOf, pickSamples, headOf, target, list, save, remove, sampleFile, keepFinal };
