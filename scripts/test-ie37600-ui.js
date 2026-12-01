#!/usr/bin/env node
/* bitGen Studio 3.76.0 against the RUNNING app (+ a real browser): the 🧊 3D path in ↝ On the path - a red square put on a
 * Pen arch (↝ Add Layer to Path, 5 copies To path) turned 3D from the path's properties: tilted copies squash and the far
 * ones shrink (one undo step; the Pattern dialog keeps it); the orbit view works on the layer (its nodes = the path's,
 * a drag = depth, 📷 Use this view, Esc); a text on a curve shows the section inside On the path, a text round a circle on
 * its own. */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.onPath && window.imageEditorInstance.E.path3d && window.imageEditorInstance.E.path3d.section, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E; E.openDoc(800, 500, "arch.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500); });
      const S = E.S;
      S.paths = [{ id: 902, name: "Arch", path: { subs: [{ closed: false, op: "add", pts: [
        { x: 100, y: 400, ix: 100, iy: 400, ox: 100, oy: 220, smooth: true }, { x: 400, y: 150, ix: 230, iy: 150, ox: 570, oy: 150, smooth: true }, { x: 700, y: 400, ix: 700, iy: 220, ox: 700, oy: 400 }] }] } }];
      const L = E.makeLayer("Square", S.w, S.h), g = L.canvas.getContext("2d"); g.fillStyle = "#ff0000"; g.fillRect(380, 30, 40, 40); E.addLayer(L, "pixel", false);
      const ref = { k: "saved", id: 902 }, c = { ref, name: "Path: Arch", polys: E.repeat.polysOf(E.repeat.pathOf(ref)) };
      E.onPath.attach(L, c, 400, 150, "layer");
      const P = E.layer(); const o2 = Object.assign({}, P.repeat.o, { count: 5, start: 0, end: 100 }); E.repeat.make(S.layers.find((l) => l.id === P.repeat.src), P.repeat.path, o2, P);
      E.ui.showTab && E.ui.showTab("pcProps"); E.ui.props();
    });
    await p.waitForTimeout(200);
    const red = () => ev(() => { const L = window.imageEditorInstance.E.layer(), d = L.canvas.getContext("2d").getImageData(0, 0, 800, 500).data; let n = 0, y0 = 500, y1 = 0; for (let y = 0; y < 500; y++) for (let x = 0; x < 800; x++) { const i = (y * 800 + x) * 4; if (d[i + 3] > 128 && d[i] > 200) { n++; y0 = Math.min(y0, y); y1 = Math.max(y1, y); } } return { n, y0, y1 }; });
    const f0 = await red();
    const sec = await ev(() => { const s = document.getElementById("pp3dPath"); return { inside: !!(s && s.closest("#ppOnPath")), name: document.querySelector("#ppOnPath b") && document.querySelector("#ppOnPath b").textContent, stand: s && /Copies stand up/.test(s.textContent) }; });
    check("a layer on a path: ↝ On the path holds the 🧊 3D path section (Copies stand up, not Letters)", sec.inside && /On the path/.test(sec.name) && sec.stand, sec);
    const u0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await ev(() => { const c = document.getElementById("pp3On"); c.checked = true; c.dispatchEvent(new Event("change")); }); await p.waitForTimeout(250);
    const s1 = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(); return { d3: L.repeat.o.d3, undo: E.S.undo.length, name: L.name }; }), f1 = await red();
    check("☐ 3D on: the pattern drawn in 3D (tilted 60° - the copies squash: less red, the arch flattened), one undo step, its settings kept with the pattern",
      s1.d3 && s1.d3.on === true && s1.undo === u0 + 1 && f1.n < f0.n * 0.8 && f1.n > 200 && (f1.y1 - f1.y0) < (f0.y1 - f0.y0), { s1, f0, f1 });
    await ev(() => window.imageEditorInstance.E.undo()); await p.waitForTimeout(150);
    const f2 = await red(), s2 = await ev(() => window.imageEditorInstance.E.layer().repeat.o.d3);
    await ev(() => window.imageEditorInstance.E.redo()); await p.waitForTimeout(150);
    check("undo: flat again (the same red as before); redo: 3D", Math.abs(f2.n - f0.n) < 30 && !(s2 && s2.on) && (await ev(() => window.imageEditorInstance.E.layer().repeat.o.d3.on)) === true, { f2, s2 });
    await ev(() => { const c = document.getElementById("ppOpN"); c.value = "7"; c.dispatchEvent(new Event("change")); }); await p.waitForTimeout(200);
    const s3 = await ev(() => { const L = window.imageEditorInstance.E.layer(); return { count: L.repeat.o.count, on: L.repeat.o.d3 && L.repeat.o.d3.on }; });
    check("changing Number in On the path keeps the 3D (7 copies, still 3D)", s3.count === 7 && s3.on === true, s3);
    await ev(() => window.imageEditorInstance.E.ui.run("path3d.orbit")); await p.waitForTimeout(200);
    const o0 = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(); return { tool: E.S.tool, vis: L.visible !== false, h: E.path3d.handles(L) }; });
    check("🧊 Orbit on the layer: the tool on, the layer drawn by the view, 3 handles = the Pen path's own nodes", o0.tool === "path3d" && !o0.vis && o0.h.length === 3, o0);
    const T = async (x, y) => { const v = await ev(() => { const s = window.imageEditorInstance.state; return { z: s.zoom, x: s.panX, y: s.panY }; }); const r = await p.locator("#ieStage").boundingBox(); return [r.x + v.x + x * v.z, r.y + v.y + y * v.z]; };
    const h1 = o0.h[1], a = await T(h1.x, h1.y), c2 = await T(h1.x, h1.y - 80), u1 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await p.mouse.move(a[0], a[1]); await p.mouse.down(); await p.mouse.move(c2[0], c2[1], { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(200);
    const s4 = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(); return { z: L.repeat.o.d3.z, undo: E.S.undo.length, vis: L.visible !== false, pts: E.S.paths[0].path.subs[0].pts[1] }; });
    const f4 = await red();
    await ev(() => window.imageEditorInstance.E.undo()); await p.waitForTimeout(200);
    const s4u = await ev(() => window.imageEditorInstance.E.layer().repeat.o.d3.z), f4u = await red();
    await ev(() => window.imageEditorInstance.E.redo()); await p.waitForTimeout(200);
    const f4r = await red();
    check("...undo: the depth gone AND the pixels back (the layer as before the drag); redo: both again", !(+s4u[1]) && Math.abs(f4u.n - f4.n) > 50 && Math.abs(f4r.n - f4.n) < 30, { s4u, f4: f4.n, f4u: f4u.n, f4r: f4r.n });
    check("dragging the middle node up 80 px: its depth +120 (the path itself not moved), one undo step, the layer still drawn by the view", s4.z[1] > 100 && s4.z[1] < 140 && s4.undo === u1 + 1 && !s4.vis && s4.pts.x === 400 && s4.pts.y === 150, s4);
    await ev(() => { window.imageEditorInstance.E.path3d.setView({ turn: 30, tilt: 20 }); document.getElementById("p3Use").click(); }); await p.waitForTimeout(200);
    const s5 = await ev(() => { const L = window.imageEditorInstance.E.layer(); return L.repeat.o.d3; });
    check("📷 Use this view turns the pattern to it (Turn 30, Tilt 20)", s5.turn === 30 && s5.tilt === 20, s5);
    await p.screenshot({ path: "/tmp/ie37600.png" });
    await p.locator("#ieStage").focus(); await p.keyboard.press("Escape"); await p.waitForTimeout(150);
    check("Esc: done, the layer drawn by itself again", await ev(() => { const E = window.imageEditorInstance.E; return E.S.tool !== "path3d" && E.layer().visible !== false; }));
    const txt = await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      const mk = (name, path) => { const L = E.makeLayer(name, S.w, S.h, "text"); L.text = Object.assign({}, D.TEXT_DEFAULT, { str: "ROUND", font: "DejaVu Sans", x: 400, y: 250, size: 30, color: "#000000", align: "left", path }); D.rasterize(L); E.addLayer(L, "text", false); E.ui.props(); const s = document.getElementById("pp3dPath"); return { has: !!s, inside: !!(s && s.closest("#ppOnPath")) }; };
      return { curve: mk("Curve text", { kind: "curve", pts: [[0, 0], [200, -50], [300, 0]], offset: 0 }), circle: mk("Circle text", { kind: "circle", r: 120, start: 0 }) };
    });
    check("a text on a curve: the section inside ↝ On the path; a text round a circle: on its own", txt.curve.has && txt.curve.inside && txt.circle.has && !txt.circle.inside, txt);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
