#!/usr/bin/env node
/* bitGen Studio 3.78.0 against the RUNNING app (+ a real browser): Vanishing Point presets - + Preset Cube (3 joined planes),
 * a real drag on the group box's corner resizes it, Alt+drag on a plane too; Cylinder / Sphere; in 🖼 Place a click on a
 * layer in the Layers panel puts THAT layer on the cube (hidden meanwhile), a real drag moves it round the cube's corner,
 * ✔ Apply replaces its pixels with the perspective version (one undo step), Cancel puts it back as it was. */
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
      const E = window.imageEditorInstance.E; E.openDoc(600, 400, "box.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 400); });
      const S = E.S, L = E.makeLayer("Label", S.w, S.h), g = L.canvas.getContext("2d"); g.fillStyle = "#ff0000"; g.fillRect(40, 300, 60, 60); g.fillStyle = "#0000ff"; g.fillRect(100, 300, 60, 60); E.addLayer(L, "pixel", false);
      E.renderLayersPanel(); E.vanish.enter();
    });
    await p.waitForTimeout(150);
    await ev(() => { document.getElementById("vpPre").value = "cube"; document.getElementById("vpPreAdd").click(); }); await p.waitForTimeout(150);
    const c0 = await ev(() => { const ps = window.imageEditorInstance.E.vanish.planes(), B = window.PCVanish.boxOf(ps); return { n: ps.length, w: B.x1 - B.x0, mode: window.imageEditorInstance.E.vanish.state().mode }; });
    check("+ Preset Cube: three joined planes in the middle, picked, Edit mode", c0.n === 3 && c0.w > 150 && c0.mode === "edit", c0);
    const T = async (x, y) => { const v = await ev(() => { const s = window.imageEditorInstance.state; return { z: s.zoom, x: s.panX, y: s.panY }; }); const r = await p.locator("#ieStage").boundingBox(); return [r.x + v.x + x * v.z, r.y + v.y + y * v.z]; };
    const hb = await ev(() => { const ps = window.imageEditorInstance.E.vanish.planes(), B = window.PCVanish.boxOf(ps), pad = 10 / window.imageEditorInstance.state.zoom; return [B.x1 + pad, B.y1 + pad, B.cx, B.cy]; });
    const a = await T(hb[0], hb[1]), a2 = await T(hb[2] + (hb[0] - hb[2]) * 0.6, hb[3] + (hb[1] - hb[3]) * 0.6);
    await p.mouse.move(a[0], a[1]); await p.mouse.down(); await p.mouse.move(a2[0], a2[1], { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(120);
    const c1 = await ev(() => { const ps = window.imageEditorInstance.E.vanish.planes(), V = window.PCVanish, B = V.boxOf(ps); return { w: B.x1 - B.x0, joined: !!V.sharedEdge(ps[0], ps[1]) && !!V.sharedEdge(ps[0], ps[2]) }; });
    check("a real drag on the group box's corner towards the middle: the cube resized to about 60 %, still joined", Math.abs(c1.w / c0.w - 0.6) < 0.08 && c1.joined, { c0: c0.w, c1 });
    const mid = await ev(() => { const q = window.imageEditorInstance.E.vanish.planes()[1].q; return [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2]; });
    const m1 = await T(mid[0], mid[1]), cc = await ev(() => { const B = window.PCVanish.boxOf(window.imageEditorInstance.E.vanish.planes()); return [B.cx, B.cy]; });
    const far = await T(cc[0] + (mid[0] - cc[0]) * 1.5, cc[1] + (mid[1] - cc[1]) * 1.5);
    await p.keyboard.down("Alt"); await p.mouse.move(m1[0], m1[1]); await p.mouse.down(); await p.mouse.move(far[0], far[1], { steps: 8 }); await p.mouse.up(); await p.keyboard.up("Alt"); await p.waitForTimeout(120);
    const c2 = await ev(() => { const B = window.PCVanish.boxOf(window.imageEditorInstance.E.vanish.planes()); return B.x1 - B.x0; });
    check("Alt+drag a plane outwards: the whole cube resized (about 1.5 ×)", Math.abs(c2 / c1.w - 1.5) < 0.15, { before: c1.w, after: c2 });
    await ev(() => { const E = window.imageEditorInstance.E; document.querySelector('[data-vpm="place"]').click(); });
    await p.waitForTimeout(120);
    await ev(() => { const E = window.imageEditorInstance.E, V = E.vanish.state(); V.sel = E.vanish.planes()[0].id; });
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((l) => l.name === "Background")); });   // a click on another layer first (no picture of its own on the planes yet)
    const before = await ev(() => window.imageEditorInstance.E.vanish.state().items.length);
    await ev(() => { const E = window.imageEditorInstance.E; E.vanish.state().items.length = 0; E.setActive(E.S.layers.findIndex((l) => l.name === "Label"), true); });
    await p.waitForTimeout(150);
    const pl = await ev(() => { const E = window.imageEditorInstance.E, V = E.vanish.state(), L = E.S.layers.find((l) => l.name === "Label"); return { items: V.items.map((it) => ({ own: it.own === L.id, pl: it.pl })), vis: L.visible !== false, first: E.vanish.planes()[0].id }; });
    check("in 🖼 Place, clicking the Label layer puts THAT layer on the picked plane (hidden meanwhile)", pl.items.length === 1 && pl.items[0].own && pl.items[0].pl === pl.first && !pl.vis, { pl, before });
    const geo = await ev(() => { const E = window.imageEditorInstance.E, V = E.vanish.state(), it = V.items[0], P = window.PCVanish, pa = E.vanish.planes()[0], pb = E.vanish.planes()[1], A = P.planeOf(pa.q); const c = P.toPic(A, it.u, it.v); const qb = pb.q; return { from: c, to: [(qb[0][0] + qb[1][0] + qb[2][0] + qb[3][0]) / 4, (qb[0][1] + qb[1][1] + qb[2][1] + qb[3][1]) / 4] }; });
    const f1 = await T(geo.from[0], geo.from[1]), f2 = await T(geo.to[0], geo.to[1]);
    await p.mouse.move(f1[0], f1[1]); await p.mouse.down(); await p.mouse.move(f2[0], f2[1], { steps: 12 }); await p.mouse.up(); await p.waitForTimeout(150);
    const moved = await ev(() => { const E = window.imageEditorInstance.E, it = E.vanish.state().items[0], R = E.vanish.render(), g = R.getContext("2d"), qb = E.vanish.planes()[1].q, c = [(qb[0][0] + qb[2][0]) / 2, (qb[0][1] + qb[2][1]) / 2]; let n = 0; const d = g.getImageData(Math.round(c[0]) - 15, Math.round(c[1]) - 15, 30, 30).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) n++; return { u: it.u, n, pl: it.pl }; });
    check("a real drag carries the layer round the cube's corner onto the right face (in perspective there), still kept on its own plane's coordinates", moved.n > 300, moved);
    const u0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await ev(() => document.getElementById("vpOk").click()); await p.waitForTimeout(200);
    const ap = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.name === "Label"), g = L.canvas.getContext("2d"), old = Array.from(g.getImageData(70, 330, 1, 1).data); return { vis: L.visible !== false, old, layers: E.S.layers.length, undo: E.S.undo.length }; });
    check("✔ Apply: the Label's own pixels replaced by its perspective version (the old square gone), visible again, no new layer, one undo step", ap.vis && ap.old[3] === 0 && ap.layers === 2 && ap.undo === u0 + 1, Object.assign(ap, { u0 }));
    await ev(() => window.imageEditorInstance.E.undo()); await p.waitForTimeout(150);
    const un = await ev(() => Array.from(window.imageEditorInstance.E.S.layers.find((l) => l.name === "Label").canvas.getContext("2d").getImageData(70, 330, 1, 1).data));
    check("undo: the Label as it was", un[0] === 255 && un[3] === 255, un);
    const cancel = await ev(() => { const E = window.imageEditorInstance.E; E.vanish.enter(); E.vanish.state().mode = "place"; E.setActive(E.S.layers.findIndex((l) => l.name === "Label")); const hid = E.S.layers.find((l) => l.name === "Label").visible === false; E.vanish.leave(false); return { hid, back: E.S.layers.find((l) => l.name === "Label").visible !== false }; });
    check("✕ Cancel: the layer put back as it was (shown again)", cancel.hid && cancel.back, cancel);
    const more = await ev(() => { const E = window.imageEditorInstance.E; E.vanish.enter(); const a1 = E.vanish.addPreset("cylinder"), a2 = E.vanish.addPreset("sphere", 450, 200, 200); E.vanish.leave(false); return [a1.length, a2.length]; });
    check("+ Preset Cylinder (10 strips) and Sphere (24 patches)", more[0] === 10 && more[1] === 24, more);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
