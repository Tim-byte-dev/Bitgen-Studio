#!/usr/bin/env node
/* bitGen Studio — 3.191.0 in a REAL browser: 🧪 the tester box's checklist - each release's items, ✓ logs working, ✗ opens
 * a flyout that needs words, ↺ opens it again, unanswered ones stay open (counted on the button), 📄 the log.
 * Tim (verbatim): "in the tester callout add a list of items you add in each release and user clicks x or tick ..."
 * Against the running app (H3_URL, default :8311). The app's logs/tester-*.{json,txt} are kept and put back. No Playwright = SKIP. */
"use strict";
const path = require("path");
const fs = require("fs");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("SKIP: playwright is not installed here - the 3.191 browser test did not run"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const ROOT = path.join(__dirname, "..");
const LOGS = path.join(ROOT, "logs"), KEEP = {};
let pass = 0, fail = 0;
const check = (n, cond, got) => { if (cond) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };

(async () => {
  for (const f of ["tester-checks.json", "tester-log.txt"]) { const p = path.join(LOGS, f); KEEP[f] = fs.existsSync(p) ? fs.readFileSync(p) : null; if (KEEP[f]) fs.rmSync(p); }
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => window.H3TesterBar && document.getElementById("statusbar"), null, { timeout: 60000 });
    // be a tester for the test (the community server is not here)
    await ev(async () => { const S = H3TesterBar.state(); S.tester = true; S.version = (await (await fetch("/api/update/info")).json()).version; S.release = { ok: 0, broken: 0, mine: null, notes: [] };
      S.checks = await (await fetch("/api/tester/items?version=" + S.version)).json(); H3TesterBar.open(); });
    await p.waitForSelector("#tbList .tbIt", { timeout: 8000 });
    const a = await ev(() => ({ n: document.querySelectorAll("#tbList .tbIt").length, h5: [...document.querySelectorAll("#tbList h5")].map((x) => x.textContent), log: !!document.getElementById("tbLog") && !!document.getElementById("tbLogDl") }));
    check("the tester box lists each release's items, grouped by version, with 📄 Log file + ⤓", a.n >= 10 && a.h5.length >= 4 && a.log, a);
    const first = await ev(() => document.querySelector("#tbList .tbIt").dataset.item);
    await p.click(`[data-item="${first}"] [data-works]`);
    await p.waitForFunction((k) => { const r = document.querySelector(`[data-item="${k}"]`); return r && r.classList.contains("works"); }, first, { timeout: 5000 }).catch(() => {});
    const w = await ev((k) => ({ cls: document.querySelector(`[data-item="${k}"]`).className, msg: document.getElementById("tbMsg").textContent }), first);
    check("✓ marks it working", /works/.test(w.cls) && /working/.test(w.msg), w);
    const second = await ev(() => document.querySelectorAll("#tbList .tbIt")[1].dataset.item);
    await p.click(`[data-item="${second}"] [data-broken]`);
    const fl = await ev(() => { const f = document.querySelector(".tbFly:not([hidden]) textarea"); return !!f; });
    check("✗ opens a flyout to describe the problem", fl);
    await p.click(".tbFly:not([hidden]) [data-save]");
    await p.waitForTimeout(300);
    const e1 = await ev(() => document.getElementById("tbMsg").textContent);
    check("Save ✗ without words is refused", /say what is wrong/.test(e1), e1);
    await p.fill(".tbFly:not([hidden]) textarea", "the button does nothing");
    await p.click(".tbFly:not([hidden]) [data-save]");
    await p.waitForFunction((k) => { const r = document.querySelector(`[data-item="${k}"]`); return r && r.classList.contains("broken"); }, second, { timeout: 5000 }).catch(() => {});
    const br = await ev((k) => ({ cls: document.querySelector(`[data-item="${k}"]`).className, pr: (document.querySelector(`[data-item="${k}"] .pr`) || {}).textContent }), second);
    check("✗ saved with the problem shown under it", /broken/.test(br.cls) && /does nothing/.test(br.pr || ""), br);
    const C = await ev(async () => (await (await fetch("/api/tester/items")).json()));
    const btn = await ev(() => (document.getElementById("tTest") || {}).textContent || "");
    check("the rest stay open (counted on the 🧪 button)", C.works === 1 && C.broken === 1 && C.open === C.items.length - 2 && new RegExp(C.open + " open").test(btn), { works: C.works, broken: C.broken, open: C.open, btn });
    const log = await (await fetch(URL_ + "api/tester/log")).text();
    check("the log: working + broken lines, a summary on top", /✓ WORKS/.test(log) && /✗ BROKEN .*problem: the button does nothing/.test(log) && /1 work, 1 broken/.test(log), log.slice(0, 400));
    await p.click(`[data-item="${first}"] [data-reopen]`);
    await p.waitForTimeout(400);
    const ro = await ev((k) => document.querySelector(`[data-item="${k}"]`).className, first);
    check("↺ opens it again", /open/.test(ro), ro);
    await ev(() => { const c = document.getElementById("tbOnlyOpen"); c.click(); });
    await p.waitForTimeout(300);
    const oo = await ev(() => [...document.querySelectorAll("#tbList .tbIt")].every((r) => r.classList.contains("open")));
    check("'open only' hides the answered ones", oo);
    const nul = await ev(() => /\bnull\b/.test(document.getElementById("tbList").textContent));
    check("no stray 'null' in the rows", !nul);
    check("no page errors", errs.length === 0, errs);
  } catch (e) {
    check("the browser run finished", false, String(e && e.stack || e).slice(0, 900));
  } finally {
    await b.close();
    for (const f of Object.keys(KEEP)) { const p2 = path.join(LOGS, f); try { fs.rmSync(p2, { force: true }); if (KEEP[f]) fs.writeFileSync(p2, KEEP[f]); } catch { /* fine */ } }
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
