#!/usr/bin/env node
/* bitGen Studio 3.388.0 against the RUNNING app (+ a real browser): A TALK IS A TALK. Tim (15 Dec, verbatim): "when having a chat with a
 * character including sam, don't use copy,retry,generate this buttons, only use these in image,music or video modes, not llm mode.
 * instead of (Tim agreed: "Regenerate bitgen-studio GitHub token" is in the calendar for Wed 16 Dec, 10:00 am - 10:30 am.), say something
 * like, no worries tim, i've added "named item" to your calendar for this "date and time" … make it random so it doesn't sound like a
 * programmed response."
 * In the ✨ quick prompt: the bitGen assistant in 💬 LLM mode - no ⧉ / ↻ / ✨ under the messages; switch to 🖼 Image - they come back;
 * a character (the assistant, made here under the test's own name) - none, whatever the mode; ✓ Agree on her card - SHE says it, in her
 * words, the item and "tomorrow at 10:00 am", no "(Tim agreed"; saved as her turn. The LLM answers are stand-ins (page.route). */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const NAME = "UI388 Sam", TITLE = "UI388 Regenerate GitHub token";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  await p.addInitScript(() => { window.prompt = () => null; });
  const ev = (f, a) => p.evaluate(f, a);
  const pad = (n) => String(n).padStart(2, "0"), d1 = new Date(Date.now() + 86400000), D1 = `${d1.getFullYear()}-${pad(d1.getMonth() + 1)}-${pad(d1.getDate())}`;
  const decided = [];
  await p.route("**/api/quick/chat", (r) => r.fulfill({ status: 200, contentType: "application/x-ndjson", body: JSON.stringify({ t: "tok", c: "A misty harbour at dawn." }) + "\n" + JSON.stringify({ t: "done", text: "A misty harbour at dawn." }) + "\n" }));
  await p.route("**/api/quick/talk", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, name: NAME, reply: "Your GitHub token runs out on Thursday - want me to book a slot to renew it?", llm: "x.gguf",
    suggestions: [{ title: TITLE, when: "tomorrow 10am", minutes: 30, start: D1 + "T10:00", end: D1 + "T10:30", allDay: false, said: "x" }], replies: [] }) }));
  await p.route("**/api/quick/decide", async (r) => { decided.push(JSON.parse(r.request().postData() || "{}")); await r.continue(); });
  let uid = null, typeWas = null;
  const acts = () => ev(() => [...document.querySelectorAll("#qpLog .qpm")].map((m) => ({ role: m.classList.contains("assistant") ? "a" : "u", btns: [...m.querySelectorAll(".qpacts button")].map((x) => x.dataset.qp) })));
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3QuickPrompt && window.H3Assistant, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { if (!H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(true); }); await p.waitForTimeout(500);
    await ev(async () => { await fetch("/api/quick/clear", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ctx: H3QuickPrompt.state().ctx }) }); });
    typeWas = await ev(() => document.getElementById("qpType").value);
    // the bitGen assistant, 💬 LLM mode
    await p.locator("#qpWho").click(); await p.waitForSelector("#qpWhoPop", { timeout: 4000 }); await p.locator('#qpWhoPop [data-who=""]').click();
    await p.selectOption("#qpType", "llm"); await p.waitForTimeout(200);
    await p.locator("#qpText").fill("a harbour picture idea?"); await p.locator("#qpText").press("Enter");
    await p.waitForFunction(() => /misty harbour/.test(document.getElementById("qpLog").textContent), null, { timeout: 8000 });
    await p.waitForTimeout(200);
    const a1 = await acts();
    check("💬 LLM mode, the bitGen assistant: no ⧉ Copy / ↻ Retry / ✨ Generate this under any message", a1.length >= 2 && a1.every((m) => !m.btns.length), a1);
    await p.selectOption("#qpType", "image"); await p.waitForTimeout(300);
    const a2 = await acts();
    check("…switched to 🖼 Image: they are back (✨ Generate this + ⧉ under its reply, ↻ Retry + ⧉ under mine)", a2.some((m) => m.role === "a" && m.btns.includes("gen") && m.btns.includes("copy")) && a2.some((m) => m.role === "u" && m.btns.includes("retry")), a2);
    // a character: none, whatever the mode
    await ev(async (n) => { await fetch("/api/assistant/ensure", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: n }) }); }, NAME);
    await p.locator("#qpWho").click(); await p.waitForSelector("#qpWhoPop", { timeout: 4000 }); await p.locator(`#qpWhoPop [data-who="${NAME}"]`).click();
    await p.waitForFunction((n) => H3QuickPrompt.state().who === n, NAME, { timeout: 6000 });
    await p.locator("#qpText").fill("anything I should sort this week?"); await p.locator("#qpText").press("Enter");
    await p.waitForFunction(() => document.querySelectorAll("#qpLog .pacard").length === 1, null, { timeout: 8000 });
    const a3 = await acts(), mode3 = await ev(() => document.getElementById("qpType").value);
    check(`a talk with a character (${mode3} mode): no ⧉ / ↻ / ✨ under her answer or mine`, mode3 !== "llm" && a3.length >= 2 && a3.every((m) => !m.btns.length), { mode3, a3 });
    // ✓ Agree: she says it
    await p.locator("#qpLog .pacard .paok").click();
    await p.waitForFunction((t) => [...document.querySelectorAll("#qpLog .qpm.assistant")].some((m) => m.textContent.includes(t) && !m.querySelector(".pacard")), TITLE, { timeout: 6000 });
    const said = await ev((t) => { const L = [...document.querySelectorAll("#qpLog .qpm.assistant")].filter((m) => m.textContent.includes(t) && !m.querySelector(".pacard")).pop();
      return { text: L.querySelector(".qptx").textContent, tag: (L.querySelector(".qptag") || {}).textContent, btns: L.querySelectorAll(".qpacts button").length, anyTim: /\(Tim agreed/.test(document.getElementById("qpLog").textContent) }; }, TITLE);
    const SAY = await ev(() => H3Assistant.SAY.ok);
    const fits = SAY.some((tpl) => new RegExp("^" + tpl.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace("\\{tim\\}", "Tim").replace("\\{t\\}", TITLE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).replace("\\{w\\}", "tomorrow at 10:00 am") + "$").test(said.text));
    check("✓ Agree: SHE says it - one of her lines, with the item and \"tomorrow at 10:00 am\", under her name; no \"(Tim agreed …)\" anywhere", fits && /🗂/.test(said.tag || "") && said.btns === 0 && !said.anyTim, said);
    await p.waitForTimeout(400);
    const hist = await ev(async (n) => (await (await fetch("/api/quick/history?ctx=" + encodeURIComponent("char:" + n))).json()).messages.slice(-1)[0], NAME);
    check("…saved as HER turn in the talk (POST /api/quick/decide role assistant) - her next answer knows", decided.length === 1 && decided[0].role === "assistant" && decided[0].text === said.text && hist && hist.role === "assistant" && hist.text === said.text, { decided, hist });
    const ev1 = await ev(async (d) => (await (await fetch(`/api/calendar/events?from=${d}&to=${d}T23:59&cals=personal`)).json()).events.find((o) => /UI388/.test(o.title)), D1);
    uid = ev1 && ev1.uid;
    check("…and it IS in the calendar (tomorrow 10:00 - 10:30)", ev1 && ev1.start === D1 + "T10:00" && ev1.end === D1 + "T10:30", ev1);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); }
  try { await ev(async (a) => { if (a.uid) await fetch("/api/calendar/event/delete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cal: "personal", uid: a.uid }) });
    await fetch("/api/characters/" + encodeURIComponent(a.n), { method: "DELETE" }); await fetch("/api/quick/clear", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ctx: "char:" + a.n }) });
    await fetch("/api/quick/clear", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ctx: H3QuickPrompt.state().ctx }) });
    if (a.t) { const s = document.getElementById("qpType"); s.value = a.t; s.dispatchEvent(new Event("change")); }
    localStorage.removeItem("h3.qp.who"); if (H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(false); }, { uid, n: NAME, t: typeWas }); await p.waitForTimeout(500); } catch (e) { /* the page went */ }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
