#!/usr/bin/env node
/* bitGen Studio 3.383.0 against the RUNNING app (+ a real browser): 🗂 the ✨ quick prompt adds the assistant - its 🎭 ▾ "🗂 Add your
 * assistant (Samantha Guy)…" asks the name (Samantha Guy filled in), makes her for real (POST /api/assistant/ensure - here under the
 * test's own name), picks her; her answer's event cards show in the quick prompt; ✓ Agree puts the event in the calendar and the decision
 * into her talk (POST /api/quick/decide). Her answer is a stand-in (page.route on /api/quick/talk). Cleaned up at the end. */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const NAME = "UI383 Sam";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const prompts = []; p.on("dialog", (d) => { prompts.push({ msg: d.message(), def: d.defaultValue() }); d.accept(NAME).catch(() => {}); });
  const ev = (f, a) => p.evaluate(f, a);
  const pad = (n) => String(n).padStart(2, "0"), d1 = new Date(Date.now() + 3 * 86400000), D1 = `${d1.getFullYear()}-${pad(d1.getMonth() + 1)}-${pad(d1.getDate())}`;
  const decided = [];
  await p.route("**/api/quick/talk", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, name: NAME, reply: "The award rates went up 4.75% on 1 July. Shall we meet the payroll officer?", llm: "x.gguf",
    suggestions: [{ title: "UI383 Payroll check", when: "x", minutes: 30, start: D1 + "T10:00", end: D1 + "T10:30", allDay: false, said: "10:00 am - 10:30 am" }] }) }));
  await p.route("**/api/quick/decide", async (r) => { decided.push(JSON.parse(r.request().postData() || "{}")); await r.continue(); });
  let uid = null;
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3QuickPrompt && window.H3Assistant, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { if (!H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(true); }); await p.waitForTimeout(500);
    await ev(() => H3QuickPrompt.fillWho(true)); await p.waitForTimeout(400);
    const opts = await ev(() => [...document.getElementById("qpWho").options].map((o) => o.value + "=" + o.textContent));
    check("🎭 ▾ has 🗂 Add your assistant (Samantha Guy)… just before ＋ Add new / ⤓ Import", opts.slice(-3).join("|") === "__assistant=🗂 Add your assistant (Samantha Guy)…|__new=＋ Add new character…|__import=⤓ Import character…", opts.slice(-3));
    // 3.383.1 (Tim: "i don't see when i can add sam"): the 🎭 box is clicked like a person does - it opens OUR list (static/qpwho.js), not the <select>
    await p.locator("#qpWho").click();
    await p.waitForSelector("#qpWhoPop", { timeout: 4000 });
    const pop = await ev(() => [...document.querySelectorAll("#qpWhoPop [data-who]")].map((r) => r.dataset.who + "=" + r.textContent.trim()));
    check("a click on 🎭 opens the list with 🗂 Add your assistant (Samantha Guy)… just before ＋ Add new / ⤓ Import", pop.slice(-3).map((x) => x.split("=")[0]).join() === "__assistant,__new,__import" && /🗂 Add your assistant \(Samantha Guy\)…/.test(pop.slice(-3)[0]), pop);
    await p.locator('#qpWhoPop [data-who="__assistant"]').click();
    await p.waitForFunction((n) => H3QuickPrompt.state().who === n, NAME, { timeout: 8000 });
    const made = await ev(async (n) => { const r = await (await fetch("/api/characters")).json().catch(() => ({})); const L = Array.isArray(r) ? r : r.characters || r.list || []; const c = L.find((x) => (x.name || x) === n);
      return { who: H3QuickPrompt.state().who, msg: document.getElementById("qpMsg").textContent, sel: document.getElementById("qpWho").value, exists: !!c, assistant: c ? !!c.assistant : null }; }, NAME);
    check("it asks the name with Samantha Guy filled in, makes her, and picks her in the 🎭 ▾", prompts.length === 1 && prompts[0].def === "Samantha Guy" && /assistant/.test(prompts[0].msg) && made.who === NAME && made.sel === NAME && made.exists && /🗂/.test(made.msg), { prompts, made });
    await ev(async () => { document.getElementById("qpText").value = "anything for payroll this week?"; await H3QuickPrompt.send(); });
    await p.waitForFunction(() => document.querySelectorAll("#qpLog .pacard").length === 1, null, { timeout: 8000 });
    const c0 = await ev(() => ({ text: document.querySelector("#qpLog .pacard").textContent, who: (document.querySelector("#qpLog .pacard").closest(".qpm").querySelector(".qptag") || {}).textContent }));
    check("her answer shows an event card in the quick prompt (title, time, ✓ / ✎ / ✗)", /UI383 Payroll check/.test(c0.text) && /10:00 am - 10:30 am/.test(c0.text) && /✓ Agree/.test(c0.text) && /Another time/.test(c0.text) && /Don't worry/.test(c0.text) && /UI383 Sam/.test(c0.who || ""), c0);
    await p.locator("#qpLog .pacard .paok").click();
    await p.waitForFunction(() => /in your calendar/.test((document.querySelector("#qpLog .pacard") || {}).textContent || ""), null, { timeout: 6000 });
    const after = await ev(async (d) => { const r = await (await fetch(`/api/calendar/events?from=${d}&to=${d}T23:59&cals=personal`)).json(); const e = r.events.find((o) => o.title === "UI383 Payroll check");
      return { ev: e ? { s: e.start, e: e.end, uid: e.uid } : null, card: document.querySelector("#qpLog .pacard").textContent, buttons: document.querySelectorAll("#qpLog .pacard .paok").length, note: H3QuickPrompt.state().msgs.some((m) => /^\(Tim agreed: "UI383 Payroll check"/.test(m.text)) }; }, D1);
    uid = after.ev && after.ev.uid;
    check("✓ Agree: in My calendar at 10:00 - 10:30; the card stays decided after the repaint (no buttons)", after.ev && after.ev.s === D1 + "T10:00" && after.ev.e === D1 + "T10:30" && after.buttons === 0 && /✓ in your calendar/.test(after.card), after);
    await p.waitForTimeout(300);
    const hist = await ev(async (n) => (await (await fetch("/api/quick/history?ctx=" + encodeURIComponent("char:" + n))).json()).messages.map((m) => m.text), NAME);
    check("…the decision is her next turn's context: in the quick prompt and saved in her talk (POST /api/quick/decide)", after.note && decided.length === 1 && decided[0].name === NAME && hist.some((t) => /^\(Tim agreed: "UI383 Payroll check"/.test(t)), { decided, hist: hist.slice(-2) });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); }
  try { await ev(async (a) => { if (a.uid) await fetch("/api/calendar/event/delete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cal: "personal", uid: a.uid }) });
    await fetch("/api/characters/" + encodeURIComponent(a.n), { method: "DELETE" }); await fetch("/api/quick/clear", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ctx: "char:" + a.n }) });
    localStorage.removeItem("h3.qp.who"); if (H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(false); }, { uid, n: NAME }); await p.waitForTimeout(500); } catch (e) { /* the page went */ }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
