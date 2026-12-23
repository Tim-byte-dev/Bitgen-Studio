#!/usr/bin/env node
/* bitGen Studio 3.527.0 in a REAL browser - 🗂 SAM'S AUDIT (Tim: "please do an audit of sam the assistant"): her cards with the mouse, in the
 * ✨ quick prompt and in the 💬 prompt chat's tab. Her answers are stand-ins (/api/quick/talk, /api/characters/talk, the mail AI); the calendar,
 * her log and the talks are the running app's (H3_URL). Its character, events and talk are removed at the end. */
"use strict";
const path = require("path"), { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
const BASE = (process.env.H3_URL || "http://127.0.0.1:8311/").replace(/\/$/, ""), NAME = "UI527 Sam", TAG = "UI527 ";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const api = async (u, b) => { const r = await fetch(BASE + u, b ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) } : {}); return r.json(); };
const pad = (n) => String(n).padStart(2, "0"), day = (n) => { const d = new Date(Date.now() + n * 864e5); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const mine = async () => ((await api(`/api/calendar/events?from=${day(-2)}&to=${day(40)}`)).events || []).filter((e) => e.title.startsWith(TAG));
const wipe = async () => { for (const e of await mine()) await api("/api/calendar/event/delete", { cal: e.cal, uid: e.uid }); };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1100 } }), errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.setDefaultTimeout(6000);
  const ev = (f, a) => p.evaluate(f, a), SHOT = process.env.SHOT || "", J = (rt, o, s) => rt.fulfill({ status: s || 200, contentType: "application/json", body: JSON.stringify(o) });
  const step = async (n, f) => { try { await f(); } catch (e) { check(n + " (the step ran)", false, e.message.split("\n")[0]); } };
  try {
    await wipe(); await api("/api/assistant/ensure", { name: NAME, speaksAs: "Sam" }); await api("/api/quick/clear", { ctx: "char:" + NAME });
    const sg = (id, t, n, h) => ({ id, title: TAG + t, start: `${day(n)}T${pad(h)}:00`, end: `${day(n)}T${pad(h + 1)}:00`, allDay: false, minutes: 60, remind: 15, said: `soon, ${h}:00` });
    let answer = null, slowParse = 0, calFail = false;
    await p.route("**/api/quick/talk", (rt) => J(rt, Object.assign({ ok: true, name: NAME, speaks: "Sam", suggestions: [], replies: [], changes: [] }, answer)));
    await p.route("**/api/characters/talk", (rt) => J(rt, Object.assign({ ok: true, name: NAME, speaks: "Sam", suggestions: [], replies: [], changes: [] }, answer)));
    await p.route("**/api/mail/*/ai/reply", (rt) => J(rt, { body: "Hi Ann, that works for me." }));
    const drafts = []; await p.route("**/api/mail/*/draft", (rt) => { drafts.push(rt.request().postDataJSON()); J(rt, { ok: true }); });
    await p.route("**/api/calendar/event", async (rt) => { if (calFail) { calFail = false; return J(rt, { error: "the disk is full" }, 500); } await new Promise((r) => setTimeout(r, 250)); rt.continue(); });
    await p.route("**/api/calendar/parse", async (rt) => { const w = rt.request().postDataJSON().text; if (slowParse && !/3pm/.test(w)) await new Promise((r) => setTimeout(r, slowParse)); rt.continue(); });
    const load = async () => { await p.goto(BASE + "/", { waitUntil: "domcontentloaded" }); await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3QuickPrompt && window.H3Assistant && window.H3Talk && window.H3ChatTabs, null, { timeout: 60000 }); await p.waitForTimeout(1200); };
    await load();
    const quick = async () => { await ev(async (n) => { H3QuickPrompt.open ? H3QuickPrompt.open("general") : H3QuickPrompt.toggle(true); await new Promise((r) => setTimeout(r, 400)); await H3QuickPrompt.setWho(n); }, NAME); await p.waitForTimeout(500); };
    const ask = async (t, a) => { answer = a; await p.fill("#qpText", t); await p.press("#qpText", "Enter"); await p.waitForFunction((x) => [...document.querySelectorAll("#qpLog .qpm.assistant .qptx")].some((e) => e.textContent.includes(x)), a.reply, { timeout: 6000 }); await p.waitForTimeout(250); };
    const box = (t) => p.locator("#qpLog .pacard, #qpLog .pachg, #qpLog .pamail").filter({ hasText: t }).last();
    await quick();

    await step("the card", async () => {
      await ask("book it", { reply: "How about one?", suggestions: [Object.assign(sg("u1", "Dentist", 3, 15), { clash: "Gym, 3:00 pm" })] }); const c = box("Dentist");
      check("a card shows its time, what it clashes with and its reminder - and no open boxes", await c.locator(".paclash").count() === 1 && /Gym/.test(await c.locator(".paclash").innerText()) && await c.locator(".paring").inputValue() === "15" && !(await c.locator(".pawords").isVisible()));
      if (SHOT) await p.screenshot({ path: SHOT });
      await c.locator(".paring").selectOption("60"); await c.locator(".paok").dblclick(); await p.waitForTimeout(1200); const E = await mine();
      check("✓ Agree double-clicked: the event once, with the reminder picked", E.length === 1 && E[0].remind.join() === "60", E.map((e) => [e.title, e.remind]));
      check("…and she says so once", await ev((t) => [...document.querySelectorAll("#qpLog .qpm.assistant .qptx")].filter((x) => x.textContent.includes(`"${t}"`)).length, TAG + "Dentist") === 1);
    });
    await step("an error", async () => {
      calFail = true; await ask("again", { reply: "And two?", suggestions: [sg("u2", "Haircut", 4, 11)] }); const c = box("Haircut"); await c.locator(".paok").click(); await p.waitForTimeout(700);
      const said = await c.innerText(); await c.locator(".paok").click(); await p.waitForTimeout(900);
      check("a save that fails says why and can be pressed again", /disk is full/.test(said) && (await mine()).some((e) => /Haircut/.test(e.title)), said);
    });
    await step("another time", async () => {
      slowParse = 900; await ask("three", { reply: "Three then?", suggestions: [sg("u3", "Lunch", 5, 12)] }); const c = box("Lunch"); await c.locator(".pamove").click();
      await c.locator(".pawords").pressSequentially("tuesday"); await p.waitForTimeout(450); await c.locator(".pawords").pressSequentially(" at 3pm"); await p.waitForTimeout(1500); slowParse = 0;
      const s = await c.locator(".pasaid").innerText(); await c.locator(".pawords").press("Enter"); await p.waitForTimeout(900); const e = (await mine()).find((x) => /Lunch/.test(x.title));
      check("✎ typed on while the first words were being read: the whole of it counts", /3:00 pm/.test(s) && e && /T15:00$/.test(e.start) && new Date(e.start + ":00").getDay() === 2, [s, e && e.start]);
    });
    await step("a change", async () => {
      const e = (await mine()).find((x) => /Haircut/.test(x.title));
      await ask("move it", { reply: "Shall I move it?", changes: [{ id: "u4", act: "move", uid: e.uid, occ: e.occ, cal: e.cal, title: e.title, was: "then, 11:00 am", start: `${day(6)}T09:00`, end: `${day(6)}T10:00`, allDay: false, said: "later, 9:00 am" }] });
      const c = box("Haircut"); if (SHOT) await p.screenshot({ path: SHOT.replace(/\.png$/, "-move.png") }); await c.locator(".paok").click(); await p.waitForTimeout(900); const H = (await mine()).filter((x) => /Haircut/.test(x.title));
      check("📅 ✓ Move it: the event itself is at the new time", H.length === 1 && H[0].start === `${day(6)}T09:00`, H.map((x) => x.start));
      await ask("cancel it", { reply: "Take it out?", changes: [{ id: "u5", act: "cancel", uid: e.uid, occ: H[0].occ, cal: e.cal, title: e.title, was: "then" }] }); await box("Take out").locator(".paok").click(); await p.waitForTimeout(900);
      check("📅 ✓ Take it out: gone", !(await mine()).some((x) => /Haircut/.test(x.title)));
    });
    await step("a reply", async () => {
      const m = (id, s) => ({ id, ref: "m1", acc: "t", uid: 5, from: "Ann <ann@x.au>", email: "ann@x.au", messageId: "<5@x>", subject: s, ask: "yes" });
      await ask("mail?", { reply: "Two to answer.", replies: [m("u6", "Lease"), m("u7", "Roster")] }); const c = box("Lease");
      check("a ✉ card: no empty box before there is a draft", !(await c.locator(".pmtext").isVisible()));
      await c.locator(".pmdraft").click(); await c.locator(".pmtext").fill("Hi Ann, my own words."); await box("Roster").locator(".pmno").click(); await p.waitForTimeout(700);
      check("✗ on another card: the draft you were editing is still there", await box("Lease").locator(".pmtext").isVisible() && await box("Lease").locator(".pmtext").inputValue() === "Hi Ann, my own words.");
      await box("Lease").locator(".pmsave").click(); await p.waitForTimeout(500); check("💾 a draft that belongs to the email it answers", drafts.length === 1 && drafts[0].inReplyTo === "<5@x>" && drafts[0].text === "Hi Ann, my own words.", drafts);
    });
    await step("the prompt chat", async () => {
      await ev((n) => H3Talk.talkWith(n), NAME); await p.waitForTimeout(700); answer = { reply: "In the chat then.", suggestions: [sg("u8", "Walk", 7, 8), sg("u9", "Swim", 8, 8)] };
      await ev(() => { document.getElementById("prompt").value = "walk?"; return chatSend(); }); await p.waitForTimeout(500);
      const c = (t) => p.locator("#chatlog .pacard").filter({ hasText: t }); /* (the chat log is a sliver in this window's layout: pressed by the element) */ await c("Walk").locator(".pano").evaluate((x) => x.click()); await p.waitForTimeout(700);
      await load(); await ev((n) => H3Talk.talkWith(n), NAME); await p.waitForTimeout(1200);
      check("her cards are still in her tab after a reload: the decided one decided, the open one open", await c("Walk").count() === 1 && /not added/.test(await c("Walk").innerText()) && await c("Swim").locator(".paok").count() === 1, [await c("Walk").count(), await c("Swim").count()]);
      await c("Swim").locator(".paok").evaluate((x) => x.click()); await p.waitForTimeout(1000); check("…and it still works", (await mine()).some((x) => /Swim/.test(x.title)));
    });
    check("no errors in the page", !errs.length, errs);
  } catch (e) { check("the run reached the end", false, e.message); }
  await b.close(); await wipe(); try { await api("/api/quick/clear", { ctx: "char:" + NAME }); await fetch(BASE + "/api/characters/" + encodeURIComponent(NAME), { method: "DELETE" }); } catch (e) { /* gone */ }
  console.log(`RESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
