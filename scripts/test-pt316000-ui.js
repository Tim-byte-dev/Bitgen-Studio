#!/usr/bin/env node
/* bitGen Studio 3.160.0 against the RUNNING app (+ a real browser): the Prompt docker's text-size slider - the prompt box grows /
 * shrinks with it, kept after a reload, double-click = 100 %, Ctrl + wheel over the box steps it, the chat's own size untouched;
 * and a chat turn carries this computer's clock + time zone (context.now) for the LLM's "NOW" line. Tim: "add a font size slider
 * for prompt input in prompt docker. tell my llm the date and time of my system". Screenshot /tmp/promptsize.png */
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
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 }, timezoneId: "Australia/Brisbane" });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  let sent = null;
  await p.route("**/api/chat", async (route) => { const d = route.request().postData() || ""; const m = /name="context"\r\n\r\n([\s\S]*?)\r\n--/.exec(d); try { sent = JSON.parse(m ? m[1] : d).context || JSON.parse(m[1]); } catch (e) { sent = { raw: d.slice(0, 300) }; } await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ reply: "ok", session: "t" }) }); });
  const ready = async () => { await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PromptSize && document.getElementById("promptTextSize"), null, { timeout: 60000 }); await p.waitForTimeout(400); };
  const st = () => ev(() => { const box = document.getElementById("prompt"); return { rem: parseFloat(getComputedStyle(document.documentElement).fontSize), fs: parseFloat(getComputedStyle(box).fontSize), v: document.getElementById("promptTextSize").value, out: document.getElementById("promptTextSizeV").textContent, chat: parseFloat(getComputedStyle(document.getElementById("chatlog")).fontSize), bar: !!document.querySelector("#pmBar #promptSizeBox") }; });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" }); await ready();
    await ev(() => { try { localStorage.removeItem("h3.prompt.textSize"); } catch (e) { /* fine */ } const d = document.getElementById("promptdock"); if (d.classList.contains("dockgone") && window.toggleDockGone) toggleDockGone("promptdock"); if (d.classList.contains("collapsed") && window.toggleCollapse) toggleCollapse("promptdock"); document.getElementById("prompt").value = "a lighthouse at dusk, slow push-in"; window.H3PromptSize.apply(100, false); });
    const s0 = await st();
    await ev(() => { const s = document.getElementById("promptTextSize"); s.value = "200"; s.dispatchEvent(new Event("input")); });
    const s1 = await st();
    check("the slider sits in the prompt menubar; 100 % = 0.84rem (as before), 200 % = 1.68rem; the chat's text size is not touched",
      s0.bar && Math.abs(s0.fs - 0.84 * s0.rem) < 0.2 && Math.abs(s1.fs - 1.68 * s1.rem) < 0.2 && s1.out === "200%" && s1.chat === s0.chat, { s0, s1 });
    await p.screenshot({ path: "/tmp/promptsize.png" });
    await p.reload({ waitUntil: "domcontentloaded" }); await ready();
    const s2 = await st();
    check("kept after a reload (this browser)", s2.v === "200" && Math.abs(s2.fs - 1.68 * s2.rem) < 0.2, s2);
    await ev(() => document.getElementById("promptTextSize").dispatchEvent(new MouseEvent("dblclick", { bubbles: true })));
    const s3 = await st();
    await ev(() => document.getElementById("prompt").dispatchEvent(new WheelEvent("wheel", { deltaY: -100, ctrlKey: true, bubbles: true, cancelable: true })));
    const s4 = await st();
    check("double-click = back to 100 %; Ctrl + wheel up over the box = 105 %", s3.v === "100" && s4.v === "105" && s4.out === "105%", { s3, s4 });
    const t0 = Date.now();
    await ev(() => window.chatSend("what day is it?"));
    await p.waitForFunction(() => true, null, { timeout: 1000 }); const tEnd = Date.now() + 8000; while (!sent && Date.now() < tEnd) await p.waitForTimeout(100);
    const now = sent && sent.now;
    check("a chat turn carries this computer's clock + zone (context.now: ms now, tz Australia/Brisbane, offset +600)", now && Math.abs(now.ms - t0) < 60000 && now.tz === "Australia/Brisbane" && now.offset === 600, sent);
    await ev(() => { try { localStorage.removeItem("h3.prompt.textSize"); } catch (e) { /* fine */ } });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the test ran", false, String(e.stack || e).slice(0, 600)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
