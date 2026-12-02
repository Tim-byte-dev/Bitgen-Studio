#!/usr/bin/env node
/* bitGen Studio 3.140.0 against the RUNNING app (+ a real browser, OpenCascade in the page): a REVOLVE's angle handle on the
 * canvas (the image editor's 3D layers) - drag the round handle round its arc = the angle, let go = rebuilt once.
 * Screenshot /tmp/ie3140.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.bar3d && window.imageEditorInstance.E.bar3d.arc, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); localStorage.removeItem("h3.ie.bar3d.pick"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      if (window.Body3D.setEngine) window.Body3D.setEngine("occ");
      if (E.smartGuides && E.smartGuides.opt) E.smartGuides.opt.on = false;
      E.openDoc(800, 500, "ie3140.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500); });
      E.structOp("layers", () => { const L = E.makeLayer("Vase", S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { fillOn: true, strokeOn: false }, { kind: "rect", x: 350, y: 150, w: 30, h: 80, fill: "#3060c0" }); D.rasterize(L); S.layers.push(L); });
      E.setActive(1); E.setTool("move"); E.refresh();
    });
    await p.waitForTimeout(300);
    await ev(() => document.getElementById("pc3dRevolve").click());
    await p.waitForFunction(() => window.imageEditorInstance.E.S.layers.some((l) => l.smart && l.smart.scene3d), null, { timeout: 120000 }); await idle();
    await setIn("pc3d_angle", "90"); await idle();
    const vol = () => ev(() => { const E = window.imageEditorInstance.E, L = E.layer(); return Math.round(E.body.meshOf(L, E.body.active(L)).volume); });
    const hs = (a) => ev((a) => { const E = window.imageEditorInstance.E, R = E.bar3d.arc(), r = E.stage.getBoundingClientRect(), q = R.at(a); return [r.left + E.S.panX + q[0] * E.S.zoom, r.top + E.S.panY + q[1] * E.S.zoom]; }, a);
    const R0 = await ev(() => { const R = window.imageEditorInstance.E.bar3d.arc(); return R && { ang: R.ang }; }), v90 = await vol(), full = Math.PI * 30 * 30 * 80;
    check("Revolve picked in the 3D bar (90°): an angle handle on the canvas (ang 90), a quarter of the cylinder (" + Math.round(full / 4) + " within 1 %)", R0 && R0.ang === 90 && Math.abs(v90 - full / 4) / (full / 4) < 0.01, { R0, v90 });
    const i0 = await info(), from = await hs(90), to = await hs(180);
    await p.mouse.move(from[0], from[1]); await p.mouse.down();
    for (let k = 1; k <= 8; k++) { const a = await hs(90 + (90 * k) / 8); await p.mouse.move(a[0], a[1]); await p.waitForTimeout(25); }
    await p.mouse.move(to[0], to[1]); const mid = await ev(() => window.imageEditorInstance.E.bar3d.dragging());
    await p.screenshot({ path: "/tmp/ie3140.png" });
    await p.mouse.up(); await idle();
    const i1 = await info(), v180 = await vol();
    check("drag the handle round to where 180° is: Angle 180 (±2), rebuilt once - one undo step, half the cylinder", mid === true && Math.abs(+(await ev(() => document.getElementById("pc3d_angle").value)) - 180) <= 2 && i1.undo === i0.undo + 1 && Math.abs(v180 - full / 2) / (full / 2) < 0.02, { v180, u: [i0.undo, i1.undo] });
    const a1 = await hs(+(await ev(() => document.getElementById("pc3d_angle").value))), a2 = await hs(100);
    await p.mouse.move(a1[0], a1[1]); await p.mouse.down(); await p.keyboard.down("Shift");   // Shift+press is the editor's add-to-selection - held while dragging
    for (let k = 1; k <= 8; k++) { const t = await hs(180 - (80 * k) / 8); await p.mouse.move(t[0], t[1]); await p.waitForTimeout(25); }
    await p.mouse.move(a2[0], a2[1]); await p.mouse.up(); await p.keyboard.up("Shift"); await idle();
    const ang3 = +(await ev(() => document.getElementById("pc3d_angle").value));
    check("Shift + drag back to 100° = 15° steps: 105", ang3 === 105, ang3);
    await ev(() => { const E = window.imageEditorInstance.E; E.undo(); E.refresh(); }); await idle();
    check("↶ undo = 180° again", Math.abs(+(await ev(() => document.getElementById("pc3d_angle").value)) - 180) <= 2);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the run threw - " + (e.stack || e.message)); try { await p.screenshot({ path: "/tmp/ie3140.png" }); } catch (x) { /* fine */ } }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
