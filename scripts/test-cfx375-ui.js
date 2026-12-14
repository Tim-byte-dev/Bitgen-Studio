#!/usr/bin/env node
/* bitGen Studio 3.375.0 against the RUNNING app: Settings ▸ General ▸ 🌐 Web search ▸ 🦊 Real browser. Tim: "bitgen keeps getting 403
 * error, can we add this as an option in the settings-general tab?". The row is there (Off / When blocked / Always, type like a person,
 * show it, ⬇ Install the real browser), a choice is saved by the server, Install starts the job (the real install is not run here - its
 * POST is caught), the status line says what it will do. The mode is put back to what it was after. */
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
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here - this test needs it"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const was = await fetch(URL_ + "api/websearch/settings").then((r) => r.json()).catch(() => null);
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  let installs = 0;
  await p.route("**/api/websearch/camoufox/install", (r) => { installs++; r.fulfill({ json: { ok: true, job: { state: "running", error: "" } } }); });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3WebSearchSet && document.getElementById("s_wsCfx"), null, { timeout: 60000 });
    const row = await p.evaluate(() => ({ opts: [...document.querySelectorAll("#s_wsCfx option")].map((o) => o.value), human: !!document.getElementById("s_wsCfxHuman"), show: !!document.getElementById("s_wsCfxShow"), inst: (document.getElementById("s_wsCfxInstall") || {}).textContent }));
    check("Settings ▸ General: 🦊 Real browser - Off / When blocked / Always, type like a person, show it, ⬇ Install the real browser", JSON.stringify(row.opts) === '["off","blocked","always"]' && row.human && row.show && /Install the real browser/.test(row.inst || ""), row);
    await p.evaluate(() => { const s = document.getElementById("s_wsCfx"); s.value = "blocked"; s.dispatchEvent(new Event("change")); });
    await p.waitForTimeout(600);
    const sv = await fetch(URL_ + "api/websearch/settings").then((r) => r.json());
    check("…When blocked picked: saved by the server", sv.camoufox && sv.camoufox.mode === "blocked", sv.camoufox);
    const st = await p.evaluate(() => document.getElementById("s_wsStatus").textContent);
    check("…the status line says so (picked but not installed yet, or the real browser when blocked)", /🦊/.test(st), st);
    await p.evaluate(() => document.getElementById("s_wsCfxInstall").click()); await p.waitForTimeout(400);
    check("⬇ Install the real browser: the install starts (its POST)", installs === 1, installs);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  try { await fetch(URL_ + "api/websearch/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cfxMode: (was && was.camoufox && was.camoufox.mode) || "off" }) }); } catch (e) { /* the app is gone */ }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
