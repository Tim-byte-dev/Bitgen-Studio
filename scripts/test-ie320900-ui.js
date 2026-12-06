#!/usr/bin/env node
/* bitGen Studio 3.209.0 in a REAL browser: REAL BOOLEANS ON VECTOR SHAPES in the image editor (Tim: "in image editor when a
 * shape is subtracted from another shape, even a shape created by the pen tool, treat it as a boolean operation for addition ,
 * union and intersection too. so the outlines will match the remaining shape").
 * A shape drawn with the ✒ Pen; a circle SUBTRACTED from it with the Shape tool's mode = one outline (the bite, the circle's own
 * curve), one undo step; the Pen draws a ⊖ notch and a ⊕ tab onto it = one outline each time; the Shape tool's ⊗ intersect;
 * then a vector LINE (the F6 Rectangle, with an outline) − an Ellipse in ⊖ mode: one outline, and the cutter's outline no
 * longer shows outside the shape; a line shape with an un-baked ⊖ part draws only the result's outline. (pcbool.js; the maths:
 * scripts/test-pcbool320900.js.) */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("SKIP: playwright is not installed here - the shape boolean browser test did not run"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, cond, got) => {
  if (cond) { pass++; console.log("PASS: " + n); }
  else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); }
};
const near = (a, b, t) => Math.abs(a - b) <= t;

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1700, height: 1050 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    try { await fetch(URL_ + "api/docker-status", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ docks: { imageeditdock: { state: "open", hidden: false, maximized: false } } }) }); } catch { /* older */ }
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.vline && window.PCBool, null, { timeout: 60000 });
    await p.waitForTimeout(1000);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await p.evaluate(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(900);
    await ev(() => { const E = window.imageEditorInstance.E; E.setBg("#ffffff"); E.setFg("#d01010"); });
    await p.click('#pcMenus .mi[data-menu="File"]'); await p.waitForTimeout(120); await p.click('.kxmenu [data-cmd="file.new"]'); await p.waitForTimeout(200);
    await p.fill(".kxdlg.pcd #pdW", "640"); await p.fill(".kxdlg.pcd #pdH", "420"); await p.click(".kxdlg.pcd .ok"); await p.waitForTimeout(400);
    const T = async (x, y) => { const v = await ev(() => { const s = window.imageEditorInstance.state; return { z: s.zoom, x: s.panX, y: s.panY }; }); const r = await p.locator("#ieStage").boundingBox(); return [r.x + v.x + x * v.z, r.y + v.y + y * v.z]; };
    const drag = async (pts, mods) => { await p.waitForTimeout(120); for (const m of mods || []) await p.keyboard.down(m); const q = []; for (const [x, y] of pts) q.push(await T(x, y)); await p.mouse.move(...q[0]); await p.mouse.down(); for (const r of q.slice(1)) await p.mouse.move(r[0], r[1], { steps: 6 }); await p.mouse.up(); for (const m of mods || []) await p.keyboard.up(m); await p.waitForTimeout(250); };
    const click = async (x, y) => { await p.waitForTimeout(120); const [a, c] = await T(x, y); await p.mouse.click(a, c); await p.waitForTimeout(120); };
    const tool = (t) => ev((t) => window.imageEditorInstance.E.setTool(t), t);
    const set = (o) => ev((o) => { const E = window.imageEditorInstance.E; Object.assign(window.imageEditorInstance.state, o); E.renderOptions(); }, o);
    const SH = () => ev(() => {
      const s = window.imageEditorInstance.state, A = s.layers[s.active], sh = A && A.shape;
      return { n: s.layers.length, undo: s.undo.length, name: A && A.name, line: !!(sh && sh.line), area: sh && sh.path ? Math.round(window.PCBool.area(sh.path)) : null,
        subs: sh && sh.path ? sh.path.subs.map((q) => ({ closed: q.closed, op: q.op, n: q.pts.length, pts: q.pts.map((a) => [Math.round(a.x * 10) / 10, Math.round(a.y * 10) / 10, a.smooth ? 1 : 0]) })) : null };
    });
    const alpha = (x, y) => ev(([x, y]) => { const s = window.imageEditorInstance.state, A = s.layers[s.active]; return A.canvas.getContext("2d").getImageData(x, y, 1, 1).data[3]; }, [x, y]);
    const has = (sh, x, y, t) => sh.subs && sh.subs.some((q) => q.pts.some((a) => near(a[0], x, t) && near(a[1], y, t)));

    // A: a shape drawn with the Pen, a circle SUBTRACTED from it with the Shape tool (Tim's case)
    await set({ penMode: "shape", penOp: "new" }); await tool("pen");
    await click(100, 100); await click(300, 100); await click(300, 250); await click(100, 250); await click(100, 100);
    const a0 = await SH();
    check("✒ Pen: a closed 4-corner shape on a layer of its own", a0.subs && a0.subs.length === 1 && a0.subs[0].closed && a0.subs[0].n === 4 && a0.area === 30000, a0);
    await set({ shapeKind: "ellipse", shapeOp: "subtract" }); await tool("shape");
    await drag([[250, 125], [300, 160], [350, 225]]);
    const a1 = await SH(), half = Math.PI * 50 * 50 / 2;
    check("⊖ a circle subtracted from the pen shape = ONE real outline (all Add), no extra layer, the bite's area gone",
      a1.n === a0.n && a1.name === a0.name && a1.subs.length === 1 && a1.subs[0].closed && a1.subs.every((q) => q.op === "add") && near(a1.area, 30000 - half, 30), { a0: [a0.n, a0.name], a1 });
    check("…the outline meets the edge where the circle crosses it (300,125 / 300,225) and follows the circle's curve (a smooth anchor at 250,175)",
      has(a1, 300, 125, 0.6) && has(a1, 300, 225, 0.6) && a1.subs[0].pts.some((q) => near(q[0], 250, 0.6) && near(q[1], 175, 0.6) && q[2] === 1), a1.subs[0].pts);
    check("…one undo step", a1.undo === a0.undo + 1, [a0.undo, a1.undo]);
    await ev(() => window.imageEditorInstance.E.undo()); await p.waitForTimeout(200);
    const a2 = await SH();
    await ev(() => window.imageEditorInstance.E.redo()); await p.waitForTimeout(200);
    const a3 = await SH();
    check("…undo = the pen shape whole again, redo = the cut again", a2.subs.length === 1 && a2.area === 30000 && a3.subs.length === 1 && a3.area === a1.area, [a2.area, a3.area]);
    // B: the Pen in ⊖ - a notch through the top edge
    await set({ penOp: "subtract" }); await tool("pen");
    await click(170, 60); await click(230, 60); await click(200, 140); await click(170, 60);
    const b1 = await SH();
    check("✒ Pen in ⊖ on the shape: the notch cut at once - still ONE outline, 600 px² gone, its tip at 200,140",
      b1.n === a3.n && b1.subs.length === 1 && b1.subs[0].closed && near(b1.area, a3.area - 600, 3) && has(b1, 200, 140, 0.6) && has(b1, 185, 100, 0.6) && has(b1, 215, 100, 0.6), b1);
    // C: the Pen in ⊕ - a tab over the left edge (a union, not a second part)
    await set({ penOp: "add" });
    await click(20, 180); await click(120, 180); await click(120, 220); await click(20, 220); await click(20, 180);
    const c1 = await SH();
    check("✒ Pen in ⊕: the tab joined - ONE outline, 3200 px² more, the left edge broken at 100,180 / 100,220",
      c1.subs.length === 1 && near(c1.area, b1.area + 3200, 3) && has(c1, 100, 180, 0.6) && has(c1, 100, 220, 0.6) && has(c1, 20, 180, 0.6), c1);
    // D: the Shape tool's ⊗ - intersect with a rectangle
    await set({ shapeKind: "rect", shapeOp: "intersect" }); await tool("shape");
    await drag([[150, 80], [200, 150], [240, 200]]);
    const d1 = await SH();
    check("⊗ intersect with a rectangle: only the overlap is left - one outline, 90 x 100 less the notch's 600", d1.subs.length === 1 && near(d1.area, 9000 - 600, 3), d1);
    // E: a vector LINE (F6 Rectangle, outline 4 px) − an Ellipse in ⊖ mode (the property bar's draw mode)
    await set({ shapeOp: "new", penOp: "new", drawOp: "new", vlW: 4 }); await tool("crect");
    await drag([[350, 300], [450, 340], [550, 380]]);
    const e0 = await SH();
    check("F6 Rectangle: a vector line (an outline) of its own", e0.line && e0.subs.length === 1 && e0.n === d1.n + 1, e0);
    await set({ drawOp: "subtract" }); await tool("cellipse");
    await drag([[500, 310], [540, 340], [580, 370]]);
    const e1 = await SH();
    check("…an Ellipse drawn in ⊖ = ONE real outline on the rectangle (vector lines were left as two parts before)", e1.line && e1.n === e0.n && e1.subs.length === 1 && e1.subs[0].closed && has(e1, 550, 311, 0.5) && has(e1, 550, 369, 0.5), e1);
    const out = await alpha(579, 340), cut = await alpha(501, 340), gone = await alpha(552, 340);
    check("…the outline matches what is left: none on the ellipse's part outside (579,340), the cut edge drawn (501,340), nothing where the bite is (552,340)", out === 0 && cut > 100 && gone === 0, { out, cut, gone });
    if (process.env.SHOT) await p.locator("#ieStage").screenshot({ path: process.env.SHOT });
    // F: a line shape whose ⊖ part is NOT baked (an old save): only the result's outline is drawn
    await ev(() => {
      const E = window.imageEditorInstance.E, s = window.imageEditorInstance.state, A = s.layers[s.active], Q = window.PCPath;
      A.shape.path = { subs: [Q.fromShape({ kind: "rect", x: 350, y: 300, w: 200, h: 80 }).subs[0], Q.ellipseSub(540, 340, 40, 30, "subtract")] };
      Q.syncShape(A.shape); E.D.rasterize(A); E.refresh();
    });
    await p.waitForTimeout(200);
    const f1 = await SH(), fout = await alpha(579, 340), fcut = await alpha(501, 340);
    check("an un-baked ⊖ part on a vector line: the fill AND the outline follow the result (no cutter outline outside)", f1.subs.length === 2 && fout === 0 && fcut > 100, { n: f1.subs.length, fout, fcut });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  try { await ev(() => { const s = window.imageEditorInstance.state; Object.assign(s, { penOp: "new", shapeOp: "new", drawOp: "new" }); window.imageEditorInstance.E.setFull(false); }); } catch (e) { /* closed */ }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
