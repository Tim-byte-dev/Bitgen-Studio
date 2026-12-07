#!/usr/bin/env node
/* bitGen Studio 3.245.0 in a REAL browser: the 3D layer's transform gizmo + top-bar fields (pcxf3d.js; Tim: "when user clicks on a 3d
 * layer show 3d transform tools" - a gizmo AND the top bar). Drag an axis / a ring / the scale square, type in the fields, undo.
 * Screenshot /tmp/ie3245-gizmo.png */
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
  const idle = async () => { await p.waitForTimeout(150); await p.waitForFunction(() => !window.imageEditorInstance.E.body.busy(), null, { timeout: 120000 }); };
  const okBtn = (label) => ev((l) => { [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === l).click(); }, label);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.bodyShape && window.imageEditorInstance.E.body && window.imageEditorInstance.E.xf3d, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      if (window.Body3D.setEngine) window.Body3D.setEngine("occ");
      if (E.smartGuides && E.smartGuides.opt) E.smartGuides.opt.on = false;
      E.openDoc(700, 450, "ie3245.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 700, 450); });
      E.structOp("layers", () => { const bx = E.makeLayer("Box", S.w, S.h, "shape"); bx.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 260, y: 160, w: 120, h: 80, fill: "#d02020", fillOn: true, strokeOn: false }); D.rasterize(bx); S.layers.push(bx); });
      E.setActive(E.S.layers.findIndex((l) => l.name === "Box")); E.ui.run("solid.shapeextrude");
    });
    await p.waitForSelector("#bsIn", { timeout: 10000 });
    await ev(() => { const q = (id) => document.getElementById(id); q("bsD").value = "40"; q("bsEdge").value = "none"; q("bsOp").value = "new"; });
    await okBtn("🧊 Extrude");
    await p.waitForFunction(() => window.imageEditorInstance.E.S.layers.some((l) => l.smart && l.smart.scene3d), null, { timeout: 120000 }); await idle();
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((l) => l.smart && l.smart.scene3d)); E.setTool("move"); E.S.objSel = true; E.drawOverlay(); });
    await p.waitForTimeout(300);
    const st = () => ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), X = L.smart.scene3d, bb = X.bodies.find((x) => x.id === X.active) || X.bodies[0]; return { pos: (bb.pos || [0, 0, 0]).map(Number), rot: (bb.rot || [0, 0, 0]).map(Number), scl: bb.scl || 1, piv: bb.piv || null, undo: E.S.undo.length, quad: JSON.stringify(L.smart.t.quad) }; });
    const scr = (q) => ev((q) => { const s = window.imageEditorInstance.state, r = document.getElementById("ieStage").getBoundingClientRect(); return [r.left + s.panX + q[0] * s.zoom, r.top + s.panY + q[1] * s.zoom]; }, q);
    const G = await ev(() => { const g = window.imageEditorInstance.E.xf3d.geo(); return g && { O: g.O, dirs: g.dirs, len: g.len, px: g.px }; });
    const bar = await ev(() => { const el = document.querySelector("#kxOpts .pcxf3d"); return el ? [...el.querySelectorAll("[data-xf3]")].map((x) => x.dataset.xf3).join() : null; });
    const hd = await ev(() => { const E = window.imageEditorInstance.E; return !!(E.xf3d.owns(E.layer())); });
    check("a 3D layer picked with the Move tool: the gizmo at its body (three axes on the canvas) and the top bar's 🧊 X Y Z · ⟳ X Y Z · Scale %; the 2D handles step aside", !!G && G.dirs.length === 3 && bar === "p0,p1,p2,r0,r1,r2,s" && hd, { G, bar, hd });
    await p.screenshot({ path: "/tmp/ie3245-gizmo.png" });
    // drag the X arrow: along X only
    const s0 = await st();
    const ux = (() => { const d = G.dirs[0], l = Math.hypot(d[0], d[1]); return [d[0] / l, d[1] / l]; })();
    const tip = [G.O[0] + ux[0] * G.len * 0.7, G.O[1] + ux[1] * G.len * 0.7];
    const [ax, ay] = await scr(tip);
    await p.mouse.move(ax, ay); await p.mouse.down(); await p.mouse.move(ax + ux[0] * 60, ay + ux[1] * 60, { steps: 8 }); await p.mouse.up(); await idle();
    const s1 = await st();
    check("drag the X arrow: the body moves along X only (Y, Z kept) - ONE undo step, the layer's picture place not dragged in 2D", s1.pos[0] > s0.pos[0] + 5 && Math.abs(s1.pos[1] - s0.pos[1]) < 1e-6 && Math.abs(s1.pos[2] - s0.pos[2]) < 1e-6 && s1.undo === s0.undo + 1, { s0, s1 });
    // the Z ring: a turn round Z
    const Gz = await ev(() => { const g = window.imageEditorInstance.E.xf3d.geo(); return { O: g.O, dirs: g.dirs, ring: g.ring }; });
    const ringPt = (t) => [Gz.O[0] + Gz.dirs[0][0] * Math.cos(t) * Gz.ring + Gz.dirs[1][0] * Math.sin(t) * Gz.ring, Gz.O[1] + Gz.dirs[0][1] * Math.cos(t) * Gz.ring + Gz.dirs[1][1] * Math.sin(t) * Gz.ring];
    let found = null; for (let t = 0; t < Math.PI * 2 && !found; t += Math.PI / 24) { const q = ringPt(t), h = await ev((q) => window.imageEditorInstance.E.xf3d.hit(q), q); if (h && h.k === "ring" && h.i === 2) found = t; }
    if (found != null) {
      const a = await scr(ringPt(found)), c = await scr(ringPt(found + 0.6));
      await p.mouse.move(a[0], a[1]); await p.mouse.down(); await p.mouse.move(c[0], c[1], { steps: 8 }); await p.mouse.up(); await idle();
    }
    const s2 = await st();
    check("drag round the Z ring: the body turns round Z (a turn on Z only), its pivot set at its middle - one undo step", found != null && Math.abs(s2.rot[2]) > 5 && Math.abs(s2.rot[0]) < 0.01 && Math.abs(s2.rot[1]) < 0.01 && !!s2.piv && s2.undo === s1.undo + 1, { found, s2 });
    // the scale square
    const sq = await scr([Gz.O[0] + 34 * G.px, Gz.O[1] - 34 * G.px]);
    await p.mouse.move(sq[0], sq[1]); await p.mouse.down(); await p.mouse.move(sq[0] + 150, sq[1], { steps: 8 }); await p.mouse.up(); await idle();
    const s3 = await st();
    check("drag the corner square right 150 px: the body twice as big (scale 200 %) - one undo step", Math.abs(s3.scl - 2) < 0.05 && s3.undo === s2.undo + 1, s3);
    const vol = await ev(async () => { const E = window.imageEditorInstance.E, L = E.layer(); const parts = await E.body.partsOf(L); const m = window.Body3D.mergeMeshes(parts); return window.Body3D.meshInfo(m).volume; });
    check("…the scaled body's world volume = 8 x (120 x 80 x 40) (export / combine read the scale)", Math.abs(vol / (120 * 80 * 40 * 8) - 1) < 0.02, vol);
    // the top bar's fields
    await ev(() => { const i = document.querySelector('#kxOpts .pcxf3d [data-xf3="p1"]'); i.value = "25"; i.dispatchEvent(new Event("change")); }); await idle();
    await ev(() => { const i = document.querySelector('#kxOpts .pcxf3d [data-xf3="s"]'); i.value = "50"; i.dispatchEvent(new Event("change")); }); await idle();
    const s4 = await st();
    check("top bar: Y 25 and Scale 50 % typed - the body there (each one undo step)", s4.pos[1] === 25 && Math.abs(s4.scl - 0.5) < 1e-9 && s4.undo === s3.undo + 2, s4);
    await ev(() => window.imageEditorInstance.E.undo()); await idle();
    const s5 = await st();
    check("Ctrl+Z: the scale back to 200 %, the place kept", Math.abs(s5.scl - 2) < 0.05 && s5.pos[1] === 25, s5);
    // 3.246.0 (part 3): double-click on empty space of the 3D layer = orbit; a click ends it; on the body = the whole body picked
    const spot = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), bx = E.dockers.boxOf(L); const cands = [[bx.x + 4, bx.y + 4], [bx.x + bx.w - 4, bx.y + 4], [bx.x + 4, bx.y + bx.h - 4], [bx.x + bx.w - 4, bx.y + bx.h - 4]]; return { bx, empty: cands.find((q) => !E.body.bodyAt(L, q) && !E.xf3d.hit(q)) || null }; });
    const v0 = await ev(() => JSON.stringify(window.imageEditorInstance.E.layer().smart.scene3d.view));
    let o1 = null, v1 = null, o2 = null, u7 = 0, u6 = 0;
    if (spot.empty) {
      const [ex, ey] = await scr(spot.empty);
      await p.mouse.dblclick(ex, ey); await p.waitForTimeout(200);
      o1 = await ev(() => ({ orbit: window.imageEditorInstance.E.body.orbit(), gizmo: !!window.imageEditorInstance.E.xf3d.geo() && window.imageEditorInstance.E.xf3d.owns(window.imageEditorInstance.E.layer()), sel: window.imageEditorInstance.E.S.objSel }));
      u6 = (await st()).undo;
      await p.mouse.move(ex, ey); await p.mouse.down(); await p.mouse.move(ex + 60, ey + 20, { steps: 8 }); await p.mouse.up(); await idle();
      v1 = await ev(() => JSON.stringify(window.imageEditorInstance.E.layer().smart.scene3d.view)); u7 = (await st()).undo;
      await p.mouse.click(ex, ey); await p.waitForTimeout(200);
      o2 = await ev(() => ({ orbit: window.imageEditorInstance.E.body.orbit(), owns: window.imageEditorInstance.E.xf3d.owns(window.imageEditorInstance.E.layer()) }));
    }
    check("3.246.0: a double-click on empty space of the 3D layer = 🖐 orbit (the layer stays picked, no gizmo while orbiting); a drag turns the view (one undo step); a click ends it (the gizmo back)",
      !!spot.empty && o1.orbit === true && !o1.gizmo && o1.sel !== false && v1 !== v0 && u7 === u6 + 1 && o2.orbit === false && o2.owns, { spot, o1, v0, v1, u6, u7, o2 });
    const spot2 = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), bx = E.dockers.boxOf(L); const cands = [[bx.x + 4, bx.y + 4], [bx.x + bx.w - 4, bx.y + 4], [bx.x + 4, bx.y + bx.h - 4], [bx.x + bx.w - 4, bx.y + bx.h - 4]]; return cands.find((q) => !E.body.bodyAt(L, q) && !E.xf3d.hit(q)) || null; });   /* the view turned: the layer's box moved */
    if (spot2) { const [ex, ey] = await scr(spot2); await p.mouse.dblclick(ex, ey); await p.waitForTimeout(150); }
    const o3a = await ev(() => window.imageEditorInstance.E.body.orbit());
    await ev(() => document.getElementById("ieStage").focus()); await p.keyboard.press("Escape"); await p.waitForTimeout(150);
    const o3 = Object.assign({ on: o3a }, await ev(() => ({ orbit: window.imageEditorInstance.E.body.orbit(), tool: window.imageEditorInstance.E.S.tool })));
    check("…Esc ends the orbit too (the Move tool kept)", o3.on === true && o3.orbit === false && o3.tool === "move", o3);
    const mid = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), g = E.xf3d.geo(); const q = [g.O[0] - 14 * g.px, g.O[1] + 14 * g.px]; return { q, on: E.body.bodyAt(L, q), hit: E.xf3d.hit(q) }; });
    if (mid.on && !mid.hit) { const [mx, my] = await scr(mid.q); await p.mouse.dblclick(mx, my); await p.waitForTimeout(200); }
    const o4 = await ev(() => ({ orbit: window.imageEditorInstance.E.body.orbit(), owns: window.imageEditorInstance.E.xf3d.owns(window.imageEditorInstance.E.layer()) }));
    check("…a double-click ON the body: no orbit - the body picked (its gizmo stays)", !!mid.on && !mid.hit && o4.orbit === false && o4.owns, { mid, o4 });
    // a plain shape layer: no gizmo, no 3D fields, the 2D handles
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(0); E.drawOverlay(); }); await p.waitForTimeout(200);
    const off = await ev(() => ({ bar: !!document.querySelector("#kxOpts .pcxf3d"), g: window.imageEditorInstance.E.xf3d.owns(window.imageEditorInstance.E.layer()) }));
    check("another layer picked: no gizmo, no 3D fields on the top bar", !off.bar && !off.g, off);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
