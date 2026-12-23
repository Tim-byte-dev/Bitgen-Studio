#!/usr/bin/env node
/* bitGen Studio 3.386.0 against the RUNNING app (+ a real browser): 🗂 SAM IS "TYPING…", NOT "THINKING". Tim (15 Dec, verbatim): "don't
 * show sam thinking, she should be more of a roleplay assistant that i can chat with like a human". In the ✨ quick prompt, while the
 * assistant (made here under the test's own name, called "Sammy" - the name she goes by) answers, her bubble says "Sammy is typing" with
 * three moving dots and the busy pill "💬 Sammy is typing" - the word "thinking" is nowhere; her answer comes in under "🗂 Sammy". Her
 * answer is a stand-in (page.route on /api/quick/talk, held back 1.5 s). window.prompt is taken away as in the desktop app. Cleaned up. */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const NAME = "UI386 Samantha";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  await p.addInitScript(() => { window.prompt = () => null; });
  const ev = (f, a) => p.evaluate(f, a);
  let release = null; const held = new Promise((r) => { release = r; });
  await p.route("**/api/quick/talk", async (r) => { await held; r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, name: NAME, reply: "Hey you! *puts the kettle on* How was the drive in?", llm: "x.gguf", suggestions: [], replies: [] }) }); });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3QuickPrompt && window.H3Assistant, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(async (n) => { await fetch("/api/assistant/ensure", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: n, speaksAs: "Sammy" }) }); }, NAME);
    await ev(() => { if (!H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(true); }); await p.waitForTimeout(500);
    await p.locator("#qpWho").click(); await p.waitForSelector("#qpWhoPop", { timeout: 4000 });
    await p.locator(`#qpWhoPop [data-who="${NAME}"]`).click();
    await p.waitForFunction((n) => H3QuickPrompt.state().who === n, NAME, { timeout: 6000 });
    await p.locator("#qpText").fill("morning sam");
    await p.locator("#qpText").press("Enter");
    await p.waitForSelector("#qpLog .qpm.thinking .qptyping", { timeout: 6000 });
    await p.waitForFunction(() => /is typing/.test((document.getElementById("h3Activity") || {}).textContent || ""), null, { timeout: 3000 }).catch(() => {});   // the pill shows after 350 ms
    const w = await ev(() => { const m = document.querySelector("#qpLog .qpm.thinking"), busy = [((document.getElementById("h3Activity") || {}).textContent || "").trim()];
      const dots = m.querySelectorAll(".qptyping i"); return { text: m.querySelector(".qptx").textContent.trim(), dots: dots.length, anim: dots.length ? getComputedStyle(dots[0]).animationName : "", busy, thinkingWord: /thinking/i.test(document.getElementById("qpLog").textContent) }; });
    check("while she answers: her bubble says \"Sammy is typing\" (the name she goes by) with three moving dots - no \"thinking\" anywhere in the chat",
      w.text === "Sammy is typing" && w.dots === 3 && w.anim === "qptype" && !w.thinkingWord, w);
    check("…and the busy pill says \"💬 Sammy is typing\", not \"is thinking\"", w.busy.some((t) => /💬 Sammy is typing/.test(t)) && !w.busy.some((t) => /is thinking/.test(t)), w.busy);
    release();
    await p.waitForFunction(() => !document.querySelector("#qpLog .qpm.thinking") && /kettle/.test(document.getElementById("qpLog").textContent), null, { timeout: 8000 });
    const a = await ev(() => { const L = [...document.querySelectorAll("#qpLog .qpm.assistant")].pop(); return { text: L.querySelector(".qptx").textContent, tag: (L.querySelector(".qptag") || {}).textContent, typing: !!document.querySelector("#qpLog .qptyping") }; });
    check("her answer replaces it, under \"🗂 Sammy\" - only what she says", a.text === "Hey you! *puts the kettle on* How was the drive in?" && /^🗂 (?:.* : )?Sammy$/.test(a.tag) && !a.typing, a);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); try { release(); } catch (e2) { /* */ } }
  try { await ev(async (n) => { await fetch("/api/characters/" + encodeURIComponent(n), { method: "DELETE" }); await fetch("/api/quick/clear", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ctx: "char:" + n }) });
    localStorage.removeItem("h3.qp.who"); if (H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(false); }, NAME); await p.waitForTimeout(500); } catch (e) { /* the page went */ }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
