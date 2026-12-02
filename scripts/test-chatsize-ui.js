#!/usr/bin/env node
/* bitGen Studio 3.133.0 against the RUNNING app (+ a real browser): the Chat docker's text-size slider - the chat's text grows /
 * shrinks with it, the labels follow, it is kept after a reload, double-click = 100 %, Ctrl + wheel steps it. Screenshot /tmp/chatsize.png */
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
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  const ready = async () => { await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3ChatSize && document.getElementById("chatTextSize"), null, { timeout: 60000 }); await p.waitForTimeout(400); };
  const st = () => ev(() => { const log = document.getElementById("chatlog"), who = log.querySelector(".who"); return { rem: parseFloat(getComputedStyle(document.documentElement).fontSize), fs: parseFloat(getComputedStyle(log).fontSize), who: who ? parseFloat(getComputedStyle(who).fontSize) : null, v: document.getElementById("chatTextSize").value, out: document.getElementById("chatTextSizeV").textContent, bar: !!document.querySelector("#chatBar #chatTextSize") }; });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" }); await ready();
    await ev(() => { try { localStorage.removeItem("h3.chat.textSize"); } catch (e) { /* fine */ } const d = document.getElementById("chatdock"); if (d.classList.contains("dockgone") && window.toggleDockGone) toggleDockGone("chatdock"); if (d.classList.contains("collapsed")) toggleCollapse("chatdock");
      const log = document.getElementById("chatlog"); log.innerHTML = '<div class="cm user"><span class="who">You</span>a lighthouse at dusk, slow push-in</div><div class="cm assistant"><span class="who">Assistant</span>Here is a prompt you can render.</div>';
      window.H3ChatSize.apply(100, false); });
    const s0 = await st();
    await ev(() => { const s = document.getElementById("chatTextSize"); s.value = "150"; s.dispatchEvent(new Event("input")); });
    const s1 = await st();
    check("the slider sits in the chat's top bar; at 100 % the chat is 0.8rem (as before); 150 % makes it 1.2rem and the labels grow with it",
      s0.bar && Math.abs(s0.fs - 0.8 * s0.rem) < 0.2 && Math.abs(s1.fs - 1.2 * s1.rem) < 0.2 && s1.who > s0.who * 1.4 && s1.out === "150%", { s0, s1 });
    await p.waitForSelector("#chatTextSize", { state: "visible", timeout: 5000 }).catch(() => {});
    await p.screenshot({ path: "/tmp/chatsize.png" });
    await p.reload({ waitUntil: "domcontentloaded" }); await ready();
    const s2 = await st();
    check("kept after a reload (this browser)", s2.v === "150" && Math.abs(s2.fs - 1.2 * s2.rem) < 0.2, s2);
    await ev(() => { document.getElementById("chatTextSize").dispatchEvent(new MouseEvent("dblclick", { bubbles: true })); });
    const s3 = await st();
    await ev(() => { document.getElementById("chatlog").dispatchEvent(new WheelEvent("wheel", { deltaY: -100, ctrlKey: true, bubbles: true, cancelable: true })); });
    const s4 = await st();
    check("double-click = back to 100 %; Ctrl + wheel up over the chat = 105 %", s3.v === "100" && Math.abs(s3.fs - 0.8 * s3.rem) < 0.2 && s4.v === "105" && s4.out === "105%", { s3, s4 });
    await ev(() => { try { localStorage.removeItem("h3.chat.textSize"); } catch (e) { /* fine */ } });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the test ran", false, String(e.stack || e).slice(0, 600)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
