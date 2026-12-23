#!/usr/bin/env node
/* bitGen Studio 3.389.0 in a REAL browser: the 📱 bitGen app's 🗂 SAM tab against this studio "from the network" (like test-ui909-ui:
 * the app's page as http://localhost, its requests with X-Forwarded-For, paired with the link). Tim (15 Dec, verbatim): "can i talk to sam
 * using my phone, can you make the phone app version for email and calendar please. can i add a voice to sam?"
 *   💬 the tab shows her (GET /api/assistant - made here under the test's own name); a message typed + ➤ -> "… is typing" -> her answer
 *      (a stand-in for /api/quick/talk) with her 📅 card; ✓ Agree -> the REAL /api/assistant/decide: the event in the calendar and her
 *      own line in the chat (and in the PC's quick-prompt talk); 🔊 her voice from the PC (/api/characters/speak - a stand-in file)
 *      played from /passets/sound/…?bgk=; when the PC has no voice for her, the phone's voice reads it and she says why once
 *   ⚙ her voice: describe it -> POST /api/characters/voice/<name>/design (stand-in)
 *   📅 the next two weeks by day from the REAL calendar; ＋ New "UI389 Dentist" "tomorrow at 3pm" -> said back -> 📅 Add it -> listed;
 *      a tap -> ✕ Delete (asked) -> gone
 *   ✉ an account's inbox (stand-ins - no mail server here), unread bold; a tap reads it (marked read); ✍ Draft a reply -> the box with the
 *      AI's text, To = the bare address; 📤 Send asks "Send this to …?" - No sends nothing, Yes sends; 💾 Drafts
 * Remote access is switched on for the test and back off at the end; everything made is removed. */
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = (process.env.H3_URL || "http://127.0.0.1:8311/").replace(/\/$/, "");
const WWW = path.join(__dirname, "..", "mobile", "www");
const XFF = { "x-forwarded-for": "192.168.1.50" };
const NAME = "UI389 Sam";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const post = (p, b, h) => fetch(URL_ + p, { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, h || {}), body: JSON.stringify(b || {}) });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };
const pad = (n) => String(n).padStart(2, "0"), dd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
(async () => {
  try { const r = await fetch(URL_ + "/"); if (!r.ok) throw 0; } catch { console.log("FAIL: no studio at " + URL_); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const was = await (await fetch(URL_ + "/api/remote/status")).json();
  await post("/api/remote/enable", { on: true });
  await post("/api/remote/e2e-bound", { host: "0.0.0.0" });
  const b = await chromium.launch({ args: ["--disable-features=LocalNetworkAccessChecks,PrivateNetworkAccessSendPreflights,PrivateNetworkAccessRespectPreflightResults,BlockInsecurePrivateNetworkRequests"] });
  const tom = new Date(Date.now() + 86400000), D1 = dd(tom), made = [];
  try {
    await post("/api/assistant/ensure", { name: NAME, speaksAs: "Sam" });   // called Sam, like the real one
    const L = await (await post("/api/remote/link", {})).json();
    if (!L.url) { console.log("FAIL: this machine has no network address for a pairing link: " + JSON.stringify(L).slice(0, 200)); fail++; return; }
    const host = new URL(L.url).host;
    const ctx = await b.newContext({ viewport: { width: 412, height: 880 }, extraHTTPHeaders: XFF, geolocation: { latitude: -35.2809, longitude: 149.13, accuracy: 15 }, permissions: ["geolocation"] });   // 3.395.0: 📍
    const p = await ctx.newPage();
    const errs = []; p.on("pageerror", (e) => errs.push(e.message));
    const dialogs = []; let answer = false;
    p.on("dialog", (d) => { dialogs.push(d.message()); (answer ? d.accept() : d.dismiss()).catch(() => {}); });
    await p.route("http://localhost/**", (rt) => {
      const u = new URL(rt.request().url()), f = path.join(WWW, decodeURIComponent(u.pathname === "/" ? "/index.html" : u.pathname));
      if (!f.startsWith(WWW) || !fs.existsSync(f)) return rt.fulfill({ status: 404, body: "" });
      rt.fulfill({ status: 200, contentType: TYPES[path.extname(f)] || "application/octet-stream", body: fs.readFileSync(f) });
    });
    await p.route((u) => u.host === host, (rt) => rt.continue({ url: rt.request().url().replace("//" + host, "//" + new URL(URL_).host) }));
    // the stand-ins (registered after the reroute, so they answer first)
    const J = (rt, o) => rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(o) });
    let talkSlow = true, speakMode = "none";
    const calls = { speak: 0, design: [], send: [], draft: [], flags: [] };
    await p.route((u) => u.pathname === "/api/quick/talk", async (rt) => { calls.talk = JSON.parse(rt.request().postData() || "{}"); if (talkSlow) await new Promise((r) => setTimeout(r, 1200));
      J(rt, { ok: true, name: NAME, reply: "Your GitHub token runs out Thursday - want me to book a slot to renew it?", llm: "x.gguf", suggestions: [{ title: "UI389 Renew GitHub token", when: "tomorrow 10am", minutes: 30, start: D1 + "T10:00", end: D1 + "T10:30", allDay: false, said: "x" }], replies: [], sources: [{ n: 1, title: "GitHub token expiry", url: "https://docs.github.example/tokens" }], maps: [{ label: "City Interchange by bus / light rail", url: "https://www.google.com/maps/dir/?api=1&destination=City%20Interchange&travelmode=transit", summary: "31 mins" }] }); });   // 3.393.0: 🌐  3.395.0: 🗺
    await p.route((u) => u.pathname === "/api/characters/speak", (rt) => { calls.speak++; if (speakMode === "none") return rt.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ error: `${NAME} has no voice yet` }) }); J(rt, { name: "UI389_says.wav", how: "picked" }); });
    await p.route((u) => /^\/api\/characters\/voice\/.+\/design$/.test(u.pathname), (rt) => { calls.design.push(JSON.parse(rt.request().postData() || "{}")); J(rt, { ok: true, name: NAME, how: "picked", voice: NAME }); });
    await p.route((u) => u.pathname === "/api/mail/accounts", (rt) => J(rt, { accounts: [{ id: "work", name: "College", email: "tim@college.edu.au" }] }));
    await p.route((u) => u.pathname === "/api/mail/work/list", (rt) => J(rt, { msgs: [
      { uid: 11, from: { name: "Doe, Ann", address: "ann@uni.edu.au" }, subject: "Visa letter for Li Wei", date: new Date().toISOString(), seen: false, ai: { level: 3 }, snippet: "Could you confirm enrolment by Friday?" },
      { uid: 12, from: { name: "HR", address: "hr@college.edu.au" }, subject: "Leave request", date: new Date(Date.now() - 86400000 * 3).toISOString(), seen: true, snippet: "Annual leave 2-6 Jan" }] }));
    await p.route((u) => u.pathname === "/api/mail/work/sync", (rt) => J(rt, { ok: true }));
    await p.route((u) => u.pathname === "/api/mail/work/message", (rt) => new URL(rt.request().url()).searchParams.get("uid") === "12"
      ? J(rt, { uid: 12, from: [{ name: "HR", address: "hr@college.edu.au" }], subject: "Leave request", date: new Date().toISOString(), text: "Annual leave 2-6 Jan?", messageId: "<hr@college>" })
      : J(rt, { uid: 11, from: [{ name: "Doe, Ann", address: "ann@uni.edu.au" }], subject: "Visa letter for Li Wei", date: new Date().toISOString(), text: "Hi Tim,\nCould you confirm Li Wei's enrolment by Friday?\nAnn", messageId: "<abc@uni>" }));
    await p.route((u) => u.pathname === "/api/mail/work/flags", (rt) => { calls.flags.push(JSON.parse(rt.request().postData() || "{}")); J(rt, { ok: true }); });
    await p.route((u) => u.pathname === "/api/mail/work/ai/reply", (rt) => J(rt, { body: "Hi Ann,\n\nYes - the letter goes out Thursday.\n\nTim" }));
    await p.route((u) => u.pathname === "/api/mail/work/send", (rt) => { calls.send.push(JSON.parse(rt.request().postData() || "{}")); J(rt, { ok: true }); });
    await p.route((u) => u.pathname === "/api/mail/work/draft", (rt) => { calls.draft.push(JSON.parse(rt.request().postData() || "{}")); J(rt, { ok: true }); });
    await p.addInitScript(() => { window.__said = []; window.__played = [];
      try { if (window.speechSynthesis) window.speechSynthesis.speak = (u) => { window.__said.push(u.text); setTimeout(() => { try { u.onend && u.onend(); } catch (e) { /* */ } }, 10); }; } catch (e) { /* */ }
      HTMLMediaElement.prototype.play = function () { window.__played.push(this.src); return Promise.resolve(); }; });
    await p.goto("http://localhost/index.html");
    await p.waitForFunction(() => window.BG && !document.getElementById("v-connect").hidden, null, { timeout: 10000 });
    await p.fill("#devName", "Test phone"); await p.fill("#linkIn", L.url); await p.click("#pairBtn");
    await p.waitForFunction(() => !document.getElementById("v-create").hidden && /●/.test(document.getElementById("conn").textContent), null, { timeout: 20000 });
    // 🗂 the tab
    await p.click('#tabs button[data-v="sam"]');
    await p.waitForFunction(() => !document.getElementById("v-sam").hidden && /🗂 Sam$/.test(document.getElementById("samWho").textContent), null, { timeout: 10000 }).catch(async (e) => { console.log("DBG", JSON.stringify(await p.evaluate(() => ({ sam: !document.getElementById("v-sam").hidden, who: document.getElementById("samWho").textContent, msg: document.getElementById("samMsg").textContent, conn: document.getElementById("conn").textContent, st: window.BGSam && BGSam.state().name })))); throw e; });
    const t0 = await p.evaluate(() => ({ tabs: [...document.querySelectorAll("#tabs button")].map((x) => x.dataset.v), seg: [...document.querySelectorAll("#samSeg button")].map((x) => x.textContent.trim()), who: document.getElementById("samWho").textContent, ph: document.getElementById("samText").placeholder }));
    check("🗂 Sam is a tab of its own (after 🎙 Talk); 💬 her / 📅 Calendar / ✉ Mail; the name she goes by at the top", t0.tabs.join() === "create,queue,gallery,talk,sam,map,settings" /* 3.400.0 + 🗺 Map */ && t0.seg.length === 4 /* 3.391.0 + 🧺 List */ && /📅 Calendar/.test(t0.seg[1]) && /✉ Mail/.test(t0.seg[2]) && /🧺 List/.test(t0.seg[3]) && t0.who === "🗂 Sam" && t0.ph === "Message Sam…", t0);
    // 💬 talk
    await p.fill("#samText", "anything I should sort this week?"); await p.click("#samSend");
    await p.waitForSelector("#samLog .t.typing .dots", { timeout: 4000 });
    const typing = await p.evaluate(() => document.querySelector("#samLog .t.typing .words").textContent);
    check("➤ sends it: my message, then \"Sam is typing\" with dots", /^Sam is typing/.test(typing), typing);
    await p.waitForFunction(() => /GitHub token runs out/.test(document.getElementById("samLog").textContent), null, { timeout: 8000 });
    await p.waitForFunction(() => /phone's voice reads it/.test(document.getElementById("samMsg").textContent), null, { timeout: 6000 }).catch(() => {});
    const a1 = await p.evaluate(() => ({ cards: [...document.querySelectorAll("#samLog .samcard")].map((c) => c.textContent), msg: document.getElementById("samMsg").textContent, said: window.__said.slice() }));
    const src = await p.evaluate(() => { const b = document.querySelector("#samLog .samsrc .src"); if (!b) return null; const was = window.open; let u = ""; window.open = (x) => { u = x; return null; }; b.click(); window.open = was; return { t: document.querySelector("#samLog .samsrc").textContent, u }; });
    check("3.393.0: 🌐 her source under her answer - a tap opens it in the phone's browser", src && /🌐 \[1\] GitHub token expiry/.test(src.t) && src.u === "https://docs.github.example/tokens", src);
    const mp = await p.evaluate(() => { const b = document.querySelector("#samLog .sammaps .btn"); if (!b) return null; const was = window.open; let u = ""; window.open = (x) => { u = x; return null; }; b.click(); window.open = was; return { t: b.textContent, u, loc: document.getElementById("samLoc").classList.contains("on") }; });
    check("3.395.0: 📍 on - the phone's position went with the question (lat / lng / accuracy); her 🗺 route button opens Google Maps",
      calls.talk && calls.talk.loc && Math.abs(calls.talk.loc.lat + 35.2809) < 1e-6 && Math.abs(calls.talk.loc.lng - 149.13) < 1e-6 && calls.talk.loc.acc === 15 && mp && mp.loc && mp.t === "🗺 City Interchange by bus / light rail" && /maps\/dir\/\?api=1&destination=City%20Interchange/.test(mp.u), { body: calls.talk, mp });
    check("her answer comes in with her 📅 card (✓ Agree / ✗ Not now)", a1.cards.length === 1 && /UI389 Renew GitHub token/.test(a1.cards[0]) && /✓ Agree/.test(a1.cards[0]) && /✗ Not now/.test(a1.cards[0]), a1.cards);
    check("🔊 no voice for her on the PC: the phone's voice reads her answer, and she says why once", calls.speak === 1 && /phone's voice reads it/.test(a1.msg) && a1.said.some((t) => /GitHub token runs out/.test(t)), { speak: calls.speak, msg: a1.msg, said: a1.said });
    // ✓ Agree - the REAL decide
    speakMode = "file";
    await p.dblclick("#samLog .samcard .btn.go");                    // 3.527.0: two quick taps = one event
    await p.waitForFunction(() => /✓ in your calendar/.test(document.getElementById("samLog").textContent), null, { timeout: 8000 });
    await p.waitForTimeout(600);
    const a2 = await p.evaluate(() => ({ last: [...document.querySelectorAll("#samLog .t.pc .words")].pop().textContent, played: window.__played.slice() }));
    const evs = (await (await fetch(`${URL_}/api/calendar/events?from=${D1}&to=${D1}T23:59&cals=personal`)).json()).events.filter((e) => /^UI389/.test(e.title));
    evs.forEach((e) => made.push(e.uid));
    const hist = (await (await fetch(`${URL_}/api/quick/history?ctx=${encodeURIComponent("char:" + NAME)}`)).json()).messages.slice(-1)[0];
    check("✓ Agree: the event is in My calendar (tomorrow 10:00 - 10:30)", evs.length === 1 && evs[0].start === D1 + "T10:00" && evs[0].end === D1 + "T10:30", evs);
    check("…she says so in her own words (\"…tomorrow at 10:00 am\") - in the chat AND in the PC's quick-prompt talk (one conversation)",
      /"UI389 Renew GitHub token"/.test(a2.last) && /tomorrow at 10:00 am/.test(a2.last) && !/^\(Tim/.test(a2.last) && hist && hist.role === "assistant" && hist.text === a2.last, { last: a2.last, hist });
    check("…and with a voice on the PC she says it in her voice: /passets/sound/<file>?bgk=<the key>", a2.played.some((u) => /\/passets\/sound\/UI389_says\.wav\?bgk=.+/.test(u)), a2.played);
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + "/app389-chat.png" });
    // 3.527.0: her cards kept with her words are there when the chat opens again - an event moved (its own card), and ✎ Another time in words
    const keptMsgs = [{ role: "assistant", text: "Later then?", changes: [{ id: "ui389c", act: "move", uid: evs[0].uid, occ: evs[0].occ, cal: "personal", title: evs[0].title, was: "tomorrow, 10:00 am", start: D1 + "T11:00", end: D1 + "T11:30", said: "tomorrow, 11:00 am" }], cards: [{ id: "ui389d", title: "UI389 Walk", minutes: 20, start: D1 + "T07:00", end: D1 + "T07:20", said: "x", remind: 15, clash: "Gym, 7:00 am" }] }];
    const HU = (u) => u.pathname === "/api/quick/history"; await p.route(HU, (rt) => J(rt, { messages: keptMsgs })); await p.evaluate(() => BGSam.part("chat")); await p.waitForTimeout(600);
    const kt = await p.evaluate(() => document.getElementById("samLog").textContent);
    await p.locator("#samLog .samcard", { hasText: "Walk" }).getByText("✎ Another time").click(); await p.fill("#samLog .samwhen", "tomorrow at 6pm"); await p.waitForTimeout(900); await p.getByText("✓ That time").click(); await p.waitForTimeout(700);
    await p.getByText("✓ Move it").click(); await p.waitForTimeout(700); await p.unroute(HU);
    const ev2 = (await (await fetch(`${URL_}/api/calendar/events?from=${D1}&to=${D1}T23:59&cals=personal`)).json()).events.filter((e) => /^UI389/.test(e.title)); ev2.forEach((e) => { if (!made.includes(e.uid)) made.push(e.uid); });
    check("her kept cards on the phone: ✓ Move it moves the event itself; ✎ Another time in words; the clash is said", /same time as Gym/.test(kt) && ev2.length === 2 && ev2.some((e) => e.uid === evs[0].uid && e.start === D1 + "T11:00") && ev2.some((e) => /Walk/.test(e.title) && e.start === D1 + "T18:00" && e.end === D1 + "T18:20" && e.remind[0] === 15), ev2.map((e) => [e.title, e.start, e.remind]));
    await fetch(URL_ + "/api/calendar/event/move", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: evs[0].uid, start: D1 + "T10:00", end: D1 + "T10:30" }) }); await fetch(URL_ + "/api/calendar/event/delete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cal: "personal", uid: ev2.find((e) => /Walk/.test(e.title)).uid }) });
    // ⚙ her voice
    await p.click("#samVoiceSet"); await p.waitForTimeout(500);
    await p.fill("#samVoiceDesc", "female, middle-aged, moderate pitch, australian accent"); await p.click("#samVoiceSave");
    await p.waitForFunction(() => /Saved/.test(document.getElementById("samVoiceNow").textContent), null, { timeout: 5000 });
    check("⚙ describe her voice -> POST …/voice/UI389 Sam/design {instruct}", calls.design.length === 1 && calls.design[0].instruct === "female, middle-aged, moderate pitch, australian accent", calls.design);
    // 📅 the calendar
    await p.click('#samSeg button[data-p="cal"]');
    await p.waitForFunction(() => /Tomorrow ·/.test(document.getElementById("samCalList").textContent), null, { timeout: 8000 });
    const c1 = await p.evaluate(() => ({ days: [...document.querySelectorAll("#samCalList .samday")].map((x) => x.textContent), evs: [...document.querySelectorAll("#samCalList .samev")].map((x) => x.textContent) }));
    check("📅 the next two weeks by day: Tomorrow · … with \"10:00 am UI389 Renew GitHub token\"", c1.days.some((d) => /^Tomorrow · /.test(d)) && c1.evs.some((t) => /10:00 am/.test(t) && /UI389 Renew GitHub token/.test(t)), c1);
    await p.click("#samCalNew"); await p.fill("#samNewTitle", "UI389 Dentist"); await p.fill("#samNewWhen", "tomorrow at 3pm");
    await p.waitForFunction(() => !document.getElementById("samNewSave").disabled, null, { timeout: 5000 });
    const said = await p.evaluate(() => document.getElementById("samNewSaid").textContent);
    await p.click("#samNewSave");
    await p.waitForFunction(() => /UI389 Dentist/.test(document.getElementById("samCalList").textContent), null, { timeout: 8000 });
    const dent = (await (await fetch(`${URL_}/api/calendar/events?from=${D1}&to=${D1}T23:59&cals=personal`)).json()).events.find((e) => e.title === "UI389 Dentist");
    if (dent) made.push(dent.uid);
    check("＋ New: what + when in words (said back: \"" + said + "\") -> 📅 Add it -> in My calendar at 3 pm and in the list", /^→ /.test(said) && dent && dent.start === D1 + "T15:00", { said, dent });
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + "/app389-calendar.png" });
    const row = p.locator("#samCalList .samev", { hasText: "UI389 Dentist" });
    await row.click(); answer = false; await row.locator(".btn.danger").click(); await p.waitForTimeout(400);
    const kept = (await (await fetch(`${URL_}/api/calendar/events?from=${D1}&to=${D1}T23:59&cals=personal`)).json()).events.some((e) => e.title === "UI389 Dentist");
    answer = true; await row.locator(".btn.danger").click();
    await p.waitForFunction(() => !/UI389 Dentist/.test(document.getElementById("samCalList").textContent), null, { timeout: 8000 });
    const gone = !(await (await fetch(`${URL_}/api/calendar/events?from=${D1}&to=${D1}T23:59&cals=personal`)).json()).events.some((e) => e.title === "UI389 Dentist");
    check("a tap ▸ ✕ Delete asks first (No keeps it), Yes deletes it", kept && gone && dialogs.some((d) => /^Delete "UI389 Dentist"\?$/.test(d)), { kept, gone, dialogs });
    // ✉ mail
    await p.click('#samSeg button[data-p="mail"]');
    await p.waitForFunction(() => document.querySelectorAll("#samMailList .sammail").length === 2, null, { timeout: 8000 });
    const m1 = await p.evaluate(() => [...document.querySelectorAll("#samMailList .sammail")].map((x) => ({ t: x.textContent, unread: x.classList.contains("unread") })));
    check("✉ the inbox, newest first: ⚑ Doe, Ann (unread, bold) \"Visa letter for Li Wei\", then HR", /⚑ Doe, Ann/.test(m1[0].t) && /Visa letter for Li Wei/.test(m1[0].t) && m1[0].unread && /Leave request/.test(m1[1].t) && !m1[1].unread, m1);
    await p.locator("#samMailList .sammail").first().click();
    await p.waitForFunction(() => /confirm Li Wei's enrolment/.test(document.getElementById("samMailList").textContent), null, { timeout: 6000 });
    const r1 = await p.evaluate(() => ({ unread: document.querySelector("#samMailList .sammail").classList.contains("unread") }));
    check("a tap reads it - and marks it read (on the PC too)", !r1.unread && calls.flags.length === 1 && calls.flags[0].seen === true && calls.flags[0].uid === 11, { r1, flags: calls.flags });
    await p.locator("#samMailList .mread .btn.go").click();
    await p.waitForSelector("#samMailList .samcomp textarea", { timeout: 6000 });
    const comp = await p.evaluate(() => { const c = document.querySelector("#samMailList .samcomp"), i = c.querySelectorAll("input"); return { to: i[0].value, subject: i[1].value, text: c.querySelector("textarea").value }; });
    check("✍ Draft a reply: the box with the AI's words, To = the bare address (the comma in \"Doe, Ann\" is harmless), Re: subject", comp.to === "ann@uni.edu.au" && comp.subject === "Re: Visa letter for Li Wei" && /goes out Thursday/.test(comp.text), comp);
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + "/app389-mail.png" });
    answer = false; dialogs.length = 0;
    await p.locator("#samMailList .samcomp .btn.go").click(); await p.waitForTimeout(300);
    const s0 = calls.send.length;
    answer = true;
    await p.locator("#samMailList .samcomp .btn.go").click();
    await p.waitForFunction(() => /📤 sent/.test(document.getElementById("samMailList").textContent), null, { timeout: 6000 });
    check("📤 Send asks \"Send this to ann@uni.edu.au?\" - No sends nothing; Yes sends it (with In-Reply-To)", s0 === 0 && dialogs[0] === "Send this to ann@uni.edu.au?" && calls.send.length === 1 && calls.send[0].to === "ann@uni.edu.au" && calls.send[0].inReplyTo === "<abc@uni>" && /goes out Thursday/.test(calls.send[0].text), { dialogs, send: calls.send });
    // 💾 Drafts on the second one
    await p.locator("#samMailList .sammail").nth(1).click();
    await p.waitForSelector("#samMailList .sammail >> nth=1 >> .mread .row", { timeout: 6000 });
    await p.locator("#samMailList .sammail").nth(1).locator(".mread .row .btn").nth(1).click();
    await p.locator("#samMailList .sammail").nth(1).locator(".samcomp textarea").fill("Approved - enjoy the break.");
    await p.locator("#samMailList .sammail").nth(1).locator(".samcomp .btn").first().click();
    await p.waitForFunction(() => /💾 in your Drafts/.test(document.getElementById("samMailList").textContent), null, { timeout: 6000 });
    check("✏ Write one ▸ 💾 Save to Drafts: my words, to the sender, Re: - nothing sent", calls.draft.length === 1 && calls.draft[0].text === "Approved - enjoy the break." && calls.draft[0].subject === "Re: Leave request" && calls.draft[0].to === "hr@college.edu.au" && calls.send.length === 1, calls.draft);
    check("no page errors", errs.length === 0, errs);
    await ctx.close();
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); }
  finally {
    for (const uid of made) await post("/api/calendar/event/delete", { cal: "personal", uid }).catch(() => {});
    await fetch(URL_ + "/api/characters/" + encodeURIComponent(NAME), { method: "DELETE" }).catch(() => {});
    await post("/api/quick/clear", { ctx: "char:" + NAME }).catch(() => {});
    await post("/api/remote/revoke", {});
    await post("/api/remote/enable", { on: !!was.enabled });
    await post("/api/remote/e2e-bound", { host: was.bound || "127.0.0.1" });
    await b.close();
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
