#!/usr/bin/env node
/* bitGen Studio 3.381.0 against the RUNNING app (+ a real browser): 📅 THE CALENDAR DOCKER - week / month / day, a new event typed in
 * words ("tuesday at 3pm"), opened again, made weekly, one time taken out, deleted; a reminder card; a calendar shown / hidden.
 * Everything happens in a calendar of its own ("UI test 381"), removed at the end. The library + routes: test-calendar381.js.
 * Tim: "we need to create a calendar inside bitgen" / "for the calendar we will build one for bitgen not worry about outlook". */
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
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  let calId = null;
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Calendar && document.getElementById("calendardock"), null, { timeout: 90000 });
    await p.waitForTimeout(800);
    const btn = await ev(() => { const x = document.getElementById("tX_calendardock"); return x ? x.textContent : null; });
    check("📅 Calendar is a docker with its own button", !!btn, btn);
    calId = (await ev(async () => (await (await fetch("/api/calendar/cals", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "UI test 381" }) })).json()).cal.id));
    await ev(() => { const d = document.getElementById("calendardock"); if (d.classList.contains("dockgone")) toggleDockGone("calendardock", "tX_calendardock"); if (d.classList.contains("collapsed")) toggleCollapse("calendardock"); });
    await ev(() => { document.querySelectorAll(".h3fp.dfm-float, .secfloat.dfm-float").forEach((d) => { d.style.display = "none"; }); const d = document.getElementById("calendardock"); d.style.cssText += ";position:fixed;left:10px;top:40px;width:1560px;height:920px;z-index:50"; });
    await ev(() => window.H3Calendar.refresh());
    await ev(() => window.H3Calendar.go(null, "week"));
    const w0 = await ev(() => ({ title: document.getElementById("calTitle").textContent, cols: document.querySelectorAll("#calView .calcol").length, hours: document.querySelectorAll("#calView .calhr").length, chips: [...document.querySelectorAll("#calCals .calchip")].map((c) => c.textContent), on: document.querySelector("#calendardock .calseg button.on").dataset.view }));
    check("Week view: 7 day columns, 24 hours, the title names the week, your calendars as chips (My calendar + the test one)", w0.cols === 7 && w0.hours === 24 && /\d+ .* \d{4}$/.test(w0.title) && w0.chips.includes("My calendar") && w0.chips.includes("UI test 381") && w0.on === "week", w0);

    // a new event, in words
    await p.click("#calNew");
    await p.waitForFunction(() => document.getElementById("calDlg").open, null, { timeout: 4000 });
    await p.fill("#cvdTitle", "UI dentist 381");
    await p.fill("#cvdWhen", "tuesday at 3pm");
    await p.waitForFunction(() => /^✓ Tue /.test(document.getElementById("cvdWhenSaid").textContent), null, { timeout: 6000 });
    const w1 = await ev(() => ({ start: document.getElementById("cvdStart").value, end: document.getElementById("cvdEnd").value, said: document.getElementById("cvdWhenSaid").textContent }));
    const isTue = (s) => new Date(s.slice(0, 10) + "T12:00").getDay() === 2;
    check("When in words: \"tuesday at 3pm\" fills Starts / Ends with the coming Tuesday 3 - 4 pm, said back", /T15:00$/.test(w1.start) && /T16:00$/.test(w1.end) && isTue(w1.start) && /3:00 pm - 4:00 pm/.test(w1.said), w1);
    await p.selectOption("#cvdRemind", "15");
    await p.selectOption("#cvdCal", calId);
    await p.fill("#cvdLoc", "Main St");
    await p.click("#cvdSave");
    await p.waitForFunction(() => !document.getElementById("calDlg").open, null, { timeout: 5000 });
    await ev((d) => window.H3Calendar.go(d, "week"), w1.start);
    await p.waitForFunction(() => [...document.querySelectorAll("#calView .calblk")].some((x) => /UI dentist 381/.test(x.textContent)), null, { timeout: 5000 });
    const blk = await ev(() => { const x = [...document.querySelectorAll("#calView .calblk")].find((y) => /UI dentist 381/.test(y.textContent)); return { top: parseFloat(x.style.top), h: parseFloat(x.style.height), day: x.closest(".calcol").dataset.day, text: x.textContent }; });
    check("Saved: a block in Tuesday's column at 3 pm, an hour tall, with the place", blk.top === 15 * 40 && blk.h === 39 && blk.day === w1.start.slice(0, 10) && /Main St/.test(blk.text), blk);

    // open it again, make it weekly
    await p.locator("#calView .calblk", { hasText: "UI dentist 381" }).click();
    await p.waitForFunction(() => document.getElementById("calDlg").open, null, { timeout: 4000 });
    const w2 = await ev(() => ({ t: document.getElementById("cvdTitle").value, rem: document.getElementById("cvdRemind").value, cal: document.getElementById("cvdCal").value, del: !document.getElementById("cvdDel").hidden, one: !document.getElementById("cvdDelOne").hidden }));
    check("A click opens it with what was saved (title, the 15-minute reminder, its calendar); 🗑 Delete shown, 🗑 This one not (no repeat yet)", w2.t === "UI dentist 381" && w2.rem === "15" && w2.cal === calId && w2.del && !w2.one, w2);
    await p.selectOption("#cvdRepeat", "weekly");
    const days = await ev(() => ({ shown: !document.getElementById("cvdDays").hidden, ticked: [...document.querySelectorAll("#cvdDays input:checked")].map((x) => x.value) }));
    check("Repeats every week: the weekdays show, Tuesday ticked", days.shown && days.ticked.join() === "2", days);
    await p.click("#cvdSave");
    await p.waitForFunction(() => !document.getElementById("calDlg").open, null, { timeout: 5000 });
    await ev((d) => window.H3Calendar.go(d, "month"), w1.start);
    await p.waitForFunction(() => [...document.querySelectorAll("#calView .calev")].filter((x) => /UI dentist 381/.test(x.textContent)).length >= 2, null, { timeout: 5000 });   // 3.456.0: >= 2 - late in a month the grid holds only 2-3 of its Tuesdays (it failed on 18 Dec)
    const m = await ev(() => ({ n: [...document.querySelectorAll("#calView .calev")].filter((x) => /UI dentist 381/.test(x.textContent)).length, rep: [...document.querySelectorAll("#calView .calev")].find((x) => /UI dentist 381/.test(x.textContent)).textContent, cells: document.querySelectorAll("#calView .calcell").length }));
    check("Month view: 42 days; the event every Tuesday, marked ↻", m.cells === 42 && m.n >= 2 && /↻/.test(m.rep) && /3pm/.test(m.rep), m);

    // one time out, then all
    await ev((d) => window.H3Calendar.go(d, "week"), w1.start);
    await p.waitForTimeout(400);
    await p.locator("#calView .calblk", { hasText: "UI dentist 381" }).click();
    await p.waitForFunction(() => document.getElementById("calDlg").open && !document.getElementById("cvdDelOne").hidden, null, { timeout: 4000 });
    await p.click("#cvdDelOne");
    await p.waitForFunction(() => !document.getElementById("calDlg").open, null, { timeout: 5000 });
    await p.waitForTimeout(300);
    const after = await ev(async (a) => { const r = await (await fetch(`/api/calendar/events?from=${a.from}&to=${a.to}&cals=${a.cal}`)).json(); return r.events.map((o) => o.start); }, { from: w1.start.slice(0, 10), to: new Date(new Date(w1.start.slice(0, 10) + "T12:00").getTime() + 21 * 86400000).toISOString().slice(0, 10), cal: calId });
    check("🗑 This one: that Tuesday is gone, the next ones stay", !after.includes(w1.start) && after.length >= 2, after);

    // a reminder card
    const soon = await ev(async (cal) => {
      const n = new Date(Date.now() + 10 * 60000), p2 = (x) => String(x).padStart(2, "0"), s = `${n.getFullYear()}-${p2(n.getMonth() + 1)}-${p2(n.getDate())}T${p2(n.getHours())}:${p2(n.getMinutes())}`;
      await fetch("/api/calendar/event", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cal, event: { title: "UI reminder 381", start: s, remind: [15], location: "Room 2" } }) });
      localStorage.setItem("h3.calendar.lastDue", String(Date.now() - 6 * 60000));
      const due = await window.H3Calendar.checkDue();
      const card = [...document.querySelectorAll("#calToast > div")].find((x) => /UI reminder 381/.test(x.textContent));
      return { due: due.map((d) => d.title), card: card ? card.textContent : null, again: (await window.H3Calendar.checkDue()).length };
    }, calId);
    check("⏰ Reminder: a card at the bottom right (title, the minutes left - 9 or 10 as the clock turns, the place) - and only once", soon.due.includes("UI reminder 381") && /UI reminder 381/.test(soon.card || "") && /in (9|10) min/.test(soon.card) && /Room 2/.test(soon.card) && soon.again === 0, soon);

    // hide / show a calendar
    // 3.456.0: THIS week (the ⏰ reminder is today) - next Tuesday's dentist was deleted above, so its week could be empty (it failed on a Friday)
    // 3.481.0: the reminder's OWN week (it is 10 minutes ahead - at 23:5x on a Sunday that is next week's Monday: the check failed then)
    await ev(() => { const d = new Date(Date.now() + 10 * 60000), p2 = (n) => String(n).padStart(2, "0"); window.H3Calendar.go(`${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T09:00`, "week"); });
    await p.waitForTimeout(500);
    const ours = () => [...document.querySelectorAll("#calView .calblk, #calView .calev")].filter((x) => /UI dentist 381|UI reminder 381/.test(x.textContent)).length;
    const before = await ev(`(${ours.toString()})()`);
    await p.locator("#calCals .calchip", { hasText: "UI test 381" }).click();
    await p.waitForTimeout(500);
    const hid = await ev(`({ off: document.querySelector('#calCals .calchip[data-cal]:not([data-cal="personal"]).off') !== null, blocks: (${ours.toString()})() })`);
    await p.locator("#calCals .calchip", { hasText: "UI test 381" }).click();
    await p.waitForTimeout(500);
    const shown = await ev(`(${ours.toString()})()`);
    check("A chip click hides that calendar's events, a second shows them again", before >= 1 && hid.off && hid.blocks === 0 && shown === before, { before, hid, shown });

    // delete all
    const uid = await ev(async (cal) => { const r = await (await fetch(`/api/calendar/events?from=2020-01-01&to=2030-01-01&cals=${cal}`)).json(); return (r.events.find((o) => o.title === "UI dentist 381") || {}).uid; }, calId);
    const del = await ev(async (a) => (await (await fetch("/api/calendar/event/delete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cal: a.cal, uid: a.uid }) })).json()), { cal: calId, uid });
    check("🗑 Delete: the whole repeating event goes", del.gone === 1);
    const exp = await ev(async (cal) => { const r = await fetch("/api/calendar/export?cal=" + cal); return { ct: r.headers.get("content-type"), text: await r.text() }; }, calId);
    check("⬇ Export: the calendar as an .ics file (what is left in it)", /text\/calendar/.test(exp.ct) && /BEGIN:VCALENDAR/.test(exp.text) && /UI reminder 381/.test(exp.text) && !/UI dentist 381/.test(exp.text), exp.ct);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); }
  if (calId) { try { await p.evaluate(async (c) => fetch(`/api/calendar/cals/${c}/remove`, { method: "POST" }), calId); } catch { /* gone */ } }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
