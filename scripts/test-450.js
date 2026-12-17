#!/usr/bin/env node
// 3.450.0 - a character's video on a REFERENCE model (FastH3 Omni) gets no photo first; its pictures join its dataset with their prompt.
// Tim (17 Dec): "the character videos are not being made,i set the character video model to fast omni use all the pictures and/or that are
// created for that character to add to the dataset, use the prompt as the initial description, i think it is just making another picture"
"use strict";
const fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const ok = (c, m, got) => { if (c) { pass++; console.log("PASS", m); } else { fail++; console.log("FAIL", m, got === undefined ? "" : JSON.stringify(got).slice(0, 500)); } };
const K = require(path.join(ROOT, "lib/videoStyleKind")), DA = require(path.join(ROOT, "lib/characterDatasetAuto"));
const core = require(path.join(ROOT, "lib/core")), ST = require(path.join(ROOT, "lib/styles"));
const C = require(path.join(ROOT, "lib/characters")), CM = require(path.join(ROOT, "lib/characterModel")), S = require(path.join(ROOT, "lib/characterSelfie"));
const styleId = (n) => (ST.read(core.STYLES_DIR, "video").find((s) => s.name === n) || {}).id;
(async () => {
  // ---- which video styles start from a picture
  const omni = JSON.parse(fs.readFileSync(path.join(ROOT, "comfy_workflows/fasth3_omni_r2v.json"), "utf8"));
  ok(K.graphTakesFirstFrame(omni) === false, "FastH3 Omni's graph: reference pictures (ref_images), no first frame");
  ok(K.graphTakesFirstFrame({ 1: { class_type: "MiniMaxH3ImageToVideo", inputs: { first_frame: ["2", 0] } } }) === true, "an ImageToVideo graph with first_frame: starts from a picture");
  ok(K.graphTakesFirstFrame({ 1: { class_type: "KSampler", inputs: {} } }) === null, "not an H3 graph: unknown (null)");
  ok(styleId("FastH3 Omni") && K.firstFrame(styleId("FastH3 Omni")) === false && K.firstFrame(styleId("H3_Video_Ref")) === false, "the styles FastH3 Omni and H3_Video_Ref: reference models");
  ok(K.firstFrame(styleId("pi-H3 (2 steps)")) === true && K.firstFrame("") === true && K.firstFrame("no-such-style") === true, "pi-H3, no style, an unknown style: the photo first, as 3.437.0");

  // ---- the selfie: their video style decides
  const NM = "Vid450 Riley " + process.pid;
  try { C.remove(NM); } catch (e) { /* none */ }
  C.writeProfile(Object.assign(C.blank(NM), { name: NM, type: "person", age: 30, llm_file: "stand-in.gguf" }));
  const { dir } = CM.dirOf(NM);
  const complete = async () => ({ ok: true, text: "NOW: at the beach\nSAY: watch this!\nFRAME: a 30-year-old woman on a beach, phone at arm's length\nPROMPT: a 30-year-old woman films a selfie video on the beach, waves rolling in" });
  const D = new Date(2026, 11, 17, 15, 0);
  try {
    CM.save(dir, { video_style: styleId("FastH3 Omni") });
    const a = await S.prompt(core, { name: NM, kind: "video", now: D, complete });
    ok(a.ok && a.chain === false && !a.frame && !a.frameRefs && a.videoStyle === styleId("FastH3 Omni"), "their video style FastH3 Omni: no photo first (chain false, no FRAME) - its pictures go in as references", { chain: a.chain, frame: a.frame, vs: a.videoStyle });
    const b = await S.prompt(core, { name: NM, kind: "video", now: D, complete, override: true, video_style: styleId("pi-H3 (2 steps)") });
    ok(b.chain === true && /beach/.test(b.frame || ""), "Basic Settings' Override on + the docker on pi-H3: the photo first again (the docker's style decides)", { chain: b.chain });
    CM.save(dir, { video_style: "" });
    const c = await S.prompt(core, { name: NM, kind: "video", now: D, complete, video_style: styleId("FastH3 Omni") });
    ok(c.chain === false, "no style of their own + the prompt docker on FastH3 Omni: no photo first", c.chain);
    const d = await S.prompt(core, { name: NM, kind: "video", now: D, complete });
    ok(d.chain === true && !!d.frame, "no style anywhere: the photo first (3.437.0)", d.chain);
    const e = await S.prompt(core, { name: NM, kind: "image", now: D, complete });
    ok(e.chain === undefined && !e.frame, "a photo: no chain field at all");

    // ---- Tim: "i say open the fridge and it shows a random fridge, not the ones in the assets"
    const CP = require(path.join(ROOT, "lib/characterPictures")), md = require(path.join(ROOT, "lib/characterMind")).mindDir(NM);
    const fp = path.join(os.tmpdir(), "f450-" + process.pid + ".png"); fs.writeFileSync(fp, Buffer.from("89504e470d0a1a0a", "hex"));
    CP.add(md, "assets.info", "Fridge", fp, "closed.png"); CP.add(md, "assets.info", "Fridge", fp, "open.png");
    { const L = CP.list(md); CP.setState(md, L[0].id, "closed"); CP.setState(md, L[1].id, "open"); }
    const openId = CP.list(md).find((x) => x.state === "open").id;
    const kitchen = async () => ({ ok: true, text: "NOW: home\nSAY: here you go!\nFRAME: a 30-year-old woman in her kitchen\nPROMPT: a photo of a 30-year-old woman in her kitchen, smiling" });
    const turns = [{ role: "user", content: "open the fridge" }];
    const pi = await S.prompt(core, { name: NM, kind: "image", now: D, complete: kitchen, turns });
    ok(pi.things.some((t) => t.id === openId) && pi.refs.some((r) => r.url.includes(encodeURIComponent(openId)) && r.role === "object") && pi.refs.filter((r) => r.role === "person").length <= 1,
      "you say \"open the fridge\" (its prompt only says kitchen): a PHOTO gets HER open fridge's picture - one of her, then the fridge", pi.refs);
    CM.save(dir, { video_style: styleId("FastH3 Omni") });
    const pv = await S.prompt(core, { name: NM, kind: "video", now: D, complete: kitchen, turns });
    ok(pv.chain === false && pv.refs.some((r) => r.url.includes(encodeURIComponent(openId))), "…a VIDEO on FastH3 Omni: its open fridge among the references", pv.refs);
    CM.save(dir, { video_style: styleId("pi-H3 (2 steps)") });
    const pf = await S.prompt(core, { name: NM, kind: "video", now: D, complete: kitchen, turns });
    ok(pf.chain === true && (pf.frameRefs || []).some((r) => r.url.includes(encodeURIComponent(openId))), "…a video on a first-frame model: its photo first WITH the open fridge (the video starts on it)", pf.frameRefs);
    CM.save(dir, { video_style: "" }); try { fs.unlinkSync(fp); } catch (e) { /* gone */ }

    // ---- its pictures into its dataset, the prompt as the caption
    ok(DA.caption("a woman on a beach,\n  golden light\nNegative: blurry, text") === "a woman on a beach, golden light", "caption(): one line, the Negative part left out");
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ds450-")), src = path.join(tmp, "x.png");
    fs.writeFileSync(src, Buffer.from("89504e470d0a1a0a", "hex"));
    const r1 = DA.add(NM, src, "a 30-year-old woman on a beach, phone at arm's length", { at: D });
    const dd = C.datasetDir(NM);
    ok(r1 && /^made_20261217_150000\.png$/.test(r1.file) && fs.existsSync(path.join(dd, r1.file)) && fs.readFileSync(path.join(dd, r1.file.replace(".png", ".txt")), "utf8") === "a 30-year-old woman on a beach, phone at arm's length", "a picture -> dataset/made_<time>.png + the same-name .txt caption (the prompt)", r1);
    const r2 = DA.add(NM, src, "again", { at: D });
    ok(r2 && r2.file === "made_20261217_150000_2.png", "the same second: _2, nothing overwritten", r2);
    ok(DA.add(NM, path.join(tmp, "clip.mp4"), "x") === null, "a video: not into the dataset");
    CM.save(dir, { dataset_auto: false });
    ok(CM.read(dir).dataset_auto === false && DA.on(NM) === false && DA.add(NM, src, "off") === null, "☐ in 🎨 Their model: dataset_auto false - none added");
    CM.save(dir, { dataset_auto: true });
    ok(DA.on(NM) === true && CM.FIELDS.includes("dataset_auto"), "☑ again: on (and saved by the model route's FIELDS)");
    // the album adds it (what every finished 🤳 / 📷 goes through)
    const outDir = path.join(core.projDir(core.getConfig().project || "default"), "output");
    let albumOk = false;
    try {
      fs.mkdirSync(outDir, { recursive: true }); const on = "vid450_" + process.pid + ".png"; fs.copyFileSync(src, path.join(outDir, on));
      const A = require(path.join(ROOT, "lib/characterAlbum"));
      const j = A.add(NM, on, { shot: "selfie", prompt: "a selfie of a 30-year-old woman at the beach", src: path.join(outDir, on) });
      albumOk = j.ok && j.dataset && fs.readFileSync(path.join(dd, j.dataset.file.replace(".png", ".txt")), "utf8") === "a selfie of a 30-year-old woman at the beach";
      try { fs.unlinkSync(path.join(outDir, on)); } catch (e2) { /* gone */ }
    } catch (e) { albumOk = "crashed " + e.message; }
    ok(albumOk === true, "a finished selfie into the album -> into the dataset too, its prompt the caption", albumOk);
    fs.rmSync(tmp, { recursive: true, force: true });
  } catch (e) { ok(false, "crashed: " + (e.stack || e)); }
  try { C.remove(NM); } catch (e) { /* gone */ }

  // ---- the page: no photo row for a reference model, ref2va
  const js = fs.readFileSync(path.join(ROOT, "static/charselfie.js"), "utf8");
  ok(/const chain = k === "video" && !!j\.frame && j\.chain !== false;/.test(js) && /H\.drop\(photoRow, "no photo first/.test(js) && /once\.mode = "ref2va"/.test(js), "charselfie: chain false -> the photo row dropped, the video ref2va with its pictures");
  ok(/video_style: vsNow\(\), override: ovrNow\(\)/.test(js), "…it sends the docker's video style and Basic Settings' Override with the ask");
  ok(/class="mmds"/.test(fs.readFileSync(path.join(ROOT, "static/charmind.js"), "utf8")), "🎨 Their model: the ☑ for the dataset");
  console.log(`RESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
