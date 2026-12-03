#!/usr/bin/env node
/* bitGen Studio 3.158.0 in a REAL browser, against the running app (H3_URL): 🎬 3D → VIDEO in the character-swap dialog -
 * Engine ▸ 3D → Video (H3) is kept by the server and explained in the dialog; ⚙ SelfLift sampler ticked = saved with the
 * settings. The engine / settings are put back. The render itself needs ComfyUI + MiniMax H3 (scripts/test-m3dv315800.js / .py
 * test the job and the graph). No Playwright = SKIP. */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("SKIP: playwright is not installed here - the 3.158.0 browser test did not run"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
(async () => {
  const st0 = await (await fetch(URL_ + "api/swapdlg")).json();
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.SwapDialog, null, { timeout: 60000 });
    await p.waitForTimeout(500);
    await ev(() => window.SwapDialog.open()); await p.waitForFunction(() => window.SwapDialog.state() && window.SwapDialog.state().q("swEng"), null, { timeout: 10000 });
    const opts = await ev(() => [...window.SwapDialog.state().q("swEng").options].map((o) => o.value + "=" + o.textContent));
    await ev(() => { const s = window.SwapDialog.state().q("swEng"); s.value = "h3_3d"; s.dispatchEvent(new Event("change")); });
    await p.waitForFunction(() => /3D → Video/.test(window.SwapDialog.state().q("swMsg").textContent), null, { timeout: 10000 }).catch(() => {});
    const m = await ev(() => window.SwapDialog.state().q("swMsg").textContent), srv = await (await fetch(URL_ + "api/swapdlg")).json();
    check("Engine ▸ 3D → Video (H3): listed, kept by the server, explained (the clip = layout / movement / camera, the picture = the look, H3 makes the sound)",
      opts.includes("h3_3d=3D → Video (H3)") && srv.engine === "h3_3d" && /grey shapes, a stand-in figure/.test(m) && /H3 makes the sound/.test(m), { opts, engine: srv.engine, m });
    await ev(() => window.SwapDialog._api.openSettings()); await p.waitForTimeout(300);
    const before = await ev(() => { const x = window.SwapDialog.state().setDlg.g("ssSelfLift"); return x ? { on: x.checked, label: x.parentNode.textContent } : null; });
    await ev(() => { window.SwapDialog.state().setDlg.g("ssSelfLift").checked = true; return window.SwapDialog._api.saveSettings(); });
    await p.waitForTimeout(400);
    const after = await (await fetch(URL_ + "api/swapdlg")).json();
    check("⚙ SelfLift sampler: off by default, ticked = saved with the dialog's settings", before && before.on === false && /SelfLift sampler/.test(before.label) && after.settings && after.settings.selflift === true, { before, s: after.settings });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: threw " + (e.stack || e.message)); }
  await b.close();
  await fetch(URL_ + "api/swapdlg/set", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ engine: st0.engine || "h3", settings: st0.settings || {} }) });
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})();
