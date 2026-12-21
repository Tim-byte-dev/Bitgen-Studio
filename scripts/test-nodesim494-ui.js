#!/usr/bin/env node
/* bitGen Studio 3.494.0 in a REAL browser: ▶ SIMULATE in the 🧩 node editor (ext/codedock/cdnodesimui.js + cdnodesim.js) - Tim (21 Dec):
 * "a simulate button". The demo graph (scripts/fixtures/nodes-demo.js) run in the page; with the mouse: hold the fire button, drag the
 * knob; the bench shows the parts, Serial, the variables and the flash; the order traces light as they run; ⏸, ⏻ power cycle (flash
 * kept), a change to the graph restarts it, ■ Stop gives the side back. Screenshot /tmp/nodesim494.png */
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
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  const DEMO = require(require("path").join(__dirname, "fixtures", "nodes-demo.js"));
  await p.route("**/api/arduino/status", (r) => r.fulfill({ json: { cli: "arduino-cli", version: "arduino-cli  Version: 1.5.1", cores: [{ id: "esp32:esp32", version: "3.1.0" }], known: [{ id: "esp32:esp32", name: "ESP32 (Espressif)" }], dir: "E:/sketches", job: null } }));
  await p.route(/\/api\/arduino\/sketches(\?|$)/, (r) => r.fulfill({ json: { dir: "E:/sketches", sketches: [{ name: "Demo", changed: 1 }], templates: [] } }));
  await p.route(/\/api\/arduino\/sketch(\?|$)/, (r) => { if (r.request().method() === "POST") return r.fulfill({ json: { saved: true } }); r.fulfill({ json: { name: "Demo", dir: "E:/sketches/Demo", files: [{ name: "Demo.ino", text: "void setup() {}\nvoid loop() {}\n" }] } }); });
  await p.route(/\/api\/arduino\/nodes(\?|$)/, (r) => r.fulfill({ json: r.request().method() === "POST" ? { saved: true } : { name: "Demo", nodes: DEMO } }));
  await p.route(/\/api\/arduino\/wiring(\?|$)/, (r) => r.fulfill({ json: { name: "Demo", wiring: null, errors: [] } }));
  await p.route("**/api/arduino/libs", (r) => r.fulfill({ json: { libraries: [] } }));
  await p.route("**/api/arduino/job", (r) => r.fulfill({ json: {} }));
  const S = () => ev(() => { const s = H3NodeSimUi.sim(); return { st: H3NodeSimUi.state(), vars: s && s.vars, flash: s && s.flash, serial: s ? s.out.serial.map((x) => x.text) : [], led: s && s.out.led, fet: s && s.out.fet, rgb: s && s.out.rgb }; });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Arduino && window.H3NodeSimUi && document.getElementById("cdSketchBtn"), null, { timeout: 60000 });
    await ev(() => { localStorage.setItem("h3.codedock.sketch", "Demo"); localStorage.removeItem("h3.codedock.tabs"); localStorage.setItem("h3.codedock.nodeson", "0"); });
    await p.reload({ waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3NodeSimUi, null, { timeout: 60000 });
    await ev(() => { const d = document.getElementById("codedock"); if (d.classList.contains("dockgone")) toggleDockGone("codedock"); if (d.classList.contains("collapsed")) toggleCollapse("codedock"); d.scrollIntoView(); if (window.H3QuickPrompt && H3QuickPrompt.isOpen && H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(false); });
    await p.click("#cdSketchBtn"); await p.waitForTimeout(1500);
    await p.click("#cdaNodesBtn"); await p.waitForTimeout(1500);
    await p.click('#cdaNodes [data-act="big"]'); await p.waitForTimeout(800);
    await p.click('#cdaNodes [data-act="sim"]'); await p.waitForTimeout(1200);
    const a = await ev(() => ({ btn: document.querySelector('#cdaNodes [data-act="sim"]').textContent, parts: [...document.querySelectorAll("#cdnSide .cdspart")].map((x) => x.textContent.trim().slice(0, 14)), ser: document.getElementById("cdsSer").textContent, canvas: !!document.querySelector("#cdnSide canvas.cdsscreen"), glow: document.querySelectorAll("#cdnSimFx circle").length }));
    const s0 = await S();
    check("▶ Simulate: ■ Stop in the bar; the bench beside the graph - the LED, the fire button, the knob's slider, the relay, the kick, the accelerometer, the screen; Serial says ready; the LED blinked 3 times and is on (it glows on its node)",
      /Stop/.test(a.btn) && a.parts.some((x) => /status/.test(x)) && a.parts.some((x) => /fire/.test(x)) && a.parts.some((x) => /knob/.test(x)) && a.parts.some((x) => /pump/.test(x)) && a.canvas && /ready/.test(a.ser) && s0.led.on === true && a.glow >= 1, { a, s0 });
    const fire = await (await p.$('#cdnSide [data-press="btn"]')).boundingBox();
    await p.mouse.move(fire.x + fire.width / 2, fire.y + fire.height / 2); await p.mouse.down(); await p.waitForTimeout(200);
    const down = await ev(() => document.querySelector('#cdnSide [data-press="btn"]').classList.contains("down"));
    await p.mouse.up(); await p.waitForTimeout(700);
    const s1 = await S(), scr = await ev(() => { const c = document.querySelector("#cdnSide canvas.cdsscreen"), x = c.getContext("2d").getImageData(10, 10, 60, 16).data; let lit = 0; for (let i = 0; i < x.length; i += 4) if (x[i] > 200) lit++; return lit; });
    check("hold the 🔘 fire button (it goes down) and let go: the interrupt adds 1 - shots 1, saved in flash, the kick ON; the screen draws shots: 1 (white pixels where the text is)", down && s1.vars.shots === 1 && s1.flash.shots === 1 && s1.fet.on === true && scr > 20, { down, s1, scr });
    const knob = await (await p.$('#cdnSide [data-in="pot"]')).boundingBox();
    await p.mouse.click(knob.x + knob.width * 0.9, knob.y + knob.height / 2); await p.waitForTimeout(400);
    const s2 = await S(), sw = await ev(() => getComputedStyle(document.getElementById("cdsRgb")).backgroundColor);
    check("the knob's slider dragged high (past 2000): the If on the knob sends the board's RGB LED green - on the bench and on the board node", JSON.stringify(s2.rgb) === "[0,40,0]" && /rgb\(0, 160, 0\)/.test(sw), { rgb: s2.rgb, sw });
    let lit = 0; for (let k = 0; k < 10 && !lit; k++) { lit = await ev(() => document.querySelectorAll("#cdnTraces .cdntr.hot").length); if (!lit) await p.waitForTimeout(60); }
    check("the order traces that run light up as they run", lit > 0, lit);
    await p.click('#cdnSide [data-sim="run"]'); const t1 = (await S()).st.t; await p.waitForTimeout(500); const t2 = (await S()).st.t;
    await p.click('#cdnSide [data-sim="run"]'); await p.waitForTimeout(400); const t3 = (await S()).st.t;
    check("⏸ stops the clock; ▶ again runs it", Math.abs(t2 - t1) < 1 && t3 > t2, { t1, t2, t3 });
    await p.click('#cdnSide [data-sim="power"]'); await p.waitForTimeout(400);
    const s3 = await S();
    check("⏻ power cycle: everything starts again (shots 0, ready printed again) but the 💾 flash still says shots 1", s3.vars.shots === 0 && s3.flash.shots === 1 && s3.serial[0] === "ready" && s3.st.t < 1500, s3);
    await p.screenshot({ path: "/tmp/nodesim494.png" });
    const before = (await S()).st.t;
    await p.click('#cdaNodes [data-act="style"][data-s="curves"]'); await p.waitForTimeout(300);
    const after = await S();
    await p.click('#cdaNodes [data-act="style"][data-s="pcb"]'); await p.waitForTimeout(300);
    check("a change to the graph restarts the run (the clock from 0, the flash kept)", after.st.t < before && after.flash.shots === 1, { before, after: after.st.t });
    await p.click('#cdaNodes [data-act="sim"]'); await p.waitForTimeout(400);
    const off = await ev(() => ({ btn: document.querySelector('#cdaNodes [data-act="sim"]').textContent, side: document.getElementById("cdnSide").textContent, fx: document.querySelectorAll("#cdnSimFx *").length, hot: document.querySelectorAll("#cdnTraces .hot").length }));
    check("■ Stop: the side shows the node settings + checks again, nothing glows, no lit traces", /Simulate/.test(off.btn) && /Checks/.test(off.side) && off.fx === 0 && off.hot === 0, off);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  await ev(() => { localStorage.setItem("h3.codedock.nodeson", "0"); localStorage.removeItem("h3.codedock.sketch"); localStorage.removeItem("h3.codedock.tabs"); }).catch(() => {});
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
