#!/usr/bin/env node
/* bitGen Studio 3.237.0 against the RUNNING app (+ a real browser): the top bar's outline and ⚙ Properties' Stroke stay in step,
 * and a blend's Steps in Properties + its path shown when it is picked (any tool). Tim (7 Dec): "can you link to properties of a
 * layer/shape on the top menubar to the properties panel - right now if you choose no outline on the menubar, it still leaves the
 * stroke on in properties and vice-versa. also could you add steps for blend and when the blend layer is selected show it's path"
 * Screenshot /tmp/blendsel3237.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.blend, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      E.openDoc(700, 400, "sync3237.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 700, 400); });
      E.structOp("shapes", () => { for (const [name, x, fill] of [["Red", 60, "#ff0000"], ["Blue", 520, "#0000ff"]]) { const L = E.makeLayer(name, S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x, y: 140, w: 120, h: 120, fill, fillOn: true, stroke: "#000000", strokeOn: true, strokeW: 4 }); D.rasterize(L); S.layers.push(L); } S.active = 1; });
      E.setTool("none"); S.objSel = true; E.renderOptions(); E.renderLayersPanel();
      if (E.ui && E.ui.showTab) E.ui.showTab("pcProps");
    });
    await p.waitForTimeout(500);
    const st = () => ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), c = document.getElementById("ppSSOn"), w = document.getElementById("pbOW"); return { on: L.shape.strokeOn, w: L.shape.strokeW, box: c ? c.checked : null, bar: w ? +w.value : null }; });
    const s0 = await st();
    check("a shape with a 4 px outline: ⚙ Properties' Stroke ticked and the top bar's ✒ width 4", s0.on && s0.box === true && s0.bar === 4, s0);
    // 1. the top bar: width 0 = no outline -> Properties unticked
    await p.click("#ppSSOn"); await p.click("#ppSSOn"); await p.waitForTimeout(300);   // the focus left in Properties (a checkbox) - it used to block every later redraw
    await ev(() => { const w = document.getElementById("pbOW"); w.value = "0"; w.dispatchEvent(new Event("change")); }); await p.waitForTimeout(700);
    const s1 = await st();
    check("the top bar's ✒ 0 (no outline) -> ⚙ Properties' Stroke unticked at once (even with the focus left in Properties)", !s1.on && s1.box === false, s1);
    // 2. vice versa: Properties' Stroke ticked -> the top bar shows the width
    await p.click("#ppSSOn"); await p.waitForTimeout(900);
    const s2 = await st();
    check("⚙ Properties' Stroke ticked -> the top bar's ✒ shows its width (3)", s2.on && s2.box === true && s2.bar === 3, s2);
    // 3. the palette's right-click ⊠ = no outline -> both follow
    await ev(() => document.querySelector('.c.none[data-c="none"]').dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }))); await p.waitForTimeout(900);
    const s3 = await st();
    check("the palette's right-click ⊠ -> Properties unticked and the bar's ✒ 0", !s3.on && s3.box === false && s3.bar === 0, s3);
    // 4. a blend picked (no tool): Properties' Blend row (Steps) and its path drawn
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S; E.blend.create(S.layers[1], S.layers[2], 10); E.setTool("none"); S.objSel = true; E.renderLayersPanel(); E.drawOverlay(); });
    await p.waitForTimeout(500);
    const b1 = await ev(() => { const n = document.getElementById("ppBlN"), E = window.imageEditorInstance.E, g = E.ov.getContext("2d"), px = (x, y) => [...g.getImageData(x, y, 1, 1).data];
      const r = E.ov.width / E.S.w; return { n: n ? +n.value : null, row: !!document.getElementById("ppBlRow"), line: px(Math.round(350 * r), Math.round(200 * r)), end: px(Math.round(580 * r), Math.round(200 * r)), tool: E.S.tool }; });
    check("a blend picked with no tool: ⚙ Properties has its Blend row - Steps 10", b1.row && b1.n === 10, b1);
    check("… and its path is drawn on the canvas (the dashed control line at the middle, ■ at the end) - not only with the Blend tool", b1.tool === "none" && b1.line[3] > 100 && b1.end[3] > 100, b1);
    await p.screenshot({ path: "/tmp/blendsel3237.png" });
    const u0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await ev(() => { const n = document.getElementById("ppBlN"); n.value = "4"; n.dispatchEvent(new Event("change")); }); await p.waitForTimeout(400);
    const b2 = await ev(() => { const E = window.imageEditorInstance.E; return { steps: E.layer().vblend.steps, undo: E.S.undo.length, laid: window.PCBlend.laid(E.layer().vblend).length }; });
    check("Steps 4 typed in Properties = the blend has 4 steps, ONE undo step", b2.steps === 4 && b2.laid === 4 && b2.undo === u0 + 1, b2);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: exception " + (e.stack || e)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
