#!/usr/bin/env node
/* bitGen Studio 3.408.3 against the RUNNING app (+ a real browser): 📸 🎥 a video selfie from a character with NO picture and no dataset.
 * Tim (16 Dec, verbatim): "selfie is not working, if no photo is set for a character or no dataset is available then just generate one based
 * on the characters description, then use that picture if none is set for video reference".
 *   🎥 clicked in the prompt chat -> "📸 … has no picture yet" -> a portrait rendered from her description (/api/genimage with a picture
 *   style - a stand-in job here) -> adopted as her picture (the REAL /api/characters/portrait/plan + /adopt) -> the video selfie goes to the
 *   prompt docker's Generate with that picture as its reference (window.generateFrom watched - nothing really rendered); 🤳 next: no second
 *   portrait, the same picture. Her words come from a stand-in (page.route on /api/characters/selfie). Cleaned up at the end. */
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
const NAME = "UI4083 Nova Reyes";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000" + "1f15c4890000000d49444154789c6360000002000001e221bc330000000049454e44ae426082", "hex");
(async () => {
  const Ch = require(path.join(ROOT, "lib", "characters.js")), core = require(path.join(ROOT, "lib", "core.js"));
  try { Ch.remove(NAME); } catch (e) { /* none */ }
  Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person", pronouns: "she", age: "29", notes: "curly red hair, freckles, round glasses", wardrobe: "a yellow raincoat", llm_file: "stand-in.gguf", bitgen: { speaksAs: "Nova" } }));
  const OUT = "ui4083_portrait_" + process.pid + ".png", outPath = path.join(core.pDir("output"), OUT);
  fs.mkdirSync(path.dirname(outPath), { recursive: true }); fs.writeFileSync(outPath, PNG);
  // 3.408.3: the windows' layout put back after (a window this test opens would stay open for the next test - and cover its clicks)
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); } catch (e) { ds0 = null; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  const gens = [];
  await p.addInitScript(() => { try { localStorage.setItem("h3.menudock.items", "[]"); localStorage.removeItem("h3.chattabs.v1"); localStorage.removeItem("h3.chat.talk"); } catch (e) { /* */ } });
  await p.route("**/api/characters/selfie", async (r) => { const q = JSON.parse(r.request().postData() || "{}");
    // her words from a stand-in; the likeness as the server sees it (the real lib)
    const lk = require(path.join(ROOT, "lib", "characterPortrait.js")).likeness(Ch.readProfile(NAME));
    await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, name: NAME, kind: q.kind, say: q.kind === "video" ? "Hey Tim, quick hello from the rain!" : "Here's me!", prompt: "a 29-year-old woman films a selfie in the rain " + q.kind, llm: "stand-in.gguf", photo: lk.photo, photoName: lk.photoName, likeness: lk.from }) }); });
  await p.route("**/api/genimage", async (r) => { gens.push(JSON.parse(r.request().postData() || "{}")); await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: "jui4083" }) }); });
  await p.route("**/api/jobs/jui4083", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: "jui4083", status: "done", outputs: [OUT], output: OUT }) }));
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Talk && window.H3Selfie && window.H3ChatTabs && typeof window.generateFrom === "function", null, { timeout: 90000 });
    await p.waitForTimeout(1200);
    // the prompt docker's Generate watched: what it is asked and the reference riding with it (nothing is rendered)
    await ev(() => { window.__gen = []; window.generateFrom = async (k, t) => { const o = window.H3GenOnce || {}; window.__gen.push({ k, t, character: o.character, ref: o.ref && o.ref.file ? o.ref.file.name : "", size: o.ref && o.ref.file ? o.ref.file.size : 0 }); }; });
    await ev(() => { const d = document.getElementById("chatdock"); if (d && d.classList.contains("dockgone") && typeof toggleDockGone === "function") toggleDockGone("chatdock", Object.keys(window.H3GoneDocks || {}).find((k) => window.H3GoneDocks[k] === "chatdock")); if (d && d.classList.contains("collapsed")) toggleCollapse("chatdock"); });
    await ev((n) => H3Talk.set(n), NAME); await p.waitForTimeout(600);
    await p.locator("#chatVSelfie").click();
    await p.waitForFunction(() => window.__gen.length >= 1, null, { timeout: 20000 });
    await p.waitForTimeout(400);
    const prof = Ch.readProfile(NAME), g1 = await ev(() => window.__gen[0]);
    const notes = await ev(() => [...document.querySelectorAll("#chatlog .cm.assistant")].map((e) => ({ who: (e.querySelector(".who") || {}).textContent, t: e.textContent })));
    check("🎥 for a character with no picture: \"📸 Nova has no picture yet - making one from the description first …\" in the chat, after her words",
      notes.some((x) => /quick hello from the rain/.test(x.t)) && notes.some((x) => x.who === "📸" && /Nova has no picture yet - making one from the description first/.test(x.t)), notes);
    check("…the portrait is rendered from HER description (age, woman, red hair, glasses, raincoat - front on, plain background) with a picture style",
      gens.length === 1 && /29-year-old woman, curly red hair, freckles, round glasses/.test(gens[0].prompt) && /wearing a yellow raincoat/.test(gens[0].prompt) && /plain neutral background/.test(gens[0].prompt) && !!gens[0].style_id, gens);
    check("…and kept as her picture (portrait_<date>.png, images[0]) - the character's reference for videos from now on", prof.images.length === 1 && /^portrait_\d{8}\.png$/.test(prof.images[0]) && fs.existsSync(path.join(Ch.charDir(NAME), prof.images[0])), prof.images);
    check("…the video selfie goes to Generate (🎬 video) with that picture as its reference and her name (her RefMod / likeness)",
      g1.k === "video" && g1.character === NAME && /^portrait_\d{8}\.png$/.test(g1.ref) && g1.size === PNG.length && /films a selfie in the rain video/.test(g1.t), g1);
    check("\"📸 kept as Nova's picture\" said", notes.some((x) => /kept as Nova's picture \(portrait_\d{8}\.png\)/.test(x.t)));
    // 🤳 next: no second portrait, the same picture
    await p.locator("#chatSelfie").click();
    await p.waitForFunction(() => window.__gen.length >= 2, null, { timeout: 20000 });
    const g2 = await ev(() => window.__gen[1]);
    check("🤳 next: no second portrait (no new render), the same picture is the reference", gens.length === 1 && g2.k === "image" && g2.ref === prof.images[0] && Ch.readProfile(NAME).images.length === 1, { gens: gens.length, g2 });
    check("no page errors", !errs.length, errs);
  } catch (e) { check("no exception: " + (e && e.message), false); }
  finally {
    try { await ev(() => { H3Talk.set(""); localStorage.removeItem("h3.chattabs.v1"); }); } catch (e) { /* */ }
    await b.close();
    try { if (ds0 === null) fs.rmSync(DSF, { force: true }); else fs.writeFileSync(DSF, ds0); } catch (e) { /* fine */ }
    try { Ch.remove(NAME); } catch (e) { /* gone */ }
    try { fs.rmSync(outPath, { force: true }); } catch (e) { /* gone */ }
    try { const qd = path.join(core.projDir(core.getProject()), "chat", "quick"); for (const f of fs.readdirSync(qd)) if (/^char-ui4083/i.test(f)) fs.rmSync(path.join(qd, f), { force: true }); } catch (e) { /* none */ }
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
