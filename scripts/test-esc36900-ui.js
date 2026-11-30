#!/usr/bin/env node
/* bitGen Studio 3.69.0 against the RUNNING app (+ a real browser): Tim (verbatim): "also remove the bounding box from
 * dynamic text when deselected. esc in image editor deselects everything".
 * A Dynamic Text (paragraph text with ☐ Dynamic text): its dashed box shows while it is picked and NOT once it is
 * deselected (a click on nothing / Esc); Esc with a selected area + a picked layer + Layers picks (Move tool, and a
 * drawing tool) clears all of them (the area, the picked object, the picks) - the overlay pixels are checked. */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.deselectAll, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(600, 400, "esc.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 400); }); });
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      const L = E.makeLayer("Dyn", S.w, S.h, "text"); L.text = Object.assign({}, D.TEXT_DEFAULT, { str: "fit me", x: 100, y: 100, size: 30, color: "#000000", box: { w: 300, h: 120 }, dyn: true }); D.rasterize(L); E.addLayer(L, "text", false); E.setTool("move"); });
    await p.waitForTimeout(250);
    // the overlay's blue-dash pixels along the box's top edge (y = 100, x 120..380)
    const boxInk = () => ev(() => { const E = window.imageEditorInstance.E; E.drawOverlay(); const c = document.getElementById("ieOverlay");     // the overlay: picture px
      const g = c.getContext("2d"), d = g.getImageData(120, 98, 260, 5).data;
      let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 60 && d[i + 2] > 150 && d[i] < 120) n++; return n; });
    await ev(() => { const E = window.imageEditorInstance.E; E.S.objSel = true; E.drawOverlay(); });
    const on = await boxInk();
    check("a picked Dynamic Text shows its dashed box", on > 20, on);
    await ev(() => { const E = window.imageEditorInstance.E; E.S.objSel = false; E.drawOverlay(); });
    const off = await boxInk();
    check("deselected: no box", off === 0, off);
    // Esc deselects everything: a selected area + the picked text + Layers picks
    const setup = () => ev(() => { const E = window.imageEditorInstance.E, S = E.S; const m = new Uint8Array(S.w * S.h); for (let y = 50; y < 150; y++) for (let x = 50; x < 250; x++) m[y * S.w + x] = 255; E.changeSel(m); S.objSel = true; S.picks = [S.layers[0].id]; E.drawOverlay(); return { sel: E.hasSel(), obj: S.objSel, picks: S.picks.length }; });
    const st = () => ev(() => { const E = window.imageEditorInstance.E, S = E.S; return { sel: E.hasSel(), obj: S.objSel, picks: S.picks.length, tool: S.tool }; });
    const s0 = await setup();
    await p.locator("#ieStage").focus(); await p.keyboard.press("Escape"); await p.waitForTimeout(150);
    const s1 = await st();
    check("Esc (Move tool): the selected area, the picked text and the Layers picks all deselected", s0.sel && s0.obj && s0.picks === 1 && !s1.sel && s1.obj === false && s1.picks === 0, { s0, s1 });
    check("...and the text's box is gone", (await boxInk()) === 0);
    await ev(() => window.imageEditorInstance.E.setTool("paint"));
    const s2 = await setup();
    await p.locator("#ieStage").focus(); await p.keyboard.press("Escape"); await p.waitForTimeout(150);
    const s3 = await st();
    check("Esc with the Brush: everything deselected too (and no tool, as before)", s2.sel && !s3.sel && s3.obj === false && s3.picks === 0 && s3.tool === "none", { s2, s3 });
    await ev(() => window.imageEditorInstance.E.setTool("move"));
    await ev(() => { const E = window.imageEditorInstance.E; E.ui.run("sel.clearall"); });
    check("Shift+Ctrl+A (Clear All Selections) still works the same way", (await st()).sel === false);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
