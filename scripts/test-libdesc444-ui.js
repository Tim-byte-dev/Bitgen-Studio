#!/usr/bin/env node
/* bitGen Studio 3.444.0 against the RUNNING app (+ a real browser): ✍ A CHARACTER'S LIBRARY IN ITS OWN WORDS. Tim (17 Dec, verbatim): "add the
 * library descriptions written by the character".
 *   ✏ him ▸ 📚 Knowledge ▸ 🔎 Search their memory: "✍ Library in their own words: 0 of 2" -> ✍ Let him describe the rest (the POST answered
 *   by the REAL lib/libraryDescribe.js in this process with a stand-in for HIS LLM) -> "2 of 2 ✓" -> a search with words only in HIS line
 *   finds the entry (the app's /api/characters/memory - the library rebuilt from his lines). */
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const ROOT = path.join(__dirname, "..");
const NAME = "UI444 Kevin";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const Ch = require(path.join(ROOT, "lib", "characters.js")), M = require(path.join(ROOT, "lib", "characterMind.js")), LD = require(path.join(ROOT, "lib", "libraryDescribe.js"));
  try { Ch.remove(NAME); } catch (e) { /* none */ }
  Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person", persona: "A designer.", llm_file: "kev.gguf", bitgen: { speaksAs: "Kev" } }));
  const dir = M.mindDir(NAME); fs.mkdirSync(path.join(dir, "knowledge"), { recursive: true });
  fs.writeFileSync(path.join(dir, "knowledge", "Kevin.kind"), "k1\tok\tprinting\tbleed,print\n");
  fs.writeFileSync(path.join(dir, "knowledge", "Kevin_2026-12.know"), "## k1 | printing | Bleed\n_2026-12-01_\n\nA print job needs 3 mm bleed on every side.\n\n---\n");
  require(path.join(ROOT, "lib", "characterShelf.js")).addLink(dir, { title: "Poster Handbook", url: "https://example.com/posters", note: "making posters", by: "tim" });
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); } catch (e) { ds0 = null; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  const asked = [];
  try {
    await p.route("**/api/characters/library/describe", async (rt) => {
      if (rt.request().method() !== "POST") return rt.continue();
      const q = JSON.parse(rt.request().postData() || "{}");
      const r = await LD.describe(null, { name: q.name, complete: async (o) => { asked.push(o); await new Promise((ok) => setTimeout(ok, 500)); const L = o.messages[1].content.split("\n"); const j = {}; L.forEach((t, i) => { j[i + 1] = /Bleed/.test(t) ? "The guillotine safety margin I add to everything" : "My dog-eared guide for big wall posters"; }); return { ok: true, text: JSON.stringify(j) }; } });
      await rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(Object.assign({ ok: true }, r)) });
    });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3CharMind && window.bgCharacters, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { const d = document.getElementById("videodock"); if (d.classList.contains("dockgone")) toggleDockGone("videodock", "tV"); if (d.classList.contains("collapsed")) toggleCollapse("videodock"); });
    await ev(() => window.bgCharacters.refresh());
    await p.waitForFunction((n) => !!document.querySelector(`#chList .chcard[data-name="${n}"]`), NAME, { timeout: 8000 });
    await ev((n) => document.querySelector(`#chList .chcard[data-name="${n}"]`).click(), NAME);
    await p.waitForFunction(() => document.getElementById("chDlg").open, null, { timeout: 5000 });
    await p.locator('#chDlg .chtabbtn[data-chtab="chTabKnowledge"]').click();
    await p.waitForFunction(() => /✍ Library in their own words: 0 of 2/.test((document.querySelector("#chTabKnowledge .mmdesc") || {}).textContent || ""), null, { timeout: 10000 });
    check("📚 Knowledge ▸ 🔎: '✍ Library in their own words: 0 of 2' with '✍ Let UI444 Kevin describe the rest'", /✍ Let UI444 Kevin describe the rest/.test(await ev(() => document.querySelector("#chTabKnowledge .mmdesc").textContent)));
    await p.locator("#chTabKnowledge .mmdesc .mdgo").click();
    await p.waitForFunction(() => /is writing…/.test(document.querySelector("#chTabKnowledge .mmdesc").textContent), null, { timeout: 5000 });
    check("…clicked: '⏳ UI444 Kevin is writing…' (⏹ to stop)", true);
    await p.waitForFunction(() => /✍ Library in their own words: 2 of 2 ✓/.test(document.querySelector("#chTabKnowledge .mmdesc").textContent), null, { timeout: 15000 });
    check("…written on HIS LLM in his own voice: '2 of 2 ✓'", asked.length === 1 && asked[0].llm_file === "kev.gguf" && /You are Kev\. These are entries in YOUR OWN library/.test(asked[0].messages[0].content), asked.map((a) => a.llm_file));
    await p.fill("#chTabKnowledge .mmq", "guillotine safety margin");
    await p.press("#chTabKnowledge .mmq", "Enter");
    await p.waitForFunction(() => /Bleed/.test((document.querySelector("#chTabKnowledge .mmhit") || {}).textContent || ""), null, { timeout: 8000 });
    check("a search with words only in HIS line ('guillotine safety margin') finds the Bleed entry", /📚 knows · Bleed/.test(await ev(() => document.querySelector("#chTabKnowledge .mmhit").textContent)), await ev(() => document.querySelector("#chTabKnowledge .mmhits").textContent.slice(0, 300)));
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  try { Ch.remove(NAME); } catch (e) { /* fine */ }
  if (ds0) fs.writeFileSync(DSF, ds0);
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
