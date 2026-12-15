#!/usr/bin/env node
/* bitGen Studio 3.399.0 against the RUNNING app (+ a real browser): 📄 "SAM, GIVE ME A REPORT" in the ✨ quick prompt, clicked through.
 * An assistant made under the test's own name (no LLM of her own - the report needs none). Her first answer is a stand-in with an event
 * card (page.route on /api/quick/talk, once); ✓ Agree puts it in the REAL calendar and logs it (POST /api/assistant/log). Then the stand-in
 * is taken away and "give me a report" goes to the REAL server: her line, 📄 Open the report under it, the PDF opened in a new window
 * (/api/pdf/file/<name>), and the PDF's own words list the event she added. Cleaned up: the event, the character, the talk, the PDF. */
"use strict";
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const NAME = "UI399 Samantha", EVENT = "UI399 Board papers";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
function pdfText(buf) {
  const s = Buffer.from(buf).toString("latin1"), out = []; const re = /stream\r?\n([\s\S]*?)\r?\nendstream/g; let m;
  while ((m = re.exec(s))) { let t = ""; try { t = zlib.inflateSync(Buffer.from(m[1], "latin1")).toString("latin1"); } catch (e) { t = m[1]; } let k; const tj = /<([0-9A-Fa-f]*)>\s*Tj/g; while ((k = tj.exec(t))) out.push(Buffer.from(k[1], "hex").toString("latin1")); }
  return out.join("\n");
}
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1600, height: 1000 } }), p = await ctx.newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  await p.addInitScript(() => { window.prompt = () => null; const o = window.open; window.__opened = []; window.open = function (u, t) { window.__opened.push([String(u), String(t || "")]); return o.apply(this, arguments); }; });
  const ev = (f, a) => p.evaluate(f, a);
  const tomorrow = (() => { const d = new Date(); d.setDate(d.getDate() + 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; })();
  let file = "";
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3QuickPrompt && window.H3Assistant, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(async (n) => { await fetch("/api/assistant/ensure", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: n, speaksAs: "Sammy" }) }); }, NAME);
    await ev(() => { if (!H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(true); }); await p.waitForTimeout(500);
    await p.locator("#qpWho").click(); await p.waitForSelector("#qpWhoPop", { timeout: 4000 });
    await p.locator(`#qpWhoPop [data-who="${NAME}"]`).click();
    await p.waitForFunction((n) => H3QuickPrompt.state().who === n, NAME, { timeout: 6000 });
    // 1. a stand-in answer with an event card; ✓ Agree for real
    const card = { title: EVENT, start: tomorrow + "T10:00", end: tomorrow + "T10:30", said: "tomorrow 10:00 am - 10:30 am", when: "tomorrow 10am", minutes: 30 };
    await p.route("**/api/quick/talk", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, name: NAME, reply: "Want me to pop the Board papers in?", llm: "x.gguf", suggestions: [card], replies: [] }) }), { times: 1 });
    const logged = p.waitForResponse((r) => /\/api\/assistant\/log$/.test(r.url()) && r.request().method() === "POST", { timeout: 8000 });
    await p.locator("#qpText").fill("anything I should read?"); await p.locator("#qpText").press("Enter");
    await p.waitForSelector("#qpLog .pacard .paok", { timeout: 8000 });
    await p.locator("#qpLog .pacard .paok").last().click();
    const lr = await logged, lj = await lr.json().catch(() => ({})), lb = JSON.parse(lr.request().postData() || "{}");
    check("✓ Agree on her card -> the event in the calendar AND a line in her log (POST /api/assistant/log {kind ok, title})", lj.ok === true && lb.kind === "ok" && lb.title === EVENT && lb.name === NAME, { lj, lb });
    await p.unroute("**/api/quick/talk");
    // 2. the real thing: "give me a report"
    const popup = ctx.waitForEvent("page", { timeout: 60000 });
    await p.locator("#qpText").fill("Sam, give me a report"); await p.locator("#qpText").press("Enter");
    await p.waitForSelector("#qpLog .pareport a[data-pareport]", { timeout: 60000 });
    const w = await ev(() => { const L = [...document.querySelectorAll("#qpLog .qpm.assistant")].pop(), a = L.querySelector(".pareport a"); return { text: L.querySelector(".qptx").textContent, link: a.textContent, href: a.getAttribute("href") }; });
    check("her answer: the report for the last 7 days, 📄 Open the report under it (/api/pdf/file/<name>)", /report/i.test(w.text) && /the last 7 days/.test(w.text) && /📄 Open the report - the last 7 days/.test(w.link) && /^\/api\/pdf\/file\/Sammy%20report%20\d{4}-\d{2}-\d{2}%20\d{4}\.pdf$/.test(w.href), w);
    file = decodeURIComponent(w.href.split("/").pop());
    const pop = await popup, opened = await ev(() => window.__opened);
    check("…and the report is opened in its own window (window.open(<the report>, _blank) - the desktop app hands it to the browser's PDF viewer)", opened.length === 1 && opened[0][0] === w.href && opened[0][1] === "_blank" && !!pop, opened);
    await pop.close().catch(() => {});
    const r = await p.request.get(new URL(w.href, URL_).toString()), buf = await r.body(), txt = pdfText(buf);
    check("the PDF itself: Report from Sammy, In short, What I did - the event she put in the calendar - What I recommend, Coming up (the event tomorrow)",
      r.ok() && buf.toString("latin1", 0, 5) === "%PDF-" && /Report from Sammy/.test(txt) && /In short/.test(txt) && new RegExp(`Added: "${EVENT}"`).test(txt) && /What I recommend/.test(txt) && new RegExp(`10:00 am - 10:30 am: ${EVENT}`).test(txt), txt.slice(0, 900));
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); }
  try {
    await ev(async (a) => {
      const j = await (await fetch(`/api/calendar/events?from=${a.d}&to=${a.d}T23:59`)).json();
      for (const e of (j.events || []).filter((x) => x.title === a.t)) await fetch("/api/calendar/event/delete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cal: e.cal, uid: e.uid }) });
      await fetch("/api/characters/" + encodeURIComponent(a.n), { method: "DELETE" });
      await fetch("/api/quick/clear", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ctx: "char:" + a.n }) });
      localStorage.removeItem("h3.qp.who"); if (H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(false);
    }, { n: NAME, t: EVENT, d: tomorrow });
    await p.waitForTimeout(400);
  } catch (e) { /* the page went */ }
  if (file) { try { fs.unlinkSync(require(path.join(__dirname, "..", "lib", "pdfStore.js")).file(file)); } catch (e) { console.log("note: the PDF was not removed - " + e.message); } }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
