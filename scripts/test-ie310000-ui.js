#!/usr/bin/env node
/* bitGen Studio 3.100.0 against the RUNNING app (+ a real browser): the mesh fill's Bézier handles and double-click
 * grid lines - a 2 x 2 mesh, the middle node coloured and picked, its right handle dragged down (the row bends, the
 * left handle stays in line, one undo step), ↺ Auto handles, a double-click in a cell = a new row + column (the
 * colours kept), a double-click on a column line = a row only. Screenshot /tmp/mesh3100.png */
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
      localStorage.setItem("pc.meshfill", JSON.stringify({ cols: 2, rows: 2 }));
      E.openDoc(800, 480, "mesh3100.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 480); });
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
    await ev(() => { for (const id of ["mfC", "mfR"]) { const o = document.getElementById(id); o.value = "2"; o.dispatchEvent(new Event("change")); } });
    await click(210, 210);
    const m1 = await ev(() => { const m = window.imageEditorInstance.E.layer().shape.meshFill; return m && { cols: m.cols, rows: m.rows, n: m.P.length }; });
    check("a 2 x 2 mesh on the rectangle (9 nodes)", m1 && m1.cols === 2 && m1.rows === 2 && m1.n === 9, m1);
    await click(210, 210);   // the middle node (box 60..360 -> 210)
    await ev(() => { const E = window.imageEditorInstance.E; E.meshFill.set({ c: "#ffee00" }, "test"); });
    const hs = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), m = L.shape.meshFill, b = window.PCMeshFill.boxOf(L.shape); return { picked: E.meshFill.picked(), h: window.PCMeshFill.handlesOf(m, 4).map((h) => [h.dir, Math.round(b.x + h.at[0] * b.w), Math.round(b.y + h.at[1] * b.h)]) }; });
    check("the picked middle node shows 4 handles (left / right along its row, up / down its column, 50 px out)", hs.picked.join() === "4" && hs.h.length === 4 && hs.h.find((x) => x[0] === "r")[1] === 260 && hs.h.find((x) => x[0] === "d")[2] === 260, hs);
    const u1 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await drag([[260, 210], [270, 270]], 8);
    const m2 = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), m = L.shape.meshFill, b = window.PCMeshFill.boxOf(L.shape), q = window.PCMeshFill.posAt(m, 1.5, 1), q2 = window.PCMeshFill.posAt(m, 0.5, 1); return { r: m.H && m.H[4] && m.H[4].r, l: m.H && m.H[4] && m.H[4].l, y15: Math.round(b.y + q[1] * b.h), y05: Math.round(b.y + q2[1] * b.h), undo: E.S.undo.length }; });
    check("the right handle dragged down: the row bends (right of the node it dips, left of it it rises - the left handle stayed in line), one undo step", m2.r && m2.l && m2.y15 > 225 && m2.y05 < 202 && m2.undo === u1 + 1, m2);
    const yel = await comp(250, 240);
    check("…the yellow follows the bent row (below the old line, to the right)", yel[0] > 150 && yel[1] > 130 && yel[2] < 150, yel);
    await p.screenshot({ path: "/tmp/mesh3100.png" });
    await ev(() => { window.imageEditorInstance.E.renderOptions(); document.getElementById("mfAuto").click(); });
    const m3 = await ev(() => { const m = window.imageEditorInstance.E.layer().shape.meshFill; return !m.H || !m.H[4]; });
    check("↺ Auto handles: the node's handles automatic again", m3);
    // a double-click inside a cell = a row + a column
    const [dx, dy] = await XY(120, 140);
    await p.mouse.dblclick(dx, dy); await p.waitForTimeout(300);
    const m4 = await ev(() => { const m = window.imageEditorInstance.E.layer().shape.meshFill; return { cols: m.cols, rows: m.rows, n: m.P.length, has: m.C.includes("#ffee00") }; });
    check("a double-click inside a cell = a new column + row (3 x 3, 16 nodes), the yellow node kept", m4.cols === 3 && m4.rows === 3 && m4.n === 16 && m4.has, m4);
    const colX = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), m = L.shape.meshFill, b = window.PCMeshFill.boxOf(L.shape), q = window.PCMeshFill.posAt(m, 3, 2.5); return [Math.round(b.x + q[0] * b.w), Math.round(b.y + q[1] * b.h)]; });
    const [ex, ey] = await XY(colX[0] - 1, colX[1]);
    await p.mouse.dblclick(ex, ey); await p.waitForTimeout(300);
    const m5 = await ev(() => { const m = window.imageEditorInstance.E.layer().shape.meshFill; return { cols: m.cols, rows: m.rows }; });
    check("a double-click on the right edge (a column line) = a row only (3 x 4)", m5.cols === 3 && m5.rows === 4, m5);
    await ev(() => window.imageEditorInstance.E.undo());
    const m6 = await ev(() => { const m = window.imageEditorInstance.E.layer().shape.meshFill; return m.rows; });
    check("undo takes the new row away", m6 === 3, m6);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
