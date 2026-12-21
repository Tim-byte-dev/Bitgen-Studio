#!/usr/bin/env node
/* bitGen Studio 3.493.0 in a REAL browser: 🧩 NODES in the 📝 sketch panel (ext/codedock/cdnodesui.js + cdnodes.js + cdpcb.js) - Tim (21 Dec):
 * "a nodes pack visual style option in codes similar to comfyui nodes … a node for esp32 boards, and hardware" + "wires could look like a
 * pcb, with vias". The server's Arduino side faked with page.route; the page's own code draws, routes and writes. With the mouse: ＋ Add
 * through the search, wires dragged pad to pad (a wrong one refused), a setting changed, ⚙ Make the code (the .ino + ⚡ wiring written,
 * nodes.json saved), curves / PCB, a trace deleted and undone, a sketch not made by nodes asks first. Screenshot /tmp/nodes493.png */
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
    await ev(() => { localStorage.setItem("h3.codedock.sketch", "Gun"); localStorage.removeItem("h3.codedock.tabs"); localStorage.setItem("h3.codedock.nodeson", "0"); localStorage.setItem("h3.codedock.wireon", "0"); localStorage.setItem("h3.codedock.flowon", "0"); });
    await p.reload({ waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Arduino && window.H3NodesUi, null, { timeout: 60000 });
    await ev(() => { const d = document.getElementById("codedock"); if (d.classList.contains("dockgone")) toggleDockGone("codedock"); if (d.classList.contains("collapsed")) toggleCollapse("codedock"); d.scrollIntoView(); if (window.H3QuickPrompt && H3QuickPrompt.isOpen && H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(false); });
    await p.click("#cdSketchBtn"); await p.waitForTimeout(1500);
    await p.click("#cdaNodesBtn"); await p.waitForTimeout(1200);
    const a = await ev(() => ({ shown: document.getElementById("cdaNodes").style.display !== "none", code: document.querySelector("#cdSketch .cdasplit").style.display, types: H3NodesUi.graph().nodes.map((n) => n.type).join(), pads: document.querySelectorAll("#cdnNodes .cdnpad[data-port='out'][data-p^='G']").length, kept: localStorage.getItem("h3.codedock.nodeson") }));
    check("📝 Gun ▸ 🧩 Nodes: the node editor in place of the code; a new graph - the board (36 GPIO pads), ▶ On start, ↺ Every loop; kept on", a.shown && a.code === "none" && a.types === "board,start,loop" && a.pads === 36 && a.kept === "1", a);
    await p.click('#cdaNodes [data-act="big"]'); await p.waitForTimeout(500);
    check("⤢ the whole window", await ev(() => document.getElementById("cdaNodes").classList.contains("big")));
    await addBySearch("led");
    await addBySearch("turn on");
    check("＋ Add, type \"led\" + Enter, then \"turn on\": a 💡 LED (named led) and a ⏻ Turn on / off on the board", await ev(() => { const g = H3NodesUi.graph(); return g.nodes.some((n) => n.type === "led" && n.props.name === "led") && g.nodes.some((n) => n.type === "onoff"); }));
    // move them apart so the traces have room: drag their title bars to places on the board
    const title = (t) => ev((tt) => { const n = H3NodesUi.graph().nodes.find((x) => x.type === tt); const el = document.querySelector(`#cdnNodes [data-drag="${n.id}"]`); const r = el.getBoundingClientRect(); return { x: r.left + 30, y: r.top + 8 }; }, t);
    const moveTo = async (t, wx, wy) => { const a = await title(t); const z = await ev(([x, y]) => H3NodesUi.toScreen(x, y), [wx + 30, wy + 8]); await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(z.x, z.y, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(300); };
    const bx = await ev(() => H3NodesUi.graph().nodes.find((n) => n.type === "board"));
    await moveTo("led", bx.x + 450, bx.y + 20);
    await moveTo("onoff", bx.x - 300, bx.y + 360);
    await ev(() => H3NodesUi.fit()); await p.waitForTimeout(300);
    // wires, with the mouse
    await dragWire(await pad("board", "G2", "out"), await pad("led", "pin", "in"));
    await dragWire(await pad("led", "dev", "out"), await pad("onoff", "dev", "in"));
    await dragWire(await pad("start", "then", "out"), await pad("onoff", "in", "in"));
    await p.waitForTimeout(500);
    const w = await ev(() => { const g = H3NodesUi.graph(), T = H3NodesUi.traces(); return { links: g.links.map((l) => g.nodes.find((n) => n.id === l.from.node).type + "." + l.from.port + ">" + g.nodes.find((n) => n.id === l.to.node).type + "." + l.to.port), ok: T.filter((t) => t.ok).length, layers: T.map((t) => [...new Set(t.pts.map((q) => q[2]))].join("")), paths: document.querySelectorAll("#cdnTraces .cdntr.l0, #cdnTraces .cdntr.l1").length }; });
    if (process.env.DBG) console.log(JSON.stringify(await ev(() => ({ nodes: H3NodesUi.graph().nodes.map((n) => [n.type, n.x, n.y, H3NodesUi.layoutOf(n).w, H3NodesUi.layoutOf(n).h]), tr: H3NodesUi.traces().map((t) => [t.id, t.ok]) }))));
    check("three wires dragged pad to pad (board GPIO2 -> the LED, the LED -> ⏻, ▶ On start -> ⏻): routed as PCB traces", w.links.length === 3 && w.links.includes("board.G2>led.pin") && w.links.includes("led.dev>onoff.dev") && w.links.includes("start.then>onoff.in") && w.ok === 3 && w.paths >= 3, w);
    const lay = await ev(() => { const g = H3NodesUi.graph(), T = H3NodesUi.traces(); const of = (k) => { const i = g.links.findIndex((l) => l.from.port === k); const t = T.find((x) => x.id === "L" + i); return t.pts.slice(2, -2).map((q) => q[2]); }; return { copper: of("G2"), order: of("then"), device: of("dev") }; });
    check("the layers: the copper (GPIO2) and the order wire on the TOP layer, the device wire on the BOTTOM (vias only where one must cross)", lay.copper.filter((x) => x === 0).length >= lay.copper.length / 2 && lay.order.filter((x) => x === 0).length >= lay.order.length / 2 && lay.device.filter((x) => x === 1).length >= lay.device.length / 2, lay);
    await dragWire(await pad("led", "dev", "out"), await pad("onoff", "in", "in"));
    const bad = await ev(() => ({ n: H3NodesUi.graph().links.length, say: document.getElementById("cdnSaved").textContent }));
    check("a wrong wire (a device into an order ▶ input) is refused and says why", bad.n === 3 && /device cannot go into order/.test(bad.say), bad);
    // a setting
    const oo = await title("onoff"); await p.mouse.click(oo.x + 40, oo.y); await p.waitForTimeout(300);
    await p.selectOption('#cdnSide select[data-prop="on"]', "off"); await p.waitForTimeout(900);
    check("click the ⏻ node: its settings on the right; \"turn\" set to off", await ev(() => H3NodesUi.graph().nodes.find((n) => n.type === "onoff").props.on === "off"));
    // ⚙ make the code
    posts.sketch.length = 0; posts.wiring.length = 0;
    await p.click('#cdaNodes [data-act="make"]'); await p.waitForTimeout(1500);
    const ino = posts.sketch.length ? (posts.sketch[posts.sketch.length - 1].files || []).find((f) => f.name === "Gun.ino") : null, wr = posts.wiring[0];
    check("⚙ Make the code: Gun.ino written from the nodes (the mark, the LED's pin, ▶ On start turns it off) and ⚡ wiring.json (the LED + its resistor on GPIO2)",
      !!ino && ino.text.includes(H3NodesMark()) && /const int LED_PIN = 2;/.test(ino.text) && /void setup\(\) \{[\s\S]*digitalWrite\(LED_PIN, LOW\);[\s\S]*\}/.test(ino.text) && wr && wr.name === "Gun" && JSON.stringify(wr.wiring).includes('"from":"board.GPIO2","to":"led_r.1"'), { ino: ino && ino.text, wr });
    check("…and nodes.json saved with the graph", posts.nodes.length > 0 && posts.nodes[posts.nodes.length - 1].nodes.links.length === 3 && posts.nodes[posts.nodes.length - 1].name === "Gun");
    // curves and back
    await p.click('#cdaNodes [data-act="style"][data-s="curves"]'); await p.waitForTimeout(400);
    const cv = await ev(() => ({ curves: document.querySelectorAll("#cdnTraces .cdntr.curve").length, vias: document.querySelectorAll("#cdnTraces .cdnvia").length, style: H3NodesUi.state().style }));
    await p.click('#cdaNodes [data-act="style"][data-s="pcb"]'); await p.waitForTimeout(600);
    check("〰 Curves: the wires as curves (no vias); ▤ PCB again: traces", cv.curves === 3 && cv.vias === 0 && cv.style === "curves" && (await st()).style === "pcb" && await ev(() => document.querySelectorAll("#cdnTraces .cdntr.l0, #cdnTraces .cdntr.l1").length >= 3), cv);
    // a trace: click + Delete, then undo
    const tp = await ev(() => { const el = document.querySelector("#cdnTraces .cdntr.l1, #cdnTraces .cdntr.l0"); const L = el.getTotalLength(), q = el.getPointAtLength(L / 2), m = el.getScreenCTM(); return { x: q.x * m.a + m.e, y: q.y * m.d + m.f }; });
    await p.mouse.click(tp.x, tp.y); await p.waitForTimeout(200); const selL = (await st()).selLink;
    await p.keyboard.press("Delete"); await p.waitForTimeout(400); const afterDel = (await st()).links;
    await p.keyboard.press("Control+z"); await p.waitForTimeout(500);
    check("click a trace (it lights up) + Delete: the wire gone; Ctrl+Z: back", selL >= 0 && afterDel === 2 && (await st()).links === 3, { selL, afterDel, now: (await st()).links });
    await p.screenshot({ path: "/tmp/nodes493.png" });
    // a sketch not made by nodes: ⚙ asks first
    await p.click('#cdaNodes [data-act="big"]'); await p.waitForTimeout(200);
    await p.click("#cdaNodesBtn"); await p.waitForTimeout(300);
    await p.selectOption("#cdaPick", "Old"); await p.waitForTimeout(1500);
    await p.click("#cdaNodesBtn"); await p.waitForTimeout(1500);
    const note = await ev(() => document.getElementById("cdnNote").textContent);
    posts.sketch.length = 0;
    await p.click('#cdaNodes [data-act="make"]'); await p.waitForTimeout(500);
    const asked = await ev(() => { const d = document.getElementById("notedlg"); return !!(d && d.open && /was not made from these nodes/.test(d.textContent)); });
    await p.keyboard.press("Escape"); await p.waitForTimeout(500);
    check("a sketch whose code was not made by nodes: a note says so, and ⚙ Make the code ASKS first - Cancel writes nothing", /was not made from nodes/.test(note) && asked && posts.sketch.length === 0, { note, asked, posts: posts.sketch.length });
    await p.click("#cdaNodesBtn"); await p.waitForTimeout(300);
    check("🧩 again: the code editor back; kept off", await ev(() => document.getElementById("cdaNodes").style.display === "none" && document.querySelector("#cdSketch .cdasplit").style.display === "" && localStorage.getItem("h3.codedock.nodeson") === "0"));
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  await ev(() => { localStorage.setItem("h3.codedock.nodeson", "0"); localStorage.removeItem("h3.codedock.sketch"); localStorage.removeItem("h3.codedock.tabs"); }).catch(() => {});
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
function H3NodesMark() { return "// Made by bitGen 🧩 Nodes"; }
