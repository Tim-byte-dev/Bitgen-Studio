#!/usr/bin/env node
/* bitGen Studio 3.426.0 against the RUNNING app (+ a real browser): 🎨 A CHARACTER'S OWN MODEL. Tim (16 Dec, verbatim): "can we add a
 * checkpoint and style(to choose the right family of models) to the character as well so we don't have to remember which one worked best
 * for the model?"
 *   ✏ her ▸ 🧬 Model & LoRAs ▸ 🎨 Their model: a picture style, a checkpoint, a video style -> saved (bitgen/model.json); ⤓ Use what is set
 *   now takes the prompt docker's styles; a picture render for her (the real /api/genimage, as 🤳 sends it) is made with HER style - the
 *   prompt docker's style sent with it is not used. Cleaned up at the end. */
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
const NAME = "UI426 Sam";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const Ch = require(path.join(ROOT, "lib", "characters.js")), M = require(path.join(ROOT, "lib", "characterMind.js")), CM = require(path.join(ROOT, "lib", "characterModel.js"));
  try { Ch.remove(NAME); } catch (e) { /* none */ }
  Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person" }));
  const L = CM.styleLists(), imgs = L.image.filter((x) => !x.remote), vids = L.video;
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); } catch (e) { ds0 = null; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  let jobId = "";
  try {
    if (imgs.length < 2 || !vids.length) throw new Error("needs 2 local picture styles and a video style here: " + imgs.length + " / " + vids.length);
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3CharMind && window.bgCharacters, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { const d = document.getElementById("videodock"); if (d.classList.contains("dockgone")) toggleDockGone("videodock", "tV"); if (d.classList.contains("collapsed")) toggleCollapse("videodock"); });
    await ev(() => window.bgCharacters.refresh());
    await p.waitForFunction((n) => !!document.querySelector(`#chList .chcard[data-name="${n}"]`), NAME, { timeout: 8000 });
    await ev((n) => document.querySelector(`#chList .chcard[data-name="${n}"]`).click(), NAME);
    await p.waitForFunction(() => document.getElementById("chDlg").open, null, { timeout: 5000 });
    check("the tab is called 🧬 Model & LoRAs", /🧬 Model & LoRAs/.test(await ev(() => document.querySelector('#chDlg .chtabbtn[data-chtab="chTabLoras"]').textContent)));
    await p.locator('#chDlg .chtabbtn[data-chtab="chTabLoras"]').click();
    await p.waitForSelector("#chTabLoras .mmimg", { timeout: 8000 });
    check("🎨 Their model above the LoRAs: blank = the prompt docker's (as before); the LoRA list still there", await ev(() => document.querySelector("#chTabLoras .mmimg").value === "" && !!document.querySelector("#chTabLoras .mladd")));
    const want = imgs[1];
    await p.selectOption("#chTabLoras .mmimg", want.id);
    await p.waitForFunction(() => /✓ saved/.test(document.querySelector("#chTabLoras .mmsaid").textContent), null, { timeout: 6000 });
    await ev(() => { document.querySelector("#chTabLoras .mmsaid").textContent = ""; });
    const ckVisible = await p.locator("#chTabLoras .mmck").isVisible();
    if (ckVisible) { await p.fill("#chTabLoras .mmck", "SDXL/her_best.safetensors"); await p.press("#chTabLoras .mmck", "Tab"); }
    else await ev(() => { const i = document.querySelector("#chTabLoras .mmck"); i.value = "SDXL/her_best.safetensors"; i.dispatchEvent(new Event("change")); });
    await p.waitForFunction(() => /✓ saved/.test(document.querySelector("#chTabLoras .mmsaid").textContent), null, { timeout: 6000 });
    await ev(() => { document.querySelector("#chTabLoras .mmsaid").textContent = ""; });
    await p.selectOption("#chTabLoras .mmvid", vids[0].id);
    await p.waitForFunction(() => /✓ saved/.test(document.querySelector("#chTabLoras .mmsaid").textContent), null, { timeout: 6000 });
    const m = CM.read(M.mindDir(NAME));
    check("picture style, checkpoint, video style -> saved with her", m.image_style === want.id && m.image_model === "SDXL/her_best.safetensors" && m.video_style === vids[0].id, m);
    check("…the family shown / a mismatch warned", await ev(() => document.querySelector("#chTabLoras .mmfit").textContent.length > 0));
    // the prompt docker set to another style - a render for her still uses hers (the real route, as 🤳 sends it)
    const other = imgs[0];
    const r = await ev(async (a) => (await fetch("/api/genimage", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt: "a selfie at the beach", style_id: a.other, character: a.n, batch: 1 }) })).json(), { other: other.id, n: NAME });
    jobId = r.id || "";
    const job = jobId ? await ev(async (id) => (await fetch("/api/jobs/" + encodeURIComponent(id))).json(), jobId) : null;
    const js = JSON.stringify(job || r);
    check("a render for her is made with HER picture style (the prompt docker's sent with it is not used), the log says 🎨", !!jobId && js.includes(want.id) && !js.includes('"style_id":"' + other.id + '"') && /🎨 their picture style/.test(js), [r, js.slice(0, 700)]);
    // ⤓ Use what is set now
    await ev((a) => { const s = document.getElementById("styleSel"); if (s && ![...s.options].some((o) => o.value === a)) { const o = document.createElement("option"); o.value = a; s.appendChild(o); } if (s) s.value = a; const c = document.getElementById("imgCkpt"); if (c) c.value = ""; }, other.id);
    await p.click("#chTabLoras .mmtake");
    await p.waitForFunction(() => /✓ kept what is set now/.test((document.querySelector("#chTabLoras .mmsaid") || {}).textContent || ""), null, { timeout: 6000 });
    const m2 = CM.read(M.mindDir(NAME));
    check("⤓ Use what is set now: the prompt docker's picture style (and Basic Settings' blank checkpoint) kept for her", m2.image_style === other.id && m2.image_model === "" && (await ev(() => document.querySelector("#chTabLoras .mmimg").value)) === other.id, m2);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  if (jobId) { try { await ev(async (id) => { await fetch("/api/jobs/" + encodeURIComponent(id) + "/cancel", { method: "POST" }).catch(() => {}); }, jobId); } catch (e) { /* fine */ } }
  await b.close();
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  if (ds0) { try { fs.writeFileSync(DSF, ds0); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
