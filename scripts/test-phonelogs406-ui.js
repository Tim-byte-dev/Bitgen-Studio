#!/usr/bin/env node
/* bitGen Studio 3.406.0 against the RUNNING app (+ a real browser): 💬 TEXTS + 📞 CALLS in the 📱 Phone docker, clicked through. The texts
 * and calls are sent the way the bitGen app sends them (POST /api/phone/app/logs from this computer - the app's own part is
 * www/lib/logsync.js, tested in test-phonelogs406). It will not run on a PC that already keeps real texts (it ends with 🗑). */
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
const api = async (u, body, method) => (await fetch(URL_ + u.replace(/^\//, ""), body === undefined ? { method: method || "GET" } : { method: method || "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const st0 = await api("/api/phone/logs");
  if (st0.state && (st0.state.sms || st0.state.calls)) { console.log("SKIP: this PC keeps texts / calls from a phone - the test would forget them"); console.log("\nRESULT: 0 passed, 0 failed"); process.exit(0); }
  const now = Date.now(), H = 3600e3;
  const sent = await api("/api/phone/app/logs", {
    sms: [{ id: "u1", addr: "+61 412 345 678", name: "UI406 Lili", body: "dinner at 7?", at: now - 3 * H, box: "in", read: true },
      { id: "u2", addr: "0412345678", name: "", body: "yes, see you", at: now - 2 * H, box: "out", read: true },
      { id: "u3", addr: "0412 345 678", name: "UI406 Lili", body: "bring bread please", at: now - H, box: "in", read: false },
      { id: "u4", addr: "UI406Bank", name: "", body: "Your statement is ready", at: now - 30 * H, box: "in", read: true }],
    calls: [{ id: "k1", num: "0412345678", name: "UI406 Lili", at: now - 5 * H, dur: 125, kind: "in" }, { id: "k2", num: "0299998888", name: "", at: now - H, dur: 0, kind: "missed" }] });
  check("the app's POST /api/phone/app/logs: 4 texts + 2 calls kept on the PC", sent.ok && sent.total.sms === 4 && sent.total.calls === 2, sent);
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1500, height: 1000 } });
  await p.addInitScript(() => { try { localStorage.setItem("h3.menudock.items", "[]"); } catch (e) { /* */ } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PhoneLogs && document.getElementById("tPhone"), null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await p.locator("#tPhone").click();
    await p.waitForSelector('#phDock .phtabs [data-pltab="texts"]', { state: "visible", timeout: 10000 });
    check("📱 Phone: tabs 📍 Where (open) · 💬 Texts · 📞 Calls", await ev(() => [...document.querySelectorAll("#phDock .phtabs [data-pltab]")].map((x) => x.textContent + (x.classList.contains("on") ? "*" : "")).join("|")) === "📍 Where*|💬 Texts|📞 Calls");
    await p.locator('#phDock [data-pltab="texts"]').click();
    await p.waitForSelector("#phLogs .plrow", { timeout: 6000 });
    const t = await ev(() => ({ rows: [...document.querySelectorAll("#phLogs .plrow")].map((r) => r.textContent), map: getComputedStyle(document.getElementById("phMap")).display, note: document.getElementById("plNote").textContent }));
    check("💬 Texts: one row per person (Lili's three numbers are one), newest first, her unread count + her last text; the map hidden",
      t.rows.length === 2 && /UI406 Lili1bring bread please/.test(t.rows[0]) && /UI406Bank/.test(t.rows[1]) && t.map === "none" && /4 texts, 2 calls/.test(t.note), t);
    await p.locator("#phLogs .plrow").first().click();
    await p.waitForSelector("#phLogs .plmsg", { timeout: 6000 });
    const th = await ev(() => ({ who: document.getElementById("plWho").textContent, msgs: [...document.querySelectorAll("#phLogs .plmsg")].map((m) => (m.classList.contains("out") ? "> " : "< ") + m.firstChild.textContent) }));
    check("…a click: her conversation, oldest first, yours on the right", th.who === "UI406 Lili" && th.msgs.join("|") === "< dinner at 7?|> yes, see you|< bring bread please", th);
    await p.locator("#plBack").click(); await p.waitForTimeout(200);
    await p.locator("#plQ").fill("statement"); await p.waitForTimeout(700);
    check("🔎 a word inside a text finds its conversation", (await ev(() => [...document.querySelectorAll("#phLogs .plrow")].map((r) => r.textContent))).join().includes("UI406Bank") && (await ev(() => document.querySelectorAll("#phLogs .plrow").length)) === 1);
    await p.locator("#plQ").fill(""); await p.waitForTimeout(700);
    await p.locator('#phDock [data-pltab="calls"]').click(); await p.waitForTimeout(500);
    const c = await ev(() => [...document.querySelectorAll("#phLogs .plcall")].map((r) => r.className.replace("plrow plcall ", "") + ":" + r.textContent));
    check("📞 Calls: newest first - the missed one, then Lili's (2 min 5 s)", c.length === 2 && /^missed:✗ 0299998888/.test(c[0]) && /^in:↙ UI406 Lili.*2 min 5 s/.test(c[1]), c);
    await p.selectOption("#plKind", "missed"); await p.waitForTimeout(200);
    check("…▾ Missed: only the missed one", (await ev(() => document.querySelectorAll("#phLogs .plcall").length)) === 1);
    await p.locator("#plForget").click(); await p.waitForSelector("#notedlg[open]", { timeout: 4000 });
    await p.locator("#note_ok").click(); await p.waitForTimeout(700);
    const st = await api("/api/phone/logs");
    check("🗑 (asked first, OK): forgotten on the PC", st.state.sms === 0 && st.state.calls === 0 && /forgotten/.test(await ev(() => document.getElementById("plNote").textContent)), st.state);
    await p.locator('#phDock [data-pltab="where"]').click(); await p.waitForTimeout(300);
    check("📍 Where: the map is back", await ev(() => getComputedStyle(document.getElementById("phMap")).display !== "none" && document.getElementById("phLogs").hidden));
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  try { await api("/api/phone/logs", undefined, "DELETE"); } catch (e) { /* fine */ }
  await b.close().catch(() => {});
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
