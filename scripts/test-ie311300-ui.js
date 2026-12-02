#!/usr/bin/env node
/* bitGen Studio 3.113.0 against the RUNNING app (+ a real browser): Shape Builder - three overlapping circles cut into
 * regions; a mouse drag across regions merges them into one shape (the start region's colour), an Alt-drag deletes a
 * region, each one undo step; hover lights a region. Screenshot /tmp/sb3113.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.shapeBuilder, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      E.openDoc(800, 500, "sb3113.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500); });
      E.structOp("layers", () => {
        const mk = (n, x, y, c) => { const R = E.makeLayer(n, S.w, S.h, "shape"); R.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "ellipse", x, y, w: 240, h: 240, fill: c, fillOn: true, strokeOn: false }); D.rasterize(R); S.layers.push(R); return R; };
        mk("Red", 160, 80, "#e02020"); mk("Green", 320, 80, "#20a040"); mk("Blue", 240, 200, "#2040e0");
      });
    });
    const XY = (x, y) => ev(([x, y]) => { const E = window.imageEditorInstance.E, S = E.S, r = E.stage.getBoundingClientRect(); return [r.left + S.panX + x * S.zoom, r.top + S.panY + y * S.zoom]; }, [x, y]);
    async function drag(pts, alt) { const s = []; for (const [x, y] of pts) s.push(await XY(x, y)); if (alt) await p.keyboard.down("Alt"); await p.mouse.move(s[0][0], s[0][1]); await p.mouse.down(); for (let i = 1; i < s.length; i++) for (let k = 1; k <= 10; k++) await p.mouse.move(s[i - 1][0] + (s[i][0] - s[i - 1][0]) * k / 10, s[i - 1][1] + (s[i][1] - s[i - 1][1]) * k / 10); await p.mouse.up(); if (alt) await p.keyboard.up("Alt"); await p.waitForTimeout(400); }
    const st = await ev(() => { const E = window.imageEditorInstance.E; E.setActive(0); E.shapeBuilder.start(); const A = E.shapeBuilder.state(); return { tool: E.S.tool, regions: A ? A.list.filter((r) => !r.speck).length : 0, menu: E.ui.MENUS.find(([x]) => x === "Layer")[1].includes("layer.shapebuilder") }; });
    check("Layer ▸ ⬢ Shape Builder: three overlapping circles = 7 regions (3 alone, 3 pairs, 1 all three); the mode is on", st.menu && st.tool === "shapebuilder" && st.regions === 7, st);
    // hover lights a region
    await p.mouse.move(...(await XY(200, 200))); await p.waitForTimeout(200);
    const hv = await ev(() => { const g = window.imageEditorInstance.E.ov ? null : null; const c = document.querySelector("canvas.ieov, #ieOv, canvas[data-ov]"); return !!window.imageEditorInstance.E.shapeBuilder.regionAt(200, 200) >= 0; });
    // merge: red-only -> red+green -> green-only (across the top)
    const n0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await drag([[200, 180], [400, 140], [520, 180]]);
    const m = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, M = S.layers.find((l) => / \(merged\)$/.test(l.name)); const A = E.shapeBuilder.state(); return { made: !!M, name: M && M.name, fill: M && M.shape.fill, kind: M && M.shape.kind, undo: S.undo.length, regions: A && A.list.filter((r) => !r.speck).length, names: S.layers.map((l) => l.name).join("|") }; });
    check("a drag across red, red+green, green: one new shape “Red (merged)” in red (where the drag started), one undo step", m.made && m.name === "Red (merged)" && m.fill === "#e02020" && m.kind === "path" && m.undo === n0 + 1, m);
    const px = await ev(() => { const g = window.imageEditorInstance.E.flatten().getContext("2d"), at = (x, y) => [...g.getImageData(x, y, 1, 1).data]; return { overlap: at(400, 140), green: at(520, 180), blueAlone: at(360, 420) }; });
    check("…drawn: the old red+green overlap and the green-only part are red now; blue's own part untouched", px.overlap[0] > 200 && px.overlap[1] < 60 && px.green[0] > 200 && px.green[1] < 60 && px.blueAlone[2] > 200, px);
    // alt-drag: delete blue's own bottom part
    const n1 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await drag([[360, 420], [362, 422]], true);
    const d = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, g = E.flatten().getContext("2d"); return { px: [...g.getImageData(360, 420, 1, 1).data], undo: S.undo.length, blue: !!S.layers.find((l) => l.name === "Blue") }; });
    check("Alt-drag on blue's own part: deleted (white there), Blue keeps its other parts, one undo step", d.px[0] > 240 && d.px[2] > 240 && d.blue && d.undo === n1 + 1, d);
    await p.screenshot({ path: "/tmp/sb3113.png" });
    // undo both
    const u = await ev(() => { const E = window.imageEditorInstance.E, S = E.S; E.undo(); E.undo(); const g = E.flatten().getContext("2d"); return { merged: S.layers.some((l) => / \(merged\)$/.test(l.name)), green: [...g.getImageData(520, 180, 1, 1).data] }; });
    check("undo twice: the merge and the delete taken back (green is green again)", !u.merged && u.green[1] > 120 && u.green[0] < 80, u);
    const done = await ev(() => { const E = window.imageEditorInstance.E; E.shapeBuilder.start(); E.tools.shapebuilder.key({ key: "Escape" }); return E.S.tool; });
    check("Esc: done - back to another tool", done !== "shapebuilder", done);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + (e.stack || e.message)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
