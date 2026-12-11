#!/usr/bin/env node
/* bitGen Studio 3.324.0 against the RUNNING app (+ a real browser): the image editor's 🪞 REFLECTION and DROP SHADOW tools - their START
 * POINT moves (Tim: "allow user to move the start point of the reflection tool and the dropshadow tool"). A yellow box on a dark picture:
 * 🪞 Mirror pulled down from inside it, then its white start square dragged 25 px under the box's floor = the reflection begins there (gap
 * 25, the dark rows between), its Length kept, the end moved with it, one undo step; the drop shadow pulled from the middle, then its
 * start dragged 40 px left = the end stays, the shadow aimed again from there (distance / angle), the start kept in the style; Ctrl+Z
 * takes it back. Screenshot /tmp/ie3324.png */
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
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.tools.reflect && window.imageEditorInstance.E.reflect && window.imageEditorInstance.E.reflect.pickAt, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    const r = await ev(() => {
      const E = window.imageEditorInstance.E, D = window.PCDoc, S = E.S, out = {};
      E.openDoc(1000, 600, "start3324.png", (g) => { g.fillStyle = "#101820"; g.fillRect(0, 0, 1000, 600); });
      const B = E.makeLayer("Box", 1000, 600, "shape"); B.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 300, y: 120, w: 260, h: 160, fill: "#ffd000", fillOn: true, strokeOn: false }); D.rasterize(B); E.addLayer(B, "Box");
      // 🪞 Mirror: press inside, drag down
      E.setTool("reflect"); const Tl = E.tools.reflect; E.renderOptions(); document.querySelector('#kxOpts [data-rfk="mirror"]').click();
      Tl.down({}, 430, 250); Tl.move({}, 430, 300); Tl.move({}, 430, 330); Tl.up();
      const m = E.reflect.measOf(B), h0 = E.reflect.handleOf(B), q0 = Object.assign({}, B.styles.reflection);
      E.drawOverlay();
      // its start square: drag it under the floor
      const u0 = S.undo.length, tx = h0.ax + 30, ty = m.floor + 25;
      const took = Tl.down({}, h0.ax + 2, h0.ay + 1); Tl.move({}, h0.ax + 15, h0.ay + 20); Tl.move({}, tx, ty); Tl.up();
      const h1 = E.reflect.handleOf(B), q1 = B.styles.reflection;
      const F = E.flatten().getContext("2d"), rgb = (x, y) => Array.from(F.getImageData(x, y, 1, 1).data.slice(0, 3));
      out.refl = { took, floor: m.floor, at: q1.at, gap: q1.gap, len0: q0.length, len1: q1.length, start: [Math.round(h1.ax), Math.round(h1.ay)], want: [Math.round(tx), Math.round(ty)],
        endMove: [Math.round((h1.x - h0.x) - (h1.ax - h0.ax)), Math.round((h1.y - h0.y) - (h1.ay - h0.ay))], undo: S.undo.length - u0,
        inGap: rgb(430, m.floor + 12), below: rgb(430, m.floor + 25 + 8) };
      // the DROP SHADOW: pulled from the middle 40 right / 30 down, then its start dragged 40 px left
      E.setTool("dropshadow"); const Ts = E.tools.dropshadow; E.renderOptions(); const kb = document.querySelector('#kxOpts [data-dsk="drop"]'); if (kb) kb.click();
      Ts.down({}, 430, 200); Ts.move({}, 450, 215); Ts.move({}, 470, 230); Ts.up({}, 470, 230);
      const s0 = Object.assign({}, B.styles.shadow), hs0 = E.shadowTool.handleOf(B, "drop"); E.drawOverlay();
      const u1 = S.undo.length;
      Ts.down({}, hs0.ax + 1, hs0.ay); Ts.move({}, hs0.ax - 20, hs0.ay); Ts.move({}, hs0.ax - 40, hs0.ay); Ts.up({}, hs0.ax - 40, hs0.ay);
      const s1 = Object.assign({}, B.styles.shadow), hs1 = E.shadowTool.handleOf(B, "drop"), want = E.shadowTool.geom(hs0.ax - 40, hs0.ay, hs0.x, hs0.y);
      out.sh = { d0: s0.distance, a0: s0.angle, at0: s0.at, d1: s1.distance, a1: s1.angle, at1: s1.at, want, end0: [Math.round(hs0.x), Math.round(hs0.y)], end1: [Math.round(hs1.x), Math.round(hs1.y)], start1: [Math.round(hs1.ax), Math.round(hs1.ay)], wantStart: [Math.round(hs0.ax - 40), Math.round(hs0.ay)], undo: S.undo.length - u1 };
      E.drawOverlay();
      E.undo(); const s2 = B.styles.shadow; out.back = { d: s2.distance, a: s2.angle };
      E.redo();
      return out;
    });
    const R = r.refl;
    check("🪞 the start square takes the drag (not a new pick of the box)", R.took === true, R);
    check("…the reflection starts where the square was left: 25 px under the floor (gap 25, at kept), one undo step", R.gap === 25 && R.at[1] === 25 && R.start[0] === R.want[0] && R.start[1] === R.want[1] && R.undo === 1, R);
    check("…its Length kept, the end moved WITH the start", R.len1 === R.len0 && R.endMove[0] === 0 && Math.abs(R.endMove[1]) <= 1, R);
    check("…the picture: the gap's rows the dark background, the yellow reflection only below it", R.inGap[0] < 60 && R.inGap[1] < 60 && R.below[0] > R.below[2] + 30 && R.below[1] > R.below[2] + 20, { gap: R.inGap, below: R.below });
    const H = r.sh;
    check("the drop shadow pulled from the middle: its start kept in the style (at)", Array.isArray(H.at0) && H.d0 === 50 && H.a0 === 143, H);
    check("…its start dragged 40 px left: the END stays (to the pixel - distance / angle are whole numbers), the shadow aimed again from the new start (distance / angle), the start kept; one undo step",
      Math.abs(H.end1[0] - H.end0[0]) <= 1.5 && Math.abs(H.end1[1] - H.end0[1]) <= 1.5 && H.d1 === H.want.distance && H.a1 === H.want.angle && H.d1 > H.d0 && H.start1[0] === H.wantStart[0] && H.start1[1] === H.wantStart[1] && H.at1[0] === H.at0[0] - 40 && H.undo === 1, H);
    check("…Ctrl+Z takes it back", r.back.d === H.d0 && r.back.a === H.a0, r.back);
    await p.screenshot({ path: "/tmp/ie3324.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
