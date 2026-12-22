#!/usr/bin/env node
/* bitGen Studio 3.508.0 in a REAL browser: "when a new job starts in the lora creator, clear the sample images from the previous job" (Tim).
 * A job with samples; ▶ Start (its answer and the run's own stood in - no training here): the old ones go at once, the new one shows while
 * the run is still running. */
"use strict";
const path = require("path"), fs = require("fs"), { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
if (!chromium) { console.log("SKIP: playwright is not installed here"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/", JOB = "e2e_s508";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + "\n      got " + JSON.stringify(got).slice(0, 600)); } };
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
(async () => {
  let out = "", b = null;
  try {
    const J = { "Content-Type": "application/json" };
    await fetch(URL_ + "api/loratrain/job", { method: "POST", headers: J, body: JSON.stringify({ settings: { name: JOB, preset: "zimage_turbo" } }) });
    await fetch(URL_ + "api/loratrain/dataset/" + JOB + "/add?file=a.png", { method: "POST", body: PNG });
    out = (await (await fetch(URL_ + "api/loratrain")).json()).outputs_dir; const sm = path.join(path.dirname(out), "lora", JOB, "output", JOB, "samples");
    fs.mkdirSync(sm, { recursive: true }); fs.writeFileSync(path.join(sm, "1766370000__000000250_0.png"), PNG);
    b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1900, height: 1150 } });
    let gal = 0; const run = () => ({ id: "e2e508", status: "running", params: { mode: "lora_train" }, log: ["[lora] training"], log_next: 1, gallery: gal, chunk: { i: 0, n: 1 } });
    await p.route("**/api/loratrain", async (r) => { const x = await r.fetch(), j = await x.json(); j.aitk = Object.assign({}, j.aitk, { ready: true, state: "ready" }); await r.fulfill({ response: x, json: j }); });
    await p.route("**/api/loratrain/start/**", (r) => { fs.renameSync(sm, sm + "-old"); return r.fulfill({ json: { job: run(), notes: [] } }); });
    await p.route("**/api/jobs/e2e508*", (r) => r.fulfill({ json: run() }));
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3LoraTrain && document.getElementById("ltBtn"), null, { timeout: 60000 }); await p.waitForTimeout(4500);
    await p.evaluate(() => H3LoraTrain.show(true)); await p.waitForTimeout(600); await p.evaluate((j) => H3LoraTrain.select(j), JOB); await p.click('.ltd [data-ltab="run"]'); await p.waitForSelector("#ltP_run .lsamp img", { timeout: 8000 });
    await p.click("#ltStart"); await p.waitForFunction(() => /queued/.test(document.getElementById("ltMsg").textContent), null, { timeout: 8000 });
    check("▶ Start: the last run's samples are gone at once", await p.evaluate(() => !document.querySelector("#ltP_run .lsamp")), 1);
    fs.mkdirSync(sm); fs.writeFileSync(path.join(sm, "1766390000__000000500_0.png"), PNG); gal = 1;
    await p.waitForSelector("#ltP_run .lsamp img", { timeout: 12000 }).catch(() => {});
    const s = await p.evaluate(() => ({ src: [...document.querySelectorAll("#ltP_run .lsamp img")].map((i) => i.title), live: !!document.getElementById("ltStop") }));
    check("this run's sample shows while it is still training, alone", s.src.join() === "1766390000__000000500_0.png" && s.live, s);
    const g = await (await fetch(URL_ + "api/outputs?kind=images")).json(); check("the old one is still in the Gallery", g.some((x) => x.name === "lora_" + JOB + "_step00250_1.png"), g.slice(0, 3));
  } catch (e) { check("no error", false, String(e && e.stack)); }
  if (b) await b.close();
  await fetch(URL_ + "api/loratrain/job/" + JOB, { method: "DELETE" }).catch(() => {}); try { for (const f of fs.readdirSync(out)) if (f.startsWith("lora_" + JOB)) fs.rmSync(path.join(out, f)); } catch { /* none */ }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
