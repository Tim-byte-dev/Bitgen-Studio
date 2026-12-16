#!/usr/bin/env node
/* bitGen Studio — 3.425.0 unit tests: 🎓 TRAIN A LoRA FROM A CHARACTER'S PICTURES. Tim (16 Dec): "go with the next idea on the list" -
 * "🧬 Train a LoRA from these pictures" in the character editor.
 * lib/characterTrain.js (pure; sources, make -> a real 🎓 LoRA trainer job with the pictures; sync -> a finished one into 🧬 LoRAs),
 * routes/characterLoras.js (train, the GET with training + sources), static/charmind.js (the 🎓 section). */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const T = require(path.join(ROOT, "lib", "characterTrain.js"));
const LT = require(path.join(ROOT, "lib", "loraTrain.js"));
const CL = require(path.join(ROOT, "lib", "characterLoras.js"));
const CP = require(path.join(ROOT, "lib", "characterPictures.js"));
const M = require(path.join(ROOT, "lib", "characterMind.js"));
const Ch = require(path.join(ROOT, "lib", "characters.js"));
const NAME = "Train425 Ann Lee";

// ---------- pure ----------
check("jobName: char_<name>, + _<thing>", T.jobName("Ann Lee") === "char_ann_lee" && T.jobName("Ann Lee", "assets.info", "my dog Rex") === "char_ann_lee_my_dog_rex");
check("triggerOf: a rare word - annlee_woman (them; what they are called), rex_annlee (a thing)", T.triggerOf({ name: "Ann Lee", pronouns: "she" }) === "annlee_woman" && T.triggerOf({ name: "Robert", pronouns: "he", bitgen: { speaksAs: "Bob" } }) === "bob_man"
  && T.triggerOf({ name: "Ann Lee" }, "assets.info", "Rex") === "rex_annlee" && T.triggerOf({ name: "Spot", type: "animal", subtype: "dog" }) === "spot_dog");
check("kindOfPreset: a video model's LoRA = videos, the rest pictures", T.kindOfPreset("wan21_14b") === "video" && T.kindOfPreset("zimage_turbo") === "image" && T.kindOfPreset("flux_dev") === "image");
check("samplePrompts: with [trigger] - a person's / a thing's", T.samplePrompts()[0] === "[trigger] portrait, soft window light" && /^\[trigger\], Rex, clear photo/.test(T.samplePrompts("assets.info", "Rex")[0]));
check("GOOD: 15 - 30 pictures", T.GOOD.join() === "15,30");

