#!/usr/bin/env node
/* bitGen Studio 3.146.0 against the RUNNING app (+ a real browser, OpenCascade in the page): the image editor's 3D bar -
 * an INTERACTIVE FILLET (Fusion's): pick edges ▸ ◜ Fillet edge(s) = only those edges rounded, its handle on the edge dragged
 * with the body built live; ◺ Chamfer of two Shift-picked edges; T TEXT ON A FACE: the text's outlines as a shape on the
 * picked face, ⬆ Extrude = raised letters, ◜ Fillet = letters with rounded tops. Tim: "allow text on a selected face, convert
 * the text to a shape and allow extrude, fillet/chamfer. allow interactive fillet like fusion 360". Screenshots /tmp/ie3146.png (the fillet handle) /tmp/ie3146t.png (raised text) */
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
  const setSel = (id, v) => ev(([id, v]) => { const s = document.getElementById(id); s.value = v; s.dispatchEvent(new Event("change")); }, [id, v]);
  const scr = (c) => ev((c) => { const E = window.imageEditorInstance.E, r = E.stage.getBoundingClientRect(); return [r.left + E.S.panX + c[0] * E.S.zoom, r.top + E.S.panY + c[1] * E.S.zoom]; }, c);
  const at3 = async (q) => scr(await ev((q) => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.smart && l.smart.scene3d), b = E.body.active(L); return E.body.pointOnCanvas(L, window.PCBody.itemXf(b)(q[0], q[1], q[2])); }, q));
  const vol = () => ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.smart && l.smart.scene3d), m = E.body.meshOf(L, E.body.active(L)); return m ? Math.round(m.volume) : null; });
  const last = () => ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.smart && l.smart.scene3d), ac = E.body.active(L), f = ac.features[ac.features.length - 1]; return { name: f.name, type: f.type, edges: f.edges, refs: f.refs, radius: f.radius, dist: f.dist, n: ac.features.length, tool: f.tool ? f.tool.features.map((g) => g.type + (g.edges ? ":" + g.edges : "")) : null }; });
  const click = async (q, mods) => { const s = await at3(q); for (const m of mods || []) await p.keyboard.down(m); await p.mouse.click(s[0], s[1]); for (const m of (mods || []).slice().reverse()) await p.keyboard.up(m); await p.waitForTimeout(300); return s; };
  const pick3d = () => ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((l) => l.smart && l.smart.scene3d)); E.setTool("move"); E.refresh(); });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.bar3d && window.imageEditorInstance.E.bar3d.filletPick, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); localStorage.removeItem("h3.ie.bar3d.pick"); localStorage.removeItem("h3.ie.bar3d.into"); localStorage.removeItem("h3.ie.bar3d.text"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      if (window.Body3D.setEngine) window.Body3D.setEngine("occ");
      if (E.smartGuides && E.smartGuides.opt) E.smartGuides.opt.on = false;
      E.openDoc(800, 500, "ie3146.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500); });
      E.structOp("layers", () => { const L = E.makeLayer("Plate", S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { fillOn: true, strokeOn: false }, { kind: "rect", x: 250, y: 200, w: 100, h: 60, fill: "#c04040" }); D.rasterize(L); S.layers.push(L); });
      E.setActive(1); E.setTool("move"); E.refresh();
    });
    await p.waitForTimeout(300);
    await ev(() => document.getElementById("pc3dExtrude").click());
    await p.waitForFunction(() => window.imageEditorInstance.E.S.layers.some((l) => l.smart && l.smart.scene3d), null, { timeout: 120000 }); await idle();
    const v0 = await vol();

    /* ---- interactive fillet: one edge, its handle dragged live */
    await setSel("pc3dPickMode", "edge"); await click([50, 0, 40]);
    await ev(() => document.getElementById("pc3dFilletPick").click()); await idle();
    const f1 = await last(), v5 = await vol(), w5 = 240000 - (1 - Math.PI / 4) * 25 * 100;
    const Z = await ev(() => { const Z = window.imageEditorInstance.E.bar3d.size(); return Z && { v: Z.v, k: Z.k }; });
    check("Pick Edge (the top front) ▸ ◜ Fillet edge: Fillet1 of just that edge (edges 'picked', its two faces' normals kept); r 5 = " + Math.round(w5) + " (within 0.2 %); a Radius handle on it",
      f1.type === "fillet" && f1.edges === "picked" && f1.refs.length === 1 && f1.refs[0].n1 && f1.refs[0].n2 && f1.radius === "5" && Math.abs(v5 - w5) / w5 < 0.002 && Z && Z.v === 5 && Z.k === "radius", { f1, v5, Z });
    const h5 = await scr(await ev(() => window.imageEditorInstance.E.bar3d.size().at(5))), h10 = await scr(await ev(() => window.imageEditorInstance.E.bar3d.size().at(10)));
    await p.mouse.move(h5[0], h5[1]); await p.mouse.down();
    for (let k = 1; k <= 8; k++) { await p.mouse.move(h5[0] + ((h10[0] - h5[0]) * k) / 8, h5[1] + ((h10[1] - h5[1]) * k) / 8); await p.waitForTimeout(40); }
    await p.waitForTimeout(400); await p.waitForFunction(() => !window.imageEditorInstance.E.body.busy(), null, { timeout: 60000 });
    const live = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(); return E.body.live(L); }); await p.screenshot({ path: "/tmp/ie3146.png" });
    await p.mouse.up(); await idle();
    const f2 = await last(), v10 = await vol(), w10 = 240000 - (1 - Math.PI / 4) * 100 * 100;
    check("its handle dragged out to where r 10 lies: the body built LIVE while dragging; let go = Radius 10 (" + Math.round(w10) + " within 0.2 %), still that one edge", live === true && f2.radius === "10" && f2.edges === "picked" && Math.abs(v10 - w10) / w10 < 0.002, { live, f2, v10 });
    await ev(() => window.imageEditorInstance.E.undo()); await idle(); await ev(() => window.imageEditorInstance.E.undo()); await idle();

    /* ---- chamfer two Shift-picked edges */
    await pick3d(); await setSel("pc3dPickMode", "edge"); await click([50, 0, 40]); await click([100, 30, 40], ["Shift"]);
    await ev(() => document.getElementById("pc3dChamferPick").click()); await idle();
    const c1 = await last(), vc = await vol();
    check("Shift-picked a second edge ▸ ◺ Chamfer edges: Chamfer1 of the 2 picked edges, 5 each (−2 × ½ · 25 × its length: 240000 − 1250 − 750 + the corner ≈ " + (240000 - 1250 - 750) + ")", c1.type === "chamfer" && c1.edges === "picked" && c1.refs.length === 2 && Math.abs(vc - (240000 - 1250 - 750)) < 60 && v0 === 240000, { c1, vc });
    await ev(() => window.imageEditorInstance.E.undo()); await idle();

    /* ---- text on the top face */
    await pick3d(); await setSel("pc3dPickMode", "face"); await click([50, 30, 40]);
    await ev(() => document.getElementById("pc3dTextFace").click()); await p.waitForTimeout(300);
    await ev(() => { document.getElementById("b3tStr").value = "AB"; document.getElementById("b3tFont").value = "Open Sans"; document.getElementById("b3tBold").checked = true; });
    await ev(() => [...document.querySelectorAll("button")].find((x) => x.textContent === "T Place the text").click());
    await p.waitForFunction(() => window.imageEditorInstance.E.S.layers.some((l) => /^T AB/.test(l.name) && (l.type === "text" || (l.shape && l.shape.fromText))), null, { timeout: 30000 }); await idle();
    const tl = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), sk = E.bodyShape.sketchOf(L); return { name: L.name, type: L.type, prof: sk ? sk.shapeProfiles.length : 0, holes: sk ? sk.shapeProfiles.reduce((a, q) => a + q.holes.length, 0) : 0, onFace: E.bar3d.onFace(), bar: document.getElementById("pc3dBar").innerText }; });
    check("Pick Face (the top) ▸ T Text on face… 'AB' (Open Sans, bold): the view looks at the face and the letters' outlines become a shape layer on it ('T AB' - 2 letters, the holes in A and B kept), picked, the bar says it goes on the face",
      (tl.type === "text" || tl.type === "shape") && /^T AB/.test(tl.name) && tl.prof === 2 && tl.holes >= 3 && tl.onFace === true && /on a face of/.test(tl.bar), tl);
    await ev(() => document.getElementById("pc3dExtrude").click()); await idle();
    const t1 = await last(), vt = await vol();
    check("⬆ Extrude: raised letters ON the face - one combine feature (Join) of the text's extrude, the body bigger, the text shape hidden", /on face/.test(t1.name) && t1.type === "combine" && t1.tool && t1.tool[0] === "extrude" && vt > 240000, { t1, vt });
    await ev(() => window.imageEditorInstance.E.undo()); await idle();
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((l) => /^T AB/.test(l.name))); E.refresh(); }); await p.waitForTimeout(300);
    await ev(() => document.getElementById("pc3dFillet").click()); await idle();
    const t2 = await last(), vf = await vol();
    check("…◜ Fillet instead: the letters extruded with their TOP edges rounded (a size for text, not 4), on the face; less than the plain raised letters", t2.type === "combine" && JSON.stringify(t2.tool) === '["extrude","fillet:top"]' && vf > 240000 && vf < vt, { t2, vf, vt });
    await ev(() => window.imageEditorInstance.E.body.setView({ yaw: -35, pitch: 25, roll: 0 }, window.imageEditorInstance.E.S.layers.find((l) => l.smart && l.smart.scene3d))); await idle(); await p.screenshot({ path: "/tmp/ie3146t.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the run threw - " + (e.stack || e.message)); try { await p.screenshot({ path: "/tmp/ie3146.png" }); } catch (x) { /* fine */ } }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
