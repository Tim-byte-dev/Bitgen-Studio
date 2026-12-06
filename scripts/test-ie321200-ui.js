#!/usr/bin/env node
/* bitGen Studio 3.212.0 / 3.213.0 (LIVE - it follows the path) in a REAL browser: 〰 ARTISTIC MEDIA ALONG A PATH (Tim: "can i have a brush follow a path like artistic
 * text in coreldraw"). A path drawn with the ✒ Pen (Path mode - Paths); the Artistic Media tool's 〰 Along a path = a filled stroke
 * layer laid along it (the preset Taper: wide in the middle, the path left as it was, one undo step); the same with an F5 Bézier
 * line layer active; the Sprayer along it. (The maths: scripts/test-ie321200.js.)
 * (Built on test-ie320900-ui.js:) REAL BOOLEANS ON VECTOR SHAPES in the image editor (Tim: "in image editor when a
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

    // a path (Paths), not a shape layer
    await set({ penMode: "path", penOp: "new" }); await tool("pen");
    await click(80, 200); await click(300, 120); await click(520, 200); await p.keyboard.press("Enter"); await p.waitForTimeout(200);
    const n0 = await ev(() => window.imageEditorInstance.state.layers.length), u0 = await ev(() => window.imageEditorInstance.state.undo.length);
    await ev(() => { const S = window.imageEditorInstance.state; S.cd.mmode = "preset"; S.cd.mpreset = "taper"; S.cd.mwidth = 30; }); await tool("cmedia"); await p.waitForTimeout(200);
    const hasBtn = await ev(() => !!document.querySelector("#kxOpts #cdMAlong"));
    await ev(() => document.querySelector("#kxOpts #cdMAlong").click()); await p.waitForTimeout(400);
    const r = await ev(() => { const s = window.imageEditorInstance.state, A = s.layers[s.active], sh = A.shape; return { n: s.layers.length, undo: s.undo.length, name: A.name, media: !!(sh && sh.media), along: sh && sh.media && sh.media.along, closed: sh && sh.path.subs.every((q) => q.closed), w: Math.round(sh.w), h: Math.round(sh.h), pathsLeft: (window.imageEditorInstance.E.pen.targetInfo() || { path: { subs: [] } }).path.subs.length }; });
    const mid = await ev(() => { const s = window.imageEditorInstance.state, A = s.layers[s.active], g = A.canvas.getContext("2d"); const col = (x) => { let n = 0; for (let y = 100; y < 220; y++) if (g.getImageData(x, y, 1, 1).data[3] > 128) n++; return n; }; return { mid: col(300), end: col(95) }; });
    check("✒ a path in Paths, then Artistic Media ▸ 〰 Along a path: a new filled stroke layer laid along it (one undo step), the path left as it was", hasBtn && r.n === n0 + 1 && r.undo === u0 + 1 && r.media && /Work Path|Path/.test(r.along || "") && r.closed && r.w > 400 && r.pathsLeft === 1, r);
    check("…the preset Taper: wide in the middle (about 30 px at 300), thin at the end", mid.mid >= 20 && mid.mid <= 36 && mid.end < mid.mid / 2, mid);
    // 3.213.0 LIVE: the path's middle node dragged up 80 px with Direct Selection - the stroke follows
    const box0 = await ev(() => { const s = window.imageEditorInstance.state, A = s.layers[s.active]; return { y: Math.round(A.shape.y), id: A.id, src: A.shape.media.src }; });
    await ev((src) => { window.imageEditorInstance.E.pen.setTarget(src); }, box0.src); await tool("directsel");
    await drag([[300, 120], [300, 80], [300, 40]]); await p.waitForTimeout(400);
    const box1 = await ev((id) => { const s = window.imageEditorInstance.state, A = s.layers.find((l) => l.id === id), g = A.canvas.getContext("2d"); let top = 0; for (let y = 30; y < 60; y++) if (g.getImageData(300, y, 1, 1).data[3] > 128) top++; return { y: Math.round(A.shape.y), top, work: window.imageEditorInstance.E.pen.targetInfo().path.subs[0].pts.map((a) => [Math.round(a.x), Math.round(a.y)]) }; }, box0.id);
    check("LIVE (3.213.0): the path's middle node dragged up to 300,40 - the stroke follows it (its top now near y 40, its pixels there)", box1.work[1][1] === 40 && box1.y < box0.y - 50 && box1.top > 3, { box0, box1 });
    await ev(() => window.imageEditorInstance.E.undo()); await p.waitForTimeout(400);
    const box2 = await ev((id) => { const s = window.imageEditorInstance.state, A = s.layers.find((l) => l.id === id); return A ? Math.round(A.shape.y) : null; }, box0.id);
    check("…↶ the node move = the path back, and the stroke follows it back", box2 != null && Math.abs(box2 - box0.y) <= 2, { box0, box2 });
    await ev(() => window.imageEditorInstance.E.undo()); await p.waitForTimeout(200);
    check("↶ = the stroke layer gone", (await ev(() => window.imageEditorInstance.state.layers.length)) === n0);
    // an F5 Bézier line layer active, the Sprayer
    await tool("bezier"); await click(100, 330); await click(300, 360); await click(500, 330); await p.keyboard.press("Enter"); await p.waitForTimeout(200);
    await ev(() => { const S = window.imageEditorInstance.state, E = window.imageEditorInstance.E; S.cd.mmode = "sprayer"; S.cd.mitem = "dots"; E.pen.setTarget(null); }); await tool("cmedia"); await p.waitForTimeout(200);
    await ev(() => document.querySelector("#kxOpts #cdMAlong").click()); await p.waitForTimeout(400);
    const sp = await ev(() => { const s = window.imageEditorInstance.state, A = s.layers[s.active], sh = A.shape; return { name: A.name, n: sh && sh.path.subs.length, along: sh && sh.media && sh.media.along }; });
    check("an F5 Bézier line active + the Sprayer: dots sprayed along the line (a layer of many dots)", /^Sprayer/.test(sp.name) && sp.n > 10 && /Curve/.test(sp.along || ""), sp);
    if (process.env.SHOT) await p.locator("#ieStage").screenshot({ path: process.env.SHOT });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  try { await ev(() => { const s = window.imageEditorInstance.state; Object.assign(s, { penOp: "new", penMode: "shape" }); s.cd.mmode = "preset"; window.imageEditorInstance.E.setFull(false); }); } catch (e) { /* closed */ }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
