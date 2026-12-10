#!/usr/bin/env node
/* bitGen Studio 3.308.0 against the RUNNING app (+ a real browser): 🪞 THE REFLECTION TOOL PICKS THE OBJECT AND MEASURES IT (pcreflect.js)
 * - a picture under a red text "Typography" and an OUTLINE-only box: a click in a gap between the letters = the TEXT gets the reflection
 * (not the picture under the gap); the text is mirrored at its BASELINE (the T's foot), not under the y / p / g tails - the reflection's
 * first rows sit right under the letters; a click in the empty middle of the outline box = the BOX (not the picture); a press inside
 * the box and a drag down = the line starts where it was pressed, the handle where the pointer is, Length from that start in the box's
 * own height; one undo step each. Screenshot /tmp/ie3308.png */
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
      E.openDoc(1000, 600, "refl3308.png", (g) => { g.fillStyle = "#203040"; g.fillRect(0, 0, 1000, 600); g.fillStyle = "#24384c"; for (let x = 0; x < 1000; x += 40) g.fillRect(x, 0, 20, 600); });
      const pic = S.layers[0];
      const T = E.makeLayer("Typography", 1000, 600, "text"); T.text = Object.assign({}, D.TEXT_DEFAULT || {}, { str: "Typography", x: 80, y: 80, size: 90, color: "#ff2020" }); D.rasterize(T); E.addLayer(T, "Typography");
      const B = E.makeLayer("Outline", 1000, 600, "shape"); B.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 650, y: 300, w: 220, h: 140, fill: "#ffd000", fillOn: false, strokeOn: true, stroke: "#ffd000", strokeW: 6 }); D.rasterize(B); E.addLayer(B, "Outline");
      E.setTool("reflect"); const Tl = E.tools.reflect; E.renderOptions();
      document.querySelector('#kxOpts [data-rfk="mirror"]').click();
      // a gap between the letters: a column inside the text's box with no ink, at mid height
      const tg = T.canvas.getContext("2d"), tb = D.textBox(T.text, tg), td = tg.getImageData(0, 0, 1000, 600).data, inkAt = (x, y) => td[(y * 1000 + x) * 4 + 3] > 8;
      const colInk = (x) => { for (let y = Math.round(tb.y); y < Math.round(tb.y + tb.h); y++) if (inkAt(x, y)) return true; return false; };
      let gx = -1; for (let x = Math.round(tb.x + 30); x < tb.x + tb.w - 10; x++) if (!colInk(x) && colInk(x - 3) && colInk(x + 3)) { gx = x; break; }
      const gy = Math.round(tb.y + tb.h * 0.45);
      out.gap = { gx, gy, ink: gx >= 0 ? inkAt(gx, gy) : null, under: E.layerAt(gx, gy) === 0 };
      E.setActive(S.layers.indexOf(pic)); const u0 = S.undo.length;
      Tl.down({}, gx, gy); Tl.up();
      out.pick = { active: S.layers[S.active] === T, textRef: !!(T.styles && T.styles.reflection && T.styles.reflection.on), picRef: !!(pic.styles && pic.styles.reflection && pic.styles.reflection.on), undo: S.undo.length - u0, at: T.styles && T.styles.reflection && T.styles.reflection.at };
      // the baseline: the T's foot (no tail) vs the exact foot (the y / p / g tails)
      const m = E.reflect.measOf(T); let tFoot = -1; for (let x = Math.round(tb.x); x < tb.x + 50; x++) for (let y = 599; y >= 0; y--) if (inkAt(x, y)) { tFoot = Math.max(tFoot, y + 1); break; }   // the T's stem (no tail)
      out.meas = { floor: m.floor, y1: m.b.y1, tFoot, hh: m.hh };
      // the reflection right under the baseline: the 'o' columns' first rows are reddish; and the picture above the floor is untouched
      const F = E.flatten().getContext("2d"), rgb = (x, y) => Array.from(F.getImageData(x, y, 1, 1).data.slice(0, 3)), gap = T.styles.reflection.gap;
      let redCols = 0; for (let x = Math.round(tb.x); x < tb.x + tb.w; x++) { const c = rgb(x, m.floor + gap + 2); if (c[0] > c[2] + 25) redCols++; }
      out.under = { redCols, gap };
      // a click in the EMPTY middle of the outline box: the box, not the picture
      E.setActive(S.layers.indexOf(pic)); const u1 = S.undo.length;
      out.boxMid = { under: E.layerAt(760, 370) === 0 };
      Tl.down({}, 760, 370); Tl.up();
      out.box = { active: S.layers[S.active] === B, ref: !!(B.styles && B.styles.reflection && B.styles.reflection.on), picRef: !!(pic.styles && pic.styles.reflection && pic.styles.reflection.on), undo: S.undo.length - u1 };
      // press inside the box and drag down 70, right 20: the line starts at the press, the handle at the pointer
      const u2 = S.undo.length, bm = E.reflect.measOf(B);
      Tl.down({}, 700, 330); Tl.move({}, 710, 360); Tl.move({}, 720, 400); Tl.up();
      const h = E.reflect.handleOf(B), q = B.styles.reflection;
      out.drag = { ax: Math.round(h.ax), ay: Math.round(h.ay), x: Math.round(h.x), y: Math.round(h.y), length: q.length, lean: q.lean, want: Math.round(70 / bm.hh * 100), wantLean: Math.round(20 / bm.hh * 100), hh: bm.hh, undo: S.undo.length - u2 };
      return out;
    });
    check("the test's gap: a column between the letters with no ink, where the one-pixel pick found the picture", r.gap.gx > 0 && r.gap.ink === false && r.gap.under, r.gap);
    check("a click in that gap = the TEXT gets the 🪞 reflection (made the active layer), not the picture under it; one undo step; the click kept as its start", r.pick.active && r.pick.textRef && !r.pick.picRef && r.pick.undo === 1 && Array.isArray(r.pick.at), r.pick);
    check("the text is mirrored at its BASELINE (the T's foot), not under the tails of y / p / g", r.meas.floor === r.meas.tFoot && r.meas.y1 > r.meas.floor + 8, r.meas);
    check("…the reflection's first rows sit right under the letters (red just below the baseline)", r.under.redCols > 40, r.under);
    check("a click in the EMPTY middle of an outline-only box = the BOX (the one-pixel pick found the picture); one undo step", r.boxMid.under && r.box.active && r.box.ref && !r.box.picRef && r.box.undo === 1, { mid: r.boxMid, box: r.box });
    check("press inside the box + drag: the line STARTS where it was pressed, the handle where the pointer is; Length / Lean from that start in the box's own height; one undo step",
      r.drag.ax === 700 && r.drag.ay === 330 && Math.abs(r.drag.x - 720) <= 1 && Math.abs(r.drag.y - 400) <= 1 && r.drag.length === r.drag.want && r.drag.lean === r.drag.wantLean && r.drag.undo === 1, r.drag);
    await p.screenshot({ path: "/tmp/ie3308.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
