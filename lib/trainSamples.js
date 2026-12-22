// bitGen Studio — lib/trainSamples.js (3.507.0): A TRAINING RUN'S SAMPLES IN THE GALLERY.
// Tim (22 Dec): "add preview images or videos generated in the lora or checkpoint training to the gallery".
// ai-toolkit writes them to <job>/output/<name>/samples ("<time>__<step>_<n>.jpg", clips .mp4 / .webp). Each is copied once into the outputs
// folder of the project the job lives in as lora_<name>_step<step>_<n> - deleting it there leaves the run's own alone, and it does not come
// back (<samples>/.gallery.json keeps what was copied).
//   galleryName(name, file)  (pure)      sync(jobDir, name) -> [names copied]      watch(job)  every 5 s while the job runs, once more at its end
"use strict";
const fs = require("fs");
const path = require("path");
const MEDIA = /\.(png|jpe?g|webp|mp4|webm)$/i;

function galleryName(name, file) {
  const m = /_(\d{6,})_(\d+)\.(\w+)$/.exec(file), ext = path.extname(file).toLowerCase();
  return m ? `lora_${name}_step${String(+m[1]).padStart(5, "0")}_${+m[2] + 1}${ext}` : `lora_${name}_${file.replace(/[^A-Za-z0-9._-]+/g, "_")}`;
}
function sync(jobDir, name) {
  const from = path.join(jobDir, "output", name, "samples"), list = path.join(from, ".gallery.json"), out = [];
  let files = []; try { files = fs.readdirSync(from).filter((f) => MEDIA.test(f) && !f.startsWith(".")).sort(); } catch { return out; }
  let had = new Set(); try { had = new Set(JSON.parse(fs.readFileSync(list, "utf8"))); } catch { had = new Set(); }
  const todo = files.filter((f) => !had.has(f)); if (!todo.length) return out;
  const to = path.join(jobDir, "..", "..", "output"); fs.mkdirSync(to, { recursive: true });   // projects/<p>/lora/<job> -> projects/<p>/output
  for (const f of todo) {
    let n = galleryName(name, f); const e = path.extname(n);
    for (let i = 2; fs.existsSync(path.join(to, n)); i++) n = galleryName(name, f).slice(0, -e.length) + "_run" + i + e;   // the same step of an earlier run
    try { fs.copyFileSync(path.join(from, f), path.join(to, n)); const st = fs.statSync(path.join(from, f)); fs.utimesSync(path.join(to, n), st.atime, st.mtime); had.add(f); out.push(n); } catch { /* the next look */ }
  }
  try { fs.writeFileSync(list, JSON.stringify([...had])); } catch { /* the next look */ }
  return out;
}
/** 3.508.0 (Tim: "when a new job starts in the lora creator, clear the sample images from the previous job"): a new run starts with no samples -
 *  the last run's go to the Gallery (if they are not there yet), then into <job>/output/.old/<name>-samples-<time> -> how many */
function clear(jobDir, name) {
  const dir = path.join(jobDir, "output", name, "samples");
  let n = 0; try { n = fs.readdirSync(dir).filter((f) => MEDIA.test(f)).length; } catch { return 0; }
  if (!n) return 0;
  sync(jobDir, name);
  const bin = path.join(jobDir, "output", ".old"); fs.mkdirSync(bin, { recursive: true });
  let to = path.join(bin, name + "-samples-" + new Date().toISOString().replace(/[:.]/g, "-")); while (fs.existsSync(to)) to += "_";
  fs.renameSync(dir, to);
  return n;
}
function watch(job, say) {
  const L = (job && job.params && job.params.lora) || null; if (!L || job.params.mode !== "lora_train") return;
  const go = () => { try { const n = sync(L.job_dir, L.name); if (n.length) { job.gallery = (job.gallery || 0) + n.length; if (say) say(`[lora] 🖼 ${n.length} sample${n.length > 1 ? "s" : ""} in the Gallery: ${n.join(", ")}`); } } catch { /* never the run's problem */ } };
  const t = setInterval(go, 5000); if (t.unref) t.unref();
  if (job.child) job.child.on("exit", () => { clearInterval(t); go(); });
}
module.exports = { galleryName, sync, clear, watch };
