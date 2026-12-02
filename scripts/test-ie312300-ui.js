#!/usr/bin/env node
/* bitGen Studio 3.123.0 against the RUNNING app (+ a real browser): Smart Guides - a mouse drag with the Move tool lines a
 * layer's top up with another's (the guide shows while dragging), equal spacing in a row snaps to the same gap, Alt = no
 * smart snapping, View ▸ Smart Guides off = none. Screenshot /tmp/sg3123.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.smartGuides, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      E.openDoc(900, 500, "sg3123.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 900, 500); });
      E.structOp("layers", () => {
        const mk = (n, x, y, c) => { const R = E.makeLayer(n, S.w, S.h, "shape"); R.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x, y, w: 80, h: 80, fill: c, fillOn: true, strokeOn: false, radius: 0, radii: null }); D.rasterize(R); S.layers.push(R); return R; };
        mk("A", 100, 100, "#e02020"); mk("B", 260, 100, "#20a040"); mk("C", 500, 300, "#2040e0");
      });
      E.setActive(E.S.layers.findIndex((l) => l.name === "C")); E.setTool("move"); E.smartGuides.opt.on = true;
    });
    const XY = (x, y) => ev(([x, y]) => { const E = window.imageEditorInstance.E, S = E.S, r = E.stage.getBoundingClientRect(); return [r.left + S.panX + x * S.zoom, r.top + S.panY + y * S.zoom]; }, [x, y]);
    const boxC = () => ev(() => { const E = window.imageEditorInstance.E, b = E.dockers.boxOf(E.S.layers.find((l) => l.name === "C")); return [Math.round(b.x * 10) / 10, Math.round(b.y * 10) / 10]; });
    async function drag(dx, dy, alt, peek) { const cb = await boxC(), s = await XY(cb[0] + 40, cb[1] + 40), z = await ev(() => window.imageEditorInstance.E.S.zoom); if (alt) await p.keyboard.down("Alt"); await p.mouse.move(s[0], s[1]); await p.mouse.down(); for (let k = 1; k <= 10; k++) await p.mouse.move(s[0] + dx * z * k / 10, s[1] + dy * z * k / 10); const st = peek ? await ev(() => { const r = window.imageEditorInstance.E.smartGuides.state(); return r && { lines: r.lines.map((l) => l.axis + ":" + l.k + ":" + l.v), gaps: r.gaps.map((g) => g.size) }; }) : null; if (peek) await p.screenshot({ path: "/tmp/sg3123.png" }); await p.mouse.up(); if (alt) await p.keyboard.up("Alt"); await p.waitForTimeout(250); return st; }
    const c0 = await boxC();
    // 1. C's top 3 px below A's / B's top (y 103): snapped to 100, the guide shows while dragging
    const st1 = await drag(-100, -197, false, true), c1 = await boxC();
    check("a mouse drag bringing C's top 3 px from A / B's top: snapped onto it (y 100), a 'top' guide shown while dragging", c0[1] === 300 && c1[1] === 100 && st1 && st1.lines.some((l) => l === "y:top:100"), { c0, c1, st1 });
    // 2. equal spacing: A 100..180, B 260..340 (gap 80); C's left near 340 + 80 = 420
    const now = await boxC(); const want = 420 - now[0] + 3;
    const st2 = await drag(want, 0, false, true), c2 = await boxC();
    check("…along the row to 3 px past an equal gap: snapped so the gap B -> C = A -> B (80), both gaps shown", c2[0] === 420 && st2 && st2.gaps.length === 2 && st2.gaps.every((g) => g === 80), { c2, st2 });
    // 3. Alt: no smart snapping
    await drag(0, 3, true, false); const c3 = await boxC();
    check("Alt while dragging: no smart snapping (moved the full 3 px)", Math.abs(c3[1] - 103) < 0.6, c3);
    // 4. off
    await ev(() => { const E = window.imageEditorInstance.E; E.ui.run("view.smartguides"); });
    await drag(0, -2, false, false); const c4 = await boxC();
    const off = await ev(() => ({ on: window.imageEditorInstance.E.smartGuides.opt.on, menu: window.imageEditorInstance.E.ui.MENUS.find(([x]) => x === "View")[1].includes("view.smartguides") }));
    check("View ▸ Smart Guides off: the drag is not snapped (y 101, not 100)", !off.on && off.menu && Math.abs(c4[1] - 101) < 0.6, { off, c4 });
    await ev(() => window.imageEditorInstance.E.ui.run("view.smartguides"));
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + (e.stack || e.message)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
