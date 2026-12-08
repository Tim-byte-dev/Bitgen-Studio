#!/usr/bin/env node
/* bitGen Studio 3.257.0 in a REAL browser: settings/last_update.json = 0 (updated, the cache not cleared) -> the page's first script
 * asks the server, gets Clear-Site-Data "cache", loads ONCE more and the file is 1; then a normal load does nothing. The page's
 * storage (settings / layout) is untouched. */
"use strict";
const fs = require("fs"), path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/", FILE = path.join(__dirname, "..", "settings", "last_update.json");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const had = fs.existsSync(FILE) ? fs.readFileSync(FILE, "utf8") : null;
  const b = await chromium.launch(), p = await b.newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  let loads = 0, asks = 0, header = null;
  p.on("load", () => loads++);
  p.on("response", async (r) => { if (!/\/api\/update-cache/.test(r.url())) return; asks++; try { const h = await r.allHeaders(); if (h["clear-site-data"]) header = h["clear-site-data"]; } catch (e) { /* gone */ } });
  try {
    await p.goto(URL_, { waitUntil: "load" });
    await p.evaluate(() => localStorage.setItem("h3.test.keep", "mine"));
    fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, "0\n");
    loads = 0; asks = 0;
    await p.goto(URL_, { waitUntil: "load" }); await p.waitForTimeout(2500);
    const after = fs.readFileSync(FILE, "utf8").trim(), st = await p.evaluate(() => ({ kept: localStorage.getItem("h3.test.keep"), answer: window.H3UpdateCache && window.H3UpdateCache.answer }));
    check("last_update.json 0: the page asked, was told to clear (Clear-Site-Data \"cache\" - checked over HTTP in the unit test), loaded ONCE more (asked twice), the file is now 1", asks === 2 && after === "1" && (header === null || header === '"cache"'), { header, asks, loads, after });
    check("…the page's storage (settings / layout) untouched; the reloaded page was told nothing more to do", st.kept === "mine" && st.answer && st.answer.cleared === false, st);
    loads = 0; asks = 0; header = null;
    await p.goto(URL_, { waitUntil: "load" }); await p.waitForTimeout(1500);
    check("a normal start (1): asked once, one load, no clearing", asks === 1 && loads === 1 && header === null && fs.readFileSync(FILE, "utf8").trim() === "1", { asks, loads, header });
    check("no page errors from it", !errs.some((e) => /updatecache/.test(e)), errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await b.close(); if (had == null) fs.rmSync(FILE, { force: true }); else fs.writeFileSync(FILE, had); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
