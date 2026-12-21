#!/usr/bin/env node
/* bitGen Studio 3.492.0 in a REAL browser: 🔀 Flow in the 📝 sketch panel (ext/codedock/cdflowui.js + cdflow.js) - Tim (21 Dec): "go with the
 * code dockers flow chart". The server's Arduino side faked with page.route (no arduino-cli here); the page's own code draws and links:
 * click a box = its line, the caret = its box (the chart follows the caret into another function), hover = the gutter marks, ↗ = the
 * called function in another file, typing redraws it. Screenshot /tmp/flow492.png */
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
const INO = [
  "#include <WiFi.h>",                 // 1
  "const int BTN = 4;",                // 2
  "const int LED = 6;",                // 3
  "int count = 0;",                    // 4
  "",                                  // 5
  "void setup() {",                    // 6
  "  pinMode(BTN, INPUT_PULLUP);",     // 7
  "  pinMode(LED, OUTPUT);",           // 8
  "  startWifi();",                    // 9
  "}",                                 // 10
  "",                                  // 11
  "void loop() {",                     // 12
  "  if (digitalRead(BTN) == LOW) {",  // 13
  "    count++;",                      // 14
  "    digitalWrite(LED, HIGH);",      // 15
  "  } else {",                        // 16
  "    digitalWrite(LED, LOW);",       // 17
  "  }",                               // 18
  "  for (int i = 0; i < count; i++) {", // 19
  "    delay(10);",                    // 20
  "  }",                               // 21
  "}",                                 // 22
].join("\n") + "\n";
const NET = "#include <WiFi.h>\nvoid startWifi() {\n  WiFi.begin(\"a\", \"b\");\n  while (WiFi.status() != WL_CONNECTED) delay(100);\n}\n";
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  const sketches = { Blinky: [{ name: "Blinky.ino", text: INO }, { name: "net.cpp", text: NET }] };
  await p.route("**/api/arduino/status", (r) => r.fulfill({ json: { cli: "arduino-cli", version: "arduino-cli  Version: 1.5.1", cores: [{ id: "esp32:esp32", version: "3.1.0" }], known: [{ id: "esp32:esp32", name: "ESP32 (Espressif)" }], dir: "E:/sketches", job: null } }));
  await p.route(/\/api\/arduino\/sketches(\?|$)/, (r) => r.fulfill({ json: { dir: "E:/sketches", sketches: Object.keys(sketches).map((n) => ({ name: n, changed: 1 })), templates: [{ id: "blank", name: "Blank" }] } }));
  await p.route(/\/api\/arduino\/sketch(\?|$)/, (r) => {
    if (r.request().method() === "POST") return r.fulfill({ json: { saved: true } });
    const n = new URL(r.request().url()).searchParams.get("name"); r.fulfill(sketches[n] ? { json: { name: n, dir: "E:/sketches/" + n, files: sketches[n] } } : { status: 404, json: { error: "no sketch" } });
  });
  await p.route(/\/api\/arduino\/wiring(\?|$)/, (r) => r.fulfill({ json: { name: "Blinky", wiring: null, errors: [] } }));
  await p.route("**/api/arduino/libs", (r) => r.fulfill({ json: { libraries: [] } }));
  await p.route("**/api/arduino/job", (r) => r.fulfill({ json: {} }));
  const line = () => ev(() => { const ta = document.getElementById("cdaText"); return ta.value.slice(0, ta.selectionStart).split("\n").length; });
  const file = () => ev(() => { const s = H3Arduino.state(); return s.sk.files[s.cur].name; });
  const caretTo = (needle) => ev((n) => { const ta = document.getElementById("cdaText"); const i = ta.value.indexOf(n); ta.focus(); ta.setSelectionRange(i, i); ta.dispatchEvent(new MouseEvent("click", { bubbles: true })); }, needle);
  /** the middle of a box in the chart, on screen (where a person clicks) */
  const boxAt = (l1, cls) => ev(([l, c]) => { const el = [...document.querySelectorAll("#cdaFlow .fnode")].find((e) => +e.dataset.l1 === l && (!c || e.classList.contains(c))); if (!el) return null; el.scrollIntoView({ block: "center" }); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, [l1, cls]);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Arduino && window.H3FlowUi && document.getElementById("cdSketchBtn"), null, { timeout: 60000 });
    await ev(() => { localStorage.setItem("h3.codedock.sketch", "Blinky"); localStorage.removeItem("h3.codedock.tabs"); localStorage.setItem("h3.codedock.wireon", "0"); localStorage.setItem("h3.codedock.flowon", "0"); });
    await p.reload({ waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Arduino && window.H3FlowUi, null, { timeout: 60000 });
    await ev(() => { const d = document.getElementById("codedock"); if (d.classList.contains("dockgone")) toggleDockGone("codedock"); if (d.classList.contains("collapsed")) toggleCollapse("codedock"); d.style.setProperty("--cdh", "900px"); d.style.height = "900px"; d.scrollIntoView(); });
    await p.waitForTimeout(400);
    await ev(() => { if (window.H3QuickPrompt && H3QuickPrompt.isOpen && H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(false); });
    await p.click("#cdSketchBtn"); await p.waitForTimeout(1500);
    await caretTo("count++");
    await p.click("#cdaFlowBtn"); await p.waitForTimeout(700);
    const a = await ev(() => { const box = document.getElementById("cdaFlow"); return { shown: box.style.display !== "none", svg: !!box.querySelector("svg.flowsvg"), fn: H3FlowUi.state().fn, boxes: box.querySelectorAll(".fnode").length, diamonds: box.querySelectorAll(".fif, .floop").length, kept: localStorage.getItem("h3.codedock.flowon"), btn: document.getElementById("cdaFlowBtn").classList.contains("on"), again: /↺ again/.test(box.textContent) }; });
    check("📝 Blinky ▸ 🔀 Flow: beside the editor, loop() drawn (the caret is in it) - the if and the for as diamonds, ↺ again at the end; kept on", a.shown && a.svg && a.fn === "loop" && a.diamonds === 2 && a.boxes >= 7 && a.again && a.kept === "1" && a.btn, a);
    const hot = await ev(() => [...document.querySelectorAll("#cdaFlow .fnode.hot")].map((e) => e.dataset.l1 + "-" + e.dataset.l2));
    check("CODE -> CHART: the caret on count++ (line 14) makes its box glow (lines 14 - 15)", hot.join() === "14-15", hot);
    let xy = await boxAt(17); await p.mouse.click(xy.x, xy.y); await p.waitForTimeout(250);
    check("CHART -> CODE: a click on the else box takes the editor to line 17 (digitalWrite(LED, LOW))", (await line()) === 17, await line());
    xy = await boxAt(19, "floop"); await p.mouse.move(xy.x, xy.y); await p.waitForTimeout(250);
    const g = await ev(() => [...document.querySelectorAll("#cdaGutter .wl")].map((x) => +x.textContent));
    check("hover the for loop's diamond: its lines (19 - 21) are marked in the gutter", g.join() === "19,20,21", g);
    await p.mouse.move(5, 5); await p.waitForTimeout(200);
    // the chart follows the caret into setup()
    await caretTo("pinMode(LED"); await p.waitForTimeout(300);
    const s = await ev(() => ({ fn: H3FlowUi.state().fn, call: !!document.querySelector('#cdaFlow .fcall[data-fn="startWifi"]') }));
    check("the caret into setup(): the chart becomes setup(), startWifi() a CALL box (a function in net.cpp)", s.fn === "setup" && s.call, s);
    xy = await ev(() => { const el = document.querySelector('#cdaFlow .fgo[data-fn="startWifi"]'); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await p.mouse.click(xy.x, xy.y); await p.waitForTimeout(900);
    const go = { f: await file(), l: await line(), fn: await ev(() => H3FlowUi.state().fn) };
    check("↗ on the call: net.cpp opens at startWifi() (line 2), and the chart is startWifi() - its while loop", go.f === "net.cpp" && go.l === 2 && go.fn === "startWifi" && await ev(() => !!document.querySelector("#cdaFlow .floop")), go);
    // pick a function from the list
    await ev(() => H3Arduino.go({ file: "Blinky.ino", line: 7, col: 1, own: true, here: true })); await p.waitForTimeout(900);
    await p.selectOption("#cdfPick", "loop"); await p.waitForTimeout(300);
    await caretTo("pinMode(BTN"); await p.waitForTimeout(300);
    check("pick loop() in the list: it stays loop() while the caret is in setup()", (await ev(() => H3FlowUi.state().fn)) === "loop");
    await p.selectOption("#cdfPick", ""); await p.waitForTimeout(300);
    // typing redraws it
    await ev(() => { const ta = document.getElementById("cdaText"); const i = ta.value.indexOf("  startWifi();"); ta.focus(); ta.setSelectionRange(i, i); });
    await p.keyboard.type("  if (count > 3) Serial.println(count);\n"); await p.waitForTimeout(900);
    const t = await ev(() => ({ fn: H3FlowUi.state().fn, ifs: document.querySelectorAll("#cdaFlow .fif").length, txt: document.getElementById("cdaFlow").textContent }));
    check("typing an if into setup() redraws the chart (after a short pause) - a new diamond: count > 3 ?", t.fn === "setup" && t.ifs === 1 && /count > 3 \?/.test(t.txt), t);
    await p.screenshot({ path: "/tmp/flow492.png" });
    await ev(() => document.getElementById("cdaFlow").scrollIntoView()); await (await p.$("#cdaFlow")).screenshot({ path: "/tmp/flow492-pane.png" });
    // off
    await p.click("#cdaFlowBtn"); await p.waitForTimeout(200);
    check("🔀 again: the pane goes; kept off", await ev(() => document.getElementById("cdaFlow").style.display === "none" && localStorage.getItem("h3.codedock.flowon") === "0"));
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  await ev(() => { localStorage.setItem("h3.codedock.flowon", "0"); localStorage.removeItem("h3.codedock.sketch"); localStorage.removeItem("h3.codedock.tabs"); }).catch(() => {});
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
