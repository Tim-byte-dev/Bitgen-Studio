#!/usr/bin/env node
/* bitGen Studio 3.92.0 against the RUNNING app (+ a real browser): the Interactive Transparency's nodes - a node per
 * opacity on the Transparency tool's line (double-click adds, the bar's opacity, a palette grey = its opacity, drag,
 * Delete), Conical / Rectangular + Mirror drawn, Apply to Fill / Outline on a vector shape, ⇄ reverses every node, and
 * the composite shows it. Screenshot /tmp/tn392.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.transpNodes, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, D = E.D;
      E.openDoc(600, 400, "transp392.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 400); });
      const R = E.makeLayer("Box", 600, 400, "shape"); R.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 100, y: 100, w: 400, h: 200, fill: "#ff0000", fillOn: true, stroke: "#0000ff", strokeOn: true, strokeW: 12 });
      D.rasterize(R); E.addLayer(R, "t", false);
      E.setLayer(R, "transparency", (x) => { x.transp = { on: true, type: "linear", u0: 0, v0: 0.5, u1: 1, v1: 0.5, a0: 1, a1: 0, mid: 0.5 }; });
      E.setTool("transparency"); E.refresh(); E.renderOptions();
    });
    await p.waitForTimeout(400);
    const XY = (x, y) => ev(([x, y]) => { const E = window.imageEditorInstance.E, S = E.S, r = E.stage.getBoundingClientRect(); return [r.left + S.panX + x * S.zoom, r.top + S.panY + y * S.zoom]; }, [x, y]);
    const px = (x, y) => ev(([x, y]) => Array.from(window.imageEditorInstance.E.flatten().getContext("2d").getImageData(x, y, 1, 1).data), [x, y]);
    const tp = () => ev(() => { const t = window.imageEditorInstance.E.layer().transp; return { type: t.type, repeat: t.repeat, target: t.target, stops: (t.stops || []).map((q) => [Math.round(q.t * 100), Math.round(q.a * 100)]) }; });
    const box = await ev(() => window.imageEditorInstance.E.transp.line(window.imageEditorInstance.E.layer()).l);
    const my = (box.y0 + box.y1) / 2, mx = (box.x0 + box.x1) / 2;
    const bar0 = await ev(() => { const o = document.getElementById("pcTranspNodes"); return o ? o.textContent : null; });
    const types = await ev(() => [...document.querySelectorAll("[data-tpt]")].map((x) => x.dataset.tpt).join());
    check("the Transparency tool on a faded layer: four types (linear, elliptical, conical, rectangular), '2 nodes'", types === "linear,radial,angle,rectangular" && /2 nodes/.test(bar0 || ""), { types, bar0 });
    let [cx, cy] = await XY(mx, my);
    await p.mouse.click(cx, cy); await p.waitForTimeout(60); await p.mouse.click(cx, cy); await p.waitForTimeout(300);
    let t = await tp();
    check("double-click the line = a new node in the middle at the opacity that was there (50 %), picked", t.stops.length === 3 && Math.abs(t.stops[1][0] - 50) <= 2 && Math.abs(t.stops[1][1] - 50) <= 2 && (await ev(() => window.imageEditorInstance.E.transpNodes.selected())) === 1, t);
    await ev(() => { const a = document.getElementById("tnA"); a.value = "100"; a.dispatchEvent(new Event("change")); }); await p.waitForTimeout(300);
    t = await tp(); const solid = await px(Math.round(mx), 200);
    check("the bar's node opacity 100 %: the middle of the shape is solid red again", t.stops[1][1] === 100 && solid[0] > 245 && solid[1] < 10, { t, solid });
    await ev(() => { const b = document.querySelector('#pcPalChips .c[data-c="#ffffff"]') || document.querySelector('#pcPalChips .c[data-c="#FFFFFF"]'); b.click(); }); await p.waitForTimeout(300);
    t = await tp(); const clear = await px(Math.round(mx), 200);
    check("a white palette colour clicked with the node picked = see-through there (0 %; black would be solid)", t.stops[1][1] === 0 && clear[0] > 245 && clear[1] > 245, { t, clear });
    // drag the node toward the start
    await p.mouse.move(cx, cy); await p.mouse.down(); const [qx] = await XY(box.x0 + (box.x1 - box.x0) * 0.3, my); for (let k = 1; k <= 8; k++) await p.mouse.move(cx + (qx - cx) * k / 8, cy); await p.mouse.up(); await p.waitForTimeout(300);
    t = await tp();
    check("drag the node along the line = its place (30 %)", Math.abs(t.stops[1][0] - 30) <= 2, t);
    // a black palette colour dragged onto the line at 70 % = a solid node there
    const chip = await ev(() => { const b = document.querySelector('#pcPalChips .c[data-c="#000000"]'); const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    const [dx, dy] = await XY(box.x0 + (box.x1 - box.x0) * 0.7, my);
    await p.mouse.move(chip[0], chip[1]); await p.mouse.down(); for (let k = 1; k <= 12; k++) await p.mouse.move(chip[0] + (dx - chip[0]) * k / 12, chip[1] + (dy - chip[1]) * k / 12); await p.mouse.up(); await p.waitForTimeout(400);
    t = await tp();
    check("black dragged from the palette onto the line = a new solid node there (100 %)", t.stops.length === 4 && Math.abs(t.stops[2][0] - 70) <= 2 && t.stops[2][1] === 100, t);
    await p.screenshot({ path: "/tmp/tn392.png" });
    await ev(() => { window.imageEditorInstance.E.transpNodes.select(2); }); await p.locator("#ieStage").focus().catch(() => {}); await p.keyboard.press("Delete"); await p.waitForTimeout(250);
    t = await tp();
    check("Delete = the picked node goes", t.stops.length === 3, t);
    await ev(() => document.getElementById("ptpFlip").click()); await p.waitForTimeout(250);
    t = await tp();
    check("⇄ reverses every node (solid end on the right now, the inner node at 70 %)", t.stops[0][1] === 0 && t.stops[2][1] === 100 && Math.abs(t.stops[1][0] - 70) <= 2, t);
    // Rectangular + Mirror
    await ev(() => document.querySelector('[data-tpt="rectangular"]').click()); await p.waitForTimeout(250);
    await ev(() => { const r = document.getElementById("ptpRep"); r.value = "mirror"; r.dispatchEvent(new Event("change")); }); await p.waitForTimeout(300);
    t = await tp();
    const l = await ev(() => window.imageEditorInstance.E.transp.line(window.imageEditorInstance.E.layer()).l), len = Math.hypot(l.x1 - l.x0, l.y1 - l.y0);
    const pA = await px(Math.round(l.x0 + len * 0.2), Math.round(l.y0)), pB = await px(Math.round(l.x0 + 2), Math.round(l.y0 - len * 0.2 < 105 ? 110 : l.y0 - len * 0.2));
    check("Rectangular + Mirror (drawn pixel by pixel): the type and repeat kept, the shape drawn", t.type === "rectangular" && t.repeat === "mirror" && pA[3] === 255, { t, pA, pB });
    // Apply to: Outline - the fill stays solid, the outline fades
    await ev(() => { document.querySelector('[data-tpt="linear"]').click(); }); await p.waitForTimeout(200);
    await ev(() => { const r = document.getElementById("ptpRep"); r.value = "none"; r.dispatchEvent(new Event("change")); }); await p.waitForTimeout(200);
    await ev(() => { const E = window.imageEditorInstance.E; E.setLayer(E.layer(), "t", (x) => { x.transp = Object.assign({}, x.transp, { stops: [{ t: 0, a: 0 }, { t: 1, a: 0 }], a0: 0, a1: 0 }); }); E.renderOptions(); }); await p.waitForTimeout(250);
    const allClear = await px(300, 200);
    await ev(() => { const r = document.getElementById("ptpTgt"); r.value = "outline"; r.dispatchEvent(new Event("change")); }); await p.waitForTimeout(300);
    const fillIn = await px(300, 200), edge = await px(100, 200);
    check("Apply to Outline (everything 0 %): the fill stays solid red, the blue outline goes", allClear[0] > 245 && allClear[1] > 245 && fillIn[0] > 245 && fillIn[1] < 10 && edge[2] < 60 && edge[0] > 200, { allClear, fillIn, edge });
    await ev(() => { const r = document.getElementById("ptpTgt"); r.value = "fill"; r.dispatchEvent(new Event("change")); }); await p.waitForTimeout(300);
    const fillOut = await px(300, 200), edge2 = await px(100, 200);
    check("Apply to Fill: the fill goes, the blue outline stays", fillOut[0] > 245 && fillOut[1] > 245 && edge2[2] > 200 && edge2[0] < 60, { fillOut, edge2 });
    const und = await ev(() => { const E = window.imageEditorInstance.E; E.undo(); return E.layer().transp.target; });
    check("Ctrl+Z steps back (Outline again)", und === "outline", und);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
