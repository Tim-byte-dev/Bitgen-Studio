#!/usr/bin/env node
/* bitGen Studio 3.121.0 against the RUNNING app (+ a real browser): the Blob Brush - a mouse stroke = a new filled shape; a
 * second stroke in the same colour that touches it = merged (still one shape); another colour = a shape of its own; Alt-drag
 * erases; [ / ] size. Each stroke one undo step. Screenshot /tmp/bl3121.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.blob, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(800, 500, "bl3121.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500); }); E.S.fg = "#2080e0"; E.blob.opt.size = 30; });
    const XY = (x, y) => ev(([x, y]) => { const E = window.imageEditorInstance.E, S = E.S, r = E.stage.getBoundingClientRect(); return [r.left + S.panX + x * S.zoom, r.top + S.panY + y * S.zoom]; }, [x, y]);
    async function draw(pts, alt) { const s = []; for (const [x, y] of pts) s.push(await XY(x, y)); if (alt) await p.keyboard.down("Alt"); await p.mouse.move(s[0][0], s[0][1]); await p.mouse.down(); for (let i = 1; i < s.length; i++) for (let k = 1; k <= 6; k++) await p.mouse.move(s[i - 1][0] + (s[i][0] - s[i - 1][0]) * k / 6, s[i - 1][1] + (s[i][1] - s[i - 1][1]) * k / 6); await p.mouse.up(); if (alt) await p.keyboard.up("Alt"); await p.waitForTimeout(300); }
    const px = (pts) => ev((pts) => { const g = window.imageEditorInstance.E.flatten().getContext("2d"); return pts.map(([x, y]) => [...g.getImageData(x, y, 1, 1).data].slice(0, 3)); }, pts);
    const blobs = () => ev(() => window.imageEditorInstance.E.S.layers.filter((l) => l.type === "shape").map((l) => l.name + ":" + l.shape.fill + ":" + l.shape.kind + ":" + window.PCPath.count(l.shape.path)));
    const k0 = await ev(() => { const E = window.imageEditorInstance.E, k = E.ui.CMD.get("layer.blobbrush").key; E.ui.run("layer.blobbrush"); return { tool: E.S.tool, clash: [...E.ui.CMD.values()].filter((c) => c.key === k && c.id !== "layer.blobbrush").map((c) => c.id), undo: E.S.undo.length }; });
    check("Layer ▸ 🖌 Blob Brush (Shift+B, no other command on it): the mode is on", k0.tool === "blob" && !k0.clash.length, k0);
    await draw([[100, 100], [300, 140], [420, 110]]);
    const b1 = await blobs(), p1 = await px([[200, 120], [100, 100], [200, 200]]), u1 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    check("a mouse stroke = ONE new filled shape “Blob” (curves you can edit) in the foreground colour, along the stroke - one undo step", b1.length === 1 && /^Blob:#2080e0:path:\d+$/.test(b1[0]) && +b1[0].split(":")[3] > 6 && p1[0][2] > 180 && p1[0][0] < 80 && p1[1][2] > 180 && p1[2][0] > 240 && u1 === k0.undo + 1, { b1, p1, u1 });
    await draw([[300, 60], [310, 260]]);
    const b2 = await blobs(), p2 = await px([[305, 240], [300, 135]]);
    check("a second stroke in the same colour crossing it = merged: still one shape, now along both strokes", b2.length === 1 && p2[0][2] > 180 && p2[1][2] > 180, { b2, p2 });
    await ev(() => { window.imageEditorInstance.E.S.fg = "#e02020"; });
    await draw([[150, 200], [460, 220]]);
    const b3 = await blobs(), p3 = await px([[400, 218], [306, 212]]);
    check("another colour (red) crossing it = a shape of its own ON TOP - red where it crosses the blue (two shapes now)", b3.length === 2 && b3.some((s) => /:#e02020:/.test(s)) && p3[0][0] > 180 && p3[0][2] < 80 && p3[1][0] > 180 && p3[1][2] < 80, { b3, p3 });
    await draw([[180, 70], [200, 170]], true);
    const p4 = await px([[190, 120], [380, 115]]), b4 = await blobs();
    check("Alt-drag = the blob eraser: a gap cut through the blue shape (white there), the rest stays blue", p4[0][0] > 240 && p4[0][1] > 240 && p4[1][2] > 180 && b4.length === 2, { p4, b4 });
    await p.screenshot({ path: "/tmp/bl3121.png" });
    const sz = await ev(() => { const E = window.imageEditorInstance.E, a = E.blob.opt.size; E.tools.blob.key({ key: "]" }); const b = E.blob.opt.size; E.tools.blob.key({ key: "[" }); return [a, b, E.blob.opt.size]; });
    check("] / [ : the brush bigger / smaller", sz[1] > sz[0] && sz[2] < sz[1], sz);
    const un = await ev(() => { const E = window.imageEditorInstance.E; E.undo(); E.undo(); const g = E.flatten().getContext("2d"); return { n: E.S.layers.filter((l) => l.type === "shape").length, gap: [...g.getImageData(190, 120, 1, 1).data].slice(0, 3) }; });
    check("undo twice: the erase and the red shape taken back (one blue shape, no gap)", un.n === 1 && un.gap[2] > 180 && un.gap[0] < 80, un);
    const esc = await ev(() => { const E = window.imageEditorInstance.E; E.tools.blob.key({ key: "Escape" }); return E.S.tool; });
    check("Esc: done", esc !== "blob", esc);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + (e.stack || e.message)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
