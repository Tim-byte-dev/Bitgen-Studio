#!/usr/bin/env node
/* bitGen Studio 3.131.0 against the RUNNING app (+ a real browser, OpenCascade in the page): ONE body turns inside a 3D layer
 * (Turn X / Y / Z, ⟳ Turn drag - one undo step) and ⊕ Combine across bodies (Cut keeping the tool, Intersect with a TURNED
 * tool - the volumes exact), a combine taken out again (the tool back where it was); the SolidCraft docker gone.
 * Screenshot /tmp/ie3131.png */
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
  const idle = async () => { await p.waitForTimeout(200); await p.waitForFunction(() => !window.imageEditorInstance.E.body.busy(), null, { timeout: 120000 }); await p.waitForTimeout(150); };
  const okBtn = (label) => ev((l) => { [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === l).click(); }, label);
  const SC = "l.smart && l.smart.scene3d";
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.bodyShape && window.imageEditorInstance.E.body && window.imageEditorInstance.E.body.combineBodies, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    const sc = await ev(async () => { const r = await fetch("/api/addons"); let ids = []; try { const j = await r.json(); ids = (j.addons || j.list || j || []).map((a) => a.id); } catch (e) { ids = ["?"]; }
      return { dock: !!document.getElementById("solidcraftdock"), btn: !!document.querySelector("#tX_solidcraftdock"), sketcher: !!document.getElementById("pushpulldock"), ids }; });
    check("the SolidCraft docker is gone (no docker, no 📐 button, its add-ons off the list); the 📏 Sketcher stays",
      !sc.dock && !sc.btn && sc.sketcher && !sc.ids.includes("solidcraft") && !sc.ids.includes("cadgen") && sc.ids.length > 5, sc);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      if (window.Body3D.setEngine) window.Body3D.setEngine("occ");
      if (E.smartGuides && E.smartGuides.opt) E.smartGuides.opt.on = false;
      E.openDoc(700, 450, "ie3131.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 700, 450); });
      E.structOp("layers", () => {
        const bx = E.makeLayer("Box", S.w, S.h, "shape"); bx.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 150, y: 220, w: 100, h: 60, fill: "#d08020", fillOn: true, strokeOn: false }); D.rasterize(bx); S.layers.push(bx);
        const br = E.makeLayer("Bar", S.w, S.h, "shape"); br.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 420, y: 120, w: 20, h: 120, fill: "#2060d0", fillOn: true, strokeOn: false }); D.rasterize(br); S.layers.push(br);
      });
      E.setActive(E.S.layers.findIndex((l) => l.name === "Box")); E.ui.run("solid.shapeextrude");
    });
    await p.waitForSelector("#bsIn", { timeout: 10000 });
    await ev(() => { const q = (id) => document.getElementById(id); q("bsD").value = "40"; q("bsEdge").value = "none"; q("bsOp").value = "new"; q("bsIn").value = "new"; });
    await okBtn("🧊 Extrude");
    await p.waitForFunction((sc) => window.imageEditorInstance.E.S.layers.some((l) => eval(sc)), SC, { timeout: 120000 }); await idle();
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((l) => l.name === "Bar")); E.ui.run("solid.shapeextrude"); });
    await p.waitForSelector("#bsIn", { timeout: 10000 });
    await ev(() => { document.getElementById("bsD").value = "80"; document.getElementById("bsEdge").value = "none"; });
    await okBtn("🧊 Extrude");
    await p.waitForFunction(() => { const L = window.imageEditorInstance.E.S.layers.find((l) => l.smart && l.smart.scene3d); return L && L.smart.scene3d.bodies.length === 2; }, null, { timeout: 120000 }); await idle();
    await ev(() => window.imageEditorInstance.E.ui.showTab("kbody")); await p.waitForTimeout(300);
    const fields = (attr, v) => ev(([attr, v]) => { const h = document.getElementById("kbodyBody"); v.forEach((x, i) => { h.querySelector(`[data-${attr}="${i}"]`).value = String(x); }); h.querySelector(`[data-${attr}="2"]`).dispatchEvent(new Event("change")); }, [attr, v]);
    const info = () => ev(async () => {
      const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.smart && l.smart.scene3d), X = L.smart.scene3d, out = {};
      for (const pt of await E.body.partsOf(L)) { const mi = window.Body3D.meshInfo(window.Body3D.mergeMeshes([pt])); out[pt.body.name] = { vol: Math.round(mi.volume), box: mi.bbox.map((v) => v.map((x) => Math.round(x * 10) / 10)), rot: pt.body.rot || null, piv: pt.body.piv || null, feats: pt.body.features.length }; }
      return { bodies: X.bodies.map((x) => x.name), act: X.bodies.find((x) => x.id === X.active).name, u: E.S.undo.length, parts: out };
    });
    // place the Bar (picked - it went in last) exactly: through x 40..60, y -30..90, z -20..60 of the Box's space
    await fields("bp", [40, -30, -20]); await idle();
    const i0 = await info();
    check("the Bar (picked) placed by the Place fields: it crosses the Box (x 40..60, y -30..90, z -20..60); volumes 240000 / 192000",
      i0.act === "Bar" && i0.parts.Box.vol === 240000 && i0.parts.Bar.vol === 192000 && JSON.stringify(i0.parts.Bar.box) === "[[40,-30,-20],[60,90,60]]", i0);
    // Combine: Cut, keeping the tool
    await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.smart && l.smart.scene3d); E.body.combineDialog(L); });
    await p.waitForSelector("#cbT", { timeout: 5000 });
    const dl = await ev(() => { const X = window.imageEditorInstance.E.S.layers.find((l) => l.smart && l.smart.scene3d).smart.scene3d, box = X.bodies.find((x) => x.name === "Box"), bar = X.bodies.find((x) => x.name === "Bar");
      document.getElementById("cbT").value = box.id; document.querySelectorAll("#cbS input").forEach((c) => { c.checked = c.value === bar.id; }); document.getElementById("cbM").value = "cut"; document.getElementById("cbK").checked = true;
      return [...document.getElementById("cbM").options].map((o) => o.textContent).join(); });
    await okBtn("⊕ Combine"); await idle();
    const i1 = await info();
    check("⊕ Combine (Target Box, Tool Bar, Cut, ☑ Keep the tools): the Box loses the crossing (240000 - 48000 = 192000), the Bar stays; one undo step",
      dl === "Join,Cut,Intersect" && i1.parts.Box.vol === 192000 && i1.parts.Box.feats === 2 && i1.bodies.join() === "Box,Bar" && i1.act === "Box" && i1.u === i0.u + 1, i1);
    const tab = await ev(() => document.getElementById("kbodyBody").innerText);
    check("...the 🧊 3D Bodies tab lists it as a feature: ⊕ Combine1 - Cut Bar", /⊕ Combine1 - Cut Bar/.test(tab), tab.slice(0, 400));
    await ev(() => window.imageEditorInstance.E.ui.run("edit.undo")); await idle();
    const i2 = await info();
    check("...undo: the Box whole again", i2.parts.Box.vol === 240000 && i2.parts.Box.feats === 1, i2);
    // turn the Bar 90° round Z with the fields (round its middle)
    await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.smart && l.smart.scene3d); E.body.pickBody(L, L.smart.scene3d.bodies.find((x) => x.name === "Bar").id, true); }); await p.waitForTimeout(200);
    await fields("br", [0, 0, 90]); await idle();
    const i3 = await info();
    check("Turn Z 90 on the Bar: it turns round its own middle (10, 60, 40) - now x -10..110, y 20..40; the Box does not move",
      JSON.stringify(i3.parts.Bar.piv) === "[10,60,40]" && JSON.stringify(i3.parts.Bar.box) === "[[-10,20,-20],[110,40,60]]" && JSON.stringify(i3.parts.Box.box) === "[[0,0,0],[100,60,40]]", i3);
    await p.screenshot({ path: "/tmp/ie3131.png" });
    // ⊕ Intersect with the TURNED tool (not kept): OpenCascade moves + turns it the same way the screen shows it
    const ok4 = await ev(async () => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.smart && l.smart.scene3d), X = L.smart.scene3d;
      return E.body.combineBodies(L, X.bodies.find((x) => x.name === "Box").id, [X.bodies.find((x) => x.name === "Bar").id], "intersect", false); });
    await idle();
    const i4 = await info();
    check("⊕ Combine Intersect with the turned Bar (not kept): one body left, exactly the crossing 100 x 20 x 40 = 80000 (the turn and the move right in OpenCascade)",
      ok4 && i4.bodies.join() === "Box" && i4.parts.Box.vol === 80000 && JSON.stringify(i4.parts.Box.box) === "[[0,20,0],[100,40,40]]", i4);
    // take it out again: the Bar back where it was, turned as it was
    await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.smart && l.smart.scene3d); E.body.editFeature(L, E.body.active(L).features[1]); });
    await p.waitForSelector("#cbEX", { timeout: 5000 });
    await ev(() => { document.getElementById("cbEX").checked = true; }); await okBtn("OK"); await idle();
    const i5 = await info();
    check("✎ the Combine ▸ Take it out again: the Box whole (240000) and the Bar back as a body of its own, exactly where it was (x -10..110, y 20..40, z -20..60)",
      i5.bodies.join() === "Box,Bar" && i5.parts.Box.vol === 240000 && JSON.stringify(i5.parts.Bar.box) === "[[-10,20,-20],[110,40,60]]" && i5.parts.Bar.vol === 192000, i5);
    // ⟳ Turn drag: the front view, drag right 180 px = 90° round the screen's up axis; one undo step
    await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.smart && l.smart.scene3d); return E.body.setView(window.PCBody.VIEWS.front, L); }); await idle();
    const u6 = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.smart && l.smart.scene3d), X = L.smart.scene3d; E.body.pickBody(L, X.bodies.find((x) => x.name === "Box").id, true); E.setTool("move"); E.body.turnMode(true); return E.S.undo.length; });
    const st = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, L = S.layers.find((l) => l.smart && l.smart.scene3d), o = E.body.originOnCanvas(L, L.smart.scene3d.bodies[0]), r = E.stage.getBoundingClientRect(); return [r.left + S.panX + (o[0] + 50) * S.zoom, r.top + S.panY + (o[1] - 30) * S.zoom]; });
    await p.mouse.move(st[0], st[1]); await p.mouse.down(); for (let i = 1; i <= 9; i++) { await p.mouse.move(st[0] + i * 20, st[1]); await p.waitForTimeout(40); } await p.mouse.up();
    await idle();
    const i6 = await info();
    check("⟳ Turn: dragging the Box 180 px right turns it 90° round the screen's up axis (front view = Y 90) round its middle (50, 30, 20); one undo step",
      JSON.stringify(i6.parts.Box.rot) === "[0,90,0]" && JSON.stringify(i6.parts.Box.piv) === "[50,30,20]" && JSON.stringify(i6.parts.Box.box) === "[[30,0,-30],[70,60,70]]" && i6.u === u6 + 1, { i6, u6 });
    await ev(() => { const E = window.imageEditorInstance.E; E.body.turnMode(false); E.ui.run("edit.undo"); }); await idle();
    const i7 = await info();
    check("...undo: not turned", JSON.stringify(i7.parts.Box.rot || [0, 0, 0]) === "[0,0,0]" && JSON.stringify(i7.parts.Box.box) === "[[0,0,0],[100,60,40]]", i7);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the test ran", false, String(e.stack || e).slice(0, 600)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
