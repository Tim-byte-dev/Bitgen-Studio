#!/usr/bin/env node
/* bitGen Studio — 3.582.0 in a REAL browser: BASIC SETTINGS ▸ IMAGE ▸ ASPECT WORKS ONLY WITH A SIZE.
 * Tim: "when size is set to style's own it ignores the aspect ratio setting in basic settings (when using style size disable the aspect
 * ratio, when user selects a size the enable aspect ratio)". Nothing renders: the request is read.
 * Against the running app (H3_URL, default the e2e server on :8311). No Playwright = SKIP. */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
if (!chromium) { console.log("SKIP: playwright is not installed here"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1900, height: 1100 } });
  const errs = [], sent = []; p.on("pageerror", (e) => errs.push(String(e.message).slice(0, 200))); p.on("dialog", (d) => d.accept().catch(() => {}));
  await p.route("**/api/genimage", (r) => { sent.push(JSON.parse(r.request().postData() || "{}")); r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: "x1", ok: true }) }); });
  const boot = async () => { await p.waitForFunction(() => window.H3StyleBasic && H3StyleBasic.ready(), null, { timeout: 90000 }); await p.waitForTimeout(600);
    await p.evaluate(() => { const g = document.getElementById("genModeSel"); g.value = "image"; g.dispatchEvent(new Event("change", { bubbles: true })); let e = document.getElementById("sec-basic"); while (e && getComputedStyle(e).position !== "fixed") e = e.parentElement; if (e) { e.style.left = "600px"; e.style.top = "60px"; e.style.width = "340px"; e.style.zIndex = 99999; } window.ensureComfyReady = async () => true; window.comfyPreflight = async () => null; if (window.H3ModelsFound) H3ModelsFound.ensure = async () => true; const o = document.getElementById("ovrStyle"); if (!o.checked) o.click(); });
    await p.locator("#imgRes").scrollIntoViewIfNeeded(); };
  const ar = () => p.evaluate(() => { const e = document.getElementById("imgAr"); return { off: e.disabled, v: e.value, title: e.title, op: getComputedStyle(e).opacity, wh: document.getElementById("imgWh").textContent }; });
  const gen = async () => { await p.evaluate(() => startImageJob("a red car")); await p.waitForTimeout(300); return sent.pop() || {}; };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" }); await boot();
    await p.selectOption("#imgRes", "1024"); let a = await ar();
    check("a Size picked: Aspect can be used", a.off === false && a.op === "1", a);
    await p.selectOption("#imgAr", "9:16"); let g = await gen();
    check("...9:16 at 1024 is what the picture asks for (576 x 1024)", g.width === 576 && g.height === 1024, g);
    await p.selectOption("#imgRes", ""); a = await ar();
    check("Style's own: Aspect is greyed out and says why", a.off === true && +a.op < 0.6 && /pick a Size/.test(a.title) && /style's own size/.test(a.wh), a);
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT, clip: { x: 590, y: 50, width: 360, height: 420 } });
    g = await gen(); check("...and no size goes with the picture", !("width" in g) && !("height" in g), g);
    await p.waitForTimeout(1500); await p.reload({ waitUntil: "domcontentloaded" }); await boot(); a = await ar();
    check("the app opened again with Style's own: still greyed out", a.off === true, a);
    await p.selectOption("#imgRes", "1280"); a = await ar();
    check("a Size again: Aspect is back with the 9:16 it had", a.off === false && a.v === "9:16" && /720×1280/.test(a.wh), a);
    await p.waitForTimeout(1500); await p.reload({ waitUntil: "domcontentloaded" }); await boot(); a = await ar();
    check("...and after a restart too", a.off === false && a.v === "9:16", a);
    await p.selectOption("#imgAr", "1:1"); await p.selectOption("#imgRes", ""); await p.waitForTimeout(900);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e)); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
