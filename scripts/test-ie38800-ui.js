#!/usr/bin/env node
/* bitGen Studio 3.88.0 against the RUNNING app (+ a real browser): the timeline's ribbon has VANISHING POINT and TEXT & PATH
 * tabs (tlietools.js). A REAL click on "Vanishing Point on This Frame" opens the frame at the playhead in the image editor
 * with Vanishing Point on; + Cube, ⎘ Stamp, ✔ Apply from the timeline; TEXT & PATH: the image editor's Pen and Horizontal
 * Type, Path Selection from the group's ▾ menu, the timeline's own Text tool. Tim: "add the vp tools and all the text /path
 * tools to the main timeline docker" */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.vanish && window.TlIETools && window.TlCadBar, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { window.TlCadBar.show(true); const bar = document.getElementById("tlCadBar"); if (bar && bar.scrollIntoView) bar.scrollIntoView({ block: "center" }); });
    await p.waitForTimeout(200);
    const tabs = await ev(() => [...document.querySelectorAll("#tlCadBar [data-tab]")].map((t) => t.dataset.tab + ":" + t.textContent));
    check("the timeline's ribbon has the Vanishing Point and Text & Path tabs", tabs.some((t) => /^vp:vanishing point$/i.test(t)) && tabs.some((t) => /^textpath:text & path$/i.test(t)), tabs);
    await p.locator('#tlCadBar [data-tab="vp"]').click(); await p.waitForTimeout(100);
    await p.locator('#tlCadBar .cbb[data-id="vp_frame"]').click(); await p.waitForTimeout(600);
    const s1 = await ev(() => { const E = window.imageEditorInstance.E, V = E.vanish.state(); return { name: E.S.name, open: !!V, mode: V && V.mode, w: E.S.w }; });
    check("a real click on Vanishing Point on This Frame: the frame at the playhead in the image editor, Vanishing Point on (Create Plane)", /^timeline-frame-/.test(s1.name) && s1.open && s1.mode === "create" && s1.w > 0, s1);
    await ev(() => document.querySelector('#tlCadBar [data-tab="vp"]') && window.TlCadBar.ui.setTab("vp")); await p.waitForTimeout(100);
    await p.locator('#tlCadBar .cbb[data-id="vp_cube"]').click(); await p.waitForTimeout(300);
    check("+ Cube from the timeline: three joined planes on the timeline's picture", await ev(() => window.imageEditorInstance.E.vanish.planes().length === 3));
    await p.locator('#tlCadBar .cbb[data-id="vp_stamp"]').click(); await p.waitForTimeout(200);
    check("⎘ Stamp from the timeline: the Vanishing Point stamp", await ev(() => window.imageEditorInstance.E.vanish.state().mode === "stamp"));
    await p.locator('#tlCadBar .cbb[data-id="vp_apply"]').click(); await p.waitForTimeout(300);
    check("✔ Apply from the timeline closes the grid (same picture kept)", await ev(() => !window.imageEditorInstance.E.vanish.state() && /^timeline-frame-/.test(window.imageEditorInstance.E.S.name)));
    await ev(() => window.TlCadBar.ui.setTab("textpath")); await p.waitForTimeout(150);
    await p.locator('#tlCadBar .cbb[data-id="ie_pen"]').click(); await p.waitForTimeout(250);
    check("Text & Path ▸ Pen: the image editor's Pen on the same timeline picture", await ev(() => window.imageEditorInstance.E.S.tool === "pen" && /^timeline-frame-/.test(window.imageEditorInstance.E.S.name)));
    await p.locator('#tlCadBar .cbb[data-id="ie_type"]').click(); await p.waitForTimeout(200);
    check("Text & Path ▸ Horizontal Type: the image editor's Type tool", await ev(() => window.imageEditorInstance.E.S.tool === "type"));
    const gi = await ev(() => { const g = [...document.querySelectorAll("#tlCadBar .cbgl")].find((x) => /^pen/i.test(x.textContent)); return g ? g.dataset.menu : null; });
    await p.locator(`#tlCadBar [data-menu="${gi}"]`).click(); await p.waitForTimeout(150);
    const mi = await ev(() => [...document.querySelectorAll(".cbmenu .mi")].map((m) => m.textContent));
    await p.locator(".cbmenu .mi", { hasText: "Path Selection" }).click(); await p.waitForTimeout(200);
    check("the Pen group's ▾ has every pen tool; Path Selection picked from it", ["Pen", "Freeform Pen", "Curvature Pen", "Add Anchor Point", "Delete Anchor Point", "Convert Point", "Path Selection", "Direct Selection", "Custom Shape"].every((t) => mi.some((m) => m.includes(t))) && await ev(() => window.imageEditorInstance.E.S.tool === "pathsel"), mi);
    await p.locator('#tlCadBar .cbb[data-id="tl_text"]').click(); await p.waitForTimeout(150);
    check("Text & Path ▸ Text (timeline): the timeline's own Text tool", await ev(() => window.TlCanvas.state.tool === "text"));
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
