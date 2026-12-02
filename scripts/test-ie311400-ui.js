#!/usr/bin/env node
/* bitGen Studio 3.114.0 against the RUNNING app (+ a real browser): Live Paint - a rectangle and a line through it made a
 * Live Paint group; the bucket fills a region with a mouse click (one undo step); the line moved = the fills follow;
 * a gap in the line runs the regions together and Gaps closes it again; Alt-click empties; Expand = ordinary shapes.
 * Screenshot /tmp/lp3114.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.livePaint, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      E.openDoc(800, 500, "lp3114.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500); });
      E.structOp("layers", () => {
        const R = E.makeLayer("Box", S.w, S.h, "shape"); R.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 100, y: 100, w: 400, h: 300, fill: "#ffd000", fillOn: true, stroke: "#000000", strokeW: 4, strokeOn: true, radius: 0, radii: null }); D.rasterize(R); S.layers.push(R);
        const Ln = E.makeLayer("Line", S.w, S.h, "shape"); Ln.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "line", x: 300, y: 60, w: 0, h: 380, fill: "#000000", stroke: "#000000", strokeW: 4, strokeOn: true }); D.rasterize(Ln); S.layers.push(Ln);
        S.picks = [R.id, Ln.id]; S.active = S.layers.indexOf(Ln);
      });
    });
    const px = (pts) => ev((pts) => { const g = window.imageEditorInstance.E.flatten().getContext("2d"); return pts.map(([x, y]) => [...g.getImageData(x, y, 1, 1).data]); }, pts);
    const isC = (c, r, g, bl) => Math.abs(c[0] - r) < 40 && Math.abs(c[1] - g) < 40 && Math.abs(c[2] - bl) < 40;
    const keys = await ev(() => { const E = window.imageEditorInstance.E, k = E.ui.CMD.get("layer.livepaint").key; return { key: k, clash: [...E.ui.CMD.values()].filter((c) => c.key && c.key === k && c.id !== "layer.livepaint").map((c) => c.id), menu: E.ui.MENUS.find(([x]) => x === "Layer")[1].filter((x) => /livepaint/.test(x)) }; });
    check("Layer ▸ 🪣 Live Paint (Alt+Ctrl+X - no other command on that key) + ⤓ Expand Live Paint", keys.clash.length === 0 && keys.menu.join() === "layer.livepaint,layer.livepaintexpand" && /X/.test(keys.key || ""), keys);
    const mk = await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S; E.ui.run("layer.livepaint");
      const F = S.layers.find((l) => l.lpaint), G = F && S.layers.find((l) => l.id === F.parent), C = E.livePaint.state(F);
      return { tool: S.tool, group: G && G.name, kids: G && S.layers.filter((l) => l.parent === G.id).map((l) => l.name).join("|"), fills: F && F.lpaint.fills.map((f) => f.c), boxFill: S.layers.find((l) => l.name === "Box").shape.fillOn, regions: C && C.R ? C.R.list.filter((r) => !r.outside && !r.speck).length : 0 };
    });
    check("made: group “Live Paint 1” = the fills layer (at the bottom) + Box + Line; 2 regions, each filled yellow from the box; the box keeps only its outline; the bucket is on", mk.group === "Live Paint 1" && mk.kids === "Live Paint fills|Box|Line" && mk.regions === 2 && mk.fills.join() === "#ffd000,#ffd000" && mk.boxFill === false && mk.tool === "livepaint", mk);
    const p0 = await px([[200, 250], [400, 250], [50, 50], [300, 250]]);
    check("…drawn: both halves yellow, the outline and the line still black on top, outside white", isC(p0[0], 255, 208, 0) && isC(p0[1], 255, 208, 0) && isC(p0[2], 255, 255, 255) && p0[3][0] < 60, p0);
    // the bucket: a mouse click on the right half with blue
    const XY = (x, y) => ev(([x, y]) => { const E = window.imageEditorInstance.E, S = E.S, r = E.stage.getBoundingClientRect(); return [r.left + S.panX + x * S.zoom, r.top + S.panY + y * S.zoom]; }, [x, y]);
    const n0 = await ev(() => { const E = window.imageEditorInstance.E; E.S.fg = "#2060e0"; E.renderOptions(); return E.S.undo.length; });
    const c1 = await XY(420, 300); await p.mouse.move(c1[0] - 3, c1[1] - 3); await p.mouse.move(c1[0], c1[1]); await p.waitForTimeout(150);
    const hv = await ev((xy) => { const E = window.imageEditorInstance.E, F = E.livePaint.current(); const o = E.ov, r = o.getBoundingClientRect(), [sx, sy] = xy, k = o.width / r.width, d = o.getContext("2d").getImageData(Math.round((sx - r.left) * k), Math.round((sy - r.top) * k), 1, 1).data; return { hit: !!E.livePaint.hit(420, 300), region: E.livePaint.regionAt(F, 420, 300), ov: [...d] }; }, c1);
    await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(300);
    const p1 = await px([[200, 250], [400, 250]]), n1 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    check("hover lights the region (blue on the overlay); a click fills it blue (the left half stays yellow), one undo step", hv.hit && hv.region >= 0 && hv.ov[3] > 50 && hv.ov[2] > hv.ov[0] && isC(p1[1], 32, 96, 224) && isC(p1[0], 255, 208, 0) && n1 === n0 + 1, { hv, p1, n0, n1 });
    // the fills follow the paths: the line moved left to x = 250
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S, L = S.layers.find((l) => l.name === "Line"); E.setLayer(L, "move", (x) => { x.shape = Object.assign({}, x.shape, { x: 250 }); }); });
    await p.waitForTimeout(200);
    const p2 = await px([[180, 250], [280, 250], [450, 250]]);
    check("the line moved left: the blue region grew with it (280 is blue now), the left one shrank and stays yellow", isC(p2[0], 255, 208, 0) && isC(p2[1], 32, 96, 224) && isC(p2[2], 32, 96, 224), p2);
    // a gap: the line stops 8 px short of the bottom edge - the two regions run together
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S, L = S.layers.find((l) => l.name === "Line"); E.setLayer(L, "shorter", (x) => { x.shape = Object.assign({}, x.shape, { h: 332 }); }); });
    const g1 = await ev(() => { const E = window.imageEditorInstance.E, F = E.livePaint.current(), C = E.livePaint.state(F); return C.R.list.filter((r) => !r.outside && !r.speck).length; });
    const p3 = await px([[180, 250], [450, 250]]);
    check("a gap in the line: one region - one colour over both halves", g1 === 1 && JSON.stringify(p3[0]) === JSON.stringify(p3[1]), { g1, p3 });
    await ev(() => { const E = window.imageEditorInstance.E; E.livePaint.setGap(E.livePaint.current(), 12); });
    const g2 = await ev(() => { const E = window.imageEditorInstance.E, F = E.livePaint.current(), C = E.livePaint.state(F); return { n: C.R.list.filter((r) => !r.outside && !r.speck).length, gap: F.lpaint.gap, sel: (document.querySelector("#lpGap") || {}).value }; });
    const p4 = await px([[180, 250], [450, 250]]);
    check("Gaps: large (12 px) closes it - two regions again, each with its own colour back (yellow | blue)", g2.n === 2 && g2.gap === 12 && g2.sel === "12" && isC(p4[0], 255, 208, 0) && isC(p4[1], 32, 96, 224), { g2, p4 });
    // Alt-click empties the right region
    const c2 = await XY(450, 300); await p.keyboard.down("Alt"); await p.mouse.move(c2[0], c2[1]); await p.mouse.down(); await p.mouse.up(); await p.keyboard.up("Alt"); await p.waitForTimeout(300);
    const p5 = await px([[450, 250], [180, 250]]);
    check("Alt-click: the right region emptied (white), the left still yellow", isC(p5[0], 255, 255, 255) && isC(p5[1], 255, 208, 0), p5);
    // undo brings the blue back
    await ev(() => window.imageEditorInstance.E.undo()); const p6 = await px([[450, 250]]);
    check("undo: the blue is back", isC(p6[0], 32, 96, 224), p6);
    await p.screenshot({ path: "/tmp/lp3114.png" });
    // Expand
    const ex = await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, made = E.livePaint.expand();
      return { n: made.length, names: made.map((l) => l.name).join("|"), kinds: made.map((l) => l.shape.kind + ":" + l.shape.fill).join("|"), lp: S.layers.some((l) => l.lpaint), group: S.layers.filter((l) => l.type === "group").map((l) => l.name).join("|"), tool: S.tool };
    });
    const p7 = await px([[180, 250], [450, 250], [50, 50]]);
    check("⤓ Expand: two ordinary filled shapes (yellow, blue) in the group under the outlines; no Live Paint left; the bucket ends", ex.n === 2 && /path:#ffd000/.test(ex.kinds) && /path:#2060e0/.test(ex.kinds) && !ex.lp && ex.group === "Live Paint 1" && ex.tool !== "livepaint" && isC(p7[0], 255, 208, 0) && isC(p7[1], 32, 96, 224) && isC(p7[2], 255, 255, 255), { ex, p7 });
    const un = await ev(() => { const E = window.imageEditorInstance.E; E.undo(); return E.S.layers.some((l) => l.lpaint); });
    check("undo the Expand: the Live Paint group is back", un === true);
    const esc = await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((l) => l.lpaint)); E.livePaint.make(); const on = E.S.tool; E.tools.livepaint.key({ key: "Escape" }); return [on, E.S.tool]; });
    check("Live Paint on a Live Paint group goes back into the bucket; Esc ends it", esc[0] === "livepaint" && esc[1] !== "livepaint", esc);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + (e.stack || e.message)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
