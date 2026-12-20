#!/usr/bin/env node
/* bitGen Studio — 3.480.0 in a REAL browser: Tim (21 Dec) "when i ask for a selfie movie or movie it says ref2v needs at least 1 picture, but
 * it should already have the reference pictures". A character with a RefMod, an empty reference dock, a video its LLM describes nothing in
 * (no clothes, no things): ✨ quick prompt ▸ 🎥 and ▸ 📹 go all the way through the page's queue to POST /api/generate (answered here) - the
 * request carries her face picture (it sent NONE before: 3.454.3's "nothing described = no pictures", which the server refuses). */
"use strict";
const path = require("path");
const fs = require("fs");
const os = require("os");
const { execSync, spawnSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
const ROOT = path.join(__dirname, "..");
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const NAME = "UI480 Ava Lane";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 1200))); } };
(async () => {
  const Ch = require(path.join(ROOT, "lib", "characters.js")), core = require(path.join(ROOT, "lib", "core.js")), S = require(path.join(ROOT, "lib", "characterSelfie.js"));
  const M = require(path.join(ROOT, "lib", "characterMind.js")), CP = require(path.join(ROOT, "lib", "characterPictures.js"));
  try { Ch.remove(NAME); } catch (e) { /* none */ }
  Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person", pronouns: "she", age: "24", llm_file: "stand-in.gguf", bitgen: { speaksAs: "Ava" } }));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ui471-"));
  const pic = (f, c) => { spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=" + c + ":s=64x64", "-frames:v", "1", path.join(tmp, f)]); return path.join(tmp, f); };
  const dd = Ch.datasetDir(NAME); fs.mkdirSync(dd, { recursive: true }); fs.copyFileSync(pic("a01.png", "white"), path.join(dd, "a01.png")); fs.copyFileSync(pic("a02.png", "gray"), path.join(dd, "a02.png"));
  // her voice clip (the character's voices[] - the clips the StoryBoard's videos use)
  spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=220:duration=1", path.join(Ch.charDir(NAME), "ava_voice.wav")]);
  Ch.writeProfile(Object.assign(Ch.readProfile(NAME), { voices: ["ava_voice.wav"], refmod: "ui480_mod_1" }));
  const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "rooms.info"), "# rooms\nKitchen | bright\n");
  fs.writeFileSync(path.join(dir, "actions.info"), "# what I do\nSitting cross-legged\n");
  CP.add(dir, "rooms.info", "Kitchen", pic("kitchen.png", "yellow"), "kitchen.png", Date.now());
  CP.add(dir, "actions.info", "Sitting cross-legged", pic("pose.png", "green"), "pose.png", Date.now());
  const OUT = "ui480_photo_" + process.pid + ".png"; fs.copyFileSync(pic("photo.png", "red"), path.join(core.pDir("output"), OUT));
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); fs.unlinkSync(DSF); } catch (e) { ds0 = null; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  let jobId = "";
  await p.route("**/api/characters/selfie", async (r) => {
    const q = JSON.parse(r.request().postData() || "{}");
    const j = await S.prompt(core, { name: NAME, kind: q.kind, shot: q.shot, turns: q.turns || [], yours: q.yours, video_style: q.video_style || "", complete: async () => ({ ok: true, text: "NOW: nothing\nSAY: Hi Tim!\nFRAME: a selfie of a young woman smiling\nPROMPT: a young woman films a selfie video, she waves" }) });
    await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(j) });
  });
  await p.route("**/api/jobs/j471", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: "j471", status: "done", outputs: [OUT], output: OUT }) }));

  const gens = [];
  await p.route("**/api/comfy/status", (r) => r.fulfill({ status: 200, contentType: "application/json", body: '{"reachable":true,"backend":"comfy"}' }));
  await p.route("**/api/genimage", (r) => { gens.push({ kind: "image", body: (r.request().postData() || "").length }); r.fulfill({ status: 200, contentType: "application/json", body: '{"id":"img1"}' }); });
  await p.route("**/api/jobs/img1", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: "img1", status: "done", outputs: [OUT], output: OUT }) }));
  await p.route("**/api/generate", (r) => { const pd = r.request().postDataBuffer() ? r.request().postDataBuffer().toString("latin1") : ""; const refsN = (pd.match(/name="references"/g) || []).length; const mode = (/name="mode"\r\n\r\n([^\r]*)/.exec(pd) || [])[1]; gens.push({ kind: "video", refs: refsN, mode }); r.fulfill({ status: 200, contentType: "application/json", body: '{"id":"vid1"}' }); });
  await p.route("**/api/jobs/vid1", (r) => r.fulfill({ status: 200, contentType: "application/json", body: '{"id":"vid1","status":"done","outputs":["x.mp4"],"output":"x.mp4"}' }));
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3QuickPrompt && window.H3Selfie, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { window.H3ModelsFound = null; window.H3PiH3 = null; refs.length = 0; renderTray(); });
    const vs = await ev(() => { const s = document.getElementById("videoStyleSel"); const o = [...s.options].find((x) => /H3_Video_Ref/.test(x.textContent)); if (o) { s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true })); } return o ? o.textContent : ""; });
    check("the fixture: the H3_Video_Ref video style, an empty reference dock", /H3_Video_Ref/.test(vs) && (await ev(() => refs.length)) === 0, vs);
    await ev(() => { if (!H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(true); }); await p.waitForTimeout(500);
    await p.locator("#qpWho").click(); await p.waitForSelector("#qpWhoPop", { timeout: 4000 }); await p.locator(`#qpWhoPop [data-who="${NAME}"]`).click();
    await p.waitForTimeout(400);
    for (const [btn, what] of [["#qpVSelfie", "🎥 a video selfie"], ["#qpVideo", "📹 your video of her"]]) {
      gens.length = 0;
      await p.locator(btn).click();
      for (let i = 0; i < 60 && !gens.some((g) => g.kind === "video"); i++) await p.waitForTimeout(500);
      const v = gens.find((g) => g.kind === "video");
      check(what + " (her RefMod, nothing described): POST /api/generate goes ref2va WITH her face picture - not none", v && v.mode === "ref2va" && v.refs >= 1, gens);
      await p.waitForTimeout(1500);
    }
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  try { fs.unlinkSync(path.join(core.pDir("output"), OUT)); } catch (e) { /* gone */ }
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* gone */ }
  if (ds0) fs.writeFileSync(DSF, ds0);
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
