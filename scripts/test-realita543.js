#!/usr/bin/env node
/* 3.543.0 - Tim: "is this worth adding? https://huggingface.co/sensenova" ... "ok, lets go with your suggestion".
 * SenseNova-Realita as an optional add-on with its own two video styles: lib/realita.js, lib/realitaAddon.js, the places a style touches. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os"), cp = require("child_process");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const rd = (...a) => fs.readFileSync(path.join(ROOT, ...a), "utf8");
(async () => {
  const T = require(path.join(ROOT, "lib", "realita.js")), A = require(path.join(ROOT, "lib", "realitaAddon.js")), ST = require(path.join(ROOT, "lib", "styles.js"));
  const SD = fs.mkdtempSync(path.join(os.tmpdir(), "st543-")), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "re543-"));
  try {
    const made = ST.restoreStarters(SD, A.STYLES, "video"), all = ST.read(SD), talk = all.find((s) => s.name === T.STYLES.talk), rec = all.find((s) => s.name === T.STYLES.recording);
    check("two video styles, each with its own workflow, 4 steps", made.length === 2 && talk.workflow === T.WF.talk && rec.workflow === T.WF.recording && [talk, rec].every((s) => s.arch === "minimax-h3" && s.phases[0].steps === 4), made);
    check("known by its workflow, also a copy with another name; H3's own style is not one", T.kindOf(talk) === "talk" && T.kindOf(Object.assign({}, rec, { name: "mine" })) === "recording" && T.kindOf({ kind: "video", workflow: "comfy_workflows/ref2va.json" }) === null && T.kindOf(null) === null);
    const f = (o) => T.forGenerate(o, { duration: () => o.sec || 0 });
    check("a picture of the person is needed, for the second style a recording too - said in words", /picture of the person/.test(f({ style: talk, pictures: 0 }).error) && /follow a recording/.test(f({ style: rec, pictures: 1, sounds: [] }).error));
    check("another style: nothing to do with it", f({ style: { kind: "video", workflow: "comfy_workflows/fl2va.json" }, pictures: 0 }) === null);
    const a = f({ style: rec, pictures: 1, sounds: ["/x/speech.wav"], frames: 120, sec: 12.5 }), b = f({ style: rec, pictures: 1, sounds: ["/x/speech.wav"], frames: 120, sec: 70 });
    check("the clip is as long as the recording (12.5 s = 300 frames), at most 39.9 s - and says so", a.frames === 300 && a.mode === "ref2va" && /12\.5 s - as long as speech\.wav/.test(a.notes.join()) && b.frames === 957 && /it is 70 s; 39 s fit in one go/.test(b.notes.join()), [a, b]);
    const c = f({ style: talk, pictures: 3, frames: 5000 });
    check("speaking by itself: Basic Settings' length, cut at 39 s; one picture", f({ style: talk, pictures: 1, frames: 209 }).frames === 209 && c.frames === 957 && /one picture - the first/.test(c.notes.join()), c);
    const H = require(path.join(ROOT, "lib", "h3Long.js")), FP = require(path.join(ROOT, "lib", "framePlan.js"));
    check("one run up to 957 frames for these styles, H3's own stay at 362", H.modelCeiling("17k5", 362, T.ceiling(talk)) === 957 && H.modelCeiling("17k5", 362, false) === 362 && JSON.stringify(FP.planChunks(900, 957, "17k5", false, 957).chunks) === "[906]" && FP.planChunks(900, 362, "17k5", false).chunks.length === 3);
    const V = require(path.join(ROOT, "lib", "videoStyleKind.js")), core = { STYLES_DIR: SD };
    check("a character's selfie video: the photo first, then it talks in that photo", V.firstFrame(talk.id, { core }) === true && V.h3Ref(talk.id, { core }) === true && /onePicture \? \[\] : env/.test(rd("lib", "characterSelfie.js")) && /only: j\.onePicture \? true/.test(rd("static", "charselfie.js")));
    const cat = JSON.parse(rd("lib", "modelCatalog.json")), m = cat.models.find((x) => x.id === "h3_realita_v1");
    check("the model list: Comfy-Org's own copy, its real size, into diffusion_models", m && m.repo === "Comfy-Org/SenseNova-Realita" && m.size === 20970387212 && m.dest === "comfy/diffusion_models" && cat.groups.some((g) => g.id === m.group));
    for (const k of Object.keys(T.WF)) { const g = JSON.parse(rd(...T.WF[k].split("/"))); check(`the workflow (${k}) loads that very file`, g["127"].inputs.unet_name === path.basename(m.file) && Object.values(g).some((n) => n.class_type === "BitGenH3Talk")); }
    const pl = { ok: true, models: tmp }, got = [], s0 = A.status(pl), lg = [];
    check("the add-on: not installed; the model and H3's shared files; what it is good at and what not", !s0.installed && s0.items.map((i) => i.id).join() === "model,te,vae" && /swallow a word/.test(s0.note) && /Community License/.test(s0.note) && !/ingularity/.test(JSON.stringify([s0, A.STYLES])), s0);
    const r = await A.install((l) => lg.push(l), [], { place: pl, styles: () => A.STYLES, download: async (mm) => { const p = require(path.join(ROOT, "lib", "setupModels.js")).destPath(mm, { comfyModels: tmp, app: ROOT }); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, "x"); got.push(mm.id); return { ok: true }; } });
    check("install: the model, H3's encoder and VAEs, then ready; ComfyUI has to be started from bitGen once", r.ok && got.join() === "h3_realita_v1,h3_te,h3_vvae,h3_avae" && A.status(pl).installed && /start it from bitGen once/.test(lg.join("\n")), lg);
    await A.remove(() => {}, pl);
    check("remove: only its own model goes", !A.status(pl).items[0].present && A.status(pl).items[1].present);
    check("Settings ▸ Add-ons lists it", require(path.join(ROOT, "lib", "addons.js")).LIST.some((x) => x.id === "realita" && /up to 40 seconds/.test(x.for)));
    check("bitGen's node pack offers the node; no code of the makers in it, and where the method is from", /h3_talk/.test(rd("comfy_nodes", "ComfyUI-bitGen-Studio", "__init__.py")) && /OpenSenseNova\/SenseNova-Realita \(Apache-2\.0\)/.test(rd("comfy_nodes", "ComfyUI-bitGen-Studio", "h3_talk.py")) && /Talk Piece by Piece/.test(rd("comfy_nodes", "ComfyUI-bitGen-Studio", "README.md")));
    const py = cp.spawnSync(process.platform === "win32" ? "python" : "python3", [path.join(ROOT, "scripts", "test-realita543.py")], { encoding: "utf8" });
    check("the words, the graph, the node's plan (scripts/test-realita543.py)", py.status === 0, (py.stdout || "") + (py.stderr || ""));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  finally { for (const d of [SD, tmp]) fs.rmSync(d, { recursive: true, force: true }); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
