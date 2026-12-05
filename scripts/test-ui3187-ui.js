#!/usr/bin/env node
/* bitGen Studio — 3.187.0 in a REAL browser: 🌐 360 Panorama's ENGINE. Tim: "go with your suggestion" (FLUX.2 Klein 4B with
 * nomadoor's Apache-2.0 360 outpaint LoRA, next to Qwen Image 2.1). The dialog lists both engines from GET /api/pano360 (Qwen
 * first, non-commercial; Klein 4B, commercial use OK) and says each one's licence; with Klein 4B ▶ Make asks the models check
 * for ITS four files (no saved style needed), sends engine=klein4b, and the answer opens as a new picture; the pick is
 * remembered. Harness: test-ui971-ui.js. */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const near = (a, b, t) => a && b && a.every((v, i) => Math.abs(v - b[i]) <= (t || 40));
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1800, height: 1100 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const ev = (f, a) => p.evaluate(f, a);
  const posts = [];
  try {
    try { await fetch(URL_ + "api/docker-status", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ docks: { imageeditdock: { state: "open", hidden: false, maximized: false } } }) }); } catch { /* older */ }
    await p.route("**/api/pano360", async (r) => {
      if (r.request().method() !== "POST") return r.continue();
      const s = (r.request().postDataBuffer() || Buffer.alloc(0)).toString("latin1");
      const field = (n) => { const m = s.match(new RegExp('name="' + n + '"\\r\\n\\r\\n([^\\r]*)')); return m ? m[1] : null; };
      posts.push({ engine: field("engine"), size: field("size"), png: s.indexOf("\x89PNG") > 0 });
      r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ jobs: [{ id: "ui3187job" + posts.length, seed: 5 }], prompt: "x", width: 1408, height: 704, engine: field("engine") }) });
    });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.pano && window.PCPano, null, { timeout: 60000 });
    await p.waitForTimeout(1200);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => { const E = window.imageEditorInstance.E, c = E.newCanvas(400, 300), g = c.getContext("2d"); g.fillStyle = "#3080ff"; g.fillRect(0, 0, 400, 300); E.openImage(c, "ui3187 sea.png"); });
    await p.waitForTimeout(500);
    await ev(() => window.imageEditorInstance.E.ui.run("image.pano360"));
    await p.waitForFunction(() => document.getElementById("pnDlg") && document.getElementById("pnDlg").open && document.querySelectorAll("#pnEngine option").length === 2, null, { timeout: 10000 });
    const e0 = await ev(() => ({ opts: [...document.querySelectorAll("#pnEngine option")].map((o) => o.value + "=" + o.textContent), val: document.getElementById("pnEngine").value, lic: document.getElementById("pnLic").textContent }));
    check("Engine: Qwen Image 2.1 (first, the default) and FLUX.2 Klein 4B; the Qwen licence says non-commercial",
      e0.opts.join("|") === "qwen=Qwen Image 2.1 - non-commercial|klein4b=FLUX.2 Klein 4B - commercial use OK" && e0.val === "qwen" && /non-commercial use only/.test(e0.lic), e0);
    await p.selectOption("#pnEngine", "klein4b");
    const e1 = await ev(() => ({ lic: document.getElementById("pnLic").textContent, kept: localStorage.getItem("h3.pano360.engine") }));
    check("…Klein 4B picked: the licence line says Apache-2.0, commercial use is fine (no 'non-commercial'); the pick is remembered",
      /Apache-2\.0/.test(e1.lic) && /commercial use is fine/.test(e1.lic) && !/non-commercial/.test(e1.lic) && e1.kept === "klein4b", e1);
    await ev(() => {
      window.__u = { ensure: [], waits: [] };
      window.H3ModelsFound = Object.assign(window.H3ModelsFound || {}, { ensure: async (o) => { window.__u.ensure.push(o); return true; } });
      const E = window.imageEditorInstance.E;
      E.api.awaitResult = async (id) => { window.__u.waits.push(id); const c = document.createElement("canvas"); c.width = 1408; c.height = 704; const g = c.getContext("2d"); g.fillStyle = "#20c060"; g.fillRect(0, 0, 1408, 704); return c.toDataURL("image/png"); };
    });
    await p.fill("#pnDesc", "a rocky coast at noon");
    await p.selectOption("#pnSize", "1408");
    await p.click("#pnGo");
    await p.waitForFunction(() => window.imageEditorInstance.E.pano.state.result && !window.imageEditorInstance.E.pano.state.busy, null, { timeout: 30000 });
    const made = await ev(() => ({ ensure: window.__u.ensure, waits: window.__u.waits, name: window.imageEditorInstance.E.S.name }));
    const names = ((made.ensure[0] || {}).files || []).map((f) => f.name + ":" + f.cat).sort().join(",");
    check("▶ Make with Klein 4B: the models check asks for its FOUR files (base model, its LoRA, Qwen3 4B, the FLUX.2 VAE) - no style",
      made.ensure.length === 1 && !made.ensure[0].style_id && names === "flux-2-klein-4B-360-erp-outpaint-lora_V1.safetensors:loras,flux-2-klein-base-4b.safetensors:diffusion_models,flux2-vae.safetensors:vae,qwen_3_4b.safetensors:text_encoders", made.ensure);
    check("…POST /api/pano360 carries engine=klein4b (and the PNG canvas, size 1408); the answer opens as a new picture",
      posts.length === 1 && posts[0].engine === "klein4b" && posts[0].png && posts[0].size === "1408" && made.waits.join() === "ui3187job1" && made.name === "ui3187 sea 360.png", { posts, made });
    const info = await ev(async () => (await fetch("/api/pano360")).json());
    check("GET /api/pano360 (the real server): engines qwen + klein4b, Klein's trigger is nomadoor's, its files listed",
      info.engines && info.engines.map((e) => e.id).join() === "qwen,klein4b" && /^Fill the green spaces according to the image/.test(info.engines[1].trigger) && info.engines[1].files.length === 4 && info.engines[1].commercial === true && info.engines[0].commercial === false, info.engines);
    await ev(() => window.imageEditorInstance.E.pano.close());
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the run threw - " + (e && e.stack || e)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
