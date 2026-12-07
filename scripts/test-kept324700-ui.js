#!/usr/bin/env node
/* bitGen Studio 3.247.0 in a REAL browser: settings, theme and layout kept in settings\kept (static/settingskeep.js) - kept, the
 * storage cleared = it comes back by itself; 🧯 Reset = frozen + the question; OK = the storage AND the layout files back. */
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
const fs = require("fs");
const ROOT = path.join(__dirname, ".."), KEPT = path.join(ROOT, "settings", "kept");
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  // this test resets the dockers: the install folder's layout files and settings\kept are put back afterwards
  const LF = ["docker_status.json", "docker.cfg", "dialog_layout.cfg", "panel_layout.cfg", "workspaces.json", "basic.cfg", "folder_filters.cfg"], saved = {};
  for (const f of LF) { try { saved[f] = fs.readFileSync(path.join(ROOT, f)); } catch { /* none */ } }
  const keptBefore = fs.existsSync(KEPT); if (keptBefore) fs.renameSync(KEPT, KEPT + ".testbak");
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  await p.addInitScript(() => { window.H3KeptTest = true; });        /* 3.250.0: an automated browser is left out on purpose - this test opts in */
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  const standing = async () => { await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Kept, null, { timeout: 60000 }); await p.waitForTimeout(3800); };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" }); await standing();
    await ev(() => { localStorage.setItem("zz.kepttest", "kept-1"); });
    const r1 = await ev(() => window.H3Kept.keepNow(true));
    const onDisk = JSON.parse(fs.readFileSync(path.join(KEPT, "browser-storage.json"), "utf8"));
    check("💾 kept: the page's storage in settings\\kept\\browser-storage.json + the layout files copied", r1 && r1.saved && onDisk["zz.kepttest"] === "kept-1" && fs.existsSync(path.join(KEPT, "files", "docker_status.json")), { r1, has: onDisk["zz.kepttest"] });
    // the cache / storage cleared -> it comes back by itself, before the page reads it
    await ev(() => localStorage.clear());
    await p.reload({ waitUntil: "domcontentloaded" });
    const early = await ev(() => localStorage.getItem("zz.kepttest"));
    await standing();
    const n1 = await ev(() => ({ note: window.H3Kept.restored, dlg: [...document.querySelectorAll(".kpNote")].map((x) => x.textContent).join(" "), modal: !!(document.getElementById("notedlg") || {}).open }));
    check("the browser storage cleared: on the next start the kept settings are back BEFORE the page reads them, and a note that does not block the page says so", early === "kept-1" && /settings\\\\kept|settings\\kept/.test(n1.note) && /cleared/.test(n1.dlg) && !n1.modal, { early, n1 });
    // Settings ▸ Dockers shows it
    await ev(() => { if (typeof openSettings === "function") openSettings(); }); await p.waitForTimeout(300);
    await ev(() => { const t = document.querySelector('#settings .stabs [data-stab="dockers"]'); if (t) t.click(); }); await p.waitForTimeout(400);
    const row = await ev(() => { window.H3Kept.paint(); const t = document.getElementById("kpTxt"); return t ? { txt: t.textContent, load: !!document.getElementById("kpLoad"), now: !!document.getElementById("kpNow") } : null; });
    check("Settings ▸ Dockers: 💾 settings\\kept: kept <when> + ↺ Load my last settings + 💾 Keep now", !!row && /kept \d{4}-\d\d-\d\d/.test(row.txt) && row.load && row.now, row);
    await ev(() => { const s = document.getElementById("settings"); if (s && s.close) try { s.close(); } catch (e) { /* fine */ } });
    // 🧯 Reset: the storage + layout reset, the kept copy frozen, the question
    await ev(() => { localStorage.setItem("zz.kepttest", "kept-1"); });
    await p.goto(URL_ + "?safe-layout=1", { waitUntil: "domcontentloaded" }); await standing();
    await p.waitForFunction(() => { const d = document.getElementById("notedlg"); return d && d.open && /Load your last settings/.test(document.getElementById("note_body").textContent); }, null, { timeout: 20000 }).catch(() => {});
    const r2 = await ev(() => ({ val: localStorage.getItem("zz.kepttest"), frozen: window.H3Kept.status().frozen, q: /Load your last settings/.test((document.getElementById("note_body") || {}).textContent || "") }));
    const kept2 = JSON.parse(fs.readFileSync(path.join(KEPT, "browser-storage.json"), "utf8"));
    check("🧯 Reset: the storage is fresh, the kept copy FROZEN (not overwritten by the defaults) and the page asks to load it back", r2.val === null && r2.frozen === true && r2.q && kept2["zz.kepttest"] === "kept-1", r2);
    await Promise.all([p.waitForNavigation({ waitUntil: "domcontentloaded" }).catch(() => {}), ev(() => document.getElementById("note_ok").click())]);
    await p.waitForTimeout(1500); await standing();
    const r3 = await ev(() => ({ val: localStorage.getItem("zz.kepttest"), frozen: window.H3Kept.status().frozen }));
    const dock = fs.existsSync(path.join(ROOT, "docker_status.json"));
    check("…OK: the page reloads once with the kept storage AND the layout files put back, no longer frozen", r3.val === "kept-1" && r3.frozen === false && dock, { r3, dock });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally {
    await b.close();
    for (const f of LF) { try { if (saved[f]) fs.writeFileSync(path.join(ROOT, f), saved[f]); } catch { /* fine */ } }
    try { fs.rmSync(KEPT, { recursive: true, force: true }); if (keptBefore) fs.renameSync(KEPT + ".testbak", KEPT); } catch { /* fine */ }
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
