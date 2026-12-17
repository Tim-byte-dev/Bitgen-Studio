#!/usr/bin/env node
/* bitGen Studio 3.433.0 (from 3.429.0's) against the RUNNING app: 🧠 SEARCH BY MEANING - Tim (17 Dec): "lets do search by meaning first".
 * 📚 Knowledge ▸ 🔎 shows "🧠 Search by meaning: not yet - ⬇ Get the meaning model"; clicking it opens the Download / Cancel box for the
 * meaning model (nomic-embed-text v1.5, ~146 MB) - Cancel closes it (nothing is downloaded here). The words search works as before.
 * (3.429.0's header follows) - against the RUNNING app (+ a real browser): 🔎 a specialist's indexed memory. Tim (17 Dec, verbatim): "the
 * specialists will learn as well, use rag to find information, have indexed knowledge and history so they can find what they need".
 *   ✏ him ▸ 📚 Knowledge ▸ 🔎 Search their memory: the counts of what is indexed (talks, knowledge, notes, books); "bleed" + Enter -> his
 *   confirmed knowledge first, with where it comes from; "Riverside" -> the talk; something he never heard of -> "they would say they do
 *   not know". Cleaned up at the end. */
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
const NAME = "UI433 Kevin";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const Ch = require(path.join(ROOT, "lib", "characters.js")), M = require(path.join(ROOT, "lib", "characterMind.js"));
  try { Ch.remove(NAME); } catch (e) { /* none */ }
  Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person" }));
  const dir = M.mindDir(NAME); fs.mkdirSync(path.join(dir, "knowledge"), { recursive: true });
  M.remember(dir, "Kevin", "the Riverside Cafe wants a new menu board", "Chalk lettering on dark green - lovely.", new Date(2026, 11, 10, 9, 0));
  fs.writeFileSync(path.join(dir, "knowledge", "Kevin.kind"), "k1\tok\tprinting\tbleed,print\n");
  fs.writeFileSync(path.join(dir, "knowledge", "Kevin_2026-12.know"), "## k1 | printing | Bleed\n_2026-12-01_\n\nA print job needs 3 mm bleed on every side.\n\n---\n");
  fs.writeFileSync(path.join(dir, "interests.info"), "vintage typography books | hobby | 2026-12-02\n");
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); } catch (e) { ds0 = null; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3CharMind && window.bgCharacters, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { const d = document.getElementById("videodock"); if (d.classList.contains("dockgone")) toggleDockGone("videodock", "tV"); if (d.classList.contains("collapsed")) toggleCollapse("videodock"); });
    await ev(() => window.bgCharacters.refresh());
    await p.waitForFunction((n) => !!document.querySelector(`#chList .chcard[data-name="${n}"]`), NAME, { timeout: 8000 });
    await ev((n) => document.querySelector(`#chList .chcard[data-name="${n}"]`).click(), NAME);
    await p.waitForFunction(() => document.getElementById("chDlg").open, null, { timeout: 5000 });
    await p.locator('#chDlg .chtabbtn[data-chtab="chTabKnowledge"]').click();
    await p.waitForSelector("#chTabKnowledge .mmq", { timeout: 8000 });
    await p.waitForFunction(() => /Indexed: 1 days of talks/.test(document.querySelector("#chTabKnowledge .mmcounts").textContent), null, { timeout: 8000 });
    check("📚 Knowledge ▸ 🔎 Search their memory: what is indexed", true);
    await p.waitForFunction(() => /🧠 Search by meaning: not yet/.test((document.querySelector("#chTabKnowledge .mmmean") || {}).textContent || ""), null, { timeout: 8000 });
    check("🧠 Search by meaning: not yet - ⬇ Get the meaning model (about 146 MB, runs on the CPU)", /about 146 MB, runs on the CPU/.test(await ev(() => document.querySelector("#chTabKnowledge .mmmean").textContent)));
    await p.click("#chTabKnowledge .mmget");
    await p.waitForSelector("#niDlg[open]", { timeout: 8000 });
    check("…⬇ Get the meaning model -> the Download / Cancel box for 🧠 Meaning model (nomic-embed-text v1.5)", /Meaning model \(nomic-embed-text v1\.5\) is not installed yet/.test(await ev(() => document.getElementById("niTitle").textContent)) && /146 MB/.test(await ev(() => document.querySelector("#niDlg .nisize").textContent)));
    await p.click("#niCancel");
    await p.waitForFunction(() => !document.querySelector("#niDlg[open]"), null, { timeout: 5000 });
    check("…Cancel closes it (nothing downloaded)", true);
    await p.fill("#chTabKnowledge .mmq", "how much bleed");
    await p.press("#chTabKnowledge .mmq", "Enter");
    await p.waitForSelector("#chTabKnowledge .mmhit", { timeout: 8000 });
    const h1 = await ev(() => [...document.querySelectorAll("#chTabKnowledge .mmhit")].map((x) => x.textContent));
    check("\"how much bleed\" + Enter -> his confirmed knowledge, marked 📚 knows", /^📚 knows · Bleed/.test(h1[0]) && /3 mm bleed/.test(h1[0]), h1);
    await p.fill("#chTabKnowledge .mmq", "Riverside menu");
    await p.click("#chTabKnowledge .mmgo");
    await p.waitForFunction(() => /🕘 talk/.test((document.querySelector("#chTabKnowledge .mmhit") || {}).textContent || ""), null, { timeout: 8000 });
    const h2 = await ev(() => document.querySelector("#chTabKnowledge .mmhit").textContent);
    check("\"Riverside menu\" + 🔎 Find -> the talk (your line and his answer)", /🕘 talk/.test(h2) && /Riverside Cafe wants a new menu board/.test(h2) && /Chalk lettering/.test(h2), h2);
    await p.fill("#chTabKnowledge .mmq", "quantum chromodynamics");
    await p.click("#chTabKnowledge .mmgo");
    await p.waitForFunction(() => /they would say they do not know/.test(document.querySelector("#chTabKnowledge .mmhits").textContent), null, { timeout: 8000 });
    check("something he never heard of -> \"they would say they do not know\"", true);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  if (ds0) { try { fs.writeFileSync(DSF, ds0); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
