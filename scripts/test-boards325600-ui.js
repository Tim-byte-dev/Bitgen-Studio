#!/usr/bin/env node
/* bitGen Studio 3.256.0 in a REAL browser: 🔌 the boards on the USB ports in the 💻 Code docker (cdboards.js) - the ports faked with
 * page.route: the panel, a board plugged in (NEW), ⚡ Identify (an ESP32-S3 answers, a CH340 board does not), ✓ Use on the bar.
 * Screenshot /tmp/boards3256.png */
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
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  // the USB ports are faked here (no board in the sandbox): first two boards, then a third plugged in
  let round = 0, asked = null;
  const S3 = { path: "COM5", vid: "303a", pid: "1001", maker: "Microsoft", serialNumber: "F4:12", guess: { kind: "esp32", name: "Espressif built-in USB (USB-Serial/JTAG)", chips: ["ESP32-S3", "ESP32-C3"], note: "the chip's own USB port" }, boards: [] };
  const CH = { path: "COM7", vid: "1a86", pid: "7523", maker: "wch.cn", guess: { kind: "bridge", name: "WCH CH340 USB-serial", note: "many ESP32 boards and Arduino Nano / Uno clones", driver: "CH340" }, boards: [] };
  const UNO = { path: "COM9", vid: "2341", pid: "0043", maker: "Arduino LLC", guess: { kind: "arduino", name: "Arduino Uno R3", fqbn: "arduino:avr:uno" }, boards: [{ name: "Arduino Uno", fqbn: "arduino:avr:uno" }] };
  const COM1 = { path: "COM1", vid: "", pid: "", maker: "", guess: { kind: "unknown", name: "not a USB device (a built-in / Bluetooth / virtual port)" }, boards: [] };
  await p.route("**/api/boards", (r) => { round++; r.fulfill({ json: { ports: round < 2 ? [S3, CH, COM1] : [S3, CH, UNO, COM1], tools: { serial: true, arduinoCli: true, esptool: "venvs/esptool" } } }); });
  await p.route("**/api/boards/identify", (r) => { asked = JSON.parse(r.request().postData() || "{}"); r.fulfill({ json: asked.port === "COM5" ? { ok: true, port: "COM5", chip: "ESP32-S3", chipFull: "ESP32-S3 (QFN56) (revision v0.2)", flash: "16MB", psram: "Embedded PSRAM 8MB (AP_3v3)", features: ["Wi-Fi", "BT 5 (LE)"], mac: "f4:12:fa:00:11:22", usbMode: "USB-Serial/JTAG", fqbn: "esp32:esp32:esp32s3" } : { ok: false, port: asked.port, why: "no ESP chip answered - an Arduino (AVR) board, or an ESP32 that needs BOOT held" } }); });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3CodeBoards && document.getElementById("cdBoardsBtn"), null, { timeout: 60000 });
    await ev(() => { localStorage.removeItem("h3.codedock.board"); const d = document.getElementById("codedock"); if (d.classList.contains("dockgone")) toggleDockGone("codedock"); if (d.classList.contains("collapsed")) toggleCollapse("codedock"); });
    await p.waitForTimeout(500);
    await p.click("#cdBoardsBtn"); await p.waitForTimeout(900);
    const a = await ev(() => { const box = document.getElementById("cdBoards"), cards = [...box.querySelectorAll(":scope > .cdbcard")]; return { shown: box.style.display !== "none", codeHidden: document.getElementById("cdView").style.display === "none", cards: cards.map((c) => c.dataset.port), text: box.textContent, other: !!box.querySelector("details"), btnOn: document.getElementById("cdBoardsBtn").classList.contains("on") }; });
    check("🔌 swaps the code view for the boards: the ESP32 (its own USB) first, the CH340 bridge next, COM1 folded under 'other ports'; esptool ✓",
      a.shown && a.codeHidden && a.btnOn && a.cards.join() === "COM5,COM7" && a.other && /Espressif built-in USB/.test(a.text) && /CH340 driver/.test(a.text) && /esptool: ✓/.test(a.text), a);
    await p.waitForTimeout(3600);   // the panel looks again every 3 s - a third board plugged in
    const b2 = await ev(() => { const box = document.getElementById("cdBoards"), c = box.querySelector('.cdbcard[data-port="COM9"]'); return c ? { text: c.textContent, isNew: !!c.querySelector(".cdbnew") } : null; });
    check("a board plugged in shows by itself, marked NEW, with what arduino-cli matched (Arduino Uno, arduino:avr:uno)", !!b2 && b2.isNew && /Arduino Uno/.test(b2.text) && /arduino:avr:uno/.test(b2.text), b2);
    await p.click('.cdbcard[data-port="COM5"] [data-act="identify"]'); await p.waitForTimeout(600);
    const c = await ev(() => document.querySelector('.cdbcard[data-port="COM5"] .cdbid').textContent);
    check("⚡ Identify asks the chip: ESP32-S3 (QFN56), 16MB flash, PSRAM 8MB, the MAC, board id esp32:esp32:esp32s3", asked.port === "COM5" && /ESP32-S3 \(QFN56\)/.test(c) && /16MB/.test(c) && /PSRAM 8MB/.test(c) && /f4:12:fa/.test(c) && /esp32:esp32:esp32s3/.test(c), c);
    await p.click('.cdbcard[data-port="COM7"] [data-act="identify"]'); await p.waitForTimeout(600);
    const d = await ev(() => document.querySelector('.cdbcard[data-port="COM7"] .cdbbad').textContent);
    check("…on the CH340: no ESP chip answered - said in words (an Arduino, or hold BOOT)", /no ESP chip answered/.test(d), d);
    await p.click('.cdbcard[data-port="COM5"] [data-act="use"]'); await p.waitForTimeout(300);
    const e = await ev(() => ({ chip: document.getElementById("cdBoardChip").textContent, shown: document.getElementById("cdBoardChip").style.display !== "none", kept: JSON.parse(localStorage.getItem("h3.codedock.board")), on: !!document.querySelector('.cdbcard[data-port="COM5"].on') }));
    check("✓ Use: the board to work with - on the docker's bar (🔌 COM5 · ESP32-S3), kept for next time with its board id", e.shown && /COM5 · ESP32-S3/.test(e.chip) && e.kept.fqbn === "esp32:esp32:esp32s3" && e.on, e);
    await p.screenshot({ path: "/tmp/boards3256.png" });
    await p.click("#cdBoardsBtn"); await p.waitForTimeout(300);
    const f = await ev(() => ({ panel: document.getElementById("cdBoards").style.display, code: document.getElementById("cdView").style.display, n: window.H3CodeBoards.state().on }));
    check("🔌 again: back to the code (the panel stops looking)", f.panel === "none" && f.code === "" && f.n === false, f);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
