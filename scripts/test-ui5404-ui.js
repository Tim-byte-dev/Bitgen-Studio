#!/usr/bin/env node
/* bitGen Studio — 2.540.4 in a REAL browser: Settings ▸ Add-ons.
 * The tab is there (after Extensions) with the add-on cards (for / needs / size / state). 3.186.0 (Tim: "lets remove viggle
 * and viggle native and yue from bitgen"): no YuE2 music card, no Viggle (native) card any more. Against the running app
 * (H3_URL, default :8311). */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("SKIP: playwright is not installed here - the 2.540.4 browser test did not run"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.setDefaultTimeout(30000);
  const ev = (f, a) => p.evaluate(f, a);
  p.on("dialog", (d) => d.dismiss());
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Addons, null, { timeout: 60000 });
    await p.waitForTimeout(800);
    const tab = await ev(() => { const t = [...document.querySelectorAll("#settings .stabs button")].map((x) => x.dataset.stab); return { has: t.includes("addons"), afterExt: t.indexOf("addons") === t.indexOf("extensions") + 1 }; });
    check("Settings has an Add-ons tab, right after Extensions", tab.has && tab.afterExt, tab);
    await ev(() => window.H3Addons.open());
    await p.waitForFunction(() => document.querySelectorAll("#stab-addons .ao").length >= 2, null, { timeout: 60000 });   // the first look scans the ComfyUI folders 
    const cards = await ev(() => [...document.querySelectorAll("#stab-addons .ao")].map((c) => ({ id: c.dataset.addon, txt: c.textContent, btns: [...c.querySelectorAll("button")].map((x) => x.textContent) })));
    check("3.186.0: no YuE2 music card and no Viggle (native) card", !cards.some((c) => /^(yue2|viggle)$/.test(c.id) || /YuE2 music|Viggle \(native\)/.test(c.txt)), cards.map((c) => c.id));
    check("…the other cards are there (🤗 Hugging Face downloads first, 🔑 PlatoKeys second), each with a button", cards[0].id === "hf" && cards[1].id === "platokeys" && cards.every((c) => c.btns.length > 0), cards.map((c) => c.id + ":" + c.btns.join("|")));
    check("…the tab is shown (active)", await ev(() => document.getElementById("stab-addons").classList.contains("active")));
    const api = await (await fetch(URL_ + "api/addons")).json();
    check("GET /api/addons: no yue2 / viggle", Array.isArray(api.addons) && !api.addons.some((a) => /yue2|viggle/.test(a.id)), api.addons && api.addons.map((a) => a.id));
    const busy = await (await fetch(URL_ + "api/addons/nothing/install", { method: "POST" })).json();
    check("POST /api/addons/<unknown>/install -> an error", !!busy.error, busy);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("crashed: " + (e.stack || e), false); }
  finally { await b.close(); }
  console.log(`\n${pass} passed, ${fail} failed`);
  console.log(fail ? "RESULT: FAIL" : "RESULT: PASS");
  process.exit(fail ? 1 : 0);
})();
