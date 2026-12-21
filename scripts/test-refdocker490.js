#!/usr/bin/env node
/* 3.490.0 - Tim (21 Dec): "yes, please let all characters see whats in the reference docker, it will be more useful than explaining some
 * content. if i want my logo, he can get if from the reference docker". lib/refDocker.js (the docker from the project; each picture's look -
 * Tim's words, else the 👁 vision model's, cached), lib/characterMind.js (every character's talk told), lib/designTheme.js withRefs +
 * lib/editorAgentTools.js (a 🎯 design can place them - /projrefs/images/…), static pages flush the docker before a talk. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const RD = require(path.join(ROOT, "lib", "refDocker.js")), DT = require(path.join(ROOT, "lib", "designTheme.js"));
const T = fs.mkdtempSync(path.join(os.tmpdir(), "refdock490-")), PN = "P490";
const fake = { getProject: () => PN, projDir: () => T, prjPath: () => path.join(T, PN + ".prj") };
const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex");
(async () => {
  const C = require(path.join(ROOT, "lib", "characters.js")), M = require(path.join(ROOT, "lib", "characterMind.js")), core = require(path.join(ROOT, "lib", "core.js"));
  const NAME = "Kev490 " + process.pid; let made = false;
  try {
    fs.mkdirSync(path.join(T, "reference", "images"), { recursive: true });
    for (const f of ["tiger_logo.png", "shopfront.jpg"]) fs.writeFileSync(path.join(T, "reference", "images", f), PNG);
    fs.writeFileSync(fake.prjPath(), JSON.stringify({ references: { images: [{ file: "tiger_logo.png", role: "object", desc: "my Tiger Art logo, orange on black" }, { file: "shopfront.jpg", role: "object", desc: "" }, { file: "gone.png", desc: "x" }] } }));
    const L = RD.list(fake);
    check("list: the docker's pictures from the project in its order (a missing file left out)", L.map((r) => r.file).join() === "tiger_logo.png,shopfront.jpg" && L[0].desc === "my Tiger Art logo, orange on black" && L[1].n === 2, L);
    let asked = 0;
    const descr = async (files) => { asked++; return ["The image shows a shop front with a red awning and a window full of art"]; };
    const L2 = await RD.looks(fake, L, { describe: descr });
    check("looks: Tim's own words first; a picture with none described by the 👁 model (\"the image shows\" cut off), the answer cached", L2[0].look === "my Tiger Art logo, orange on black" && /^a shop front with a red awning/.test(L2[1].look) && asked === 1 && fs.existsSync(path.join(T, "reference", "images", "_looks.json")), L2);
    const L3 = await RD.looks(fake, L, { describe: async () => { asked++; return ["other"]; } });
    check("…the next time from the cache (the model not asked again)", asked === 1 && /red awning/.test(L3[1].look));
    const L4 = await RD.looks(fake, L, { describeNone: true }); fs.unlinkSync(path.join(T, "reference", "images", "_looks.json"));
    const L5 = await RD.looks(fake, L, { describeNone: true });
    check("…no model / out of time: by its name", !L5[1].look && /its name: shopfront/.test(RD.talkBlock(L5)), RD.talkBlock(L5));
    const bad = async () => { asked++; throw new Error("no vision model"); }; const k0 = asked;
    await RD.looks(fake, L, { describe: bad }); await RD.looks(fake, L, { describe: bad });
    check("…a picture the 👁 model could not describe is not asked again for 10 minutes (a talk never waits on it twice)", asked === k0 + 1); RD._failed.clear();
    const tb = RD.talkBlock(L2);
    check("talkBlock: TIM'S REFERENCE DOCKER - each <Picture n>, its file, what it shows; \"my logo\" means one of these", /TIM'S REFERENCE DOCKER/.test(tb) && /<Picture 1> tiger_logo\.png: my Tiger Art logo/.test(tb) && /<Picture 2> shopfront\.jpg: a shop front/.test(tb) && /"my logo"/.test(tb) && RD.talkBlock([]) === "", tb);
    // every character's talk
    C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, type: "person", llm_file: "x.gguf" })); made = true;
    const list0 = RD.list; RD.list = () => L;   // the talk reads the current project's docker - here the test's
    let seen = null;
    try { await M.talk(core, { name: NAME, text: "put my logo on a poster", turns: [], describeRefs: descr, complete: async (y) => { seen = y; return { ok: true, text: "On it." }; }, agentRun: async () => ({ ok: true, text: "On it.", steps: [] }) }); }
    finally { RD.list = list0; }
    check("a character's talk: its model is told what is in the reference docker (his logo by his words)", seen && /TIM'S REFERENCE DOCKER[\s\S]*tiger_logo\.png: my Tiger Art logo/.test(seen.messages[0].content), seen && seen.messages[0].content.slice(-600));
    // designs
    const pics = RD.designPictures(L2), th = DT.withRefs(null, pics), spec = { layers: [{ type: "image", src: "p1" }, { type: "image", src: "/projrefs/images/tiger_logo.png" }, { type: "image", src: "https://x.com/a.png" }] };
    DT.resolvePictures(spec, th);
    check("designs: the docker's pictures first (p1 = the logo) at /projrefs/images/…; the designer told \"PICTURES YOU CAN USE\" without a website theme; addresses outside bitGen dropped",
      th.source === "refs" && pics[0].src === "/projrefs/images/tiger_logo.png" && spec.layers[0].src === "/projrefs/images/tiger_logo.png" && spec.layers[1].src === "/projrefs/images/tiger_logo.png" && spec.layers[2].src === undefined
      && /PICTURES YOU CAN USE[\s\S]*p1: Tim's reference picture 1 \(tiger_logo\.png\): my Tiger Art logo/.test(DT.block(th)) && !/THEME FROM THE WEBSITE/.test(DT.block(th)), { spec, block: DT.block(th) });
    const site = { source: "site", host: "tigerart.com.au", palette: ["#000000"], fonts: [], pictures: [{ src: "/api/design/source?f=a.png", desc: "site pic" }] };
    check("…with a website theme too: the docker's pictures before the site's", DT.withRefs(site, pics).pictures[0].src === pics[0].src && DT.withRefs(site, pics).pictures[2].src === "/api/design/source?f=a.png");
    const EA = fs.readFileSync(path.join(ROOT, "lib", "editorAgentTools.js"), "utf8"), PD = fs.readFileSync(path.join(ROOT, "ext", "imageeditdock", "pcdesign.js"), "utf8"), PT = fs.readFileSync(path.join(ROOT, "ext", "promptdock", "pttalk.js"), "utf8"), QC = fs.readFileSync(path.join(ROOT, "static", "quickchat.js"), "utf8");
    check("the design tool adds them; the image editor accepts /projrefs/images/ pictures; both talk views flush the docker first", /theme = DT\.withRefs\(theme, RD\.designPictures\(L\)\)/.test(EA) && /\^\\\/projrefs\\\/images\\\//.test(PD) && /await refsNow\(\);/.test(PT) && /H3RefKeep[\s\S]{0,120}K\.save\(\)/.test(QC));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  finally {
    if (made) { try { fs.rmSync(M.mindDir(NAME), { recursive: true, force: true }); } catch (e) { /* left */ } try { C.remove(NAME); } catch (e) { /* left */ } }
    fs.rmSync(T, { recursive: true, force: true });
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
