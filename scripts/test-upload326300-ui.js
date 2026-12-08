#!/usr/bin/env node
/* bitGen Studio 3.263.0 in a REAL browser: ⬆ Upload + 🖥 the Serial Monitor in the 📝 sketch panel (cdarduino.js / cdmonitor.js) - the
 * server's serial + Arduino side faked with page.route: 🖥 shows the monitor (the 🔌 board's port, 115200), ▶ opens it, the lines
 * arrive (⏱ timestamps), 📈 plots temp / hum, send with CR+LF (Enter, ↑ recalls), ↺, ■; ⬆ Upload sends the S3 Lite's FQBN + the 🔌 port,
 * says uploaded; a failed upload's hint; "for" on the other port of the board = refused before uploading. Screenshot /tmp/upload3263.png */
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
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const PR = require("../lib/boardProfiles.js"), ID = "freenove-s3-lite", U = PR.fqbnFor(ID, "uart");
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1500, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  const COM7 = { path: "COM7", vid: "1a86", pid: "55d3", guess: { kind: "bridge", name: "WCH CH343 USB-serial" }, boards: [], profile: PR.matchPort(ID, "1a86", "55d3") };
  await p.route("**/api/boards", (r) => r.fulfill({ json: { ports: [COM7], tools: { serial: true, arduinoCli: true, esptool: "venvs/esptool" } } }));
  // the serial side: a little fake server
  const S = { open: false, port: "", baud: 115200, seq: 0, lines: [], paused: null, error: "" }, calls = [];
  const addLine = (text) => S.lines.push({ n: ++S.seq, t: Date.now(), text });
  const stOf = () => ({ open: S.open, port: S.port, baud: S.baud, seq: S.seq, error: S.error, paused: S.paused });
  await p.route(/\/api\/serial\/(\w+)/, (r) => {
    const what = /\/api\/serial\/(\w+)/.exec(r.request().url())[1], body = r.request().postData() ? JSON.parse(r.request().postData()) : null;
    calls.push({ what, body });
    if (what === "open") { S.open = true; S.port = body.port; S.baud = body.baud; addLine(`--- ${body.port} open at ${body.baud} baud ---`); }
    if (what === "close") { S.open = false; addLine(`--- ${S.port} closed ---`); }
    if (what === "reset") addLine("--- ↺ reset ---");
    if (what === "clear") S.lines = [];
    if (what === "read") { const since = +new URL(r.request().url()).searchParams.get("since"); return r.fulfill({ json: Object.assign(stOf(), { lines: S.lines.filter((l) => l.n > since), partial: "" }) }); }
    r.fulfill({ json: what === "send" ? { sent: body.text.length + body.eol.length } : stOf() });
  });
  let files = [{ name: "Lite.ino", text: "void setup() {\n  Serial.begin(115200);\n}\n\nvoid loop() {\n}\n" }], uploads = [], job = null, failNext = false;
  await p.route("**/api/arduino/status", (r) => r.fulfill({ json: { cli: "C:/bitgen/tools/arduino-cli/arduino-cli.exe", version: "arduino-cli  Version: 1.5.1", cores: [{ id: "esp32:esp32", version: "3.1.0" }], known: [{ id: "esp32:esp32", name: "ESP32 (Espressif)", big: true }], dir: "E:/tools/sketches", job } }));
  await p.route("**/api/arduino/sketches", (r) => r.fulfill({ json: { dir: "E:/tools/sketches", sketches: [{ name: "Lite", changed: 1 }], templates: [{ id: "blank", name: "Blank" }] } }));
  await p.route(/\/api\/arduino\/sketch(\?|$)/, (r) => { if (r.request().method() === "POST") return r.fulfill({ json: { name: "Lite", saved: ["Lite.ino"] } }); r.fulfill({ json: { name: "Lite", dir: "E:/tools/sketches/Lite", files } }); });
  await p.route("**/api/arduino/upload", (r) => {
    const q = JSON.parse(r.request().postData()); uploads.push(q);
    job = failNext ? { id: uploads.length, kind: "⬆ Upload Lite", state: "done", lines: ["[upload] ⬆ to COM7…", "A fatal error occurred: Failed to connect to ESP32-S3: No serial data received.", "[upload] ✗ the upload failed (1)"], result: { ok: false, uploaded: false, stage: "upload", port: q.port, problems: [], hint: "the board did not answer - hold BOOT, tap RESET (EN), let go of BOOT, then ⬆ Upload again" } }
      : { id: uploads.length, kind: "⬆ Upload Lite", state: "done", lines: ["[upload] ⬆ to COM7…", "[upload] 50%", "[upload] 100%", "[upload] ✓ uploaded in 4.2 s"], result: { ok: true, uploaded: true, stage: "done", port: q.port, uploadSecs: 4.2, problems: [], size: { flash: 301234, flashMax: 3145728, ram: 20112, ramMax: 327680 }, secs: 9.1 } };
    r.fulfill({ json: job });
  });
  await p.route("**/api/arduino/job", (r) => r.fulfill({ json: job || {} }));
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Arduino && window.H3Monitor, null, { timeout: 60000 });
    await ev((u) => { for (const k of ["h3.codedock.fqbn", "h3.codedock.sketch", "h3.codedock.target", "h3.codedock.mon", "h3.codedock.baud", "h3.codedock.eol", "h3.codedock.montime"]) localStorage.removeItem(k); localStorage.setItem("h3.codedock.board", JSON.stringify({ port: "COM7", name: "Freenove S3 Lite · UART", fqbn: u, profile: "freenove-s3-lite", portKind: "uart" })); }, U);
    await p.reload({ waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Arduino && window.H3Monitor, null, { timeout: 60000 });
    await ev(() => { const d = document.getElementById("codedock"); if (d.classList.contains("dockgone")) toggleDockGone("codedock"); if (d.classList.contains("collapsed")) toggleCollapse("codedock"); d.style.setProperty("--cdh", "760px"); d.style.height = "760px"; d.scrollIntoView(); });
    await p.waitForTimeout(400);
    await ev(() => document.getElementById("cdSketchBtn").click()); await p.waitForTimeout(1500);
    await ev(() => document.getElementById("cdaMonBtn").click()); await p.waitForTimeout(1200);
    const m0 = await ev(() => ({ shown: document.getElementById("cdMon").style.display, port: document.getElementById("cdmPort").value, portText: document.getElementById("cdmPort").selectedOptions[0].textContent, baud: document.getElementById("cdmBaud").value, st: document.getElementById("cdmState").textContent, kept: localStorage.getItem("h3.codedock.mon") }));
    check("🖥: the monitor at the foot of 📝 - the 🔌 board's port (COM7, in use), 115200, closed; remembered as shown", m0.shown === "" && m0.port === "COM7" && /🔌 in use/.test(m0.portText) && m0.baud === "115200" && m0.st === "closed" && m0.kept === "1", m0);
    await ev(() => document.getElementById("cdmOpen").click()); await p.waitForTimeout(600);
    addLine("hello from the S3"); for (let i = 0; i < 6; i++) addLine(`temp:${20 + i} hum:${40 - i}`);
    await p.waitForTimeout(900);
    const m1 = await ev(() => ({ st: document.getElementById("cdmState").textContent, btn: document.getElementById("cdmOpen").textContent, text: document.getElementById("cdmText").textContent }));
    const op = calls.find((c) => c.what === "open");
    check("▶: open COM7 at 115200; '● COM7 · 115200', ■ to close; the board's lines arrive", op && op.body.port === "COM7" && op.body.baud === 115200 && m1.st === "● COM7 · 115200" && m1.btn === "■" && /hello from the S3/.test(m1.text) && /temp:25 hum:35/.test(m1.text), m1);
    await ev(() => { const t = document.getElementById("cdmTime"); t.checked = true; t.dispatchEvent(new Event("change")); });
    const m2 = await ev(() => document.getElementById("cdmText").textContent.split("\n")[1]);
    check("⏱: lines with a timestamp", /^\d\d:\d\d:\d\d\.\d{3} > hello from the S3$/.test(m2), m2);
    await ev(() => document.getElementById("cdmPlot").click()); await p.waitForTimeout(400);
    const pl = await ev(() => ({ shown: document.getElementById("cdmPlotBox").style.display, legend: document.getElementById("cdmLegend").textContent, series: H3Monitor.state().series.map((s) => s.name + ":" + s.v.length), w: document.getElementById("cdmCanvas").width }));
    check("📈: the plot shows temp and hum (6 points each), the legend with the last values", pl.shown === "" && pl.series.join() === "temp:6,hum:6" && /temp: 25/.test(pl.legend) && /hum: 35/.test(pl.legend) && pl.w > 0, pl);
    await ev(() => { const e = document.getElementById("cdmEol"); e.value = "crlf"; e.dispatchEvent(new Event("change")); const i = document.getElementById("cdmIn"); i.value = "ping"; });
    await p.focus("#cdmIn"); await p.keyboard.press("Enter"); await p.waitForTimeout(400);
    await p.keyboard.press("ArrowUp"); await p.waitForTimeout(100);
    const sd = calls.filter((c) => c.what === "send"), rec = await ev(() => document.getElementById("cdmIn").value);
    check("send: Enter sends 'ping' + CR LF (the line ending picked, remembered); ↑ brings 'ping' back", sd.length === 1 && sd[0].body.text === "ping" && sd[0].body.eol === "\r\n" && rec === "ping" && (await ev(() => localStorage.getItem("h3.codedock.eol"))) === "crlf", { sd, rec });
    await ev(() => document.getElementById("cdmReset").click()); await p.waitForTimeout(700);
    check("↺: the reset asked for; its line shows", calls.some((c) => c.what === "reset") && /↺ reset/.test(await ev(() => document.getElementById("cdmText").textContent)));
    // ⬆ Upload
    await ev(() => document.getElementById("cdaUpload").click()); await p.waitForTimeout(2200);
    const u1 = await ev(() => document.getElementById("cdaOut").textContent);
    check("⬆ Upload: the sketch, the S3 Lite's UART-port FQBN, port COM7 and the profile sent; '✓ Lite uploaded to COM7 in 4.2 s - flash …'",
      uploads[0] && uploads[0].name === "Lite" && uploads[0].fqbn === U && uploads[0].port === "COM7" && uploads[0].profile === ID && /✓ Lite uploaded to COM7 in 4\.2 s - flash 294 KB of 3\.0 MB/.test(u1), { up: uploads[0], u1 });
    failNext = true;
    await ev(() => document.getElementById("cdaUpload").click()); await p.waitForTimeout(2200);
    const u2 = await ev(() => document.getElementById("cdaOut").textContent);
    check("a failed upload: says so with the hint (hold BOOT, tap RESET…)", /✗ the upload to COM7 failed - the board did not answer - hold BOOT, tap RESET/.test(u2), u2);
    await ev(() => { const s = document.getElementById("cdaTarget"); s.value = "prof:freenove-s3-lite:native"; s.dispatchEvent(new Event("change")); });
    const before = uploads.length;
    await ev(() => document.getElementById("cdaUpload").click()); await p.waitForTimeout(600);
    const u3 = await ev(() => document.getElementById("cdaOut").textContent);
    check("'for' = the native port while the board in 🔌 is on its UART port: refused before uploading, said in words", uploads.length === before && /the board in 🔌 is on its UART port \(CH343\) - set "for" to that port too/.test(u3), u3);
    await ev(() => { const s = document.getElementById("cdaTarget"); s.value = "prof:freenove-s3-lite:uart"; s.dispatchEvent(new Event("change")); });
    await p.screenshot({ path: "/tmp/upload3263.png" });
    await ev(() => document.getElementById("cdmOpen").click()); await p.waitForTimeout(800);
    const m3 = await ev(() => ({ st: document.getElementById("cdmState").textContent, btn: document.getElementById("cdmOpen").textContent }));
    check("■: closed ('closed', ▶ again)", calls.some((c) => c.what === "close") && m3.st === "closed" && m3.btn === "▶", m3);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await ev(() => { for (const k of ["h3.codedock.board", "h3.codedock.fqbn", "h3.codedock.sketch", "h3.codedock.target", "h3.codedock.mon", "h3.codedock.baud", "h3.codedock.eol", "h3.codedock.montime"]) localStorage.removeItem(k); }).catch(() => {}); await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
