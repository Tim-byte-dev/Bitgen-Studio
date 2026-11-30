#!/usr/bin/env node
/* bitGen Studio 3.69.0 against the RUNNING app (+ a real browser with WebGL): ROTATE OBJECT (pcrotobj.js).
 * A blue object with a yellow left half on its own layer. Layer ▸ 🔄 Rotate Object…: the original hidden, the object drawn
 * by three.js - at the front view (no perspective, no shade) the same pixels as the original; a real mouse drag turns it
 * (narrower); Shift+drag rolls it; the bar's Turn; ✔ Apply (Enter) = a new layer "<name> (rotated)", the original
 * hidden, one undo step; Rotate Object on the rotated layer reopens from the original at its angles; Esc cancels; undo.
 * 🧊 3D model: a test .glb (scripts/make_testglb.py - a box, red front) in models3d/: front view = red, turned 180° =
 * no red (its grey back), 90° = a thin side. Screenshots: /tmp/ie36900-*.png */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const { execSync, execFileSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const MODEL = "rotobj_test_" + process.pid + ".glb";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "rotobj-")), glb = path.join(tmp, "box.glb");
  execFileSync("python3", [path.join(__dirname, "make_testglb.py"), glb]);
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    const up = await (await fetch(URL_ + "api/tlcanvas/model?name=" + MODEL, { method: "POST", body: fs.readFileSync(glb) })).json();
    check("the test model is in models3d/", !!up.ok, up);
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.rotobj, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(600, 400, "rot.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 400); });
      const S = E.S, L = E.makeLayer("Obj", S.w, S.h), g = L.canvas.getContext("2d"); g.fillStyle = "#2050d0"; g.fillRect(200, 120, 200, 160); g.fillStyle = "#f0d020"; g.fillRect(200, 120, 100, 160); E.addLayer(L, "pixel", false); });
    await p.waitForTimeout(250);
    const T = async (x, y) => { const v = await ev(() => { const s = window.imageEditorInstance.state; return { z: s.zoom, x: s.panX, y: s.panY }; }); const r = await p.locator("#ieStage").boundingBox(); return [r.x + v.x + x * v.z, r.y + v.y + y * v.z]; };
    const drag = async (x0, y0, x1, y1, mods) => { const a = await T(x0, y0), c = await T(x1, y1); for (const m of mods || []) await p.keyboard.down(m); await p.mouse.move(a[0], a[1]); await p.mouse.down(); await p.mouse.move(c[0], c[1], { steps: 8 }); await p.mouse.up(); for (const m of mods || []) await p.keyboard.up(m); };
    const settle = async () => { await p.waitForTimeout(150); await ev(() => window.imageEditorInstance.E.rotobj.draw()); await p.waitForTimeout(80); };
    // the session's picture in document px: ink box, blue / yellow / red counts, and the diff against the original
    const look = () => ev(() => { const E = window.imageEditorInstance.E, R = E.rotobj.state(); if (!R || !R.out) return null;
      const c = document.createElement("canvas"); c.width = 600; c.height = 400; const g = c.getContext("2d"); g.drawImage(R.out, R.frame.x, R.frame.y, R.frame.side, R.frame.side);
      const d = g.getImageData(0, 0, 600, 400).data, o = R.src.canvas.getContext("2d").getImageData(0, 0, 600, 400).data;
      let x0 = 600, x1 = -1, y0 = 400, y1 = -1, blue = 0, yel = 0, red = 0, grey = 0, diff = 0, n = 0;
      for (let i = 0; i < d.length; i += 4) { const k = i / 4, x = k % 600, y = (k - x) / 600;
        if (d[i + 3] > 128) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
          if (d[i + 2] > 150 && d[i] < 100) blue++; if (d[i] > 180 && d[i + 1] > 150 && d[i + 2] < 100) yel++; if (d[i] > 150 && d[i + 1] < 80 && d[i + 2] < 80) red++; if (Math.abs(d[i] - d[i + 1]) < 20 && Math.abs(d[i + 1] - d[i + 2]) < 20 && d[i] > 30) grey++; }
        if (x >= 205 && x < 395 && y >= 125 && y < 275) { diff += Math.abs(d[i] - o[i]) + Math.abs(d[i + 1] - o[i + 1]) + Math.abs(d[i + 2] - o[i + 2]); n++; } }
      return { w: x1 - x0 + 1, h: y1 - y0 + 1, blue, yel, red, grey, diff: n ? diff / n / 3 : 999, yaw: R.opts.yaw, pitch: R.opts.pitch, roll: R.opts.roll }; });
    const inMenu = await ev(() => { const m = window.imageEditorInstance.E.ui.MENUS.find(([n]) => n === "Layer"); return !!m && m[1].includes("layer.rotobj") && window.imageEditorInstance.E.ui.layerCtxItems.includes("layer.rotobj"); });
    check("Layer ▸ 🔄 Rotate Object… (and in the layer's right-click menu)", inMenu);
    await ev(() => window.imageEditorInstance.E.ui.run("layer.rotobj"));
    await p.waitForFunction(() => { const R = window.imageEditorInstance.E.rotobj.state(); return R && R.out; }, null, { timeout: 20000 });
    const st0 = await ev(() => { const E = window.imageEditorInstance.E, R = E.rotobj.state(); return { tool: E.S.tool, hidden: R.src.visible === false, box: R.box }; });
    check("it starts: its own tool, the original hidden while turning, the object's box found", st0.tool === "rotobj" && st0.hidden && JSON.stringify(st0.box) === JSON.stringify({ x: 200, y: 120, w: 200, h: 160 }), st0);
    await ev(() => window.imageEditorInstance.E.rotobj.set({ persp: 0, shade: 0, yaw: 0, pitch: 0 })); await settle();
    const f0 = await look();
    check("the front view (no perspective, no shade): the same pixels as the original (mean difference < 4 of 255)", f0 && f0.diff < 4 && Math.abs(f0.w - 200) <= 3 && Math.abs(f0.h - 160) <= 3, f0);
    await ev(() => window.imageEditorInstance.E.rotobj.set({ persp: 18, shade: 35 })); await settle();
    await drag(300, 200, 400, 200); await settle();
    const f1 = await look();
    check("a drag to the right turns it (Turn ≈ 40°): narrower on the picture, both halves still there", f1.yaw > 30 && f1.yaw < 50 && f1.w < 185 && f1.w > 80 && f1.yel > 1000 && f1.blue > 1000, f1);
    await p.screenshot({ path: "/tmp/ie36900-turned.png" });
    await drag(300, 200, 360, 200, ["Shift"]); await settle();
    const f2 = await look();
    check("Shift+drag rolls it (Turn kept)", Math.abs(f2.roll - 24) < 6 && Math.abs(f2.yaw - f1.yaw) < 0.5, f2);
    await ev(() => { const i = document.getElementById("roY"); i.value = "30"; i.dispatchEvent(new Event("change")); const r = document.getElementById("roR"); r.value = "0"; r.dispatchEvent(new Event("change")); });
    await settle();
    const f3 = await look();
    check("the bar's Turn 30° / Roll 0°", f3.yaw === 30 && f3.roll === 0, f3);
    const u0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await p.locator("#ieStage").focus(); await p.keyboard.press("Enter"); await p.waitForTimeout(200);
    const ap = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, L = E.layer(), o = S.layers.find((l) => l.name === "Obj"); return { name: L.name, rot: L.rotObj, srcHidden: o.visible === false, undo: S.undo.length, tool: S.tool, on: !!E.rotobj.state() }; });
    check("✔ Apply (Enter): a new layer \"Obj (rotated)\", the original hidden, one undo step, the session over", ap.name === "Obj (rotated)" && ap.rot && ap.rot.opts.yaw === 30 && ap.srcHidden && ap.undo === u0 + 1 && !ap.on && ap.tool !== "rotobj", ap);
    // again on the rotated layer: from the original, at its angles; Esc leaves it as it was
    await ev(() => window.imageEditorInstance.E.ui.run("layer.rotobj"));
    await p.waitForFunction(() => { const R = window.imageEditorInstance.E.rotobj.state(); return R && R.out; }, null, { timeout: 20000 });
    const ag = await ev(() => { const R = window.imageEditorInstance.E.rotobj.state(); return { src: R.src.name, target: R.target && R.target.name, yaw: R.opts.yaw }; });
    check("Rotate Object on the rotated layer: from the original (Obj) at Turn 30°", ag.src === "Obj" && ag.target === "Obj (rotated)" && ag.yaw === 30, ag);
    await p.locator("#ieStage").focus(); await p.keyboard.press("Escape"); await p.waitForTimeout(150);
    const ca = await ev(() => { const E = window.imageEditorInstance.E, S = E.S; return { on: !!E.rotobj.state(), rotVis: S.layers.find((l) => l.name === "Obj (rotated)").visible !== false, objVis: S.layers.find((l) => l.name === "Obj").visible !== false }; });
    check("Esc: cancelled - the rotated layer shown again, the original still hidden", !ca.on && ca.rotVis && !ca.objVis, ca);
    await ev(() => window.imageEditorInstance.E.undo()); await p.waitForTimeout(150);
    const un = await ev(() => { const S = window.imageEditorInstance.E.S; return { names: S.layers.map((l) => l.name), objVis: S.layers.find((l) => l.name === "Obj").visible !== false }; });
    check("undo: the rotated layer gone, the original shown", !un.names.includes("Obj (rotated)") && un.objVis, un);

    /* the 3D model route */
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((l) => l.name === "Obj")); E.ui.run("layer.rotobj"); });
    await p.waitForFunction(() => { const R = window.imageEditorInstance.E.rotobj.state(); return R && R.out; }, null, { timeout: 20000 });
    await ev((m) => window.imageEditorInstance.E.rotobj.useModel(m), MODEL);
    await p.waitForFunction(() => { const R = window.imageEditorInstance.E.rotobj.state(); return R && R.model && R.model.obj; }, null, { timeout: 20000 });
    await ev(() => window.imageEditorInstance.E.rotobj.set({ yaw: 0, pitch: 0, roll: 0, persp: 0 })); await settle();
    const m0 = await look();
    await ev(() => window.imageEditorInstance.E.rotobj.set({ yaw: 180 })); await settle();
    const m180 = await look();
    await ev(() => window.imageEditorInstance.E.rotobj.set({ yaw: 90 })); await settle();
    const m90 = await look();
    const bar = await ev(() => ({ eng: document.getElementById("roE") && document.getElementById("roE").value, make: !!document.getElementById("roMake") }));
    check("🧊 3D model: the model fills the object's width at the front (its red face)", m0.red > 5000 && Math.abs(m0.w - 200) <= 6, m0);
    check("...turned 180°: its back (no red, grey) - a turn a 2.5D relief cannot do", m180.red < 50 && m180.grey > 3000, m180);
    check("...turned 90°: its thin side", m90.w < 80 && m90.red < 200, m90);
    check("the bar: 3D model picked, 🧊 Make the 3D model there", bar.eng === "model" && bar.make, bar);
    await p.screenshot({ path: "/tmp/ie36900-model.png" });
    await ev(() => document.getElementById("roNo").click()); await p.waitForTimeout(100);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally {
    await b.close();
    try { const f = path.join(require(path.join(__dirname, "..", "lib", "m3d.js")).dir(), MODEL); if (fs.existsSync(f)) fs.unlinkSync(f); } catch { /* fine */ }
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* fine */ }
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
