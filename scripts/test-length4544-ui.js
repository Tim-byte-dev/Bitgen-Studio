#!/usr/bin/env node
/* bitGen Studio 3.454.4 against the RUNNING app (+ a real browser): A CHARACTER VIDEO'S LENGTH. Tim (18 Dec): "the character videos seem to
 * always be 8 seconds when i ask for 15. (overide in basic settings should always take preference over any other settings". The page's
 * secondsNow() with a character video of 8 s (its line) and Basic Settings' Length 15: ☑ Override = 15, ☐ = 8; no character video = 15. */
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
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch(), p = await b.newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && typeof secondsNow === "function" && document.getElementById("ovrStyle"), null, { timeout: 90000 });
    const r = await p.evaluate(() => { const s = document.getElementById("seconds"), o = document.getElementById("ovrStyle"), was = [s.value, o.checked];
      s.value = "15"; window.H3GenNow = { seconds: 8, selfie: "video", character: "Riley" };
      o.checked = true; const on = secondsNow(); o.checked = false; const off = secondsNow(); window.H3GenNow = null; const plain = secondsNow();
      s.value = was[0]; o.checked = was[1]; return { on, off, plain }; });
    check("a character video of 8 s (its line), Basic Settings' Length 15: ☑ Override = 15 s", r.on === 15, r);
    check("…☐ Override = its own 8 s", r.off === 8, r);
    check("…a plain video = Basic Settings' 15 s", r.plain === 15, r);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
