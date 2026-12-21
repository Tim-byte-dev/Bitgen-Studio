#!/usr/bin/env node
/* bitGen Studio 3.495.0 in a REAL browser: 🔢 BUS EXPANDERS in 🧩 Nodes - Tim (21 Dec): "1 line into board and 1 line to the registers
 * board". With the mouse: ＋ Add an MCP23017 and an LED, the board's I²C bus dragged to the expander (one wide trace), the expander's GPA3 to
 * the LED; ⚙ Make the code. Then the fixture with every expander, drawn as PCB traces. Screenshot /tmp/expand495.png */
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
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  const sketches = { Gun: [{ name: "Gun.ino", text: "void setup() {}\nvoid loop() {}\n" }], Old: [{ name: "Old.ino", text: "// my own code\nconst int LED = 2;\nvoid setup() { pinMode(LED, OUTPUT); }\nvoid loop() { digitalWrite(LED, HIGH); delay(500); digitalWrite(LED, LOW); delay(500); }\n" }] };
  const posts = { sketch: [], nodes: [], wiring: [] };
  await p.route("**/api/arduino/status", (r) => r.fulfill({ json: { cli: "arduino-cli", version: "arduino-cli  Version: 1.5.1", cores: [{ id: "esp32:esp32", version: "3.1.0" }], known: [{ id: "esp32:esp32", name: "ESP32 (Espressif)" }], dir: "E:/sketches", job: null } }));
  await p.route(/\/api\/arduino\/sketches(\?|$)/, (r) => r.fulfill({ json: { dir: "E:/sketches", sketches: Object.keys(sketches).map((n) => ({ name: n, changed: 1 })), templates: [{ id: "blank", name: "Blank" }] } }));
  await p.route(/\/api\/arduino\/sketch(\?|$)/, (r) => {
    if (r.request().method() === "POST") { const q = JSON.parse(r.request().postData()); posts.sketch.push(q); for (const f of q.files || []) { const have = sketches[q.name], i = have.findIndex((x) => x.name === f.name); if (i >= 0) have[i].text = f.text; else have.push(f); } return r.fulfill({ json: { saved: true } }); }
    const n = new URL(r.request().url()).searchParams.get("name"); r.fulfill(sketches[n] ? { json: { name: n, dir: "E:/sketches/" + n, files: sketches[n] } } : { status: 404, json: { error: "no sketch" } });
  });
  await p.route(/\/api\/arduino\/nodes(\?|$)/, (r) => { if (r.request().method() === "POST") { posts.nodes.push(JSON.parse(r.request().postData())); return r.fulfill({ json: { saved: true } }); } r.fulfill({ json: { name: "x", nodes: null } }); });
  await p.route(/\/api\/arduino\/wiring(\?|$)/, (r) => { if (r.request().method() === "POST") { posts.wiring.push(JSON.parse(r.request().postData())); return r.fulfill({ json: { saved: true } }); } r.fulfill({ json: { name: "x", wiring: null, errors: [] } }); });
  await p.route("**/api/arduino/libs", (r) => r.fulfill({ json: { libraries: [] } }));
  await p.route("**/api/arduino/job", (r) => r.fulfill({ json: {} }));
  const st = () => ev(() => H3NodesUi.state());
  /** the middle of a pad on screen: node by type (+ which one), port id, in / out */
  const pad = (type, port, dir, nth) => ev(([t, pt, d, k]) => { const g = H3NodesUi.graph(), ns = g.nodes.filter((n) => n.type === t), n = ns[k || 0]; const el = document.querySelector(`#cdnNodes [data-n="${n.id}"][data-p="${pt}"][data-port="${d}"]`); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, [type, port, dir, nth]);
  const dragWire = async (a, z) => { await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move((a.x + z.x) / 2, (a.y + z.y) / 2, { steps: 4 }); await p.mouse.move(z.x, z.y, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(400); };
  const addBySearch = async (word) => { await p.click('#cdaNodes [data-act="add"]'); await p.waitForTimeout(150); await p.fill("#cdnSearch input", word); await p.waitForTimeout(150); await p.keyboard.press("Enter"); await p.waitForTimeout(400); };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Arduino && window.H3NodesUi && document.getElementById("cdSketchBtn"), null, { timeout: 60000 });
    await ev(() => { localStorage.setItem("h3.codedock.sketch", "Gun"); localStorage.removeItem("h3.codedock.tabs"); localStorage.setItem("h3.codedock.nodeson", "0"); });
    await p.reload({ waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3NodesUi, null, { timeout: 60000 });
    await ev(() => { const d = document.getElementById("codedock"); if (d.classList.contains("dockgone")) toggleDockGone("codedock"); if (d.classList.contains("collapsed")) toggleCollapse("codedock"); d.scrollIntoView(); if (window.H3QuickPrompt && H3QuickPrompt.isOpen && H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(false); });
    await p.click("#cdSketchBtn"); await p.waitForTimeout(1500);
    await p.click("#cdaNodesBtn"); await p.waitForTimeout(1200);
    await p.click('#cdaNodes [data-act="big"]'); await p.waitForTimeout(500);
    await addBySearch("mcp");
    await addBySearch("led");
    const title = (t) => ev((tt) => { const n = H3NodesUi.graph().nodes.find((x) => x.type === tt); const el = document.querySelector(`#cdnNodes [data-drag="${n.id}"]`); const r = el.getBoundingClientRect(); return { x: r.left + 30, y: r.top + 8 }; }, t);
    const moveTo = async (t, wx, wy) => { const a = await title(t); const z = await ev(([x, y]) => H3NodesUi.toScreen(x, y), [wx + 30, wy + 8]); await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(z.x, z.y, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(300); };
    const bx = await ev(() => H3NodesUi.graph().nodes.find((n) => n.type === "board"));
    await moveTo("mcp23017", bx.x + 420, bx.y);
    await moveTo("led", bx.x + 760, bx.y);
    await ev(() => H3NodesUi.fit()); await p.waitForTimeout(300);
    check("＋ Add, \"mcp\": an 🔢 MCP23017 (named io, 16 pads + INT); \"led\": an LED", await ev(() => { const g = H3NodesUi.graph(), m = g.nodes.find((n) => n.type === "mcp23017"); return !!m && m.props.name === "io" && document.querySelectorAll(`#cdnNodes [data-n="${m.id}"][data-port="out"]`).length === 16 && g.nodes.some((n) => n.type === "led"); }));
    await dragWire(await pad("board", "i2c", "out"), await pad("mcp23017", "bus", "in"));
    await dragWire(await pad("mcp23017", "P3", "out"), await pad("led", "pin", "in"));
    await p.waitForTimeout(500);
    const w = await ev(() => { const g = H3NodesUi.graph(), T = H3NodesUi.traces(); const i = g.links.findIndex((l) => l.from.port === "i2c"); const t = T.find((x) => x.id === "L" + i); return { links: g.links.length, bus: !!t && t.ok, wide: document.querySelectorAll(`#cdnTraces .k-i2c[data-link="${i}"]`).length, checks: N3() }; function N3() { return H3Nodes.check(g, H3Arduino.target().P).map((c) => c.msg); } });
    check("the board's I²C bus dragged to the expander - ONE wide trace; its GPA3 to the LED; nothing to fix", w.links === 2 && w.bus && w.wide >= 1 && w.checks.length === 0, w);
    posts.sketch.length = 0;
    await p.click('#cdaNodes [data-act="make"]'); await p.waitForTimeout(1500);
    const ino = posts.sketch.length ? (posts.sketch[posts.sketch.length - 1].files || []).find((f) => f.name === "Gun.ino") : null;
    check("⚙ Make the code: the MCP23017's class, io at 0x20 begun after Wire, the LED as io's pin 3", !!ino && /class BgMcp23017/.test(ino.text) && /BgMcp23017 io\(0x20\);/.test(ino.text) && /const uint32_t LED_IO = 3;/.test(ino.text) && /io\.mode\(LED_IO, OUTPUT\);/.test(ino.text), ino && ino.text.slice(0, 600));
    // the fixture with every expander, drawn
    const X = require(require("path").join(__dirname, "fixtures", "nodes-expanders.js"));
    await ev((g) => { const G = H3NodesUi.graph(); G.nodes = g.nodes; G.links = g.links; }, X);
    await p.click('#cdaNodes [data-act="style"][data-s="curves"]'); await p.waitForTimeout(200); await p.click('#cdaNodes [data-act="style"][data-s="pcb"]'); await p.waitForTimeout(900);
    await ev(() => H3NodesUi.fit()); await p.waitForTimeout(300);
    const r = await ev(() => { const T = H3NodesUi.traces(); return { n: T.length, ok: T.filter((t) => t.ok).length, sr: document.querySelectorAll("#cdnTraces .k-sr").length }; });
    check("every expander (MCP23017 + INT, PCF8574, two chained 595s): all its traces routed, the ⇶ 595 bus and the chain drawn as wide bus traces", r.n === X.links.length && r.ok === r.n && r.sr >= 2, r);
    await p.screenshot({ path: "/tmp/expand495.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  await ev(() => { localStorage.setItem("h3.codedock.nodeson", "0"); localStorage.removeItem("h3.codedock.sketch"); localStorage.removeItem("h3.codedock.tabs"); }).catch(() => {});
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
