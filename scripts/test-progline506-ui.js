#!/usr/bin/env node
/* bitGen Studio 3.506.0 in a REAL browser: the progress on one line (Tim: "could we have the progress bar on one line please? same with
 * downloads?") - a training job's answers (stood in, his own lines) in the 📟 Console and the 🎓 Run box; its Queue row without
 * "undefined×undefined". */
"use strict";
const path = require("path"), { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
if (!chromium) { console.log("SKIP: playwright is not installed here"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + "\n      got " + JSON.stringify(got).slice(0, 900)); } };
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1900, height: 1150 } });
  try {
    let step = 70; const all = ["[lora] training riley - 94 pictures, 1000 steps"];
    const J = () => ({ id: "e2e506", status: "running", created: Date.now() / 1000, started: Date.now() / 1000, params: { mode: "lora_train", prompt: "LoRA riley" }, progress: { step, total: 1000, pct: step / 10 }, chunk: { i: 0, n: 1 }, preview_version: 0 });
    await p.route("**/api/jobs", async (r) => r.fulfill({ json: [J()] }));
    await p.route("**/api/jobs/e2e506*", async (r) => { for (let i = 0; i < 3; i++) { step++; all.push(`[lora] step ${step}/1000 loss 4.8${step}e-01  riley:   ${Math.floor(step / 10)}%|▊         | ${step}/1000 [01:58<16:05,  1.06s/it, lr: 1.0e-04 loss: 4.8${step}e-01]`); }
      const from = +new URL(r.request().url()).searchParams.get("log_from") || 0; await r.fulfill({ json: Object.assign(J(), { log: all.slice(from), log_next: all.length }) }); });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Prog && document.querySelector('.job[data-id="e2e506"]'), null, { timeout: 60000 });
    const row = await p.evaluate(() => document.querySelector('.job[data-id="e2e506"] .id').textContent);
    check("the Queue row names the job without undefined×undefined", row === "e2e506 · lora_train", row);
    await p.waitForTimeout(5000);   // the start's own words in the Console first
    await p.evaluate(() => document.querySelector('.job[data-id="e2e506"]').click()); await p.waitForTimeout(6000);
    const t = await p.evaluate(() => document.getElementById("log").textContent), bars = t.split("\n").filter((l) => /step \d+\/1000/.test(l));
    check("the Console: one step line, the newest, after several polls", all.length > 7 && bars.length === 1 && +/step (\d+)/.exec(bars[0])[1] > 76 && /training riley/.test(t), { n: all.length, t: t.slice(-500) });
    const run = await p.evaluate((a) => { const st = H3LoraTrain.state(); return H3Prog.fold(a).length + "/" + !!st; }, all);
    check("the 🎓 Run box folds the same lines", run === "2/true", run);
  } catch (e) { check("no error", false, String(e && e.stack)); }
  await b.close(); console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
