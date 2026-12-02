#!/usr/bin/env node
/* bitGen Studio 3.137.0 against the RUNNING app (+ a real browser, OpenCascade in the page): PICK A FACE / EDGE / VERTEX of a body and extrude it
 * (3.139.0). Tim: "move view cube to top right to keep it consistent, allow user to select edge or face or vertex on a body
 * and extrude that face or edge (will create a new face) or vertex (will create a new edge)". Tim: "in image-editor when a shape is selected show an additional top toolbar for 3d tools, extrude, revolve,
 * fillet, chamfer. as soon as a 3d operation is done it gets put in a 3d layer group ... when it becomes a 3d layer use the
 * 3d cube on the top left. and arrow keys will work the same as in sketcher docker. make it parametric, so it is
 * non-destructive". Screenshot /tmp/ie3139.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.bar3d && window.imageEditorInstance.E.bar3d.pickAt, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); localStorage.removeItem("h3.ie.bar3d.pick"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      if (window.Body3D.setEngine) window.Body3D.setEngine("occ");
      if (E.smartGuides && E.smartGuides.opt) E.smartGuides.opt.on = false;
      E.openDoc(800, 500, "ie3139.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500); });
      E.structOp("layers", () => { const L = E.makeLayer("Plate", S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { fillOn: true, strokeOn: false }, { kind: "rect", x: 250, y: 200, w: 100, h: 60, fill: "#c04040" }); D.rasterize(L); S.layers.push(L); });
      E.setActive(1); E.setTool("move"); E.refresh();
    });
    await p.waitForTimeout(300);
    await ev(() => document.getElementById("pc3dExtrude").click());
    await p.waitForFunction(() => window.imageEditorInstance.E.S.layers.some((l) => l.smart && l.smart.scene3d), null, { timeout: 120000 }); await idle();
    /* a point of the body (its own space) -> the screen */
    const scr = (q) => ev((q) => { const E = window.imageEditorInstance.E, L = E.layer(), b = E.body.active(L), w = window.PCBody.itemXf(b)(q[0], q[1], q[2]), c = E.body.pointOnCanvas(L, w), r = E.stage.getBoundingClientRect(); return [r.left + E.S.panX + c[0] * E.S.zoom, r.top + E.S.panY + c[1] * E.S.zoom]; }, q);
    const mode = (v) => ev((v) => { const s = document.getElementById("pc3dPickMode"); s.value = v; s.dispatchEvent(new Event("change")); }, v);
    const pk = () => ev(() => { const k = window.imageEditorInstance.E.bar3d.state.pick; return k && { kind: k.kind, p: k.ref.p, n: k.ref.n, vo: k.vo }; });
    const mesh = () => ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), m = E.body.meshOf(L, E.body.active(L)); const bb = window.Body3D.meshInfo(m).bbox; let ey = Infinity, emax = [-1e9, -1e9, -1e9]; for (let i = 0; i + 2 < m.edgeLines.length; i += 3) { ey = Math.min(ey, m.edgeLines[i + 1]); for (let k = 0; k < 3; k++) emax[k] = Math.max(emax[k], m.edgeLines[i + k]); } return { faces: m.faceGroups.length, edges: m.edgeGroups.length, vol: Math.round(m.volume), bb: bb.map((v) => v.map((x) => Math.round(x))), ey: Math.round(ey), emax: emax.map(Math.round), warn: (m.warnings || []).length }; });
    const cube = await ev(() => { const c = document.getElementById("bdCube"), s = window.imageEditorInstance.E.stage.getBoundingClientRect(), r = c.getBoundingClientRect(); return { shown: c.style.display !== "none", right: Math.round(s.right - r.right), left: Math.round(r.left - s.left) }; });
    check("the view cube is back at the TOP RIGHT of the canvas", cube.shown && cube.right >= 0 && cube.right < 40 && cube.left > 300, cube);
    const m0 = await mesh(), bar0 = await info();
    check("the 3D bar has Pick ▾ (Body by default: a click picks the body, as before)", /pc3dPickMode/.test(bar0.bar) && (await ev(() => document.getElementById("pc3dPickMode").value)) === "body", bar0.bar);

    /* FACE: the front face (z = 40, the side the body grew toward) pushed out */
    await mode("face"); const fp = await scr([25, 40, 40]); await p.mouse.click(fp[0], fp[1]); await p.waitForTimeout(300);
    const k1 = await pk(), b1 = await info();
    check("Pick: Face, a click on the body's front face picks THAT face (its middle area, normal +Z) - it lights up; the bar offers ⬆ Extrude face",
      k1 && k1.kind === "face" && Math.abs(k1.n[2] - 1) < 1e-3 && Math.abs(k1.p[2] - 40) < 0.01 && /pc3dExtPick/.test(b1.bar), { k1, bar: b1.bar });
    await ev(() => document.getElementById("pc3dExtPick").click()); await idle();
    const m1 = await mesh(), i1 = await info();
    check("⬆ Extrude face: FaceExtrude1 (distance 20 - a quarter of the body, rounded), the face pulled out - 100 × 60 × 60 = 360000; picked in the bar with its arrow ('Distance'); one undo step",
      m1.vol === 360000 && i1.parts.Plate.feats.join() === "Extrude1,FaceExtrude1" && i1.dist === "20" && (await ev(() => window.imageEditorInstance.E.bar3d.arrow().word)) === "Distance" && i1.undo === bar0.undo + 1, { m1, i1 });
    await setIn("pc3d_dist", "-10"); await idle();
    const m2 = await mesh();
    await setIn("pc3d_dist", "20"); await idle();
    check("Distance −10 = the face pushed IN (a cut): 100 × 60 × 30 = 180000; 20 again = 360000", m2.vol === 180000 && (await mesh()).vol === 360000, m2);

    /* EDGE: the bottom edge of the front face (y = 0, z = 60 now) -> a new face */
    await mode("edge"); const ep = await scr([50, 0, 60]); await p.mouse.click(ep[0], ep[1]); await p.waitForTimeout(300);
    const k2 = await pk();
    check("Pick: Edge - a click on the front face's bottom edge picks it (its middle 50, 0, 60; 'out' = away from the body, square to the edge: (0, −0.71, 0.71))",
      k2 && k2.kind === "edge" && Math.abs(k2.p[0] - 50) < 1 && Math.abs(k2.p[1]) < 0.01 && Math.abs(k2.p[2] - 60) < 0.01 && Math.abs(k2.vo[0]) < 1e-3 && Math.abs(k2.vo[1] + Math.SQRT1_2) < 1e-3 && Math.abs(k2.vo[2] - Math.SQRT1_2) < 1e-3, k2);
    await ev(() => document.getElementById("pc3dExtPick").click()); await idle();
    const m3 = await mesh();
    await ev(() => { const s = document.getElementById("pc3d_dir"); s.value = "-y"; s.dispatchEvent(new Event("change")); }); await idle();
    const m4 = await mesh(), i4 = await info();
    check("⬆ Extrude edge = a NEW FACE (7 faces, the solid the same 360000); Direction −Y = the face hangs down 20 (to y −20), EdgeExtrude1 kept as a feature",
      m3.faces === m1.faces + 1 && m3.vol === 360000 && m4.ey === -20 && m4.bb[0][1] === -20 && i4.parts.Plate.feats.join() === "Extrude1,FaceExtrude1,EdgeExtrude1", { m3, m4, f: i4.parts.Plate.feats });

    /* VERTEX: the front top-right corner (100, 60, 60) -> a new edge */
    await mode("vertex"); const vp = await scr([100, 60, 60]); await p.mouse.click(vp[0], vp[1]); await p.waitForTimeout(300);
    const k3 = await pk();
    await ev(() => document.getElementById("pc3dExtPick").click()); await idle();
    const m5 = await mesh();
    check("Pick: Vertex - the corner (100, 60, 60) picked; ⬆ Extrude vertex = a NEW EDGE (one more edge line, out from the body's middle - reaching past the corner), the faces / volume the same",
      k3 && k3.kind === "vertex" && JSON.stringify(k3.p.map(Math.round)) === "[100,60,60]" && m5.edges === m4.edges + 1 && m5.faces === m4.faces && m5.vol === 360000 && m5.emax[0] > 100 && m5.emax[1] > 60 && m5.emax[2] > 60, { k3, m5 });

    /* parametric: the Extrude made deeper - the picked face is found again (the front face moved) */
    await ev(() => { const s = document.getElementById("pc3dFeat"); s.value = s.options[0].value; s.dispatchEvent(new Event("change")); }); await p.waitForTimeout(200);
    await setIn("pc3d_dist", "50"); await idle();
    const m6 = await mesh();
    check("parametric: Extrude1's depth 50 - the face extrude follows the moved face (100 × 60 × 70 = 420000), the new face and edge rebuilt with it, no warnings",
      m6.vol === 420000 && m6.faces === m5.faces && m6.edges === m5.edges && m6.warn === 0, m6);
    await p.screenshot({ path: "/tmp/ie3139.png" });
    const u0 = (await info()).undo;
    await ev(() => { const E = window.imageEditorInstance.E; E.undo(); E.refresh(); }); await idle();
    check("↶ undo: the depth back to 40 (360000)", (await mesh()).vol === 360000 && (await info()).undo === u0 - 1);
    await mode("body");
    check("Pick: Body again - nothing picked, no ⬆ Extrude face button", !(await pk()) && !/pc3dExtPick/.test((await info()).bar));
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the run threw - " + (e.stack || e.message)); try { await p.screenshot({ path: "/tmp/ie3139.png" }); } catch (x) { /* fine */ } }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
