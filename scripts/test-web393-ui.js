#!/usr/bin/env node
/* bitGen Studio 3.393.0 against the RUNNING app (+ a real browser): 🌐 SAM'S SOURCES. Tim (15 Dec, verbatim): "give sam the ability to search
 * the web". In the ✨ quick prompt, her answer (a stand-in for /api/quick/talk with the sources her search found) shows "🌐 [1] …" under her
 * bubble - a click opens the page in a new window (answered by the test); it stays after the chat repaints; the chat docker's talk
 * (H3Talk.route -> /api/characters/talk, a stand-in) hands the sources on too. The search itself: scripts/test-web393.js. Cleaned up. */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const NAME = "UI393 Samantha";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1600, height: 1000 } }), p = await ctx.newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  await p.addInitScript(() => { window.prompt = () => null; });
  const ev = (f, a) => p.evaluate(f, a);
  const SRC = [{ n: 1, title: "ACT public holidays 2027", url: "https://holidays.example.org/act-2027" }];
  const answer = { ok: true, name: NAME, reply: "It's Monday 8 March next year (found on [1]) - want it in the calendar?", llm: "x.gguf", suggestions: [], replies: [], sources: SRC, searched: [{ tool: "web_search", ok: true, detail: "6 results" }] };
  await p.route("**/api/quick/talk", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(answer) }));
  await p.route("**/api/characters/talk", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(answer) }));
  await ctx.route(/holidays\.example\.org/, (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<title>holidays</title>" }));
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3QuickPrompt && window.H3Assistant && window.H3Talk, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(async (n) => { await fetch("/api/assistant/ensure", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: n, speaksAs: "Sammy" }) }); }, NAME);
    await ev(() => { if (!H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(true); }); await p.waitForTimeout(500);
    await p.locator("#qpWho").click(); await p.waitForSelector("#qpWhoPop", { timeout: 4000 });
    await p.locator(`#qpWhoPop [data-who="${NAME}"]`).click();
    await p.waitForFunction((n) => H3QuickPrompt.state().who === n, NAME, { timeout: 6000 });
    await p.locator("#qpText").fill("when is canberra day next year?"); await p.locator("#qpText").press("Enter");
    await p.waitForFunction(() => /8 March/.test(document.getElementById("qpLog").textContent), null, { timeout: 8000 });
    await p.waitForSelector("#qpLog .qpm.assistant .pasrc a", { timeout: 4000 });
    const s = await ev(() => { const L = [...document.querySelectorAll("#qpLog .qpm.assistant")].pop(), a = L.querySelector(".pasrc a"); return { line: L.querySelector(".pasrc").textContent, href: a.href, target: a.target, rel: a.rel, words: L.querySelector(".qptx").textContent }; });
    check("her answer, and under it \"🌐 [1] ACT public holidays 2027\" - a link that opens in a new window; her words stay her words", /^🌐 \[1\] ACT public holidays 2027$/.test(s.line) && s.href === SRC[0].url && s.target === "_blank" && /noopener/.test(s.rel) && !/holidays\.example/.test(s.words), s);
    const [pop] = await Promise.all([ctx.waitForEvent("page", { timeout: 8000 }), p.click("#qpLog .qpm.assistant .pasrc a")]);
    check("a click on it opens the page", pop.url() === SRC[0].url, pop.url()); await pop.close();
    await p.locator("#qpText").fill("thanks"); await p.locator("#qpText").press("Enter");
    await p.waitForFunction(() => document.querySelectorAll("#qpLog .qpm.assistant").length >= 2 && !document.querySelector("#qpLog .qpm.thinking"), null, { timeout: 8000 });
    check("the sources stay with their answer when the chat repaints (one 🌐 line per answer)", (await ev(() => [...document.querySelectorAll("#qpLog .qpm.assistant")].map((m) => m.querySelectorAll(".pasrc").length).join())) === "1,1");
    const t = await ev(async (n) => { H3Talk.talkWith(n); return H3Talk.route("when is canberra day?"); }, NAME);
    check("the chat docker's talk hands her sources on (pttalk)", t && t.sources && t.sources[0].url === SRC[0].url, t);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); }
  try { await ev(async (n) => { await fetch("/api/characters/" + encodeURIComponent(n), { method: "DELETE" }); await fetch("/api/quick/clear", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ctx: "char:" + n }) });
    localStorage.removeItem("h3.qp.who"); if (window.H3Talk) H3Talk.talkWith(""); if (H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(false); }, NAME); await p.waitForTimeout(500); } catch (e) { /* the page went */ }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
