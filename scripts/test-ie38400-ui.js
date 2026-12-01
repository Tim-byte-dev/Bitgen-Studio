#!/usr/bin/env node
/* bitGen Studio 3.84.0 against the RUNNING app (+ a real browser): a text put on a Pen path (a real click); its path shown,
 * and in 3D drawn as the text sees it (seen), the Pen's flat line left out; the path's 👁 off hides it; with the Move tool a
 * REAL drag on a node moves it (one undo step), a REAL Alt+click on the path adds a node, a REAL click on the view cube's
 * face turns the text to that view, a REAL double-click on the path = 🧊 Orbit. Screenshot /tmp/p384.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.path3dPress, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, D = E.D, S = E.S, Q = window.PCPath;
      E.openDoc(600, 400, "t.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 400); });
      const L = E.makeLayer("Title", 600, 400, "text"); L.text = Object.assign({}, D.TEXT_DEFAULT, { str: "AROUND THE WORLD", font: "DejaVu Sans", x: 60, y: 60, size: 30, color: "#000000", align: "left" }); D.rasterize(L); E.addLayer(L, "text", false);
      E.pen.once("test path", () => { S.paths.push({ id: 77, name: "Path 1", path: { subs: [{ closed: false, op: "add", pts: [Q.anchor(100, 260), Q.anchor(300, 200), Q.anchor(500, 260)] }] } }); });
      E.setActive(S.layers.indexOf(L)); E.ui.run("layer.addtexttopath");
    });
    await p.waitForTimeout(150);
    const T = async (x, y) => { const v = await ev(() => { const s = window.imageEditorInstance.state; return { z: s.zoom, x: s.panX, y: s.panY }; }); const r = await p.locator("#ieStage").boundingBox(); return [r.x + v.x + x * v.z, r.y + v.y + y * v.z]; };
    const a0 = await T(300, 200); await p.mouse.click(a0[0], a0[1]); await p.waitForTimeout(200);
    await ev(() => window.imageEditorInstance.E.setTool("move"));
    const s1 = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.name === "Title"); return { on: !!(L.text.path && L.text.path.src), shown: E.path3d.shown().includes(L.id), n: (E.path3d.seenOf(L) || { pts: [] }).pts.length }; });
    check("a text put on the path (a real click): its path is shown with it", s1.on && s1.shown && s1.n > 10, s1);
    await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.name === "Title"); E.path3d.set(L, { on: true, shape: "tilt", turn: 35, tilt: 45 }); });
    await p.waitForTimeout(150);
    const s2 = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.name === "Title"), sv = E.path3d.seenOf(L), pts = L.text.path.pts.map((q) => [L.text.x + q[0], L.text.y + q[1]]); const d = Math.hypot(sv.pts[0].x - pts[0][0], sv.pts[0].y - pts[0][1]); return { d, conf: E.path3d.conformed({ k: "saved", id: 77 }), cube: E.path3d.cubeOf(L).length }; });
    check("3D on: the path is drawn where the text sees it (moved off its flat place), the Pen's flat line left out, the view cube up", s2.d > 5 && s2.conf && s2.cube === 6, s2);
    await ev(() => window.imageEditorInstance.E.pathVis.set({ k: "saved", id: 77 }, true));
    check("the path's 👁 off (Paths tab) = the path not shown", await ev(() => window.imageEditorInstance.E.path3d.shown().length === 0));
    await ev(() => window.imageEditorInstance.E.pathVis.set({ k: "saved", id: 77 }, false));
    await p.screenshot({ path: "/tmp/p384.png" });
    // a node drag (real) on the canvas, in 3D
    const h = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.name === "Title"), hs = window.PCPath3D.handles(L.text, window.PCText.polyOf(L.text)); return { x: hs[1].x, y: hs[1].y, p0: L.text.path.pts[1].slice(), n: L.text.path.pts.length, undo: E.S.undo.length }; });
    const ha = await T(h.x, h.y), hb = await T(h.x + 30, h.y + 25);
    await p.mouse.move(ha[0], ha[1]); await p.mouse.down(); await p.mouse.move(hb[0], hb[1], { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(200);
    const s3 = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.name === "Title"); return { p1: L.text.path.pts[1], undo: E.S.undo.length, onp: !!L.text.path.d3 && L.text.path.d3.on }; });
    check("a real drag on a node moves it (in 3D - in the plane you see), one undo step", Math.hypot(s3.p1[0] - h.p0[0], s3.p1[1] - h.p0[1]) > 15 && s3.undo === h.undo + 1 && s3.onp, { s3, h });
    // Alt+click on the path between nodes = a node added
    const mid = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.name === "Title"), sv = E.path3d.seenOf(L); const q = sv.pts[Math.floor(sv.pts.length * 0.25)]; return [q.x, q.y]; });
    const ma = await T(mid[0], mid[1]); await p.keyboard.down("Alt"); await p.mouse.click(ma[0], ma[1]); await p.keyboard.up("Alt"); await p.waitForTimeout(200);
    check("a real Alt+click on the path adds a node (in 3D)", await ev((n) => window.imageEditorInstance.E.S.layers.find((l) => l.name === "Title").text.path.pts.length === n + 1, h.n));
    // the cube: a real click on a facing face
    const face = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.name === "Title"), f = E.path3d.cubeOf(L).filter((x) => x.facing).sort((a, b) => b.depth - a.depth)[0]; const c = f.pts.reduce((s, q) => [s[0] + q[0] / 4, s[1] + q[1] / 4], [0, 0]); return { id: f.id, c }; });
    const fa = await T(face.c[0], face.c[1]); await p.mouse.click(fa[0], fa[1]); await p.waitForTimeout(200);
    const s5 = await ev(() => { const d = window.imageEditorInstance.E.S.layers.find((l) => l.name === "Title").text.path.d3; return { turn: d.turn, tilt: d.tilt }; });
    const want = { front: [0, 0], back: [180, 0], left: [90, 0], right: [-90, 0], top: [0, -90], bottom: [0, 90] }[face.id];
    check("a real click on the view cube's " + face.id + " face turns the text to that view", s5.turn === want[0] && s5.tilt === want[1], { s5, face: face.id });
    // a double-click on the path = Orbit
    await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.name === "Title"); E.path3d.set(L, { turn: 35, tilt: 45 }); });
    const dq = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.name === "Title"), sv = E.path3d.seenOf(L); const q = sv.pts[Math.floor(sv.pts.length * 0.6)]; return [q.x, q.y]; });
    const da = await T(dq[0], dq[1]); await p.mouse.dblclick(da[0], da[1]); await p.waitForTimeout(250);
    const s6 = await ev(() => ({ ed: window.imageEditorInstance.E.path3d.editing(), tool: window.imageEditorInstance.E.S.tool }));
    check("a real double-click on the 3D path goes into 🧊 Orbit", s6.ed && s6.tool === "path3d", s6);
    await p.keyboard.press("Escape"); await p.waitForTimeout(150);
    check("Esc leaves the orbit; the text is shown again", await ev(() => { const E = window.imageEditorInstance.E; return !E.path3d.editing() && E.S.layers.find((l) => l.name === "Title").visible !== false; }));
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
