#!/usr/bin/env node
/* bitGen Studio 3.389.0 against the RUNNING app (+ a real browser): 🔊 A CHARACTER'S VOICE, PICKED OR DESCRIBED. Tim (15 Dec): "can i add a
 * voice to sam?" - in the ✨ quick prompt, right-click the 🎭 name ▸ 🔊 Voice…: the box says what it speaks with now (no voice yet), lists
 * the saved voices, takes a description; 💾 Use it saves a designed voice under her name and picks it (the box says so); ▶ Try it says a
 * line (a stand-in for /api/characters/speak - no OmniVoice here) and plays it from /passets/sound/. The character (the test's own) and
 * its voice are removed after. */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const NAME = "UI389V Sam";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  await p.addInitScript(() => { window.__played = []; HTMLMediaElement.prototype.play = function () { window.__played.push(this.src); return Promise.resolve(); }; });
  const spoke = [];
  await p.route("**/api/characters/speak", (r) => { spoke.push(JSON.parse(r.request().postData() || "{}")); r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ name: "UI389V_says.wav", how: "picked" }) }); });
  const ev = (f, a) => p.evaluate(f, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3QuickPrompt && window.H3CharVoicePick, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(async (n) => { await fetch("/api/assistant/ensure", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: n, speaksAs: "Sam" }) }); }, NAME);
    await ev(() => { if (!H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(true); }); await p.waitForTimeout(500);
    await p.locator("#qpWho").click(); await p.waitForSelector("#qpWhoPop", { timeout: 4000 }); await p.locator(`#qpWhoPop [data-who="${NAME}"]`).click();
    await p.waitForFunction((n) => H3QuickPrompt.state().who === n, NAME, { timeout: 6000 });
    await p.locator("#qpWho").click({ button: "right" });
    await p.waitForSelector('#qpWhoCtx [data-act="voice"]', { timeout: 4000 });
    const rows = await ev(() => [...document.querySelectorAll("#qpWhoCtx [data-act]")].map((x) => x.textContent.trim()));
    check("right-click her name: ✏ Edit …, 🔊 Voice…, 👗 Their look… (3.416.0)", rows.join("|") === `✏ Edit ${NAME}…|🔊 Voice…|👗 Their look…`, rows);
    await p.locator('#qpWhoCtx [data-act="voice"]').click();
    await p.waitForFunction(() => document.getElementById("cvpDlg") && document.getElementById("cvpDlg").open && /Speaks with/.test(document.getElementById("cvpNow").textContent), null, { timeout: 6000 });
    const d0 = await ev(() => ({ title: document.getElementById("cvpTitle").textContent, now: document.getElementById("cvpNow").textContent, opts: [...document.getElementById("cvpSel").options].map((o) => o.textContent), ph: document.getElementById("cvpDesc").placeholder }));
    check("🔊 Voice…: \"🔊 UI389V Sam's voice\", what she speaks with now (no voice yet), the saved voices (its own first), a description box", d0.title === `🔊 ${NAME}'s voice` && /no voice yet/.test(d0.now) && /^\(its own/.test(d0.opts[0]) && /australian accent/.test(d0.ph), d0);
    await p.fill("#cvpDesc", "female, middle-aged, moderate pitch, australian accent");
    await p.click("#cvpUse");
    await p.waitForFunction(() => /✓/.test(document.getElementById("cvpMsg").textContent), null, { timeout: 6000 });
    const d1 = await ev(async (n) => ({ msg: document.getElementById("cvpMsg").textContent, now: document.getElementById("cvpNow").textContent, v: await (await fetch("/api/characters/voice/" + encodeURIComponent(n))).json(),
      saved: ((await (await fetch("/api/tts")).json()).voices || []).find((x) => x.name === n) }), NAME);
    check("💾 Use it: a designed voice saved under her name and picked - the box says so", /✓ Sam speaks with it now/.test(d1.msg) && /the saved voice picked for it \("UI389V Sam"\)/.test(d1.now) && d1.v.how === "picked" && d1.saved && d1.saved.kind === "design" && d1.saved.instruct === "female, middle-aged, moderate pitch, australian accent", d1);
    await p.fill("#cvpDesc", "");
    await p.click("#cvpTry");
    await p.waitForFunction(() => window.__played.length > 0, null, { timeout: 6000 });
    const d2 = await ev(() => ({ played: window.__played.slice(), msg: document.getElementById("cvpMsg").textContent }));
    check("▶ Try it: she says a line in it (POST /api/characters/speak) and it plays from /passets/sound/", spoke.length === 1 && spoke[0].name === NAME && /Hi Tim, it's Sam/.test(spoke[0].text) && d2.played.some((u) => /\/passets\/sound\/UI389V_says\.wav$/.test(u)), { spoke, d2 });
    await p.click("#cvpClose");
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); }
  try { await ev(async (n) => { await fetch("/api/tts/voices/" + encodeURIComponent(n), { method: "DELETE" }); await fetch("/api/characters/" + encodeURIComponent(n), { method: "DELETE" });
    localStorage.removeItem("h3.qp.who"); if (H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(false); }, NAME); await p.waitForTimeout(400); } catch (e) { /* the page went */ }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
