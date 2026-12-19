#!/usr/bin/env node
/* bitGen Studio 3.469.0 against the RUNNING app (+ a real browser). Tim (20 Dec, verbatim): "now if the character is wearing more than 1 item
 * of clothing,dynamically add the rest of the clothing, example blue jeans and red shirt, will be image3 and image4. and continue with this same
 * idea for location, image5 and asset, image6 and image7 and action image8 , image9 and image10 will be reserverved for user additions - all
 * images are referenced by the id the llm describes".
 *   1. ✏ the character ▸ 🎬 Actions: ＋ Add "Sitting cross-legged", 📷 its picture - its tag shows (sitting-cross-legged).
 *   2. One picture of YOURS in the reference docker; ✨ quick prompt ▸ her ▸ 📷 (a stand-in LLM names WEARING: blue-jeans, red-shirt and PICS:
 *      kitchen, fridge, dog, sitting-cross-legged) -> the docker shows her 2, the jeans, the shirt, the kitchen, the fridge, the dog, the pose,
 *      then your mug (image 9); the prompt numbers them that way. Cleaned up at the end. */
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
const NAME = "UI469 Ava Lane";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 1200))); } };
(async () => {
  const Ch = require(path.join(ROOT, "lib", "characters.js")), core = require(path.join(ROOT, "lib", "core.js")), S = require(path.join(ROOT, "lib", "characterSelfie.js"));
  const M = require(path.join(ROOT, "lib", "characterMind.js")), L = require(path.join(ROOT, "lib", "characterLook.js")), CP = require(path.join(ROOT, "lib", "characterPictures.js")), CI = require(path.join(ROOT, "lib", "characterItems.js"));
  try { Ch.remove(NAME); } catch (e) { /* none */ }
  Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person", pronouns: "she", age: "24", llm_file: "stand-in.gguf", bitgen: { speaksAs: "Ava" } }));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ui469-"));
  const pic = (f, c) => { spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=" + c + ":s=64x64", "-frames:v", "1", path.join(tmp, f)]); return path.join(tmp, f); };
  const dd = Ch.datasetDir(NAME); fs.mkdirSync(dd, { recursive: true }); fs.copyFileSync(pic("a01.png", "white"), path.join(dd, "a01.png")); fs.copyFileSync(pic("a02.png", "gray"), path.join(dd, "a02.png"));
  const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "wardrobe.info"), "# my wardrobe\nBlue jeans | faded\nRed shirt | cotton\n");
  fs.writeFileSync(path.join(dir, "assets.info"), "# my things\nFridge | white\nDog | a beagle\n");
  fs.writeFileSync(path.join(dir, "rooms.info"), "# rooms\nKitchen | bright\n");
  const wi = CI.sync(dir, "wardrobe.info"), ai = CI.sync(dir, "assets.info");
  CP.add(dir, "wardrobe.info", "Blue jeans", pic("jeans.png", "blue"), "jeans.png", Date.now(), wi[0].id); CP.add(dir, "wardrobe.info", "Red shirt", pic("shirt.png", "red"), "shirt.png", Date.now(), wi[1].id);
  CP.add(dir, "assets.info", "Fridge", pic("fridge.png", "silver"), "fridge.png", Date.now(), ai[0].id); CP.add(dir, "assets.info", "Dog", pic("dog.png", "brown"), "dog.png", Date.now(), ai[1].id);
  CP.add(dir, "rooms.info", "Kitchen", pic("kitchen.png", "yellow"), "kitchen.png", Date.now());
  const posePng = pic("pose.png", "green");
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); } catch (e) { ds0 = null; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  await p.route("**/api/characters/selfie", async (r) => {
    const q = JSON.parse(r.request().postData() || "{}");
    const j = await S.prompt(core, { name: NAME, kind: q.kind, shot: q.shot, turns: q.turns || [], yours: q.yours, complete: async () => ({ ok: true, text: "NOW: relaxing\nSAY: Hi!\nWEARING: blue-jeans, red-shirt\nPICS: kitchen, fridge, dog, sitting-cross-legged\nPROMPT: a photo of a young woman sitting on the kitchen floor beside the fridge with her dog, holding the mug from <Picture 1>, smiling" }) });
    await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(j) });
  });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3CharMind && window.bgCharacters && window.H3QuickPrompt && window.H3Refs && window.H3Refs.putShot, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    // ---- 1. 🎬 Actions in the character editor
    await ev(() => { const d = document.getElementById("videodock"); if (d.classList.contains("dockgone")) toggleDockGone("videodock", "tV"); if (d.classList.contains("collapsed")) toggleCollapse("videodock"); });
    await ev(() => window.bgCharacters.refresh());
    await p.waitForFunction((n) => !!document.querySelector(`#chList .chcard[data-name="${n}"]`), NAME, { timeout: 8000 });
    await ev((n) => document.querySelector(`#chList .chcard[data-name="${n}"]`).click(), NAME);
    await p.waitForFunction(() => document.getElementById("chDlg").open, null, { timeout: 5000 });
    check("✏ the character editor has a 🎬 Actions tab", await p.locator('#chDlg .chtabbtn[data-chtab="chTabActions"]').isVisible());
    await p.locator('#chDlg .chtabbtn[data-chtab="chTabActions"]').click();
    const A = '#chTabActions .mindnote[data-file="actions.info"]';
    await p.waitForSelector(A + " .mindadd", { timeout: 8000 });
    await p.locator(A + " .mindadd").click();
    const t = p.locator(A + " .mindrow .mindt").last(); await t.click(); await t.fill("Sitting cross-legged"); await p.keyboard.press("Tab");
    await p.waitForTimeout(1200);
    await p.waitForSelector(A + " .mindrow .mindpicadd", { timeout: 8000 });
    await p.locator(A + ' .mindrow input[type="file"]').last().setInputFiles(posePng);
    await p.waitForFunction((s) => document.querySelectorAll(s + " .mindpics .mindpic").length === 1, A, { timeout: 10000 });
    check("…＋ Add \"Sitting cross-legged\", 📷 its picture: kept, its tag shown (sitting-cross-legged)", (await ev((s) => (document.querySelector(s + " .mindpictag") || {}).textContent || "", A)).includes("sitting-cross-legged") && CP.list(dir).some((x) => x.note === "actions.info" && x.item === "Sitting cross-legged"), await ev((s) => document.querySelector(s).innerHTML.slice(0, 400), A));
    await ev(() => { try { document.getElementById("chDlg").close(); } catch (e) { /* fine */ } });
    // ---- 2. the shot
    await ev(async () => { const blob = await (await fetch("/api/characters/" + encodeURIComponent("UI469 Ava Lane") + "/file/a02.png?from=dataset")).blob();
      const file = new File([blob], "mug.png", { type: "image/png" }); refs.length = 0; refs.push({ file, url: URL.createObjectURL(file), subject: 1, role: "object", roleOther: "", desc: "a blue mug" }); renderTray(); });
    await ev(() => { window.__gen = []; window.generateFrom = async (k, t) => { const o = window.H3GenOnce || {}; window.__gen.push({ k, t, refs: (o.refs || []).map((x) => ({ name: x.file && x.file.name, role: x.role })) }); }; });
    await ev(() => { if (!H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(true); }); await p.waitForTimeout(500);
    await p.locator("#qpWho").click(); await p.waitForSelector("#qpWhoPop", { timeout: 4000 }); await p.locator(`#qpWhoPop [data-who="${NAME}"]`).click();
    await p.waitForFunction((n) => H3QuickPrompt.state().who === n, NAME, { timeout: 6000 });
    await p.locator("#qpPhoto").click();
    await p.waitForFunction(() => window.__gen.length >= 1, null, { timeout: 20000 });
    const g = await ev(() => window.__gen[0]);
    check("📷: image 1, 2 her; 3 jeans; 4 shirt; 5 kitchen; 6 fridge; 7 dog; 8 the pose (sitting cross-legged)",
      g.refs.map((x) => x.role).join() === "person,person,clothing,clothing,environment,object,object,pose", g.refs);
    check("the prompt: \"… wearing the blue jeans in image 3 and the red shirt in image 4 … kitchen in image 5 … fridge in image 6 … dog in image 7 … image 8\"",
      /in image 1 \(image 2 is the same woman\) wearing the blue jeans in image 3 (?:\(faded\) )?and the red shirt in image 4/.test(g.t) && /blue jeans \(faded\) and the red shirt \(cotton\)/.test(g.t) && /kitchen in image 5/.test(g.t) && /fridge in image 6/.test(g.t) && /dog in image 7/.test(g.t) && /image 8/.test(g.t), g.t);
    check("…your mug (yours, after hers) is image 9", /mug in image 9/.test(g.t) && !/\u27e6/.test(g.t), g.t);
    const dock = await ev(() => refs.map((r) => (r.file && r.file.name) + (r.charShot ? "*" : "")));
    check("the reference docker shows all 8 of hers first, then your mug (9)", dock.length === 9 && dock.slice(0, 8).every((x) => x.endsWith("*")) && dock[8] === "mug.png", dock);
    check("both pieces stay on for the next shot", L.wornItems(L.load(dir, Date.now())).length === 2);
    await ev(() => { refs.length = 0; renderTray(); });
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* gone */ }
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* gone */ }
  if (ds0) { try { fs.writeFileSync(DSF, ds0); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
