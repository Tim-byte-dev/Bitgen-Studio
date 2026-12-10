#!/usr/bin/env node
/* bitGen Studio 3.304.0 in a REAL browser - Tim: "for the reflection tool allow the user to move the drag handle like the drop shadow
 * tool with an opacity slider on the drag line like the dropshadow tool". 🪞 Mirror: the handle dragged down AND sideways = Length +
 * Lean (the reflection leans toward it); the ◆ diamond on the line = Opacity (at the far end solid, at the start none); ✨ Gloss: the
 * handle sideways = the light's angle; one undo step each; the bar's Lean. */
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
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.tools.reflect && window.imageEditorInstance.E.reflect, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    const r = await ev(() => {
      const E = window.imageEditorInstance.E, D = window.PCDoc, S = E.S, out = {};
      E.openDoc(900, 500, "refl.png", (g) => { g.fillStyle = "#101820"; g.fillRect(0, 0, 900, 500); });
      const L = E.makeLayer("Box", 900, 500, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 300, y: 60, w: 200, h: 120, fill: "#ffd000", fillOn: true, strokeOn: false }); D.rasterize(L); E.addLayer(L, "Box");
      E.setTool("reflect"); const T = E.tools.reflect; E.renderOptions();
      document.querySelector('#kxOpts [data-rfk="mirror"]').click();
      T.down({}, 400, 120); T.up();                                   // a click: a mirror reflection with the defaults
      const h0 = E.reflect.handleOf(L); out.h0 = { x: Math.round(h0.x), y: Math.round(h0.y), ax: Math.round(h0.ax), sx: Math.round(h0.sx), op: h0.op };
      const u0 = S.undo.length;
      // the handle dragged down 60 and right 120 (both move - like the drop shadow's)
      T.down({}, h0.x, h0.y); T.move({}, h0.x + 60, h0.y + 30); T.move({}, h0.x + 120, h0.y + 60); T.up();
      const q1 = L.styles.reflection, h1 = E.reflect.handleOf(L); out.q1 = { length: q1.length, lean: q1.lean, undo: S.undo.length - u0, hx: Math.round(h1.x), hy: Math.round(h1.y), want: [Math.round(h0.x + 120), Math.round(h0.y + 60)] };
      // the reflection leans: below the box, its far rows sit further right than its near rows
      const F = E.flatten(), row = (y) => { const d = F.getContext("2d").getImageData(0, y, 900, 1).data; let a = -1, b = -1; for (let x = 0; x < 900; x++) { if (d[x * 4] > 40) { if (a < 0) a = x; b = x; } } return [a, b]; };
      out.near = row(190); out.far = row(250);
      // the ◆ diamond: dragged to half way along the line = 50 %
      const h2 = E.reflect.handleOf(L), mid = [h2.ax + (h2.x - h2.ax) * 0.5, h2.ay + (h2.y - h2.ay) * 0.5], u1 = S.undo.length;
      T.down({}, h2.sx, h2.sy); T.move({}, (h2.sx + mid[0]) / 2, (h2.sy + mid[1]) / 2); T.move({}, mid[0], mid[1]); T.up();
      out.op = { v: L.styles.reflection.opacity, undo: S.undo.length - u1, len: L.styles.reflection.length, lean: L.styles.reflection.lean };
      const h3 = E.reflect.handleOf(L); out.diamond = [Math.round(h3.sx), Math.round(h3.sy), Math.round(mid[0]), Math.round(mid[1])];
      E.renderOptions(); out.bar = ["opacity", "length", "gap", "blur", "lean"].filter((k) => document.querySelector(`#kxOpts [data-rf="${k}"]`));
      out.leanBar = +document.querySelector('#kxOpts [data-rf="lean"]').value;
      // ✨ Gloss on a second box: the handle dragged sideways = the light's angle
      const G = E.makeLayer("Glossy", 900, 500, "shape"); G.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 600, y: 260, w: 200, h: 160, fill: "#3060c0", fillOn: true, strokeOn: false }); D.rasterize(G); E.addLayer(G, "Glossy");
      document.querySelector('#kxOpts [data-rfk="gloss"]').click(); T.down({}, 700, 340); T.up();
      const g0 = E.reflect.handleOf(G); T.down({}, g0.x, g0.y); T.move({}, g0.x + 40, g0.y); T.move({}, g0.x + 80, g0.y + 10); T.up();
      out.gloss = { a0: 90, a1: G.styles.reflection.angle, size: G.styles.reflection.size };
      E.undo(); out.undoGloss = G.styles.reflection.angle;
      return out;
    });
    check("a click: a 🪞 mirror under the box, its handle straight below, the ◆ diamond on the line at the opacity (45 %)", r.h0.x === r.h0.ax && r.h0.op === 0.45 && Math.abs(r.h0.sx - r.h0.ax) <= 1, r.h0);
    check("the handle dragged down AND right: Length + Lean change, the handle goes where it was let go, one undo step", r.q1.lean > 0 && r.q1.length > 70 && Math.abs(r.q1.hx - r.q1.want[0]) <= 2 && Math.abs(r.q1.hy - r.q1.want[1]) <= 2 && r.q1.undo === 1, r.q1);
    check("the reflection leans: its far rows sit further right than its near rows", r.far[0] > r.near[0] + 10 && r.far[1] > r.near[1] + 10, { near: r.near, far: r.far });
    check("the ◆ diamond dragged half way along the line: Opacity 50 %, the length / lean kept, one undo step", Math.abs(r.op.v - 0.5) < 0.02 && r.op.len === r.q1.length && r.op.lean === r.q1.lean && r.op.undo === 1 && Math.abs(r.diamond[0] - r.diamond[2]) <= 2 && Math.abs(r.diamond[1] - r.diamond[3]) <= 2, { op: r.op, diamond: r.diamond });
    check("the bar has Opacity / Length / Gap / Blur / Lean (the Lean showing the dragged value)", r.bar.length === 5 && r.leanBar === r.q1.lean, { bar: r.bar, lean: r.leanBar });
    check("✨ Gloss: the handle dragged sideways turns the light (its angle leaves 90), ↶ puts it back", r.gloss.a1 !== 90 && r.gloss.a1 >= 10 && r.gloss.a1 <= 170 && r.undoGloss === 90, r.gloss);
    await p.screenshot({ path: "/tmp/ie3304.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
