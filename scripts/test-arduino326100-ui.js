#!/usr/bin/env node
/* bitGen Studio 3.261.0 in a REAL browser: 📝 the sketch panel in the 💻 Code docker (cdarduino.js) - the server's Arduino side faked with
 * page.route: setup status, the sketch + its tabs, ✓ Verify -> problems (a click goes to the line, another file's tab), fixed -> the
 * size, a missing core -> its ⬇, Tab / Ctrl+S, back to 🔌. Screenshot /tmp/arduino3261.png */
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
  // the server's Arduino side faked (no arduino-cli / cores can be fetched here)
  let files = [{ name: "Blinky.ino", text: "void setup() {\n}\n\nvoid loop() {\n  oops();\n}\n" }, { name: "pins.h", text: "#define LED 2\n" }], saved = null, compiled = null, job = null, coreAsked = null;
  await p.route("**/api/arduino/status", (r) => r.fulfill({ json: { cli: "C:/bitgen/tools/arduino-cli/arduino-cli.exe", version: "arduino-cli  Version: 1.5.1", cores: [{ id: "esp32:esp32", version: "3.1.0" }], known: [{ id: "esp32:esp32", name: "ESP32 (Espressif)", big: true }, { id: "arduino:avr", name: "Arduino AVR (Uno, Mega, Nano…)" }, { id: "arduino:renesas_uno", name: "Arduino Uno R4" }], dir: "E:/tools/sketches", job } }));
  await p.route("**/api/arduino/sketches", (r) => r.fulfill({ json: { dir: "E:/tools/sketches", sketches: [{ name: "Blinky", changed: 1 }], templates: [{ id: "blank", name: "Blank" }, { id: "blink", name: "Blink (the board's LED)" }] } }));
  await p.route(/\/api\/arduino\/sketch(\?|$)/, (r) => { if (r.request().method() === "POST") { saved = JSON.parse(r.request().postData()); files = saved.files; return r.fulfill({ json: { name: "Blinky", saved: saved.files.map((f) => f.name) } }); } r.fulfill({ json: { name: "Blinky", dir: "E:/tools/sketches/Blinky", files } }); });
  await p.route("**/api/arduino/install-core", (r) => { coreAsked = JSON.parse(r.request().postData()).id; job = { id: 2, kind: "⬇ " + coreAsked, state: "done", lines: ["[core] " + coreAsked + " ready"], result: [] }; r.fulfill({ json: job }); });
  await p.route("**/api/arduino/compile", (r) => {
    compiled = JSON.parse(r.request().postData()); const src = files[0].text, bad = src.split("\n").findIndex((l) => /oops\(/.test(l));
    const avr = /^arduino:avr/.test(compiled.fqbn);
    job = { id: 1, kind: "✓ Verify Blinky", state: "done", lines: ["[verify] …"], result: avr ? { ok: false, problems: [], error: "platform not installed", missingCore: "arduino:avr" }
      : bad >= 0 ? { ok: false, problems: [{ file: "Blinky.ino", own: true, line: bad + 1, col: 3, kind: "error", msg: "'oops' was not declared in this scope" }, { file: "pins.h", own: true, line: 1, col: 9, kind: "warning", msg: "LED redefined" }], secs: 3.1 }
      : { ok: true, problems: [], size: { flash: 271234, flashMax: 1310720, ram: 20112, ramMax: 327680 }, secs: 12.4 } };
    r.fulfill({ json: job });
  });
  await p.route("**/api/arduino/job", (r) => r.fulfill({ json: job || {} }));
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Arduino && document.getElementById("cdSketchBtn"), null, { timeout: 60000 });
    await ev(() => { localStorage.setItem("h3.codedock.board", JSON.stringify({ port: "COM5", name: "ESP32-S3", fqbn: "esp32:esp32:esp32s3" })); localStorage.removeItem("h3.codedock.fqbn"); localStorage.removeItem("h3.codedock.sketch"); const d = document.getElementById("codedock"); if (d.classList.contains("dockgone")) toggleDockGone("codedock"); if (d.classList.contains("collapsed")) toggleCollapse("codedock"); });
    await p.reload({ waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Arduino, null, { timeout: 60000 });
    await ev(() => { const d = document.getElementById("codedock"); if (d.classList.contains("dockgone")) toggleDockGone("codedock"); if (d.classList.contains("collapsed")) toggleCollapse("codedock"); });
    await ev(() => { const d = document.getElementById("codedock"); d.style.setProperty("--cdh", "620px"); d.style.height = "620px"; d.scrollIntoView(); });
    await p.waitForTimeout(400);
    await p.click("#cdSketchBtn"); await p.waitForTimeout(1200);
    const a = await ev(() => ({ shown: document.getElementById("cdSketch").style.display !== "none", code: document.getElementById("cdView").style.display, setup: document.getElementById("cdaSetup").textContent, pick: document.getElementById("cdaPick").value, tabs: [...document.querySelectorAll("#cdaTabs button")].map((x) => x.textContent), text: document.getElementById("cdaText").value, fqbn: document.getElementById("cdaFqbn").value, gutter: document.getElementById("cdaGutter").textContent.trim().split("\n").length }));
    check("📝: the sketch panel - arduino-cli ✓ 1.5.1, ESP32 ✓ 3.1.0, ⬇ Arduino AVR offered; Blinky open (its two files as tabs, the code, line numbers); the board from 🔌 (esp32:esp32:esp32s3)",
      a.shown && a.code === "none" && /arduino-cli ✓ 1\.5\.1/.test(a.setup) && /ESP32 \(Espressif\) ✓ 3\.1\.0/.test(a.setup) && /⬇ Arduino AVR/.test(a.setup) && a.pick === "Blinky" && a.tabs.join() === "Blinky.ino,pins.h" && /oops\(\)/.test(a.text) && a.fqbn === "esp32:esp32:esp32s3" && a.gutter === 7, a);
    await ev(() => document.getElementById("cdaVerify").click()); await p.waitForTimeout(2200);
    const v1 = await ev(() => { const ta = document.getElementById("cdaText"); return { probs: [...document.querySelectorAll(".cdaprob")].map((x) => x.textContent), out: document.getElementById("cdaOut").textContent, sel: ta.value.slice(ta.selectionStart, ta.selectionEnd) }; });
    check("✓ Verify with an error: compiled for esp32:esp32:esp32s3; the error + the warning listed; the editor jumps to the error's line (line 5 selected)",
      compiled.fqbn === "esp32:esp32:esp32s3" && compiled.name === "Blinky" && v1.probs.length === 2 && /✗ Blinky\.ino:5 'oops'/.test(v1.probs[0]) && /⚠ pins\.h:1/.test(v1.probs[1]) && /1 error/.test(v1.out) && v1.sel === "  oops();", v1);
    await ev(() => document.querySelector(".cdaprob.warning").click()); await p.waitForTimeout(300);
    const w = await ev(() => ({ tab: document.querySelector("#cdaTabs button.on").textContent, sel: (() => { const ta = document.getElementById("cdaText"); return ta.value.slice(ta.selectionStart, ta.selectionEnd); })() }));
    check("…a click on the warning opens pins.h at its line", w.tab === "pins.h" && w.sel === "#define LED 2", w);
    await ev(() => { document.querySelector('#cdaTabs button[data-i="0"]').click(); const ta = document.getElementById("cdaText"); ta.value = ta.value.replace("  oops();\n", ""); ta.dispatchEvent(new Event("input")); });
    await ev(() => document.getElementById("cdaVerify").click()); await p.waitForTimeout(2200);
    const v2 = await ev(() => ({ out: document.getElementById("cdaOut").textContent, probs: document.querySelectorAll(".cdaprob").length }));
    check("fixed + ✓ Verify: saved first (the change sent), ✓ compiled in 12.4 s - flash 265 KB of 1.3 MB (21%), globals 20 KB of 320 KB", !/oops/.test(saved.files[0].text) && /✓ Blinky compiled in 12\.4 s - flash 265 KB of 1\.3 MB \(21%\), globals 20 KB of 320 KB/.test(v2.out) && v2.probs === 0, v2);
    await ev(() => { const f = document.getElementById("cdaFqbn"); f.value = "arduino:avr:uno"; f.dispatchEvent(new Event("change")); });
    await ev(() => document.getElementById("cdaVerify").click()); await p.waitForTimeout(2200);
    const v3 = await ev(() => document.getElementById("cdaOut").textContent);
    check("a board whose core is missing (arduino:avr:uno typed): it says to ⬇ that core", /the arduino:avr core is not installed - ⬇ it above/.test(v3), v3);
    await ev(() => document.querySelector('#cdaSetup [data-act="core"][data-id="arduino:avr"]').click()); await p.waitForTimeout(2000);
    check("…⬇ Arduino AVR starts its install (arduino:avr)", coreAsked === "arduino:avr", coreAsked);
    await ev(() => { const ta = document.getElementById("cdaText"); ta.focus(); });
    await p.keyboard.press("Tab"); await p.keyboard.press("Control+s"); await p.waitForTimeout(500);
    check("Tab types 2 spaces in the editor; Ctrl+S saves", /^  /.test(saved.files[0].text) || saved.files[0].text.includes("  "), saved && saved.files[0].text.slice(0, 20));
    await p.screenshot({ path: "/tmp/arduino3261.png" });
    await p.click("#cdBoardsBtn"); await p.waitForTimeout(400);
    const sw = await ev(() => ({ sketch: document.getElementById("cdSketch").style.display, boards: document.getElementById("cdBoards").style.display, view: document.getElementById("cdView").style.display }));
    check("🔌 from the sketch panel: the boards show, the sketch panel goes", sw.sketch === "none" && sw.boards === "" && sw.view === "none", sw);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
