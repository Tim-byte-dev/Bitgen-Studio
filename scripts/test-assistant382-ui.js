#!/usr/bin/env node
/* bitGen Studio 3.382.0 against the RUNNING app (+ a real browser): 🗂 THE ASSISTANT'S EVENT CARDS - under its answer in the chat:
 * ✓ Agree puts the event in My calendar, ✎ Another time takes words ("friday at 2pm"), ✗ Don't worry about it adds nothing; what Tim
 * decided goes into the talk; the 📅 docker's 🗂 Assistant opens the talk. /api/characters/talk and /api/assistant/ensure are answered
 * here (page.route) - the talk itself is scripts/test-assistant382.js. The events it adds are deleted at the end. */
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
  const pad = (n) => String(n).padStart(2, "0"), d1 = new Date(Date.now() + 2 * 86400000), D1 = `${d1.getFullYear()}-${pad(d1.getMonth() + 1)}-${pad(d1.getDate())}`;
  const SUG = [{ title: "UI382 Haircut", when: "in 2 days 11am", minutes: 30, start: D1 + "T11:00", end: D1 + "T11:30", allDay: false, said: "the day after tomorrow, 11:00 am - 11:30 am" },
    { title: "UI382 Call Sam", when: "x", minutes: 60, start: D1 + "T09:00", end: D1 + "T10:00", allDay: false, said: "9:00 am - 10:00 am" },
    { title: "UI382 Party", when: "x", minutes: 60, start: D1 + "T20:00", end: D1 + "T21:00", allDay: false, said: "8:00 pm - 9:00 pm" }];
  let talks = 0, ensured = 0;
  await p.route("**/api/characters/talk", (r) => { talks++; r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, name: "UI382 Asst", reply: "Here are three ideas for your week.", llm: "x.gguf", suggestions: SUG }) }); });
  await p.route("**/api/assistant/ensure", (r) => { ensured++; r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, name: "UI382 Asst", made: true, llm_file: "" }) }); });
  const added = [];
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Assistant && window.H3Talk && typeof chatSend === "function" && window.H3Calendar, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { const d = document.getElementById("calendardock"); if (d.classList.contains("dockgone")) toggleDockGone("calendardock", "tX_calendardock"); if (d.classList.contains("collapsed")) toggleCollapse("calendardock"); });
    await p.evaluate(() => document.getElementById("calAsst").click());
    await p.waitForFunction(() => window.H3Talk.who() === "UI382 Asst", null, { timeout: 5000 }).catch(() => null);
    const w = await ev(() => ({ who: window.H3Talk.who(), on: window.H3Talk.on(), note: document.getElementById("calNote").textContent }));
    check("📅 🗂 Assistant: makes the Assistant (POST /api/assistant/ensure) and opens the talk with it; says to pick its 🧠 LLM", ensured === 1 && w.who === "UI382 Asst" && w.on && /pick its 🧠 LLM/.test(w.note), w);
    // the chat docker big and on top - another test can leave it 60 px high (docker_status.json), where the cards cannot be clicked
    await ev(() => { const d = document.getElementById("chatdock"); if (d.classList.contains("dockgone")) toggleDockGone("chatdock", "tX_chatdock"); if (d.classList.contains("collapsed")) toggleCollapse("chatdock");
      document.querySelectorAll(".h3fp.dfm-float, .secfloat.dfm-float").forEach((x) => { x.style.display = "none"; }); d.style.cssText += ";position:fixed;left:10px;top:40px;width:1100px;height:900px;z-index:60"; });
    await ev(() => chatSend("plan my week"));
    await p.waitForFunction(() => document.querySelectorAll("#chatlog .pacard").length === 3, null, { timeout: 8000 });
    const c0 = await ev(() => { const last = [...document.querySelectorAll("#chatlog .cm.assistant")].pop(); return { who: last.querySelector(".who").textContent, text: last.querySelector(".ctext").textContent, cards: [...last.querySelectorAll(".pacard")].map((c) => c.querySelector(".patitle").textContent + " / " + c.querySelector(".pawhen").textContent) }; });
    check("the answer comes under the Assistant's name with a card per suggestion (title, the time said back)", talks === 1 && /^(\d{2}:\d{2} : )?UI382 Asst$/.test(c0.who) /* 3.438.0 */ && /three ideas/.test(c0.text) && c0.cards.length === 3 && /UI382 Haircut \/ the day after tomorrow, 11:00 am - 11:30 am/.test(c0.cards[0]), c0);
    // 3.388.0 (Tim: "when having a chat with a character including sam, don't use copy,retry,generate this buttons")
    const acts = await ev(() => { const mine = [...document.querySelectorAll("#chatlog .cm.user")].filter((m) => /plan my week/.test(m.textContent)).pop(); return { mine: !!mine, btns: mine ? mine.querySelectorAll(".cbacts button").length : -1 }; });
    check("in a talk with a character the chat docker puts no ↻ Retry / ⧉ Copy under my message", acts.mine && acts.btns === 0, acts);
    // ✓ Agree
    await p.locator("#chatlog .pacard").nth(0).locator(".paok").click();
    await p.waitForFunction(() => !document.querySelectorAll("#chatlog .pacard")[0].querySelector(".padone").hidden, null, { timeout: 5000 });
    const ok1 = await ev(async (d) => { const r = await (await fetch(`/api/calendar/events?from=${d}&to=${d}T23:59`)).json(); return { done: document.querySelectorAll("#chatlog .pacard")[0].querySelector(".padone").textContent, ev: r.events.filter((o) => /^UI382/.test(o.title)).map((o) => ({ t: o.title, s: o.start, e: o.end, uid: o.uid, cal: o.cal })) }; }, D1);
    ok1.ev.forEach((e) => added.push(e));
    check("✓ Agree: the event is in My calendar at that time; the card says so", /✓ in your calendar/.test(ok1.done) && ok1.ev.length === 1 && ok1.ev[0].t === "UI382 Haircut" && ok1.ev[0].s === D1 + "T11:00" && ok1.ev[0].e === D1 + "T11:30" && ok1.ev[0].cal === "personal", ok1);
    // ✎ Another time
    await p.locator("#chatlog .pacard").nth(1).locator(".pamove").click();
    await p.locator("#chatlog .pacard").nth(1).locator(".pawords").fill("friday at 2pm");
    await p.waitForFunction(() => /^✓ Fri /.test(document.querySelectorAll("#chatlog .pacard")[1].querySelector(".pasaid").textContent), null, { timeout: 5000 });
    const said = await ev(() => document.querySelectorAll("#chatlog .pacard")[1].querySelector(".pasaid").textContent);
    await p.locator("#chatlog .pacard").nth(1).locator(".pamok").click();
    await p.waitForFunction(() => !document.querySelectorAll("#chatlog .pacard")[1].querySelector(".padone").hidden, null, { timeout: 5000 });
    const mv = await ev(async () => { const r = await (await fetch("/api/calendar/events?from=2020-01-01&to=2035-01-01&cals=personal")).json(); return r.events.filter((o) => o.title === "UI382 Call Sam").map((o) => ({ s: o.start, e: o.end, uid: o.uid, cal: o.cal })); });
    mv.forEach((e) => added.push(e));
    check("✎ Another time: \"friday at 2pm\" said back, then in the calendar on a Friday 2 - 3 pm (the suggested hour long)", /2:00 pm - 3:00 pm/.test(said) && mv.length === 1 && /T14:00$/.test(mv[0].s) && /T15:00$/.test(mv[0].e) && new Date(mv[0].s.slice(0, 10) + "T12:00").getDay() === 5, { said, mv });
    // ✗
    await p.locator("#chatlog .pacard").nth(2).locator(".pano").click();
    const no = await ev(async () => ({ done: document.querySelectorAll("#chatlog .pacard")[2].querySelector(".padone").textContent, n: (await (await fetch("/api/calendar/events?from=2020-01-01&to=2035-01-01&cals=personal")).json()).events.filter((o) => o.title === "UI382 Party").length }));
    check("✗ Don't worry about it: nothing added, the card says so", /not added/.test(no.done) && no.n === 0, no);
    // 3.388.0: after each decision the Assistant SAYS it (her turn, shown in the chat docker) - not "(Tim agreed …)"
    const T = await ev(() => (window.H3Talk.turns["UI382 Asst"] || []).filter((t) => t.role === "assistant" && /UI382 (Haircut|Call Sam|Party)/.test(t.content) && !/\?$/.test(t.content)).map((t) => t.content));
    const shown = await ev(() => [...document.querySelectorAll("#chatlog .msg, #chatlog > div")].map((m) => m.textContent).filter((t) => /"UI382 (Haircut|Call Sam|Party)"/.test(t) && !/✓ Agree|not added|in your calendar -/.test(t)).length);
    check("after each decision (agreed / moved / dropped) the Assistant says it in her words - her turn in the talk, shown in the chat docker; never \"(Tim …)\"",
      T.length === 3 && /"UI382 Haircut"/.test(T[0]) && /"UI382 Call Sam"/.test(T[1]) && /"UI382 Party"/.test(T[2]) && !T.some((t) => /^\(Tim/.test(t)) && shown >= 3, { T, shown });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); }
  for (const e of added) { try { await p.evaluate(async (x) => fetch("/api/calendar/event/delete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cal: x.cal, uid: x.uid }) }), e); } catch { /* gone */ } }
  try { await p.evaluate(() => window.H3Talk.set("")); } catch { /* fine */ }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
