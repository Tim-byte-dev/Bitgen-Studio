#!/usr/bin/env node
/* bitGen Studio 3.498.0 - a training run never resumes from another run's files (lib/trainRun.js). Tim (22 Dec): "Bitgen crashed on run for
 * lora creator, bad optimizer file". ai-toolkit carries a run on from its save folder (the last save + optimizer.pt); a job run again after its
 * model / rank / optimizer changed, or after a crash mid-save, loaded files that did not fit. Pure + a temp folder. Also the 3.498.0 trainer
 * settings: RAM layer offloading (only the models ai-toolkit's page offers it for) and the sample prompts. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const R = require(path.join(ROOT, "lib", "trainRun.js"));
const LT = require(path.join(ROOT, "lib", "loraTrain.js"));
const Z = require(path.join(ROOT, "lib", "zipWrite.js"));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "tr498-"));
try {
  const P = (x) => LT.buildConfig(Object.assign({ name: "j" }, x), { dataset: "d", training_folder: "o" }).config.process[0];
  const a = R.sigOf(P({ preset: "zimage_turbo", rank: 16 })), b = R.sigOf(P({ preset: "zimage_turbo", rank: 16, steps: 5000, lr: 0.0002 })), c = R.sigOf(P({ preset: "zimage_turbo", rank: 32 }));
  const d = R.sigOf(P({ preset: "sdxl", rank: 16 })), e = R.sigOf(P({ preset: "zimage_turbo", rank: 16, optimizer: "prodigy" })), f = R.sigOf(P({ preset: "sdxl_ft", kind: "ckpt" }));
  check("the signature: more steps / another learning rate = the SAME run (it carries on); another rank, base model, optimizer or a full fine-tune = another",
    R.sameSig(a, b) && !R.sameSig(a, c) && !R.sameSig(a, d) && !R.sameSig(a, e) && f.full && !f.network && a.arch === "zimage:turbo", { a, c, f });
  const whole = Z.zip([{ name: "archive/data.pkl", data: Buffer.alloc(3000, 7) }]);
  check("zipWhole: torch.save's zip has its end record; a file cut short (a crash while saving) has not", R.zipWhole(whole.slice(-4096)) && !R.zipWhole(whole.slice(0, whole.length - 30).slice(-4096)) && !R.zipWhole(Buffer.from("not a zip")));

  const save = path.join(tmp, "output", "j");
  let r = R.prepare(save, a, {});
  check("the first run: nothing to move, the signature kept beside its saves", !r.moved && !r.continued && JSON.parse(fs.readFileSync(path.join(save, ".bitgen-run.json"), "utf8")).arch === "zimage:turbo", r);
  fs.writeFileSync(path.join(save, "j_000000250.safetensors"), "x"); fs.writeFileSync(path.join(save, "optimizer.pt"), whole);
  r = R.prepare(save, b, {});
  check("▶ Start again with more steps: it CARRIES ON (the saves stay)", r.continued && !r.moved && fs.existsSync(path.join(save, "optimizer.pt")) && /carries on/.test(r.notes.join(" ")), r);
  r = R.prepare(save, c, {});
  check("▶ Start after the rank changed: the old saves are moved aside to output/.old/j-<time> - the run starts at step 0 (this was the crash)",
    r.moved && /[\\/]output[\\/]\.old[\\/]j-/.test(r.moved) && fs.existsSync(path.join(r.moved, "optimizer.pt")) && !fs.existsSync(path.join(save, "optimizer.pt")) && /model \/ network \/ optimizer changed/.test(r.notes.join(" ")), r);
  fs.writeFileSync(path.join(save, "j.safetensors"), "x"); fs.writeFileSync(path.join(save, "optimizer.pt"), whole.slice(0, 2000));
  fs.writeFileSync(path.join(save, ".bitgen-run.json"), JSON.stringify(c));
  r = R.prepare(save, c, {});
  check("a broken optimizer.pt (cut short) with the same settings: only it is moved aside (optimizer.pt.broken-…), the LoRA save stays",
    !r.moved && !fs.existsSync(path.join(save, "optimizer.pt")) && fs.readdirSync(save).some((n) => /^optimizer\.pt\.broken-/.test(n)) && fs.existsSync(path.join(save, "j.safetensors")) && /not a whole file/.test(r.notes.join(" ")), r);
  fs.writeFileSync(path.join(save, "optimizer.pt"), whole);
  r = R.prepare(save, c, { fresh: true });
  check("🧹 Start fresh: everything moved aside whatever it holds", r.moved && /Start fresh/.test(r.notes.join(" ")) && !fs.existsSync(path.join(save, "j.safetensors")), r);
  const save2 = path.join(tmp, "output", "k"); fs.mkdirSync(save2, { recursive: true }); fs.writeFileSync(path.join(save2, "k.safetensors"), "x");
  r = R.prepare(save2, a, {});
  check("saves from before 3.498.0 (no signature): moved aside - bitGen cannot tell what made them", r.moved && /did not mark/.test(r.notes.join(" ")), r);
  const LTS = fs.readFileSync(path.join(ROOT, "lib", "loraTrain.js"), "utf8"), W = fs.readFileSync(path.join(ROOT, "misc", "lora_worker.py"), "utf8");
  check("▶ Start prepares <job>/output/<name> with the run's signature; the worker prints what was done; the route takes ?fresh=1",
    /require\("\.\/trainRun"\)\.prepare\(path\.join\(d, "output", n\)/.test(LTS) && /for note in L\.get\("notes"\)/.test(W) && /fresh: req\.query\.fresh === "1"/.test(fs.readFileSync(path.join(ROOT, "routes", "loraTrain.js"), "utf8")));

  /* ---- RAM offloading + prompts */
  const zo = P({ preset: "zimage_turbo", layer_offload: true, offload_tr: 70, offload_te: 40 }).model, so = P({ preset: "sdxl", layer_offload: true }).model;
  check("RAM layer offloading: on a model ai-toolkit offers it for (Z-Image Turbo) - layer_offloading + the transformer / text encoder shares; SDXL (not offered) - nothing",
    zo.layer_offloading === true && zo.layer_offloading_transformer_percent === 0.7 && zo.layer_offloading_text_encoder_percent === 0.4 && so.layer_offloading === undefined, { zo, so });
  const all = LT.allPresets();
  check("each base model says whether it can offload (from ai-toolkit's own table: its page's additionalSections)", all.find((p) => p.id === "zimage_turbo").offload && all.find((p) => p.id === "minimax_h3").offload && !all.find((p) => p.id === "sdxl").offload);
  const n = LT.normalize({ name: "j", sample_prompts: ["a", " ", "b", "c", "d", "e", "f", "g", "h", "i"], offload_tr: 250 });
  check("normalize: the prompts one by one (blanks dropped, 8 at most); offload shares 0-100", n.sample_prompts.join() === "a,b,c,d,e,f,g,h" && n.offload_tr === 100 && n.layer_offload === false);
} catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
