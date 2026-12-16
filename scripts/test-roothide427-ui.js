#!/usr/bin/env node
/* bitGen Studio 3.427.0 against the RUNNING app (+ a real browser): 🙈 the "Tidy install folder" switch in Settings ▸ General ▸ ⟳ Updates.
 * Tim (17 Dec, verbatim): "just hide the code folders and the files in the root folder except the installs and start".
 * Here (Linux - no hidden flag) the switch shows greyed with the reason; its setting is saved through the real route and put back.
 * Hiding itself (attrib / chflags) is in test-roothide427 with a stand-in. */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = (process.env.H3_URL || "http://127.0.0.1:8311/").replace(/\/$/, "");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const post = async (p, b) => (await fetch(URL_ + p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b || {}) })).json();
const getj = async (p) => (await fetch(URL_ + p)).json();
(async () => {
  try { const r = await fetch(URL_ + "/"); if (!r.ok) throw 0; } catch { console.log("FAIL: no studio at " + URL_); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const s0 = await getj("/api/update/settings");
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1500, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  try {
    check("GET /api/update/settings: hide_app_files on by default, can_hide (Windows / macOS only)", s0.hide_app_files === true && s0.can_hide === (process.platform === "win32" || process.platform === "darwin") && s0.auto_check !== undefined, s0);
    await p.goto(URL_ + "/", { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => document.getElementById("upHide") && document.getElementById("openSettings"), null, { timeout: 60000 });
    await p.evaluate(() => { if (typeof openSettings === "function") openSettings(); else document.getElementById("openSettings").onclick(); });
    await p.waitForTimeout(800);
    await p.evaluate(() => { const t = document.querySelector('[data-stab="general"], [data-tab="stab-general"]'); if (t) t.click(); });
    await p.waitForFunction(() => document.getElementById("upHide").checked === true, null, { timeout: 8000 });
    const ui = await p.evaluate(() => { const r = document.getElementById("upHideRow"), c = document.getElementById("upHide"); return { text: r.textContent.trim(), inUpdates: !!r.closest("#upSec"), visible: !!(r.offsetWidth || r.offsetHeight), checked: c.checked, disabled: c.disabled, title: r.title }; });
    check("Settings ▸ General ▸ ⟳ Updates: \"🙈 Tidy install folder - hide the app's own folders and files\", ticked", ui.inUpdates && ui.visible && ui.text === "🙈 Tidy install folder - hide the app's own folders and files" && ui.checked, ui);
    if (s0.can_hide) {
      await p.click("#upHide"); await p.waitForTimeout(600);
      check("unticked -> saved off (shown again)", (await getj("/api/update/settings")).hide_app_files === false);
      await p.click("#upHide"); await p.waitForTimeout(600);
    } else {
      check("here (no hidden flag): greyed, saying Windows and macOS only", ui.disabled && /Windows and macOS only/.test(ui.title), ui);
      const off = await post("/api/update/settings", { hide_app_files: false }), keep = (await getj("/api/update/settings")).auto_check;
      check("the route: saved off without touching the startup check", off.hide_app_files === false && keep === s0.auto_check, [off, keep]);
      await post("/api/update/settings", { hide_app_files: true });
    }
    check("…back on", (await getj("/api/update/settings")).hide_app_files === true);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  try { await post("/api/update/settings", { hide_app_files: s0.hide_app_files !== false }); } catch (e) { /* fine */ }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
