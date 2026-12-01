#!/usr/bin/env node
/* bitGen Studio — 3.24.0 in a REAL browser: the image editor's Move tool and picker (No tool) pick PATHS too; a
 * double-click on a node of the picked path deletes it (Move, No tool, Direct Selection) - ext/imageeditdock/pcpen.js.
 * Tim (verbatim): "when user picks a move tool or a pick tool in image-editor allow user to select paths as well. when
 * using the pick tool if user double clicks a node then delete it"
 * Against the running app (H3_URL, default the e2e server on :8311). No Playwright = SKIP. */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("SKIP: playwright is not installed here - the pen / paths browser test did not run"); process.exit(0); }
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.pen && window.PCPath, null, { timeout: 60000 });
    await p.evaluate(() => { const E = window.imageEditorInstance.E; if (E.selHl) E.selHl.hold(true); });   // 2.470.0: these draw and then keep using the tool (no switch to the Move tool after drawing)
    await p.waitForTimeout(1000);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await p.evaluate(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(900);
    await ev(() => { const E = window.imageEditorInstance.E; E.setBg("#ffffff"); E.setFg("#ff0000"); });
    await p.click('#pcMenus .mi[data-menu="File"]'); await p.waitForTimeout(120); await p.click('.kxmenu [data-cmd="file.new"]'); await p.waitForTimeout(200);
    await p.fill(".kxdlg.pcd #pdW", "600"); await p.fill(".kxdlg.pcd #pdH", "400"); await p.click(".kxdlg.pcd .ok"); await p.waitForTimeout(400);
    await ev(() => { const E = window.imageEditorInstance.E; E.ui.showTab("pcPaths"); });
    const T = async (x, y) => { const v = await ev(() => { const s = window.imageEditorInstance.state; return { z: s.zoom, x: s.panX, y: s.panY }; }); const r = await p.locator("#ieStage").boundingBox(); return [r.x + v.x + x * v.z, r.y + v.y + y * v.z]; };
    const click = async (x, y, mods) => { await p.waitForTimeout(120); const [a, c] = await T(x, y); for (const m of mods || []) await p.keyboard.down(m); await p.mouse.click(a, c); for (const m of mods || []) await p.keyboard.up(m); await p.waitForTimeout(60); };
    const drag = async (x0, y0, x1, y1, mods, steps) => { await p.waitForTimeout(120); const [a, c] = await T(x0, y0), [d, e] = await T(x1, y1); for (const m of mods || []) await p.keyboard.down(m); await p.mouse.move(a, c); await p.mouse.down(); await p.mouse.move(d, e, { steps: steps || 8 }); await p.mouse.up(); for (const m of mods || []) await p.keyboard.up(m); await p.waitForTimeout(80); };
    const key = async (k) => { await p.locator("#ieStage").focus(); await p.keyboard.press(k); await p.waitForTimeout(80); };
    const dbl = async (x, y) => { await p.waitForTimeout(350); const [a, c] = await T(x, y); await p.mouse.dblclick(a, c); await p.waitForTimeout(150); };
    const st = () => ev(() => { const s = window.imageEditorInstance.state; return { tool: s.tool, work: s.work ? JSON.parse(JSON.stringify(s.work)) : null,
      paths: JSON.parse(JSON.stringify(s.paths || [])), target: s.ptarget ? JSON.parse(JSON.stringify(s.ptarget)) : null, n: s.layers.length, active: s.active, undo: s.undo.length }; });
    const nodes = (path) => (path ? path.subs.reduce((n, s) => n + s.pts.length, 0) : 0);
    // a pixel layer under everything (so a click that misses a path has a layer to move)
    await ev(() => { const E = window.imageEditorInstance.E, S = window.imageEditorInstance.state; const g = S.layers[S.active].canvas.getContext("2d"); g.fillStyle = "#3366cc"; g.fillRect(0, 0, 600, 400); E.refresh(); });
    // two paths: a saved square (100..200) and the work path, a triangle (300..500)
    await ev(() => { const E = window.imageEditorInstance.E, S = window.imageEditorInstance.state;
      const pt = (x, y) => ({ x, y, ix: x, iy: y, ox: x, oy: y });
      S.work = { subs: [{ closed: true, op: "add", pts: [pt(300, 300), pt(400, 100), pt(500, 300)] }] };
      S.paths = (S.paths || []).concat([{ id: 77, name: "Square", path: { subs: [{ closed: true, op: "add", pts: [pt(100, 100), pt(200, 100), pt(200, 200), pt(100, 200)] }] } }]);
      S.ptarget = null; E.setTool("move"); E.drawOverlay(); });

    /* 1 Move: a click on the square's line picks it, a drag moves it (one undo step), the layer stays put */
    const u0 = (await st()).undo;
    const px0 = await ev(() => Array.from(window.imageEditorInstance.state.layers[0].canvas.getContext("2d").getImageData(50, 50, 1, 1).data));
    await click(150, 100);
    let s = await st();
    check("Move: a click on a saved path's line picks it (it becomes the Paths panel's path)", s.target && s.target.k === "saved" && s.target.id === 77, s.target);
    await drag(200, 150, 240, 170);
    s = await st();
    const sq = s.paths.find((x) => x.id === 77).path.subs[0].pts;
    const px1 = await ev(() => Array.from(window.imageEditorInstance.state.layers[0].canvas.getContext("2d").getImageData(50, 50, 1, 1).data));
    check("...a drag on its line moves the whole path (+40, +20) in one undo step; the pixel layer under it does not move",
      sq[0].x === 140 && sq[0].y === 120 && sq[2].x === 240 && s.undo === u0 + 1 && JSON.stringify(px0) === JSON.stringify(px1), { sq: sq.map((a) => [a.x, a.y]), undo: [u0, s.undo], px0, px1 });

    /* 2 Move: double-click a node deletes it */
    await dbl(240, 220);
    s = await st();
    check("Move: double-clicking a node of the picked path deletes it (4 → 3 nodes)", nodes(s.paths.find((x) => x.id === 77).path) === 3, s.paths);

    /* 3 the picker (No tool): picks the work path, double-click deletes a node, arrows nudge, Esc lets go */
    await ev(() => window.imageEditorInstance.E.setTool("none"));
    await click(350, 200);          // on the triangle's left side (300,300 - 400,100)
    s = await st();
    check("No tool (the picker): a click on the work path's line picks it", s.target && s.target.k === "work", s.target);
    await dbl(500, 300);
    s = await st();
    check("No tool: double-clicking a node deletes it (3 → 2 nodes)", nodes(s.work) === 2, s.work);
    await key("ArrowRight"); await key("Shift+ArrowDown");
    s = await st();
    check("...arrows nudge the picked path (→ 1, Shift+↓ 10)", s.work.subs[0].pts[0].x === 301 && s.work.subs[0].pts[0].y === 310, s.work.subs[0].pts[0]);
    await key("Escape");
    check("...Esc lets it go", !(await st()).target);

    /* 4 a click away from any path: the path is let go */
    await ev(() => window.imageEditorInstance.E.setTool("move"));
    await click(150, 120);           // the moved square's top line is at y 120 (140..240)
    const picked4 = (await st()).target;
    await click(560, 380);           // far from both paths
    check("Move: a click away from the paths lets the path go (the layer is moved as before)", picked4 && picked4.id === 77 && !(await st()).target, picked4);

    /* 5 Direct Selection: double-click a node deletes it too */
    await ev(() => { const S = window.imageEditorInstance.state; S.ptarget = { k: "saved", id: 77 }; window.imageEditorInstance.E.setTool("directsel"); });
    await dbl(140, 120);
    s = await st();
    check("Direct Selection: double-clicking a node deletes it (3 → 2)", nodes(s.paths.find((x) => x.id === 77).path) === 2, s.paths.find((x) => x.id === 77).path);

    /* 6 undo brings a node back */
    await key("Control+z");
    s = await st();
    check("undo brings the deleted node back", nodes(s.paths.find((x) => x.id === 77).path) === 3, s.paths.find((x) => x.id === 77).path);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: " + (e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
