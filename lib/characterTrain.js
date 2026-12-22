// bitGen Studio — lib/characterTrain.js (3.425.0): 🎓 TRAIN A LoRA FROM A CHARACTER'S PICTURES - its dataset (them) or a thing's
// pictures (its dog, its ute, its kitchen - lib/characterPictures.js), made into a 🎓 LoRA trainer job (lib/loraTrain.js), and the
// finished LoRA put in the character's 🧬 LoRAs by itself.
// Tim (16 Dec): "go with the next idea on the list" - the idea: "🧬 Train a LoRA from these pictures" in the character editor.
//   sources(name, project) -> [{for, item, label, count}]  them (the dataset + its picture) and every pictured thing
//   jobName(name, f, item) / triggerOf(p, f, item)     "char_ann_lee" / "char_ann_lee_rex" · "annlee_woman" / "rex_annlee"
//   make(name, {for, item}, project) -> {job, trigger, images, warn}   the job saved (lib/loraTrain.js save: the default picture preset,
//                  the trigger, sample prompts with it), the pictures copied into its dataset, linked in bitgen/training.json
//   sync(name, project) -> {training [{job, for, item, trigger, state: new | trained, added}], added [...]}   a job whose LoRA is
//                  installed (trained/<job>.safetensors - misc/lora_worker.py installed.json) goes into loras.json once (0.8; a
//                  video preset = videos, else pictures)
// Pure (scripts/test-chartrain425.js): GOOD, slug, jobName, triggerOf, kindOfPreset, samplePrompts.
"use strict";
const fs = require("fs");
const path = require("path");

