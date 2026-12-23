#!/usr/bin/env node
/* 3.465.0 - Tim (19 Dec): "the wardrobe still doesn't add to refs, i am using krea2, should i change to qwen2.1?" - the Krea 2 styles take no
 * reference pictures (no LoadImage in their graph), so every reference was dropped without a word. Offered, then picked the same day: a
 * warning on the Queue row when a style drops reference pictures. And the bug under it: the page decided whether to send the pictures from the
 * prompt docker's style - a character on qwen2_1 shot with the docker on Krea 2 had its pictures left out before they were sent.
 *   lib/refDrop.js usedOf / note; routes/index.js /api/genimage -> job.params.ref_warning (+ the log); lib/characterModel.js styleWins /
 *   effective + GET /api/characters/model/effective; static/index.html startImageJob (the character's style decides, refs_offered);
 *   static/queuerun.js warnText / warnLine on the Queue card and the job row. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const L = (f) => require(path.join(ROOT, "lib", f));
const RD = L("refDrop.js"), CM = L("characterModel.js"), core = L("core.js"), S = L("styles.js"), C = L("characters.js"), M = L("characterMind.js"), BU = L("basicUse.js");
const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a3c10000000049454e44ae426082", "hex");
const ID = process.pid, made = [], NAME = `RefDrop465 Ava ${ID}`;
(async () => {
  const keepUse = BU.get();
  try {
    // ---- 1. the pure parts
    check("usedOf: a style that takes none uses none", RD.usedOf({ takes: false, slots: 0, sent: 3 }) === 0);
    check("usedOf: an edit graph uses as many as its slots", RD.usedOf({ takes: true, slots: 1, sent: 3 }) === 1 && RD.usedOf({ takes: true, slots: 4, sent: 2 }) === 2);
    check("usedOf: a Klein swap counts the swapped graph's slots; max caps it", RD.usedOf({ takes: true, slots: 0, swapSlots: 4, sent: 6 }) === 4 && RD.usedOf({ takes: true, slots: 12, sent: 12, max: 10 }) === 10);
    const n1 = RD.note("Krea 2 Turbo", 3, 0, false);
    check("note: \"⚠ Krea 2 Turbo takes no reference pictures - 3 left out (…)\", pointing at a style with slots / 🎨 Their model", /^⚠ Krea 2 Turbo takes no reference pictures - 3 left out \(only the words reach it; .*🎨 Their model\)$/.test(n1), n1);
    const n2 = RD.note("FLUX.1 Kontext edit", 3, 1, true);
    check("note: \"⚠ … takes 1 reference picture - 2 left out (the last 2 …)\"", n2 === "⚠ FLUX.1 Kontext edit takes 1 reference picture - 2 left out (the last 2 in the reference dock)", n2);
    const n3 = RD.note("Krea 2 Turbo", 2, 0, false, true);
    check("note: a character's own style put aside by Override + ☑ Use model - the warning says that, not \"set one in 🎨 Their model\"", /Override with ☑ Use model is on, so the character's own 🎨 picture style is not used - untick Use model to use it\)$/.test(n3) && !/set one in its/.test(n3), n3);
    check("note: nothing left out / nothing offered = no warning", RD.note("x", 2, 2, true) === "" && RD.note("x", 0, 0, false) === "");
    check("styleWins: Override off = their style; on + ☐ Use model = theirs; on + ☑ Use model = the docker's", CM.styleWins({ style_id: "q" }, false, true) === "q" && CM.styleWins({ style_id: "q" }, true, true) === "q" && CM.styleWins({ style_id: "q" }, true, false) === "" && CM.styleWins({ style_id: "" }, false, true) === "");
    const R = fs.readFileSync(path.join(ROOT, "routes", "index.js"), "utf8");
    check("…the same rule /api/genimage applies (has && ovr: theirs only when charW.theirModel; else theirs when set)",
      /if \(has && ovr\) \{ charModelNote = charW\.note;[^\n]*\n\s*if \(charW\.theirModel && \(cm\.style_id \|\| cm\.model\)\) \{[^\n]*if \(cm\.style_id\) b\.style_id = cm\.style_id;/.test(R)
      && /else if \(has\) \{ if \(cm\.style_id \|\| cm\.model\) \{ delete b\.model; delete b\.mm_override; \} if \(cm\.style_id\) b\.style_id = cm\.style_id;/.test(R));
    // ---- 2. the page
    const H = fs.readFileSync(path.join(ROOT, "static", "index.html"), "utf8");
    check("startImageJob: a character's shot asks which style it renders with, and THAT style's slots decide the pictures", /\/api\/characters\/model\/effective\?kind=image&name=/.test(H) && /const slots = styleImgSlots\[sid\] \|\| 0;/.test(H) && /styleRefCapable\[sid\]/.test(H) && /styleRefsOptional\[sid\]/.test(H) && !/const slots = styleImgSlots\[id\] \|\| 0;/.test(H));
    check("startImageJob: refs_offered = the pictures in the reference dock", /if \(refs\.length && !dz\) body\.refs_offered = refs\.length;/ /* 3.528.0: not for a design's picture */.test(H));
    check("the Queue card (running and done) and the job row show the warning", /QueueRun\.warnLine\(el, liveJobsById\[it\.jobId\] \|\| null\)/.test(H) && /QueueRun\.warnLine\(el, j\);/.test(H) && /\.gqwarn \{/.test(H));
    const QR = require(path.join(ROOT, "static", "queuerun.js")), Qs = fs.readFileSync(path.join(ROOT, "static", "queuerun.js"), "utf8");
    check("queuerun: warnText reads job.params.ref_warning; paint() puts the line on the running card", QR.warnText({ params: { ref_warning: "⚠ x" } }) === "⚠ x" && QR.warnText(null) === "" && /warnLine\(box, job\);/.test(Qs));
    // ---- 3. through the real route (a stand-in render queue)
    const express = require("express"), app = express(); app.use(express.json());
    require(path.join(ROOT, "routes", "index.js")).mount(app);
    const host = ["127", "0", "0", "1"].join("."), srv = app.listen(0, host); await new Promise((ok) => srv.once("listening", ok));
    const url = `http://${host}:${srv.address().port}`;
    const realMake = core.makeJob; let job = null;
    core.makeJob = (params) => { job = { id: "refdrop465", params, log: [], status: "queued" }; return job; };
    const styleBy = (rx) => S.read(core.STYLES_DIR, "image").find((s) => rx.test(String(s.name || "")));
    const krea = styleBy(/^Krea 2 Turbo$/), kontext = styleBy(/^FLUX\.1 Kontext edit$/), kleinEdit = styleBy(/^FLUX 3 Klein edit$/), klein = styleBy(/^FLUX 3 Klein$/);
    const imgDir = core.pDir("images"); fs.mkdirSync(imgDir, { recursive: true });
    const pics = [1, 2, 3].map((i) => { const n = `refdrop465_${ID}_${i}.png`; fs.writeFileSync(path.join(imgDir, n), PNG); made.push(path.join(imgDir, n)); return n; });
    const gen = async (b) => { job = null; const r = await fetch(url + "/api/genimage", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ prompt: "a woman in a red dress on a lounge", batch: 1 }, b)) }); return { r, j: await r.json().catch(() => ({})) }; };
    try {
      check("the shipped styles are there (Krea 2 Turbo, FLUX.1 Kontext edit, FLUX 3 Klein edit, FLUX 3 Klein)", !!(krea && kontext && kleinEdit && klein), [!!krea, !!kontext, !!kleinEdit, !!klein]);
      let g = await gen({ style_id: krea.id, refs_offered: 3 });
      check("Krea 2 Turbo with 3 pictures in the dock (the page sent none): the job says \"⚠ Krea 2 Turbo takes no reference pictures - 3 left out\" - on the row and in the log",
        g.r.ok && job && /^⚠ Krea 2 Turbo takes no reference pictures - 3 left out/.test(job.params.ref_warning || "") && (job.params.workflow_note || "").startsWith(job.params.ref_warning), { status: g.r.status, j: g.j, w: job && job.params.ref_warning, n: job && job.params.workflow_note });
      g = await gen({ style_id: kontext.id, images: pics, refs_offered: 3 });
      check("FLUX.1 Kontext edit (1 slot) with 3 sent: \"takes 1 reference picture - 2 left out\"", g.r.ok && job && job.params.ref_warning === "⚠ FLUX.1 Kontext edit takes 1 reference picture - 2 left out (the last 2 in the reference dock)", { status: g.r.status, j: g.j, w: job && job.params.ref_warning });
      g = await gen({ style_id: kleinEdit.id, images: pics.slice(0, 2), refs_offered: 2 });
      check("FLUX 3 Klein edit (4 slots) with 2: no warning", g.r.ok && job && !job.params.ref_warning, { status: g.r.status, j: g.j, w: job && job.params.ref_warning });
      g = await gen({ style_id: klein.id, images: pics.slice(0, 2), refs_offered: 2 });
      check("FLUX 3 Klein (text-to-image, swapped to its edit graph): its 4 slots count - no warning", g.r.ok && job && !job.params.ref_warning && /klein/i.test(job.params.workflow || ""), { status: g.r.status, j: g.j, w: job && job.params.ref_warning, wf: job && job.params.workflow });
      // ---- 4. a character with its own picture style
      C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, type: "person", llm_file: "stand-in.gguf" }));
      CM.save(M.mindDir(NAME), { image_style: kleinEdit.id });
      BU.set(Object.assign({}, keepUse, { image_model: true }));
      let e = await (await fetch(`${url}/api/characters/model/effective?kind=image&name=${encodeURIComponent(NAME)}&dock=${krea.id}&ovr=0`)).json();
      check("GET /api/characters/model/effective: their 🎨 picture style (FLUX 3 Klein edit), not the docker's Krea 2", e.ok && e.style_id === kleinEdit.id && e.theirs === true, e);
      e = await (await fetch(`${url}/api/characters/model/effective?kind=image&name=${encodeURIComponent(NAME)}&dock=${krea.id}&ovr=1`)).json();
      check("…Override on with ☑ Use model: the docker's (Basic Settings decide)", e.ok && e.style_id === krea.id && e.theirs === false, e);
      BU.set(Object.assign({}, keepUse, { image_model: false }));
      e = await (await fetch(`${url}/api/characters/model/effective?kind=image&name=${encodeURIComponent(NAME)}&dock=${krea.id}&ovr=1`)).json();
      check("…Override on with ☐ Use model: theirs", e.ok && e.style_id === kleinEdit.id, e);
      BU.set(Object.assign({}, keepUse, { image_model: true }));
      g = await gen({ style_id: krea.id, character: NAME, refs_offered: 2, basic_override: true });
      check("a shot of theirs with Override + ☑ Use model on: the docker's Krea 2 - and the warning says Override put their own style aside", g.r.ok && job && job.params.style_id === krea.id && /Override with ☑ Use model is on, so the character's own 🎨 picture style is not used/.test(job.params.ref_warning || ""), { status: g.r.status, j: g.j, st: job && job.params.style_id, w: job && job.params.ref_warning });
      BU.set(keepUse);
      g = await gen({ style_id: krea.id, character: NAME, images: pics.slice(0, 2), refs_offered: 2 });
      check("a shot of theirs with the docker on Krea 2: renders with their style, its pictures sent and used - no warning", g.r.ok && job && job.params.style_id === kleinEdit.id && (job.params.images || []).length === 2 && !job.params.ref_warning, { status: g.r.status, j: g.j, st: job && job.params.style_id, n: job && (job.params.images || []).length, w: job && job.params.ref_warning });
    } finally { core.makeJob = realMake; srv.close(); }
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally {
    BU.set(keepUse);
    try { C.remove(NAME); } catch (e) { /* gone */ }
    for (const f of made) { try { fs.unlinkSync(f); } catch (e) { /* gone */ } }
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
