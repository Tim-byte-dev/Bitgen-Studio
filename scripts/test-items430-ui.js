#!/usr/bin/env node
/* bitGen Studio 3.430.0 against the RUNNING app (+ a real browser): 🏷 wardrobe / asset ids; ☑ Use their model settings + CFG / steps.
 * Tim (17 Dec, verbatim): "give the assets and wardrobe an id ... add cfg and steps to the character editor as well. put a checkbox in the
 * character to use character model settings if checked use character model settings if not use prompt docker style and if overide is
 * checked use overide settings"
 *   ✏ her ▸ 👗 Wardrobe: each line shows its #id (two black dresses, two ids); ＋ Add a line, save -> it gets one.
 *   ✏ her ▸ 🧬 Model & LoRAs ▸ 🎨: a picture style, CFG 4.5, 28 steps -> a render for her (the real /api/genimage, as 🤳 sends it) takes
 *   them; with Override style on (basic_override) the prompt docker's style and no CFG / steps of hers; ☐ Use their model settings -> the
 *   prompt docker's style. Cleaned up at the end. */
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const ROOT = path.join(__dirname, "..");
const NAME = "UI430 Mia";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const Ch = require(path.join(ROOT, "lib", "characters.js")), N = require(path.join(ROOT, "lib", "characterNotes.js")), CM = require(path.join(ROOT, "lib", "characterModel.js")), M = require(path.join(ROOT, "lib", "characterMind.js"));
  try { Ch.remove(NAME); } catch (e) { /* none */ }
  Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person", pronouns: "she" }));
  const W = N.saveNote(NAME, "wardrobe.info", { lines: [{ text: "black dress", detail: "silk" }, { text: "black dress", detail: "lace" }] }).lines;
  const imgs = CM.styleLists().image.filter((x) => !x.remote);
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); } catch (e) { ds0 = null; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a), ids = [];
  const job = async (body) => { const r = await ev(async (bb) => (await fetch("/api/genimage", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(bb) })).json(), body); if (r.id) ids.push(r.id); const j = r.id ? await ev(async (id) => (await fetch("/api/jobs/" + encodeURIComponent(id))).json(), r.id) : r; return JSON.stringify(j); };
  try {
    if (imgs.length < 2) throw new Error("needs 2 local picture styles here");
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3CharMind && window.bgCharacters, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { const d = document.getElementById("videodock"); if (d.classList.contains("dockgone")) toggleDockGone("videodock", "tV"); if (d.classList.contains("collapsed")) toggleCollapse("videodock"); });
    await ev(() => window.bgCharacters.refresh());
    await p.waitForFunction((n) => !!document.querySelector(`#chList .chcard[data-name="${n}"]`), NAME, { timeout: 8000 });
    await ev((n) => document.querySelector(`#chList .chcard[data-name="${n}"]`).click(), NAME);
    await p.waitForFunction(() => document.getElementById("chDlg").open, null, { timeout: 5000 });
    await p.locator('#chDlg .chtabbtn[data-chtab="chTabClothing"]').click();
    await p.waitForSelector("#chMindWardrobe .mindrow .mindid", { timeout: 8000 });
    const chips = await ev(() => [...document.querySelectorAll("#chMindWardrobe .mindrow .mindid")].map((x) => x.textContent));
    check("👗 Wardrobe: each line shows its id - two black dresses, two ids", chips.length === 2 && chips[0] === "#" + W[0].id && chips[1] === "#" + W[1].id && chips[0] !== chips[1], chips);
    check("…and a 📷 on each wardrobe line (its pictures by its id)", (await ev(() => document.querySelectorAll("#chMindWardrobe .mindrow .mindpicadd").length)) === 2);
    await p.click("#chMindWardrobe .mindadd");
    const last = p.locator("#chMindWardrobe .mindrow").last();
    await last.locator(".mindt").fill("black dress");
    await last.locator(".mindd").fill("velvet");
    await last.locator(".mindd").press("Tab");
    await p.waitForFunction(() => /^#w[0-9a-z]{6}$/.test(([...document.querySelectorAll("#chMindWardrobe .mindrow .mindid")].pop() || {}).textContent || ""), null, { timeout: 8000 });
    const L3 = N.notes(NAME).notes.find((x) => x.file === "wardrobe.info").lines;
    check("＋ Add a third black dress, saved -> it gets its own id; the first two keep theirs", L3.length === 3 && L3[0].id === W[0].id && L3[1].id === W[1].id && /^w[0-9a-z]{6}$/.test(L3[2].id) && L3[2].id !== W[0].id, L3);
    // 🎨 their model
    await p.locator('#chDlg .chtabbtn[data-chtab="chTabLoras"]').click();
    await p.waitForSelector("#chTabLoras .mmuse", { timeout: 8000 });
    check("🎨 Their model: ☑ Use their model settings, on by default", await ev(() => document.querySelector("#chTabLoras .mmuse").checked));
    const want = imgs[1], other = imgs[0];
    await p.selectOption("#chTabLoras .mmimg", want.id);
    await p.fill("#chTabLoras .mmicfg", "4.5"); await p.press("#chTabLoras .mmicfg", "Tab");
    await p.fill("#chTabLoras .mmisteps", "28"); await p.press("#chTabLoras .mmisteps", "Tab");
    await p.waitForFunction(() => /✓ saved/.test(document.querySelector("#chTabLoras .mmsaid").textContent), null, { timeout: 6000 });
    await p.waitForTimeout(500);
    const m = CM.read(M.mindDir(NAME));
    check("picture style, CFG 4.5, 28 steps -> saved with her", m.use === true && m.image_style === want.id && m.image_cfg === 4.5 && m.image_steps === 28, m);
    const j1 = await job({ prompt: "a selfie at the beach", style_id: other.id, character: NAME, batch: 1 });
    check("a render for her (Override off): HER style, CFG 4.5, 28 steps", j1.includes(want.id) && /"cfg":4\.5/.test(j1) && /"steps":28/.test(j1) && /CFG 4\.5, 28 steps/.test(j1), j1.slice(0, 900));
    const j2 = await job({ prompt: "a selfie at the beach", style_id: other.id, character: NAME, batch: 1, basic_override: true, cfg: 7, steps: 20 });
    check("…with Override style on: Basic Settings decide (the prompt docker's style, CFG 7, 20 steps) and the log says so", !j2.includes('"style_id":"' + want.id + '"') && j2.includes(other.id) && /"cfg":7/.test(j2) && /"steps":20/.test(j2) && /Override is on - Basic Settings decide/.test(j2), j2.slice(0, 900));
    await p.click("#chTabLoras .mmuse");
    await p.waitForFunction(() => /off: the prompt docker's style/.test(document.querySelector("#chTabLoras .mmsaid").textContent), null, { timeout: 6000 });
    const j3 = await job({ prompt: "a selfie at the beach", style_id: other.id, character: NAME, batch: 1 });
    check("☐ Use their model settings -> the prompt docker's style, none of her CFG / steps", CM.read(M.mindDir(NAME)).use === false && j3.includes(other.id) && !/"cfg":4\.5/.test(j3) && !/"steps":28/.test(j3), j3.slice(0, 600));
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  for (const id of ids) { try { await ev(async (i) => { await fetch("/api/jobs/" + encodeURIComponent(i) + "/cancel", { method: "POST" }).catch(() => {}); }, id); } catch (e) { /* fine */ } }
  await b.close();
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  if (ds0) { try { fs.writeFileSync(DSF, ds0); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
