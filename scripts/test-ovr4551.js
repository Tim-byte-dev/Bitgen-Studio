#!/usr/bin/env node
/* 3.455.1 - Tim (18 Dec): "overide should drop the characters own loras but only if use lora in basic settings is checked. If use model is
 * checked use the overide model if not use the characters model. overide without loras and models can still change steps, duration, size,
 * aspect ratio, cfg, sampler, scheduler and text encoder" + "refmods should only use images i added myself". lib/characterOverride.js decide,
 * routes/index.js (/api/generate, /api/genimage), lib/characterSelfie.js (the 🎥 style), routes/characters.js POST …/refmod + lib/refmods.js autoAdded. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const O = require(path.join(ROOT, "lib", "characterOverride.js")), BU = require(path.join(ROOT, "lib", "basicUse.js")), core = require(path.join(ROOT, "lib", "core.js"));
const C = require(path.join(ROOT, "lib", "characters.js")), S = require(path.join(ROOT, "lib", "characterSelfie.js")), R = require(path.join(ROOT, "lib", "refmods.js"));
const NAME = "Ovr4551 Riley " + process.pid;
const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex");
(async () => {
  const keep = BU.get();
  try {
    const d = (ov, u, k) => { const x = O.decide(ov, u, k); return [x.theirModel, x.theirTuning, x.theirLoras].map((b) => (b ? 1 : 0)).join(""); };
    check("Override off: theirs - model, CFG / steps and 🧬 LoRAs", d(false, {}, "video") === "111" && d(false, { video_model: false, video_loras: false }, "image") === "111");
    check("Override on, both ticks on: Basic Settings' model and LoRAs - nothing of theirs", d(true, {}, "video") === "000" && d(true, { image_model: true, image_loras: true }, "image") === "000");
    check("Override on, ☐ Use model: THEIR model - but Basic Settings' CFG / steps", d(true, { video_model: false }, "video") === "100");
    check("Override on, ☐ Use temporary LoRAs: their own LoRAs ride", d(true, { video_loras: false }, "video") === "001");
    check("…the ticks of the shot's own kind (a picture reads image_*, a video video_*)", d(true, { image_model: false }, "video") === "000" && d(true, { image_model: false }, "image") === "100");
    check("the note says who decides", /Override is on - their own model \(Use model is off\), Basic Settings' LoRAs, not theirs; Basic Settings' steps/.test(O.decide(true, { video_model: false }, "video").note));
    // the 🎥 style: their FastH3 Omni (a reference model - no photo first) only when ☐ Use model
    const fast = JSON.parse(fs.readFileSync(path.join(ROOT, "styles", "video", "FastH3 Omni.json"), "utf8")).id;
    C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, type: "person", llm_file: "x.gguf" }));
    { const CMo = require(path.join(ROOT, "lib", "characterModel.js")); CMo.save(CMo.dirOf(NAME).dir, { use: true, video_style: fast }); }
    const said = { ok: true, text: "NOW: on the couch\nSAY: Hi!\nPROMPT: a woman waves" };
    const vid = async (override) => (await S.prompt(core, { name: NAME, kind: "video", override, noDress: true, turns: [{ role: "user", content: "send me a video" }], complete: async () => said })).chain;   // 3.482.0: noDress - the direct path (no dressed picture first)
    BU.set({ video_model: true }); const a = await vid(true);
    BU.set({ video_model: false }); const b = await vid(true);
    const c = await vid(false);
    check("🎥 Override + ☑ Use model: not their style (the photo first, as the prompt docker's); ☐ Use model: their FastH3 Omni (no photo first); Override off: theirs",
      a === true && b === false && c === false, { a, b, c });
    // the routes use it
    const ix = fs.readFileSync(path.join(ROOT, "routes", "index.js"), "utf8");
    check("/api/generate: their style only for ☐ Use model, their CFG / steps not; their LoRAs left out for ☑ Use temporary LoRAs",
      /if \(has && W\.note\) \{ if \(W\.theirModel && cm\.style_id\) f\.video_style_id = cm\.style_id; charModelNote = W\.note; \}/.test(ix) && /now\(!!basicOverride\.parse\(f\.basic\), "video"\)\.theirLoras\) charLoraNote = "Override \+ Use temporary LoRAs - their own 🧬 LoRAs left out"/.test(ix));
    check("/api/genimage: the same for a picture (their style + checkpoint for ☐ Use model; their LoRAs only for ☐ Use temporary LoRAs)",
      /if \(b\.character && charW\.theirLoras\)/.test(ix) && /if \(charW\.theirModel && \(cm\.style_id \|\| cm\.model\)\) \{ delete b\.model; delete b\.mm_override; if \(cm\.style_id\) b\.style_id = cm\.style_id; if \(cm\.model\) b\.model = cm\.model; \}/.test(ix));
    // RefMod: only the pictures Tim added
    check("autoAdded(): bitGen's made_<time> pictures (from shots / video stills), not his", R.autoAdded("made_20261218-1012.png") && R.autoAdded("made_20261218-1012_2.jpg") && !R.autoAdded("riley_front.png") && !R.autoAdded("sheet_made.png"));
    const dd = C.datasetDir(NAME); fs.mkdirSync(path.join(dd, "clothing"), { recursive: true });
    for (const f of ["a_front.png", "b_side.png", "made_20261218-1012.png", "made_20261218-1100_2.png", "clothing/red dress.png", "clothing/made_20261218-1200.png"]) fs.writeFileSync(path.join(dd, f), PNG);
    const CO = require(path.join(ROOT, "lib", "comfy.js")), keepC = CO.comfyCfg, keepG = core.getConfig, keepS = R.syncWithComfy, keepM = core.makeJob;
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ovr4551-"));
    CO.comfyCfg = () => Object.assign({}, keepC(), { dir: tmp });
    core.getConfig = () => Object.assign({}, keepG(), { engine: Object.assign({}, keepG().engine, { backend: "comfy" }) });
    R.syncWithComfy = async (g) => ({ graph: g, missing: [], changes: [], offline: false });
    let made = null; core.makeJob = (o) => { made = o; return { id: "j1", status: "queued" }; };
    const Rt = {}; require(path.join(ROOT, "routes", "characters.js")).mount({ get() {}, post(u, ...f) { Rt["POST " + u] = f.pop(); }, put() {}, delete() {}, patch() {}, use() {} });
    const post = () => new Promise((res) => { let st = 200; const o = { status(x) { st = x; return o; }, json(j) { res(Object.assign({ _st: st }, j)); } }; Rt["POST /api/characters/:name/refmod"]({ params: { name: NAME }, body: {} }, o); });
    let r;
    try { r = await post(); } finally { /* restored below */ }
    const g = JSON.stringify(made ? made.graph : {});
    check("🧬 Create RefMod: only the pictures he added (a_front, b_side, the red dress) - none of bitGen's made_ ones",
      r.ok !== false && /a_front\.png/.test(g) && /b_side\.png/.test(g) && /red dress\.png/.test(g) && !/made_2026/.test(g), { r, g: g.slice(0, 300) });
    check("…the result says how many of theirs were left out", (r.notes || []).some((n) => /only the pictures you added - 3 made from their shots left out/.test(n)), r.notes);
    for (const f of ["a_front.png", "b_side.png", "clothing/red dress.png"]) fs.unlinkSync(path.join(dd, f));
    r = await post();
    check("…only bitGen's pictures there: refused, saying to add his own", r._st === 400 && /has no pictures you added yourself \(3 made from their shots are left out of a RefMod\)/.test(r.error), r);
    CO.comfyCfg = keepC; core.getConfig = keepG; R.syncWithComfy = keepS; core.makeJob = keepM; fs.rmSync(tmp, { recursive: true, force: true });
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally { BU.set(keep); try { C.remove(NAME); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
