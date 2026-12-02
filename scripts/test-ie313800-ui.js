#!/usr/bin/env node
/* bitGen Studio 3.137.0 against the RUNNING app (+ a real browser, OpenCascade in the page): ON-CANVAS MANIPULATORS (3.138.0) in the image
 * editor - the Extrude's depth ARROW. Tim: "in image-editor when a shape is selected show an additional top toolbar for 3d tools, extrude, revolve,
 * fillet, chamfer. as soon as a 3d operation is done it gets put in a 3d layer group ... when it becomes a 3d layer use the
 * 3d cube on the top left. and arrow keys will work the same as in sketcher docker. make it parametric, so it is
 * non-destructive". Screenshot /tmp/ie3138.png */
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
  const idle = async () => { await p.waitForTimeout(300); await p.waitForFunction(() => !window.imageEditorInstance.E.body.busy(), null, { timeout: 120000 }); await p.waitForTimeout(400); };
  const info = () => ev(async () => {
    const E = window.imageEditorInstance.E, Ls = E.S.layers.filter((l) => l.smart && l.smart.scene3d), out = {};
    for (const L of Ls) for (const pt of await E.body.partsOf(L)) { const mi = window.Body3D.meshInfo(window.Body3D.mergeMeshes([pt])); out[pt.body.name] = { vol: Math.round(mi.volume), feats: pt.body.features.map((f) => f.name + (f.off ? "(off)" : "")) }; }
    const row = document.getElementById("pc3dRow"), L = E.layer();
    return { n: Ls.length, names: Ls.map((L) => L.name), bodies: Ls.map((L) => L.smart.scene3d.bodies.map((x) => x.name)), parts: out, hidden: E.S.layers.filter((l) => l.type === "shape" && !l.visible).map((l) => l.name),
      active: L && L.name, bar: row && row.classList.contains("on") ? [...row.querySelectorAll("button, select, input, .pc3h")].map((x) => x.id || x.textContent).join(" ") : "", undo: E.S.undo.length,
      dist: (document.getElementById("pc3d_dist") || {}).value, feat: (document.getElementById("pc3dFeat") || {}).value };
  });
  const setIn = (id, v) => ev(([id, v]) => { const i = document.getElementById(id); i.value = v; i.dispatchEvent(new Event("change")); }, [id, v]);
  const pick = (name) => ev((n) => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((l) => l.name === n)); E.refresh(); }, name);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.bar3d && window.imageEditorInstance.E.bar3d.arrow, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      if (window.Body3D.setEngine) window.Body3D.setEngine("occ");
      if (E.smartGuides && E.smartGuides.opt) E.smartGuides.opt.on = false;
      E.openDoc(800, 500, "ie3138.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500); });
      E.structOp("layers", () => { const L = E.makeLayer("Plate", S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { fillOn: true, strokeOn: false }, { kind: "rect", x: 250, y: 200, w: 100, h: 60, fill: "#c04040" }); D.rasterize(L); S.layers.push(L); });
      E.setActive(1); E.setTool("move"); E.refresh();
    });
    await p.waitForTimeout(300);
    await ev(() => document.getElementById("pc3dExtrude").click());
    await p.waitForFunction(() => window.imageEditorInstance.E.S.layers.some((l) => l.smart && l.smart.scene3d), null, { timeout: 120000 }); await idle();
    const A = await ev(() => { const E = window.imageEditorInstance.E, A = E.bar3d.arrow(), r = E.stage.getBoundingClientRect(), z = E.S.zoom, sc = (q) => [r.left + E.S.panX + q[0] * z, r.top + E.S.panY + q[1] * z];
      const L = E.layer(), m = E.body.pointOnCanvas(L, E.body.middleOf(L, E.body.active(L)));
      return A && { d: A.d, per: A.per, u: A.u, z, base: sc(A.a), tip: sc([A.a[0] + A.u[0] * 46 / z, A.a[1] + A.u[1] * 46 / z]), out: (A.a[0] - m[0]) * A.u[0] + (A.a[1] - m[1]) * A.u[1] }; });
    check("the Extrude picked in the bar: a blue depth ARROW on its end face (depth 40), pointing OUT of the body along the extrude direction (a shape's body grows toward you: down-left in the home view)",
      A && A.d === 40 && A.per > 0.3 && A.out > 5 && A.u[0] < 0 && A.u[1] > 0, A);
    const i1 = await info(), drag = 30;                                   // 30 screen px further along the arrow
    const want = Math.round(40 + (drag / A.z) / A.per);
    await p.mouse.move(A.tip[0] - A.u[0] * 8, A.tip[1] - A.u[1] * 8); await p.mouse.down();
    for (let k = 1; k <= 6; k++) { await p.mouse.move(A.tip[0] - A.u[0] * 8 + A.u[0] * drag * k / 6, A.tip[1] - A.u[1] * 8 + A.u[1] * drag * k / 6); await p.waitForTimeout(30); }
    const mid = await ev(() => window.imageEditorInstance.E.bar3d.dragging());
    await p.screenshot({ path: "/tmp/ie3138.png" });
    await p.mouse.up(); await idle();
    const i2 = await info();
    check("drag the arrow 30 px further: Depth " + want + " (40 + 30 px / the arrow's px per unit), rebuilt ONCE on letting go - one undo step, the body " + want * 6000 + "; the 3D layer did not move",
      mid === true && Math.abs(+i2.dist - want) <= 1 && Math.abs(i2.parts.Plate.vol - +i2.dist * 6000) < 50 && i2.undo === i1.undo + 1, { want, mid, i1: { d: i1.dist, u: i1.undo }, i2: { d: i2.dist, u: i2.undo, v: i2.parts.Plate.vol } });
    const A2 = await ev(() => { const E = window.imageEditorInstance.E, A = E.bar3d.arrow(), r = E.stage.getBoundingClientRect(), z = E.S.zoom, sc = (q) => [r.left + E.S.panX + q[0] * z, r.top + E.S.panY + q[1] * z]; return { d: A.d, base: sc(A.a), u: A.u, per: A.per, z, tip: sc([A.a[0] + A.u[0] * 46 / z, A.a[1] + A.u[1] * 46 / z]) }; });
    check("...the arrow moved out with the end face (its base further along by about the drag)", Math.abs(Math.hypot(A2.base[0] - A.base[0], A2.base[1] - A.base[1]) - (A2.d - 40) * A.per * A.z) < 3, { A, A2 });
    // drag back past the start (into the body) with Shift: 0.1 steps; a small press without moving changes nothing
    await p.mouse.move(A2.tip[0] - A2.u[0] * 8, A2.tip[1] - A2.u[1] * 8); await p.mouse.down(); await p.mouse.up(); await idle();
    const i3 = await info();
    await p.keyboard.down("Shift");
    await p.mouse.move(A2.tip[0] - A2.u[0] * 8, A2.tip[1] - A2.u[1] * 8); await p.mouse.down();
    for (let k = 1; k <= 5; k++) { await p.mouse.move(A2.tip[0] - A2.u[0] * 8 - A2.u[0] * 15 * k / 5, A2.tip[1] - A2.u[1] * 8 - A2.u[1] * 15 * k / 5); await p.waitForTimeout(30); }
    await p.mouse.up(); await p.keyboard.up("Shift"); await idle();
    const i4 = await info(), want4 = Math.round((A2.d - (15 / A2.z) / A2.per) * 10) / 10;
    check("a press without a drag changes nothing (no undo step); Shift + drag 15 px back = Depth in 0.1 steps (" + want4 + ")", i3.undo === i2.undo && i3.dist === i2.dist && Math.abs(+i4.dist - want4) <= 0.2 && /\./.test(String(i4.dist)) === !Number.isInteger(want4) && i4.undo === i3.undo + 1, { i3: i3.dist, i4: i4.dist, want4 });
    // the Fillet picked in the bar: no arrow
    await ev(() => document.getElementById("pc3dAddFillet").click()); await idle();
    const noA = await ev(() => window.imageEditorInstance.E.bar3d.arrow());
    await ev(() => { const s = document.getElementById("pc3dFeat"); s.value = s.options[0].value; s.dispatchEvent(new Event("change")); window.imageEditorInstance.E.drawOverlay(); });
    const backA = await ev(() => !!window.imageEditorInstance.E.bar3d.arrow());
    check("a Fillet picked in the bar: no arrow; Extrude1 picked again: the arrow is back", noA === null && backA === true, { noA, backA });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the run threw - " + (e.stack || e.message)); try { await p.screenshot({ path: "/tmp/ie3138.png" }); } catch (x) { /* fine */ } }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
