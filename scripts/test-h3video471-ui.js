#!/usr/bin/env node
/* bitGen Studio 3.471.0 against the RUNNING app (+ a real browser). Tim (20 Dec, verbatim): "2 clothes as described-worked,asset add to pic
 * with 2 clothes worked, when generating a video, remove the character and clothes from the reference docker after generating the image to
 * use as reference put the new image into the reference docker, use <subject1> is the person <picture1>, the location is in <picture(2)> the
 * pose is in <picture3>, <picture4> will be the users picture + refmod + voice .. for minimax h3 video".
 *   A character with two pictures, a kitchen and an action (each pictured), a voice clip. One picture of YOURS in the dock. ✨ quick prompt ▸
 *   🎥: the photo first (her pictures) -> it "finishes" -> the reference docker shows the photo, the kitchen, the pose (her pictures gone),
 *   then your mug; the video goes ref2va with those (subject 1 person, subject 2 the place, subject 1's pose), its words "<Picture 1>" …,
 *   charVoice on. Then POST /api/generate with char_voice: the job carries her voice clip as a reference sound. Cleaned up at the end. */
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
const NAME = "UI471 Ava Lane";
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
  Ch.writeProfile(Object.assign(Ch.readProfile(NAME), { voices: ["ava_voice.wav"] }));
  const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "rooms.info"), "# rooms\nKitchen | bright\n");
  fs.writeFileSync(path.join(dir, "actions.info"), "# what I do\nSitting cross-legged\n");
  CP.add(dir, "rooms.info", "Kitchen", pic("kitchen.png", "yellow"), "kitchen.png", Date.now());
  CP.add(dir, "actions.info", "Sitting cross-legged", pic("pose.png", "green"), "pose.png", Date.now());
  const OUT = "ui471_photo_" + process.pid + ".png"; fs.copyFileSync(pic("photo.png", "red"), path.join(core.pDir("output"), OUT));
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); fs.unlinkSync(DSF); } catch (e) { ds0 = null; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  let jobId = "";
  await p.route("**/api/characters/selfie", async (r) => {
    const q = JSON.parse(r.request().postData() || "{}");
    const j = await S.prompt(core, { name: NAME, kind: q.kind, shot: q.shot, turns: q.turns || [], yours: q.yours, video_style: "", complete: async () => ({ ok: true, text: "NOW: nothing\nSAY: Hi Tim!\nPICS: kitchen, sitting-cross-legged\nFRAME: a selfie of a young woman sitting cross-legged on the kitchen floor\nPROMPT: a young woman films a selfie video sitting cross-legged on the kitchen floor, she waves" }) });
    await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(j) });
  });
  await p.route("**/api/jobs/j471", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: "j471", status: "done", outputs: [OUT], output: OUT }) }));
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3QuickPrompt && window.H3Selfie && window.H3Refs && window.H3Refs.putShot && typeof window.generateFrom === "function", null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(async () => { const blob = await (await fetch("/api/characters/" + encodeURIComponent("UI471 Ava Lane") + "/file/a02.png?from=dataset")).blob();
      const file = new File([blob], "mug.png", { type: "image/png" }); refs.length = 0; refs.push({ file, url: URL.createObjectURL(file), subject: 1, role: "object", roleOther: "", desc: "a blue mug" }); renderTray(); });
    await ev(() => { window.__gen = []; window.generateFrom = async (k, t) => { const o = window.H3GenOnce || {};
      window.__gen.push({ k, t, mode: o.mode || "", only: !!o.only, charVoice: !!o.charVoice, frameOf: o.frameOf || "", refs: (o.refs || []).map((x) => ({ name: x.file && x.file.name, role: x.role, subject: x.subject, desc: x.desc || "" })) });
      if (o.frameOf === "video") setTimeout(() => document.dispatchEvent(new CustomEvent("h3:generated", { detail: { status: "done", mode: k, text: t, job: "j471" } })), 60); }; });
    await ev(() => { if (!H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(true); }); await p.waitForTimeout(500);
    await p.locator("#qpWho").click(); await p.waitForSelector("#qpWhoPop", { timeout: 4000 }); await p.locator(`#qpWhoPop [data-who="${NAME}"]`).click();
    await p.waitForFunction((n) => H3QuickPrompt.state().who === n, NAME, { timeout: 6000 });
    await p.locator("#qpVSelfie").click();
    await p.waitForFunction(() => window.__gen.length >= 2, null, { timeout: 25000 });
    const g = await ev(() => window.__gen);
    check("🎥: first the photo, made with her pictures (her two, then the kitchen, then the pose)", g[0].k === "image" && g[0].frameOf === "video" && g[0].refs[0].name === "a01.png" && g[0].refs.some((x) => x.role === "pose"), g[0]);
    const v = g[1];
    check("…then the video ref2va (not fl2va from the photo alone): the photo (subject 1, the person), the kitchen (subject 2, environment), the pose (subject 1)",
      v.k === "video" && v.mode === "ref2va" && !v.only && v.refs.length === 3 && v.refs[0].name === OUT && v.refs[0].role === "person" && v.refs[0].subject === 1
      && v.refs[1].role === "environment" && v.refs[1].subject === 2 && v.refs[2].role === "pose" && v.refs[2].subject === 1, v);
    check("…its RefMod and voice go (charVoice - the character rides /api/generate)", v.charVoice === true);
    check("…its words: \"the young woman in <Picture 1> … cross-legged in <Picture 3> … kitchen in <Picture 2>\"",
      /young woman in <Picture 1>/.test(v.t) && /cross-legged in <Picture 3>/.test(v.t) && /kitchen in <Picture 2>/.test(v.t) && !/\u27e6/.test(v.t), v.t);
    const dock = await ev(() => refs.map((r) => (r.file && r.file.name) + (r.charShot ? "*" : "")));
    check("the reference docker: her pictures and clothes gone - the photo, the kitchen, the pose (picture 1-3), then your mug (4)", dock.length === 4 && dock[0] === OUT + "*" && dock.slice(1, 3).every((x) => x.endsWith("*")) && dock[3] === "mug.png" && !dock.some((x) => /a0[12]\.png/.test(x)), dock);
    // the mapping lines the page writes for that send (ref2va) - with those references in the dock order
    const lines = await ev((out) => { const keep = refs.slice(); const k = mode; try { mode = "ref2va"; return mappingLines(); } finally { mode = k; refs.length = 0; keep.forEach((r) => refs.push(r)); } }, OUT);
    check("…the definitions the H3 render gets: <subject 1> is in <Picture 1> (the person …), <subject 2> environment is in <Picture 2> (the location), <subject 1> pose is in <Picture 3> (the pose), then <Picture 4> yours",
      /<subject 1> is in <Picture 1> \(the person - the photo just taken\)/.test(lines) && /<subject 2> environment is in <Picture 2> \(the location - Kitchen\)/.test(lines) && /<subject 1> pose is in <Picture 3> \(the pose - Sitting cross-legged\)/.test(lines) && /<Picture 4>/.test(lines), lines);
    // /api/generate: char_voice -> her voice clip as a reference sound
    const res = await ev(async (n) => { const fd = new FormData(); fd.append("mode", "ref2va"); fd.append("prompt", "<Subject 1> is the woman in <Picture 1>. She waves."); fd.append("character", n); fd.append("char_voice", "1");
      const blob = await (await fetch("/api/characters/" + encodeURIComponent(n) + "/file/a01.png?from=dataset")).blob(); fd.append("references", new File([blob], "a01.png", { type: "image/png" }), "a01.png");
      const r = await fetch("/api/generate", { method: "POST", body: fd }); return r.json(); }, NAME);
    jobId = res.id || "";
    const job = jobId ? await ev(async (id) => (await fetch("/api/jobs/" + id)).json(), jobId) : {};
    const auds = ((job.params || {}).ref_audios || []).map((x) => path.basename(String(x)));
    check("POST /api/generate with char_voice: her voice clip rides as a reference sound (and her RefMod as before)", auds.includes("ava_voice.wav"), { res, auds });
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  if (jobId) { try { await p.evaluate(async (id) => { await fetch("/api/jobs/" + id + "/cancel", { method: "POST" }).catch(() => {}); await fetch("/api/jobs/" + id, { method: "DELETE" }).catch(() => {}); }, jobId); } catch (e) { /* fine */ } }
  await b.close();
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* gone */ }
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  try { fs.rmSync(tmp, { recursive: true, force: true }); fs.unlinkSync(path.join(core.pDir("output"), OUT)); } catch (e) { /* gone */ }
  if (ds0) { try { fs.writeFileSync(DSF, ds0); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
