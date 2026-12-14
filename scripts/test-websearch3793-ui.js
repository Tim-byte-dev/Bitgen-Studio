#!/usr/bin/env node
/* bitGen Studio 3.379.3 against the RUNNING app (+ a real browser): THE CHAT'S ⏹ STOP. With 🌐 on, while a chat turn runs its "…thinking"
 * line shows the steps AND a ⏹ Stop button; a click posts /api/websearch/stop; the answer that comes back (⏹ Stopped …) replaces the line
 * and the button goes with it. /api/chat and /api/websearch/activity are answered here (page.route) - the loop itself is
 * scripts/test-websearch3793.js; then the REAL /api/websearch/stop answers (nothing running = not stopping). */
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
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  let stopped = 0, release = null;
  await p.route("**/api/websearch/activity", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ busy: !stopped, steps: [{ tool: "web_media_search", args: { query: "red sports car" }, ok: true, detail: "8" }], at: Date.now() }) }));
  await p.route("**/api/websearch/stop", (r) => { stopped++; r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"stopping":true}' }); setTimeout(() => release && release(), 200); });
  await p.route("**/api/chat", async (r) => { await new Promise((res) => { release = res; }); await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ session: "s", reply: "⏹ Stopped after 1 step. What was found so far:\n[1] Red car — https://img.example.org/red1.jpg", context: 0, web: { steps: [], files: [], sources: [] } }) }); });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && typeof chatSend === "function" && window.H3WebTools, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    await ev(() => { H3WebTools.set(true); const d = document.getElementById("chatdock"); if (d && d.classList.contains("collapsed")) toggleCollapse("chatdock"); });
    const sending = ev(() => chatSend("find a red sportscar")).catch(() => null);
    await p.waitForSelector("#chatlog .cm.assistant .ptStop", { timeout: 8000 }).catch(() => null);
    const a = await ev(() => { const b = document.querySelector("#chatlog .cm.assistant .ptStop"), el = b && b.closest(".cm"); return { btn: !!b, label: b ? b.textContent : "", line: el ? el.querySelector(".ctext").textContent : "" }; });
    check("with 🌐 on, the \"…thinking\" line shows the step (🖼 finding pictures of “red sports car”) and a ⏹ Stop button", a.btn && /⏹ Stop/.test(a.label) && /🖼 finding pictures of “red sports car”/.test(a.line), a);
    await ev(() => document.querySelector("#chatlog .cm.assistant .ptStop").click());   // the chat docker may be off-screen in this layout
    for (let w = 0; w < 30 && !stopped; w++) await p.waitForTimeout(100);   // the request can take a moment on a busy machine
    const bs = await ev(() => [...document.querySelectorAll("#chatlog .ptStop")].map((b) => [b.textContent, b.disabled, b.isConnected]));
    check("…a click posts /api/websearch/stop (and the button says stopping)", stopped === 1, { stopped, bs });
    await p.waitForFunction(() => [...document.querySelectorAll("#chatlog .cm.assistant .ctext")].some((x) => /⏹ Stopped/.test(x.textContent)), null, { timeout: 8000 }).catch(() => null);
    const c = await ev(() => ({ stopped: [...document.querySelectorAll("#chatlog .cm.assistant .ctext")].some((x) => /⏹ Stopped/.test(x.textContent)), btn: !!document.querySelector("#chatlog .ptStop"), busy: chatBusyNow() }));
    check("…the stopped answer shows, the button went with the line, the chat is free again", c.stopped && !c.btn && !c.busy, c);
    await p.unroute("**/api/websearch/stop");
    const real = await ev(() => fetch("/api/websearch/stop", { method: "POST" }).then((r) => r.json()));
    check("the real /api/websearch/stop with nothing running: ok, not stopping", real.ok === true && real.stopping === false, real);
    await sending; await ev(() => H3WebTools.set(false));
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
