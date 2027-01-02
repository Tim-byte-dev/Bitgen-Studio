#!/usr/bin/env node
/* bitGen Studio — 3.606.0 in a REAL browser: 📏 pipes built by words beside other solids stay where their points are; an add-on's own keys open nothing of bitGen's. Against the running app (H3_URL). */
"use strict";
const path = require("path"), { execSync } = require("child_process"); let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/"; let pass = 0, fail = 0; const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here\n\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1000, height: 700 } });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" }); await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3BuildCard, null, { timeout: 60000 }); await p.evaluate(() => H3BuildCard.ready()); await p.evaluate(() => H3PushPull.newModel && H3PushPull.newModel()); await p.waitForTimeout(500);
    const run = (t) => p.evaluate(async (q) => { await PPAiBuild.run(q, {}); return Object.fromEntries(PPAiBuild.allFacts().map((f) => [f.name.replace(/ /g, "_"), [f.from_mm, f.to_mm]])); }, t);
    const r = await run("k1 = box w=100 d=100 h=100 at=0,0,0\nk2 = pipe pts=(1400,0,1760)(6300,0,1760) r=86\ncolor k2 #ff0000"); check("a pipe in a model that has something in it already is where its points say", r.k2 && Math.abs(r.k2[0][0] - 1400) < 2 && Math.abs(r.k2[1][0] - 6300) < 2, r);
    const s = await run("k3 = pipe pts=(0,0,0)(0,0,2000) r=50"); check("and the next one too", s.k3 && Math.abs(s.k3[0][0] + 50) < 2 && Math.abs(s.k3[1][2] - 2000) < 2, s.k3); check("the first ones have not moved", JSON.stringify(s.k2) === JSON.stringify(r.k2), s.k2);
    const k = await p.evaluate(async () => { const d = document.createElement("div"); d.id = "zzkeys"; d.tabIndex = 0; d.setAttribute("data-own-keys", "1"); d.style.cssText = "position:fixed;left:0;top:0;width:200px;height:200px;z-index:2147483600"; window.zz = []; d.addEventListener("keydown", (e) => zz.push(e.key)); document.body.appendChild(d); d.focus(); return 1; }); void k;
    const open = () => p.evaluate(() => [...document.querySelectorAll(".bdock:not(.dockgone)")].map((d) => d.id).sort().join()); await p.mouse.move(100, 100); const was = await open(); for (const q of ["p", "l", "s", "2"]) await p.keyboard.press(q); const now = await open(); check("P, L, S, 2 over an add-on with keys of its own: it gets them, bitGen does nothing", was === now && (await p.evaluate(() => zz.join(""))) === "pls2", { same: was === now, got: await p.evaluate(() => zz) });
  } catch (e) { check("no error", false, String(e && e.stack || e)); }
  await b.close(); console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
