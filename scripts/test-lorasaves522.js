#!/usr/bin/env node
/* bitGen Studio 3.522.0 (Tim: "in lora creator keep lora saves (lora_500) etc. and show list to user, show delete button and save button
 * to each saved lora ... save it to the last saved folder if the save button is pressed, if shift+save button let user choose the folder to
 * save in and filename"): lib/loraSaves.js on real files in a throwaway job, a stand-in ComfyUI folder. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
let P = 0, F = 0;
const check = (n, c, got) => { if (c) { P++; console.log("PASS: " + n); } else { F++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const core = require("../lib/core"), LT = require("../lib/loraTrain"), S = require("../lib/loraSaves"), W = require("./fixtures/loraSave"), MC = require("../lib/modelCards");
const J = "t522_job", tmp = fs.mkdtempSync(path.join(os.tmpdir(), "t522-")), PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const get0 = core.getConfig, set0 = core.setConfig, scan0 = MC.comfyScan;
let CFG = { loratrain: {} }; core.getConfig = () => CFG; core.setConfig = (c) => { CFG = c; };
const LR = path.join(tmp, "ComfyUI", "models", "loras"); fs.mkdirSync(LR, { recursive: true });
MC.comfyScan = () => ({ categories: { loras: { roots: [{ dir: LR, exists: true }], files: [] } } });
(async () => {
  try {
    check("stepOf(): the number in the name, the end of a run, not a file of another job", S.stepOf("riley_000002000.safetensors", "riley") === 2000 && S.stepOf("riley.safetensors", "riley") === null && S.stepOf("riley_x_000000500.safetensors", "riley") === undefined && S.stepOf("optimizer.pt", "riley") === undefined);
    const conf = (o) => LT.buildConfig(Object.assign({ name: J, preset: "zimage_turbo" }, o), {}).config.process[0].save;
    check("every numbered save is kept - in a job from before too (keep: 4 in it); switched off = the last N", conf({}).max_step_saves_to_keep === 9999 && conf({ keep: 4 }).max_step_saves_to_keep === 9999 && conf({ keep: 4, keep_all: false }).max_step_saves_to_keep === 4, conf({ keep: 4 }));
    const full = LT.presetsFor("ckpt")[0]; check("a full fine-tune keeps 3 at most (each is a whole model)", LT.buildConfig({ name: J, kind: "ckpt", preset: full.id, keep: 9 }, {}).config.process[0].save.max_step_saves_to_keep === 3);
    LT.save({ name: J, preset: "zimage_turbo", trigger: "r1ley", steps: 3000 });
    const out = path.join(LT.jobDir(J), "output", J), sm = path.join(out, "samples"), t0 = Math.floor(Date.now() / 1000) - 7200; fs.mkdirSync(sm, { recursive: true });
    for (const st of [500, 1000, 2000]) { W.write(path.join(out, `${J}_${String(st).padStart(9, "0")}.safetensors`), st, 4096 + st, t0 + st); for (const n of [0, 1]) { const f = path.join(sm, `17663${st}__${String(st).padStart(9, "0")}_${n}.png`); fs.writeFileSync(f, PNG); fs.utimesSync(f, t0 + st + 5, t0 + st + 5); } }
    W.write(path.join(out, J + ".safetensors"), 3000, 8192, t0 + 3000); fs.writeFileSync(path.join(out, "optimizer.pt"), "x"); fs.writeFileSync(path.join(out, J + "_000002500.safetensors"), W.bytes(2500, 8192).subarray(0, 3000));
    let l = S.list(J); const by = (n) => l.saves.find((s) => s.step === n);
    check("list(): every save in the order of its steps, the end last; one that is half written is not whole", l.saves.map((s) => s.step).join() === "500,1000,2000,2500,3000" && l.saves[4].final && by(500).whole && !by(2500).whole, l.saves.map((s) => [s.step, s.whole, s.final]));
    check("…each with the pictures of its own step, one a prompt; none at that step = the nearest step's, said", by(1000).samples.length === 2 && by(1000).sample_step === 1000 && /000001000_1\.png$/.test(by(1000).samples[1].file) && l.saves[4].sample_step === 2000, l.saves.map((s) => [s.step, s.sample_step]));
    check("the first 💾 goes to ComfyUI's loras/trained", l.to.dir === path.join(LR, "trained") && l.to.ready, l.to);
    const f2000 = by(2000).file; let r = await S.save(J, { file: f2000 });
    check("💾: a copy as <name>_2000.safetensors, the same bytes; the save itself stays", r.name === J + "_2000.safetensors" && r.comfy && fs.readFileSync(r.path).equals(fs.readFileSync(path.join(out, f2000))) && !fs.existsSync(r.path + ".part"), r);
    const cd = JSON.parse(fs.readFileSync(path.join(LR, "trained", J + "_2000.bitgen.json"), "utf8")).user; check("…with its card: the trigger word, step 2000, its family - and the picture of ITS step", cd.keywords.join() === "r1ley" && /step 2000/.test(cd.description) && !!cd.family && fs.existsSync(path.join(LR, "trained", J + "_2000.preview.png")), cd);
    r = await S.save(J, { file: f2000 }); check("💾 again: it says it is there already, no second copy", r.same === true && fs.readdirSync(path.join(LR, "trained")).filter((f) => /safetensors$/.test(f)).length === 1, r);
    fs.writeFileSync(path.join(LR, "trained", J + "_500.safetensors"), "another"); r = await S.save(J, { file: by(500).file }); check("a name that is taken by another file is never written over by 💾", r.name === J + "_500 (2).safetensors" && fs.readFileSync(path.join(LR, "trained", J + "_500.safetensors"), "utf8") === "another", r.name);
    const D2 = path.join(tmp, "My LoRAs"); fs.mkdirSync(D2); r = await S.save(J, { file: by(1000).file, dest: path.join(D2, "ริลีย์ best") });
    check("Shift+💾: the folder and the name picked (any language, .safetensors added); no card outside ComfyUI's folders", r.path === path.join(D2, "ริลีย์ best.safetensors") && !r.comfy && fs.readdirSync(D2).length === 1, r);
    l = S.list(J); check("…and the next 💾 goes to that folder", l.to.dir === D2 && (await S.save(J, { file: f2000 })).path === path.join(D2, J + "_2000.safetensors"), l.to);
    check("the list says where each one was saved", S.list(J).saves.find((s) => s.step === 2000).saved.length === 2 && S.list(J).saves.find((s) => s.step === 3000).saved.length === 0);
    const ex = await S.save(J, { file: by(500).file, dest: path.join(D2, "ริลีย์ best.safetensors") }).catch((e) => e); check("a name that is there asks first (409), and is replaced when told", ex.status === 409 && ex.exists && (await S.save(J, { file: by(500).file, dest: path.join(D2, "ริลีย์ best.safetensors"), overwrite: true })).name === "ริลีย์ best.safetensors" && S.headOf(path.join(D2, "ริลีย์ best.safetensors"), fs.statSync(path.join(D2, "ริลีย์ best.safetensors"))).step === 500);
    const no = async (o, re) => { const e = await S.save(J, o).catch((x) => x); return e instanceof Error && re.test(e.message); };
    check("refused in words: half written, a file that is no save, out of its folder, the run's own folder, a folder that is not there", (await no({ file: by(2500).file }, /being written/)) && (await no({ file: "optimizer.pt" }, /no such save/)) && (await no({ file: "../" + f2000 }, /no such save/)) && (await no({ file: f2000, run: "../../x" }, /no such run/)) && (await no({ file: f2000, dest: path.join(out, J + "_9.safetensors") }, /run's own folder/)) && (await no({ file: f2000, dest: path.join(tmp, "nope", "a.safetensors") }, /no folder/)));
    fs.rmSync(D2, { recursive: true, force: true }); check("the last folder gone: back to loras/trained", S.target().dir === path.join(LR, "trained"), S.target());
    // more steps on the same run
    check("a run that goes on with more steps keeps the LoRA it had ended with, as its numbered save", S.keepFinal(J, 3000) === "" && S.keepFinal(J, 5000) === J + "_000003000.safetensors" && !fs.existsSync(path.join(out, J + ".safetensors")) && S.list(J).saves.some((s) => s.step === 3000 && !s.final));
    // a run moved aside
    require("../lib/trainSamples").clear(LT.jobDir(J), J); require("../lib/trainRun").prepare(out, { arch: "x" }, { fresh: true }); l = S.list(J);
    check("🧹 Start fresh: the run before is still listed (Earlier runs), with its pictures", l.saves.length === 0 && l.old.length === 1 && l.old[0].saves.length === 5 && l.old[0].saves[0].samples.length === 2 && !!S.sampleFile(J, l.old[0].saves[0].samples[0].run, l.old[0].saves[0].samples[0].file), l.old.map((o) => [o.run, o.saves.length, (o.saves[0] || {}).samples]));
    r = await S.save(J, { file: f2000, run: l.old[0].run, dest: path.join(LR, "from old.safetensors") }); check("…and can be saved from there", r.comfy && fs.existsSync(path.join(LR, "from old.preview.png")), r);
    const run = l.old[0].run, od = path.join(LT.jobDir(J), "output", ".old", run); let d = S.remove(J, { file: f2000, run }); check("🗑: that file alone, its size said; the copies made with 💾 stay", d.ok && d.freed > 6000 && !fs.existsSync(path.join(od, f2000)) && fs.existsSync(path.join(LR, "trained", J + "_2000.safetensors")) && S.list(J).old[0].saves.length === 4 && fs.existsSync(path.join(od, "optimizer.pt")), d);
    for (const s of S.list(J).old[0].saves) { const t = Date.now() / 1000 - 600; fs.utimesSync(path.join(od, s.file), t, t); S.remove(J, { file: s.file, run }); } check("the last one gone: the optimizer's state too (a new LoRA would have started with it)", !fs.existsSync(path.join(od, "optimizer.pt")) && S.list(J).old.length === 0);
    const lp = S.pickSamples({ step: 500, at: 100 }, [{ step: 500, n: 0, at: 5000, file: "b" }, { step: 500, n: 0, at: 110, file: "a" }, { step: 750, n: 0, at: 100, file: "c" }]); check("pickSamples(): the same step of two runs = the one made when the save was", lp.pics.length === 1 && lp.pics[0].file === "a", lp);
  } catch (e) { check("no error", false, String(e && e.stack)); }
  core.getConfig = get0; core.setConfig = set0; MC.comfyScan = scan0; try { LT.remove(J); } catch { /* gone */ } fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`\nRESULT: ${P} passed, ${F} failed`); process.exit(F ? 1 : 0);
})();
