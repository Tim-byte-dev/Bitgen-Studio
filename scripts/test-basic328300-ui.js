#!/usr/bin/env node
/* bitGen Studio 3.283.0 in a REAL browser: Basic Settings' Text encoder box lists ComfyUI's text encoders and the LLM folder's models
 * (the two lists stood in), and collect() / the summary carry the pick. */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.message).slice(0, 300)));
  await p.route("**/api/comfymodels", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ categories: { text_encoders: { files: [{ name: "gemma_3_12B_it_fp8.safetensors" }, { name: "umt5_xxl_fp8.safetensors" }] }, clip: ["clip_l.safetensors"] } }) }));
  await p.route("**/api/llms", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ files: ["Qwen4-35B-A3B-Q4_K_M.gguf", "gemma-3-12b-it-Q4_K_M.gguf"], engine_found: true }) }));
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Basic && document.getElementById("vidTE"), null, { timeout: 60000 });
    await p.evaluate(() => window.H3Basic.fillTE(true)); await p.waitForTimeout(800);
    const r = await p.evaluate(() => { const dl = document.getElementById("vidTEList"); return [...dl.options].map((o) => [o.value, o.label]); });
    check("the Text encoder list: ComfyUI's text encoders (text_encoders + clip) first, then the LLM folder's models, each labelled where it is", r.length === 5 && r.slice(0, 3).every((x) => /ComfyUI/.test(x[1])) && r.slice(3).every((x) => /LLM folder/.test(x[1])) && r[0][0] === "gemma_3_12B_it_fp8.safetensors" && r[3][0] === "Qwen4-35B-A3B-Q4_K_M.gguf", r);
    const c = await p.evaluate(() => { const el = document.getElementById("vidTE"), o = document.getElementById("ovrStyle"); o.checked = true; el.value = "umt5_xxl_fp8.safetensors"; el.dispatchEvent(new Event("change")); window.H3Basic.summary(); const s = window.H3Basic.collect(); return { te: s.text_encoder, kept: localStorage.getItem("vidTE"), sum: (document.getElementById("ovrSummary") || {}).textContent }; });
    check("picked: collect() sends it (text_encoder), it is kept, the summary line says it", c.te === "umt5_xxl_fp8.safetensors" && c.kept === "umt5_xxl_fp8.safetensors" && /text encoder umt5/.test(c.sum || ""), c);
    await p.evaluate(() => { const el = document.getElementById("vidTE"); el.value = ""; el.dispatchEvent(new Event("change")); });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
