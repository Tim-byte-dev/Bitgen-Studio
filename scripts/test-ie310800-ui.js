#!/usr/bin/env node
/* bitGen Studio 3.108.0 against the RUNNING app (+ a real browser): the Distort tool's vector brushes - Smear pulls the
 * edge out, Attract / Repel, Twirl, Roughen (teeth once a stroke), Smooth, [ ] brush size, one undo step a stroke, the
 * brush ring on hover - and a centreline trace with a thick and a thin line (each its own width). Screenshot /tmp/sculpt3108.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.sculpt, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      E.openDoc(900, 500, "sculpt3108.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 900, 500); });
      E.structOp("layers", () => {
        const mk = (n, x, c) => { const R = E.makeLayer(n, S.w, S.h, "shape"); R.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x, y: 150, w: 160, h: 160, fill: c, fillOn: true }); D.rasterize(R); S.layers.push(R); return R; };
        mk("A", 40, "#2060d0"); mk("B", 260, "#d04020"); mk("C", 480, "#20a050"); mk("D", 700, "#a020c0");
        S.active = 1;
      });
      E.setTool("distort"); E.renderOptions();
    });
    await p.waitForTimeout(300);
    const XY = (x, y) => ev(([x, y]) => { const E = window.imageEditorInstance.E, S = E.S, r = E.stage.getBoundingClientRect(); return [r.left + S.panX + x * S.zoom, r.top + S.panY + y * S.zoom]; }, [x, y]);
    async function drag(pts, steps, hold) { const s = []; for (const [x, y] of pts) s.push(await XY(x, y)); await p.mouse.move(s[0][0], s[0][1]); await p.mouse.down(); for (let i = 1; i < s.length; i++) for (let k = 1; k <= (steps || 8); k++) await p.mouse.move(s[i - 1][0] + (s[i][0] - s[i - 1][0]) * k / (steps || 8), s[i - 1][1] + (s[i][1] - s[i - 1][1]) * k / (steps || 8)); if (hold) await p.waitForTimeout(hold); await p.mouse.up(); await p.waitForTimeout(300); }
    const pick = (n, k) => ev(([n, k]) => { const E = window.imageEditorInstance.E, S = E.S; E.setActive(S.layers.findIndex((l) => l.name === n)); E.sculpt.setKind(k); E.renderOptions(); }, [n, k]);
    const info = (n) => ev((n) => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.name === n), s = L.shape; const pts = s.kind === "path" ? s.path.subs.flatMap((q) => q.pts) : []; let y0 = 1e9, y1 = -1e9, x0 = 1e9, x1 = -1e9; pts.forEach((q) => { y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); }); return { kind: s.kind, nodes: pts.length, y0, y1, x0, x1, undo: E.S.undo.length }; }, n);
    // the bar
    await pick("A", "smear");
    const bar = await ev(() => ({ brushes: [...document.querySelectorAll("[data-scb]")].map((b) => b.dataset.scb).join(), r: !!document.getElementById("scR"), s: !!document.getElementById("scS") }));
    check("the Distort tool's bar: the brushes (Smear, Twirl, Attract, Repel, Roughen, Smooth), Brush and Strength; a way back to Push / pull", bar.brushes === ",smear,twirl,attract,repel,roughen,smooth" && bar.r && bar.s, bar);
    // smear: drag from the top edge upwards
    const u0 = (await info("A")).undo;
    await drag([[120, 150], [120, 70]], 12);
    const a1 = await info("A");
    check("☞ Smear: the top edge pulled up with the brush (≈ 80 px), a vector path, one undo step", a1.kind === "path" && a1.y0 < 90 && a1.y0 > 50 && a1.y1 < 315 && a1.undo === u0 + 1, a1);
    await ev(() => window.imageEditorInstance.E.undo());
    const a2 = await info("A");
    check("undo: the rectangle back", a2.kind === "rect" || Math.abs(a2.y0 - 150) < 1, a2);
    // attract (held still in the middle of the top edge) and repel
    await pick("B", "attract"); await ev(() => { window.imageEditorInstance.E.sculpt.opt.size = 40; });
    await drag([[340, 170], [340, 171]], 1, 500);
    const b1 = await info("B");
    check("⊕ Attract (held): the top edge drawn in towards the brush", b1.kind === "path" && b1.y0 >= 149.9, b1);
    const bTop = await ev(() => { const L = window.imageEditorInstance.E.S.layers.find((l) => l.name === "B"); return Math.max(...L.shape.path.subs.flatMap((q) => q.pts).filter((q) => Math.abs(q.x - 340) < 6 && q.y < 230).map((q) => q.y)); });
    check("…the edge under the brush moved down (into the shape)", bTop > 156, bTop);
    await pick("B", "repel"); await drag([[340, 300], [340, 301]], 1, 500);
    const b2 = await info("B");
    check("⊖ Repel (held): the bottom edge pushed out (past 310)", b2.y1 > 316, b2);
    // twirl on the right edge of C
    await pick("C", "twirl"); await drag([[640, 230], [641, 230]], 1, 600);
    const c1 = await info("C");
    check("꩜ Twirl (held on an edge): the edge turned - it leaves the box's side", c1.kind === "path" && (c1.x1 > 645 || c1.y0 < 149 || c1.y1 > 311), c1);
    // roughen along D's top edge; again over it = no more teeth
    await pick("D", "roughen"); await ev(() => { const o = window.imageEditorInstance.E.sculpt.opt; o.size = 30; o.tooth = 8; o.spacing = 10; });
    await drag([[720, 150], [840, 150]], 10);
    const d1 = await info("D");
    check("⌇ Roughen: the top edge jagged (teeth above and below it)", d1.kind === "path" && d1.y0 < 147 && d1.nodes >= 12, d1);
    // smooth over the roughened edge
    await pick("D", "smooth"); await ev(() => { window.imageEditorInstance.E.sculpt.opt.size = 60; window.imageEditorInstance.E.sculpt.opt.strength = 100; });
    await drag([[720, 150], [840, 150], [720, 150], [840, 150]], 10, 400);
    const d2 = await info("D");
    check("〰 Smooth: the teeth evened out (the top edge much flatter)", d2.y0 > d1.y0 + 2, { before: d1.y0, after: d2.y0 });
    // [ ] and the ring
    const r0 = await ev(() => window.imageEditorInstance.E.sculpt.opt.size);
    await p.mouse.move(...(await XY(450, 420))); await p.keyboard.press("]");
    const r1 = await ev(() => window.imageEditorInstance.E.sculpt.opt.size);
    check("] makes the brush bigger", r1 > r0, { r0, r1 });
    await p.screenshot({ path: "/tmp/sculpt3108.png" });
    // per-stroke widths
    const tw = await ev(async () => {
      const E = window.imageEditorInstance.E, S = E.S;
      E.structOp("sketch", () => { const K = E.makeLayer("Sketch", S.w, S.h, "pixel"), g = K.canvas.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, S.w, S.h); g.strokeStyle = "#000"; g.lineWidth = 14; g.beginPath(); g.moveTo(50, 60); g.lineTo(850, 60); g.stroke(); g.lineWidth = 4; g.beginPath(); g.moveTo(50, 440); g.lineTo(850, 440); g.stroke(); S.layers.push(K); S.active = S.layers.length - 1; });
      const G = await E.trace.trace({ mode: "centre", hide: false });
      return S.layers.filter((l) => l.parent === G.id).map((l) => [l.name, l.shape.strokeW]);
    });
    const wsz = tw.map((x) => x[1]).sort((a, b) => a - b);
    check("centreline trace: the thick and the thin line each their own width (two layers ≈ 14 and ≈ 4 px)", tw.length === 2 && wsz[0] >= 2.5 && wsz[0] <= 6 && wsz[1] >= 11 && wsz[1] <= 17 && tw.every((x) => /^Centreline [\d.]+ px$/.test(x[0])), tw);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + (e.stack || e.message)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
