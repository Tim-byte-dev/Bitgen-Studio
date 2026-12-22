#!/usr/bin/env node
/* bitGen Studio 3.483.0 in a REAL browser: ⚡ Wiring in the 📝 sketch panel (cdwiringui.js) and ✨ New project (cdsketchai.js) - Tim:
 * "make it more visual for programming, let llm write code according to what the user requires … show wiring". The server's Arduino side
 * faked with page.route (no arduino-cli or LLM here); the page's own code draws and links. Screenshot /tmp/wiring483.png */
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
/** the middle of a wire's line on screen - where a person puts the mouse */
async function onWire(p, gpio) {
  const xy = await p.evaluate((g) => { const el = document.querySelector(`#cdaWire .wwire[data-gpio="${g}"] .wcore`); el.scrollIntoView({ block: "center" }); const L = el.getTotalLength(), pt = el.getPointAtLength(L * 0.5), m = el.getScreenCTM(); return { x: m.a * pt.x + m.c * pt.y + m.e, y: m.b * pt.x + m.d * pt.y + m.f }; }, gpio);
  await p.mouse.move(xy.x, xy.y); return xy;
}
const WIRING = { title: "Synth bridge", board: "freenove-s3-lite", parts: [{ id: "kbd", type: "usb-device", label: "Akai Synthstation 49" }, { id: "hub", type: "usb-hub", label: "Powered USB hub" }, { id: "b1", type: "button", label: "Macro 1" }, { id: "r1", type: "resistor", value: "220 Ω" }, { id: "led1", type: "led", label: "MIDI LED" }],
  wires: [{ from: "board.USB_NATIVE", to: "hub.UP" }, { from: "hub.D1", to: "kbd.USB" }, { from: "board.GPIO4", to: "b1.1" }, { from: "b1.2", to: "board.GND" }, { from: "board.GPIO6", to: "r1.1" }, { from: "r1.2", to: "led1.A" }, { from: "led1.K", to: "board.GND" }], notes: ["The hub powers the keyboard."] };
