#!/usr/bin/env node
/* bitGen Studio 3.443.0 against the RUNNING app (+ a real browser): 🏅 GRADED JOBS in Settings ▸ Skills. Tim (17 Dec, verbatim): "add recipes and
 * the graded jobs".
 *   ⚙ Settings ▸ Skills: the 🏅 list (the app's /api/graded/jobs - 5 jobs), Who = a character of ours with its own LLM, untick all but two,
 *   ▶ Run -> the run (lib/gradedJobs.js in THIS process - its goals the real goal agent with a stand-in model doing the work with the real
 *   site tools) -> each job's points as it is graded, the total, the scorecard listed; clicked, its text shows. */
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const ROOT = path.join(__dirname, "..");
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const os = require("os"), core = require(path.join(ROOT, "lib", "core.js")), G = require(path.join(ROOT, "lib", "gradedJobs.js")), C = require(path.join(ROOT, "lib", "characters.js")), ST = require(path.join(ROOT, "lib", "siteAgentTools.js")).TOOLS, LS = require(path.join(ROOT, "lib", "localSites.js"));
  const NAME = "UI443 Grader", OUT = fs.mkdtempSync(path.join(os.tmpdir(), "bg443ui-")), runs = [];
  try { C.remove(NAME); } catch (e) { /* none */ }
  C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, persona: "A web designer.", llm_file: "grader.gguf", bitgen: { speaksAs: "Gray" } }));
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  const json = (rt, o, st) => rt.fulfill({ status: st || 200, contentType: "application/json", body: JSON.stringify(o) });
  const complete = async (o) => { const s = o.messages[0].content, u = o.messages[1].content; if (/The work below is YOURS/.test(s)) return { ok: true, text: "GOOD: as asked" }; return { ok: true, text: JSON.stringify({ steps: [{ do: "do it: " + u.slice(6, 140), check: "changed" }] }) }; };
  const turn = async (o) => { const u = o.messages[1].content, ctx = {}; await new Promise((ok) => setTimeout(ok, 400));
    if (/main heading/.test(u)) { const t = (await ST.site_read.run({ site: "Graded Bakery", file: "index.html" }, ctx)).text; await ST.site_write.run({ site: "Graded Bakery", file: "index.html", text: t.replace("<h1>Our Bakery</h1>", "<h1>Fresh bread every morning</h1>") }, ctx); return { ok: true, text: "DONE: changed", steps: [{ tool: "site_write", ok: true }] }; }
    return { ok: true, text: "FAILED: could not", steps: [] }; };
  try {
    // the run itself in this process (lib/gradedJobs.js - what routes/gradedJobs.js calls), the job list from the app
    await p.route("**/api/graded/run", async (rt) => { if (rt.request().method() === "POST") { const q = JSON.parse(rt.request().postData() || "{}"); runs.push(q);
      try { await json(rt, Object.assign({ ok: true }, G.run(core, { ids: q.ids, char: q.char, recipes: q.recipes, complete, turn, ask: async () => ({ ok: true }), dir: "", out: OUT, poll: 50 }))); } catch (e) { await json(rt, { ok: false, error: e.message }, e.status || 500); } }
      else await json(rt, G.view() || { run: null }); });
    await p.route("**/api/graded/scorecards", (rt) => json(rt, { scorecards: G.scorecards(OUT) }));
    await p.route(/\/api\/graded\/scorecards\/[^/?]+\?md=1$/, (rt) => rt.fulfill({ status: 200, contentType: "text/markdown", body: G.md(G.readCard(decodeURIComponent(rt.request().url().split("/").pop().split("?")[0]), OUT)) }));
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Graded && document.getElementById("gjRun"), null, { timeout: 90000 });
    await p.waitForTimeout(800);
    if (await ev(() => document.getElementById("notedlg").open)) await p.locator("#note_ok").click();
    await p.locator("#openSettings").click();
    await p.locator('button[data-stab="skills"]').click();
    await p.waitForFunction(() => document.querySelectorAll("#gjJobs .gjrow").length === 5 && document.querySelector('#gjWho option[value="UI443 Grader"]'), null, { timeout: 15000 });
    const rows = await ev(() => [...document.querySelectorAll("#gjJobs .gjrow")].map((r) => r.textContent.replace(/\s+/g, " ").trim()));
    check("Settings ▸ Skills ▸ 🏅 Graded jobs: the 5 jobs (the app's list), the poster one says it needs the image editor; Who offers our character with an LLM", rows.length === 5 && /Change a website's heading/.test(rows[0]) && /needs the image editor open/.test(rows[4]), rows);
    await p.locator("#gjWho").selectOption(NAME);
    for (const id of ["site-page", "site-access", "poster-print"]) await p.locator(`#gjJobs .gjrow[data-gj="${id}"] .gjtick`).uncheck();
    await p.locator("#gjRun").click();
    await p.waitForFunction(() => /⏳ job \d of 2/.test(document.getElementById("gjStatus").textContent), null, { timeout: 15000 });
    check("▶ Run: the ticked jobs, the character picked, recipes off; '⏳ job n of 2' while it works, ⏹ Stop shown", runs[0] && runs[0].ids.join() === "site-heading,site-phone" && runs[0].char === NAME && runs[0].recipes === false && await ev(() => getComputedStyle(document.getElementById("gjStop")).display !== "none"), runs[0]);
    await p.waitForFunction(() => /^🏅 \d+ of 14 checks/.test(document.getElementById("gjStatus").textContent), null, { timeout: 60000 });
    const st = await ev(() => ({ s: document.getElementById("gjStatus").textContent, h: document.querySelector('#gjJobs .gjrow[data-gj="site-heading"]').textContent.replace(/\s+/g, " "), ph: document.querySelector('#gjJobs .gjrow[data-gj="site-phone"]').textContent.replace(/\s+/g, " "), run: document.getElementById("gjRun").disabled }));
    check("graded: the heading job ✓ 7 / 7, the phone job ◐ with what failed and why; the total; ▶ Run back", /✓ 7 \/ 7/.test(st.h) && /◐ \d \/ 7/.test(st.ph) && /✗ index\.html has \/02 6100 0000\//.test(st.ph) && /^🏅 \d+ of 14 checks - [\d.]+%/.test(st.s) && !st.run, st);
    await p.waitForFunction(() => document.querySelectorAll("#gjCards [data-card]").length >= 1, null, { timeout: 10000 });
    await p.locator("#gjCards [data-card]").first().click();
    await p.waitForFunction(() => /# 🏅 Graded jobs - bitGen Studio/.test(document.getElementById("gjCard").textContent), null, { timeout: 10000 });
    const card = await ev(() => ({ row: document.querySelector("#gjCards [data-card]").textContent, text: document.getElementById("gjCard").textContent }));
    check("the scorecard listed (%, version, who, LLM) and, clicked, its text: each job with its checks", /🏅 [\d.]+% \(\d+ \/ 14\)/.test(card.row) && /UI443 Grader · grader\.gguf/.test(card.row) && /## ✓ Change a website's heading - 7 \/ 7/.test(card.text) && /## ✗ Change only the phone number/.test(card.text), card);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  try { C.remove(NAME); } catch (e) { /* fine */ }
  fs.rmSync(LS.siteDir("Graded Bakery"), { recursive: true, force: true }); fs.rmSync(OUT, { recursive: true, force: true });
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
