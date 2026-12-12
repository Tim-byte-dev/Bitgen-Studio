#!/usr/bin/env node
/* bitGen Studio 3.342.0 against the RUNNING app (+ a real browser): 🪟 stained glass sits on its picture. Tim: "the stained glass seems to
 * be using the layer behind it and cutting it out as well to the transparent background, even when using a mosaic picture it doesn't
 * show the layer under". A landscape-like picture as the only layer: the glass keeps every pane solid and the fields show through; a
 * mosaic picture's panes let the landscape show through at Glass %; Behind ◌ keeps the old see-through glass. Screenshot /tmp/glass342.png */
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
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.puzzle && window.PCPuzzle && window.PCPuzzle.layerCanvas, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => { try { Object.keys(localStorage).filter((k) => /^pc\.pz\./.test(k)).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* fine */ } window.imageEditorInstance.E.setFull(true); }); await p.waitForTimeout(800);
    // a landscape-like picture as the ONLY layer (Tim's case): sky (light) on top, fields (dark green) below
    const run = (o) => ev((o) => {
      const E = window.imageEditorInstance.E;
      E.openDoc(600, 400, "landscape342.png", (g) => { const gr = g.createLinearGradient(0, 0, 0, 400); gr.addColorStop(0, "#ffe0b0"); gr.addColorStop(0.45, "#f0a060"); gr.addColorStop(0.5, "#507020"); gr.addColorStop(1, "#203810"); g.fillStyle = gr; g.fillRect(0, 0, 600, 400); });
      const L = E.layer(); E.setTool("puzzle"); E.puzzle.apply(L, Object.assign({ look: "glass", rows: 4, cols: 6, glass: 60, tint: 50 }, o)); E.renderOptions();
      const F = E.flatten().getContext("2d"), gn = E.puzzle.genOf(L), px = (x, y) => [...F.getImageData(Math.round(x), Math.round(y), 1, 1).data];
      const pts = gn.pieces.map((q) => px(q.cx, q.cy));
      return { minA: Math.min(...pts.map((a) => a[3])), low: px(300, 380), hole: E.puzzle.of(L).hole };
    }, o);
    const a = await run({ hole: "" });
    check("Tim's case - stained glass on the landscape (the only layer), Behind 🖼 the picture (the default): every pane stays SOLID - nothing goes transparent, so it does not save white",
      a.hole === "picture" && a.minA === 255, a);
    check("…and the dark fields show through the glass (not washed towards white)", a.low[0] < 120 && a.low[1] < 130 && a.low[2] < 90, a.low);
    const lab = await ev(() => document.querySelector("#kxOpts [data-pzh]").closest("label").textContent.trim().slice(0, 6));
    check("the bar calls it Behind for stained glass", lab === "Behind", lab);
    await ev(async () => { const E = window.imageEditorInstance.E, L = E.layer();
      const c = document.createElement("canvas"); c.width = 300; c.height = 200; const g = c.getContext("2d"); g.fillStyle = "#2050ff"; g.fillRect(0, 0, 300, 200);
      const img = new Image(); await new Promise((r) => { img.onload = r; img.src = c.toDataURL(); }); E.puzzle.mosaicFromImage(img, "blue.png"); });
    await p.waitForTimeout(500);
    const m = await ev(() => { const E = window.imageEditorInstance.E, F = E.flatten().getContext("2d"); return [...F.getImageData(300, 380, 1, 1).data]; });
    // 0.6 x the blue pane + 0.4 x the dark field under it
    check("🎨 a mosaic picture (all blue) at Glass 60 %: blue panes with the landscape still showing through them, solid", m[3] === 255 && m[2] > 140 && m[2] < 190 && m[0] < 60 && Math.abs(m[2] - (0.6 * 255 + 0.4 * a.low[2])) < 20, { m, low: a.low });
    const b2 = await run({ hole: "clear" });
    check("Behind ◌ the layers under it: the see-through glass as before (the panes at Glass %, the layers under them show)", b2.hole === "clear" && b2.minA < 200 && b2.minA > 100, b2);
    await p.screenshot({ path: "/tmp/glass342.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
