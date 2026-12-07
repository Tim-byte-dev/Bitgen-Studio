#!/usr/bin/env node
/* bitGen Studio 3.239.0 against the RUNNING app (+ a real browser): the star / polygon edited with symmetric nodes (pcstar.js) -
 * drawn with the Star tool, then the Shape tool: drag one point = all move, double-click a side = a node on every side, its
 * handle curves every side, the new nodes move together; Points on the bar keeps the edits; undo; right-click; the polygon.
 * Tim: "can you make the star tool like coreldraws star tool, so user can select number of points, all the points move when 1
 * point moves, user can add a node to the segment and it is automatically added to all segments, when that node moves all the
 * nodes move, but also allow segments to be curved with bezier handles on the selected node"
 * Screenshots /tmp/star3239.png, /tmp/star3239b.png */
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
  const XY = (x, y) => ev(([x, y]) => { const E = window.imageEditorInstance.E, S = E.S, r = E.stage.getBoundingClientRect(); return [r.left + S.panX + x * S.zoom, r.top + S.panY + y * S.zoom]; }, [x, y]);
  const drag = async (a, b2, steps) => { const [x0, y0] = await XY(a[0], a[1]), [x1, y1] = await XY(b2[0], b2[1]); await p.mouse.move(x0, y0); await p.mouse.down(); await p.mouse.move(x1, y1, { steps: steps || 8 }); await p.mouse.up(); await p.waitForTimeout(250); };
  /** the live star: its nodes (canvas), the wedge size, undo count, whether it is still live */
  const st = (name) => ev((name) => {
    const E = window.imageEditorInstance.E, S = E.S, L = name ? S.layers.find((x) => x.name === name) : E.layer(), X = window.PCStar;
    if (!L || !L.shape) return { none: true, active: E.layer() && E.layer().name };
    const g = L.shape.gen, pts = L.shape.path.subs[0].pts, G = g ? JSON.parse(JSON.stringify(g)) : null;
    if (G) G.frame = E.cdraw.frameNow(g, L.shape.path);
    const m = g ? X.unitOf(g).length : 0, n = g ? X.nOf(g) : 0;
    const back = (j, h) => Array.from({ length: n }, (_, k) => { const a = pts[k * m + j]; return a ? X.unitPt(G, k, h ? a.ox : a.x, h ? a.oy : a.y).map((v) => Math.round(v * 1e4) / 1e4) : null; });
    return { name: L.name, live: !!g, type: g && g.type, n, m, N: pts.length, unit: !!(g && g.unit), undo: S.undo.length, pts: pts.map((a) => [a.x, a.y, a.ox, a.oy]), back0: g ? back(0) : null, back1: g && m > 1 ? back(1) : null, back1h: g && m > 1 ? back(1, true) : null, sel: E.starNodes && E.starNodes.state().sel, tool: S.tool };
  });
  const allSame = (l) => l && l.every((q) => q && Math.abs(q[0] - l[0][0]) < 2e-3 && Math.abs(q[1] - l[0][1]) < 2e-3);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.starNodes, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(800, 500, "star3239.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500); }); E.fitView && E.fitView(); });
    await p.waitForTimeout(400);

    /* 1 the Star tool: 5 points, drawn with the mouse */
    await ev(() => { const E = window.imageEditorInstance.E; E.S.cd.points = 5; E.S.cd.sharp = 53; E.setTool("cstar"); });
    await drag([250, 100], [550, 400], 10);
    const s1 = await st();
    check("Star tool drag: a live 5-point star (10 nodes)", s1.live && s1.type === "star" && s1.n === 5 && s1.N === 10 && !s1.unit, s1);

    /* 2 the Shape tool: drag the top point - every point moves */
    await ev(() => window.imageEditorInstance.E.setTool("shapetool")); await p.waitForTimeout(300);
    const bar = await ev(() => [...document.querySelectorAll("#stPts, #stSh, #stAdd, #stReset")].map((e) => e.id));
    check("Shape tool (F10) on a live star: its own bar - Points, Sharpness, the node buttons", ["stPts", "stSh", "stAdd", "stReset"].every((id) => bar.includes(id)), bar);
    const top = s1.pts[0];
    await drag([top[0], top[1]], [top[0] + 25, top[1] - 40]);
    const s2 = await st();
    check("drag the top point: still a LIVE star (not curves), one undo step", s2.live && s2.unit && s2.N === 10 && s2.undo === s1.undo + 1, { u1: s1.undo, s2: [s2.live, s2.unit, s2.N, s2.undo] });
    check("… the top point is under the pointer and all 5 points moved alike (the same place in each wedge)", Math.abs(s2.pts[0][0] - (top[0] + 25)) < 1.5 && Math.abs(s2.pts[0][1] - (top[1] - 40)) < 1.5 && allSame(s2.back0) && s2.back0[0][0] !== 0, { p0: s2.pts[0], back0: s2.back0 });
    check("… the inner points stayed", [1, 3, 5, 7, 9].every((i) => Math.abs(s2.pts[i][0] - s1.pts[i][0]) < 0.6 && Math.abs(s2.pts[i][1] - s1.pts[i][1]) < 0.6));

    /* 3 double-click a side: a node on every side */
    const a = s2.pts[4], c = s2.pts[5], mid = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
    { const [x, y] = await XY(mid[0], mid[1]); await p.mouse.dblclick(x, y); await p.waitForTimeout(350); }
    const s3 = await st();
    check("double-click the 3rd point's side: 15 nodes - one on EVERY side; the new one picked", s3.live && s3.m === 3 && s3.N === 15 && s3.sel && s3.sel.j === 1 && s3.sel.k === 2, { m: s3.m, N: s3.N, sel: s3.sel });
    check("… all of them in the same place of their wedge, on the outline (it kept its shape)", allSame(s3.back1) && Math.abs(s3.pts[7][0] - mid[0]) < 1.5 && Math.abs(s3.pts[7][1] - mid[1]) < 1.5, { back1: s3.back1, n7: s3.pts[7], mid });

    /* 4 the picked node's (dashed) out handle dragged: every side curves */
    const hs = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), X = window.PCStar, g = JSON.parse(JSON.stringify(L.shape.gen)); g.frame = E.cdraw.frameNow(L.shape.gen, L.shape.path); return X.handleSpots(L.shape.path, X.unitOf(g).length, 2, 1); });
    check("the picked node shows two handles - dashed ghosts on its straight side", hs.length === 2 && hs.every((h) => h.ghost), hs);
    await drag([hs[1].x, hs[1].y], [hs[1].x + 38, hs[1].y - 34]);
    const s4 = await st();
    check("drag its out handle: that side curves on ALL 5 copies (one step), still live", s4.live && s4.undo === s3.undo + 1 && [1, 4, 7, 10, 13].every((i) => Math.hypot(s4.pts[i][2] - s4.pts[i][0], s4.pts[i][3] - s4.pts[i][1]) > 5) && allSame(s4.back1h), { back1h: s4.back1h });
    await ev(() => window.imageEditorInstance.E.drawOverlay()); await p.screenshot({ path: "/tmp/star3239.png" });

    /* 5 the new node dragged on another copy: all move */
    const n4 = s4.pts[13];
    await drag([n4[0], n4[1]], [n4[0] - 20, n4[1] + 15]);
    const s5 = await st();
    check("drag the added node of the 5th side: all five added nodes move together", s5.undo === s4.undo + 1 && allSame(s5.back1) && JSON.stringify(s5.back1[0]) !== JSON.stringify(s4.back1[0]) && Math.abs(s5.pts[13][0] - (n4[0] - 20)) < 1.5, { u: [s4.undo, s5.undo], same: allSame(s5.back1), p13: s5.pts[13], want: [n4[0] - 20, n4[1] + 15], b5: s5.back1 });

    /* 6 the Star tool's Points: 7 - the edits spread for 7 */
    await ev(() => window.imageEditorInstance.E.setTool("cstar")); await p.waitForTimeout(300);
    const nb = await ev(() => !!document.getElementById("stAdd") && !!document.getElementById("cdPts"));
    check("the Star tool's bar on the picked star: Points + the node buttons", nb);
    await ev(() => { const el = document.getElementById("cdPts"); el.value = "7"; el.dispatchEvent(new Event("change")); }); await p.waitForTimeout(300);
    const s6 = await st();
    check("Points 7: 21 nodes - the edited wedge (3 nodes, the curve) on all 7 points; one step", s6.live && s6.n === 7 && s6.m === 3 && s6.N === 21 && s6.undo === s5.undo + 1 && allSame(s6.back1) && allSame(s6.back0), { n: s6.n, m: s6.m, N: s6.N });

    /* 7 undo / redo */
    const undo = async (k) => { for (let i = 0; i < k; i++) await ev(() => window.imageEditorInstance.E.ui.run("edit.undo")); await p.waitForTimeout(300); };
    await undo(1);
    const s7 = await st();
    check("↶: 5 points again with the edits", s7.n === 5 && s7.N === 15 && s7.unit);
    await undo(4);
    const s8 = await st();
    check("↶ 4 more: the plain star as drawn", s8.live && !s8.unit && s8.N === 10 && JSON.stringify(s8.pts) === JSON.stringify(s1.pts), { N: s8.N, unit: s8.unit });
    for (let i = 0; i < 5; i++) await ev(() => window.imageEditorInstance.E.ui.run("edit.redo"));
    await p.waitForTimeout(300);
    const s9 = await st();
    check("↷ 5: back to the 7-point edited star", s9.n === 7 && s9.N === 21);

    /* 8 right-click a node: its menu; ✕ Delete node takes it off every side */
    await ev(() => window.imageEditorInstance.E.setTool("shapetool")); await p.waitForTimeout(200);
    { const q = s9.pts[4], [x, y] = await XY(q[0], q[1]); await p.mouse.click(x, y, { button: "right" }); await p.waitForTimeout(300); }
    const mc = await ev(() => window.imageEditorInstance.E.starNodes.state().mctx);
    const menuTxt = await ev(() => document.body.innerText.includes("Delete node (every side)"));
    check("right-click the 2nd point's added node: the node menu (Smooth / Cusp / Symmetrical / Delete node)", mc && mc.part === "node" && mc.j === 1 && menuTxt, { mc, menuTxt });
    await ev(() => { window.imageEditorInstance.E.ui.closeMenus && window.imageEditorInstance.E.ui.closeMenus(); window.imageEditorInstance.E.starNodes.run("star.del"); }); await p.waitForTimeout(300);
    const s10 = await st();
    check("✕ Delete node: off every side (14 nodes, 2 a wedge), one step", s10.N === 14 && s10.m === 2 && s10.undo === s9.undo + 1, { N: s10.N, m: s10.m });
    await ev(() => window.imageEditorInstance.E.starNodes.run && (document.getElementById("stReset") && document.getElementById("stReset").click())); await p.waitForTimeout(300);
    const s11 = await st();
    check("↺ Reset: the plain 7-point star", s11.live && !s11.unit && s11.N === 14);

    /* 9 the polygon: one corner dragged = all */
    await ev(() => { const E = window.imageEditorInstance.E; E.S.cd.sides = 6; E.setTool("cpolygon"); });
    await drag([600, 300], [760, 470], 10);
    const g1 = await st();
    check("Polygon tool: a live hexagon", g1.live && g1.type === "polygon" && g1.N === 6, g1);
    check("… after drawing, the Polygon tool STAYS (3.243.0 - Tim: draw several, Esc puts it away; draw.automove off by default)", g1.tool === "cpolygon", g1.tool);
    await ev(() => window.imageEditorInstance.E.setTool("cpolygon")); await p.waitForTimeout(200);
    const c0 = g1.pts[0];
    { const [x, y] = await XY(c0[0], c0[1]); await p.mouse.click(x, y); await p.waitForTimeout(300); }
    const gc = await st();
    check("a click on a corner with the Polygon tool picks that node - the tool stays (no switch to Move)", gc.tool === "cpolygon" && gc.sel && gc.sel.j === 0 && gc.sel.k === 0 && gc.undo === g1.undo, { tool: gc.tool, sel: gc.sel });
    await drag([c0[0], c0[1]], [c0[0] + 18, c0[1] + 22]);           // the Polygon tool itself edits the picked one
    const g2 = await st();
    check("drag a corner with the Polygon tool: every corner moves alike (still live, 6 nodes)", g2.live && g2.unit && g2.N === 6 && allSame(g2.back0) && g2.undo === g1.undo + 1, { back0: g2.back0, g1u: g1.undo, g2u: g2.undo, N: g2.N, name: [g1.name, g2.name], c0, tool: g2.tool });
    await ev(() => window.imageEditorInstance.E.drawOverlay()); await p.screenshot({ path: "/tmp/star3239b.png" });

    /* 10 Ctrl+Q still frees it as plain curves */
    await ev(() => window.imageEditorInstance.E.setTool("shapetool"));
    await ev(() => { const E = window.imageEditorInstance.E; E.vline.toCurves ? E.vline.toCurves(E.layer()) : E.ui.run("vline.tocurves"); }); await p.waitForTimeout(300);
    const g3 = await st();
    check("Convert to curves: the polygon is plain curves (its nodes then edit one by one)", !g3.live && g3.N === 6, { live: g3.live, N: g3.N });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: exception " + (e && e.stack || e)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
