#!/usr/bin/env node
/* bitGen Studio 3.141.0 against the RUNNING app (+ a real browser, OpenCascade in the page): SKETCH ON A FACE in the image
 * editor. Tim: "allow user to create a new shape on a face of the selected object (use that face as a plane. allow user to
 * drag extrude/revolve/loft/sweep from the new shape. add a look at button to look at that face." Screenshot /tmp/ie3141.png */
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
  const pickL = (name) => ev((n) => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((l) => l.name === n)); E.refresh(); }, name);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.bar3d && window.imageEditorInstance.E.bar3d.toFace, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); localStorage.removeItem("h3.ie.bar3d.pick"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      if (window.Body3D.setEngine) window.Body3D.setEngine("occ");
      if (E.smartGuides && E.smartGuides.opt) E.smartGuides.opt.on = false;
      E.openDoc(800, 500, "ie3141.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500); });
      E.structOp("layers", () => { const L = E.makeLayer("Plate", S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { fillOn: true, strokeOn: false }, { kind: "rect", x: 250, y: 200, w: 100, h: 60, fill: "#c04040" }); D.rasterize(L); S.layers.push(L); });
      E.setActive(1); E.setTool("move"); E.refresh();
    });
    await p.waitForTimeout(300);
    await ev(() => document.getElementById("pc3dExtrude").click());
    await p.waitForFunction(() => window.imageEditorInstance.E.S.layers.some((l) => l.smart && l.smart.scene3d), null, { timeout: 120000 }); await idle();
    const L3 = await ev(() => window.imageEditorInstance.E.layer().name);
    const cnv = (q) => ev(([q, n]) => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.name === n), b = E.body.active(L); return E.body.pointOnCanvas(L, window.PCBody.itemXf(b)(q[0], q[1], q[2])); }, [q, L3]);
    const scr = (c) => ev((c) => { const E = window.imageEditorInstance.E, r = E.stage.getBoundingClientRect(); return [r.left + E.S.panX + c[0] * E.S.zoom, r.top + E.S.panY + c[1] * E.S.zoom]; }, c);
    const mesh = () => ev((n) => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.name === n), m = E.body.meshOf(L, E.body.active(L)); return m && { vol: Math.round(m.volume), bb: window.Body3D.meshInfo(m).bbox.map((v) => v.map((x) => Math.round(x * 10) / 10)) }; }, L3);
    const circle = (name, c, d) => ev(([name, c, d]) => { const E = window.imageEditorInstance.E, S = E.S, D = E.D; E.structOp("draw", () => { const L = E.makeLayer(name, S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { fillOn: true, strokeOn: false }, { kind: "ellipse", x: c[0] - d / 2, y: c[1] - d / 2, w: d, h: d, fill: "#30a050" }); D.rasterize(L); S.layers.push(L); }); E.setActive(S.layers.length - 1); E.setTool("move"); E.refresh(); }, [name, c, d]);
    // pick the RIGHT face (x = 100, normal +X) and sketch on it
    await ev(() => { const s = document.getElementById("pc3dPickMode"); s.value = "face"; s.dispatchEvent(new Event("change")); });
    const fp = await scr(await cnv([100, 45, 30])); await p.mouse.click(fp[0], fp[1]); await p.waitForTimeout(300);
    const k1 = await ev(() => { const k = window.imageEditorInstance.E.bar3d.state.pick; return k && { kind: k.kind, n: k.ref.n }; }), bar1 = (await info()).bar;
    check("Pick: Face on the body's right side (normal +X): the bar offers ✎ Sketch on face and ⊥ Look at", k1 && k1.kind === "face" && Math.abs(k1.n[0] - 1) < 1e-3 && /pc3dSketchFace/.test(bar1) && /pc3dLookAt/.test(bar1), { k1, bar1 });
    await ev(() => document.getElementById("pc3dSketchFace").click()); await idle();
    const look = await ev((n) => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.name === n); return window.PCBody.toScreen(L.smart.scene3d.view, [1, 0, 0]).map((x) => Math.round(x * 1000) / 1000); }, L3);
    check("✎ Sketch on face: the view turns to look straight at the face (its normal +X now points at you: 0, 0, 1)", JSON.stringify(look) === "[0,0,1]", look);
    // a 20 px circle drawn over the middle of the face (local 100, 30, 20)
    await circle("Peg", await cnv([100, 30, 20]), 20); await p.waitForTimeout(300);
    const bar2 = (await info()).bar;
    check("a shape drawn and picked: the bar says it goes on the face (Join / Cut, ✕ off), not Into", /pc3dFaceMode/.test(bar2) && /pc3dFaceOff/.test(bar2) && !/pc3dInto/.test(bar2), bar2);
    const u0 = (await info()).undo;
    await ev(() => document.getElementById("pc3dExtrude").click()); await idle();
    const m1 = await mesh(), i1 = await info(), vp = 240000 + Math.PI * 100 * 40;
    check("⬆ Extrude: a peg r 10 grows OUT of the face (+X): the body x 0..140, the peg's middle at y 30 / z 20, " + Math.round(vp) + " within 0.5 %; ONE body, a feature 'on face', the circle hidden; one undo step",
      m1 && Math.abs(m1.bb[1][0] - 140) < 0.6 && Math.abs(m1.vol - vp) / vp < 0.005 && i1.bodies[0].length === 1 && /on face/.test(i1.parts.Plate.feats.join()) && i1.hidden.includes("Peg") && i1.undo === u0 + 1 && i1.active === L3, { m1, i1 });
    const A0 = await ev(() => window.imageEditorInstance.E.bar3d.arrow());    // looking straight at the face: the arrow points at you - hidden
    await ev(() => [...document.querySelectorAll("#pc3dBar button")].find((b) => b.textContent === "⌂").click()); await idle();
    const A = await ev(() => { const A = window.imageEditorInstance.E.bar3d.arrow(); return A && { d: A.d, word: A.word }; });
    await setIn("pc3d_dist", "60"); await idle();
    const m2 = await mesh();
    check("its depth arrow: hidden while you look straight down it, there (40) from the home view ⌂; the depth set to 60 = the peg reaches x 160 (rebuilt, still on the face)", A0 === null && A && A.d === 40 && Math.abs(m2.bb[1][0] - 160) < 0.6, { A0, A, m2 });
    // Cut: a 10 px hole near the face's corner (local 100, 50, 8), 40 deep into the body
    await pickL(L3); await p.waitForTimeout(200);
    await ev(() => document.getElementById("pc3dLookAt").click()); await idle();   // draw while looking straight at the face
    const hc = await cnv([100, 50, 8]); await circle("Hole", hc, 10); await p.waitForTimeout(300);
    await ev(() => { const s = document.getElementById("pc3dFaceMode"); s.value = "cut"; s.dispatchEvent(new Event("change")); });
    await ev(() => document.getElementById("pc3dExtrude").click()); await idle();
    const m3 = await mesh(), vh = m2.vol - Math.PI * 25 * 40;
    check("Cut on the face: a hole r 5, 40 deep INTO the body (" + Math.round(vh) + " within 0.5 %), the body's box unchanged", Math.abs(m3.vol - vh) / vh < 0.005 && JSON.stringify(m3.bb) === JSON.stringify(m2.bb), { m2, m3, vh });
    await p.screenshot({ path: "/tmp/ie3141.png" });
    // ⊥ Look at the face again from another view; ✕ off
    await pickL(L3); await ev((n) => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.name === n); return E.body.setView({ yaw: -35, pitch: 25, roll: 0 }, L); }, L3); await idle();
    await ev(() => document.getElementById("pc3dLookAt").click()); await idle();
    const look2 = await ev((n) => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.name === n); return window.PCBody.toScreen(L.smart.scene3d.view, [1, 0, 0]).map((x) => Math.round(x * 1000) / 1000); }, L3);
    await ev(() => document.getElementById("pc3dFaceOff").click()); await p.waitForTimeout(200);
    check("⊥ Look at the face (from the home view) looks straight at it again; ✕ Off the face ends sketching on it", JSON.stringify(look2) === "[0,0,1]" && (await ev(() => window.imageEditorInstance.E.bar3d.onFace())) === false, look2);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the run threw - " + (e.stack || e.message)); try { await p.screenshot({ path: "/tmp/ie3141.png" }); } catch (x) { /* fine */ } }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
