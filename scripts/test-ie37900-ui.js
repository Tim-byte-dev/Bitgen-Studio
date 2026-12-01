#!/usr/bin/env node
/* bitGen Studio 3.79.0 against the RUNNING app (+ a real browser): Filter ▸ Vanishing Point with the "Sticker" layer picked
 * - as soon as there is a plane (+ Preset Cube) the Sticker shows on the grid (hidden as a layer), the mode stays Edit
 * Plane; a REAL Ctrl+drag moves it round the cube's corner without moving any plane; Delete takes it off (shown again);
 * with the photo (Background) picked nothing is put on the grid. */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.vanish && window.imageEditorInstance.E.vanish.addPreset, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E; E.openDoc(600, 400, "room.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 400); });
      const S = E.S, L = E.makeLayer("Sticker", S.w, S.h), g = L.canvas.getContext("2d"); g.fillStyle = "#ff0000"; g.fillRect(40, 300, 50, 50); g.fillStyle = "#0000ff"; g.fillRect(90, 300, 50, 50); E.addLayer(L, "pixel", false);
      E.renderLayersPanel(); E.ui.run("flt.vanish");
    });
    await p.waitForTimeout(150);
    const s0 = await ev(() => window.imageEditorInstance.E.vanish.state().items.length);
    await ev(() => { document.getElementById("vpPre").value = "cube"; document.getElementById("vpPreAdd").click(); }); await p.waitForTimeout(150);
    const s1 = await ev(() => { const E = window.imageEditorInstance.E, V = E.vanish.state(), L = E.S.layers.find((l) => l.name === "Sticker"); return { n: V.items.length, own: V.items[0] && V.items[0].own === L.id, hid: L.visible === false, mode: V.mode }; });
    check("Sticker picked: nothing yet with no plane; + Preset Cube = the Sticker on the grid at once (hidden as a layer), Edit Plane kept", s0 === 0 && s1.n === 1 && s1.own && s1.hid && s1.mode === "edit", { s0, s1 });
    const T = async (x, y) => { const v = await ev(() => { const s = window.imageEditorInstance.state; return { z: s.zoom, x: s.panX, y: s.panY }; }); const r = await p.locator("#ieStage").boundingBox(); return [r.x + v.x + x * v.z, r.y + v.y + y * v.z]; };
    const geo = await ev(() => { const E = window.imageEditorInstance.E, P = window.PCVanish, it = E.vanish.state().items[0], ps = E.vanish.planes(), A = P.planeOf(ps[0].q); const qb = ps[1].q; return { from: P.toPic(A, it.u, it.v), to: [(qb[0][0] + qb[2][0]) / 2, (qb[0][1] + qb[2][1]) / 2], q: JSON.stringify(ps.map((x) => x.q)) }; });
    const a = await T(geo.from[0], geo.from[1]), c = await T(geo.to[0], geo.to[1]);
    await p.keyboard.down("Control"); await p.mouse.move(a[0], a[1]); await p.mouse.down(); await p.mouse.move(c[0], c[1], { steps: 12 }); await p.mouse.up(); await p.keyboard.up("Control"); await p.waitForTimeout(150);
    const s2 = await ev(() => { const E = window.imageEditorInstance.E, R = E.vanish.render(), g = R.getContext("2d"), qb = E.vanish.planes()[1].q, m = [(qb[0][0] + qb[2][0]) / 2, (qb[0][1] + qb[2][1]) / 2]; let n = 0; const d = g.getImageData(Math.round(m[0]) - 12, Math.round(m[1]) - 12, 24, 24).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) n++; return { n, q: JSON.stringify(E.vanish.planes().map((x) => x.q)), mode: E.vanish.state().mode }; });
    check("a real Ctrl+drag in Edit Plane moves the Sticker round the corner onto the right face - the planes not moved", s2.n > 200 && s2.q === geo.q && s2.mode === "edit", { n: s2.n, same: s2.q === geo.q });
    await ev(() => { const E = window.imageEditorInstance.E; document.querySelector('[data-vpm="place"]').click(); E.vanish.state().active = 0; });
    await p.locator("#ieStage").focus(); await p.keyboard.press("Delete"); await p.waitForTimeout(120);
    const s3 = await ev(() => { const E = window.imageEditorInstance.E; return { n: E.vanish.state().items.length, vis: E.S.layers.find((l) => l.name === "Sticker").visible !== false }; });
    check("Delete takes it off the grid - the Sticker shown again as it was", s3.n === 0 && s3.vis, s3);
    const s4 = await ev(() => { const E = window.imageEditorInstance.E; E.vanish.leave(false); E.setActive(0); E.vanish.enter(); const n = E.vanish.state().items.length; E.vanish.leave(false); return n; });
    check("with the photo (Background) picked nothing is put on the grid", s4 === 0, s4);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
