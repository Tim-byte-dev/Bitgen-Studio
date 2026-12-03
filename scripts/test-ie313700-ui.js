#!/usr/bin/env node
/* bitGen Studio 3.137.0 against the RUNNING app (+ a real browser, OpenCascade in the page): THE 🧊 3D BAR in the image
 * editor. Tim: "in image-editor when a shape is selected show an additional top toolbar for 3d tools, extrude, revolve,
 * fillet, chamfer. as soon as a 3d operation is done it gets put in a 3d layer group ... when it becomes a 3d layer use the
 * 3d cube on the top left. and arrow keys will work the same as in sketcher docker. make it parametric, so it is
 * non-destructive". Screenshot /tmp/ie3137.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.bar3d, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      if (window.Body3D.setEngine) window.Body3D.setEngine("occ");
      if (E.smartGuides && E.smartGuides.opt) E.smartGuides.opt.on = false;
      E.openDoc(800, 500, "ie3137.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500); });
      E.structOp("layers", () => {
        const mk = (name, sh) => { const L = E.makeLayer(name, S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { fillOn: true, strokeOn: false }, sh); D.rasterize(L); S.layers.push(L); return L; };
        mk("Plate", { kind: "rect", x: 100, y: 150, w: 100, h: 60, fill: "#c04040" });
        mk("Vase", { kind: "rect", x: 400, y: 150, w: 30, h: 80, fill: "#3060c0" });
      });
      E.setActive(0); E.setTool("move"); E.refresh();
    });
    await p.waitForTimeout(300);
    const i0 = await info();
    await pick("Plate"); await p.waitForTimeout(300);
    const i1 = await info();
    check("the 🧊 3D bar is hidden with the background picked, and shows with a shape picked: 📐 Constraints (3.155.0) ⬆ Extrude ↻ Revolve ◜ Fillet ◺ Chamfer · ⧖ Loft ➰ Sweep · Into (a new 3D layer when there is none)",
      i0.bar === "" && /^pcConsMode pc3dExtrude pc3dRevolve pc3dFillet pc3dChamfer ⧖ Loft… ➰ Sweep… pc3dInto$/.test(i1.bar), { i0: i0.bar, i1: i1.bar });
    const u0 = i1.undo;
    await ev(() => document.getElementById("pc3dExtrude").click());
    await p.waitForFunction(() => window.imageEditorInstance.E.S.layers.some((l) => l.smart && l.smart.scene3d), null, { timeout: 120000 }); await idle();
    const i2 = await info();
    check("⬆ Extrude (no dialog): a body 100 × 60 × 40 = 240000 at once in a NEW 3D layer ('🧊 3D Layer 1'), the 3D layer picked, the shape HIDDEN (not changed) - in ONE undo step; the bar now shows the body's feature + its Depth (40)",
      i2.n === 1 && i2.names[0] === "🧊 3D Layer 1" && Math.abs(i2.parts.Plate.vol - 240000) < 240 && i2.hidden.join() === "Plate" && i2.active === "🧊 3D Layer 1" && i2.undo === u0 + 1 && i2.dist === "40" && /pc3dFeat pc3d_dist pc3d_dir pc3dOn ✎ pc3dAddFillet pc3dAddChamfer pc3dAddShell (pc3dPattern pc3dMirror )?(pc3dPlane )?(pc3dTexture )?(pc3dLines )?⌂/.test(i2.bar), i2);
    const cube = await ev(() => { const c = document.getElementById("bdCube"), s = window.imageEditorInstance.E.stage.getBoundingClientRect(), r = c.getBoundingClientRect(); return { shown: c.style.display !== "none", right: Math.round(s.right - r.right), dy: Math.round(r.top - s.top) }; });
    check("the view cube shows at the TOP RIGHT of the canvas with the 3D layer picked (3.139.0: back where it was, for consistency)", cube.shown && cube.right >= 0 && cube.right < 40 && cube.dy >= 0 && cube.dy < 110, cube);

    await setIn("pc3d_dist", "80"); await idle();
    const i3 = await info();
    await ev(() => document.getElementById("pc3dAddFillet").click()); await idle();
    const i4 = await info();
    await setIn("pc3d_radius", "8"); await idle();
    const i5 = await info();
    check("parametric in the bar: Depth 80 (480000, rebuilt, one undo step) · ◜ Fillet adds Fillet1 at once (r 4, all edges - less), its Radius 8 → less again",
      Math.abs(i3.parts.Plate.vol - 480000) < 480 && i3.undo === i2.undo + 1 && i4.parts.Plate.feats.join() === "Extrude1,Fillet1" && i4.parts.Plate.vol < 480000 - 500 && i5.parts.Plate.vol < i4.parts.Plate.vol - 100 && i5.undo === i4.undo + 1, { i3: i3.parts, i4: i4.parts, i5: i5.parts });
    await ev(() => { const c = document.getElementById("pc3dOn"); c.checked = false; c.dispatchEvent(new Event("change")); }); await idle();
    const i6 = await info();
    // non-destructive: the hidden shape is still the profile - make it wider, the body follows
    await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.name === "Plate"); E.structOp("wider", () => { L.shape.w = 150; E.D.rasterize(L); }); E.refresh(); });
    await p.waitForTimeout(800); await idle(); await p.waitForTimeout(600); await idle();
    const i7 = await info();
    check("☑ on unticked = the fillet suppressed (480000 again, 'Fillet1(off)'); the hidden shape made 150 wide - the body FOLLOWS it (150 × 60 × 80 = 720000)",
      Math.abs(i6.parts.Plate.vol - 480000) < 480 && i6.parts.Plate.feats.join() === "Extrude1,Fillet1(off)" && Math.abs(i7.parts.Plate.vol - 720000) < 720, { i6: i6.parts, i7: i7.parts });

    /* the arrow keys with the 3D layer picked = the Sketcher's view keys; with a shape picked the nudge stays */
    await pick("🧊 3D Layer 1"); await ev(() => window.imageEditorInstance.E.stage.focus()); await p.waitForTimeout(200);
    const v0 = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(); return { x: E.S.panX, y: E.S.panY, z: E.S.zoom, q: JSON.stringify(L.smart.t.quad), w: E.stage.clientWidth, h: E.stage.clientHeight }; });
    await p.keyboard.press("ArrowRight"); await p.keyboard.press("Shift+ArrowUp");
    const v1 = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(); return { x: E.S.panX, y: E.S.panY, z: E.S.zoom, q: JSON.stringify(L.smart.t.quad) }; });
    await p.keyboard.press("Control+ArrowUp");
    const v2 = await ev(() => window.imageEditorInstance.E.S.zoom);
    await p.keyboard.press("Control+ArrowLeft");
    const v3 = await ev(() => ({ z: window.imageEditorInstance.E.S.zoom, user: window.imageEditorInstance.E.S.userView }));
    check("3D layer picked: → pans the view a tenth of its width (the picture slides left), Shift+↑ a third of its height (down); the layer itself does NOT move; Ctrl+↑ zooms ×1.15; Ctrl+← everything in view",
      Math.abs(v1.x - (v0.x - 0.1 * v0.w)) < 1.5 && Math.abs(v1.y - (v0.y + v0.h / 3)) < 1.5 && v1.q === v0.q && Math.abs(v2 / v1.z - 1.15) < 0.01 && v3.user === false, { v0, v1, v2, v3 });

    /* ↻ Revolve the second shape: into the same 3D layer (Into: the last one) */
    await pick("Vase"); await p.waitForTimeout(300);
    const into = await ev(() => document.getElementById("pc3dInto").value + "|" + document.getElementById("pc3dInto").options[0].textContent);
    const k0 = await ev(() => { const L = window.imageEditorInstance.E.layer(); return JSON.stringify(L.shape.x); });
    await ev(() => window.imageEditorInstance.E.stage.focus()); await p.keyboard.press("ArrowRight");
    const k1 = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(); return { name: L.name, box: E.dockers.boxOf(L) }; });
    await ev(() => { const E = window.imageEditorInstance.E; E.undo(); E.refresh(); }); await p.waitForTimeout(200);
    await ev(() => document.getElementById("pc3dRevolve").click()); await idle();
    const i8 = await info(), vc = Math.PI * 30 * 30 * 80;
    check("a shape picked, → still nudges the shape (the editor's own); ↻ Revolve the 30 × 80 'Vase' = Into the last 3D layer by itself: a second body in 🧊 3D Layer 1 (a cylinder r 30, h 80 - " + Math.round(vc) + " within 1 %), the shape hidden",
      /^last\|the last 3D layer \(🧊 3D Layer 1\)$/.test(into) && k1.name === "Vase" && Math.round(k1.box.x) === 401 && i8.n === 1 && i8.bodies[0].join() === "Plate,Vase" && Math.abs(i8.parts.Vase.vol - vc) / vc < 0.01 && i8.hidden.join() === "Plate,Vase", { into, k0, k1, i8 });
    await p.screenshot({ path: "/tmp/ie3137.png" });
    await ev(() => { const E = window.imageEditorInstance.E; E.undo(); E.refresh(); }); await idle();
    const i9 = await info();
    check("↶ undo the revolve: the Vase body gone AND its shape shown again (one step)", i9.bodies[0].join() === "Plate" && i9.hidden.join() === "Plate", i9);
    // ◜ with a shape whose body exists: added to that body
    await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.name === "Plate"); L.visible = true; E.setActive(E.S.layers.indexOf(L)); E.refresh(); }); await p.waitForTimeout(300);
    const bar2 = await ev(() => document.getElementById("pc3dBar").innerText);
    await ev(() => document.getElementById("pc3dChamfer").click()); await idle();
    const i10 = await info();
    check("the Plate shape picked again: the bar says it makes 'Plate in 🧊 3D Layer 1'; ◺ Chamfer then ADDS a chamfer to that body (no new body), the 3D layer picked",
      /makes Plate in 🧊 3D Layer 1/.test(bar2) && i10.parts.Plate.feats.join() === "Extrude1,Fillet1(off),Chamfer1" && i10.bodies[0].length === 1 && i10.active === "🧊 3D Layer 1" && i10.feat && /f/.test(i10.feat), { bar2, i10 });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the run threw - " + (e.stack || e.message)); try { await p.screenshot({ path: "/tmp/ie3137.png" }); } catch (x) { /* fine */ } }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
