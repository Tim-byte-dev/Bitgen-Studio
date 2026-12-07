#!/usr/bin/env node
/* bitGen Studio 3.97.0 against the RUNNING app (+ a real browser): the Blend tool (a red square dragged onto a blue
 * circle - the steps between, Steps / Acceleration on the bar, the blend follows a moved end, ⤓ Separate, undo) and the
 * Contour tool (a drag out of a shape = rings outside, a drag in = inside, the bar's Steps / End / Remove).
 * Screenshots /tmp/blend397.png, /tmp/contour397.png */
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
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.blend, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      E.openDoc(700, 400, "blend397.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 700, 400); });
      E.structOp("shapes", () => {
        for (const [name, kind, x, fill] of [["Red", "rect", 60, "#ff0000"], ["Blue", "ellipse", 520, "#0000ff"]]) {
          const L = E.makeLayer(name, S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind, x, y: 140, w: 120, h: 120, fill, fillOn: true }); D.rasterize(L); S.layers.push(L);
        }
        S.active = S.layers.length - 1;
      });
      E.setTool("blend"); E.renderOptions();
    });
    await p.waitForTimeout(300);
    const XY = (x, y) => ev(([x, y]) => { const E = window.imageEditorInstance.E, S = E.S, r = E.stage.getBoundingClientRect(); return [r.left + S.panX + x * S.zoom, r.top + S.panY + y * S.zoom]; }, [x, y]);
    async function drag(pts, steps) { const s = []; for (const [x, y] of pts) s.push(await XY(x, y)); await p.mouse.move(s[0][0], s[0][1]); await p.mouse.down(); for (let i = 1; i < s.length; i++) for (let k = 1; k <= (steps || 8); k++) await p.mouse.move(s[i - 1][0] + (s[i][0] - s[i - 1][0]) * k / (steps || 8), s[i - 1][1] + (s[i][1] - s[i - 1][1]) * k / (steps || 8)); await p.mouse.up(); await p.waitForTimeout(300); }
    const pix = (x, y) => ev(([x, y]) => [...window.imageEditorInstance.E.layer().canvas.getContext("2d").getImageData(x, y, 1, 1).data], [x, y]);
    const grp = await ev(() => document.querySelector('.ietool[data-group="g"]').dataset.tools);
    check("the tool column: Blend and Contour in the Gradient group (G)", /^gradient,dropshadow,transparency,blend,contour/.test(grp), grp);
    const u0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await drag([[120, 200], [580, 200]], 10);
    const info = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(); return { name: L.name, v: L.vblend && { steps: L.vblend.steps, a: !!L.vblend.A, b: !!L.vblend.B }, idx: E.S.layers.indexOf(L), names: E.S.layers.map((l) => l.name), bar: !!document.getElementById("blN"), undo: E.S.undo.length }; });
    check("a drag from the square to the circle = a blend layer (10 steps) between them, one undo step, the bar shows Steps", info.v && info.v.steps === 10 && info.v.a && info.v.b && info.names.indexOf("Red") < info.idx && info.idx < info.names.indexOf("Blue") && info.bar && info.undo === u0 + 1, info);
    const mid = await pix(350, 200), edge = await pix(350, 135);
    check("the middle step is purple (half red, half blue) and the steps sit between the ends", mid[3] > 200 && Math.abs(mid[0] - 128) < 30 && Math.abs(mid[2] - 128) < 30 && mid[1] < 30, { mid, edge });
    await ev(() => { const o = document.getElementById("blN"); o.value = "3"; o.dispatchEvent(new Event("change")); });
    await p.waitForTimeout(200);
    const s3 = await ev(() => window.imageEditorInstance.E.layer().vblend.steps), q1 = await pix(235, 200);
    check("Steps 3 on the bar: the first step a quarter of the way (centre x 235, #bf0040)", s3 === 3 && Math.abs(q1[0] - 191) < 6 && Math.abs(q1[2] - 64) < 6 && q1[3] > 200, { s3, q1 });
    await p.screenshot({ path: "/tmp/blend397.png" });
    // the blend follows a moved end
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S, B = S.layers.find((l) => l.name === "Blue"); E.setLayer(B, "move", (x) => { x.shape = Object.assign({}, x.shape, { y: 20 }); E.D.rasterize(x); }); E.refresh(); });
    await p.waitForTimeout(250);
    const moved = await ev(() => { const S = window.imageEditorInstance.E.S, L = S.layers.find((l) => l.vblend); const ys = L.vblend.B.pts.map((q) => q[1]); return Math.min(...ys); });
    check("the blend follows: the circle moved up -> its end re-read (top at 20)", Math.abs(moved - 20) < 2, moved);
    // separate
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((l) => l.vblend)); E.renderOptions(); document.getElementById("blSep").click(); });
    await p.waitForTimeout(250);
    const sep = await ev(() => window.imageEditorInstance.E.S.layers.map((l) => l.name + (l.vblend ? "*" : "")));
    check("⤓ Separate: the blend becomes 3 shape layers between the ends", sep.filter((n) => /^Blend Red → Blue \d$/.test(n)).length === 3 && !sep.some((n) => n.endsWith("*")), sep);
    await ev(() => window.imageEditorInstance.E.undo());
    const back = await ev(() => window.imageEditorInstance.E.S.layers.some((l) => l.vblend));
    check("undo brings the live blend back", back);
    // the Contour tool
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S; E.setActive(S.layers.findIndex((l) => l.name === "Red")); localStorage.removeItem("pc.contour"); E.setTool("contour"); E.renderOptions(); });
    await p.waitForTimeout(200);
    const u1 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await drag([[175, 200], [215, 200]], 10);
    const c1 = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(); return { c: L.styles && L.styles.contour, n: L.name, undo: E.S.undo.length }; });
    check("a drag from inside the square to 35 px outside = an outside contour (5 rings 8 px apart), one undo step", c1.n === "Red" && c1.c && c1.c.on && c1.c.dir === "outside" && c1.c.steps === 5 && Math.abs(c1.c.offset - 8) < 0.3 && c1.undo === u1 + 1, c1);
    const ring = await ev(() => { const E = window.imageEditorInstance.E, c = E.flatten ? E.flatten() : null; const g = (c && c.getContext ? c : E.stage.querySelector("canvas")).getContext("2d"); return [[...g.getImageData(120, 264, 1, 1).data], [...g.getImageData(120, 290, 1, 1).data]]; });
    check("the rings below it in the composite: red-ish (#ff3333) next to the square, paler (#ffcccc) 30 px out", ring[0][0] > 240 && Math.abs(ring[0][1] - 51) < 8 && Math.abs(ring[1][1] - 204) < 8, ring);
    await p.screenshot({ path: "/tmp/contour397.png" });
    await ev(() => { const o = document.getElementById("ctN"); o.value = "2"; o.dispatchEvent(new Event("change")); });
    const c2 = await ev(() => window.imageEditorInstance.E.layer().styles.contour.steps);
    check("Steps on the bar changes the layer's contour", c2 === 2, c2);
    await drag([[135, 200], [100, 200]], 8);   // 3.225.0: off the ⌖ centre handle (120, 200) - a press on it drags the centre
    const c3 = await ev(() => window.imageEditorInstance.E.layer().styles.contour);
    check("a drag that ends inside = an inside contour", c3 && c3.dir === "inside", c3);
    await ev(() => { window.imageEditorInstance.E.renderOptions(); document.getElementById("ctOff").click(); });
    const c4 = await ev(() => window.imageEditorInstance.E.layer().styles.contour);
    check("✕ Remove takes the contour off", !c4, c4);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
