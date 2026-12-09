#!/usr/bin/env node
/* bitGen Studio 3.289.0 in a REAL browser (OpenCascade in the page): 🧊 a shape drawn on a 3D layer's face = a sketch there (pcfacesketch.js,
 * part 4b of claude/PROPOSAL-IE-3D-TRIM.md): a box extruded into a 3D layer; an ellipse drawn over its front face - right-click shows
 * 🧊 On the face below; ⬆ Raise it 15 = a Boss step (the body 15 deeper there, the shape hidden), its new face pushed with the Move tool
 * (4a); a rectangle ▸ ⌧ Cut through = a Cut step (the body built, no error). Screenshot /tmp/ie3289.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.bodyShape && window.imageEditorInstance.E.body && window.imageEditorInstance.E.xf3d && window.imageEditorInstance.E.facePush && window.imageEditorInstance.E.faceSketch, null, { timeout: 60000 });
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
    const st = () => ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.smart && l.smart.scene3d), X = L.smart.scene3d, b = X.bodies.find((x) => x.id === X.active) || X.bodies[0], m = E.body.meshOf(L, b), info = m ? window.Body3D.meshInfo(m) : null;
      return { feats: (b.features || []).map((f) => f.type + ":" + (f.use || "") + ":" + (f.height || f.dist || "")), undo: E.S.undo.length, bbox: info && info.bbox, tris: m ? m.triangles.length : 0, snaps: Object.keys(b.snap || {}).length }; });
    // the front face's middle on the canvas (|n.z| = 1, as 4a's test finds it)
    const spot = await ev(() => {
      const E = window.imageEditorInstance.E, L = E.layer(), bx = E.dockers.boxOf(L); let best = null;
      for (let j = 1; j < 12; j++) for (let i = 1; i < 12; i++) { const p = [bx.x + bx.w * i / 12, bx.y + bx.h * j / 12], f = E.facePush.faceUnder(L, p); if (!f || Math.abs(f.hit.n[2]) < 0.9) continue; (best = best || []).push(p); }
      if (!best) return null; const xs = best.map((p) => p[0]), ys = best.map((p) => p[1]); return { c: [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2], w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
    });
    check("the box's front face found on the canvas", !!spot && spot.w > 40 && spot.h > 30, spot);
    const s0 = await st();
    await ev((sp) => { const E = window.imageEditorInstance.E, S = E.S, D = E.D, L = E.makeLayer("Knob", S.w, S.h, "shape");
      L.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "ellipse", x: sp.c[0] - 15, y: sp.c[1] - 12, w: 30, h: 24, fill: "#2050d0", fillOn: true, strokeOn: false }); D.rasterize(L); E.addLayer(L, "Knob"); E.setActive(S.layers.indexOf(L)); E.setTool("move"); }, spot);
    await p.waitForTimeout(300);
    const [cx, cy] = await scr(spot.c);
    await p.mouse.click(cx, cy, { button: "right" }); await p.waitForTimeout(400);
    const menu = await ev(() => { const t = [...document.querySelectorAll(".kxmenu, .pcmenu, [class*=menu]")].map((m) => m.textContent).join(" | "); return /On the face below/.test(t); });
    await p.keyboard.press("Escape"); await ev(() => document.body.click()); await p.waitForTimeout(200);
    const tg = await ev(() => { const T = window.imageEditorInstance.E.faceSketch.target(); return T.why ? { why: T.why } : { shape: T.A.name, layer: T.L.name, n: T.f.hit.n }; });
    check("an ellipse drawn over the front face: right-click shows 🧊 On the face below; its target = that 3D layer's face", menu && tg.shape === "Knob" && Math.abs(tg.n[2]) > 0.9, { menu, tg });
    await ev(() => window.imageEditorInstance.E.faceSketch.apply("boss", 15)); await idle(); await p.waitForTimeout(400); await idle();
    const s1 = await st(), hid = await ev(() => window.imageEditorInstance.E.S.layers.find((l) => l.name === "Knob").visible === false);
    const span = (s) => (s.bbox ? Math.abs(s.bbox[1][2] - s.bbox[0][2]) : 0);
    check("⬆ Raise it 15: ONE Boss step (surfsketch / boss / 15) on the body, its outline kept in it; the body 15 deeper there; the shape layer hidden", s1.feats.length === s0.feats.length + 1 && /^surfsketch:boss:15$/.test(s1.feats[s1.feats.length - 1]) && s1.snaps === s0.snaps + 1 && Math.abs(span(s1) - span(s0) - 15) < 0.5 && hid, { s0, s1, hid });
    // a rectangle ▸ ⌧ Cut through (beside the boss)
    await ev((sp) => { const E = window.imageEditorInstance.E, S = E.S, D = E.D, L = E.makeLayer("Slot", S.w, S.h, "shape");
      L.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: sp.c[0] - sp.w * 0.4, y: sp.c[1] + sp.h * 0.2, w: sp.w * 0.25, h: 8, fill: "#20a040", fillOn: true, strokeOn: false }); D.rasterize(L); E.addLayer(L, "Slot"); E.setActive(S.layers.indexOf(L)); }, spot);
    const s2a = await st();
    await ev(() => window.imageEditorInstance.E.faceSketch.apply("cut", 0)); await idle(); await p.waitForTimeout(400); await idle();
    const s2 = await st();
    check("⌧ Cut through: a Cut step, the body built again (its mesh changed, no error)", s2.feats.length === s2a.feats.length + 1 && /^surfsketch:cut:/.test(s2.feats[s2.feats.length - 1]) && s2.tris > 0 && s2.tris !== s2a.tris, { s2a, s2 });
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((l) => l.smart && l.smart.scene3d)); E.drawOverlay(); }); await p.waitForTimeout(300);
    await p.screenshot({ path: "/tmp/ie3289.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
