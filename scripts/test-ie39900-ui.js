#!/usr/bin/env node
/* bitGen Studio 3.99.0 against the RUNNING app (+ a real browser): the Mesh Fill tool - press on a rectangle = a 3 x 3
 * grid of nodes, a node clicked + a palette colour = that colour flowing out from it, a node dragged = one undo step,
 * Shift-click + Opacity, Columns 4 (the colours kept), a curve (path shape) filled with a mesh, ✕ Remove.
 * Screenshot /tmp/mesh399.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.meshFill, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D, Q = window.PCPath;
      localStorage.removeItem("pc.meshfill");
      E.openDoc(800, 480, "mesh399.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 480); });
      E.structOp("layers", () => {
        const R = E.makeLayer("Box", S.w, S.h, "shape"); R.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 60, y: 60, w: 300, h: 300, fill: "#2050d0", fillOn: true }); D.rasterize(R); S.layers.push(R);
        const C = E.makeLayer("Curve", S.w, S.h, "shape"); C.shape = Q.toPathShape(Object.assign({}, D.SHAPE_DEFAULT, { kind: "ellipse", x: 460, y: 100, w: 280, h: 220, fill: "#20a050", fillOn: true })); D.rasterize(C); S.layers.push(C);
        S.active = S.layers.indexOf(R);
      });
      E.setTool("meshfill"); E.renderOptions();
    });
    await p.waitForTimeout(300);
    const XY = (x, y) => ev(([x, y]) => { const E = window.imageEditorInstance.E, S = E.S, r = E.stage.getBoundingClientRect(); return [r.left + S.panX + x * S.zoom, r.top + S.panY + y * S.zoom]; }, [x, y]);
    async function click(x, y, mods) { const [a, c] = await XY(x, y); if (mods) await p.keyboard.down(mods); await p.mouse.click(a, c); if (mods) await p.keyboard.up(mods); await p.waitForTimeout(200); }
    async function drag(pts, steps) { const s = []; for (const [x, y] of pts) s.push(await XY(x, y)); await p.mouse.move(s[0][0], s[0][1]); await p.mouse.down(); for (let i = 1; i < s.length; i++) for (let k = 1; k <= (steps || 8); k++) await p.mouse.move(s[i - 1][0] + (s[i][0] - s[i - 1][0]) * k / (steps || 8), s[i - 1][1] + (s[i][1] - s[i - 1][1]) * k / (steps || 8)); await p.mouse.up(); await p.waitForTimeout(300); }
    const comp = (x, y) => ev(([x, y]) => [...window.imageEditorInstance.E.flatten().getContext("2d").getImageData(x, y, 1, 1).data], [x, y]);
    const grp = await ev(() => document.querySelector('.ietool[data-group="g"]').dataset.tools);
    check("the tool column: Mesh Fill in the Gradient group (G)", /envelope,meshfill(,fill)?(,reflect)?(,puzzle)?$/.test(grp)   /* 3.135.0: + the Paint Bucket last; 3.467.0: re-pinned - + Reflect, Puzzle after it */, grp);
    const u0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await click(210, 210);
    const m1 = await ev(() => { const E = window.imageEditorInstance.E, m = E.layer().shape.meshFill; return m && { n: m.P.length, c: m.C[0], cols: m.cols, undo: E.S.undo.length, bar: !!document.getElementById("mfC") }; });
    check("a press on the rectangle = a 3 x 3 mesh (16 nodes) in its own colour, one undo step, Columns on the bar", m1 && m1.n === 16 && m1.c === "#2050d0" && m1.cols === 3 && m1.undo === u0 + 1 && m1.bar, m1);
    // node 5 = (1/3, 1/3) of the box -> (160, 160)
    await click(160, 160);
    const chip = await ev(() => { const c = [...document.querySelectorAll("#pcPalChips .c")].find((x) => /^#ffff00$/i.test(x.dataset.c || "")) || [...document.querySelectorAll("#pcPalChips .c")].find((x) => /^#[0-9a-f]{6}$/i.test(x.dataset.c || "") && x.dataset.c.toLowerCase() !== "#2050d0"); if (!c) return null; c.scrollIntoView(); c.click(); return c.dataset.c.toLowerCase(); });
    await p.waitForTimeout(300);
    const m2 = await ev(() => { const E = window.imageEditorInstance.E, m = E.layer().shape.meshFill; return { c5: m.C[5], c6: m.C[6], picked: E.meshFill.picked() }; });
    const px1 = await comp(160, 160), px2 = await comp(330, 330);
    const want = chip ? [parseInt(chip.slice(1, 3), 16), parseInt(chip.slice(3, 5), 16), parseInt(chip.slice(5, 7), 16)] : [0, 0, 0];
    check("a node clicked + a palette colour = that node's colour (the others kept), and the fill there is that colour", chip && m2.c5 === chip && m2.c6 === "#2050d0" && m2.picked.join() === "5" && px1.slice(0, 3).every((v, i) => Math.abs(v - want[i]) < 12), { chip, m2, px1 });
    check("…the far corner stays the shape's blue, in between it blends", Math.abs(px2[2] - 0xd0) < 15 && Math.abs(px2[0] - 0x20) < 15, px2);
    const mid = await comp(185, 185);
    check("…half way to the next node: a blend of the two", mid[0] !== px1[0] || mid[2] !== px1[2], mid);
    await p.screenshot({ path: "/tmp/mesh399.png" });
    const u1 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await drag([[160, 160], [200, 130]], 8);
    const m3 = await ev(() => { const E = window.imageEditorInstance.E, m = E.layer().shape.meshFill; return { p5: m.P[5], undo: E.S.undo.length }; });
    check("dragging the picked node 40 px right, 30 up moves it (in the box's fractions), one undo step", Math.abs(m3.p5[0] - (1 / 3 + 40 / 300)) < 0.01 && Math.abs(m3.p5[1] - (1 / 3 - 30 / 300)) < 0.01 && m3.undo === u1 + 1, m3);
    await click(260, 260, "Shift");
    await ev(() => { const o = document.getElementById("mfA"); o.value = "0"; o.dispatchEvent(new Event("change")); });
    await p.waitForTimeout(200);
    const m4 = await ev(() => { const E = window.imageEditorInstance.E, m = E.layer().shape.meshFill; return { picked: E.meshFill.picked(), a5: m.A[5], a10: m.A[10], a0: m.A[0] }; });
    const see = await comp(260, 260);
    check("Shift-click picks a second node; Opacity 0 % on the bar = both see-through (the white page shows there), the rest solid", m4.picked.join() === "5,10" && m4.a5 === 0 && m4.a10 === 0 && m4.a0 === 1 && see[0] > 240 && see[1] > 240 && see[2] > 240, { m4, see });
    await ev(() => { const o = document.getElementById("mfC"); o.value = "4"; o.dispatchEvent(new Event("change")); });
    await p.waitForTimeout(200);
    const m5 = await ev(() => { const m = window.imageEditorInstance.E.layer().shape.meshFill; return { cols: m.cols, rows: m.rows, n: m.P.length, c0: m.C[0] }; });
    check("Columns 4: re-gridded (5 x 4 = 20 nodes), the corner colour kept", m5.cols === 4 && m5.rows === 3 && m5.n === 20 && m5.c0 === "#2050d0", m5);
    // a curve
    await click(600, 210);
    const m6 = await ev(() => { const L = window.imageEditorInstance.E.layer(); return { name: L.name, n: L.shape.meshFill && L.shape.meshFill.P.length, kind: L.shape.kind }; });
    check("a press on a curve (a path shape) = its own mesh (Columns 4, Rows 3 kept from the bar)", m6.name === "Curve" && m6.kind === "path" && m6.n === 20, m6);
    await ev(() => { const E = window.imageEditorInstance.E; E.meshFill.pick([0, 1, 2, 3, 4]); E.meshFill.set({ c: "#ff0000" }, "test"); });
    const top = await comp(600, 112), out = await comp(462, 105);
    check("the curve fills with its mesh (red along the top) and only inside its outline (the corner of its box stays white)", top[0] > 200 && top[1] < 120 && out[0] > 240 && out[1] > 240, { top, out });
    await ev(() => { window.imageEditorInstance.E.renderOptions(); document.getElementById("mfOff").click(); });
    const m7 = await ev(() => !!window.imageEditorInstance.E.layer().shape.meshFill), plain = await comp(600, 210);
    check("✕ Remove: the plain green fill again", !m7 && Math.abs(plain[1] - 0xa0) < 10 && plain[0] < 50, plain);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
