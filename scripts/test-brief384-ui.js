#!/usr/bin/env node
/* bitGen Studio 3.384.0 against the RUNNING app (+ a real browser): 🗂 ☀ SAM'S MORNING BRIEF in the chat (its title, its event card, said in
 * her voice) and a ⏰ calendar reminder said by her. The server's answers for the 💌 tick and GET /api/assistant are stand-ins (page.route);
 * the brief's making is scripts/test-brief384.js. H3CharVoice.say is watched (no voice model here). Its reminder event is deleted after. */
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
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const ev = (f, a) => p.evaluate(f, a);
  const pad = (n) => String(n).padStart(2, "0"), t = new Date(), D = `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
  await p.route("**/api/characters/initiative/due", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ due: ["UI384 Sam"] }) }));
  await p.route("**/api/characters/initiative/compose", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, name: "UI384 Sam", brief: true, speaksAs: "Sam",
    text: "Morning Tim. The Academic Board is at 2 pm in Room 3.", suggestions: [{ title: "UI384 Read the papers", when: "x", minutes: 45, start: D + "T23:00", end: D + "T23:45", allDay: false, said: "11:00 pm - 11:45 pm" }] }) }));
  await p.route("**/api/assistant", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ name: "UI384 Sam", speaksAs: "Sam" }) }));
  let uid = null;
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Initiative && window.H3Assistant && window.H3CharVoice && window.H3Calendar, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { window.__said = []; window.H3CharVoice.say = (n, t) => { window.__said.push([n, t]); };
      const d = document.getElementById("chatdock"); if (d.classList.contains("dockgone")) toggleDockGone("chatdock", "tX_chatdock"); if (d.classList.contains("collapsed")) toggleCollapse("chatdock");
      document.querySelectorAll(".h3fp.dfm-float, .secfloat.dfm-float").forEach((x) => { x.style.display = "none"; }); d.style.cssText += ";position:fixed;left:10px;top:40px;width:1100px;height:900px;z-index:60"; });
    const el = await ev(async () => { const e = await window.H3Initiative.tick(true); return e ? { who: e.querySelector(".who").textContent, text: e.textContent, cards: e.querySelectorAll(".pacard").length, brief: e.classList.contains("pabrief"), reply: !!e.querySelector(".initreply") } : null; });
    check("☀ the brief comes into the chat as \"☀ Sam's morning brief\", with 💬 Reply and its event card", el && el.who === "☀ Sam's morning brief" && /Academic Board is at 2 pm/.test(el.text) && el.cards === 1 && el.brief && el.reply, el);
    const said = await ev(() => window.__said);
    check("…and Sam says it in her 🔊 voice", said.length === 1 && said[0][0] === "UI384 Sam" && /Academic Board/.test(said[0][1]), said);
    await p.locator('#chatTabs .ctab[data-id="c:UI384 Sam"]').click(); await p.waitForTimeout(200);   // 3.405.0: her brief is in HER tab of the prompt chat
    await p.locator("#chatlog .pabrief .pacard .paok").click();
    await p.waitForFunction(() => /in your calendar/.test((document.querySelector("#chatlog .pabrief .pacard") || {}).textContent || ""), null, { timeout: 6000 });
    uid = await ev(async (d) => { const r = await (await fetch(`/api/calendar/events?from=${d}&to=${d}T23:59&cals=personal`)).json(); const e = r.events.find((o) => o.title === "UI384 Read the papers"); return e ? e.uid : null; }, D);
    check("✓ Agree on the brief's card puts it in the calendar", !!uid);
    // a reminder, said by her
    const rem = await ev(async () => {
      const n = new Date(Date.now() + 10 * 60000), p2 = (x) => String(x).padStart(2, "0"), s = `${n.getFullYear()}-${p2(n.getMonth() + 1)}-${p2(n.getDate())}T${p2(n.getHours())}:${p2(n.getMinutes())}`;
      const j = await (await fetch("/api/calendar/event", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cal: "personal", event: { title: "UI384 Stand-up", start: s, remind: [15], location: "Room 1" } }) })).json();
      window.__said = []; localStorage.setItem("h3.calendar.lastDue", String(Date.now() - 6 * 60000));
      const due = await window.H3Calendar.checkDue();
      return { uid: j.event.uid, due: due.map((d) => d.title), said: window.__said };
    });
    check("⏰ a calendar reminder: the card, and Sam says it - \"Tim, UI384 Stand-up at … (in 9-10 min), at Room 1.\"", rem.due.includes("UI384 Stand-up") && rem.said.length === 1 && rem.said[0][0] === "UI384 Sam" && /^Tim, UI384 Stand-up at .* \(in (9|10) min\), at Room 1\.$/.test(rem.said[0][1]), rem);
    await ev(async (u) => fetch("/api/calendar/event/delete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cal: "personal", uid: u }) }), rem.uid);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); }
  if (uid) { try { await ev(async (u) => fetch("/api/calendar/event/delete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cal: "personal", uid: u }) }), uid); } catch (e) { /* gone */ } }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
