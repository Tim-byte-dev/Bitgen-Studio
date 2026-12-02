#!/usr/bin/env node
/* bitGen Studio 3.132.0 against the RUNNING app (+ a real browser, OpenCascade in the page): 🧊 Loft Shapes (a 100-square at
 * height 0 and a 50-square at 60 = a frustum, 350000 exactly) and 🧊 Sweep Shape (a 20-circle along a 100 line = a cylinder;
 * along a quarter-circle curve = Pappus's volume), both into one 3D layer; the loft follows its shape; ✎ edits a height.
 * Screenshot /tmp/ie3132.png */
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
  const idle = async () => { await p.waitForTimeout(250); await p.waitForFunction(() => !window.imageEditorInstance.E.body.busy(), null, { timeout: 120000 }); await p.waitForTimeout(150); };
  const okBtn = (label) => ev((l) => { [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === l).click(); }, label);
  const info = () => ev(async () => {
    const E = window.imageEditorInstance.E, Ls = E.S.layers.filter((l) => l.smart && l.smart.scene3d), out = {};
    for (const L of Ls) for (const pt of await E.body.partsOf(L)) { const mi = window.Body3D.meshInfo(window.Body3D.mergeMeshes([pt])); out[pt.body.name] = { vol: Math.round(mi.volume), box: mi.bbox.map((v) => v.map((x) => Math.round(x))), feats: pt.body.features.map((f) => f.type + ":" + f.mode) }; }
    return { n: Ls.length, bodies: Ls.map((L) => L.smart.scene3d.bodies.map((x) => x.name)), parts: out, hidden: E.S.layers.filter((l) => l.type === "shape" && !l.visible).map((l) => l.name) };
  });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.bodyShape && window.imageEditorInstance.E.bodyShape.formDialog, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      if (window.Body3D.setEngine) window.Body3D.setEngine("occ");
      if (E.smartGuides && E.smartGuides.opt) E.smartGuides.opt.on = false;
      E.openDoc(800, 500, "ie3132.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500); });
      const k = 0.5522847498 * 100;
      E.structOp("layers", () => {
        const mk = (name, sh) => { const L = E.makeLayer(name, S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { fillOn: true, strokeOn: false }, sh); D.rasterize(L); S.layers.push(L); return L; };
        mk("Base", { kind: "rect", x: 100, y: 200, w: 100, h: 100, fill: "#c04040" });
        mk("Top", { kind: "rect", x: 125, y: 225, w: 50, h: 50, fill: "#4040c0" });
        mk("Ring", { kind: "ellipse", x: 400, y: 100, w: 20, h: 20, fill: "#30a050" });
        mk("Rail", { kind: "line", x: 400, y: 380, w: 100, h: 0, fillOn: false, strokeOn: true, stroke: "#000000" });
        mk("Arc", { kind: "path", fillOn: false, strokeOn: true, stroke: "#000000", x: 550, y: 250, w: 100, h: 100,
          path: { subs: [{ closed: false, op: "add", pts: [{ x: 550, y: 350, ix: 550, iy: 350, ox: 550, oy: 350 - k }, { x: 650, y: 250, ix: 650 - k, iy: 250, ox: 650, oy: 250 }] }] } });
      });
      E.multi.set(S.layers.filter((l) => l.name === "Base" || l.name === "Top").map((l) => l.id));
      E.ui.run("solid.shapeloft");
    });
    await p.waitForSelector("#blZ1", { timeout: 10000 });
    const d1 = await ev(() => ({ z: [document.getElementById("blZ0").value, document.getElementById("blZ1").value], ins: [...document.getElementById("blIn").options].map((o) => o.textContent) }));
    await ev(() => { document.getElementById("blZ1").value = "60"; document.getElementById("blOp").value = "new"; document.getElementById("blIn").value = "new"; });
    await okBtn("🧊 Loft");
    await p.waitForFunction(() => window.imageEditorInstance.E.S.layers.some((l) => l.smart && l.smart.scene3d), null, { timeout: 120000 }); await idle();
    const i1 = await info();
    check("🧊 Loft Shapes (Base + Top picked; heights offered 0 / 60): a new 3D layer holding the loft - a frustum, volume 20 x (10000 + 2500 + 5000) = 350000; both shapes hidden",
      JSON.stringify(d1.z) === '["0","60"]' && d1.ins[0] === "in a new 3D layer" && i1.n === 1 && Math.abs(i1.parts["Base loft"].vol - 350000) < 350 && JSON.stringify(i1.parts["Base loft"].box) === "[[0,0,0],[100,100,60]]" && i1.hidden.join() === "Base,Top", { d1, i1 });
    // the straight sweep goes into the same 3D layer by itself
    await ev(() => { const E = window.imageEditorInstance.E; E.multi.set([]); E.setActive(E.S.layers.findIndex((l) => l.name === "Ring")); E.ui.run("solid.shapesweep"); });
    await p.waitForSelector("#bwPath", { timeout: 10000 });
    const d2 = await ev(() => ({ paths: [...document.getElementById("bwPath").options].map((o) => o.textContent), inn: document.getElementById("bwIn").selectedOptions[0].textContent }));
    await ev(() => { const s = document.getElementById("bwPath"); s.value = [...s.options].find((o) => o.textContent === "Rail").value; });
    await okBtn("🧊 Sweep");
    await p.waitForFunction(() => { const L = window.imageEditorInstance.E.S.layers.find((l) => l.smart && l.smart.scene3d); return L && L.smart.scene3d.bodies.length === 2; }, null, { timeout: 120000 }); await idle();
    const i2 = await info();
    check("🧊 Sweep Shape (Ring along Rail, into the 3D layer there is - offered by itself): a cylinder r 10 x 100 = 31416 (within 1 %), lying along the line, centred on it",
      d2.paths.includes("Rail") && d2.paths.includes("Arc") && /in 🧊/.test(d2.inn) && i2.n === 1 && i2.bodies[0].length === 2 && Math.abs(i2.parts["Ring sweep"].vol - 31416) / 31416 < 0.01
      && i2.parts["Ring sweep"].box[1][0] - i2.parts["Ring sweep"].box[0][0] === 100 && i2.parts["Ring sweep"].box[1][1] - i2.parts["Ring sweep"].box[0][1] === 20, { d2, i2 });
    // along the curve: Pappus - the circle's area x the arc's length
    await ev(() => { const E = window.imageEditorInstance.E, R = E.S.layers.find((l) => l.name === "Ring"); R.visible = true; E.setActive(E.S.layers.indexOf(R)); E.ui.run("solid.shapesweep"); });
    await p.waitForSelector("#bwPath", { timeout: 10000 });
    await ev(() => { const s = document.getElementById("bwPath"); s.value = [...s.options].find((o) => o.textContent === "Arc").value; });
    await okBtn("🧊 Sweep");
    await p.waitForFunction(() => { const L = window.imageEditorInstance.E.S.layers.find((l) => l.smart && l.smart.scene3d); return L && L.smart.scene3d.bodies.length === 3; }, null, { timeout: 120000 }); await idle();
    const i3 = await info(), want = Math.PI * 100 * (Math.PI * 100 / 2), arcBody = Object.keys(i3.parts).filter((k) => k.startsWith("Ring sweep")).map((k) => i3.parts[k]).find((x) => Math.abs(x.vol - 31416) / 31416 > 0.05);
    check("...along the quarter-circle Arc: π 10² x (π 100 / 2) = 49348 (within 1 %) - the profile stays square to the path (frenet)", arcBody && Math.abs(arcBody.vol - want) / want < 0.01, { i3, want });
    await p.screenshot({ path: "/tmp/ie3132.png" });
    // the loft follows its shape: the Top made 30 wide -> a new volume
    await ev(() => { const E = window.imageEditorInstance.E, T = E.S.layers.find((l) => l.name === "Top"); E.structOp("narrow", () => { T.shape = Object.assign({}, T.shape, { x: 135, w: 30 }); E.D.rasterize(T); }); });
    await p.waitForTimeout(900); await idle(); await p.waitForTimeout(600); await idle();
    const i4 = await info(), A1 = 10000, A2 = 30 * 50;
    check("the loft follows its shape: Top made 30 x 50 -> rebuilt (a 100-square to a 30 x 50 rectangle over 60: about 20 x (10000 + 1500 + √(10000·1500)) ≈ 307460, a ruled-like loft within 3 %)",
      Math.abs(i4.parts["Base loft"].vol - 20 * (A1 + A2 + Math.sqrt(A1 * A2))) / (20 * (A1 + A2 + Math.sqrt(A1 * A2))) < 0.03 && i4.parts["Base loft"].vol !== i1.parts["Base loft"].vol, { i4: i4.parts["Base loft"] });
    // ✎ edit the loft's height
    await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.smart && l.smart.scene3d), X = L.smart.scene3d; E.body.pickBody(L, X.bodies.find((x) => x.name === "Base loft").id, true); E.body.editFeature(L, E.body.active(L).features[0]); });
    await p.waitForSelector("#blZ1", { timeout: 5000 });
    await ev(() => { document.getElementById("blZ1").value = "120"; }); await okBtn("OK"); await idle();
    const i5 = await info();
    check("✎ the loft: its height 60 -> 120 doubles the volume (and its box is 120 high)", Math.abs(i5.parts["Base loft"].vol - 2 * i4.parts["Base loft"].vol) / i5.parts["Base loft"].vol < 0.01 && i5.parts["Base loft"].box[1][2] === 120, i5.parts["Base loft"]);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the test ran", false, String(e.stack || e).slice(0, 600)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
