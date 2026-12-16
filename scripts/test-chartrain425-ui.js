#!/usr/bin/env node
/* bitGen Studio 3.425.0 against the RUNNING app (+ a real browser): 🎓 TRAIN A LoRA FROM A CHARACTER'S PICTURES. Tim (16 Dec): "go with
 * the next idea on the list" - "🧬 Train a LoRA from these pictures" in the character editor.
 *   ✏ her ▸ 🧬 LoRAs ▸ 🎓 from "them (their dataset)" ▸ 🎓 Make the training job -> a real 🎓 LoRA trainer job with her 16 pictures and
 *   her trigger word, the trainer opened on it; once trained (the worker's installed.json, stood in here) the tab puts it in her LoRAs.
 *   Cleaned up at the end. */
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
const NAME = "UI425 Sam";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const Ch = require(path.join(ROOT, "lib", "characters.js")), LT = require(path.join(ROOT, "lib", "loraTrain.js")), L = require(path.join(ROOT, "lib", "characterLoras.js")), M = require(path.join(ROOT, "lib", "characterMind.js"));
  const JOB = "char_ui425_sam";
  try { Ch.remove(NAME); } catch (e) { /* none */ } try { LT.remove(JOB); } catch (e) { /* none */ }
  Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person", pronouns: "she" }));
  const dd = Ch.datasetDir(NAME); fs.mkdirSync(dd, { recursive: true });
  const png = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
  for (let i = 1; i <= 16; i++) fs.writeFileSync(path.join(dd, `sam_${i}.png`), png);
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); } catch (e) { ds0 = null; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3CharMind && window.bgCharacters && window.H3LoraTrain, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { const d = document.getElementById("videodock"); if (d.classList.contains("dockgone")) toggleDockGone("videodock", "tV"); if (d.classList.contains("collapsed")) toggleCollapse("videodock"); });
    await ev(() => window.bgCharacters.refresh());
    await p.waitForFunction((n) => !!document.querySelector(`#chList .chcard[data-name="${n}"]`), NAME, { timeout: 8000 });
    await ev((n) => document.querySelector(`#chList .chcard[data-name="${n}"]`).click(), NAME);
    await p.waitForFunction(() => document.getElementById("chDlg").open, null, { timeout: 5000 });
    await p.locator('#chDlg .chtabbtn[data-chtab="chTabLoras"]').click();
    await p.waitForSelector("#chTabLoras .mltrain", { timeout: 8000 });
    const from = await ev(() => [...document.querySelectorAll("#chTabLoras .mltrainfrom option")].map((o) => o.textContent));
    check("🧬 LoRAs ▸ 🎓 Train a LoRA from their pictures: from \"them (their dataset) - 16 pictures\"", from[0] === "🧑 UI425 Sam (their dataset) - 16 pictures", from);
    await p.click("#chTabLoras .mltrain");
    await p.waitForFunction(() => /✓ 🎓 char_ui425_sam: 16 pictures/.test(document.querySelector("#chTabLoras .mindsaved").textContent), null, { timeout: 10000 });
    const job = LT.list().find((j) => j.name === JOB);
    check("🎓 Make the training job: a real job - her 16 pictures, the trigger filled in (ui425sam_woman)", job && job.images === 16 && job.settings.trigger === "ui425sam_woman", job && [job.images, job.settings.trigger]);
    await p.waitForFunction(() => window.H3LoraTrain.state().job === "char_ui425_sam" && document.getElementById("ltTrig") && document.getElementById("ltTrig").value === "ui425sam_woman", null, { timeout: 8000 });
    check("…the 🎓 LoRA trainer opened on it (its job, its trigger word) - ▶ Start is the user's", await ev(() => document.getElementById("ltJob").value === "char_ui425_sam"));
    await p.waitForSelector('#chTabLoras .mltrainlist [data-job="char_ui425_sam"]', { timeout: 8000 });
    check("…and the editor lists it: made - press ▶ Start", /made - press ▶ Start/.test(await ev(() => document.querySelector('#chTabLoras .mltrainlist [data-job="char_ui425_sam"]').textContent)));
    // the trainer finished it (misc/lora_worker.py: its final file + installed.json)
    const jd = LT.jobDir(JOB); fs.mkdirSync(path.join(jd, "output", JOB), { recursive: true }); fs.writeFileSync(path.join(jd, "output", JOB, JOB + ".safetensors"), "x");
    fs.writeFileSync(path.join(jd, "installed.json"), JSON.stringify({ file: "/x/loras/trained/" + JOB + ".safetensors" }));
    await p.locator('#chDlg .chtabbtn[data-chtab="chTabLoras"]').click();
    await p.waitForFunction(() => /✓ trained/.test((document.querySelector('#chTabLoras .mltrainlist [data-job="char_ui425_sam"]') || {}).textContent || ""), null, { timeout: 8000 });
    const e = L.list(M.mindDir(NAME));
    check("trained: opening 🧬 LoRAs again puts it in her LoRAs by itself (trained/char_ui425_sam.safetensors, her trigger)", e.length === 1 && e[0].path === "trained/char_ui425_sam.safetensors" && e[0].trigger === "ui425sam_woman", e);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  try { Ch.remove(NAME); } catch (e) { /* gone */ } try { LT.remove(JOB); } catch (e) { /* gone */ }
  if (ds0) { try { fs.writeFileSync(DSF, ds0); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
