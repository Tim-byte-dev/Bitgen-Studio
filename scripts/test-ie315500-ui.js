#!/usr/bin/env node
/* bitGen Studio 3.155.0 against the RUNNING app (+ a real browser): 2D CONSTRAINTS ON A VECTOR SHAPE, no sketch mode - a rectangle,
 * 🧊 bar ▸ 📐 Constraints, its segments clicked on the canvas ▸ ═ / ‖ (the four sides), ↔ Length typed 150, then the bottom-right
 * corner dragged with Direct Selection: it lands where it is dropped and the rest follows (still a rectangle, the top still 150);
 * ⊥ on two segments of a triangle; ✕ takes one off; Ctrl+Z. Tim: "adding the 2d constraints will be good" ("i prefer our workstyle
 * without the need to go into a sketch mode"). Screenshot /tmp/ie3155.png */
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
  const scr = (c) => ev((c) => { const E = window.imageEditorInstance.E, r = E.stage.getBoundingClientRect(); return [r.left + E.S.panX + c[0] * E.S.zoom, r.top + E.S.panY + c[1] * E.S.zoom]; }, c);
  const click = async (c, shift) => { const s = await scr(c); await p.mouse.move(s[0], s[1]); if (shift) await p.keyboard.down("Shift"); await p.mouse.click(s[0], s[1]); if (shift) await p.keyboard.up("Shift"); await p.waitForTimeout(150); };
  const press = (id) => ev((id) => { const x = document.getElementById(id); if (!x) return false; x.click(); return true; }, id);
  const pts = () => ev(() => { const L = window.imageEditorInstance.E.layer(); return L.shape.kind === "path" ? L.shape.path.subs[0].pts.map((a) => [Math.round(a.x * 10) / 10, Math.round(a.y * 10) / 10]) : null; });
  const cons = () => ev(() => (window.imageEditorInstance.E.layer().shape.cons || []).map((c) => c.t + (c.v != null ? ":" + c.v : "")));
  const barIds = () => ev(() => [...document.querySelectorAll("#pc3dBar button, #pc3dBar input")].map((x) => x.id).filter(Boolean).join(" "));
  const near = (a, b, e) => Math.abs(a - b) <= (e || 0.6);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.shapeCons && window.imageEditorInstance.E.bar3d, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      if (E.smartGuides && E.smartGuides.opt) E.smartGuides.opt.on = false;
      E.openDoc(800, 500, "ie3155.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500); });
      E.structOp("layers", () => { const L = E.makeLayer("Box", S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { fillOn: true, strokeOn: false }, { kind: "rect", x: 250, y: 200, w: 100, h: 60, fill: "#4060c0" }); D.rasterize(L); S.layers.push(L); });
      E.setActive(1); E.setTool("move"); E.refresh();
    });
    await p.waitForTimeout(300);
    const bar0 = await barIds();
    check("a rectangle shape: the 🧊 bar has 📐 Constraints beside ⬆ Extrude", /pcConsMode/.test(bar0) && /pc3dExtrude/.test(bar0), bar0);
    await press("pcConsMode"); await p.waitForTimeout(200);
    const bar1 = await barIds();
    check("📐 on: the 3D buttons make way (no constraint yet, nothing picked)", /pcConsMode/.test(bar1) && !/pc3dExtrude/.test(bar1) && !/pcCons_/.test(bar1), bar1);

    await click([300, 200]);
    const bar2 = await barIds(), pk = await ev(() => window.imageEditorInstance.E.shapeCons.picks());
    check("the top edge clicked on the canvas = segment 0 picked; ═ ‖ ↔ offered", pk.length === 1 && pk[0].k === "seg" && pk[0].i === 0 && /pcCons_horizontal/.test(bar2) && /pcCons_vertical/.test(bar2) && /pcCons_len/.test(bar2), { pk, bar2 });
    await press("pcCons_horizontal"); await p.waitForTimeout(150);
    await click([350, 230]); await press("pcCons_vertical"); await p.waitForTimeout(150);
    await click([300, 260]); await press("pcCons_horizontal"); await p.waitForTimeout(150);
    await click([250, 230]); await press("pcCons_vertical"); await p.waitForTimeout(150);
    await click([300, 200]); await press("pcCons_len"); await p.waitForTimeout(150);
    const c1 = await cons(), p1 = await pts(), kind = await ev(() => window.imageEditorInstance.E.layer().shape.kind);
    check("═ ‖ ═ ‖ on the four sides + ↔ Length on the top (100 - its length now); the shape became a path, nothing moved", JSON.stringify(c1) === '["horizontal","vertical","horizontal","vertical","len:100"]' && kind === "path" && JSON.stringify(p1) === "[[250,200],[350,200],[350,260],[250,260]]", { c1, p1, kind });
    const bar3 = await barIds();
    check("the constraints listed: the Length with its value box (#pcConsV4), a ✕ each", /pcConsV4/.test(bar3) && /pcConsX0/.test(bar3) && /pcConsX4/.test(bar3), bar3);
    await ev(() => { const i = document.getElementById("pcConsV4"); i.value = "150"; i.dispatchEvent(new Event("change")); }); await p.waitForTimeout(250);
    const p2 = await pts();
    check("Length typed 150: the top is 150 and it is still a rectangle", near(p2[1][0] - p2[0][0], 150) && near(p2[0][1], p2[1][1]) && near(p2[1][0], p2[2][0]) && near(p2[2][1], p2[3][1]) && near(p2[0][0], p2[3][0]), p2);

    /* Direct Selection: the bottom-right corner dragged */
    await ev(() => { window.imageEditorInstance.E.shapeCons.set(false); window.imageEditorInstance.E.setTool("directsel"); });
    await p.waitForTimeout(200);
    const from = await scr(p2[2]), to = await scr([p2[2][0] + 40, p2[2][1] + 30]);
    await p.mouse.move(from[0], from[1]); await p.mouse.down();
    for (let k = 1; k <= 8; k++) { await p.mouse.move(from[0] + (to[0] - from[0]) * k / 8, from[1] + (to[1] - from[1]) * k / 8); await p.waitForTimeout(30); }
    await p.mouse.move(to[0], to[1]); await p.waitForTimeout(60); await p.mouse.up(); await p.waitForTimeout(300);
    const p3 = await pts();
    check("the corner dragged (Direct Selection): it lands where it was dropped; the right side / bottom follow - still a rectangle, the top still 150",
      near(p3[2][0], p2[2][0] + 40, 1) && near(p3[2][1], p2[2][1] + 30, 1) && near(p3[1][0], p3[2][0]) && near(p3[3][1], p3[2][1]) && near(p3[0][1], p3[1][1]) && near(p3[0][0], p3[3][0]) && near(p3[1][0] - p3[0][0], 150), { p2, p3 });
    await p.screenshot({ path: "/tmp/ie3155.png" });
    await ev(() => window.imageEditorInstance.E.undo()); await p.waitForTimeout(250);
    const p4 = await pts();
    check("Ctrl+Z: the drag undone in one step (the rectangle as it was)", JSON.stringify(p4) === JSON.stringify(p2), { p2, p4 });

    /* ✕ takes one off */
    await ev(() => { window.imageEditorInstance.E.setTool("move"); window.imageEditorInstance.E.shapeCons.set(true); }); await p.waitForTimeout(200);
    await press("pcConsX4"); await p.waitForTimeout(200);
    check("✕ on the Length: 4 constraints left", (await cons()).length === 4, await cons());

    /* a triangle: ⊥ on two segments (Shift picks the second) */
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      E.structOp("tri", () => { const L = E.makeLayer("Tri", S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { fillOn: true, strokeOn: false, fill: "#40a060" }, { kind: "path", path: { subs: [{ closed: true, op: "add", pts: [[500, 300], [650, 300], [560, 200]].map(([x, y]) => ({ x, y, ix: x, iy: y, ox: x, oy: y })) }] } }); window.PCPath.syncShape(L.shape); D.rasterize(L); S.layers.push(L); });
      E.setActive(2); E.refresh();
    });
    await p.waitForTimeout(250);
    await click([575, 300]); await click([605, 250], true);
    const bar5 = await barIds();
    check("a triangle: two segments (Shift+click) ▸ ∥ ⊥ = ∠ offered", /pcCons_parallel/.test(bar5) && /pcCons_perpendicular/.test(bar5) && /pcCons_equal/.test(bar5) && /pcCons_angle/.test(bar5), bar5);
    await press("pcCons_perpendicular"); await p.waitForTimeout(200);
    const t = await pts();
    check("⊥: the second side turned square to the base (which kept its place)", near(t[0][0], 500) && near(t[1][0], 650) && near(t[0][1], 300) && near(t[1][1], 300) && near(t[2][0], t[1][0], 0.6), t);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: threw " + (e.stack || e.message)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})();
