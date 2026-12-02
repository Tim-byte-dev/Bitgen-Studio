#!/usr/bin/env node
/* bitGen Studio 3.116.0 against the RUNNING app (+ a real browser): the Appearance stack - Window ▸ Appearance on a rectangle;
 * ＋ Outline by a mouse click (red over the black edge), ↓ puts it under the shape's own; a fill grown by an offset at the
 * bottom; an outline moved out; a blurred, shifted soft shadow; the vector PDF path keeps plain stacks as vectors, effects
 * as a picture; ◆ Save as style + Apply = the same stack on an ellipse; ↺ Clear; undo. Screenshot /tmp/ap3116.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.appearance, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      E.openDoc(600, 400, "ap3116.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 400); });
      E.structOp("layers", () => {
        const R = E.makeLayer("Box", S.w, S.h, "shape"); R.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 150, y: 100, w: 300, h: 200, fill: "#3060ff", fillOn: true, stroke: "#000000", strokeW: 4, strokeOn: true, radius: 0, radii: null }); D.rasterize(R); S.layers.push(R);
        const O = E.makeLayer("Dot", S.w, S.h, "shape"); O.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "ellipse", x: 20, y: 20, w: 80, h: 80, fill: "#00a000", fillOn: true, strokeOn: false }); D.rasterize(O); S.layers.push(O);
        S.active = S.layers.indexOf(R);
      });
    });
    const px = (pts) => ev((pts) => { const g = window.imageEditorInstance.E.flatten().getContext("2d"); return pts.map(([x, y]) => [...g.getImageData(x, y, 1, 1).data]); }, pts);
    const near = (c, r, g, b, t) => Math.abs(c[0] - r) <= (t || 40) && Math.abs(c[1] - g) <= (t || 40) && Math.abs(c[2] - b) <= (t || 40);
    const mn = await ev(() => { const E = window.imageEditorInstance.E; E.ui.run("win.appearance"); const d = document.getElementById("pcApDlg"); return { open: !!d, rows: d ? d.querySelectorAll("[data-ai]").length : 0, menu: E.ui.MENUS.find(([x]) => x === "Window")[1].includes("win.appearance") }; });
    check("Window ▸ ◈ Appearance…: the panel shows the rectangle's stack - its fill and its outline", mn.open && mn.rows === 2 && mn.menu, mn);
    // ＋ Outline with a real click (red, twice the width = 8)
    const u0 = await ev(() => { const E = window.imageEditorInstance.E; E.S.fg = "#ff0000"; return E.S.undo.length; });
    await p.click("#apStroke"); await p.waitForTimeout(300);
    const a1 = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(); return { ap: L.shape.appear, rows: document.querySelectorAll("#pcApDlg [data-ai]").length, undo: E.S.undo.length }; });
    const p1 = await px([[150, 200], [147, 200], [300, 200]]);
    check("＋ Outline (a click): a red outline 8 wide on top - the edge is red, the fill still blue; 3 rows; one undo step", a1.ap.length === 3 && a1.ap[2].k === "stroke" && a1.ap[2].w === 8 && a1.rows === 3 && a1.undo === u0 + 1 && near(p1[0], 255, 0, 0) && near(p1[1], 255, 0, 0) && near(p1[2], 48, 96, 255), { a1, p1 });
    // ↓ on the red row (the top row in the panel) puts it under the shape's own black outline
    await p.click("#pcApDlg [data-ai='2'] [data-aa='down']"); await p.waitForTimeout(300);
    const p2 = await px([[150, 200], [147, 200]]), o2 = await ev(() => window.imageEditorInstance.E.layer().shape.appear.map((i) => i.k).join());
    check("↓: the red outline goes under the black one - black on the edge, red sticking out past it (a double outline)", o2 === "base-fill,stroke,base-stroke" && near(p2[0], 0, 0, 0) && near(p2[1], 255, 0, 0), { o2, p2 });
    // more items: a yellow fill grown 14 px at the very bottom, a green outline 10 px out, a soft shadow (blur, shifted)
    await ev(() => { const E = window.imageEditorInstance.E, A = window.PCAppear, L = E.layer(); let l = L.shape.appear;
      l = A.add(l, "fill", { c: "#ffff00", off: 14 }); l = A.move(l, l.length - 1, -1); l = A.move(l, l.length - 2, -1); l = A.move(l, l.length - 3, -1);
      l = A.add(l, "stroke", { c: "#00c000", w: 4, off: 24 });
      E.appearance.setList(L, "appearance", l); });
    const p3 = await px([[139, 200], [128, 200], [126, 200], [300, 200]]), o3 = await ev(() => window.imageEditorInstance.E.layer().shape.appear.map((i) => i.k + (i.off ? i.off : "")).join());
    check("a fill grown 14 px (bottom): yellow just outside the double outline; an outline moved 24 px out: a green ring there; the inside stays blue", o3 === "fill14,base-fill,stroke,base-stroke,stroke24" && near(p3[0], 255, 255, 0) && near(p3[2], 0, 192, 0, 60) && near(p3[3], 48, 96, 255), { o3, p3 });
    const vec = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), v = E.dtpOut.vectorOf(L, E.S.w, E.S.h); return v ? v.length : null; });
    check("vector PDF: a moved outline can't be a vector - the shape exports as a picture (vectorOf = null)", vec === null, vec);
    await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(); E.appearance.setList(L, "appearance", L.shape.appear.filter((i) => !(i.k === "stroke" && i.off))); });
    const vec2 = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), v = E.dtpOut.vectorOf(L, E.S.w, E.S.h); return v ? v.map((i) => i.t + ":" + i.color).join() : null; });
    check("…without it the stack is plain: exported as vectors, bottom first (yellow fill + its grow, blue fill, red outline, black outline)", !!vec2 && /fill:#ffff00/.test(vec2) && /fill:#3060ff/.test(vec2) && /stroke:#ff0000/.test(vec2) && /stroke:#000000/.test(vec2) && vec2.indexOf("#ffff00") < vec2.indexOf("#3060ff") && vec2.indexOf("#ff0000") < vec2.lastIndexOf("#000000"), vec2);
    // a soft shadow: a black fill, 50 %, shifted 20 / 20, blurred 6, at the bottom
    await ev(() => { const E = window.imageEditorInstance.E, A = window.PCAppear, L = E.layer(); let l = [{ k: "fill", on: true, c: "#000000", a: 0.5, b: "multiply", dx: 20, dy: 20, blur: 6 }].concat(L.shape.appear); E.appearance.setList(L, "appearance: shadow", l); });
    const p4 = await px([[465, 320], [300, 200], [600 - 5, 395]]);
    check("a soft shadow (black, 50 %, multiply, shifted 20 / 20, blur 6) under everything: grey below-right of the box, the box itself unchanged", p4[0][0] < 220 && p4[0][0] > 60 && near(p4[1], 48, 96, 255) && near(p4[2], 255, 255, 255, 5), p4);
    await p.screenshot({ path: "/tmp/ap3116.png" });
    // the panel follows the edit (another refresh) and an opacity change through the panel's own input
    await ev(() => window.imageEditorInstance.E.appearance.refreshPanel());
    const rowsN = await ev(() => document.querySelectorAll("#pcApDlg [data-ai]").length);
    await p.fill("#pcApDlg [data-ai='0'] input[data-ap='a']", "20"); await p.press("#pcApDlg [data-ai='0'] input[data-ap='a']", "Enter"); await p.dispatchEvent("#pcApDlg [data-ai='0'] input[data-ap='a']", "change"); await p.waitForTimeout(300);
    const a5 = await ev(() => window.imageEditorInstance.E.layer().shape.appear[0].a);
    check("the panel: 5 rows; the shadow's Opacity typed 20 -> 0.2", rowsN === 5 && Math.abs(a5 - 0.2) < 1e-6, { rowsN, a5 });
    // Graphic style: ◆ Save as style, then Apply on the ellipse
    const gs = await ev(() => { const E = window.imageEditorInstance.E, S = E.S; document.querySelector("#apStyle").click(); const st = E.symbols.styles().slice(-1)[0]; const O = S.layers.find((l) => l.name === "Dot"); E.setActive(S.layers.indexOf(O)); E.symbols.applyStyle(st.id); return { saved: !!(st && st.props.appear && st.props.appear.length === 5), dot: O.shape.appear && O.shape.appear.length, kind: O.shape.kind, fill: O.shape.fill }; });
    const p6 = await px([[60, 60]]);
    check("◆ Save as style keeps the whole stack; Apply on the green dot = the same stack (blue fill, outlines, shadow) on the ellipse", gs.saved && gs.dot === 5 && gs.kind === "ellipse" && gs.fill === "#3060ff" && near(p6[0], 48, 96, 255), { gs, p6 });
    // ↺ Clear on the dot, then undo it
    const cl = await ev(() => { const E = window.imageEditorInstance.E, O = E.layer(); E.appearance.clear(); const a = O.shape.appear; E.undo(); return { cleared: a === null, back: O.shape.appear && O.shape.appear.length }; });
    check("↺ Clear: the plain look again; undo brings the stack back", cl.cleared && cl.back === 5, cl);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + (e.stack || e.message)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
