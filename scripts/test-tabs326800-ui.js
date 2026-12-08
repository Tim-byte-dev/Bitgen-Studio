#!/usr/bin/env node
/* bitGen Studio 3.268.0 in a REAL browser: the 📝 sketch TABS in the 💻 Code docker (cdarduino.js) - the server's Arduino side faked
 * with page.route (its ask = the real lib/arduino.js askOf): two sketches open at once (each one's name before its tabs), ● changed,
 * ✓ Verify works on the shown tab's sketch, ✕ / the last tab of a changed sketch asks, ＋ a new file, 🗑 a file out, ⬆ Upload asks while
 * secrets.h still says "your-network", filled + 💾 = the ✎ gone, Ctrl+Tab, the tabs back after a reload, a new sketch shown on its
 * secrets.h. Screenshot /tmp/tabs3268.png */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
const A = require("../lib/arduino");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const SECRETS = '#define WIFI_SSID "your-network"\n#define WIFI_PASS "your-password"\n';
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  const disk = { Alpha: [{ name: "Alpha.ino", text: "void setup() {}\nvoid loop() {}\n" }, { name: "pins.h", text: "#define LED 2\n" }],
                 Beta: [{ name: "Beta.ino", text: '#include "secrets.h"\nvoid setup() {}\nvoid loop() {}\n' }, { name: "secrets.h", text: SECRETS }] };
  const withAsk = (fl) => fl.map((f) => { const a = A.askOf(f.name, f.text); return a ? Object.assign({ ask: a }, f) : Object.assign({}, f); });
  const calls = { saves: [], removes: [], compiles: [], uploads: [] }; let job = null;
  await p.route("**/api/arduino/status", (r) => r.fulfill({ json: { cli: "C:/x/arduino-cli.exe", version: "arduino-cli  Version: 1.5.1", cores: [{ id: "esp32:esp32", version: "3.1.0" }], known: [], dir: "E:/tools/sketches", job } }));
  await p.route("**/api/arduino/sketches", (r) => {
    if (r.request().method() === "POST") { const q = JSON.parse(r.request().postData()); disk[q.name] = [{ name: q.name + ".ino", text: '#include "secrets.h"\n' }, { name: "secrets.h", text: SECRETS }]; return r.fulfill({ json: { name: q.name, files: withAsk(disk[q.name]) } }); }
    r.fulfill({ json: { dir: "E:/tools/sketches", sketches: Object.keys(disk).map((n) => ({ name: n, changed: 1 })), templates: [{ id: "blank", name: "Blank" }, { id: "wifi", name: "Wi-Fi thing" }] } });
  });
  await p.route("**/api/arduino/sketch/remove", (r) => { const q = JSON.parse(r.request().postData()); calls.removes.push(q); disk[q.name] = disk[q.name].filter((f) => f.name !== q.file); r.fulfill({ json: { name: q.name, removed: q.file } }); });
  await p.route(/\/api\/arduino\/sketch(\?|$)/, (r) => {
    if (r.request().method() === "POST") { const q = JSON.parse(r.request().postData()); calls.saves.push(q); disk[q.name] = q.files; const asks = {}; q.files.forEach((f) => { asks[f.name] = A.askOf(f.name, f.text); }); return r.fulfill({ json: { name: q.name, saved: q.files.map((f) => f.name), asks } }); }
    const n = new URL(r.request().url()).searchParams.get("name"); if (!disk[n]) return r.fulfill({ status: 404, json: { error: "no sketch called " + n } });
    r.fulfill({ json: { name: n, dir: "E:/tools/sketches/" + n, files: withAsk(disk[n]) } });
  });
  await p.route("**/api/arduino/compile", (r) => { const q = JSON.parse(r.request().postData()); calls.compiles.push(q); job = { id: 1, kind: "✓", state: "done", lines: ["ok"], result: { ok: true, problems: [], secs: 2, size: { flash: 1000, flashMax: 3145728 } } }; r.fulfill({ json: job }); });
  await p.route("**/api/arduino/upload", (r) => { const q = JSON.parse(r.request().postData()); calls.uploads.push(q); job = { id: 2, kind: "⬆", state: "done", lines: ["ok"], result: { ok: true, uploaded: true, stage: "done", port: q.port, uploadSecs: 3, problems: [] } }; r.fulfill({ json: job }); });
  await p.route("**/api/arduino/job", (r) => r.fulfill({ json: job || {} }));
  const tabs = () => ev(() => ({ tabs: [...document.querySelectorAll("#cdaTabs button")].map((x) => x.textContent), on: (document.querySelector("#cdaTabs .cdtabw.on button") || {}).textContent, dirty: [...document.querySelectorAll("#cdaTabs .cdtabw.dirty button")].map((x) => x.textContent), ask: [...document.querySelectorAll("#cdaTabs .cdtabw.ask button")].map((x) => x.textContent), sk: [...document.querySelectorAll("#cdaTabs .cdtsk")].map((x) => x.textContent), pick: document.getElementById("cdaPick").value, text: document.getElementById("cdaText").value, note: document.getElementById("cdaAsk").style.display === "none" ? "" : document.getElementById("cdaAsk").textContent, out: document.getElementById("cdaOut").textContent }));
  const clickTab = (name) => ev((n) => [...document.querySelectorAll("#cdaTabs button")].find((x) => x.textContent === n).click(), name);
  const closeOf = (name) => ev((n) => { const w = [...document.querySelectorAll("#cdaTabs .cdtabw")].find((x) => x.querySelector("button").textContent === n); w.querySelector(".cdtx").click(); }, name);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Arduino, null, { timeout: 60000 });
    await ev(() => { for (const k of ["h3.codedock.fqbn", "h3.codedock.sketch", "h3.codedock.target", "h3.codedock.mon", "h3.codedock.tabs"]) localStorage.removeItem(k); localStorage.setItem("h3.codedock.sketch", "Alpha"); localStorage.setItem("h3.codedock.board", JSON.stringify({ port: "COM5", name: "ESP32-S3", fqbn: "esp32:esp32:esp32s3" })); localStorage.setItem("h3.codedock.target", "other"); localStorage.setItem("h3.codedock.fqbn", "esp32:esp32:esp32s3"); });
    await p.reload({ waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Arduino, null, { timeout: 60000 });
    await ev(() => { const d = document.getElementById("codedock"); if (d.classList.contains("dockgone")) toggleDockGone("codedock"); if (d.classList.contains("collapsed")) toggleCollapse("codedock"); d.style.height = "700px"; d.scrollIntoView(); });
    await ev(() => document.getElementById("cdSketchBtn").click()); await p.waitForTimeout(1500);
    const t0 = await tabs();
    check("📝 opens Alpha: its 2 files as tabs in their own row (Alpha.ino shown), no sketch names (one sketch), no ✎", t0.tabs.join() === "Alpha.ino,pins.h" && t0.on === "Alpha.ino" && !t0.sk.length && !t0.ask.length && /void setup/.test(t0.text), t0);
    await ev(() => { const s = document.getElementById("cdaPick"); s.value = "Beta"; s.dispatchEvent(new Event("change")); }); await p.waitForTimeout(800);
    const t1 = await tabs();
    check("picking Beta opens it BESIDE Alpha: 4 tabs, each sketch's name before its tabs, Beta.ino shown; secrets.h marked ✎ (WIFI_SSID / WIFI_PASS) and said",
      t1.tabs.join() === "Alpha.ino,pins.h,Beta.ino,secrets.h" && t1.sk.join() === "Alpha,Beta" && t1.on === "Beta.ino" && t1.pick === "Beta" && t1.ask.join() === "secrets.h" && /secrets\.h: fill in WIFI_SSID, WIFI_PASS/.test(t1.out), t1);
    await clickTab("pins.h"); await ev(() => { const ta = document.getElementById("cdaText"); ta.value = "#define LED 21\n"; ta.dispatchEvent(new Event("input")); }); await p.waitForTimeout(200);
    const t2 = await tabs();
    check("typing in pins.h: its tab ● changed (only it), the picker follows the tab (Alpha)", t2.on === "pins.h" && t2.dirty.join() === "pins.h" && t2.pick === "Alpha", t2);
    await clickTab("Beta.ino"); await ev(() => document.getElementById("cdaVerify").click()); await p.waitForTimeout(2200);
    check("✓ Verify on Beta's tab compiles Beta (not Alpha) - Alpha stays ● unsaved", calls.compiles.length === 1 && calls.compiles[0].name === "Beta" && !calls.saves.some((s) => s.name === "Alpha") && (await tabs()).dirty.join() === "pins.h", calls);
    await ev(() => { window.__q = []; window.appConfirm = (q) => { window.__q.push(q); return Promise.resolve(window.__ans); }; window.__ans = false; });
    await closeOf("pins.h"); await p.waitForTimeout(200);
    const t3 = await tabs(); await clickTab("Alpha.ino");
    const m3 = await ev(() => ({ shown: document.getElementById("cdaMore").style.display !== "none", opts: [...document.getElementById("cdaMore").options].map((o) => o.value).filter(Boolean) }));
    check("✕ on pins.h (Alpha still has a tab): closed without asking; on Alpha's tab 📄 offers it back", t3.tabs.join() === "Alpha.ino,Beta.ino,secrets.h" && (await ev(() => window.__q.length)) === 0 && m3.shown && m3.opts.join() === "pins.h", { t3, m3 });
    await closeOf("Alpha.ino"); await p.waitForTimeout(300);
    const t4 = await tabs(), q4 = await ev(() => window.__q.slice());
    check("✕ on Alpha's last tab with a change not saved: asked - No keeps it open", q4.length === 1 && /Alpha has changes that are not saved/.test(q4[0]) && t4.tabs.includes("Alpha.ino"), { t4, q4 });
    await ev(() => { window.__ans = true; }); await closeOf("Alpha.ino"); await p.waitForTimeout(300);
    const t5 = await tabs(), st5 = await ev(() => H3Arduino.state().sketches);
    check("…Yes: Alpha closed (its sketch let go), Beta's two tabs left, no sketch names now", t5.tabs.join() === "Beta.ino,secrets.h" && st5.join() === "Beta" && !t5.sk.length, { t5, st5 });
    await ev(() => { window.askText = () => Promise.resolve("notes.h"); }); await ev(() => document.getElementById("cdaAddFile").click()); await p.waitForTimeout(600);
    const t6 = await tabs(), s6 = calls.saves[calls.saves.length - 1];
    check("＋ notes.h: a new tab shown (#pragma once), saved into Beta at once", t6.on === "notes.h" && t6.tabs.join() === "Beta.ino,secrets.h,notes.h" && /^#pragma once/.test(t6.text) && s6 && s6.name === "Beta" && s6.files.some((f) => f.name === "notes.h"), { t6, s6 });
    await ev(() => document.getElementById("cdaDelFile").click()); await p.waitForTimeout(600);
    const t7 = await tabs();
    check("🗑 notes.h: asked, removed from Beta on the server, its tab gone", calls.removes.length === 1 && calls.removes[0].name === "Beta" && calls.removes[0].file === "notes.h" && t7.tabs.join() === "Beta.ino,secrets.h", { t7, r: calls.removes });
    await clickTab("Beta.ino"); const del = await ev(() => document.getElementById("cdaDelFile").disabled);
    check("🗑 is off on the sketch's own .ino", del === true, del);
    await ev(() => { window.__ans = false; window.__q = []; }); await ev(() => document.getElementById("cdaUpload").click()); await p.waitForTimeout(900);
    const t8 = await tabs(), q8 = await ev(() => window.__q.slice());
    check("⬆ Upload while secrets.h still says your-network: asked first - No = nothing uploaded, secrets.h shown with its ✎ note",
      calls.uploads.length === 0 && q8.length === 1 && /secrets\.h still needs your own values/.test(q8[0]) && t8.on === "secrets.h" && /needs your own values - fill in WIFI_SSID, WIFI_PASS/.test(t8.note), { t8, q8 });
    await ev(() => { const ta = document.getElementById("cdaText"); ta.value = '#define WIFI_SSID "Home"\n#define WIFI_PASS "hunter22"\n'; ta.dispatchEvent(new Event("input")); });
    await ev(() => document.getElementById("cdaSave").click()); await p.waitForTimeout(600);
    const t9 = await tabs();
    check("filled in + 💾: the ✎ mark and the note gone, nothing left to fill in", !t9.ask.length && !t9.note && !t9.dirty.length && /💾 saved/.test(t9.out) && !/still to fill/.test(t9.out), t9);
    await ev(() => document.getElementById("cdaUpload").click()); await p.waitForTimeout(2200);
    check("…⬆ Upload now goes straight ahead (Beta, COM5)", calls.uploads.length === 1 && calls.uploads[0].name === "Beta" && calls.uploads[0].port === "COM5", calls.uploads);
    await ev(() => { const s = document.getElementById("cdaPick"); s.value = "Alpha"; s.dispatchEvent(new Event("change")); }); await p.waitForTimeout(600);
    await ev(() => { const ta = document.getElementById("cdaText"); ta.focus(); ta.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", ctrlKey: true, bubbles: true })); }); await p.waitForTimeout(200);
    const ta1 = (await tabs()).on;
    await ev(() => { const ta = document.getElementById("cdaText"); ta.dispatchEvent(new KeyboardEvent("keydown", { key: "PageUp", ctrlKey: true, bubbles: true })); }); await p.waitForTimeout(200);
    const ta2 = (await tabs()).on;
    check("Ctrl+Tab = the next tab (Alpha.ino -> pins.h), Ctrl+PageUp = back", ta1 === "pins.h" && ta2 === "Alpha.ino", { ta1, ta2 });
    await clickTab("secrets.h");
    await p.reload({ waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Arduino, null, { timeout: 60000 });
    await ev(() => { const d = document.getElementById("codedock"); if (d.classList.contains("collapsed")) toggleCollapse("codedock"); d.style.height = "700px"; });
    await ev(() => document.getElementById("cdSketchBtn").click()); await p.waitForTimeout(1500);
    const t10 = await tabs();
    check("after a reload the same tabs come back (Beta's then Alpha's), secrets.h shown", t10.tabs.join() === "Beta.ino,secrets.h,Alpha.ino,pins.h" && t10.on === "secrets.h" && t10.sk.join() === "Beta,Alpha", t10);
    await ev(() => { let k = 0; window.askText = () => Promise.resolve(++k === 1 ? "Gamma" : "Wi-Fi thing"); }); await ev(() => document.getElementById("cdaNew").click()); await p.waitForTimeout(1500);
    const t11 = await tabs();
    check("＋ New Gamma (it has a secrets.h): its tabs added, shown on secrets.h first with the ✎ note, the message says what to fill in",
      t11.tabs.slice(-2).join() === "Gamma.ino,secrets.h" && t11.on === "secrets.h" && t11.pick === "Gamma" && /✎ secrets\.h: fill in WIFI_SSID, WIFI_PASS, then 💾/.test(t11.out) && /fill in WIFI_SSID/.test(t11.note), t11);
    await p.screenshot({ path: "/tmp/tabs3268.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await ev(() => { for (const k of ["h3.codedock.board", "h3.codedock.fqbn", "h3.codedock.sketch", "h3.codedock.target", "h3.codedock.tabs"]) localStorage.removeItem(k); }).catch(() => {}); await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
