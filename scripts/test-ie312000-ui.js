#!/usr/bin/env node
/* bitGen Studio 3.120.0 against the RUNNING app (+ a real browser): the Shaper - a rough rectangle, oval and line drawn with
 * the mouse become clean ones; a scribble across two overlapping shapes merges the parts it crosses, one inside a single
 * part cuts it away; the Join tool - a scrub where two open ends cross joins them trimmed, a scrub between one path's
 * ends closes it. Each one undo step. Screenshot /tmp/sh3120.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.shaper, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D, Q = window.PCPath;
      E.openDoc(900, 560, "sh3120.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 900, 560); });
      E.structOp("layers", () => {
        const mk = (n, x, y, c) => { const R = E.makeLayer(n, S.w, S.h, "shape"); R.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "ellipse", x, y, w: 160, h: 160, fill: c, fillOn: true, strokeOn: false }); D.rasterize(R); S.layers.push(R); };
        mk("Red", 40, 330, "#e02020"); mk("Blue", 150, 330, "#2040e0");
        const ln = (n, pts) => { const L = E.makeLayer(n, S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "path", path: { subs: [{ closed: false, op: "add", pts: pts.map(([x, y]) => Q.anchor(x, y)) }] }, fillOn: false, strokeOn: true, stroke: "#000000", strokeW: 4 }); Q.syncShape(L.shape); D.rasterize(L); S.layers.push(L); };
        ln("A", [[480, 80], [660, 80]]); ln("B", [[640, 60], [640, 240]]);
        ln("C", [[470, 330], [700, 330], [700, 500], [480, 320]]);
        S.active = 0;
      });
    });
    const XY = (x, y) => ev(([x, y]) => { const E = window.imageEditorInstance.E, S = E.S, r = E.stage.getBoundingClientRect(); return [r.left + S.panX + x * S.zoom, r.top + S.panY + y * S.zoom]; }, [x, y]);
    async function draw(pts) { const s = []; for (const [x, y] of pts) s.push(await XY(x, y)); await p.mouse.move(s[0][0], s[0][1]); await p.mouse.down(); for (let i = 1; i < s.length; i++) await p.mouse.move(s[i][0], s[i][1]); await p.mouse.up(); await p.waitForTimeout(250); }
    let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647 - 0.5) * 2; };
    const along = (C, close, step, jit) => { const o = [], L = close ? C.concat([C[0]]) : C; for (let i = 0; i + 1 < L.length; i++) { const [a, b] = [L[i], L[i + 1]], n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let k = 0; k < n; k++) o.push([a[0] + (b[0] - a[0]) * k / n + rnd() * jit, a[1] + (b[1] - a[1]) * k / n + rnd() * jit]); } o.push(close ? [L[L.length - 1][0] + 3, L[L.length - 1][1] + 2] : L[L.length - 1]); return o; };
    const keys = await ev(() => { const E = window.imageEditorInstance.E, k = E.ui.CMD.get("layer.shaper").key; E.ui.run("layer.shaper"); return { tool: E.S.tool, clash: [...E.ui.CMD.values()].filter((c) => c.key === k && c.id !== "layer.shaper").map((c) => c.id), menu: E.ui.MENUS.find(([x]) => x === "Layer")[1].filter((x) => /shaper|jointool/.test(x)).join() }; });
    check("Layer ▸ ✎ Shaper (Shift+N, no other command on it) and ⟗ Join Tool; the Shaper is on", keys.tool === "shaper" && !keys.clash.length && /^layer\.shaper,layer\.jointool/.test(keys.menu), keys);
    const u0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await draw(along([[60, 60], [280, 66], [276, 190], [56, 184]], true, 6, 2.5));
    const r1 = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(); return { name: L.name, kind: L.shape.kind, x: Math.round(L.shape.x), w: Math.round(L.shape.w), undo: E.S.undo.length, tool: E.S.tool }; });
    check("a rough rectangle drawn with the mouse = a clean Rectangle over its box, one undo step, the Shaper stays on", r1.name === "Rectangle" && r1.kind === "rect" && Math.abs(r1.x - 56) < 8 && Math.abs(r1.w - 224) < 14 && r1.undo === u0 + 1 && r1.tool === "shaper", r1);
    const oval = []; for (let k = 0; k <= 70; k++) { const a = k / 70 * Math.PI * 2; oval.push([380 + Math.cos(a) * 60 + rnd() * 2.5, 140 + Math.sin(a) * 45 + rnd() * 2.5]); }
    await draw(oval);
    const r2 = await ev(() => { const L = window.imageEditorInstance.E.layer(); return { name: L.name, kind: L.shape.kind, w: Math.round(L.shape.w), h: Math.round(L.shape.h) }; });
    check("a wobbly oval = a clean Ellipse (about 120 x 90)", r2.kind === "ellipse" && Math.abs(r2.w - 120) < 12 && Math.abs(r2.h - 90) < 12, r2);
    await draw(along([[60, 260], [300, 280]], false, 6, 1.5));
    const r3 = await ev(() => { const L = window.imageEditorInstance.E.layer(); return { name: L.name, kind: L.shape.kind }; });
    check("a rough straight stroke = a clean Line", r3.kind === "line" && r3.name === "Line", r3);
    // scribbles: across the red / blue overlap and the red part = merged; inside the blue-only part = cut
    const zz = (x0, x1, y0, n) => { const o = []; for (let k = 0; k <= n; k++) o.push([k % 2 ? x1 : x0, y0 + k * 7]); return o; };
    const n0 = await ev(() => window.imageEditorInstance.E.S.layers.length);
    await draw(along(zz(90, 175, 380, 9), false, 4, 0.5));
    const s1 = await ev(() => { const S = window.imageEditorInstance.E.S; return { merged: S.layers.filter((l) => / \(merged\)$/.test(l.name)).map((l) => l.name), names: S.layers.map((l) => l.name).join("|") }; });
    check("a scribble across the red part and the red / blue overlap = those parts merged into one shape", s1.merged.length === 1, s1);
    const before = await ev(() => { const g = window.imageEditorInstance.E.flatten().getContext("2d"); return [...g.getImageData(285, 410, 1, 1).data]; });
    await draw(along(zz(260, 300, 390, 6), false, 4, 0.5));
    const after = await ev(() => { const g = window.imageEditorInstance.E.flatten().getContext("2d"); return [...g.getImageData(285, 410, 1, 1).data]; });
    check("a scribble inside the blue-only part = that part cut away (white there now)", before[2] > 180 && before[0] < 80 && after[0] > 240 && after[1] > 240, { before, after });
    // the Join tool
    await ev(() => { const E = window.imageEditorInstance.E; E.tools.shaper.key({ key: "Escape" }); E.ui.run("layer.jointool"); });
    const u1 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await draw([[636, 70], [662, 84], [640, 64], [660, 88]]);
    const j1 = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, A = S.layers.find((l) => l.name === "A"); return { b: S.layers.some((l) => l.name === "B"), pts: A && A.shape.path.subs[0].pts.map((p) => [Math.round(p.x), Math.round(p.y)]), undo: S.undo.length }; });
    check("Join: a scrub where A's end crosses B's start = one path, trimmed at the crossing (480,80) (640,80) (640,240); B gone; one undo step", !j1.b && j1.pts && j1.pts.length === 3 && j1.pts[1][0] === 640 && j1.pts[1][1] === 80 && j1.pts[2][1] === 240 && j1.undo === u1 + 1, j1);
    await draw([[470, 318], [492, 340], [474, 336], [494, 316]]);
    const j2 = await ev(() => { const C = window.imageEditorInstance.E.S.layers.find((l) => l.name === "C"), s = C.shape.path.subs[0]; return { closed: s.closed, n: s.pts.length, first: [Math.round(s.pts[0].x), Math.round(s.pts[0].y)] }; });
    check("Join: a scrub between one path's ends (its end crossing its start) = closed, trimmed to the loop at the crossing (492, 330)", j2.closed && j2.n === 3 && Math.abs(j2.first[0] - 492) < 2 && Math.abs(j2.first[1] - 330) < 2, j2);
    await p.screenshot({ path: "/tmp/sh3120.png" });
    const un = await ev(() => { const E = window.imageEditorInstance.E; E.undo(); E.undo(); const S = E.S; return { b: S.layers.some((l) => l.name === "B"), open: !S.layers.find((l) => l.name === "C").shape.path.subs[0].closed }; });
    check("undo twice: B back, C open again", un.b && un.open, un);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + (e.stack || e.message)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
