#!/usr/bin/env node
/* bitGen Studio 3.71.0 against the RUNNING app (+ a real browser, real mouse drags): the 3D PATH, part 2 (pcpath3d.js) -
 * Tim: "finish the 3d path". A text on a three-point curve, 🧊 3D path on (Flat, no tilt): ✋ Shape it on the canvas -
 * the handles drawn on the points; dragging the last point's handle UP brings it nearer (its depth > 0, the letters there
 * bigger), one undo step; a drag on empty canvas turns the view (Turn changes), one undo step; ⟲ Flat; Enter leaves. */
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
  const ev = (f, a) => p.evaluate(f, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.path3d && window.imageEditorInstance.E.path3d.edit, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(700, 500, "depth.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 700, 500); });
      const S = E.S, D = E.D, L = E.makeLayer("Deep", S.w, S.h, "text");
      L.text = Object.assign({}, D.TEXT_DEFAULT, { str: "NEAR AND FAR AWAY ALONG THE PATH", font: "DejaVu Sans", x: 80, y: 260, size: 30, color: "#000000", align: "left", path: { kind: "curve", pts: [[0, 0], [270, 0], [540, 0]], offset: 0, d3: { on: true, shape: "tilt", tilt: 0, turn: 0, lens: 40, fade: 0 } } });
      D.rasterize(L); E.addLayer(L, "text", false); E.ui.showTab && E.ui.showTab("pcProps"); E.ui.props(); });
    await p.waitForTimeout(250);
    const T = async (x, y) => { const v = await ev(() => { const s = window.imageEditorInstance.state; return { z: s.zoom, x: s.panX, y: s.panY }; }); const r = await p.locator("#ieStage").boundingBox(); return [r.x + v.x + x * v.z, r.y + v.y + y * v.z]; };
    const drag = async (x0, y0, x1, y1) => { const a = await T(x0, y0), c = await T(x1, y1); await p.mouse.move(a[0], a[1]); await p.mouse.down(); await p.mouse.move(c[0], c[1], { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(120); };
    const st = () => ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.name === "Deep"), pp = window.PCText.pathPlaces(L.text, L.canvas.getContext("2d"));
      const sc = pp.places.filter((q) => q.on).map((q) => Math.hypot(q.m[2], q.m[3])); return { d3: JSON.parse(JSON.stringify(L.text.path.d3)), undo: E.S.undo.length, tool: E.S.tool, first: sc[0], last: sc[sc.length - 1], handles: E.path3d.handles(L) }; });
    check("Properties ▸ 🧊 3D path has ✋ Shape it on the canvas", await ev(() => !!document.getElementById("pp3Edit")));
    await ev(() => document.getElementById("pp3Edit").click()); await p.waitForTimeout(150);
    const s0 = await st();
    check("✋: the 3D path tool, a handle on each of the curve's three points (where they are seen)", s0.tool === "path3d" && s0.handles.length === 3 && Math.abs(s0.handles[2].x - 620) < 2 && Math.abs(s0.handles[2].y - 260) < 2, s0.handles);
    await drag(620, 260, 620, 160);
    const s1 = await st();
    check("dragging the last point's handle up 100 px: it comes nearer (depth ≈ +150), one undo step", s1.d3.z[2] > 120 && s1.d3.z[2] < 180 && !s1.d3.z[0] && s1.undo === s0.undo + 1, { z: s1.d3.z, undo: [s0.undo, s1.undo] });
    check("...the letters near that end are bigger than at the start", s1.last > s1.first * 1.1, { first: s1.first, last: s1.last });
    await drag(350, 420, 450, 420);
    const s2 = await st();
    check("a drag on empty canvas turns the view (Turn ≈ 40°), one undo step, the depths kept", s2.d3.turn > 30 && s2.d3.turn < 50 && s2.undo === s1.undo + 1 && s2.d3.z[2] === s1.d3.z[2], s2.d3);
    await ev(() => window.imageEditorInstance.E.undo()); await p.waitForTimeout(120);
    check("undo: the turn back, the depth still there", (await st()).d3.turn === 0 && (await st()).d3.z[2] === s1.d3.z[2]);
    await ev(() => document.getElementById("p3Flat").click()); await p.waitForTimeout(120);
    check("⟲ Flat: every depth 0 again", (await st()).d3.z.every((v) => !v));
    await p.locator("#ieStage").focus(); await p.keyboard.press("Enter"); await p.waitForTimeout(150);
    check("Enter: done (the tool before it)", (await st()).tool !== "path3d");
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
