#!/usr/bin/env node
/* bitGen Studio 3.507.0 - "add preview images or videos generated in the lora or checkpoint training to the gallery. for edit models allow user
 * to add reference images to the prompt inputs" (Tim). lib/trainRefs.js + lib/loraTrain.js on the real model table: what each model takes,
 * the pairs on disk, the YAML (read back with PyYAML) and ▶ Start's words; lib/trainSamples.js: the samples in the project's outputs, once. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), { spawnSync } = require("child_process");
const ROOT = path.join(__dirname, ".."), L = (f) => require(path.join(ROOT, "lib", f));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const T = fs.mkdtempSync(path.join(os.tmpdir(), "el507-"));
const yaml = (t) => { const r = spawnSync("python3", ["-c", "import sys,yaml,json;print(json.dumps(yaml.safe_load(sys.stdin)))"], { input: t, encoding: "utf8" }); return r.status === 0 ? JSON.parse(r.stdout).config.process[0] : { error: r.stderr }; };
(async () => {
  const TR = L("trainRefs.js"), TS = L("trainSamples.js"), LT = L("loraTrain.js"), core = L("core.js"), AF = L("aitkFind.js");
  const keep = { projDir: core.projDir, getProject: core.getProject, makeJob: core.makeJob, find: AF.find };
  try {
    core.projDir = () => path.join(T, "proj"); core.getProject = () => "P507";
    const P = LT.allPresets(), by = (a) => P.find((p) => p.aitk === a && !p.full).refs;
    check("from ai-toolkit's table: Qwen Edit 2511 needs pairs (3 pictures), Kontext one, Klein takes them, Wan I2V starts from one, Z-Image none",
      by("qwen_image_edit_plus:2511").need && by("qwen_image_edit_plus:2511").sample === 3 && by("flux_kontext").sample === 1 && by("flux_kontext").need && !by("flux2_klein_9b").need && by("flux2_klein_9b").data === 3 && by("wan22_14b_i2v").first && !P.find((p) => p.id === "zimage_turbo").refs.sample && by("moss_image:base_edit").need, [by("flux_kontext"), by("wan22_14b_i2v")]);
    check("before pictures find their picture by name", TR.match("C:/x/Cat_before.PNG", ["dog.jpg", "cat.jpg"]) === "cat.jpg" && TR.match("cat.webp", ["cat.jpg"]) === "cat.jpg" && TR.match("cat_input2.png", ["cat.jpg"]) === "cat.jpg" && TR.match("bird.png", ["cat.jpg"]) === null && TR.match("ref.png", ["cat.jpg"]) === null);
    const id = P.find((p) => p.aitk === "qwen_image_edit_plus:2511").id;
    LT.save({ name: "ed", preset: id, trigger: "", sample_prompts: ["make it night", "", "make it snow"], sample_refs: [["a.png"], ["lost.png"], []] });
    const d = LT.jobDir("ed"), ds = path.join(d, "dataset"); for (const f of ["cat.jpg", "dog.jpg"]) { fs.writeFileSync(path.join(ds, f), "r"); fs.writeFileSync(path.join(ds, f.replace("jpg", "txt")), "make it night"); }
    const js = JSON.parse(fs.readFileSync(path.join(d, "job.json"), "utf8")); check("an empty prompt goes with its pictures - the others keep theirs", js.sample_prompts.join() === "make it night,make it snow" && JSON.stringify(js.sample_refs) === '[["a.png"],[]]', js);
    AF.find = () => ({ ready: true, state: "ready", dir: T, python: "python3" }); core.makeJob = (p) => ({ id: "j", params: p, log: [] }); 
    const err = () => { try { LT.start("ed"); return ""; } catch (e) { return e.message; } };
    check("▶ Start without pairs says what an edit model needs and which pictures lack it", /learns from pairs, and 2 of 2/.test(err()) && /cat\.jpg/.test(err()), err());
    TR.set(ds, "cat.jpg", Buffer.from("b1"), "x.PNG", 0, 3); TR.set(ds, "cat.jpg", Buffer.from("b2"), "y.jpg", 0, 3); TR.set(ds, "dog.jpg", Buffer.from("b3"), "z.webp", 0, 3);
    check("…then which sample prompt has no picture", /sample prompt 1 needs a picture/.test(err()), err());
    const S = L("trainSets.js"), fl = S.files("job:ed"); check("the dataset lists them; they are not training pictures", fl.length === 2 && fl[0].before.length === 2 && fl[1].before.join() === "dog.webp", fl);
    const a = TR.addRef(d, "/some/where/a.png", Buffer.from("A")), a2 = TR.addRef(d, "/else/a.png", Buffer.from("B")), a3 = TR.addRef(d, "/x/a.png", Buffer.from("A"));
    check("a prompt's pictures are kept with the job (the same picture once)", a === "a.png" && a2 === "a_2.png" && a3 === "a.png");
    LT.save({ name: "ed", preset: id, sample_prompts: ["make it night", "make it snow"], sample_refs: [["a.png", "a_2.png"], ["a.png"]] });
    const y = yaml(LT.yamlFor("ed").yaml), x = y.datasets && y.datasets[0], q = y.sample && y.sample.samples;
    check("the YAML: control_path_1 / _2 and samples with ctrl_img_1 …, every file there", x && x.control_path_1.endsWith("/.before1") && x.control_path_2.endsWith("/.before2") && !x.control_path_3 && q && q.length === 2 && q[0].prompt === "make it night" && fs.existsSync(q[0].ctrl_img_2) && q[1].ctrl_img_1.endsWith("/refs/a.png") && !y.sample.prompts, y.error || [x, q]);
    check("▶ Start goes now", err() === "" || !/edit model/.test(err()), err());
    LT.save({ name: "ed", preset: P.find((p) => p.aitk === "flux_kontext").id, sample_prompts: ["make it night"], sample_refs: [["a.png", "a_2.png"]] });
    const k = yaml(LT.yamlFor("ed").yaml); check("Kontext: control_path and one ctrl_img", k.datasets[0].control_path.endsWith("/.before1") && !k.datasets[0].control_path_1 && k.sample.samples[0].ctrl_img.endsWith("a.png") && !k.sample.samples[0].ctrl_img_2, k);
    LT.save({ name: "ed", preset: "zimage_turbo", sample_prompts: ["a cat"], sample_refs: [["a.png"]] });
    const z = yaml(LT.yamlFor("ed").yaml); check("a model that takes none: the YAML as before", z.sample.prompts.join() === "a cat" && !z.sample.samples && !z.datasets[0].control_path, z.sample);
    LT.save({ name: "ed", preset: id, sample_prompts: ["make it night"], sample_refs: [["a.png"]] });
    const zf = path.join(T, "e.zip"); fs.writeFileSync(zf, LT.exportZip("ed").data); const ls = spawnSync("python3", ["-c", "import sys,zipfile;print('\\n'.join(zipfile.ZipFile(sys.argv[1]).namelist()))", zf], { encoding: "utf8" }).stdout;
    check("⤓ Export takes the pairs and the prompt's pictures along", /ed\/before1\/cat\.png/.test(ls) && /ed\/before2\/cat\.jpg/.test(ls) && /ed\/refs\/a\.png/.test(ls) && !/a_2/.test(ls), ls);
    TR.unset(ds, "cat.jpg", 1); check("✕ the first: the second moves up", TR.list(ds).cat.join() === "cat.jpg,," && fs.readFileSync(path.join(ds, ".before1", "cat.jpg"), "utf8") === "b2", TR.list(ds));
    S.remove("job:ed", "cat.jpg"); check("a picture taken out takes its before pictures with it", !TR.list(ds).cat, TR.list(ds));

    const sm = path.join(d, "output", "ed", "samples"); fs.mkdirSync(path.join(sm, ".tmp"), { recursive: true });
    fs.writeFileSync(path.join(sm, "1766370000__000000250_0.jpg"), "1"); fs.writeFileSync(path.join(sm, "1766370009__000000250_1.mp4"), "2"); fs.writeFileSync(path.join(sm, "1766370009__000000250_1.txt"), "p");
    LT.runInfo("ed"); const out = path.join(T, "proj", "output"), g = () => fs.readdirSync(out).filter((f) => /^lora_/.test(f)).sort();
    check("the samples - pictures and clips - are in the project's outputs by step", g().join() === "lora_ed_step00250_1.jpg,lora_ed_step00250_2.mp4", g());
    fs.rmSync(path.join(out, "lora_ed_step00250_1.jpg")); fs.writeFileSync(path.join(sm, "1766371000__000000500_0.jpg"), "3"); TS.sync(d, "ed");
    check("one deleted in the Gallery stays deleted; the new one comes", g().join() === "lora_ed_step00250_2.mp4,lora_ed_step00500_1.jpg", g());
    fs.renameSync(sm, sm + "-old"); fs.mkdirSync(sm); fs.writeFileSync(path.join(sm, "1766380000__000000500_0.jpg"), "4"); TS.sync(d, "ed");
    check("a new run's same step does not write over the last run's", g().includes("lora_ed_step00500_1_run2.jpg") && fs.readFileSync(path.join(out, "lora_ed_step00500_1.jpg"), "utf8") === "3", g());
    // 3.508.0
    fs.writeFileSync(path.join(sm, "1766390000__000000750_0.jpg"), "5"); LT.save({ name: "ed", preset: "zimage_turbo", sample_prompts: ["a cat"] }); fs.writeFileSync(path.join(ds, "dog.jpg"), "r");
    const st = LT.start("ed"); const old = fs.readdirSync(path.join(d, "output", ".old")).filter((f) => /^ed-samples-/.test(f));
    check("▶ Start: the last run's samples are off the page, kept aside, and in the Gallery", LT.runInfo("ed").samples.length === 0 && old.length === 1 && g().includes("lora_ed_step00750_1.jpg") && /samples were cleared/.test(st.notes.join()), [LT.runInfo("ed").samples, old, g(), st.notes]);
    fs.mkdirSync(sm, { recursive: true }); fs.writeFileSync(path.join(sm, "1766399000__000000250_0.jpg"), "6"); check("…and the new run's own come", LT.runInfo("ed").samples.length === 1 && g().includes("lora_ed_step00250_1.jpg"), g());
  } catch (e) { check("no error", false, e.stack); }
  Object.assign(core, { projDir: keep.projDir, getProject: keep.getProject, makeJob: keep.makeJob }); AF.find = keep.find;
  fs.rmSync(T, { recursive: true, force: true });
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
