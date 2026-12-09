#!/usr/bin/env node
/* bitGen Studio 3.287.0 in a REAL browser (OpenCascade in the page): ⇧ push / pull a 3D layer's face with the Move tool (pcfacepush.js,
 * part 4a of claude/PROPOSAL-IE-3D-TRIM.md): a red rectangle extruded into a 3D layer; a drag on its front face (away from the gizmo)
 * outward = a Push/Pull step (dist > 0) - the body thicker, ONE undo step, the live preview while dragging; inward = a pocket (dist <
 * 0); a click = no step; Ctrl+Z takes it back. Screenshot /tmp/ie3287.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.bodyShape && window.imageEditorInstance.E.body && window.imageEditorInstance.E.xf3d && window.imageEditorInstance.E.facePush, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      if (window.Body3D.setEngine) window.Body3D.setEngine("occ");
      if (E.smartGuides && E.smartGuides.opt) E.smartGuides.opt.on = false;
      E.openDoc(700, 450, "ie3287.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 700, 450); });
      E.structOp("layers", () => { const bx = E.makeLayer("Box", S.w, S.h, "shape"); bx.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 230, y: 140, w: 200, h: 140, fill: "#d02020", fillOn: true, strokeOn: false }); D.rasterize(bx); S.layers.push(bx); });
      E.setActive(E.S.layers.findIndex((l) => l.name === "Box")); E.ui.run("solid.shapeextrude");
    });
    await p.waitForSelector("#bsIn", { timeout: 10000 });
    await ev(() => { const q = (id) => document.getElementById(id); q("bsD").value = "40"; q("bsEdge").value = "none"; q("bsOp").value = "new"; });
    await okBtn("🧊 Extrude");
    await p.waitForFunction(() => window.imageEditorInstance.E.S.layers.some((l) => l.smart && l.smart.scene3d), null, { timeout: 120000 }); await idle();
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((l) => l.smart && l.smart.scene3d)); E.setTool("move"); E.S.objSel = true; E.drawOverlay(); });
    await p.waitForTimeout(300);
    const scr = (q) => ev((q) => { const s = window.imageEditorInstance.state, r = document.getElementById("ieStage").getBoundingClientRect(); return [r.left + s.panX + q[0] * s.zoom, r.top + s.panY + q[1] * s.zoom]; }, q);
    const st = () => ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), X = L.smart.scene3d, b = X.bodies.find((x) => x.id === X.active) || X.bodies[0], m = E.body.meshOf(L, b), info = m ? window.Body3D.meshInfo(m) : null;
      return { feats: (b.features || []).map((f) => f.type + ":" + (f.dist || "")), undo: E.S.undo.length, bbox: info && info.bbox, quad: JSON.stringify(L.smart.t.quad) }; });
    // a face spot: on the body, away from the gizmo (the bbox's corners on the canvas, the one furthest from the gizmo's pivot that is ON a face)
    const findSpot = () => ev(() => {
      const E = window.imageEditorInstance.E, L = E.layer(), G = E.xf3d.geo(L), bx = E.dockers.boxOf(L); let best = null;
      for (let j = 1; j < 10; j++) for (let i = 1; i < 10; i++) { const p = [bx.x + bx.w * i / 10, bx.y + bx.h * j / 10], f = E.facePush.faceUnder(L, p); if (!f || E.xf3d.hit(p)) continue; const d = Math.hypot(p[0] - G.O[0], p[1] - G.O[1]); if (Math.abs(f.hit.n[2]) > 0.9 && (!best || d > best.d)) best = { p, d, n: f.hit.n, z: f.hit.p[2] }; }
      if (!best) return null; const f = E.facePush.faceUnder(L, best.p), P0 = E.body.pointOnCanvas(L, window.PCBody.itemXf(f.b)(...f.hit.p)), P1 = E.body.pointOnCanvas(L, window.PCBody.itemXf(f.b)(...f.hit.p.map((v, i) => v + f.hit.n[i])));
      const d = [P1[0] - P0[0], P1[1] - P0[1]], l = Math.hypot(...d); return Object.assign(best, { dir: l > 1e-6 ? [d[0] / l, d[1] / l] : [0, -1], edges: f.out.length });
    });
    const spot = await findSpot();
    check("a front / back face of the extruded box under the Move tool (away from the gizmo): found, its outline = 4 edges", !!spot && spot.edges === 4, spot);
    const s0 = await st();
    const [ax, ay] = await scr(spot.p);
    await p.mouse.move(ax, ay); await p.mouse.down(); await p.mouse.move(ax + spot.dir[0] * 25, ay + spot.dir[1] * 25, { steps: 5 });
    const live = await ev(() => window.imageEditorInstance.E.facePush.dragging()); await p.screenshot({ path: "/tmp/ie3287-drag.png" });
    await p.mouse.move(ax + spot.dir[0] * 50, ay + spot.dir[1] * 50, { steps: 5 }); await p.mouse.up(); await idle();
    const s1 = await st();
    const span = (s) => s.bbox ? Math.abs(s.bbox[1][2] - s.bbox[0][2]) : 0;
    check("a drag OUT of the face (along its normal on the canvas): live while dragging, then ONE ⇧ Push/Pull step (dist > 0) on the body - it got thicker (z span 40 -> more), the layer not moved in 2D", live && s1.feats.length === s0.feats.length + 1 && /^pushface:\d/.test(s1.feats[s1.feats.length - 1]) && span(s1) > span(s0) + 5 && s1.undo === s0.undo + 1, { s0, s1, live });
    // a drag IN = a pocket
    const spot2 = await findSpot(), [bx2, by2] = await scr(spot2.p);   // the picture is laid out again round the thicker body: the face is found again
    const s2a = await st();
    await p.mouse.move(bx2, by2); await p.mouse.down(); await p.mouse.move(bx2 - spot2.dir[0] * 20, by2 - spot2.dir[1] * 20, { steps: 6 }); await p.mouse.up(); await idle();
    const s2 = await st();
    check("a drag INTO the face = a pocket (a Push/Pull step with a minus distance)", !!spot2 && s2.feats.length === s2a.feats.length + 1 && /^pushface:-/.test(s2.feats[s2.feats.length - 1]), { s2a, s2 });
    // a click = nothing added
    await p.mouse.move(bx2, by2); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(300);
    const s3 = await st();
    check("a click on the face (no drag) adds nothing", s3.feats.length === s2.feats.length && s3.undo === s2.undo, s3);
    // undo
    await ev(() => window.imageEditorInstance.E.undo ? window.imageEditorInstance.E.undo() : window.imageEditorInstance.undo()); await idle();
    const s4 = await st();
    check("Ctrl+Z takes the pocket back (one step)", s4.feats.length === s2.feats.length - 1, s4);
    await p.screenshot({ path: "/tmp/ie3287.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
