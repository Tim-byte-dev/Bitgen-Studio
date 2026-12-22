#!/usr/bin/env node
/* bitGen Studio 3.511.0 in a REAL browser: 🎓 ▸ Dataset ▸ "by" lists the chat models that see; one without its vision file shows ⬇, which
 * fetches it (the server's answers are stood in), and then ✨ is free. */
"use strict";
const path = require("path"), { execSync } = require("child_process");
let chromium = null; for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
if (!chromium) { console.log("SKIP: playwright is not installed here"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/"; let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + "\n      got " + JSON.stringify(got)); } };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1900, height: 1150 } }), errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const Q = "Qwen4-35B-A3B-UD-Q4_K_XL-00001-of-00002.gguf", G = "Chat models (the LLM folder)"; let has = false, polls = 0, asked = null, use = "";
  await p.route(/\/api\/trainsets$/, (r) => r.fulfill({ json: { sets: [], use, captioners: [{ id: "", label: "Auto", group: "" }, { id: "llm:nemo.gguf", label: "👁 nemo", group: G }, has ? { id: "llm:" + Q, label: "👁 Qwen4", group: G } : { id: "llm:" + Q, label: "Qwen4 - needs its vision file", group: G, get: { file: Q, size: 899e6 } }, { id: "llm:t.gguf", label: "t (no vision file - it cannot see)", group: G, disabled: true }] } }));
  await p.route("**/api/trainsets/use", (r) => { use = r.request().postDataJSON().use; r.fulfill({ json: { ok: true } }); });
  await p.route("**/api/llmeyes/get", (r) => { asked = r.request().postDataJSON(); r.fulfill({ json: { busy: true, file: Q, got: 0, total: 899e6 } }); });
  await p.route("**/api/llmeyes/state", (r) => { polls++; if (polls > 2) has = true; r.fulfill({ json: polls > 2 ? { busy: false, file: Q, done: "mmproj.gguf" } : { busy: true, file: Q, got: 450e6, total: 899e6 } }); });
  await p.goto(URL_, { waitUntil: "domcontentloaded" }); await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3LoraTrain && document.getElementById("ltBtn"), null, { timeout: 60000 }); await p.waitForTimeout(4000);
  await p.evaluate(() => H3LoraTrain.show(true)); await p.waitForTimeout(800); await p.click('.ltd [data-ltab="dataset"]'); await p.waitForTimeout(500);
  const see = () => p.evaluate(() => ({ eyes: getComputedStyle(document.getElementById("ltEyes")).display !== "none" && document.getElementById("ltEyes").textContent, cap: document.getElementById("ltCap").disabled, val: document.getElementById("ltUse").value, msg: document.getElementById("ltMsg").textContent, groups: [...document.querySelectorAll("#ltUse optgroup")].map((g) => g.label), off: [...document.querySelectorAll("#ltUse option:disabled")].length }));
  let s = await see(); check("the chat models have their own group; the text model is greyed out; no ⬇ for Auto", s.groups.includes(G) && s.off === 1 && !s.eyes && !s.cap, s);
  await p.selectOption("#ltUse", "llm:" + Q); s = await see(); check("Qwen4 picked: ⬇ Get its vision file (0.9 GB), ✨ waits for it", /⬇ Get its vision file \(0\.9 GB\)/.test(s.eyes) && s.cap, s);
  if (process.env.SHOT) await p.locator("#ltDsPics").screenshot({ path: process.env.SHOT });
  await p.click("#ltEyes"); await p.waitForTimeout(500); s = await see(); check("it downloads, the % on the button", asked && asked.file === Q && /50 %/.test(s.eyes), [asked, s]);
  await p.waitForTimeout(3000); s = await see(); check("done: said, still picked, ✨ free, ⬇ gone", /can see pictures now/.test(s.msg) && s.val === "llm:" + Q && !s.eyes && !s.cap, s);
  check("no page errors", errs.length === 0, errs); await b.close(); console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
