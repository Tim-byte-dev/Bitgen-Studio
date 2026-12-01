#!/usr/bin/env node
/* bitGen Studio 3.81.0 against the RUNNING app (+ a real browser): a text "Sign" picked, Vanishing Point opened, + Preset
 * Cube - the Sign on the grid; the bar's ✎ row (font, size, colour, rotate) edits it and the grid follows; an edit from
 * Properties (setLayer) follows too; a REAL right-click on the grid = its menu, ⤓ Extract Contents = a new flat layer;
 * a REAL Enter with the focus on a bar button applies and closes the grid. Screenshot /tmp/vp381.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.vanish && window.imageEditorInstance.E.vanish.extract, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, D = E.D;
      E.openDoc(600, 400, "box.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 400); });
      const L = E.makeLayer("Sign", 600, 400, "text"); L.text = Object.assign({}, D.TEXT_DEFAULT, { str: "HELLO", font: "DejaVu Sans", x: 60, y: 160, size: 60, color: "#ff0000", align: "left" }); D.rasterize(L); E.addLayer(L, "text", false);
      E.renderLayersPanel(); E.ui.run("flt.vanish");
      document.getElementById("vpPre").value = "cube"; document.getElementById("vpPreAdd").click();
    });
    await p.waitForTimeout(200);
    const count = () => ev(() => { const R = window.imageEditorInstance.E.vanish.render(), d = R.getContext("2d").getImageData(0, 0, 600, 400).data; let r = 0, bl = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { if (d[i] > 180 && d[i + 2] < 80) r++; if (d[i + 2] > 180 && d[i] < 80) bl++; } return { r, bl }; });
    const s0 = await ev(() => { const V = window.imageEditorInstance.E.vanish.state(); return { n: V.items.length, own: V.items[0] && V.items[0].own != null, bar: ["vpTFont", "vpTSize", "vpTCol", "vpTRot", "vpTStr"].map((id) => !!document.getElementById(id)) }; });
    check("the Sign is on the grid and the bar has its ✎ row (font, size, colour, rotate, words)", s0.n === 1 && s0.own && s0.bar.every(Boolean), s0);
    const c0 = await count();
    await ev(() => { const el = document.getElementById("vpTCol"); el.value = "#0000ff"; el.dispatchEvent(new Event("change")); });
    await p.waitForTimeout(200);
    const c1 = await count();
    check("colour on the bar: the text on the grid turns blue (it follows its layer)", c0.r > 200 && c1.bl > 200 && c1.r < 20, { c0, c1 });
    const w0 = await ev(() => window.imageEditorInstance.E.vanish.state().items[0].w);
    await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.name === "Sign"); E.setLayer(L, "text size", (x) => { x.text.size = 100; }); E.drawOverlay(); });
    await p.waitForTimeout(200);
    const w1 = await ev(() => window.imageEditorInstance.E.vanish.state().items[0].w);
    check("an edit from Properties (the size) follows on the grid too - the picture taken again, bigger", w1 > w0 * 1.4, { w0, w1 });
    await ev(() => { const el = document.getElementById("vpTRot"); el.value = "25"; el.dispatchEvent(new Event("change")); const f = document.getElementById("vpTFont"); f.value = f.options[f.options.length - 1].value; f.dispatchEvent(new Event("change")); });
    await p.waitForTimeout(150);
    const t2 = await ev(() => { const L = window.imageEditorInstance.E.S.layers.find((l) => l.name === "Sign"); return { rot: L.text.rot, font: L.text.font }; });
    check("rotate and font on the bar change the text layer itself", t2.rot === 25 && t2.font !== "DejaVu Sans", t2);
    const T = async (x, y) => { const v = await ev(() => { const s = window.imageEditorInstance.state; return { z: s.zoom, x: s.panX, y: s.panY }; }); const r = await p.locator("#ieStage").boundingBox(); return [r.x + v.x + x * v.z, r.y + v.y + y * v.z]; };
    const mid = await ev(() => { const q = window.imageEditorInstance.E.vanish.planes()[0].q; return [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2]; });
    const a = await T(mid[0], mid[1]);
    await p.mouse.click(a[0], a[1], { button: "right" }); await p.waitForTimeout(200);
    const item = p.locator(".kxmenu :text('Extract Contents from Vanishing Point')");
    const menus = await ev(() => [...document.querySelectorAll(".kxmenu")].filter((m) => m.offsetParent).map((m) => m.textContent.slice(0, 160)));
    check("a real right-click on the grid shows its menu with ⤓ Extract Contents", await item.count() > 0, { menus, a });
    if (await item.count()) await item.first().click();
    await p.waitForTimeout(300);
    const s3 = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.name === "Extracted from Vanishing Point"); if (!L) return null; const d = L.canvas.getContext("2d").getImageData(0, 0, 600, 400).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) n++; return { n, open: !!E.vanish.state() }; });
    check("⤓ Extract = a new layer with the plane's contents taken out flat; Vanishing Point still open", s3 && s3.n > 2000 && s3.open, s3);
    await p.screenshot({ path: "/tmp/vp381.png" });
    await p.locator('[data-vpm="edit"]').click(); await p.waitForTimeout(100);
    const foc = await ev(() => document.activeElement && document.activeElement.tagName);
    await p.keyboard.press("Enter"); await p.waitForTimeout(400);
    const s4 = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.name === "Sign"); return { open: !!E.vanish.state(), vis: L.visible !== false, tool: E.S.tool }; });
    check("a real Enter (the focus on a bar button) applies and hides the grid; the Sign shown again", !s4.open && s4.vis && s4.tool !== "vanishpt", { s4, foc });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
