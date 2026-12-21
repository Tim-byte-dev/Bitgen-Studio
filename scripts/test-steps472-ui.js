#!/usr/bin/env node
/* bitGen Studio 3.472.0 against the RUNNING app (+ a real browser): 🪜 a character's picture in steps. Tim (20 Dec): "we could do loops to make
 * more refinements …" - "yes, build it your way" (clothes -> the place -> her things -> yours; her face in every step after the first).
 *   ✨ quick prompt ▸ her ▸ 🤳 with your mug in the dock: 4 renders, each from the one before; the chat gets the last. Her right-click ▸ 🪜
 *   off: one render. */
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
const NAME = "UI472 Ava Lane";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 1200))); } };
(async () => {
  const Ch = require(path.join(ROOT, "lib", "characters.js")), core = require(path.join(ROOT, "lib", "core.js")), S = require(path.join(ROOT, "lib", "characterSelfie.js"));
  const M = require(path.join(ROOT, "lib", "characterMind.js")), CP = require(path.join(ROOT, "lib", "characterPictures.js")), CI = require(path.join(ROOT, "lib", "characterItems.js"));
  try { Ch.remove(NAME); } catch (e) { /* none */ }
  Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person", pronouns: "she", age: "24", llm_file: "stand-in.gguf", bitgen: { speaksAs: "Ava" } }));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ui472-"));
  const pic = (f, c) => { spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=" + c + ":s=64x64", "-frames:v", "1", path.join(tmp, f)]); return path.join(tmp, f); };
  const dd = Ch.datasetDir(NAME); fs.mkdirSync(dd, { recursive: true }); fs.copyFileSync(pic("a01.png", "white"), path.join(dd, "a01.png")); fs.copyFileSync(pic("a02.png", "gray"), path.join(dd, "a02.png"));
  const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "wardrobe.info"), "# w\nBlue jeans\nRed shirt\n"); fs.writeFileSync(path.join(dir, "rooms.info"), "# r\nKitchen | bright\n"); fs.writeFileSync(path.join(dir, "assets.info"), "# a\nFridge\n");
  const wi = CI.sync(dir, "wardrobe.info"), ai = CI.sync(dir, "assets.info");
  wi.forEach((w, i) => CP.add(dir, "wardrobe.info", w.text, pic("w" + i + ".png", i ? "red" : "blue"), "w" + i + ".png", Date.now(), w.id));
  CP.add(dir, "assets.info", "Fridge", pic("f.png", "silver"), "f.png", Date.now(), ai[0].id); CP.add(dir, "rooms.info", "Kitchen", pic("k.png", "yellow"), "k.png", Date.now());
  const OUT = [1, 2, 3, 4].map((i) => "ui472_step" + i + "_" + process.pid + ".png"); OUT.forEach((o, i) => fs.copyFileSync(pic("o" + i + ".png", "green"), path.join(core.pDir("output"), o)));
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); fs.unlinkSync(DSF); } catch (e) { ds0 = null; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  const asked = [];
  await p.route("**/api/characters/selfie", async (r) => {
    const q = JSON.parse(r.request().postData() || "{}"); asked.push({ steps: q.steps });
    const j = await S.prompt(core, { name: NAME, kind: q.kind, shot: q.shot, turns: q.turns || [], yours: q.yours, steps: q.steps, complete: async () => ({ ok: true, text: "NOW: x\nSAY: Hi Tim!\nWEARING: blue-jeans, red-shirt\nPICS: kitchen, fridge\nPROMPT: a selfie of a young woman in the kitchen beside the fridge, holding the mug from <Picture 1>" }) });
    await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(j) });
  });
  const stepMarks = []; await p.route("**/api/outputs/steps", (r) => { stepMarks.push(...(JSON.parse(r.request().postData()).names || [])); r.fulfill({ json: { ok: true } }); });   // 3.489.0
  for (let i = 0; i < 4; i++) await p.route("**/api/jobs/j472_" + i, (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: "j472_" + i, status: "done", outputs: [OUT[i]], output: OUT[i] }) }));
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3QuickPrompt && window.H3Selfie && window.H3Selfie.stepsOn && typeof window.generateFrom === "function", null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(async () => { localStorage.removeItem("h3.selfie.steps"); const blob = await (await fetch("/api/characters/" + encodeURIComponent("UI472 Ava Lane") + "/file/a02.png?from=dataset")).blob();
      const file = new File([blob], "mug.png", { type: "image/png" }); refs.length = 0; refs.push({ file, url: URL.createObjectURL(file), subject: 1, role: "object", roleOther: "", desc: "a blue mug" }); renderTray(); });
    await ev(() => { window.__gen = []; window.generateFrom = async (k, t) => { const o = window.H3GenOnce || {}, i = window.__gen.length;
      window.__gen.push({ k, t, only: !!o.only, refs: (o.refs || []).map((x) => ({ name: x.file && x.file.name, role: x.role })) });
      setTimeout(() => document.dispatchEvent(new CustomEvent("h3:generated", { detail: { status: "done", mode: k, text: t, job: "j472_" + i } })), 60); }; });
    await ev(() => { if (!H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(true); }); await p.waitForTimeout(500);
    await p.locator("#qpWho").click(); await p.waitForSelector("#qpWhoPop", { timeout: 4000 }); await p.locator(`#qpWhoPop [data-who="${NAME}"]`).click();
    await p.waitForFunction((n) => H3QuickPrompt.state().who === n, NAME, { timeout: 6000 });
    await p.locator("#qpSelfie").click();
    await p.waitForFunction(() => window.__gen.length >= 4, null, { timeout: 30000 });
    await p.waitForTimeout(800);
    const g = await ev(() => window.__gen);
    check("🪜 on by default: asked for steps; 4 renders - clothes, the place, the fridge, your mug (no more)", asked[0] && asked[0].steps === true && g.length === 4 && g.every((x) => x.k === "image" && x.only), { asked, n: g.length });
    check("step 1: her two pictures + the jeans + the shirt", g[0].refs.map((r) => r.role).join() === "person,person,clothing,clothing", g[0].refs);
    check("step 2 (3.473.0): step 1's picture (1), her face (2), her body (3), the kitchen (4) - \"Put the young woman in image 1 into the kitchen in image 3 …\"",
      g[1].refs[0].name === OUT[0] && g[1].refs[1].role === "face" && g[1].refs[2].role === "body" && g[1].refs[3].role === "environment" && /^Put the woman in image 1 into the kitchen in image 4/.test(g[1].t), g[1]);
    check("step 3: step 2's picture + her face + the fridge (image 3)", g[2].refs[0].name === OUT[1] && g[2].refs[3].role === "object" && /her fridge in image 4/.test(g[2].t), g[2]);
    check("step 4: step 3's picture + her face + YOUR mug (saved at the click) as image 3", g[3].refs[0].name === OUT[2] && g[3].refs[3].name === "mug.png" && /mug in image 4/.test(g[3].t) && !/\u27e6/.test(g.map((x) => x.t).join(" ")), g[3]);
    const media = await ev(() => JSON.stringify(H3QuickPrompt.state().msgs || []));
    check("the chat gets only the last picture", media.includes(OUT[3]) && !media.includes(OUT[0]) && !media.includes(OUT[1]), media.slice(-400));
    check("3.489.0 (Tim: \"don't show the step pictures in the gallery o chat, only show the final image\"): steps 1-3 marked as steps (out of the Gallery), the final one not",
      [OUT[0], OUT[1], OUT[2]].every((o) => stepMarks.includes(String(o).split(/[\\/]/).pop())) && !stepMarks.includes(String(OUT[3]).split(/[\\/]/).pop()), stepMarks);
    // 🪜 off from her right-click menu: one render
    await p.locator(`#qpWho`).click(); await p.waitForSelector("#qpWhoPop", { timeout: 4000 }); await p.locator(`#qpWhoPop [data-who="${NAME}"]`).click({ button: "right" });
    await p.waitForSelector('#qpWhoCtx [data-act="steps"]', { timeout: 4000 });
    const lab = await ev(() => document.querySelector('#qpWhoCtx [data-act="steps"]').textContent);
    await p.locator('#qpWhoCtx [data-act="steps"]').click(); await p.waitForTimeout(300);
    check("her right-click menu: 🪜 Refine in steps ✓ - a click turns it off", /Refine in steps ✓/.test(lab) && (await ev(() => H3Selfie.stepsOn())) === false, lab);
    await ev(() => { window.__gen = []; document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); });
    await p.locator("#qpSelfie").click();
    await p.waitForFunction(() => window.__gen.length >= 1, null, { timeout: 30000 }); await p.waitForTimeout(1200);
    check("…🪜 off: one render, as before (her pictures + both pieces + the kitchen + the fridge in one go)", (await ev(() => window.__gen.length)) === 1 && asked[1] && asked[1].steps === false, { n: await ev(() => window.__gen.length), asked });
    await ev(() => { localStorage.removeItem("h3.selfie.steps"); refs.length = 0; renderTray(); });
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* gone */ }
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  try { fs.rmSync(tmp, { recursive: true, force: true }); OUT.forEach((o) => fs.unlinkSync(path.join(core.pDir("output"), o))); } catch (e) { /* gone */ }
  if (ds0) { try { fs.writeFileSync(DSF, ds0); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
