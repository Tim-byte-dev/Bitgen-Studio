#!/usr/bin/env node
/* bitGen Studio 3.85.0 against the RUNNING app (+ a real browser): a box's front face made a plane by four real clicks; a
 * real Ctrl+drag on its right edge ◆ tears off a plane; ∠ Angle 90 = exactly the box's side; 🖼 + Place a sticker - a real
 * drag on its corner handle makes it bigger, on its round handle turns it; 📏 a real drag measures, Set scale = 200 cm;
 * ▦ Grid → layer. Screenshot /tmp/vp385.png */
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
const f = 800, cx = 300, cy = 200, rot = (p) => { let [x, y, z] = p; const c = Math.cos(0.45), s = Math.sin(0.45); [x, z] = [x * c + z * s, -x * s + z * c]; const c2 = Math.cos(0.2), s2 = Math.sin(0.2); [y, z] = [y * c2 - z * s2, y * s2 + z * c2]; return [x, y, z + 900]; };
const P = (p) => { const r = rot(p); return [f * r[0] / r[2] + cx, f * r[1] / r[2] + cy]; };
const front = [[-100, -100, -100], [100, -100, -100], [100, 100, -100], [-100, 100, -100]].map(P);
const side = [[100, -100, -100], [100, -100, 100], [100, 100, 100], [100, 100, -100]].map(P);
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
      const E = window.imageEditorInstance.E; E.openDoc(600, 400, "box.png", (g) => { g.fillStyle = "#dddddd"; g.fillRect(0, 0, 600, 400); });
      const L = E.makeLayer("Sticker", 600, 400), g = L.canvas.getContext("2d"); g.fillStyle = "#ff0000"; g.fillRect(20, 20, 40, 30); E.addLayer(L, "pixel", false);
      E.setActive(0); E.ui.run("flt.vanish");
    });
    await p.waitForTimeout(150);
    const T = async (x, y) => { const v = await ev(() => { const s = window.imageEditorInstance.state; return { z: s.zoom, x: s.panX, y: s.panY }; }); const r = await p.locator("#ieStage").boundingBox(); return [r.x + v.x + x * v.z, r.y + v.y + y * v.z]; };
    const drag = async (x0, y0, x1, y1, key) => { const a = await T(x0, y0), c = await T(x1, y1); if (key) await p.keyboard.down(key); await p.mouse.move(a[0], a[1]); await p.mouse.down(); await p.mouse.move(c[0], c[1], { steps: 10 }); await p.mouse.up(); if (key) await p.keyboard.up(key); await p.waitForTimeout(150); };
    for (const q of front) { const a = await T(q[0], q[1]); await p.mouse.click(a[0], a[1]); await p.waitForTimeout(60); }
    check("the box's front face is a plane (four real clicks)", await ev(() => window.imageEditorInstance.E.vanish.planes().length === 1));
    const em = [(front[1][0] + front[2][0]) / 2, (front[1][1] + front[2][1]) / 2];
    await drag(em[0], em[1], em[0] + 60, em[1], "Control");
    const s1 = await ev(() => { const ps = window.imageEditorInstance.E.vanish.planes(); return { n: ps.length, tear: ps[1] && ps[1].tear }; });
    check("a real Ctrl+drag on the right edge ◆ tears off a plane - it remembers its parent and edge", s1.n === 2 && s1.tear && s1.tear.k === 1, s1);
    const bar = await ev(() => ({ a: !!document.getElementById("vpTAng"), d: !!document.getElementById("vpTLen"), g: !!document.getElementById("vpGridL") }));
    check("Edit Plane's bar for it: ∠ Angle, Depth, ▦ Grid → layer", bar.a && bar.d && bar.g, bar);
    await ev(() => { const a = document.getElementById("vpTAng"); a.value = "90"; a.dispatchEvent(new Event("change")); });
    await p.waitForTimeout(150);
    const q2 = await ev(() => window.imageEditorInstance.E.vanish.planes()[1].q);
    const ok = q2.every((pt) => side.some((s) => Math.hypot(pt[0] - s[0], pt[1] - s[1]) < 1));
    check("∠ Angle 90° puts it exactly on the box's side (the camera worked out from the front face)", ok, { q2, side });
    // place: handles
    await p.locator('[data-vpm="place"]').click(); await p.waitForTimeout(100);
    await ev(() => { const E = window.imageEditorInstance.E; E.vanish.state().sel = E.vanish.planes()[0].id; const s = document.getElementById("vpLayer"); s.value = String(E.S.layers.find((l) => l.name === "Sticker").id); s.dispatchEvent(new Event("change")); document.getElementById("vpPlace").click(); });
    await p.waitForTimeout(150);
    const it0 = await ev(() => { const E = window.imageEditorInstance.E, P2 = window.PCVanish, it = E.vanish.state().items[0], pl = P2.planeOf(E.vanish.planes().find((x) => x.id === it.pl).q), cs = P2.itemCorners(pl, it), tp = P2.itemPlanePt(it, 0.5, -0.18); return { k: it.k, rot: it.rot, c2: cs[2], rh: P2.toPic(pl, tp[0], tp[1]), mid: P2.toPic(pl, it.u, it.v) }; });
    await drag(it0.c2[0], it0.c2[1], it0.c2[0] + (it0.c2[0] - it0.mid[0]) * 0.6, it0.c2[1] + (it0.c2[1] - it0.mid[1]) * 0.6);
    const k1 = await ev(() => window.imageEditorInstance.E.vanish.state().items[0].k);
    check("✥ a real drag on the placed picture's corner handle makes it bigger (on the plane)", k1 > it0.k * 1.3, { k0: it0.k, k1 });
    const it1 = await ev(() => { const E = window.imageEditorInstance.E, P2 = window.PCVanish, it = E.vanish.state().items[0], pl = P2.planeOf(E.vanish.planes().find((x) => x.id === it.pl).q), tp = P2.itemPlanePt(it, 0.5, -0.18); return { rh: P2.toPic(pl, tp[0], tp[1]), mid: P2.toPic(pl, it.u, it.v) }; });
    await drag(it1.rh[0], it1.rh[1], it1.mid[0] + 45, it1.mid[1] - 20);
    const r1 = await ev(() => window.imageEditorInstance.E.vanish.state().items[0].rot);
    check("✥ a real drag on its round handle turns it", Math.abs(r1) > 20, r1);
    // measure
    await p.locator('[data-vpm="measure"]').click(); await p.waitForTimeout(100);
    await drag(front[0][0] + 8, front[0][1] + 10, front[1][0] - 8, front[1][1] + 10);
    const m = await ev(() => { const V0 = window.imageEditorInstance.E.vanish.state(); return V0.meas && V0.meas.len; });
    check("📏 a real drag along the plane measures it (plane px)", m > 50, m);
    await ev(() => { document.getElementById("vpMVal").value = "200"; document.getElementById("vpMUnit").value = "cm"; document.getElementById("vpMSet").click(); });
    await p.waitForTimeout(100);
    const u = await ev(() => ({ unit: window.imageEditorInstance.E.S.vp.unit, bar: (document.querySelector("#ieOpts, .kxopts, #pcOpts") || document.body).textContent.includes("200 cm") }));
    check("Set scale: that line = 200 cm - lengths now in cm (kept with the document)", u.unit && u.unit.name === "cm" && u.unit.per > 0 && u.bar, u);
    await p.screenshot({ path: "/tmp/vp385.png" });
    await p.locator('[data-vpm="edit"]').click(); await p.waitForTimeout(100);
    await ev(() => document.getElementById("vpGridL").click()); await p.waitForTimeout(200);
    const g = await ev(() => { const L = window.imageEditorInstance.E.S.layers.find((l) => l.name === "Vanishing Point Grid"); if (!L) return null; const d = L.canvas.getContext("2d").getImageData(0, 0, 600, 400).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 100) n++; return n; });
    check("▦ Grid → layer: a new layer with the planes' grids drawn on it", g > 500, g);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
