#!/usr/bin/env node
/* bitGen Studio 3.71.0 / 3.73.0 against the RUNNING app (+ a real browser, real mouse drags): the 3D path's ORBIT view
 * (pcpath3d.js). Tim (verbatim): "just have 1 viewport, the rotatable view cube will quickly select a view when clicked, add
 * a checkbox to properties to other visible layers so the path can be isolated or shown in the composition. and user can
 * right click when a path is selected with orbit in context menu".
 * A text on a three-point curve over a red layer: right-click ▸ 🧊 Orbit the Path (in both context menus) - the picture is
 * the view (the layer drawn by the view, put back after); Alt+drag a handle = depth (one undo); a plain drag moves the point
 * in the plane you look at (one undo); a drag on empty canvas orbits the VIEW only (no undo step, the text's pose kept);
 * the cube: a real click on its TOP face = the Top view, where a drag down brings a point nearer; Show the other layers off =
 * the path alone (the red gone); 📷 Use this view turns the text (one undo); ⟲ Flat; Esc = done. */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.path3d && window.imageEditorInstance.E.path3d.setView, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => { try { localStorage.removeItem("ie.path3d.others"); } catch (e) { /* fine */ } const E = window.imageEditorInstance.E; E.openDoc(700, 500, "depth.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 700, 500); });
      const S = E.S, D = E.D, R = E.makeLayer("Red", S.w, S.h), rg = R.canvas.getContext("2d"); rg.fillStyle = "#ff0000"; rg.fillRect(0, 400, 700, 100); E.addLayer(R, "pixel", false);
      const L = E.makeLayer("Deep", S.w, S.h, "text");
      L.text = Object.assign({}, D.TEXT_DEFAULT, { str: "NEAR AND FAR AWAY ALONG THE PATH", font: "DejaVu Sans", x: 80, y: 260, size: 30, color: "#000000", align: "left", path: { kind: "curve", pts: [[0, 0], [270, 0], [540, 0]], offset: 0, d3: { on: true, shape: "tilt", tilt: 0, turn: 0, lens: 40, fade: 0 } } });
      D.rasterize(L); E.addLayer(L, "text", false); E.ui.showTab && E.ui.showTab("pcProps"); E.ui.props(); });
    await p.waitForTimeout(250);
    const T = async (x, y) => { const v = await ev(() => { const s = window.imageEditorInstance.state; return { z: s.zoom, x: s.panX, y: s.panY }; }); const r = await p.locator("#ieStage").boundingBox(); return [r.x + v.x + x * v.z, r.y + v.y + y * v.z]; };
    const drag = async (x0, y0, x1, y1, mods) => { const a = await T(x0, y0), c = await T(x1, y1); for (const m of mods || []) await p.keyboard.down(m); await p.mouse.move(a[0], a[1]); await p.mouse.down(); await p.mouse.move(c[0], c[1], { steps: 8 }); await p.mouse.up(); for (const m of mods || []) await p.keyboard.up(m); await p.waitForTimeout(120); };
    const st = () => ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.name === "Deep");
      return { d3: JSON.parse(JSON.stringify(L.text.path.d3)), pts: JSON.parse(JSON.stringify(L.text.path.pts)), undo: E.S.undo.length, tool: E.S.tool, vis: L.visible !== false, view: E.path3d.view(), handles: E.path3d.handles(L) }; });
    const ctx = await ev(() => { const E = window.imageEditorInstance.E; return { stage: E.ui.stageCtxItems.includes("path3d.orbit"), layer: E.ui.layerCtxItems.includes("path3d.orbit"), btn: !!document.getElementById("pp3Edit"), oth: !!document.getElementById("pp3Oth") }; });
    check("right-click ▸ 🧊 Orbit the Path (canvas + Layers menus); Properties: 🧊 Orbit / shape it + ☐ Show the other layers", ctx.stage && ctx.layer && ctx.btn && ctx.oth, ctx);
    await ev(() => window.imageEditorInstance.E.ui.run("path3d.orbit")); await p.waitForTimeout(200);
    const s0 = await st();
    check("Orbit: the tool on, the view starts at the text's own pose (front), the layer drawn by the view, 3 handles", s0.tool === "path3d" && s0.view.turn === 0 && s0.view.tilt === 0 && !s0.vis && s0.handles.length === 3 && Math.abs(s0.handles[2].x - 620) < 2, { tool: s0.tool, view: s0.view, vis: s0.vis, h: s0.handles });
    await drag(620, 260, 620, 160, ["Alt"]);
    const s1 = await st();
    check("Alt+drag the last handle up 100 px: nearer (depth ≈ +150), one undo step", s1.d3.z[2] > 120 && s1.d3.z[2] < 180 && s1.undo === s0.undo + 1, { z: s1.d3.z, undo: [s0.undo, s1.undo] });
    await drag(350, 260, 350, 200);
    const s2 = await st();
    check("a plain drag of the middle handle up 60 px: the point moves up in the plane you look at, its depth kept, one undo step", Math.abs(s2.pts[1][1] + 60) < 3 && Math.abs(s2.pts[1][0] - 270) < 3 && !s2.d3.z[1] && s2.undo === s1.undo + 1, { pts: s2.pts, z: s2.d3.z });
    await drag(300, 440, 400, 440);
    const s3 = await st();
    check("a drag on empty canvas orbits the VIEW (Turn ≈ 40°) - the text's own pose kept, no undo step", s3.view.turn > 30 && s3.view.turn < 50 && s3.d3.turn === 0 && s3.undo === s2.undo, { view: s3.view, d3turn: s3.d3.turn });
    await ev(() => window.imageEditorInstance.E.path3d.setView({ turn: 30, tilt: -35 })); await p.waitForTimeout(80);
    const areas = await ev(() => window.imageEditorInstance.E.path3d.cube().filter((f) => f.facing).map((f) => { let a = 0; for (let i = 0; i < 4; i++) { const p = f.pts[i], q = f.pts[(i + 1) % 4]; a += p[0] * q[1] - q[0] * p[1]; } return [f.id, Math.round(Math.abs(a) / 2)]; }));
    check("the cube from Turn 30 / Tilt -35: front, left and top seen, each a real face (not a sliver)", areas.length === 3 && areas.every(([, a]) => a > 300) && ["front", "left", "top"].every((id) => areas.some(([i]) => i === id)), areas);
    const top = await ev(() => window.imageEditorInstance.E.path3d.cube().find((f) => f.id === "top"));
    await (async () => { const a = await T(top.cx, top.cy); await p.mouse.click(a[0], a[1]); })(); await p.waitForTimeout(150);
    const s4 = await st();
    check("a click on the cube's TOP face: the Top view", top.facing && s4.view.turn === 0 && s4.view.tilt === -90, { top, view: s4.view });
    const h4 = s4.handles[0];
    await drag(h4.x, h4.y, h4.x, h4.y + 50);
    const s5 = await st();
    check("in the Top view a drag down on the first point brings it nearer (depth ≈ +50), its height kept", s5.d3.z[0] > 40 && s5.d3.z[0] < 60 && Math.abs(s5.pts[0][1]) < 3, { z: s5.d3.z, pts: s5.pts });
    const ovAt = (x, y) => ev(([x, y]) => { const E = window.imageEditorInstance.E; E.drawOverlay(); return Array.from(document.getElementById("ieOverlay").getContext("2d").getImageData(x, y, 1, 1).data); }, [x, y]);
    const withOthers = await ovAt(20, 470);
    await ev(() => { const c = document.getElementById("p3Others"); c.checked = false; c.dispatchEvent(new Event("change")); }); await p.waitForTimeout(100);
    const alone = await ovAt(20, 470);
    check("☐ Show the other layers off: the path alone - the overlay covers the red layer with a plain ground", withOthers[3] === 0 && alone[0] === 242 && alone[1] === 242 && alone[3] === 255, { withOthers, alone });
    await ev(() => { const c = document.getElementById("p3Others"); c.checked = true; c.dispatchEvent(new Event("change")); });
    const u0 = (await st()).undo;
    await ev(() => document.getElementById("p3Use").click()); await p.waitForTimeout(150);
    const s6 = await st();
    check("📷 Use this view: the text's own pose turned to it (Tilt -90), one undo step", s6.d3.tilt === -90 && s6.d3.turn === 0 && s6.undo === u0 + 1, s6.d3);
    await ev(() => document.getElementById("p3Flat").click()); await p.waitForTimeout(120);
    check("⟲ Flat: every depth 0 again", (await st()).d3.z.every((v) => !v));
    await p.locator("#ieStage").focus(); await p.keyboard.press("Escape"); await p.waitForTimeout(150);
    const s7 = await st();
    check("Esc: done - the tool before it, the layer drawn by itself again", s7.tool !== "path3d" && s7.vis && s7.view === null, { tool: s7.tool, vis: s7.vis });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
