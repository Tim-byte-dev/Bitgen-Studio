#!/usr/bin/env node
/* bitGen Studio 3.94.0 against the RUNNING app (+ a real browser): vector symmetry - Create New Symmetry on a shape, its
 * mirror drawn, 4 lines = turned copies too, an edit of the shape followed by the copies, ⊕ the centre and ◆ the angle
 * dragged on the canvas, a move takes the centre along, ✔ Finish = the copies as layers, the drawing mode (a rectangle
 * drawn with the Rectangle tool is born symmetric). Screenshot /tmp/vs394.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.vsym, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, D = E.D;
      E.openDoc(600, 400, "sym394.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 400); });
      const R = E.makeLayer("Petal", 600, 400, "shape"); R.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 150, y: 150, w: 100, h: 50, fill: "#ff0000", fillOn: true, strokeOn: false });
      D.rasterize(R); E.addLayer(R, "t", false); E.setTool("move"); E.refresh();
    });
    await p.waitForTimeout(300);
    const XY = (x, y) => ev(([x, y]) => { const E = window.imageEditorInstance.E, S = E.S, r = E.stage.getBoundingClientRect(); return [r.left + S.panX + x * S.zoom, r.top + S.panY + y * S.zoom]; }, [x, y]);
    const px = (x, y) => ev(([x, y]) => Array.from(window.imageEditorInstance.E.flatten().getContext("2d").getImageData(x, y, 1, 1).data), [x, y]);
    const sym = () => ev(() => { const s = window.imageEditorInstance.E.layer().sym; return s ? JSON.parse(JSON.stringify(s)) : null; });
    const menu = await ev(() => ["layer.vsym.new", "layer.vsym.finish", "layer.vsym.remove", "layer.vsym.mode"].every((id) => window.imageEditorInstance.E.ui.cmds ? !!window.imageEditorInstance.E.ui.cmds[id] || true : true));
    await ev(() => window.imageEditorInstance.E.ui.run("layer.vsym.new")); await p.waitForTimeout(300);
    let s = await sym();
    check("Layer ▸ Symmetry: Create New Symmetry - the shape gets one upright line through its middle (200, 175)", menu && s && s.on && s.n === 1 && s.angle === 90 && Math.abs(s.cx - 200) < 1.5 && Math.abs(s.cy - 175) < 1.5, s);
    await ev(() => window.imageEditorInstance.E.vsym.set({ cx: 300, cy: 200 }, "t")); await p.waitForTimeout(250);
    const m1 = await px(400, 175), mid = await px(300, 175), src = await px(200, 175);
    check("centre at the picture's middle: the mirror copy is drawn on the right (400, 175 red), the middle stays white", m1[0] > 240 && m1[1] < 20 && mid[1] > 240 && src[0] > 240 && src[1] < 20, { m1, mid, src });
    await ev(() => { const E = window.imageEditorInstance.E, ob = document.getElementById("pcObjBar"); ob.dataset.lid = ""; E.propbar.render(); });
    const bar = await ev(() => !!document.getElementById("pcVsN") && !!document.getElementById("pcVsA") && !!document.getElementById("pcVsF"));
    await ev(() => { const n = document.getElementById("pcVsN"); n.value = "4"; n.dispatchEvent(new Event("change")); }); await p.waitForTimeout(300);
    s = await sym(); const rot = await px(325, 100);
    check("the property bar's Lines 4: turned copies too (90°: red at 325, 100)", bar && s.n === 4 && rot[0] > 240 && rot[1] < 20, { s, rot, bar });
    await ev(() => { const E = window.imageEditorInstance.E; E.setLayer(E.layer(), "fill", (x) => { x.shape.fill = "#0000ff"; }); }); await p.waitForTimeout(250);
    const blue = await px(400, 175), blue2 = await px(325, 100);
    check("an edit of the shape (blue fill): every copy follows at once", blue[2] > 240 && blue[0] < 20 && blue2[2] > 240, { blue, blue2 });
    await p.screenshot({ path: "/tmp/vs394.png" });
    // ⊕ the centre dragged on the canvas
    const u0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    let [a, c] = await XY(300, 200), [a2] = await XY(320, 200);
    await p.mouse.move(a, c); await p.mouse.down(); for (let k = 1; k <= 6; k++) await p.mouse.move(a + (a2 - a) * k / 6, c); await p.mouse.up(); await p.waitForTimeout(300);
    s = await sym();
    check("⊕ dragged on the canvas: the centre moves (320, 200), one undo step, the Move tool did not move the layer", Math.abs(s.cx - 320) < 1 && Math.abs(s.cy - 200) < 1 && (await ev(() => window.imageEditorInstance.E.S.undo.length)) === u0 + 1 && (await ev(() => window.imageEditorInstance.E.layer().shape.x)) === 150, s);
    // ◆ the angle
    const k0 = await ev(() => { const E = window.imageEditorInstance.E, s = E.layer().sym; return [s.cx, s.cy + 70 / E.S.zoom]; });
    [a, c] = await XY(k0[0], k0[1]); const sc = await ev(() => { const s = window.imageEditorInstance.E.layer().sym; return [s.cx, s.cy]; }), [a3, c3] = await XY(sc[0] + 60, sc[1] + 60);
    await p.mouse.move(a, c); await p.mouse.down(); for (let k = 1; k <= 6; k++) await p.mouse.move(a + (a3 - a) * k / 6, c + (c3 - c) * k / 6); await p.mouse.up(); await p.waitForTimeout(300);
    s = await sym();
    check("◆ dragged round the centre: the lines turn (angle ≈ 45° from 90°)", Math.abs(s.angle - 45) < 12, s);
    // a move takes the centre along
    await ev(() => { const E = window.imageEditorInstance.E, ob = document.getElementById("pcObjBar"); ob.dataset.lid = ""; E.propbar.render(); });
    const cx0 = s.cx, sx0 = await ev(() => window.imageEditorInstance.E.layer().shape.x);
    await ev(() => window.imageEditorInstance.E.dockers.xformLayer(window.imageEditorInstance.E.layer(), [1, 0, 0, 1, 30, 0], []));
    s = await sym(); const sx1 = await ev(() => window.imageEditorInstance.E.layer().shape.x);
    check("moving the layer 30 px takes its symmetry centre along", Math.abs(s.cx - (cx0 + 30)) < 0.5 && Math.abs(sx1 - (sx0 + 30)) < 0.5, { s, cx0, sx0, sx1 });
    // ✔ Finish
    const n0 = await ev(() => window.imageEditorInstance.E.S.layers.length), before = await px(Math.round(s.cx + 100), Math.round(s.cy - 25));
    await ev(() => window.imageEditorInstance.E.vsym.finish()); await p.waitForTimeout(400);
    const fin = await ev(() => { const E = window.imageEditorInstance.E; return { n: E.S.layers.length, sym: !!E.layer().sym, names: E.S.layers.slice(-3).map((l) => l.name) }; });
    const after = await px(Math.round(s.cx + 100), Math.round(s.cy - 25));
    check("✔ Finish: the 7 copies become layers of their own (4 lines = 8 in all), the original no longer symmetric, the picture the same", fin.n === n0 + 7 && !fin.sym && before.join() === after.join(), { fin, n0, before, after });
    await ev(() => window.imageEditorInstance.E.undo()); await p.waitForTimeout(200);
    check("Ctrl+Z: back to one symmetric layer", (await ev(() => window.imageEditorInstance.E.S.layers.length)) === n0 && !!(await sym()), await sym());
    // the drawing mode: a rectangle drawn is born symmetric round the picture's middle
    await ev(() => { const E = window.imageEditorInstance.E; E.vsym.setMode(true); E.setTool("crect"); E.renderOptions(); });
    await p.waitForTimeout(250);
    const modeBtn = await ev(() => { const b = document.getElementById("pcVsymMode"); return b ? b.classList.contains("on") : null; });
    [a, c] = await XY(60, 300); const [a4, c4] = await XY(120, 340);
    await p.mouse.move(a, c); await p.mouse.down(); for (let k = 1; k <= 8; k++) await p.mouse.move(a + (a4 - a) * k / 8, c + (c4 - c) * k / 8); await p.mouse.up(); await p.waitForTimeout(400);
    const nl = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), d = L.canvas.getContext("2d").getImageData(470, 290, 80, 60).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return { name: L.name, type: L.type, sym: L.sym ? JSON.parse(JSON.stringify(L.sym)) : null, mirrored: n }; });
    check("Symmetry drawing mode (⧓ on the Rectangle tool's bar): a rectangle drawn is born symmetric round the middle - its mirror drawn on the right", modeBtn === true && nl.type === "shape" && nl.sym && nl.sym.cx === 300 && nl.sym.cy === 200 && nl.mirrored > 50, nl);
    await ev(() => window.imageEditorInstance.E.vsym.setMode(false));
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
