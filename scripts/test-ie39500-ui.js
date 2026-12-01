#!/usr/bin/env node
/* bitGen Studio 3.95.0 against the RUNNING app (+ a real browser): the Variable Outline tool (a width node clicked on and
 * dragged out, a preset, double-click removes, Even), Artistic Media's Brush (an arrow brush drawn along a stroke, ＋ a
 * shape saved as a brush, ↝ the picked line brushed), LiveSketch (a stroke, one carrying it on, one along it, one far off)
 * and the Shape tool's elastic mode. Screenshot /tmp/vl395.png */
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
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.varline && window.imageEditorInstance.E.artBrush, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, Q = window.PCPath;
      E.openDoc(600, 400, "var395.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 400); });
      E.vline.once("t", () => { const L = E.vline.newLine({ closed: false, op: "add", pts: [Q.anchor(100, 200), Q.anchor(500, 200)] }, "Line", { strokeW: 8, strokeOn: true, stroke: "#000000", fillOn: false }); E.D.rasterize(L); });
      E.setTool("varline"); E.renderOptions();
    });
    await p.waitForTimeout(300);
    const XY = (x, y) => ev(([x, y]) => { const E = window.imageEditorInstance.E, S = E.S, r = E.stage.getBoundingClientRect(); return [r.left + S.panX + x * S.zoom, r.top + S.panY + y * S.zoom]; }, [x, y]);
    const alpha = (x, y) => ev(([x, y]) => window.imageEditorInstance.E.layer().canvas.getContext("2d").getImageData(x, y, 1, 1).data[3], [x, y]);
    const vw = () => ev(() => { const l = window.imageEditorInstance.E.layer().shape.line; return l && l.vw ? l.vw.map((n) => [Math.round(n.t * 100), n.w]) : null; });
    async function drag(pts, steps) { const s = []; for (const [x, y] of pts) s.push(await XY(x, y)); await p.mouse.move(s[0][0], s[0][1]); await p.mouse.down(); for (let i = 1; i < s.length; i++) for (let k = 1; k <= (steps || 8); k++) await p.mouse.move(s[i - 1][0] + (s[i][0] - s[i - 1][0]) * k / (steps || 8), s[i - 1][1] + (s[i][1] - s[i - 1][1]) * k / (steps || 8)); await p.mouse.up(); await p.waitForTimeout(250); }
    // the Variable Outline tool
    const tools = await ev(() => ({ f10: document.querySelector('.ietool[data-group="f10"]').dataset.tools, f5: document.querySelector('.ietool[data-group="f5"]').dataset.tools }));
    check("the tool column: Variable Outline with the Shape tool (F10), LiveSketch last in F5", /shapetool,varline/.test(tools.f10) && /cmedia,livesketch$/.test(tools.f5), tools);
    await drag([[300, 200], [300, 240]]);
    let v = await vw();
    const mid = await alpha(300, 232), side = await alpha(150, 222);
    check("a press on the outline adds a width node there, dragged out 40 px = × 10 (80 px wide in the middle), thin near the ends", v && v.length === 3 && Math.abs(v[1][0] - 50) <= 1 && Math.abs(v[1][1] - 10) < 0.3 && mid > 200 && side === 0, { v, mid, side });
    const u0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await ev(() => document.querySelector('[data-vwp="taper"]').click()); await p.waitForTimeout(250);
    v = await vw();
    check("the Taper preset: thin at both ends, wide in the middle (one undo step)", v && v.length === 3 && v[0][1] === 0.1 && v[1][1] === 1.4 && (await ev(() => window.imageEditorInstance.E.S.undo.length)) === u0 + 1, v);
    const [nx, ny] = await XY(300, 200); await p.mouse.click(nx, ny); await p.waitForTimeout(60); await p.mouse.click(nx, ny); await p.waitForTimeout(300);
    v = await vw();
    check("double-click a width node = it goes (the two ends stay)", v && v.length === 2, v);
    await ev(() => { window.imageEditorInstance.E.renderOptions(); document.getElementById("vwOff").click(); }); await p.waitForTimeout(250);
    check("✕ Even: back to an even outline", (await vw()) === null);
    // Artistic Media ▸ Brush
    await ev(() => { const E = window.imageEditorInstance.E; E.setTool("cmedia"); E.renderOptions(); });
    await p.waitForTimeout(200);
    await ev(() => { const m = document.getElementById("cdMM"); m.value = "brush"; m.dispatchEvent(new Event("change")); }); await p.waitForTimeout(200);
    await ev(() => { const w = document.getElementById("cdMW"); w.value = "40"; w.dispatchEvent(new Event("change")); const s = document.getElementById("cdMB"); s.value = "arrow"; s.dispatchEvent(new Event("change")); });
    await p.waitForTimeout(200);
    const brushes = await ev(() => [...document.querySelectorAll("#cdMB option")].map((o) => o.value).join());
    await drag([[100, 320], [300, 320], [500, 320]], 10);
    const ab = await ev(() => { const L = window.imageEditorInstance.E.layer(); return { mode: L.shape.media && L.shape.media.o.mode, brush: L.shape.media && L.shape.media.o.brush, name: L.name }; });
    const head = await alpha(440, 330), shaft = await alpha(200, 330), on = await alpha(200, 320);
    check("Artistic Media ▸ Brush: the brush list (Brush … Bubbles); an Arrow brush drawn along the stroke - its head wide at the end, the shaft thin", /brush,dry,ribbon,rope,arrow,ink,bubbles/.test(brushes) && ab.mode === "brush" && ab.brush === "arrow" && head > 200 && shaft === 0 && on > 200, { brushes, ab, head, shaft, on });
    await p.screenshot({ path: "/tmp/vl395.png" });
    // ＋ a shape as a brush
    await ev(() => { const E = window.imageEditorInstance.E, D = E.D, R = E.makeLayer("Leaf", 600, 400, "shape"); R.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "ellipse", x: 20, y: 20, w: 80, h: 20, fill: "#00aa00" }); D.rasterize(R); E.addLayer(R, "t", false); E.renderOptions(); });
    await p.waitForTimeout(200);
    await ev(() => { try { localStorage.removeItem("pc.artbrush"); } catch (e) { /* fine */ } document.getElementById("cdMBSave").click(); }); await p.waitForTimeout(200);
    const saved = await ev(() => ({ sel: document.getElementById("cdMB").value, n: JSON.parse(localStorage.getItem("pc.artbrush") || "[]").length }));
    check("＋ the picked shape saved as a brush of your own (★, picked in the list)", saved.n === 1 && saved.sel === "my:Leaf", saved);
    // ↝ brush the picked line
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((l) => l.name === "Line")); E.renderOptions(); document.getElementById("cdMBApply").click(); });
    await p.waitForTimeout(300);
    const ap = await ev(() => { const L = window.imageEditorInstance.E.layer(); return { name: L.name, mode: L.shape.media && L.shape.media.o.mode, brush: L.shape.media && L.shape.media.o.brush, fill: L.shape.fillOn }; });
    const leafMid = await alpha(300, 200), leafEnd = await alpha(300, 216);
    check("↝ the picked line brushed with it: its path is now the stroke, the leaf laid along it (40 px across in the middle)", ap.name === "Line" && ap.mode === "brush" && ap.brush === "my:Leaf" && ap.fill && leafMid > 200 && leafEnd > 100, { ap, leafMid, leafEnd });
    // LiveSketch
    await ev(() => { const E = window.imageEditorInstance.E; E.setTool("livesketch"); E.renderOptions(); }); await p.waitForTimeout(200);
    const nLay = async () => ev(() => window.imageEditorInstance.E.S.layers.filter((l) => l.shape && l.shape.lsk).length);
    const lskN = async () => ev(() => { const L = window.imageEditorInstance.E.layer(); return L.shape && L.shape.lsk ? L.shape.lsk.pts.length : 0; });
    await drag([[50, 60], [120, 70], [200, 60]], 10);
    const n1 = await nLay(), p1 = await lskN();
    await drag([[204, 61], [260, 80], [320, 70]], 10);
    const n2 = await nLay(), p2 = await lskN(), ends = await ev(() => { const s = window.imageEditorInstance.E.layer().shape.lsk.pts; return [s[0], s[s.length - 1]]; });
    check("LiveSketch: a stroke = a smooth curve; one started at its end carries it on (the same curve, longer, 50 → 320)", n1 === 1 && n2 === 1 && p2 > p1 && Math.abs(ends[0][0] - 50) < 3 && Math.abs(ends[1][0] - 320) < 3, { n1, n2, p1, p2, ends });
    const yBefore = await ev(() => { const s = window.imageEditorInstance.E.layer().shape.lsk.pts; return s.reduce((a, q) => (Math.abs(q[0] - 120) < Math.abs(a[0] - 120) ? q : a))[1]; });
    await drag([[60, 80], [120, 82], [190, 80]], 10);
    const yAfter = await ev(() => { const s = window.imageEditorInstance.E.layer().shape.lsk.pts; return s.reduce((a, q) => (Math.abs(q[0] - 120) < Math.abs(a[0] - 120) ? q : a))[1]; });
    check("…one drawn along it pulls it there (Adjust) - no new curve", (await nLay()) === 1 && yAfter > yBefore + 2, { yBefore, yAfter });
    await drag([[100, 380], [300, 385]], 8);
    check("…one far off is a new curve", (await nLay()) === 2);
    // the Shape tool's elastic mode
    await ev(() => {
      const E = window.imageEditorInstance.E, Q = window.PCPath;
      E.vline.once("t", () => { const L = E.vline.newLine({ closed: false, op: "add", pts: [Q.anchor(100, 300), Q.anchor(200, 300), Q.anchor(300, 300)] }, "Elastic", { strokeW: 2, strokeOn: true, fillOn: false }); E.D.rasterize(L); });
      E.setTool("shapetool"); E.renderOptions(); document.getElementById("vlAll").click(); E.renderOptions();
      if (!E.S.vlElastic) document.getElementById("vlElastic").click();
    });
    await p.waitForTimeout(250);
    await drag([[100, 300], [100, 340]], 8);
    const el = await ev(() => window.imageEditorInstance.E.layer().shape.path.subs[0].pts.map((a) => Math.round(a.y)));
    const dh = el[0] - 300;
    check("⥈ elastic mode: all three nodes picked, the held one moves the most, the others less the further they are (× 0.575, × 0.15)", dh > 25 && Math.abs((el[1] - 300) - 0.575 * dh) <= 1.5 && Math.abs((el[2] - 300) - 0.15 * dh) <= 1.5, el);
    await ev(() => { const E = window.imageEditorInstance.E; if (E.S.vlElastic) { E.renderOptions(); document.getElementById("vlElastic").click(); } });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
