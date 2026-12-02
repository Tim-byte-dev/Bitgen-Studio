#!/usr/bin/env node
/* bitGen Studio 3.115.0 against the RUNNING app (+ a real browser): Live Paint's three limits lifted - a gradient box made
 * Live Paint keeps its gradient across both regions; the bucket paints a gradient; edges: hover / click colours the line's
 * middle edge only, Alt-click hides one edge of the box, Shift-click brings it back; the line pushed through the filled
 * area does not make its colour jump; Expand keeps the gradient and turns the coloured line into edge lines.
 * Screenshot /tmp/lp3115.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.livePaint && window.imageEditorInstance.E.livePaint.paintEdge, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      E.openDoc(800, 500, "lp3115.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500); });
      E.structOp("layers", () => {
        const R = E.makeLayer("Box", S.w, S.h, "shape"); R.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 100, y: 100, w: 400, h: 300, fill: "#ff0000", fillGrad: { type: "linear", angle: 0, c1: "#ff0000", c2: "#0000ff" }, fillOn: true, stroke: "#000000", strokeW: 4, strokeOn: true, radius: 0, radii: null }); D.rasterize(R); S.layers.push(R);
        const Ln = E.makeLayer("Line", S.w, S.h, "shape"); Ln.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "line", x: 300, y: 60, w: 0, h: 380, fill: "#000000", stroke: "#000000", strokeW: 4, strokeOn: true }); D.rasterize(Ln); S.layers.push(Ln);
        S.picks = [R.id, Ln.id]; S.active = S.layers.indexOf(Ln);
      });
      E.livePaint.opt.paint = "both"; E.livePaint.opt.fillKind = "colour";
      E.ui.run("layer.livepaint");
    });
    const px = (pts) => ev((pts) => { const g = window.imageEditorInstance.E.flatten().getContext("2d"); return pts.map(([x, y]) => [...g.getImageData(x, y, 1, 1).data]); }, pts);
    const XY = (x, y) => ev(([x, y]) => { const E = window.imageEditorInstance.E, S = E.S, r = E.stage.getBoundingClientRect(); return [r.left + S.panX + x * S.zoom, r.top + S.panY + y * S.zoom]; }, [x, y]);
    const click = async (x, y, mod) => { const c = await XY(x, y); if (mod) await p.keyboard.down(mod); await p.mouse.move(c[0] - 2, c[1] - 2); await p.mouse.move(c[0], c[1]); await p.waitForTimeout(120); await p.mouse.down(); await p.mouse.up(); if (mod) await p.keyboard.up(mod); await p.waitForTimeout(300); };
    // 1. the gradient kept
    const mk = await ev(() => { const E = window.imageEditorInstance.E, F = E.S.layers.find((l) => l.lpaint); return F.lpaint.fills.map((f) => ({ g: !!f.g, box: f.box })); });
    const g0 = await px([[110, 250], [290, 250], [310, 250], [490, 250]]);
    check("made from a gradient box: both regions keep the gradient, over the BOX (red at its left, blue at its right, smooth across the line)", mk.length === 2 && mk.every((f) => f.g && f.box && f.box.join() === "100,100,400,300") && g0[0][0] > 200 && g0[0][2] < 60 && g0[3][2] > 200 && g0[3][0] < 60 && Math.abs(g0[1][0] - g0[2][0]) < 40, { mk, g0 });
    // 2. the bucket paints a gradient (green -> yellow, angle 90 = bottom to top) into the right region
    await ev(() => { const E = window.imageEditorInstance.E; E.S.fg = "#00c000"; E.S.bg = "#ffff00"; E.livePaint.opt.fillKind = "gradient"; E.livePaint.opt.angle = 90; E.renderOptions(); });
    await click(400, 250);
    const g1 = await px([[400, 390], [400, 110]]), bar = await ev(() => !!document.querySelector("#lpKind") && document.querySelector("#lpKind").value + "|" + (document.querySelector("#lpAng") || {}).value);
    check("bucket Fill: Gradient (fg -> bg, ∠ 90): the right region green at the bottom, yellow at the top", bar === "gradient|90" && g1[0][1] > 150 && g1[0][0] < 80 && g1[1][0] > 200 && g1[1][1] > 200 && g1[1][2] < 80, { bar, g1 });
    // 3. edges: the line's middle edge red; the box's top-left edge hidden, then back
    await ev(() => { const E = window.imageEditorInstance.E; E.S.fg = "#ff0000"; E.livePaint.opt.fillKind = "colour"; E.renderOptions(); });
    const c3 = await XY(300, 300); await p.mouse.move(c3[0] - 3, c3[1]); await p.mouse.move(c3[0], c3[1]); await p.waitForTimeout(150);
    const hv = await ev(() => { const E = window.imageEditorInstance.E, h = E.livePaint.hit(300, 300); return h && h.e >= 0; });
    const n0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await click(300, 300);
    const e1 = await px([[300, 300], [300, 80], [300, 420]]), n1 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    check("an edge: hovering the line finds it; a click colours ONLY its middle edge red (the ends outside the box stay black), one undo step", hv && e1[0][0] > 200 && e1[0][1] < 60 && e1[1][0] < 60 && e1[2][0] < 60 && n1 === n0 + 1, { hv, e1, n0, n1 });
    await click(200, 100, "Alt");
    const e2 = await px([[200, 100], [400, 100]]);
    check("Alt-click the box's top-left edge: hidden (no black there), the top-right edge still black", e2[0][0] > 120 && e2[1][0] < 60, e2);
    await click(200, 100, "Shift");
    const e3 = await px([[200, 100]]);
    check("Shift-click it: back to the box's own outline (black)", e3[0][0] < 60, e3);
    // 4. no jumping: the line pushed right through the green/yellow area, past its middle (x 300 -> 470)
    const before = await px([[200, 250]]);
    await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.name === "Line"); E.setLayer(L, "move", (x) => { x.shape = Object.assign({}, x.shape, { x: 470 }); }); });
    await p.waitForTimeout(200);
    const j = await px([[200, 250], [420, 250], [485, 380], [485, 120]]);
    check("the line pushed through the gradient area past its middle: the left area keeps the red/blue gradient (420 is blue-ish, not green), the narrow right area keeps green -> yellow", JSON.stringify(j[0]) === JSON.stringify(before[0]) && j[1][2] > 150 && j[1][1] < 60 && j[2][1] > 150 && j[2][0] < 80 && j[3][0] > 200 && j[3][1] > 200, { before, j });
    const lineRed = await px([[470, 300]]);
    check("…and the line's coloured middle edge moved with it (still red)", lineRed[0][0] > 200 && lineRed[0][1] < 60, lineRed);
    await p.screenshot({ path: "/tmp/lp3115.png" });
    // 5. Expand
    const ex = await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, made = E.livePaint.expand();
      return { fills: made.map((l) => !!(l.shape.fillGrad && l.shape.fillGrad.x0 != null)), edges: S.layers.filter((l) => /^Line edge \d+$/.test(l.name)).map((l) => l.shape.stroke), line: S.layers.some((l) => l.name === "Line"), lp: S.layers.some((l) => l.lpaint) };
    });
    const ep = await px([[200, 250], [470, 300], [470, 80]]);
    check("⤓ Expand: the fills keep their gradients (pinned to their boxes); the line becomes 3 edge lines (black, red, black); the picture looks the same", ex.fills.length === 2 && ex.fills.every(Boolean) && ex.edges.length === 3 && ex.edges.filter((c) => c === "#ff0000").length === 1 && !ex.line && !ex.lp && ep[1][0] > 200 && ep[1][1] < 60 && ep[2][0] < 60 && JSON.stringify(ep[0]) === JSON.stringify(j[0]), { ex, ep });
    const un = await ev(() => { const E = window.imageEditorInstance.E; E.undo(); return { lp: E.S.layers.some((l) => l.lpaint), line: E.S.layers.some((l) => l.name === "Line") }; });
    check("undo the Expand: the Live Paint group and the line are back", un.lp && un.line, un);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + (e.stack || e.message)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
