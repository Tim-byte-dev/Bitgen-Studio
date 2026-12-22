"use strict";
/* bitGen Studio 3.514.0: a LoRA run trains on the pictures its dataset shows - all of them, only them, as they are now (lib/trainData.js,
 * lib/trainRun.js swapped). Tim (23 Dec): "the qwen2.1 lora looks like it used the reference images for the dataset not the actual dataset". */
const fs = require("fs"), path = require("path"), os = require("os");
const D = require("../lib/trainData"), R = require("../lib/trainRun"), LT = require("../lib/loraTrain"), T = require("../lib/trainSets");
let pass = 0, fail = 0;
const check = (n, c, g) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + "\n   got " + JSON.stringify(g)); } };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "td514-")), ds = path.join(tmp, "ds"), job = path.join(tmp, "job");
const w = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
const H = "_abcdefghijklmnopqrstuv.safetensors";
for (const n of ["a", "b", "c", "a_2"]) { w(path.join(ds, n + ".png"), "pic " + n); w(path.join(ds, n + ".txt"), "cap " + n); }
let r = D.ready(ds, job, "ds:x");
check("a plain dataset is read as it is; the log names the pictures", r.dir === ds && /4 from ds:x/.test(r.notes[0]) && /a\.png/.test(r.notes[0]), r);
for (const n of ["a", "b", "a_2"]) w(path.join(ds, "_latent_cache", n + H), "x");
r = D.ready(ds, job, "x");
check("nothing changed: every encoded picture is kept", fs.readdirSync(path.join(ds, "_latent_cache")).length === 3, r.notes);
w(path.join(ds, "a.png"), "PIC A"); r = D.ready(ds, job, "x");
check("a picture replaced under the same name: only ITS encoded form goes (a, not a_2)", fs.readdirSync(path.join(ds, "_latent_cache")).join() === ["a_2" + H, "b" + H].join() && /1 picture\(s\) are new or changed/.test(r.notes.join()), fs.readdirSync(path.join(ds, "_latent_cache")));
w(path.join(ds, "clothing", "dress.png"), "dress"); r = D.ready(ds, job, "x");
check("pictures in a folder inside the dataset are not trained on, and it is said", r.dir === path.join(job, "dataset_run") && !fs.existsSync(path.join(r.dir, "clothing")) && fs.readdirSync(r.dir).filter((f) => /png|txt/.test(f)).length === 8 && /clothing/.test(r.notes.join()), r);
check("the dataset itself is untouched", fs.existsSync(path.join(ds, "clothing", "dress.png")) && fs.readFileSync(path.join(ds, "a.png"), "utf8") === "PIC A");
fs.rmSync(path.join(ds, "c.png")); r = D.ready(ds, job, "x");
check("a picture taken out is gone from the run too", !fs.existsSync(path.join(r.dir, "c.png")) && fs.existsSync(path.join(r.dir, "a.png")));
r = D.ready(ds, job, "x", ["a.png", "b.png"]);
check("a picture the list does not show (a character's stitched sheet) is not trained on", !fs.existsSync(path.join(r.dir, "a_2.png")) && fs.existsSync(path.join(r.dir, "b.png")) && /a_2\.png/.test(r.notes.join()), r);
const old = { "1.png": "p", "2.png": "q", "3.png": "r" };
check("swapped: other pictures / some added / renamed", R.swapped(old, { "1.png": "x", "2.png": "y", "3.png": "r" }).most && !R.swapped(old, Object.assign({ "4.png": "s" }, old)).most && !R.swapped(old, { "9.png": "p", "8.png": "q", "7.png": "r" }).gone);
const sig = R.sigOf({ model: { arch: "qwen_image_2", name_or_path: "m" }, network: { linear: 32 } }), save = path.join(tmp, "out", "j");
R.prepare(save, sig, { data: old }); w(path.join(save, "j_1.safetensors"), "x");
r = R.prepare(save, sig, { data: Object.assign({ "4.png": "s" }, old) });
check("one picture more: the run carries on, and it is said", r.continued && /1 new, 0 gone/.test(r.notes.join()), r);
r = R.prepare(save, sig, { data: { "1.png": "x", "2.png": "y" } });
check("other pictures: step 0, the old saves moved aside", !r.continued && r.moved && fs.existsSync(path.join(r.moved, "j_1.safetensors")), r);
w(path.join(save, "j_2.safetensors"), "x"); w(path.join(save, ".bitgen-run.json"), JSON.stringify(Object.assign({}, sig, { when: "2026-12-22T00:00:00Z" })));
r = R.prepare(save, sig, { data: old, newer: () => true });
check("a run marked before 3.514.0 whose pictures came later: step 0", !r.continued && !!r.moved, r);
// a job training on another job's own pictures
const A = "t514_a", B = "t514_b";
try {
  LT.save({ name: A }); LT.addImage(A, "p.png", Buffer.from("pic")); LT.save({ name: B, dataset: "job:" + A });
  check("a job can train on another job's own pictures", LT.refOf(B) === "job:" + A && LT.dataset(B).length === 1 && LT.dsDir(B) === LT.dsDir(A), LT.refOf(B));
  LT.remove(A);
  check("that job deleted: its pictures are kept as a dataset the other goes on with", LT.refOf(B) === "ds:" + A && LT.dataset(B).length === 1, LT.refOf(B));
} catch (e) { check("two jobs", false, String(e.stack)); } finally { try { LT.remove(A); } catch { /* */ } try { LT.remove(B); } catch { /* */ } try { fs.rmSync(T.dirOf("ds:" + A), { recursive: true, force: true }); } catch { /* */ } fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`RESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
