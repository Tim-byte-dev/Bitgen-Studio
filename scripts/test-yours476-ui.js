#!/usr/bin/env node
/* bitGen Studio — 3.476.0 in a REAL browser: Tim (20 Dec) "also the user added pics are not being used". The prompt docker on FLUX 3 Klein
 * edit (4 pictures), a character with jeans, a kitchen, a fridge and a dog pictured, your mug in the reference images, 🪜 steps off, 📷: her
 * least needed pictures are left out so your mug is sent (image 4) and named in the prompt. */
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
const NAME = "UI476 Ava Lane";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 1200))); } };
(async () => {
  const Ch = require(path.join(ROOT, "lib", "characters.js")), core = require(path.join(ROOT, "lib", "core.js")), S = require(path.join(ROOT, "lib", "characterSelfie.js"));
  const M = require(path.join(ROOT, "lib", "characterMind.js")), CP = require(path.join(ROOT, "lib", "characterPictures.js")), CI = require(path.join(ROOT, "lib", "characterItems.js"));
  try { Ch.remove(NAME); } catch (e) { /* none */ }
  Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person", pronouns: "she", age: "24", llm_file: "stand-in.gguf", bitgen: { speaksAs: "Ava" } }));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ui476-"));
  const pic = (f, c) => { spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=" + c + ":s=64x64", "-frames:v", "1", path.join(tmp, f)]); return path.join(tmp, f); };
  const dd = Ch.datasetDir(NAME); fs.mkdirSync(dd, { recursive: true }); fs.copyFileSync(pic("a01.png", "white"), path.join(dd, "a01.png")); fs.copyFileSync(pic("a02.png", "gray"), path.join(dd, "a02.png"));
  const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "wardrobe.info"), "# my wardrobe\nBlue jeans | faded\n");
  fs.writeFileSync(path.join(dir, "assets.info"), "# my things\nFridge | white\nDog | a beagle\n");
  fs.writeFileSync(path.join(dir, "rooms.info"), "# rooms\nKitchen | bright\n");
  const wi = CI.sync(dir, "wardrobe.info"), ai = CI.sync(dir, "assets.info");
  CP.add(dir, "wardrobe.info", "Blue jeans", pic("jeans.png", "blue"), "jeans.png", Date.now(), wi[0].id);
  CP.add(dir, "assets.info", "Fridge", pic("fridge.png", "silver"), "fridge.png", Date.now(), ai[0].id); CP.add(dir, "assets.info", "Dog", pic("dog.png", "brown"), "dog.png", Date.now(), ai[1].id);
  CP.add(dir, "rooms.info", "Kitchen", pic("kitchen.png", "yellow"), "kitchen.png", Date.now());
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); } catch (e) { ds0 = null; }
  try { fs.unlinkSync(DSF); } catch (e) { /* none */ }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  await p.addInitScript(() => { try { localStorage.setItem("h3.selfie.steps", "0"); } catch (e) { /* fine */ } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  await p.route("**/api/characters/selfie", async (r) => {
    const q = JSON.parse(r.request().postData() || "{}");
    const j = await S.prompt(core, { name: NAME, kind: q.kind, shot: q.shot, turns: [], yours: q.yours, complete: async () => ({ ok: true, text: "NOW: relaxing\nSAY: Hi!\nWEARING: blue-jeans\nPICS: kitchen, fridge, dog\nPROMPT: a photo of a young woman sitting on the kitchen floor beside the fridge with her dog, smiling" }) });
    await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(j) });
  });
  let style0 = "", ovr0 = false;
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3QuickPrompt && window.H3Refs && window.H3Refs.putShot && window.H3ShotSlots, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    // Basic Settings' ☑ Override puts ITS style in place of the docker's (this install's: a Krea 2 style - no pictures at all): off for this test
    ovr0 = await ev(() => { const el = document.getElementById("ovrStyle"); const was = !!(el && el.checked); if (el && el.checked) { el.checked = false; el.dispatchEvent(new Event("change", { bubbles: true })); } return was; });
    // 3.482.0: the last session's styles are picked again after the page opens (static/stylebasic.js start, and index.html uiModelRestore
    // again at 2.5 s) - wait for both, or they put the last style back over the Klein edit this test picks (it failed 4/6 when that was Anima)
    await p.waitForFunction(() => window.H3StyleBasic && window.H3StyleBasic.ready(), null, { timeout: 15000 });
    await p.waitForTimeout(2800);
    style0 = await ev(() => document.getElementById("styleSel").value);
    const klein = await ev(() => { const o = [...document.getElementById("styleSel").options].find((x) => x.textContent.trim() === "FLUX 3 Klein edit"); return o ? o.value : ""; });
    check("the fixture: the FLUX 3 Klein edit style is in the list", !!klein);
    await ev(async () => { const blob = await (await fetch("/api/characters/" + encodeURIComponent("UI476 Ava Lane") + "/file/a02.png?from=dataset")).blob();
      const file = new File([blob], "mug.png", { type: "image/png" }); refs.length = 0; refs.push({ file, url: URL.createObjectURL(file), subject: 1, role: "object", roleOther: "", desc: "a blue mug" }); renderTray(); });
    await ev(() => { window.__gen = []; window.generateFrom = async (k, t) => { const o = window.H3GenOnce || {}; window.__gen.push({ k, t, refs: (o.refs || []).map((x) => ({ name: x.file && x.file.name, role: x.role })) }); }; });
    await ev(() => { if (!H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(true); }); await p.waitForTimeout(500);
    await p.locator("#qpWho").click(); await p.waitForSelector("#qpWhoPop", { timeout: 4000 }); await p.locator(`#qpWhoPop [data-who="${NAME}"]`).click();
    await p.waitForFunction((n) => H3QuickPrompt.state().who === n, NAME, { timeout: 6000 });
    // the quick prompt's own Image style list (picking there picks the prompt docker's): FLUX 3 Klein edit
    await p.selectOption("#qpType", "image"); await p.locator("#qpStyle2").click(); await p.keyboard.press("Escape"); await p.selectOption("#qpStyle2", klein); await p.waitForTimeout(400);
    check("window.H3ShotSlots: the style the shot renders with takes 4 pictures", (await ev((n) => window.H3ShotSlots(n, false), NAME)) === 4, await ev(() => document.getElementById("styleSel").value));
    await p.locator("#qpPhoto").click();
    await p.waitForFunction(() => window.__gen.length >= 1, null, { timeout: 20000 });
    const g = await ev(() => window.__gen[0]);
    check("📷 on a 4-picture style: hers cut to 3 (face, body, jeans) - room for your mug", g.refs.map((x) => x.role).join() === "person,person,clothing", g.refs);
    check("the prompt names your mug as image 4 (its LLM never did) and no left-out picture's number", /The blue mug is the one in image 4\./.test(g.t) && !/image [5-9]|\u27e6/.test(g.t), g.t);
    const dock = await ev(() => refs.map((r) => (r.file && r.file.name) + (r.charShot ? "*" : "")));
    check("the reference docker: her 3, then your mug (4) - what goes is what you see", dock.length === 4 && dock.slice(0, 3).every((x) => x.endsWith("*")) && dock[3] === "mug.png", dock);
    await ev(() => { refs.length = 0; renderTray(); });
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  // 3.489.0: its mug taken out of the reference images with the tile's ✕ (it was left in the default project - the next tests saw it)
  try { for (let k = 0; k < 3; k++) { const gone = await ev(() => { const i = refs.findIndex((r) => r.file && r.file.name === "mug.png"); if (i < 0) return true; const xs = document.querySelectorAll("#tray .x"); if (xs[i]) xs[i].click(); return false; }); if (gone) break; await p.waitForTimeout(300); } } catch (e) { /* fine */ }
  try { if (style0) await p.selectOption("#styleSel", style0); } catch (e) { /* fine */ }
  // 3.489.0: and saved as the app's picture style for good (the page saves it a moment later - wait for it; a Klein edit left behind made
  // test-outfit469-ui / test-h3video471-ui see a 4-picture style)
  try { if (style0) { await p.waitForTimeout(1500); await ev(async (v) => { await fetch("/api/config", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ui: { style: v } }) });
    await fetch("/api/basic-settings/styles", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "last", kind: "image", id: v }) }); }, style0); } } catch (e) { /* fine */ }   // + the last-session style page start puts back
  try { if (ovr0) await ev(() => { const el = document.getElementById("ovrStyle"); el.checked = true; el.dispatchEvent(new Event("change", { bubbles: true })); }); } catch (e) { /* fine */ }
  await b.close();
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* gone */ }
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* gone */ }
  if (ds0) { try { fs.writeFileSync(DSF, ds0); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
