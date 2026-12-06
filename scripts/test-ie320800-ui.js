#!/usr/bin/env node
/* bitGen Studio 3.208.0 in a REAL browser: NODES WITH THE PEN AND THE LINE TOOL in the image editor (Tim: "with pen tool or line
 * tool in image editor and sketcher double click on a node deletes it, click on the node selects it, click and drag moves it").
 * ✒ Pen: a path of three anchors; a click on an anchor = picked (nothing changes, no undo step); a drag = the anchor moved (one
 * step); a double-click = deleted; a click on an open end = picked + the Pen carries the path on from it. F5 Bézier: the same on
 * the active vector line. (The Sketcher's ╱ Line: scripts/test-pp320800-ui.js.) */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("SKIP: playwright is not installed here - the vector line browser test did not run"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, cond, got) => {
  if (cond) { pass++; console.log("PASS: " + n); }
  else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); }
};

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1700, height: 1050 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    try { await fetch(URL_ + "api/docker-status", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ docks: { imageeditdock: { state: "open", hidden: false, maximized: false } } }) }); } catch { /* older */ }
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.vline, null, { timeout: 60000 });
    await p.waitForTimeout(1000);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await p.evaluate(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(900);
    await ev(() => { const E = window.imageEditorInstance.E; E.setBg("#ffffff"); E.setFg("#d01010"); });
    await p.click('#pcMenus .mi[data-menu="File"]'); await p.waitForTimeout(120); await p.click('.kxmenu [data-cmd="file.new"]'); await p.waitForTimeout(200);
    await p.fill(".kxdlg.pcd #pdW", "600"); await p.fill(".kxdlg.pcd #pdH", "400"); await p.click(".kxdlg.pcd .ok"); await p.waitForTimeout(400);
    const T = async (x, y) => { const v = await ev(() => { const s = window.imageEditorInstance.state; return { z: s.zoom, x: s.panX, y: s.panY }; }); const r = await p.locator("#ieStage").boundingBox(); return [r.x + v.x + x * v.z, r.y + v.y + y * v.z]; };
    const drag = async (pts, mods) => { await p.waitForTimeout(120); for (const m of mods || []) await p.keyboard.down(m); const q = []; for (const [x, y] of pts) q.push(await T(x, y)); await p.mouse.move(...q[0]); await p.mouse.down(); for (const r of q.slice(1)) await p.mouse.move(r[0], r[1], { steps: 5 }); await p.mouse.up(); for (const m of mods || []) await p.keyboard.up(m); await p.waitForTimeout(150); };
    const click = async (x, y, mods) => { await p.waitForTimeout(120); const [a, c] = await T(x, y); for (const m of mods || []) await p.keyboard.down(m); await p.mouse.click(a, c); for (const m of mods || []) await p.keyboard.up(m); await p.waitForTimeout(120); };
    const dbl = async (x, y) => { await p.waitForTimeout(120); const [a, c] = await T(x, y); await p.mouse.dblclick(a, c); await p.waitForTimeout(200); };
    const key = async (k) => { await p.locator("#ieStage").focus(); await p.keyboard.press(k); await p.waitForTimeout(150); };
    const tool = (t) => ev((t) => window.imageEditorInstance.E.setTool(t), t);
    const L = () => ev(() => { const s = window.imageEditorInstance.state, A = s.layers[s.active], sh = A && A.shape; return { n: s.layers.length, undo: s.undo.length, name: A && A.name, type: A && A.type, line: sh && sh.line ? sh.line : null, w: sh && sh.strokeW, fillOn: sh && sh.fillOn,
      subs: sh && sh.path ? sh.path.subs.map((q) => ({ closed: q.closed, n: q.pts.length, types: q.pts.map((a) => (!a.smooth ? "c" : a.sym ? "y" : "s")).join(""), pts: q.pts.map((a) => [Math.round(a.x), Math.round(a.y)]) })) : null, kind: sh && sh.kind }; });
    const apx = (x, y) => ev(([x, y]) => { const s = window.imageEditorInstance.state, A = s.layers[s.active]; return Array.from(A.canvas.getContext("2d").getImageData(x, y, 1, 1).data); }, [x, y]);
    const opt = async (sel, v) => { await p.selectOption("#kxOpts " + sel, v); await p.waitForTimeout(200); };

    const P = () => ev(() => { const i = window.imageEditorInstance.E.pen.targetInfo(); return i ? i.path.subs.map((q) => q.pts.map((a) => [Math.round(a.x), Math.round(a.y)])) : null; });
    const U = () => ev(() => window.imageEditorInstance.state.undo.length);
    const msg = () => ev(() => (document.querySelector("#imageeditdock .kxstatus, #imageeditdock .status") || {}).textContent || "");
    await tool("pen");
    await click(100, 100); await click(300, 100); await click(300, 250); await key("Enter");
    const p0 = await P(), u0 = await U();
    await click(300, 100);
    const p1 = await P(), u1 = await U();
    check("✒ Pen: a path of 3 anchors; a CLICK on an anchor = picked - the path and the undo list unchanged", JSON.stringify(p0) === "[[[100,100],[300,100],[300,250]]]" && JSON.stringify(p1) === JSON.stringify(p0) && u1 === u0, { p0, p1, u0, u1 });
    await drag([[300, 100], [310, 90], [320, 60]]);
    const p2 = await P(), u2 = await U();
    check("✒ … a DRAG on an anchor = it moves (300,100 -> 320,60), one undo step", JSON.stringify(p2) === "[[[100,100],[320,60],[300,250]]]" && u2 === u0 + 1, { p2, u2, u0 });
    await dbl(320, 60);
    const p3 = await P();
    check("✒ … a DOUBLE-CLICK on an anchor = deleted (2 left)", JSON.stringify(p3) === "[[[100,100],[300,250]]]", p3);
    await click(300, 250); await click(400, 300); await key("Enter");
    const p4 = await P();
    check("✒ … a click on an OPEN END = picked, and the next click carries the path on from it", JSON.stringify(p4) === "[[[100,100],[300,250],[400,300]]]", p4);
    // F5 Bézier - the active vector line
    await tool("bezier");
    await click(100, 330); await click(250, 330); await click(400, 360); await key("Enter");
    const V = () => ev(() => { const s = window.imageEditorInstance.state, A = s.layers[s.active]; return A && A.shape && A.shape.path ? A.shape.path.subs.map((q) => q.pts.map((a) => [Math.round(a.x), Math.round(a.y)])) : null; });
    const v0 = await V(), w0 = await U();
    await click(250, 330);
    const v1 = await V(), w1 = await U();
    await drag([[250, 330], [250, 345], [250, 430]]);
    const v2 = await V();
    await dbl(250, 430);
    const v3 = await V();
    check("F5 Bézier on the active line: click a node = picked (nothing changes), drag = moved, double-click = deleted", JSON.stringify(v0) === "[[[100,330],[250,330],[400,360]]]" && JSON.stringify(v1) === JSON.stringify(v0) && w1 === w0
      && JSON.stringify(v2) === "[[[100,330],[250,430],[400,360]]]" && JSON.stringify(v3) === "[[[100,330],[400,360]]]", { v0, v1, v2, v3, w0, w1 });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  try { await ev(() => window.imageEditorInstance.E.setFull(false)); } catch (e) { /* closed */ }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
