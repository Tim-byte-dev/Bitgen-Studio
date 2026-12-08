#!/usr/bin/env node
/* bitGen Studio 3.259.0 in a REAL browser (Tim: "system stats and prompt dropdowns for image and video fail usually after each reset.
 * i used to just clear the cache and it worked again, but since we started saving and loading the layout in folder instead it hasn't
 * been working at all"):
 *   - the image editor's whole start made to throw (mount.js served with a throw): the page's start-up still runs - the System stats
 *     fill, the style lists are asked for, the dockers come up; the Console says why
 *   - a start with errors (an editor part made to throw) is SICK: settings\kept is not overwritten, a note says so; a good start
 *     keeps as before. (H3KeptTest lets the kept settings run under the test browser.) */
"use strict";
const fs = require("fs"), path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/", KEPT = path.join(__dirname, "..", "settings", "kept");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const keptAt = () => { try { return JSON.parse(fs.readFileSync(path.join(KEPT, "kept.json"), "utf8")).saved || null; } catch (e) { return null; } };
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const hadKept = fs.existsSync(KEPT);
  const b = await chromium.launch();
  try {
    // 1. the editor's whole mount throws: the rest of the start-up still runs
    let p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
    let styleAsked = false; p.on("request", (r) => { if (/\/api\/styles\?kind=image/.test(r.url())) styleAsked = true; });
    await p.route(/\/mount\.js/, async (r) => { const res = await r.fetch(); const body = (await res.text()).replace("function mountImageEditor() {", "function mountImageEditor() { throw new Error(\"test: the editor broke\");"); r.fulfill({ response: res, body }); });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady, null, { timeout: 60000 }).catch(() => {});
    await p.waitForTimeout(5000);
    const a = await p.evaluate(() => ({ ds: typeof dsReady !== "undefined" && !!dsReady, cpu: (document.querySelector("#stats") || { textContent: "" }).textContent, log: (document.getElementById("log") || { textContent: "" }).textContent }));
    check("the image editor's start throws -> the page's start-up still runs: the dockers come up, the System stats fill (CPU %), the image styles are asked for",
      a.ds && /\d+%/.test(a.cpu) && styleAsked, { ds: a.ds, cpu: a.cpu.slice(0, 80), styleAsked });
    check("…the 🖥 Console says the image editor did not start, and why", /\[error\] image editor: did not start: test: the editor broke/.test(a.log), a.log.split("\n").filter((l) => /image editor/.test(l)));
    await p.close();
    // 2. a good start keeps (as before)
    fs.rmSync(KEPT, { recursive: true, force: true });
    const ctx = await b.newContext({ viewport: { width: 1600, height: 1000 } });
    await ctx.addInitScript(() => { window.H3KeptTest = true; });
    p = await ctx.newPage();
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => window.H3Kept && window.H3Kept.problems && (window.H3Kept.sick === false || window.H3Kept.sick === true) && typeof dsReady !== "undefined" && dsReady, null, { timeout: 60000 });
    await p.waitForTimeout(5500);
    const g = await p.evaluate(() => ({ sick: window.H3Kept.sick, probs: window.H3Kept.problems }));
    check("a good start: not sick, kept in settings\\kept as before", g.sick === false && !!keptAt(), Object.assign(g, { kept: keptAt() }));
    await p.close(); await new Promise((r) => setTimeout(r, 1500));   // its closing beacon lands first
    const before = keptAt();
    // 3. a start with an editor part failing: sick - the kept copy is NOT overwritten, a note says so
    p = await ctx.newPage();
    await p.route(/\/pclights\.js/, async (r) => { const res = await r.fetch(); const body = (await res.text()).replace("  function install(E) {", "  function install(E) { throw new Error(\"test: the lights broke\");"); r.fulfill({ response: res, body }); });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady, null, { timeout: 60000 });
    await p.waitForTimeout(5500);
    await p.evaluate(() => { localStorage.setItem("h3.test.sick", String(Date.now())); return window.H3Kept.keepNow(false); });
    await p.waitForTimeout(800);
    const s = await p.evaluate(() => ({ sick: window.H3Kept.sick, probs: window.H3Kept.problems, note: [...document.querySelectorAll(".kpNote")].map((n) => n.textContent).join(" | ") }));
    check("a start where an editor part failed is SICK: named (image editor: PCLights did not start), settings\\kept NOT overwritten, a note says so",
      s.sick === true && s.probs.some((x) => /PCLights did not start/.test(x)) && keptAt() === before && /NOT overwritten/.test(s.note), Object.assign(s, { before, now: keptAt() }));
    await p.close(); await ctx.close();
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await b.close(); if (!hadKept) fs.rmSync(KEPT, { recursive: true, force: true }); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