const GOOD = [15, 30];   // pictures: fewer than 10 is thin, 15 - 30 is the usual range for one person / one thing
const IMG = /\.(png|jpe?g|webp)$/i;
const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });
const slug = (t) => String(t || "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 24);
function jobName(name, f, item) { return ("char_" + slug(name) + (f && f !== "self" ? "_" + slug(item) : "")).slice(0, 60); }
/** a rare word the LoRA learns the subject by: "annlee_woman" (them), "rex_annlee" (a thing) */
function triggerOf(p, f, item) {
  const who = slug((p.bitgen && p.bitgen.speaksAs) || p.name).replace(/_/g, "");
  if (!f || f === "self") { const g = require("./characterPortrait").genderWord(p); return who + "_" + (g === "person" ? (p.type && p.type !== "person" ? slug(p.subtype || p.type) : "person") : g); }
  return slug(item).replace(/_/g, "").slice(0, 16) + "_" + who;
}
/** pictures or videos (the preset's family) */
function kindOfPreset(id) { return /wan|video|hunyuan|ltx/i.test(String(id || "")) ? "video" : "image"; }
function samplePrompts(f, item) {
  if (!f || f === "self") return ["[trigger] portrait, soft window light", "[trigger] full body, standing in a park, daylight", "[trigger] laughing at a cafe table, evening"];
  const it = String(item || "it");
  return [`[trigger], ${it}, clear photo, daylight`, `[trigger], ${it}, from the side, outdoors`];
}

/* ---- the files */
const C = () => require("./characters"), Mind = () => require("./characterMind"), CP = () => require("./characterPictures"), LT = () => require("./loraTrain");
function who(name, project) { const p = C().readProfile(String(name || ""), project); if (!p) throw bad("no character " + name, 404); return { p, dir: Mind().mindDir(p.name, project) }; }
/** them: the dataset's top-level pictures (not its clothing folder) + its picture(s) */
function selfPictures(p, project) {
  const out = []; let d = "";
  try { d = C().datasetDir(p.name, project); for (const f of fs.readdirSync(d)) if (IMG.test(f) && f !== "composite.png" && fs.statSync(path.join(d, f)).isFile()) out.push(path.join(d, f)); } catch (e) { /* none */ }
  for (const f of p.images || []) { const fp = path.join(C().charDir(p.name, project), path.basename(String(f))); if (IMG.test(fp) && fs.existsSync(fp) && !out.some((x) => path.basename(x) === path.basename(fp))) out.push(fp); }
  return out;
}
function thingPictures(dir, f, item) { return CP().list(dir).filter((x) => x.note === f && x.item === item).map((x) => path.join(CP().pdir(dir), path.basename(x.file))).filter((x) => fs.existsSync(x)); }
function sources(name, project) {
  const { p, dir } = who(name, project), out = [{ for: "self", item: "", label: "🧑 " + p.name + " (their dataset)", count: selfPictures(p, project).length }];
  const seen = new Set();
  for (const x of CP().list(dir)) { const k = x.note + "|" + x.item; if (seen.has(k)) continue; seen.add(k); out.push({ for: x.note, item: x.item, label: x.item, count: thingPictures(dir, x.note, x.item).length }); }
  return out;
}
const tfile = (dir) => path.join(dir, "training.json");
function links(dir) { try { return JSON.parse(fs.readFileSync(tfile(dir), "utf8")); } catch (e) { return []; } }
function saveLinks(dir, L) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(tfile(dir), JSON.stringify(L, null, 1)); }
function make(name, o, project) {
  const x = o || {}, { p, dir } = who(name, project), f = x.for && x.for !== "self" ? String(x.for) : "self", item = f === "self" ? "" : String(x.item || "").trim();
  if (f !== "self" && !item) throw bad("which thing - pick it");
  const pics = f === "self" ? selfPictures(p, project) : thingPictures(dir, f, item);
  if (!pics.length) throw bad(f === "self" ? "their dataset has no pictures yet - add some in ✏ ▸ Dataset" : "that thing has no pictures yet - add them with its 📷");
  const job = jobName(p.name, f, item), trigger = triggerOf(p, f, item);
  const had = LT().list().find((j) => j.name === job);
  const s = LT().save(Object.assign({}, had ? had.settings : {}, { name: job, kind: "lora", subject: require("./trainSubjects").ofNote(f), trigger, sample_prompts: samplePrompts(f, item),
    notes: `For ${p.name}${f === "self" ? "" : " - " + item} (the character editor's 🎓). bitGen puts the finished LoRA in their 🧬 LoRAs.` }));
  const ds = path.join(LT().jobDir(job), "dataset"); let have = []; try { have = fs.readdirSync(ds); } catch (e) { have = []; }
  let added = 0;
  for (const fp of pics) { const b = path.basename(fp).replace(/[^A-Za-z0-9._-]+/g, "_"); if (have.includes(b)) continue; LT().addImage(job, b, fs.readFileSync(fp)); added++; }
  const L = links(dir).filter((l) => l.job !== job); L.push({ job, for: f, item, trigger, made: new Date().toISOString().slice(0, 10), added: false }); saveLinks(dir, L);
  const n = pics.length;
  const warn = n < 10 ? `only ${n} picture${n === 1 ? "" : "s"} - ${GOOD[0]} - ${GOOD[1]} varied ones (angles, light, places) train much better` : n > 60 ? `${n} pictures - more than enough; take out near-duplicates` : "";
  return { ok: true, job, trigger, images: n, added, preset: s.preset, warn };
}
/** the trained ones into loras.json (once) */
function sync(name, project) {
  const { dir } = who(name, project), L = links(dir), jobs = LT().list(), added = [];
  const CL = require("./characterLoras");
  for (const l of L) {
    const j = jobs.find((x) => x.name === l.job), run = j && j.run, inst = run && run.installed;
    l.state = !j ? "gone" : inst ? "trained" : (run && run.checkpoints && run.checkpoints.length) ? "training" : "new";
    if (inst && !l.added) {
      const pth = "trained/" + l.job + ".safetensors";
      if (!CL.list(dir).some((e) => e.path === pth)) { try { CL.add(dir, { for: l.for, item: l.item, path: pth, weight: 0.8, kind: kindOfPreset(j.settings && j.settings.preset), trigger: l.trigger }); added.push(pth); } catch (e) { /* the line went */ } }
      l.added = true;
    }
  }
  if (L.length) saveLinks(dir, L);
  return { training: L, added };
}
module.exports = { GOOD, slug, jobName, triggerOf, kindOfPreset, samplePrompts, sources, make, sync, links };
