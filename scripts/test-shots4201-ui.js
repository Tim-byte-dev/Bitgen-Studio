#!/usr/bin/env node
/* bitGen Studio 3.420.1 against the RUNNING app (+ a real browser): 📷 / 📹 FIXED. Tim (16 Dec, verbatim): "take photo doesn't work properly,
 * it mixes 2 photos,take video doesn't start generating".
 *   Two causes: (1) the image editor / Sketcher took the prompt docker's Generate (window.H3TakeGenerate - an edit of the picture open
 *   there, or its own run) - a character's shot never goes there now; (2) a picture got every reference (her last selfie, her photo, a
 *   dataset picture …) and a picture style that edits blends them - a picture now gets ONE.
 *   The test: an editor that would take every Generate (H3TakeGenerate stand-in) - 📷 and 📹 still go to the prompt docker's queue
 *   (its "[generate] Image / Video · …" line), the editor is never asked; 📷 carries one reference; a plain Generate is still the
 *   editor's. Her words from a stand-in LLM through the real lib. No ComfyUI here: the render itself then stops, as any would. */
"use strict";
const path = require("path");
const fs = require("fs");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
const ROOT = path.join(__dirname, "..");
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const NAME = "UI4201 Ada Quinn";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000" + "1f15c4890000000d49444154789c6360000002000001e221bc330000000049454e44ae426082", "hex");
(async () => {
  const Ch = require(path.join(ROOT, "lib", "characters.js")), core = require(path.join(ROOT, "lib", "core.js")), S = require(path.join(ROOT, "lib", "characterSelfie.js")), M = require(path.join(ROOT, "lib", "characterMind.js"));
  try { Ch.remove(NAME); } catch (e) { /* none */ }
  Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person", pronouns: "she", age: "33", notes: "wavy copper hair", llm_file: "stand-in.gguf", bitgen: { speaksAs: "Ada" } }));
  const dd = Ch.datasetDir(NAME); fs.mkdirSync(dd, { recursive: true }); for (const f of ["a01.png", "a02.png"]) fs.writeFileSync(path.join(dd, f), PNG);
  // a last selfie on file (the same look) - before 3.420.1 it rode WITH her photo into a picture
  const mdir = M.mindDir(NAME); fs.mkdirSync(mdir, { recursive: true }); fs.writeFileSync(path.join(mdir, "last_selfie.png"), PNG);
  require(path.join(ROOT, "lib", "characterLook.js")).selfieMade(mdir, "last_selfie.png", "a selfie", Date.now() - 60000);
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); } catch (e) { ds0 = null; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  await p.route("**/api/characters/selfie", async (r) => {
    const q = JSON.parse(r.request().postData() || "{}");
    const j = await S.prompt(core, { name: NAME, kind: q.kind, shot: q.shot, turns: [], complete: async () => ({ ok: true, text: "NOW: nothing\nSAY: Ready!\nPROMPT: a photo of a 33-year-old woman in a garden" }) });
    await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(j) });
  });
  const closeNote = () => ev(() => { const d = document.getElementById("notedlg"); if (d && d.open) d.close(); });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3QuickPrompt && window.H3Selfie && typeof window.generateFrom === "function", null, { timeout: 90000 });
    await p.waitForTimeout(800);
    // an editor that takes EVERY Generate (as the image editor does in Edit mode / with a selection); the real generateFrom watched
    await ev(() => { window.__taken = []; window.H3TakeGenerate = (gm, t) => { window.__taken.push(gm); return true; };
      window.__sent = []; const real = window.generateFrom; window.generateFrom = async (k, t, o) => { const g = window.H3GenOnce || {}; window.__sent.push({ k, refs: (g.refs || []).map((x) => x.file && x.file.name) }); return real(k, t, o); }; });
    await ev(() => { if (!H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(true); }); await p.waitForTimeout(500);
    await p.locator("#qpWho").click(); await p.waitForSelector("#qpWhoPop", { timeout: 4000 }); await p.locator(`#qpWhoPop [data-who="${NAME}"]`).click();
    await p.waitForFunction((n) => H3QuickPrompt.state().who === n, NAME, { timeout: 6000 });
    const logLen = () => ev(() => (document.getElementById("log") || {}).textContent.length || 0);
    const logSince = (n) => ev((m) => document.getElementById("log").textContent.slice(m), n);
    let l0 = await logLen();
    await p.locator("#qpPhoto").click();
    await p.waitForFunction((m) => /\[generate\] Image · /.test(document.getElementById("log").textContent.slice(m)), l0, { timeout: 20000 });
    await closeNote();
    const s1 = await ev(() => window.__sent[0]);
    check("📷 with an editor open that takes Generates: it goes to the prompt docker's queue (\"[generate] Image · …\"), the editor is never asked", (await ev(() => window.__taken.length)) === 0 && /\[generate\] Image · a photo of (?:a|the) 33-year-old woman/.test(await logSince(l0)));
    check("3.468.0 …and carries her first two pictures (Tim: \"put the first 2 pics of the character in the reference docker\") - never the last selfie", s1 && s1.k === "image" && s1.refs.length === 2 && /^a01\.png$/.test(s1.refs[0]) && s1.refs.every((n) => !/last_selfie/.test(n)), s1);
    // 3.437.0: 📹 = Tim's photo of her first, then the video fl2va from it - the photo "renders" here (a stand-in job with a real picture)
    const OUT = "ui4201_take_" + process.pid + ".png", outF = path.join(core.pDir("output"), OUT); fs.writeFileSync(outF, PNG);
    await p.route("**/api/genimage", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, id: "ui4201ph" }) }));
    await p.route(/\/api\/generate$/, (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, id: "ui4201vid" }) }));
    await p.route("**/api/jobs/ui4201vid", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: "ui4201vid", status: "done", outputs: ["ui4201.mp4"], output: "ui4201.mp4" }) }));
    // no ComfyUI here: its start, the preflight and the models check stood in (as test-negprompt-ui) so the photo is sent
    await ev(() => { ensureComfyReady = async () => true; comfyPreflight = async () => null; if (window.H3ModelsFound) H3ModelsFound.ensure = async () => true; });
    await p.route("**/api/jobs/ui4201ph", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: "ui4201ph", status: "done", outputs: [OUT], output: OUT }) }));
    l0 = await logLen();
    await p.locator("#qpVideo").click();
    try { await p.waitForFunction(() => GQ.items.some((x) => x.mode === "video" && !x.hold && !/^(waiting|running)$/.test(x.status)), null, { timeout: 30000 }); }
    catch (e) { console.log("FAIL: the video did not start - the queue: " + JSON.stringify(await ev(() => GQ.items.map((x) => [x.mode, x.status, x.error])))); throw e; }
    await closeNote();
    const s2 = await ev(() => window.__sent[1]), s3 = await ev(() => window.__sent[2]);
    try { fs.unlinkSync(outF); } catch (e) { /* gone */ }
    check("📹 with the same editor: its photo, then its video, both in the prompt docker's queue (\"[generate] Image / Video · …\"), the editor never asked",
      (await ev(() => window.__taken.length)) === 0 && (await ev(() => GQ.items.filter((x) => x.mode === "video").every((x) => x.status === "done") && GQ.items.some((x) => x.mode === "image" && /a photo of (?:a|the) 33-year-old person (?:in image 1 (?:\(image 2 is the same person\) )?|\(face in image 1, body in image 2\) )?taken by a friend/.test(x.text) && x.status === "done")))
      && s2 && s2.k === "image" && s3 && s3.k === "video", [s2, s3]);
    check("…the photo carries her two pictures (as 📷, 3.468.0), the video only that photo (its first frame - fl2va)", s2.refs.length === 2 /* 3.468.0: her two */ && s3.refs.length === 1 && s3.refs[0] === OUT, [s2.refs, s3.refs]);
    await p.waitForFunction(() => typeof genBusy !== "undefined" && !genBusy, null, { timeout: 20000 });   // the queue settled (a plain Generate waits for it)
    await ev(() => generateFrom("image", "a plain picture")); await p.waitForTimeout(400); await closeNote();
    check("a plain Generate (no character) is still the editor's", (await ev(() => window.__taken.join())) === "image");
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  if (ds0) { try { fs.writeFileSync(DSF, ds0); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
