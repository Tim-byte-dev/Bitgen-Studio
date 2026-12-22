#!/usr/bin/env node
/* bitGen Studio 3.500.0 - ✏ rename a dataset (Tim, 22 Dec: "rename dataset"). lib/trainSets.js rename + lib/loraTrain.js retarget, in a temp
 * folder: the folder moves with its pictures, captions and .removed; only the trainer's own (ds:) datasets; a taken name refused, a change
 * of case allowed; not while ✨ captioning runs on it; the jobs that trained on it follow. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const T = require(path.join(ROOT, "lib", "trainSets.js"));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ts500-")), ds = path.join(tmp, "datasets");
const R0 = Object.assign({}, T.R);
const err = (f) => { try { f(); return null; } catch (e) { return e; } };
try {
  Object.assign(T.R, { dsRoot: () => ds, charDir: (n) => path.join(tmp, "chars", n), charList: () => [], envList: () => [], jobList: () => [], jobDir: (n) => path.join(tmp, "jobs", n) });
  const ref = T.create("Riley faces");
  T.add(ref, "a.png", Buffer.from("png")); T.setCaption(ref, "a.png", "riley smiling"); T.add(ref, "b.png", Buffer.from("png")); T.remove(ref, "b.png");
  const nr = T.rename(ref, "Riley close-ups");
  check("✏ a dataset of the trainer's own: its folder moved - pictures, captions and its .removed with it -> the new ref",
    nr === "ds:Riley close-ups" && !fs.existsSync(path.join(ds, "Riley faces")) && fs.existsSync(path.join(ds, "Riley close-ups", "a.png")) && fs.readFileSync(path.join(ds, "Riley close-ups", "a.txt"), "utf8").includes("riley smiling")
      && fs.existsSync(path.join(ds, "Riley close-ups", ".removed")) && T.sets().some((x) => x.ref === nr && x.count === 1), T.sets());
  T.create("Beach");
  const e1 = err(() => T.rename(nr, "beach"));
  check("a name already taken (any case) is refused", e1 && e1.status === 409 && /already a dataset called Beach/.test(e1.message), e1 && e1.message);
  const cr = T.rename("ds:Beach", "BEACH");
  check("…a change of case only is allowed (a step aside - Windows' file system)", cr === "ds:BEACH" && fs.readdirSync(ds).includes("BEACH") && !fs.readdirSync(ds).includes("Beach"), fs.readdirSync(ds));
  check("a character's / location's / job's dataset is not renamed here; a bad name / a missing dataset refused",
    err(() => T.rename("char:Riley", "x")).status === 400 && err(() => T.rename("env:loc1", "x")).status === 400 && err(() => T.rename(nr, "../up")).status === 400 && err(() => T.rename("ds:Nope", "Fine")).status === 404);
  const src = fs.readFileSync(path.join(ROOT, "lib", "trainSets.js"), "utf8");
  check("not while ✨ captioning runs on it (⏹ Stop first)", /CAP\.busy && CAP\.ref === ref/.test(src) && /⏹ Stop first/.test(src));
  // the jobs follow
  const LT = require(path.join(ROOT, "lib", "loraTrain.js")), core = require(path.join(ROOT, "lib", "core.js"));
  const pd0 = core.projDir, gp0 = core.getProject;
  core.projDir = () => tmp; core.getProject = () => "P500";
  try {
    for (const [n, d] of [["j1", "ds:Riley close-ups"], ["j2", "ds:BEACH"], ["j3", ""]]) { fs.mkdirSync(path.join(tmp, "lora", n), { recursive: true }); fs.writeFileSync(path.join(tmp, "lora", n, "job.json"), JSON.stringify({ name: n, dataset: d })); }
    const moved = LT.retarget("ds:Riley close-ups", "ds:Riley 2");
    const rd = (n) => JSON.parse(fs.readFileSync(path.join(tmp, "lora", n, "job.json"), "utf8")).dataset;
    check("retarget: the jobs that trained on it train on the new name; the others untouched", moved.join() === "j1" && rd("j1") === "ds:Riley 2" && rd("j2") === "ds:BEACH" && rd("j3") === "", { moved, j1: rd("j1") });
  } finally { core.projDir = pd0; core.getProject = gp0; }
  const RT = fs.readFileSync(path.join(ROOT, "routes", "trainSets.js"), "utf8"), UI = fs.readFileSync(path.join(ROOT, "static", "loratrain.js"), "utf8");
  check("POST /api/trainsets/rename (the jobs follow) and ✏ beside 🗑 in the Dataset tab (only for the trainer's own, asked in the app's own box)",
    /app\.post\("\/api\/trainsets\/rename"/.test(RT) && /retarget\(b\.ref, ref\)/.test(RT) && /id="ltSetRen"/.test(UI) && /H3Ask\.text\("✏ Rename the dataset"/.test(UI) && /\$\("ltSetRen"\)\.disabled = !\(S\.ref && \/\^ds:\/\.test\(S\.ref\)\)/.test(UI));
} catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
Object.assign(T.R, R0);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
