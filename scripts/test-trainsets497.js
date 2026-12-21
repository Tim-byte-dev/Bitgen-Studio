#!/usr/bin/env node
/* bitGen Studio 3.497.0 - training DATASETS on their own (lib/trainSets.js) + which model writes the ✨ captions (lib/captionUse.js).
 * Tim (22 Dec): "when user clicks the picture show it in the picture preview dialog. add a dropdown to dataset to choose the llm/vllm to use
 * to autocaption. allow user to stop autocaptioning in progress. no job yet + pictures should create a dataset not job. allow user to open and
 * edit saved datasets". Pure + a temp folder (the stores' resolvers pointed at it); captioning with a stand-in describe. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const T = require(path.join(ROOT, "lib", "trainSets.js"));
const U = require(path.join(ROOT, "lib", "captionUse.js"));
const A = require(path.join(ROOT, "lib", "apis.js"));
const LT = require(path.join(ROOT, "lib", "loraTrain.js"));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ts497-"));
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==", "base64");
(async () => {
  try {
    /* ---- refs */
    check("parseRef: ds / char / env / job refs; a path, \"..\" or an unknown kind is not a ref",
      T.parseRef("ds:riley").id === "riley" && T.parseRef("char:Riley Smith").kind === "char" && T.parseRef("env:loc1").kind === "env" && T.parseRef("job:old").kind === "job"
      && T.parseRef("ds:../x") === null && T.parseRef("ds:a/b") === null && T.parseRef("x:y") === null && T.parseRef("") === null);
    let bad = 0; for (const n of ["", ".hidden", "a/b", "x".repeat(65)]) { try { T.cleanSetName(n); } catch { bad++; } }
    check("dataset names: letters, digits, spaces, . _ - (1-64, a letter / digit first); the rest refused", bad === 4 && T.cleanSetName("  Riley  beach ") === "Riley beach");
    check("captionFor: one line; the trigger in front once (not when the caption has it)", T.captionFor("a woman\n on a beach ", "r1ly") === "r1ly, a woman on a beach" && T.captionFor("r1ly at home", "r1ly") === "r1ly at home" && T.captionFor("", "r1ly") === "");

    /* ---- the store, in a temp folder */
    const ds = path.join(tmp, "datasets"), ch = path.join(tmp, "characters"), env = path.join(tmp, "env"), jobs = path.join(tmp, "jobs");
    Object.assign(T.R, { dsRoot: () => ds, charDir: (n) => path.join(ch, n, "dataset"), charList: () => ["Riley", "Empty One"],
      envList: () => [{ id: "loc1", name: "Ocean Grill", dir: path.join(env, "Ocean Grill", "dataset") }], jobDir: (n) => path.join(jobs, n, "dataset"), jobList: () => ["old_job"] });
    fs.mkdirSync(path.join(ch, "Riley", "dataset"), { recursive: true }); fs.writeFileSync(path.join(ch, "Riley", "dataset", "r1.png"), PNG); fs.writeFileSync(path.join(ch, "Riley", "dataset", "r1.txt"), "riley smiling");
    fs.mkdirSync(path.join(ch, "Empty One", "dataset"), { recursive: true });
    fs.mkdirSync(path.join(env, "Ocean Grill", "dataset"), { recursive: true }); fs.writeFileSync(path.join(env, "Ocean Grill", "dataset", "g.jpg"), PNG);
    fs.mkdirSync(path.join(jobs, "old_job", "dataset"), { recursive: true }); fs.writeFileSync(path.join(jobs, "old_job", "dataset", "o.webp"), PNG);
    const ref = T.create("Riley beach");
    check("＋ a new dataset (no job): the app's datasets/<name> folder, ref ds:<name>", ref === "ds:Riley beach" && fs.existsSync(path.join(ds, "Riley beach")));
    const f1 = T.add(ref, "my pic (1).png", PNG), f2 = T.add(ref, "my pic (1).png", PNG), f3 = T.add(ref, "clip.mp4", Buffer.from("x"));
    let refused = ""; try { T.add(ref, "notes.txt", Buffer.from("x")); } catch (e) { refused = e.message; }
    check("add: names made safe, a second one _2, a clip taken, a text file refused with the reason", f1 === "my_pic_1_.png" && f2 === "my_pic_1__2.png" && f3 === "clip.mp4" && /pictures .* or clips/.test(refused), [f1, f2, f3, refused]);
    T.setCaption(ref, f1, "a woman\non the sand");
    const fl = T.files(ref);
    check("files: each with its caption (one line), size and kind (image / video)", fl.length === 3 && fl.find((x) => x.file === f1).caption === "a woman on the sand" && fl.find((x) => x.file === "clip.mp4").kind === "video", fl);
    const sets = T.sets();
    check("sets: the app's own (even empty) + a character's / a location's / an old job's WITH pictures - each labelled with its kind and counted",
      sets.map((x) => x.ref).join("|") === "ds:Riley beach|char:Riley|env:loc1|job:old_job" && sets[0].count === 3 && sets[0].captioned === 1 && /👤 Riley \(character\)/.test(sets[1].label) && /🌍 Ocean Grill/.test(sets[2].label), sets);
    T.remove(ref, f2);
    check("✕ a picture: moved with its caption into the dataset's .removed/ (not deleted), out of the list",
      fs.existsSync(path.join(ds, "Riley beach", ".removed", f2)) && T.files(ref).length === 2);
    T.setCaption("char:Riley", "r1.png", "riley, smiling, studio light");
    check("a character's dataset is opened and edited in place (its caption file)", fs.readFileSync(path.join(ch, "Riley", "dataset", "r1.txt"), "utf8") === "riley, smiling, studio light");
    let nodel = ""; try { T.drop("char:Riley"); } catch (e) { nodel = e.message; }
    check("🗑 only the app's own datasets are removed here (a character's belongs to it)", /only a dataset of the trainer's own/.test(nodel));
    const T2 = T.create("tmp set"); T.drop(T2);
    check("🗑 a dataset of the app's own: its folder moved into datasets/.removed/", !fs.existsSync(path.join(ds, "tmp set")) && fs.readdirSync(path.join(ds, ".removed")).some((n) => /^tmp set-/.test(n)));
    let esc = ""; try { T.filePath(ref, "../../etc/passwd"); } catch (e) { esc = e.message; }
    check("a file is never read from outside its dataset", /not a dataset file/.test(esc));

    /* ---- ✨ captioning: stoppable, the trigger from a job */
    for (let i = 0; i < 5; i++) T.add(ref, "p" + i + ".png", PNG);
    let calls = 0;
    const slow = (file) => new Promise((r) => setTimeout(() => { calls++; r("caption of " + path.basename(file.path)); }, 60));
    const st = T.autoCaption(ref, { trigger: "r1ly" }, slow);
    check("✨ the empty ones only (the captioned picture and the clip are left): 5 to do", st.busy && st.total === 5, st);
    let twice = ""; try { T.autoCaption(ref, {}, slow); } catch (e) { twice = e.message; }
    check("…a second ✨ while it runs: refused, saying ⏹ Stop", /already running .* Stop it first/.test(twice));
    await new Promise((r) => setTimeout(r, 150));
    T.stopCaption();
    await new Promise((r) => setTimeout(r, 200));
    const s2 = T.state();
    check("⏹ Stop: it ends after the picture being described - not all 5 done, marked stopped", !s2.busy && s2.stopped && s2.done < 5 && s2.done >= 1, s2);
    const caps = T.files(ref).filter((x) => /^caption of/.test(x.caption.replace(/^r1ly, /, "")));
    check("…the ones done have their caption, the job's trigger in front", caps.length === s2.done && caps.every((x) => /^r1ly, caption of p\d\.png$/.test(x.caption)), caps.map((x) => x.caption));
    T.autoCaption(ref, { overwrite: false }, slow); while (T.state().busy) await new Promise((r) => setTimeout(r, 30));
    check("✨ again carries on with the rest", T.files(ref).filter((x) => x.kind === "image" && !x.caption).length === 0);

    /* ---- the captioner list */
    const opts = U.optionsFrom({ auto: "Qwen3-VL-8B.gguf", chat: { name: "gemma-4-26b.gguf" },
      vision: [{ model: "C:\\m\\Qwen3-VL-8B.gguf", mmproj: "C:\\m\\mmproj.gguf", name: "Qwen3-VL-8B.gguf" }, { model: "C:\\m\\blind.gguf", mmproj: "", name: "blind.gguf" }],
      apis: [{ id: "a1", name: "My OpenRouter", service_name: "OpenRouter", models: { llm: "google/gemini-2.5-flash" }, has_key: true, can_llm: true }, { id: "a2", name: "No key", has_key: false, can_llm: true }] });
    check("the captioner dropdown: Auto (what is used now), the chat model when it sees, each vision model here (one without mmproj disabled), each API with a key",
      opts[0].id === "" && /Auto - Qwen3-VL-8B/.test(opts[0].label) && opts.some((o) => o.id === "chat") && opts.some((o) => o.id === "local:C:\\m\\Qwen3-VL-8B.gguf" && !o.disabled)
      && opts.find((o) => o.id === "local:C:\\m\\blind.gguf").disabled && opts.some((o) => o.id === "api:a1" && /gemini-2\.5-flash/.test(o.label)) && !opts.some((o) => o.id === "api:a2"), opts);
    check("parseUse", U.parseUse("").kind === "auto" && U.parseUse("chat").kind === "chat" && U.parseUse("local:C:\\a:b.gguf").arg === "C:\\a:b.gguf" && U.parseUse("api:x1").arg === "x1" && U.parseUse("junk").kind === "auto");
    const t1 = A.targetOfOne("a1", { name: "R", service: "openrouter", key: "sk-or-v1-x", base: "http://127.0.0.1:9/v1", models: {} }, "vlm");
    check("apis.targetOfOne: any API with a key can be the captioner (Use for the LLM not needed); none without a key",
      t1 && t1.url === "http://127.0.0.1:9/v1/chat/completions" && t1.headers.Authorization === "Bearer sk-or-v1-x" && A.targetOfOne("x", { service: "openrouter", key: "" }) === null);
    const CAPS = fs.readFileSync(path.join(ROOT, "lib", "captioner.js"), "utf8");
    check("captioner.describe takes the pick: {target} (an API), {only: chat} (the chat model even when Settings leaves it off), {only: local} (no remote / chat eyes)",
      /async function describe\(core, files, opts\)/.test(CAPS) && /const remote = o\.target \|\| \(o\.only \? null/.test(CAPS) && /chatEyes\(core, o\.only === "chat"\)/.test(CAPS) && /o\.only !== "local"/.test(CAPS));

    /* ---- jobs point at a dataset */
    check("a job's dataset: a ref kept by normalize (lora / ckpt / vision), \"\" = its own folder; junk dropped",
      LT.normalize({ name: "j", dataset: "ds:Riley beach" }).dataset === "ds:Riley beach" && LT.normalize({ name: "j", kind: "ckpt", dataset: "char:Riley" }).dataset === "char:Riley"
      && LT.normalize({ name: "j", kind: "vision", dataset: "env:loc1" }).dataset === "env:loc1" && LT.normalize({ name: "j", dataset: "C:\\x" }).dataset === "" && LT.dsOf({}) === "");
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
