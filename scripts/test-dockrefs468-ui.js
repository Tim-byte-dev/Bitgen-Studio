#!/usr/bin/env node
/* bitGen Studio 3.468.0 against the RUNNING app (+ a real browser). Tim (20 Dec, verbatim): "the wardrobe is still not working, so maybe we do
 * this, put the first 2 pics of the character in the reference docker. Then find her clothes in the wardrobe by id and put that in the
 * reference docker. then the prommpt should read girl in image1 wearing clothes in image3".
 *   A character with two dataset pictures and two red dresses (each pictured, the long one on). One picture of YOURS in the reference docker.
 *   ✨ quick prompt ▸ pick her ▸ 📷 clicked -> the REAL selfie lib (a stand-in LLM) -> the reference docker shows her two pictures + the long
 *   dress first, yours after; the prompt says "the woman in image 1 (image 2 is the same woman) wearing the red dress in image 3 … the mug in
 *   image 4"; the queue item's send (the real generateOne, startImageJob watched) has them in that order; a second 📷 swaps hers, never
 *   doubles them. Cleaned up at the end. */
"use strict";
const path = require("path");
const fs = require("fs");
const os = require("os");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
const ROOT = path.join(__dirname, "..");
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const NAME = "UI468 Lena Hart";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000" + "1f15c4890000000d49444154789c6360000002000001e221bc330000000049454e44ae426082", "hex");
(async () => {
  const Ch = require(path.join(ROOT, "lib", "characters.js")), core = require(path.join(ROOT, "lib", "core.js")), S = require(path.join(ROOT, "lib", "characterSelfie.js"));
  const M = require(path.join(ROOT, "lib", "characterMind.js")), L = require(path.join(ROOT, "lib", "characterLook.js")), CP = require(path.join(ROOT, "lib", "characterPictures.js")), CI = require(path.join(ROOT, "lib", "characterItems.js"));
  try { Ch.remove(NAME); } catch (e) { /* none */ }
  Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person", pronouns: "she", age: "24", notes: "long blonde hair", llm_file: "stand-in.gguf", bitgen: { speaksAs: "Lena" } }));
  const dd = Ch.datasetDir(NAME); fs.mkdirSync(dd, { recursive: true }); for (const f of ["a01.png", "a02.png", "a03.png"]) fs.writeFileSync(path.join(dd, f), PNG);
  const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "wardrobe.info"), "# my wardrobe\nRed dress | short cotton\nRed dress | long satin\n");
  const items = CI.sync(dir, "wardrobe.info"), tmp = path.join(os.tmpdir(), "ui468.png"); fs.writeFileSync(tmp, PNG);
  CP.add(dir, "wardrobe.info", "Red dress", tmp, "short.png", Date.now(), items[0].id); CP.add(dir, "wardrobe.info", "Red dress", tmp, "long.png", Date.now(), items[1].id);
  const longPic = CP.list(dir).find((x) => x.iid === items[1].id);
  const st0 = L.load(dir, Date.now()); st0.outfit = { text: "Red dress - long satin", id: items[1].id, since: Date.now(), why: "test" }; L.save(dir, st0);
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); } catch (e) { ds0 = null; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  const asks = [];
  await p.route("**/api/characters/selfie", async (r) => {
    const q = JSON.parse(r.request().postData() || "{}"); asks.push({ kind: q.kind, shot: q.shot, yours: q.yours || [] });
    const j = await S.prompt(core, { name: NAME, kind: q.kind, shot: q.shot, turns: q.turns || [], yours: q.yours, complete: async () => ({ ok: true, text: "NOW: coffee\nSAY: Morning!\nPROMPT: a photo of a young woman holding the mug from <Picture 1> on the couch, smiling" }) });
    await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(j) });
  });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3QuickPrompt && window.H3Selfie && window.H3Refs && window.H3Refs.putShot && typeof window.generateFrom === "function", null, { timeout: 90000 });
    await p.waitForTimeout(800);
    // one picture of YOURS in the reference docker (a mug)
    await ev(async () => { const blob = await (await fetch("/api/characters/" + encodeURIComponent("UI468 Lena Hart") + "/file/a03.png?from=dataset")).blob();
      const file = new File([blob], "mug.png", { type: "image/png" }); refs.length = 0; refs.push({ file, url: URL.createObjectURL(file), subject: 1, role: "object", roleOther: "", desc: "a blue mug" }); renderTray(); });
    await ev(() => { window.__gen = []; window.generateFrom = async (k, t) => { const o = window.H3GenOnce || {}; window.__gen.push({ k, t, once: o, refs: (o.refs || []).map((x) => ({ name: x.file && x.file.name, role: x.role })) }); }; });
    await ev(() => { if (!H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(true); }); await p.waitForTimeout(500);
    await p.locator("#qpWho").click(); await p.waitForSelector("#qpWhoPop", { timeout: 4000 }); await p.locator(`#qpWhoPop [data-who="${NAME}"]`).click();
    await p.waitForFunction((n) => H3QuickPrompt.state().who === n, NAME, { timeout: 6000 });
    await p.locator("#qpPhoto").click();
    await p.waitForFunction(() => window.__gen.length >= 1, null, { timeout: 20000 });
    const g1 = await ev(() => ({ k: window.__gen[0].k, t: window.__gen[0].t, refs: window.__gen[0].refs }));
    check("📷 asked with your mug as YOUR picture (never hers)", asks[0] && asks[0].yours.length === 1 && /mug/.test(asks[0].yours[0].name + asks[0].yours[0].desc), asks[0]);
    check("the shot's pictures: image 1, 2 = her first two pictures, image 3 = the LONG red dress (by its id)", g1.refs.length === 3 && g1.refs[0].name === "a01.png" && g1.refs[1].name === "a02.png" && g1.refs[2].role === "clothing" && g1.refs[2].name === longPic.file, [g1.refs, longPic && longPic.file]);
    check("the prompt: \"the young woman in image 1 (image 2 is the same woman) wearing the red dress in image 3\" … your mug is image 4",
      /the young woman in image 1 \(image 2 is the same woman\) wearing the red dress in image 3/.test(g1.t) && /mug in image 4/.test(g1.t) && !/\u27e6/.test(g1.t), g1.t);
    const dock = await ev(() => refs.map((r) => ({ name: r.file && r.file.name, shot: !!r.charShot })));
    check("the reference docker SHOWS them: her two + the dress first, your mug after", dock.length === 4 && dock.slice(0, 3).every((x) => x.shot) && dock[0].name === "a01.png" && dock[1].name === "a02.png" && dock[3].name === "mug.png" && !dock[3].shot, dock);
    check("…the tray draws all four", await ev(() => document.querySelectorAll("#tray .slot img").length) === 4 || await ev(() => mode === "t2va"), await ev(() => document.querySelectorAll("#tray .slot img").length));
    // the queue item's send: the real generateOne, the image job watched
    const sent = await ev(async () => { const seen = []; const keep = window.startImageJob; window.startImageJob = async () => { seen.push(refs.map((r) => (r.file && r.file.name) + (r.charShot ? "*" : ""))); return null; };
      try { await generateOne("image", "x", { once: window.__gen[0].once }); } finally { window.startImageJob = keep; } return { seen, after: refs.map((r) => (r.file && r.file.name) + (r.charShot ? "*" : "")) }; });
    check("sent in that order - hers first (its own set, the shown copies out while it goes), then your mug", sent.seen[0] && sent.seen[0].join() === `a01.png,a02.png,${longPic.file},mug.png`, sent);
    check("…and the dock as it was after it is sent", sent.after.join() === `a01.png*,a02.png*,${longPic.file}*,mug.png`, sent.after);
    // a second 📷: hers swapped, never doubled
    await p.locator("#qpPhoto").click();
    await p.waitForFunction(() => window.__gen.length >= 2, null, { timeout: 20000 });
    const dock2 = await ev(() => refs.map((r) => (r.file && r.file.name) + (r.charShot ? "*" : "")));
    check("a second 📷: her pictures swapped for the new ones - still 4 in the dock", dock2.length === 4 && dock2.filter((x) => x.endsWith("*")).length === 3 && dock2[3] === "mug.png", dock2);
    const saved = await ev(() => ({ m: projectState().references.images.map((x) => x.file), f: projectRefFiles(new FormData()).getAll("ref_images").map((x) => x.name) }));
    check("the project keeps only YOUR pictures - a shot's are shown, never saved with it (a reload would pile them up)", saved.m.join() === "mug.png" && saved.f.join() === "mug.png", saved);
    await ev(() => { refs.length = 0; renderTray(); });   // the dock as it was
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* gone */ }
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  if (ds0) { try { fs.writeFileSync(DSF, ds0); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
