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
    const a = await S.prompt(core, { name: NM, kind: "video", now: D, complete, noDress: true });
    ok(a.ok && a.chain === false && !a.frame && !a.frameRefs && a.videoStyle === styleId("FastH3 Omni"), "their video style FastH3 Omni: no photo first (chain false, no FRAME) - its pictures go in as references", { chain: a.chain, frame: a.frame, vs: a.videoStyle });
    // 3.482.0: noDress above = a picture style with no slots; with one, the reference model's video first makes ONE picture of them dressed
    const a2 = await S.prompt(core, { name: NM, kind: "video", now: D, complete });
    ok(a2.ok && a2.dressFirst === true && a2.chain === true && /plain light grey studio background/.test(a2.frame || "") && (a2.videoRefs || [])[0] && a2.videoRefs[0].role === "person", "3.482.0: FastH3 Omni with a picture style that takes pictures: their picture dressed first, then that picture as image 1 of the video", { chain: a2.chain, dressFirst: a2.dressFirst, videoRefs: a2.videoRefs });
    const b = await S.prompt(core, { name: NM, kind: "video", now: D, complete, override: true, video_style: styleId("pi-H3 (2 steps)") });
    ok(b.chain === true && /beach/.test(b.frame || ""), "Basic Settings' Override on + the docker on pi-H3: the photo first again (the docker's style decides)", { chain: b.chain });
    CM.save(dir, { video_style: "" });
    const c = await S.prompt(core, { name: NM, kind: "video", now: D, complete, video_style: styleId("FastH3 Omni"), noDress: true });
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
    const pv = await S.prompt(core, { name: NM, kind: "video", now: D, complete: kitchen, turns, noDress: true });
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
    ok(DA.add(NM, path.join(tmp, "clip.mp4"), "x") === null, "add(): a video is not a picture");
    // 3.451.3 (Tim: "use all the pictures and/or that are created for that character"): a video gives one still (a stand-in for ffmpeg here)
    const vid = path.join(tmp, "clip.mp4"); fs.writeFileSync(vid, "x");
    let askedAt = null; const still = path.join(tmp, "still.png");
    const rv = DA.addVideo(NM, vid, "a selfie video on the beach", { at: new Date(2026, 11, 17, 15, 1), extract: (f, t) => { askedAt = t; fs.copyFileSync(src, still); return still; } });
    ok(rv && /^made_20261217_150100\.png$/.test(rv.file) && askedAt === 1 && fs.readFileSync(path.join(dd, rv.file.replace(".png", ".txt")), "utf8") === "a selfie video on the beach (a still from the video)" && !fs.existsSync(still),
      "addVideo: a still at 1 s into the dataset, its caption the prompt (a still from the video); the temp frame removed", rv);
    ok(DA.addVideo(NM, vid, "x", { extract: () => null }) === null, "…no frame (ffmpeg could not): nothing, no error");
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

  // ---- 3.450.1 the wardrobe (Tim: "i think the wardrobe may also have this issue")
  const L = require(path.join(ROOT, "lib/characterLook"));
  const WL = [{ id: "w1", text: "Black dress - silk" }, { id: "w2", text: "Red dress - long, satin" }];
  ok((L.namedIn(WL, "wear your red dress") || {}).id === "w2" && (L.namedIn(WL, "in a long red satin dress") || {}).id === "w2" && (L.namedIn(WL, "the black dress") || {}).id === "w1",
    "namedIn: \"red\" counts (3 letters) - red dress is the red one, not the first dress in the wardrobe");
  const N = require(path.join(ROOT, "lib/characterNotes")), CP2 = require(path.join(ROOT, "lib/characterPictures"));
  const wcase = async (label, turns, text, want, kind) => {
    const WN = "Wd450 " + process.pid + " " + label.replace(/\W+/g, "").slice(0, 10);
    try { C.remove(WN); } catch (e) { /* none */ }
    C.writeProfile(Object.assign(C.blank(WN), { name: WN, type: "person", age: 30, llm_file: "stand-in.gguf" }));
    try {
      const sv = N.saveNote(WN, "wardrobe.info", { lines: [{ text: "Black dress", detail: "silk" }, { text: "Red dress", detail: "long, satin" }] });
      const md2 = require(path.join(ROOT, "lib/characterMind")).mindDir(WN), fp2 = path.join(os.tmpdir(), "w450-" + process.pid + ".png"); fs.writeFileSync(fp2, Buffer.from("89504e470d0a1a0a", "hex"));
      for (const l of sv.lines) CP2.add(md2, "wardrobe.info", l.text, fp2, l.text + ".png", undefined, l.id);
      L.save(md2, Object.assign(L.fresh(+D), { outfit: { text: "Black dress - silk", id: sv.lines[0].id, since: +D } }));   // she has the black one on
      const redPic = CP2.list(md2).find((x) => x.iid === sv.lines[1].id).id;
      const j = await S.prompt(core, { name: WN, kind, now: D, turns, complete: async () => ({ ok: true, text }) });
      const cl = (j.refs || []).concat(j.frameRefs || []).filter((r) => r.role === "clothing");
      const red = /^Red dress/.test((j.look && j.look.outfit) || "") && cl.some((r) => r.url.includes(encodeURIComponent(redPic)));
      ok(want === "red" ? red : (/^Black dress/.test(j.look.outfit) && !red), label + " [" + kind + "]", { outfit: j.look && j.look.outfit, clothing: cl.map((r) => r.why) });
    } catch (e) { ok(false, label + " crashed " + (e.stack || e)); }
    try { C.remove(WN); } catch (e) { /* gone */ }
  };
  for (const kind of ["image", "video"]) {
    await wcase("you ask \"wear your red dress\", her words never name it: the red dress on, its picture the clothing reference", [{ role: "user", content: "wear your red dress and send me a selfie" }], "NOW: bedroom\nSAY: Ta-da!\nPROMPT: a selfie of a 30-year-old woman in her bedroom, smiling", "red", kind);
    await wcase("her words say \"putting on my red dress\": the red one", [{ role: "user", content: "send me a selfie" }], "NOW: getting ready\nSAY: Putting on my red dress!\nPROMPT: a selfie of a 30-year-old woman in her bedroom", "red", kind);
    await wcase("only her PROMPT names it (\"wearing a red dress\"): the red one", [{ role: "user", content: "send me a selfie" }], "NOW: out\nSAY: Night out!\nPROMPT: a selfie of a 30-year-old woman wearing a red dress at a bar", "red", kind);
    await wcase("nothing names a dress: the black one stays on", [{ role: "user", content: "send me a selfie" }], "NOW: home\nSAY: Hi!\nPROMPT: a selfie of a 30-year-old woman on her sofa", "black", kind);
  }
  await wcase("\"her dress\" alone while the black one is on: it stays (a vague word never swaps the dress)", [{ role: "user", content: "send me a selfie" }], "NOW: home\nSAY: Hi!\nPROMPT: a selfie of a 30-year-old woman smoothing her dress", "black", "image");

  // ---- 3.450.2 Tim's log: "style: lora 1: flux_2_klein_9B/ccc_klein_9B_1.safetensors @ 0.8" on Riley's FastH3 video -> ComfyUI refused it
  const CL = require(path.join(ROOT, "lib/characterLoras"));
  const vst = (n) => ST.read(core.STYLES_DIR, "video").find((x) => x.name === n), ist = (n) => ST.read(core.STYLES_DIR, "image").find((x) => x.name === n);
  const LR = [{ path: "flux_2_klein_9B/ccc_klein_9B_1.safetensors", weight: 0.8 }, { path: "riley_look.safetensors", weight: 1 }, { path: "wan2.2/x_lora.safetensors", weight: 1 }];
  const fv = CL.fitting(LR, vst("FastH3 Omni"), "video", { cards: [] });
  ok(fv.loras.map((l) => l.path).join() === "riley_look.safetensors" && fv.dropped.map((d) => d.family).join() === "flux2,wan" && /left out of this video/.test(fv.note),
    "a FastH3 Omni video: her FLUX.2 Klein picture LoRA (and a Wan LoRA) left out, said why; a LoRA whose family is not known still rides", fv);
  const k9 = ist("FLUX.2 9B (verified)");
  ok(!k9 || CL.fitting(LR, k9, "image", { cards: [] }).loras.some((l) => /klein_9B/.test(l.path)), "…on a FLUX.2 Klein 9B picture the Klein LoRA rides (its own family)");
  ok(CL.fitting(LR, ist("Anima"), "image", { cards: [] }).loras.every((l) => !/klein|wan/.test(l.path)), "…on an Anima picture neither rides");
  ok(CL.fitting(LR, null, "video").loras.length === 3, "no style known: all ride (as before)");
  ok(CL.fitting([{ path: "my_klein.safetensors", weight: 1 }], vst("FastH3 Omni"), "video", { cards: [{ cat: "loras", name: "my_klein.safetensors", family: "flux2" }] }).loras.length === 0, "the 🧩 Model manager's card says its family (the name does not)");
  const RX = fs.readFileSync(path.join(ROOT, "routes/index.js"), "utf8");
  ok(/CL\.fitting\(cl\.loras, videoStyle, "video"\)/.test(RX) && /fitting\(charLoras, style, "image"\)/.test(RX) && /"\[character\] 🧬 " \+ charLoraNote/.test(RX), "/api/generate and /api/genimage filter their LoRAs; the video's log says which were left out");

  // ---- 3.451.2 🧬 each LoRA's family and whether ComfyUI has the file (his log: "Value not in list … flux_2_klein_9B/ccc_klein_9B_1")
  {
    const MCm = require(path.join(ROOT, "lib/modelCards")), keepList = MCm.list;
    MCm.list = () => ({ models: [], loras: [{ cat: "loras", name: "flux_2_klein_9B/ccc_klein_9B_v1.safetensors", family: "flux2" }, { cat: "loras", name: "riley_look.safetensors", family: "" }] });
    const LN = "Lora4512 " + process.pid; try { C.remove(LN); } catch (e) { /* none */ }
    C.writeProfile(Object.assign(C.blank(LN), { name: LN, type: "person" }));
    try {
      const CLx = require(path.join(ROOT, "lib/characterLoras")), ldir = require(path.join(ROOT, "lib/characterMind")).mindDir(LN); fs.mkdirSync(ldir, { recursive: true });
      CLx.add(ldir, { for: "self", path: "flux_2_klein_9B/ccc_klein_9B_1.safetensors", weight: 0.8 }); CLx.add(ldir, { for: "self", path: "riley_look.safetensors", weight: 1 });
      const R = {}; const app = { get(u, ...f) { R["GET " + u] = f.pop(); }, post(u, ...f) { R["POST " + u] = f.pop(); } };
      require(path.join(ROOT, "routes/characterLoras.js")).mount(app);
      const j = await new Promise((res) => { const r = { status() { return r; }, json(x) { res(x); } }; R["GET /api/characters/loras"]({ query: { name: LN } }, r); });
      const k = (j.loras || []).find((l) => /klein/.test(l.path)), mine = (j.loras || []).find((l) => /riley_look/.test(l.path));
      ok(k && k.found === false && k.family === "flux2" && /flux/i.test(k.familyLabel) && mine && mine.found === true, "🧬 list: the Klein LoRA's family (FLUX.2) and ComfyUI has no file of that name (found false) - riley_look is there", j.loras);
    } catch (e) { ok(false, "lora list crashed " + (e.stack || e)); }
    MCm.list = keepList; try { C.remove(LN); } catch (e) { /* gone */ }
    const cmx = fs.readFileSync(path.join(ROOT, "static/charmind.js"), "utf8");
    ok(/class="mlmiss"/.test(cmx) && /class="mlfam dim"/.test(cmx), "🧬 rows: \"⚠ ComfyUI has no LoRA called …\" and its family line");
  }

  // ---- 3.451.1 Tim: "the reference docker images are being ignored" - its LLM is told about his pictures
  const yl = S.yoursLines([{ n: 1, name: "my_sofa_4503.png", desc: "", role: "person" }, { n: 2, name: "x.png", desc: "her red handbag", role: "object" }]);
  ok(/TIM'S OWN PICTURES[\s\S]*<Picture 1>: my sofa\n<Picture 2>: her red handbag \(object\)/.test(yl) && S.yoursLines([]) === "", "yoursLines: each of Tim's pictures by its number - his words for it, else its file name - and its type", yl);
  const ix = fs.readFileSync(path.join(ROOT, "static/index.html"), "utf8");
  ok(/const yourSubj = yours && onceRefs\.length/.test(ix) && /r\.subject = yourSubj\[i\]/.test(ix), "index.html: your pictures their own subject while a character's shot is sent, put back after");

  // ---- the page: no photo row for a reference model, ref2va
  const js = fs.readFileSync(path.join(ROOT, "static/charselfie.js"), "utf8");
  ok(/const chain = k === "video" && !!j\.frame && j\.chain !== false;/.test(js) && /H\.forget\(photoRow\)/.test(js) && /once\.mode = "ref2va"/.test(js), "charselfie: chain false -> the photo row dropped, the video ref2va with its pictures");
  ok(/video_style: vsNow\(\), (image_style: isNow\(\), )?override: ovrNow\(\)/.test(js), "…it sends the docker's video style and Basic Settings' Override with the ask");
  ok(/class="mmds"/.test(fs.readFileSync(path.join(ROOT, "static/charmind.js"), "utf8")), "🎨 Their model: the ☑ for the dataset");
  console.log(`RESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
