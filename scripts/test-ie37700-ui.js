#!/usr/bin/env node
/* bitGen Studio 3.77.0 against the RUNNING app (+ a real browser, real clicks and drags): right-click the "Wall" layer ▸
 * Filters ▸ Vanishing Point… works on that layer; four clicks make a plane; a real Ctrl+drag of its right edge's middle
 * tears off a second plane round the corner (they share the edge; dragging the shared corner moves both); a picture
 * placed across the corner goes onto both planes; ✔ Apply puts it ONTO the Wall (no new layer, one undo step); ⌒ Curve
 * turns a plane into joined strips and the picture goes round them. */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.vanish && window.imageEditorInstance.E.vanish.curve, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E; E.openDoc(600, 400, "room.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 400); });
      const S = E.S;
      const P = E.makeLayer("Poster", S.w, S.h), pg = P.canvas.getContext("2d"); pg.fillStyle = "#ff0000"; pg.fillRect(20, 20, 100, 100); pg.fillStyle = "#0000ff"; pg.fillRect(120, 20, 100, 100); E.addLayer(P, "pixel", false); P.visible = false;
      const W = E.makeLayer("Wall", S.w, S.h), wg = W.canvas.getContext("2d"); wg.fillStyle = "#808080"; wg.fillRect(0, 0, 600, 400); E.addLayer(W, "pixel", false);
      E.renderLayersPanel();
    });
    const menu = await ev(() => { const E = window.imageEditorInstance.E, it = E.ui.layerMenuItems().find((x) => x && x.label === "Filters"); return it ? it.items : null; });
    check("right-click a layer: a Filters ▸ submenu with Vanishing Point…", menu && menu.join() === "flt.vanishlayer", menu);
    await ev(() => window.imageEditorInstance.E.ui.run("flt.vanishlayer")); await p.waitForTimeout(150);
    const st0 = await ev(() => { const E = window.imageEditorInstance.E, V = E.vanish.state(); return { on: !!V, target: V && E.S.layers.find((l) => l.id === V.target).name, into: V && V.into, sample: V && V.opts.sample, bar: (document.getElementById("vpInto") || {}).value }; });
    check("...it works on that layer: the Wall (Apply into it, the stamp copies from it)", st0.on && st0.target === "Wall" && st0.into === "layer" && st0.sample === "layer" && st0.bar === "layer", st0);
    const T = async (x, y) => { const v = await ev(() => { const s = window.imageEditorInstance.state; return { z: s.zoom, x: s.panX, y: s.panY }; }); const r = await p.locator("#ieStage").boundingBox(); return [r.x + v.x + x * v.z, r.y + v.y + y * v.z]; };
    for (const [x, y] of [[100, 80], [300, 110], [300, 290], [100, 320]]) { const a = await T(x, y); await p.mouse.click(a[0], a[1]); await p.waitForTimeout(60); }
    const n1 = await ev(() => window.imageEditorInstance.E.vanish.planes().length);
    check("four clicks: a plane", n1 === 1, n1);
    const m = await T(300, 200), m2 = await T(460, 210);
    await p.keyboard.down("Control"); await p.mouse.move(m[0], m[1]); await p.mouse.down(); await p.mouse.move(m2[0], m2[1], { steps: 8 }); await p.mouse.up(); await p.keyboard.up("Control"); await p.waitForTimeout(150);
    const two = await ev(() => { const E = window.imageEditorInstance.E, ps = E.vanish.planes(), V = window.PCVanish; return { n: ps.length, shared: ps.length === 2 && !!V.sharedEdge(ps[0], ps[1]), q: ps[1] && ps[1].q }; });
    check("a real Ctrl+drag of the right edge's middle: a second plane torn off round the corner, sharing that edge", two.n === 2 && two.shared && two.q.every((c) => c[0] >= 299), two);
    const c0 = await T(300, 110), c1 = await T(310, 100);
    await p.mouse.move(c0[0], c0[1]); await p.mouse.down(); await p.mouse.move(c1[0], c1[1], { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(100);
    const kept = await ev(() => { const ps = window.imageEditorInstance.E.vanish.planes(); return { a: ps[0].q[1], shared: !!window.PCVanish.sharedEdge(ps[0], ps[1]) }; });
    check("dragging the shared corner moves it on both planes - still joined", Math.abs(kept.a[0] - 310) < 1.5 && Math.abs(kept.a[1] - 100) < 1.5 && kept.shared, kept);
    const placed = await ev(() => {
      const E = window.imageEditorInstance.E, V = E.vanish.state(), ps = E.vanish.planes(); V.sel = ps[0].id; V.opts.layer = E.S.layers.find((l) => l.name === "Poster").id; E.vanish.place();
      const it = V.items[0], pl = window.PCVanish.planeOf(ps[0].q); it.u = pl.W; it.k = pl.H * 0.5 / it.h; V.dirty = true;   // centred ON the corner: half on each plane
      const R = E.vanish.render(), g = R.getContext("2d"), at = (x, y) => Array.from(g.getImageData(x, y, 1, 1).data);
      return { a: at(270, 200), b: at(340, 205), items: V.items.length };
    });
    check("a picture placed across the corner goes round it: red on the first plane, blue on the torn-off one", placed.items === 1 && placed.a[0] > 200 && placed.a[2] < 60 && placed.b[2] > 200 && placed.b[0] < 60, placed);
    const before = await ev(() => { const E = window.imageEditorInstance.E; return { n: E.S.layers.length, undo: E.S.undo.length }; });
    await ev(() => document.getElementById("vpOk").click()); await p.waitForTimeout(200);
    const after = await ev(() => { const E = window.imageEditorInstance.E, W = E.S.layers.find((l) => l.name === "Wall"), g = W.canvas.getContext("2d"); return { n: E.S.layers.length, undo: E.S.undo.length, a: Array.from(g.getImageData(270, 200, 1, 1).data), b: Array.from(g.getImageData(340, 205, 1, 1).data), far: Array.from(g.getImageData(560, 20, 1, 1).data) }; });
    check("✔ Apply: onto the Wall itself - no new layer, one undo step, red and blue painted round the corner, the rest of the wall grey", after.n === before.n && after.undo === before.undo + 1 && after.a[0] > 200 && after.b[2] > 200 && after.far[0] === 128, after);
    await ev(() => window.imageEditorInstance.E.undo()); await p.waitForTimeout(150);
    const und = await ev(() => Array.from(window.imageEditorInstance.E.S.layers.find((l) => l.name === "Wall").canvas.getContext("2d").getImageData(270, 200, 1, 1).data));
    check("undo: the Wall grey again", und[0] === 128 && und[2] === 128, und);
    const cur = await ev(() => {
      const E = window.imageEditorInstance.E; E.ui.run("flt.vanishlayer"); const V = E.vanish.state(), ps = E.vanish.planes(); V.sel = ps[1].id; V.mode = "edit";
      const ok = E.vanish.curve(6, 15, true); const n = E.vanish.planes().length;
      V.sel = E.vanish.planes()[0].id; V.opts.layer = E.S.layers.find((l) => l.name === "Poster").id; E.vanish.place();
      const it = V.items[0], pl = window.PCVanish.planeOf(E.vanish.planes()[0].q); it.u = pl.W * 1.4; it.k = pl.H * 0.6 / it.h; V.dirty = true;
      const R = E.vanish.render(), g = R.getContext("2d"); let strips = 0;
      for (const p of E.vanish.planes().slice(1)) { const c = [p.q.reduce((s, q) => s + q[0], 0) / 4, p.q.reduce((s, q) => s + q[1], 0) / 4]; const d = g.getImageData(Math.round(c[0]), Math.round(c[1]), 1, 1).data; if (d[3] > 200) strips++; }
      return { ok, n, strips };
    });
    check("⌒ Curve the torn-off plane into 6 strips (7 planes in all); a wide picture goes on round several strips", cur.ok && cur.n === 7 && cur.strips >= 2, cur);
    await p.screenshot({ path: "/tmp/ie37700.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