const INO = "#include <WiFi.h>\nconst int MACRO1_PIN = 4;\nconst int LED_PIN = 6;\n\nvoid setup() {\n  pinMode(MACRO1_PIN, INPUT_PULLUP);\n  pinMode(LED_PIN, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(LED_PIN, digitalRead(MACRO1_PIN) == LOW);\n}\n";
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const BGC = require("./fixtures/bgcClean.js"), bgc0 = await BGC.before(URL_);   // 3.499.0: the Code docker keeps answers as .bgc - ours go after
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  const sketches = { Synth: [{ name: "Synth.ino", text: INO }] }, wirings = { Synth: WIRING };
  let job = null, aiNew = null, created = null;
  await p.route("**/api/arduino/status", (r) => r.fulfill({ json: { cli: "arduino-cli", version: "arduino-cli  Version: 1.5.1", cores: [{ id: "esp32:esp32", version: "3.1.0" }], known: [{ id: "esp32:esp32", name: "ESP32 (Espressif)" }], dir: "E:/sketches", job: null } }));
  await p.route(/\/api\/arduino\/sketches(\?|$)/, (r) => {
    if (r.request().method() === "POST") { const q = JSON.parse(r.request().postData()); created = q; sketches[q.name] = [{ name: q.name + ".ino", text: "void setup() {}\nvoid loop() {}\n" }]; return r.fulfill({ json: { name: q.name, dir: "E:/sketches/" + q.name, files: sketches[q.name] } }); }
    r.fulfill({ json: { dir: "E:/sketches", sketches: Object.keys(sketches).map((n) => ({ name: n, changed: 1 })), templates: [{ id: "blank", name: "Blank" }] } });
  });
  await p.route(/\/api\/arduino\/sketch(\?|$)/, (r) => {
    if (r.request().method() === "POST") { const q = JSON.parse(r.request().postData()); const have = sketches[q.name] || []; for (const f of q.files) { const i = have.findIndex((x) => x.name === f.name); if (i >= 0) have[i] = f; else have.push(f); } sketches[q.name] = have; return r.fulfill({ json: { name: q.name, saved: q.files.map((f) => f.name) } }); }
    const n = new URL(r.request().url()).searchParams.get("name"); r.fulfill(sketches[n] ? { json: { name: n, dir: "E:/sketches/" + n, files: sketches[n] } } : { status: 404, json: { error: "no sketch" } });
  });
  await p.route(/\/api\/arduino\/wiring(\?|$)/, (r) => {
    if (r.request().method() === "POST") { const q = JSON.parse(r.request().postData()); wirings[q.name] = typeof q.wiring === "string" ? JSON.parse(q.wiring) : q.wiring; return r.fulfill({ json: { name: q.name, saved: true, wiring: wirings[q.name] } }); }
    const n = new URL(r.request().url()).searchParams.get("name"); r.fulfill({ json: { name: n, wiring: wirings[n] || null, errors: [] } });
  });
  await p.route("**/api/arduino/libs", (r) => r.fulfill({ json: { libraries: [{ name: "MIDI Library", version: "5.0.2" }] } }));
  await p.route("**/api/arduino/ai/new", (r) => {
    aiNew = JSON.parse(r.request().postData());
    job = { id: 9, kind: "✨ New project", state: "done", lines: ["[ai] answered in 41 s - SynthBridge: SynthBridge.ino, secrets.h + wiring"], result: { mode: "new", name: "SynthBridge", why: "the board as a USB host, Wi-Fi MIDI out", libraries: ["AppleMIDI", "MIDI Library"],
      files: [{ name: "SynthBridge.ino", text: INO.replace(/Synth/g, "SynthBridge") }, { name: "secrets.h", text: "#define WIFI_SSID \"your-network\"\n" }], wiring: JSON.stringify(WIRING) } };
    r.fulfill({ json: job });
  });
  await p.route("**/api/arduino/job", (r) => r.fulfill({ json: job || {} }));
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Arduino && window.H3WiringUi && document.getElementById("cdSketchBtn"), null, { timeout: 60000 });
    await ev(() => { localStorage.setItem("h3.codedock.sketch", "Synth"); localStorage.removeItem("h3.codedock.tabs"); localStorage.setItem("h3.codedock.wireon", "0"); localStorage.setItem("h3.codedock.wiremode", "board"); });
    await p.reload({ waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Arduino && window.H3WiringUi, null, { timeout: 60000 });
    await ev(() => { const d = document.getElementById("codedock"); if (d.classList.contains("dockgone")) toggleDockGone("codedock"); if (d.classList.contains("collapsed")) toggleCollapse("codedock"); d.style.setProperty("--cdh", "900px"); d.style.height = "900px"; d.scrollIntoView(); });
    await p.waitForTimeout(400);
    await ev(() => { if (window.H3QuickPrompt && H3QuickPrompt.isOpen && H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(false); });
    await p.click("#cdSketchBtn"); await p.waitForTimeout(1500);
    // ⚡ Wiring
    await p.click("#cdaWireBtn"); await p.waitForTimeout(900);
    const a = await ev(() => { const box = document.getElementById("cdaWire"); return { shown: box.style.display !== "none", svg: !!box.querySelector("svg.wiring-board"), pins: box.querySelectorAll(".wpin").length, wires: box.querySelectorAll(".wwire").length, text: box.textContent, sk: H3Arduino.sketch() && H3Arduino.sketch().name }; });
    check("📝 Synth ▸ ⚡ Wiring: beside the editor, the board drawn (40 pins + 2 USB-C), 7 wires, the parts by name, ✓ no problems (the sketch uses GPIO 4 + 6)", a.shown && a.svg && a.pins === 42 && a.wires === 7 && /Macro 1/.test(a.text) && /Akai Synthstation 49/.test(a.text) && /No wiring problems/.test(a.text), a);
    await onWire(p, 6); await p.waitForTimeout(250);
    const h = await ev(() => ({ marked: [...document.querySelectorAll("#cdaGutter .wl")].map((x) => +x.textContent), hot: document.querySelectorAll("#cdaWire .wwire.hot").length }));
    check("WIRE -> CODE: the mouse on GPIO6's wire marks the sketch lines that use it (3 LED_PIN =, 7 pinMode, 11 digitalWrite) in the gutter", h.marked.join() === "3,7,11" && h.hot >= 1, h);
    const xy4 = await onWire(p, 4); await p.mouse.click(xy4.x, xy4.y); await p.waitForTimeout(250);
    const c = await ev(() => { const ta = document.getElementById("cdaText"); return ta.value.slice(0, ta.selectionStart).split("\n").length; });
    check("…a click on GPIO4's wire takes the editor to its first line (2: const int MACRO1_PIN = 4)", c === 2, c);
    await ev(() => { const ta = document.getElementById("cdaText"); const i = ta.value.indexOf("pinMode(LED_PIN"); ta.focus(); ta.setSelectionRange(i, i); ta.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
    await p.waitForTimeout(200);
    const k = await ev(() => [...document.querySelectorAll("#cdaWire .wwire.hot")].map((x) => x.dataset.gpio));
    check("CODE -> WIRE: the caret on \"pinMode(LED_PIN, OUTPUT)\" makes GPIO6's wire glow", k.length && k.every((g) => g === "6"), k);
    await p.click('#cdaWire [data-act="mode"][data-m="block"]'); await p.waitForTimeout(300);
    const d = await ev(() => { const box = document.getElementById("cdaWire"); return { svg: !!box.querySelector("svg.wiring-block"), pins: [...box.querySelectorAll(".wpin")].map((x) => x.dataset.pin), kept: localStorage.getItem("h3.codedock.wiremode") }; });
    check("▦ Diagram: only the pins in use (GPIO4, GPIO6, GND, the native USB), kept for next time", d.svg && d.pins.includes("GPIO4") && d.pins.includes("GPIO6") && !d.pins.includes("GPIO7") && d.pins.length <= 6 && d.kept === "block", d);
    await p.click('#cdaWire [data-act="tab"][data-t="parts"]'); await p.waitForTimeout(200);
    const parts = await ev(() => document.querySelector("#cdaWire .cdwlist").textContent);
    await p.click('#cdaWire [data-act="tab"][data-t="wires"]'); await p.waitForTimeout(200);
    const conns = await ev(() => document.querySelectorAll("#cdaWire .wtable tr[data-w]").length);
    check("🧾 Parts (Macro 1, a 220 Ω resistor, the board + jumper wires) and 〰 Connections (7 rows)", /Macro 1/.test(parts) && /220 Ω/.test(parts) && /board \+ jumper wires/.test(parts) && conns === 7, { parts, conns });
    // a wrong pin in the code shows up at once
    await ev(() => { const ta = document.getElementById("cdaText"); ta.value = ta.value.replace("const int LED_PIN = 6;", "const int LED_PIN = 7;"); ta.dispatchEvent(new Event("input")); H3WiringUi.paint(); });
    await p.waitForTimeout(400); await p.click('#cdaWire [data-act="tab"][data-t="checks"]'); await p.waitForTimeout(300);
    const ck = await ev(() => document.querySelector("#cdaWire .cdwlist").textContent);
    check("checks follow the code: LED_PIN changed to 7 -> \"GPIO6 is wired, but the sketch never uses pin 6\" + \"the sketch uses pin 7 … nothing is wired to it\"", /GPIO6 is wired, but the sketch never uses pin 6/.test(ck) && /the sketch uses pin 7/.test(ck), ck);
    await ev(() => { const ta = document.getElementById("cdaText"); ta.value = ta.value.replace("const int LED_PIN = 7;", "const int LED_PIN = 6;"); ta.dispatchEvent(new Event("input")); });
    // ✏ by hand
    await p.click('#cdaWire [data-act="edit"]'); await p.waitForTimeout(200);
    await ev(() => { const t = document.getElementById("cdwJson"); const j = JSON.parse(t.value); j.parts.push({ id: "b2", type: "button", label: "Macro 2" }); j.wires.push({ from: "board.GPIO5", to: "b2.1" }, { from: "b2.2", to: "board.GND" }); t.value = JSON.stringify(j); });
    await p.click('#cdaWire [data-act="savejson"]'); await p.waitForTimeout(600);
    const ed = await ev(() => ({ wires: document.querySelectorAll("#cdaWire .wwire").length, editing: !!document.getElementById("cdwJson") }));
    check("✏ the wiring by hand: a second macro button on GPIO5 saved (9 wires drawn)", ed.wires === 9 && !ed.editing && wirings.Synth.parts.some((x) => x.id === "b2"), ed);
    // ✨ New project
    await p.click("#cdaAiBtn"); await p.waitForTimeout(300);
    await p.fill("#cdiAsk", "write code for a wifi midi controller using esp32 s3 which will interface with an akai synthstation 49");
    await p.click("#cdiNew"); await p.waitForTimeout(2600);
    const n = await ev(() => { const o = document.getElementById("cdiOut"); return { text: o.textContent, svg: !!o.querySelector("svg.wiring"), create: !!o.querySelector('[data-act="create"]') }; });
    check("✨ ＋ New project: the description sent (with the board); the preview names SynthBridge, its two files, AppleMIDI to ⬇, the wiring drawn, ✓ Create",
      aiNew && /akai synthstation 49/.test(aiNew.ask) && /SynthBridge/.test(n.text) && /SynthBridge\.ino/.test(n.text) && /secrets\.h/.test(n.text) && /AppleMIDI/.test(n.text) && n.svg && n.create, { aiNew, n });
    await p.click('#cdiOut [data-act="wmode"][data-m="board"]'); await p.waitForTimeout(200);
    await p.screenshot({ path: "/tmp/wiring483-preview.png" });
    await p.click('#cdiOut [data-act="create"]'); await p.waitForTimeout(2200);
    const cr = await ev(() => ({ sk: H3Arduino.sketch() && H3Arduino.sketch().name, tabs: H3Arduino.state().tabs, wire: H3WiringUi.state().on, svg: !!document.querySelector("#cdaWire svg.wiring") }));
    check("✓ Create: the sketch made (blank, then its files), its wiring saved, opened in tabs with ⚡ Wiring showing it",
      created && created.name === "SynthBridge" && sketches.SynthBridge.some((f) => f.name === "secrets.h") && wirings.SynthBridge && cr.sk === "SynthBridge" && cr.tabs.includes("SynthBridge/secrets.h") && cr.wire && cr.svg, cr);
    await p.screenshot({ path: "/tmp/wiring483.png" });
    // the prompt chat's 💻 Code view: an answer with a sketch + a ```wiring block
    const answer = "Here is the adapter.\n```cpp ChatSynth.ino\n" + INO + "```\n```wiring\n" + JSON.stringify(WIRING) + "\n```\n";
    await ev((t) => { H3Arduino.show(false); H3CodeDock.take(t); }, answer); await p.waitForTimeout(500);
    const cv = await ev(() => ({ tabs: [...document.querySelectorAll("#cdTabs .cdtab")].map((b) => b.textContent), svg: !!document.querySelector("#cdView svg.wiring-board"), btn: document.getElementById("cdToSketch").style.display !== "none", text: document.getElementById("cdView").textContent }));
    check("the chat's 💻 Code view: an answer with a sketch + a ```wiring block - ⚡ wiring.json drawn first (the board, the parts, no problems), 📝 Open as a sketch offered",
      cv.tabs.join() === "ChatSynth.ino,⚡ wiring.json" && cv.svg && cv.btn && /Akai Synthstation 49/.test(cv.text) && /No wiring problems/.test(cv.text), cv);
    await p.click("#cdToSketch"); await p.waitForSelector("#askdlg[open]", { timeout: 5000 });
    const def = await ev(() => document.getElementById("ask_input").value);
    await p.click("#ask_ok"); await p.waitForTimeout(2200);
    const os = await ev(() => ({ sk: H3Arduino.sketch() && H3Arduino.sketch().name, panel: document.getElementById("cdSketch").style.display !== "none", wire: !!document.querySelector("#cdaWire svg.wiring") }));
    check("📝 Open as a sketch: named after its .ino (ChatSynth), made with its file + its wiring, opened in the 📝 panel with ⚡ Wiring",
      def === "ChatSynth" && sketches.ChatSynth && sketches.ChatSynth.some((f) => f.name === "ChatSynth.ino" && /MACRO1_PIN/.test(f.text)) && wirings.ChatSynth && os.sk === "ChatSynth" && os.panel && os.wire, { def, os });
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  await b.close(); await BGC.after(URL_, bgc0);
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
