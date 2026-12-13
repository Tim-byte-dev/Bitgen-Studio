#!/usr/bin/env node
/* bitGen Studio 3.86.0 against the RUNNING app (+ a real browser): Vanishing Point open with a "Sign" text on a cube; a REAL
 * click on the Move tool's button (and the V key) keeps the grid open in ✋ Move / Place; no layer box is drawn - only the
 * handles (corners, edge middles, middle, turn); a real drag on an edge's middle stretches it one way, on the middle moves
 * it; a real double-click on it opens its words. Screenshot /tmp/vp386.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.vanish && window.imageEditorInstance.E.vanish.tearTo, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, D = E.D;
      E.openDoc(600, 400, "box.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 400); });
      const L = E.makeLayer("Sign", 600, 400, "text"); L.text = Object.assign({}, D.TEXT_DEFAULT, { str: "HELLO", font: "DejaVu Sans", x: 60, y: 160, size: 50, color: "#d00000", align: "left" }); D.rasterize(L); E.addLayer(L, "text", false);
      E.renderLayersPanel(); E.ui.run("flt.vanish"); document.getElementById("vpPre").value = "cube"; document.getElementById("vpPreAdd").click();
    });
    await p.waitForTimeout(200);
    const T = async (x, y) => { const v = await ev(() => { const s = window.imageEditorInstance.state; return { z: s.zoom, x: s.panX, y: s.panY }; }); const r = await p.locator("#ieStage").boundingBox(); return [r.x + v.x + x * v.z, r.y + v.y + y * v.z]; };
    const drag = async (x0, y0, x1, y1) => { const a = await T(x0, y0), c = await T(x1, y1); await p.mouse.move(a[0], a[1]); await p.mouse.down(); await p.mouse.move(c[0], c[1], { steps: 10 }); await p.mouse.up(); await p.waitForTimeout(150); };
    await p.locator('.ietool[data-tools*="move"]').first().click(); await p.waitForTimeout(150);
    const s1 = await ev(() => { const E = window.imageEditorInstance.E, V = E.vanish.state(); return { open: !!V, mode: V && V.mode, tool: E.S.tool, btn: (document.querySelector('[data-vpm="place"]') || {}).textContent }; });
    check("a real click on the Move tool's button keeps the grid open - ✋ Move / Place", s1.open && s1.mode === "place" && s1.tool === "vanishpt" && /Move/.test(s1.btn), s1);
    await ev(() => { document.querySelector('[data-vpm="edit"]').click(); }); await p.locator("#ieStage").focus(); await p.keyboard.press("v"); await p.waitForTimeout(150);
    check("...and the V key too", await ev(() => { const V = window.imageEditorInstance.E.vanish.state(); return !!V && V.mode === "place" && window.imageEditorInstance.E.S.tool === "vanishpt"; }));
    check("no layer box on the grid (the Move tool's handles / the pick highlight stay off)", await ev(() => { const E = window.imageEditorInstance.E; return !(E.handles && E.handles.box && E.handles.box() && E.S.tool === "move"); }));
    const hs = await ev(() => { const E = window.imageEditorInstance.E, P = window.PCVanish, V = E.vanish.state(), it = V.items[V.active], pl = P.planeOf(E.vanish.planes().find((x) => x.id === it.pl).q), at = (a, b2) => P.toPic(pl, ...P.itemPlanePt(it, a, b2)); return { right: at(1, 0.5), rightOut: at(1.4, 0.5), mid: at(0.5, 0.5), sx: it.sx || 1, sy: it.sy || 1, k: it.k, u: it.u }; });
    await drag(hs.right[0], hs.right[1], hs.rightOut[0], hs.rightOut[1]);
    const s2 = await ev(() => { const V = window.imageEditorInstance.E.vanish.state(), it = V.items[V.active]; return { sx: it.sx || 1, sy: it.sy || 1, k: it.k }; });
    check("a real drag on the right edge's middle handle stretches it that way only", s2.sx > 1.5 && Math.abs(s2.sy - 1) < 1e-9 && s2.k === hs.k, s2);
    const m2 = await ev(() => { const E = window.imageEditorInstance.E, P = window.PCVanish, V = E.vanish.state(), it = V.items[V.active], pl = P.planeOf(E.vanish.planes().find((x) => x.id === it.pl).q); return { mid: P.toPic(pl, it.u, it.v), u: it.u, v: it.v }; });
    await drag(m2.mid[0], m2.mid[1], m2.mid[0] - 20, m2.mid[1] + 15);
    const s3 = await ev(() => { const V = window.imageEditorInstance.E.vanish.state(), it = V.items[V.active]; return { u: it.u, v: it.v }; });
    check("a real drag on the middle handle moves it on the plane", Math.hypot(s3.u - m2.u, s3.v - m2.v) > 10, { s3, m2 });
    await p.screenshot({ path: "/tmp/vp386.png" });
    const m3 = await ev(() => { const E = window.imageEditorInstance.E, P = window.PCVanish, V = E.vanish.state(), it = V.items[V.active], pl = P.planeOf(E.vanish.planes().find((x) => x.id === it.pl).q); return P.toPic(pl, ...P.itemPlanePt(it, 0.3, 0.5)); });
    const a3 = await T(m3[0], m3[1]); await p.mouse.dblclick(a3[0], a3[1]); await p.waitForTimeout(250);
    // 3.373.0: no dialog any more - a box to type in right there, the grid stays open (test-vp373-ui)
    check("a real double-click on the text on the grid opens its words (edit inside the grid - typed in place since 3.373.0)", await p.locator("#ieStage .pctext").count() === 1 && await ev(() => !!window.imageEditorInstance.E.vanish.state()));
    await p.keyboard.press("Escape"); await p.waitForTimeout(150);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
