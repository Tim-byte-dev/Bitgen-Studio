#!/usr/bin/env node
/* bitGen Studio — 3.479.0 in a REAL browser: H3 Singularity V3 - Settings ▸ Add-ons ▸ H3 Singularity V3 (the model + H3's shared files needed),
 * the video style, the StoryBoard's Workflow list and its note. Tim: "can you add this as well please if it is worth it.
 * https://huggingface.co/DataifyResearch/Minimax-h3_Singularity_V3". Against the running app (H3_URL). No Playwright = SKIP. */
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("SKIP: playwright is not installed here - the 3.479.0 browser test did not run"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const BASE = URL_.replace(/\/$/, "");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const api = async (u, b) => { const r = await fetch(BASE + u, b ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) } : undefined); return r.json().catch(() => ({})); };

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(String(e && e.message || e)));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => window.H3Addons && document.getElementById("vdWorkflow") || document.getElementById("scStyleSel"), null, { timeout: 60000 }).catch(() => {});
    const flows = await ev(() => { const s = document.getElementById("scStyleSel") || document.getElementById("vdWorkflow"); return s ? [...s.options].map((o) => o.value + "=" + o.textContent) : []; });
    check("the StoryBoard's Workflow list offers H3 Singularity V3 · ref2va fine-tune", flows.includes("H3 Singularity V3=H3 Singularity V3 · ref2va fine-tune"), flows);
    const sty = await api("/api/styles?kind=video");
    const af = (sty.styles || []).find((s) => s.name === "H3 Singularity V3") || {};
    check("the video style H3 Singularity V3 - the shipped graph", af.workflow === "comfy_workflows/h3_singularity_ref2va.json" && af.arch === "minimax-h3", af);
    const sn = await api("/api/scenes/style", { name: "H3 Singularity V3" });
    check("picking it on the board: the note says ref2va on the fine-tuned H3, and that it follows the pictures less closely", /H3 Singularity V3 - ▶ renders every scene through ref2va on DataifyResearch.s fine-tuned H3/.test(JSON.stringify(sn)) && /less closely/.test(JSON.stringify(sn)), sn);
    await ev(() => window.H3Addons && window.H3Addons.open());
    await p.waitForSelector('#stab-addons [data-addon="singularity"]', { timeout: 45000 });
    const card = await ev(() => { const c = document.querySelector('#stab-addons [data-addon="singularity"]'); const boxes = [...c.querySelectorAll("[data-aoi]")];
      return { title: c.querySelector("h4").textContent, on: boxes.filter((x) => x.checked).map((x) => x.value), locked: boxes.filter((x) => x.disabled).map((x) => x.value), text: c.textContent }; });
    check("Settings ▸ Add-ons ▸ H3 Singularity V3: the model, H3's encoder and VAEs - all needed (only when missing)", /Singularity V3/.test(card.title) && card.on.join() === "model,te,vae" && card.locked.join() === "model,te,vae" && /21 GB/.test(card.text), card);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e && e.stack || e)); }
  finally { await b.close(); }
  console.log(`\n${pass} passed, ${fail} failed`);
  console.log(fail ? "RESULT: FAIL" : "RESULT: PASS");
  process.exit(fail ? 1 : 0);
})();
