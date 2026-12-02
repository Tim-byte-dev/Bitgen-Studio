#!/usr/bin/env node
/* bitGen Studio 3.129.0 against the RUNNING app (+ a real browser, OpenCascade in the page): a vector shape with a hole
 * extruded with a fillet through the 🧊 Extrude Shape dialog; a half outline revolved round its left edge; the 3D layer's
 * background is see-through (the layer under it shows), the CAD bar keeps out; editing the shape rebuilds the body.
 * Screenshot /tmp/bs3129.png */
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
  const idle = () => p.waitForFunction(() => { const E = window.imageEditorInstance.E; return !E.body.busy(); }, null, { timeout: 120000 });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.bodyShape && window.imageEditorInstance.E.body, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D, Q = window.PCPath;
      if (window.Body3D.setEngine) window.Body3D.setEngine("occ");
      E.openDoc(600, 400, "bs3129.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 400); });
      E.structOp("layers", () => {
        const sky = E.makeLayer("Sky", S.w, S.h); const g = sky.canvas.getContext("2d"); g.fillStyle = "#3060d0"; g.fillRect(0, 0, S.w, S.h); S.layers.push(sky);
        const ring = E.makeLayer("Ring", S.w, S.h, "shape");
        const path = { subs: [Q.fromShape({ kind: "rect", x: 100, y: 120, w: 200, h: 100 }).subs[0], Q.fromShape({ kind: "ellipse", x: 170, y: 140, w: 60, h: 60 }).subs[0]] };
        ring.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "path", path, fill: "#e08020", fillOn: true, strokeOn: false }); Q.syncShape(ring.shape); D.rasterize(ring); S.layers.push(ring);
      });
      E.setActive(E.S.layers.findIndex((l) => l.name === "Ring"));
      E.ui.run("solid.shapeextrude");
    });
    await p.waitForSelector("#bsD", { timeout: 10000 });
    await ev(() => { const q = (id) => document.getElementById(id); q("bsD").value = "30"; q("bsEdge").value = "fillet"; q("bsR").value = "3"; q("bsWhich").value = "top";
      const ok = [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "🧊 Extrude"); ok.click(); });
    await p.waitForFunction(() => window.imageEditorInstance.E.S.layers.some((l) => l.smart && l.smart.scene3d), null, { timeout: 120000 }); await idle();
    const r1 = await ev(async () => {
      const E = window.imageEditorInstance.E, S = E.S, L = S.layers.find((l) => l.smart && l.smart.scene3d), m = await E.body.ensureMesh(L), I = window.Body3D.meshInfo(m);
      return { name: L.name, feats: E.body.active(L).features.map((f) => [f.type, !!f.fromShape, f.edges || f.dist || f.radius]), color: E.body.active(L).look.color, vol: I.volume,
        shapeHidden: S.layers.find((l) => l.name === "Ring").visible === false, cad: E.cadBar && E.cadBar.ui ? E.cadBar.ui.tab() : null };
    });
    const want = (20000 - Math.PI * 900) * 30;
    check("🧊 Extrude Shape on a rectangle with a round hole, depth 30, top edges filleted 3: a 3D layer '🧊 Ring' (3.130.0: a group of bodies) holding the body (Extrude1 from the shape + Fillet), coloured like the shape, the shape hidden",
      r1.name === "🧊 Ring" && JSON.stringify(r1.feats) === '[["extrude",true,"30"],["fillet",false,"top"]]' && r1.color === "#e08020" && r1.shapeHidden, r1);
    check("...its volume = the outline with the hole x 30, a little less for the fillet (within 3 %)", r1.vol < want && r1.vol > want * 0.97, { vol: r1.vol, want });
    check("...the CAD bar did not switch to its Solid tab", r1.cad !== "solid", r1.cad);
    const px = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, L = S.layers.find((l) => l.smart && l.smart.scene3d); E.renderLayers(); const g = E.cv.getContext("2d");
      const at = (x, y) => Array.from(g.getImageData(x, y, 1, 1).data); const own = L.canvas.getContext("2d"); let bb = null; { const W = L.canvas.width, H = L.canvas.height, d = own.getImageData(0, 0, W, H).data; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 200) bb = bb ? [Math.min(bb[0], x), Math.min(bb[1], y), Math.max(bb[2], x), Math.max(bb[3], y)] : [x, y, x, y];
        // through the hole: along the body's middle row, solid -> see-through -> solid
        const y = Math.round((bb[1] + bb[3]) / 2) + 10, row = own.getImageData(bb[0], y, bb[2] - bb[0] + 1, 1).data; let runs = "", last = ""; for (let i = 3; i < row.length; i += 4) { const c = row[i] > 200 ? "s" : row[i] < 10 ? "o" : ""; if (c && c !== last) { runs += c; last = c; } }
        return { corner: Array.from(own.getImageData(2, 2, 1, 1).data), runs, body: at(115, 205), out: at(40, 40) }; } });
    await p.screenshot({ path: "/tmp/bs3129.png" });
    check("the 3D layer's background is see-through: the Sky layer under it shows round the body, the hole is open (solid → see-through → solid across the body), the body orange",
      px.corner[3] === 0 && px.out[2] > 180 && px.out[0] < 80 && /sos/.test(px.runs) && px.body[0] > 120 && px.body[2] < 120, px);
    // the shape edited: the body is built again
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S, R = S.layers.find((l) => l.name === "Ring"); E.setLayer(R, "wider", () => { R.shape.path.subs[0].pts.forEach((a) => { if (a.x > 250) { a.x += 100; a.ix += 100; a.ox += 100; } }); window.PCPath.syncShape(R.shape); E.D.rasterize(R); }); E.refresh(); });
    await p.waitForTimeout(800); await idle(); await p.waitForTimeout(500); await idle();
    const v2 = await ev(async () => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.smart && l.smart.scene3d); return window.Body3D.meshInfo(await E.body.ensureMesh(L)).volume; });
    check("the shape made 100 px wider: the body built again from it (about 30 x 100 x 100 more)", v2 > r1.vol + 280000 && v2 < r1.vol + 310000, { before: r1.vol, after: v2 });
    // revolve: half a cylinder's outline round its left edge
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D, Q = window.PCPath;
      E.structOp("layers", () => { const H = E.makeLayer("Half", S.w, S.h, "shape"); H.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 420, y: 100, w: 40, h: 100, fill: "#20a040", fillOn: true }); D.rasterize(H); S.layers.push(H); });
      E.setActive(E.S.layers.findIndex((l) => l.name === "Half")); E.ui.run("solid.extrude");          // Extrude… / Revolve… with a shape picked open the shape dialog too
    });
    await p.waitForSelector("#bsD", { timeout: 10000 });
    await ev(() => { const c = [...document.querySelectorAll("button")].find((x) => /^cancel$/i.test(x.textContent.trim())); if (c) c.click(); });
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((l) => l.name === "Half")); E.ui.run("solid.shaperevolve"); });
    await p.waitForSelector("#bsAx", { timeout: 10000 });
    await ev(() => { document.getElementById("bsEdge").value = "none"; document.getElementById("bsOp").value = "new"; document.getElementById("bsIn").value = "new"; [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "🧊 Revolve").click(); });
    await p.waitForFunction(() => window.imageEditorInstance.E.S.layers.some((l) => l.name === "🧊 Half"), null, { timeout: 120000 }); await idle();
    const rv = await ev(async () => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.name === "🧊 Half"); return window.Body3D.meshInfo(await E.body.ensureMesh(L)).volume; });
    const cyl = Math.PI * 40 * 40 * 100;
    check("Extrude… with a shape picked opens the shape dialog; 🧊 Revolve Shape of a 40 x 100 rectangle round its left edge = a cylinder r 40, h 100 (within 2 %)", Math.abs(rv - cyl) / cyl < 0.02, { rv, cyl });
    const ed = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.name === "🧊 Half"); E.body.editFeature(L, E.body.active(L).features[0]); return !!document.getElementById("bsAx") && document.getElementById("bsAx").value; });
    check("editing that Revolve from the 🧊 Body tab opens the shape's dialog (round the left edge)", ed === "left", ed);
    await ev(() => { const c = [...document.querySelectorAll("button")].find((x) => /^cancel$/i.test(x.textContent.trim())); if (c) c.click(); });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the test ran", false, String(e.stack || e).slice(0, 600)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
