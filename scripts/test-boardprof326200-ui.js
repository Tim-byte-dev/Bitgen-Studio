#!/usr/bin/env node
/* bitGen Studio 3.262.0 in a REAL browser: the IDE tailored to the Freenove ESP32-S3 WROOM Lite - 🔌 the board's CH343 / native USB
 * ports marked 🎯, ⚡ Identify fits / does not fit, ✓ Use takes the board's own settings; 📝 "for" = the board's port (its full FQBN
 * from GET /api/boards/profiles - the REAL server), ⚙ the settings line, 📌 Pins (the sketch's pins marked), ✓ Verify sends the
 * profile and shows the pin warnings (a click goes to the line), the native port's FQBN, "another board" = the typed id, ＋ New
 * offers the board's sketches first. The ports / Arduino side faked with page.route. Screenshot /tmp/boardprof3262.png */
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
  const PR = require("../lib/boardProfiles.js"), ID = "freenove-s3-lite", U = PR.fqbnFor(ID, "uart"), N = PR.fqbnFor(ID, "native");
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1500, height: 980 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  const COM7 = { path: "COM7", vid: "1a86", pid: "55d3", maker: "wch.cn", guess: { kind: "bridge", name: "WCH CH343 USB-serial", note: "newer ESP32 boards", driver: "CH343" }, boards: [], profile: PR.matchPort(ID, "1a86", "55d3") };
  const COM9 = { path: "COM9", vid: "303a", pid: "1001", maker: "Microsoft", guess: { kind: "esp32", name: "Espressif built-in USB (USB-Serial/JTAG)", chips: ["ESP32-S3"] }, boards: [], profile: PR.matchPort(ID, "303a", "1001") };
  await p.route("**/api/boards", (r) => r.fulfill({ json: { ports: [COM9, COM7], tools: { serial: true, arduinoCli: true, esptool: "venvs/esptool" } } }));
  await p.route("**/api/boards/identify", (r) => { const port = JSON.parse(r.request().postData()).port;
    r.fulfill({ json: port === "COM7" ? { ok: true, port, chip: "ESP32-S3", chipFull: "ESP32-S3 (QFN56) (revision v0.2)", family: "ESP32-S3", flash: "8MB", psram: "Embedded PSRAM 8MB (AP_3v3)", features: ["Wi-Fi", "BT 5 (LE)"], fqbn: "esp32:esp32:esp32s3", profile: { id: ID, short: "Freenove S3 Lite", fits: true, why: "" } }
      : { ok: true, port, chip: "ESP32-C3", chipFull: "ESP32-C3 (QFN32)", family: "ESP32-C3", flash: "4MB", features: ["Wi-Fi"], fqbn: "esp32:esp32:esp32c3", profile: { id: ID, short: "Freenove S3 Lite", fits: false, why: "the chip is ESP32-C3, not ESP32-S3, flash 4MB, not 8 MB, no 8 MB PSRAM reported" } } }); });
  let files = [{ name: "Lite.ino", text: "const int LED_PIN = 2;\n\nvoid setup() {\n  pinMode(LED_PIN, OUTPUT);\n  pinMode(36, OUTPUT);\n}\n\nvoid loop() {\n}\n" }], compiled = [], job = null;
  await p.route("**/api/arduino/status", (r) => r.fulfill({ json: { cli: "C:/bitgen/tools/arduino-cli/arduino-cli.exe", version: "arduino-cli  Version: 1.5.1", cores: [{ id: "esp32:esp32", version: "3.1.0" }], known: [{ id: "esp32:esp32", name: "ESP32 (Espressif)", big: true }], dir: "E:/tools/sketches", job } }));
  await p.route("**/api/arduino/sketches", (r) => { if (r.request().method() === "POST") { const q = JSON.parse(r.request().postData()); files = [{ name: q.name + ".ino", text: "// " + q.template + "\n" }]; return r.fulfill({ json: { name: q.name, dir: "E:/tools/sketches/" + q.name, files } }); }
    r.fulfill({ json: { dir: "E:/tools/sketches", sketches: [{ name: "Lite", changed: 1 }], templates: [{ id: "blank", name: "Blank" }, { id: "blink", name: "Blink (the board's LED)" }, { id: "serial", name: "Serial hello" }, { id: "wifiscan", name: "Wi-Fi scan (ESP32)" }].concat(PR.forPage()[0].templates.map((t) => Object.assign({ board: "Freenove S3 Lite" }, t))) } }); });
  await p.route(/\/api\/arduino\/sketch(\?|$)/, (r) => { if (r.request().method() === "POST") return r.fulfill({ json: { name: "Lite", saved: ["Lite.ino"] } }); r.fulfill({ json: { name: "Lite", dir: "E:/tools/sketches/Lite", files } }); });
  await p.route("**/api/arduino/compile", (r) => {
    const q = JSON.parse(r.request().postData()); compiled.push(q);
    const pins = q.profile ? PR.pinCheck(files, q.profile) : [];
    job = { id: compiled.length, kind: "✓ Verify Lite", state: "done", lines: ["[verify] …"], result: { ok: true, problems: pins, size: { flash: 301234, flashMax: 3145728, ram: 20112, ramMax: 327680 }, secs: 9.8, pinCheck: q.profile ? "Freenove S3 Lite" : null } };
    r.fulfill({ json: job });
  });
  await p.route("**/api/arduino/job", (r) => r.fulfill({ json: job || {} }));
  const openDock = () => ev(() => { const d = document.getElementById("codedock"); if (d.classList.contains("dockgone")) toggleDockGone("codedock"); if (d.classList.contains("collapsed")) toggleCollapse("codedock"); d.style.setProperty("--cdh", "640px"); d.style.height = "640px"; d.scrollIntoView(); });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Arduino && window.H3CodeBoards, null, { timeout: 60000 });
    await ev(() => { for (const k of ["h3.codedock.board", "h3.codedock.fqbn", "h3.codedock.sketch", "h3.codedock.target"]) localStorage.removeItem(k); });
    await p.reload({ waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Arduino && window.H3CodeBoards, null, { timeout: 60000 });
    await openDock(); await p.waitForTimeout(400);
    // 📝 with nothing picked yet: the board picked for now, its UART port
    await ev(() => document.getElementById("cdSketchBtn").click()); await p.waitForTimeout(1500);
    const a = await ev(() => ({ t: document.getElementById("cdaTarget").value, opts: [...document.getElementById("cdaTarget").options].map((o) => o.textContent), fq: document.getElementById("cdaFqbn").style.display, info: document.getElementById("cdaInfo").textContent, tip: (document.querySelector("#cdaInfo span") || {}).title }));
    check("📝 with no board picked: 'for' = the Freenove S3 Lite's UART port (CH343), the native USB port and 'another board' offered; the id box hidden; ⚙ the maker's settings in words, the full FQBN on hover",
      a.t === "prof:" + ID + ":uart" && a.opts.join("|").startsWith("Freenove S3 Lite · UART port (CH343)|Freenove S3 Lite · native USB port (USB OTG)|") && a.opts[a.opts.length - 1] === "another board (its id) …" && a.fq === "none"
      && /⚙ 240 MHz · flash 8 MB \(QIO 80 MHz\) · PSRAM: OPI · 3 MB app \+ 1\.5 MB SPIFFS/.test(a.info) && /Serial = GPIO43 \/ 44 through the CH343/.test(a.info) && a.tip === U, a);
    await ev(() => document.querySelector('#cdaInfo [data-act="pins"]').click()); await p.waitForTimeout(300);
    const pn = await ev(() => ({ shown: document.getElementById("cdaPins").style.display, text: document.getElementById("cdaPins").textContent, mine: [...document.querySelectorAll("#cdaPins .pn.mine[data-g]")].map((x) => +x.dataset.g), bad: [...document.querySelectorAll("#cdaPins .pn.bad[data-g]")].map((x) => +x.dataset.g) }));
    check("📌 Pins: the blue LED (2), the RGB LED (48), BOOT (0); PSRAM 35-37 + USB 19/20 marked not free; this sketch's pins (2, 36) marked",
      pn.shown === "" && /blue LED/.test(pn.text) && /WS2812 RGB LED/.test(pn.text) && /BOOT button/.test(pn.text) && [35, 36, 37, 19, 20].every((g) => pn.bad.includes(g)) && pn.mine.includes(2) && pn.mine.includes(36), pn);
    await ev(() => document.getElementById("cdaVerify").click()); await p.waitForTimeout(2200);
    const v1 = await ev(() => ({ out: document.getElementById("cdaOut").textContent, probs: [...document.querySelectorAll(".cdaprob")].map((x) => x.textContent) }));
    check("✓ Verify: the full UART-port FQBN + the profile sent; compiled; the pin check's warning listed (GPIO 36 = the OPI PSRAM, Lite.ino line 5); 'pins checked' said",
      compiled[0].fqbn === U && compiled[0].profile === ID && /✓ Lite compiled in 9\.8 s/.test(v1.out) && /pins checked for the Freenove S3 Lite/.test(v1.out) && v1.probs.length === 1 && /⚠ Lite\.ino:5 GPIO 36 is wired to the OPI PSRAM/.test(v1.probs[0]), v1);
    await ev(() => document.querySelector(".cdaprob").click()); await p.waitForTimeout(300);
    const sel = await ev(() => { const ta = document.getElementById("cdaText"); return ta.value.slice(ta.selectionStart, ta.selectionEnd); });
    check("…a click on it selects the line", sel === "  pinMode(36, OUTPUT);", sel);
    await ev(() => { const s = document.getElementById("cdaTarget"); s.value = "prof:freenove-s3-lite:native"; s.dispatchEvent(new Event("change")); });
    await ev(() => document.getElementById("cdaVerify").click()); await p.waitForTimeout(2200);
    const n1 = await ev(() => ({ info: document.getElementById("cdaInfo").textContent, kept: localStorage.getItem("h3.codedock.target") }));
    check("the native USB port picked: its FQBN (USB CDC On Boot on) sent; ⚙ says Serial goes through the chip's own USB; the pick remembered",
      compiled[1].fqbn === N && /CDCOnBoot=cdc/.test(compiled[1].fqbn) && /Serial = the chip's own USB/.test(n1.info) && n1.kept === "prof:freenove-s3-lite:native", n1);
    await ev(() => { const s = document.getElementById("cdaTarget"); s.value = "other"; s.dispatchEvent(new Event("change")); const f = document.getElementById("cdaFqbn"); f.value = "esp32:esp32:esp32"; f.dispatchEvent(new Event("change")); });
    await ev(() => document.getElementById("cdaVerify").click()); await p.waitForTimeout(2200);
    const o1 = await ev(() => ({ fq: document.getElementById("cdaFqbn").style.display, info: document.getElementById("cdaInfo").textContent, pins: document.getElementById("cdaPins").style.display, probs: document.querySelectorAll(".cdaprob").length }));
    check("'another board': the id box shows, the typed id sent with no profile (no pin check), no ⚙ / 📌", compiled[2].fqbn === "esp32:esp32:esp32" && !compiled[2].profile && o1.fq === "" && o1.info === "" && o1.pins === "none" && o1.probs === 0, [compiled[2], o1]);
    // ＋ New offers the board's own sketches first
    await ev(() => { const s = document.getElementById("cdaTarget"); s.value = "prof:freenove-s3-lite:uart"; s.dispatchEvent(new Event("change")); });
    await ev(() => { window.__asks = []; window.__realAsk = window.askText; window.askText = (t, q, d, ch) => { window.__asks.push({ q, d, ch }); return Promise.resolve(window.__asks.length === 1 ? "RgbTest" : "RGB LED (GPIO48) - colours"); }; });
    await ev(() => document.getElementById("cdaNew").click()); await p.waitForTimeout(1500);
    const nw = await ev(() => { const r = { asks: window.__asks, text: document.getElementById("cdaText").value }; window.askText = window.__realAsk; return r; });
    const ch = (nw.asks[1] || {}).ch || [];
    check("＋ New: the S3 Lite's 4 sketches offered first (Blink - the blue LED (GPIO2) the default), then the general ones; RGB picked -> created from fns3-rgb",
      ch.slice(0, 4).join("|") === "Blink - the blue LED (GPIO2)|RGB LED (GPIO48) - colours|BOOT button -> blue LED|Board check (flash + PSRAM)" && ch[PR.forPage()[0].templates.length] === "Blank" && nw.asks[1].d === "Blink - the blue LED (GPIO2)" && /the first \d+ are written for the Freenove S3 Lite/.test(nw.asks[1].q) && /fns3-rgb/.test(nw.text), nw);
    // 🔌: the board's ports marked; identify fits / does not fit; ✓ Use takes the board's settings
    await ev(() => document.getElementById("cdBoardsBtn").click()); await p.waitForTimeout(1500);
    const c1 = await ev(() => [...document.querySelectorAll(".cdbcard")].map((c) => ({ port: c.dataset.port, prof: (c.querySelector(".cdbprof") || {}).textContent || "" })));
    check("🔌: COM7 = 🎯 Freenove ESP32-S3 WROOM Lite - UART port (CH343), COM9 = its native USB port", c1.some((c) => c.port === "COM7" && /🎯 Freenove ESP32-S3 WROOM Lite - UART port \(CH343\)/.test(c.prof)) && c1.some((c) => c.port === "COM9" && /native USB port \(USB OTG\)/.test(c.prof)), c1);
    await ev(() => H3CodeBoards.identify("COM7")); await ev(() => H3CodeBoards.identify("COM9")); await p.waitForTimeout(300);
    const id = await ev(() => ({ c7: document.querySelector('.cdbcard[data-port="COM7"] .cdbid').textContent, c9: document.querySelector('.cdbcard[data-port="COM9"] .cdbid').textContent }));
    check("⚡ Identify: COM7 = ✓ it is the Freenove S3 Lite; COM9 (an ESP32-C3) = not the S3 Lite, said why", /✓ it is the Freenove S3 Lite/.test(id.c7) && /not the Freenove S3 Lite: the chip is ESP32-C3/.test(id.c9), id);
    await ev(() => document.querySelector('.cdbcard[data-port="COM7"] [data-act="use"]').click()); await p.waitForTimeout(300);
    const u1 = await ev(() => ({ use: H3CodeBoards.board(), chip: document.getElementById("cdBoardChip").textContent, target: localStorage.getItem("h3.codedock.target") }));
    check("✓ Use on COM7: the board's own FQBN + profile + port kept; the bar says 🔌 COM7 · Freenove S3 Lite · UART; 📝's own pick let go (it follows the board)",
      u1.use.fqbn === U && u1.use.profile === ID && u1.use.portKind === "uart" && u1.chip === "🔌 COM7 · Freenove S3 Lite · UART" && u1.target === null, u1);
    await ev(() => document.querySelector('.cdbcard[data-port="COM9"] [data-act="use"]').click()); await p.waitForTimeout(300);
    const u2 = await ev(() => H3CodeBoards.board());
    check("✓ Use on COM9 (not the S3 Lite by its chip): the plain ESP32-C3 settings, no profile", u2.fqbn === "esp32:esp32:esp32c3" && !u2.profile && u2.name === "ESP32-C3", u2);
    await ev(() => document.querySelector('.cdbcard[data-port="COM7"] [data-act="use"]').click());
    await ev(() => document.getElementById("cdSketchBtn").click()); await p.waitForTimeout(1200);
    check("📝 after ✓ Use on COM7: 'for' follows it (the S3 Lite's UART port)", (await ev(() => document.getElementById("cdaTarget").value)) === "prof:" + ID + ":uart");
    await ev(() => { if (document.getElementById("cdaPins").style.display === "none") document.querySelector('#cdaInfo [data-act="pins"]').click(); });
    await p.waitForTimeout(300);
    await p.screenshot({ path: "/tmp/boardprof3262.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await ev(() => { for (const k of ["h3.codedock.board", "h3.codedock.fqbn", "h3.codedock.sketch", "h3.codedock.target"]) localStorage.removeItem(k); }).catch(() => {}); await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
