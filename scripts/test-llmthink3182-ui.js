#!/usr/bin/env node
/* bitGen Studio 3.182.0 against the RUNNING app (+ a real browser): 💭 next to 🧠 in the prompt docker - dimmed at Low (the
 * default); a click drops Highest / High / Medium / Low with ✓ on Low; High picked = saved (llm.think high), the button lit;
 * Esc closes; set back. Screenshot /tmp/llmthink.png */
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
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3LlmThink && document.getElementById("llmThinkBtn"), null, { timeout: 60000 });
    const before = await ev(async () => ((await (await fetch("/api/config")).json()).llm || {}).think);
    await ev(() => fetch("/api/config", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ llm: { think: "low" } }) }));
    await p.reload({ waitUntil: "domcontentloaded" }); await p.waitForFunction(() => document.getElementById("llmThinkBtn") && document.getElementById("llmThinkBtn").dataset.level === "low", null, { timeout: 60000 });
    await ev(() => { const d = document.getElementById("promptdock"); if (d && d.classList.contains("dockgone") && window.toggleDockGone) toggleDockGone("promptdock", "tP"); if (d && d.classList.contains("collapsed") && window.toggleCollapse) toggleCollapse("promptdock"); });
    await p.waitForTimeout(500);
    const b0 = await ev(() => { const x = document.getElementById("llmThinkBtn"); return { prev: x.previousElementSibling && x.previousElementSibling.id, txt: x.textContent, low: x.classList.contains("low"), tip: x.title, popup: x.getAttribute("aria-haspopup") }; });
    check("💭 right after 🧠 Start LLM, icon only, a menu button, dimmed at Low (the default)", b0.prev === "goLlmStart" && b0.txt === "💭" && b0.low && /^LLM thinking: Low/.test(b0.tip) && b0.popup === "menu", b0);
    await p.click("#llmThinkBtn");
    const m = await ev(() => { const x = document.getElementById("llmThinkMenu"); return x && { items: [...x.querySelectorAll("button")].map((i) => i.textContent), on: (x.querySelector('[aria-checked="true"]') || {}).dataset.level }; });
    check("a click drops Highest / High / Medium / Low, ✓ on Low", m && m.items.join("|") === "Highest|High|Medium|✓Low" && m.on === "low", m);
    await p.screenshot({ path: "/tmp/llmthink.png" });
    await p.click('#llmThinkMenu button[data-level="high"]'); await p.waitForTimeout(400);
    const a = await ev(async () => ({ menu: !!document.getElementById("llmThinkMenu"), lvl: document.getElementById("llmThinkBtn").dataset.level, low: document.getElementById("llmThinkBtn").classList.contains("low"), saved: ((await (await fetch("/api/config")).json()).llm || {}).think }));
    check("High picked: the list closes, the button lit (not dimmed), saved as llm.think = high", !a.menu && a.lvl === "high" && !a.low && a.saved === "high", a);
    await p.reload({ waitUntil: "domcontentloaded" }); await p.waitForFunction(() => document.getElementById("llmThinkBtn") && document.getElementById("llmThinkBtn").dataset.level === "high", null, { timeout: 60000 }).catch(() => {});
    check("kept over a reload", await ev(() => document.getElementById("llmThinkBtn").dataset.level === "high"));
    await ev(() => { const d = document.getElementById("promptdock"); if (d && d.classList.contains("dockgone") && window.toggleDockGone) toggleDockGone("promptdock", "tP"); if (d && d.classList.contains("collapsed") && window.toggleCollapse) toggleCollapse("promptdock"); });
    await p.waitForTimeout(400);
    await p.click("#llmThinkBtn"); await p.keyboard.press("Escape"); await p.waitForTimeout(200);
    check("Esc closes the list (nothing changed)", await ev(() => !document.getElementById("llmThinkMenu") && document.getElementById("llmThinkBtn").dataset.level === "high"));
    await ev((v) => fetch("/api/config", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ llm: { think: v || "low" } }) }), before);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