(async () => {
  const made = [];
  try {
    Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person", pronouns: "she" }));
    const dd = Ch.datasetDir(NAME); fs.mkdirSync(path.join(dd, "clothing"), { recursive: true });
    const png = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
    for (let i = 1; i <= 12; i++) fs.writeFileSync(path.join(dd, `ann_${String(i).padStart(2, "0")}.png`), png);
    fs.writeFileSync(path.join(dd, "clothing", "coat.png"), png);
    const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
    const tmpP = path.join(dir, "rex.png"); fs.writeFileSync(tmpP, png);
    CP.add(dir, "assets.info", "Rex", tmpP, "rex.png"); CP.add(dir, "assets.info", "Rex", tmpP, "rex2.png");
    const src = T.sources(NAME);
    check("sources: them (12 dataset pictures - not the clothing folder) and Rex (2 pictures)", src.length === 2 && src[0].for === "self" && src[0].count === 12 && src[1].item === "Rex" && src[1].count === 2, src);
    const r = T.make(NAME, { for: "self" }); made.push(r.job);
    const job = LT.list().find((j) => j.name === r.job);
    check("make (them): a 🎓 LoRA trainer job - its name, the trigger, sample prompts, the 12 pictures in its dataset; a warning under 15? (12 = no: < 10 warns)",
      r.job === "char_train425_ann_lee" && r.trigger === "train425annlee_woman" && r.images === 12 && !r.warn && job && job.settings.trigger === "train425annlee_woman" && job.images === 12 && /\[trigger\] portrait/.test(job.settings.sample_prompts[0]) && /For Train425 Ann Lee/.test(job.settings.notes), [r, job && job.settings]);
    const r2 = T.make(NAME, { for: "self" });
    check("…made again: the same job, no picture twice", r2.job === r.job && r2.added === 0 && LT.list().find((j) => j.name === r.job).images === 12);
    const rx = T.make(NAME, { for: "assets.info", item: "Rex" }); made.push(rx.job);
    check("make (Rex): his 2 pictures, trigger rex_<them>, and the thin-dataset warning", rx.images === 2 && rx.trigger === "rex_train425annlee" && /only 2 pictures - 15 - 30 varied ones/.test(rx.warn), rx);
    let e1 = null; try { T.make(NAME, { for: "assets.info", item: "Ute" }); } catch (e) { e1 = e; }
    check("…a thing with no pictures: 400 (add them with its 📷)", e1 && e1.status === 400 && /📷/.test(e1.message));
    let s = T.sync(NAME);
    check("sync before training: both linked, state new, nothing added", s.training.length === 2 && s.training.every((t) => t.state === "new") && s.added.length === 0 && CL.list(dir).length === 0, s);
    // the trainer finished (misc/lora_worker.py writes installed.json and the run's checkpoint)
    const jd = LT.jobDir(r.job); fs.mkdirSync(path.join(jd, "output", r.job), { recursive: true }); fs.writeFileSync(path.join(jd, "output", r.job, r.job + ".safetensors"), "x");
    fs.writeFileSync(path.join(jd, "installed.json"), JSON.stringify({ file: "/x/loras/trained/" + r.job + ".safetensors" }));
    s = T.sync(NAME);
    const e = CL.list(dir)[0];
    check("sync after training: her LoRA put in 🧬 LoRAs by itself (trained/<job>.safetensors, 0.8, pictures, her trigger) - once", s.added.length === 1 && e.for === "self" && e.path === "trained/char_train425_ann_lee.safetensors" && e.weight === 0.8 && e.kind === "image" && e.trigger === "train425annlee_woman"
      && s.training.find((t) => t.job === r.job).state === "trained" && T.sync(NAME).added.length === 0 && CL.list(dir).length === 1, [s, e]);
    // ---------- the routes ----------
    const H = {}; require(path.join(ROOT, "routes", "characterLoras.js")).mount({ get: (p, ...f) => { H["GET " + p] = f[f.length - 1]; }, post: (p, ...f) => { H["POST " + p] = f[f.length - 1]; } });
    const call = (k, req) => new Promise((res) => H[k](req, { status(c) { this.c = c; return this; }, json(j) { res(Object.assign({ code: this.c || 200 }, j)); } }));
    const g = await call("GET /api/characters/loras", { query: { name: NAME } });
    check("GET: + training (the two jobs and their state) + sources", g.training.length === 2 && g.sources.length === 2 && g.loras.length === 1, g);
    const t1 = await call("POST /api/characters/loras/train", { body: { name: NAME, for: "assets.info", item: "Rex" } });
    const t0 = await call("POST /api/characters/loras/train", { body: { name: "Train425 Nobody" } });
    check("POST train: the job; an unknown character 404", t1.ok && t1.job === "char_train425_ann_lee_rex" && t0.code === 404, [t1, t0.code]);
    const CJ = rd("static", "charmind.js");
    check("the editor: 🎓 Train a LoRA from their pictures - from (them / a thing, with its count), Make the training job, the trainer opened on it, the jobs' state",
      /🎓 Train a LoRA from their pictures/.test(CJ) && /class="mltrainfrom"/.test(CJ) && /🎓 Make the training job/.test(CJ) && /LTd\.show\(true\); await LTd\.load\(\); await LTd\.select\(r\.job\)/.test(CJ) && /trained: "✓ trained - in the list above"/.test(CJ));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  for (const j of made) { try { LT.remove(j); } catch (e) { /* gone */ } }
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
