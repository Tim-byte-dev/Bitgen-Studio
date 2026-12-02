#!/usr/bin/env node
/* bitGen Studio 3.122.0 against the RUNNING app (+ a real browser): the Blob Brush with a pen's pressure (thin where light,
 * full where hard; Pressure off = even) and inside a Live Paint group (the blob joins the group and cuts its regions;
 * same-colour blobs in it merge; the eraser cuts the group's own shapes). Screenshot /tmp/bl3122.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.blob && window.imageEditorInstance.E.livePaint, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(800, 500, "bl3122.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500); }); E.S.fg = "#2080e0"; E.blob.opt.size = 30; E.blob.opt.pressure = true; E.ui.run("layer.blobbrush"); });
    // a pen stroke, light (0.05) at the left to hard (1) at the right - through the tool with pen events
    const pen = (pts, alt) => ev(([pts, alt]) => { const E = window.imageEditorInstance.E, T = E.tools.blob, ev = (p) => ({ pointerType: "pen", pressure: p, buttons: 1, button: 0, tiltX: 0, tiltY: 0, altKey: !!alt, clientX: 0, clientY: 0, timeStamp: performance.now() });
      T.down(ev(pts[0][2]), pts[0][0], pts[0][1]); for (const [x, y, pr] of pts.slice(1)) T.move(ev(pr), x, y); T.up(ev(0), pts[pts.length - 1][0], pts[pts.length - 1][1]); }, [pts, alt]);
    const line = (x0, x1, y, p0, p1, n) => { const o = []; for (let k = 0; k <= n; k++) o.push([x0 + (x1 - x0) * k / n, y, p0 + (p1 - p0) * k / n]); return o; };
    const thick = (x, y0, y1) => ev(([x, y0, y1]) => { const g = window.imageEditorInstance.E.flatten().getContext("2d"); let n = 0; for (let y = y0; y <= y1; y++) { const d = g.getImageData(x, y, 1, 1).data; if (d[2] > 150 && d[0] < 120) n++; } return n; }, [x, y0, y1]);
    await pen(line(100, 400, 100, 0.05, 1, 60));
    const t1 = [await thick(110, 60, 140), await thick(250, 60, 140), await thick(390, 60, 140)];
    check("a pen stroke light -> hard: thin at the start (about 20 % of 30), growing to the full 30 at the end", t1[0] >= 4 && t1[0] <= 10 && t1[1] > t1[0] + 5 && Math.abs(t1[2] - 30) <= 3, t1);
    await ev(() => { window.imageEditorInstance.E.blob.opt.pressure = false; window.imageEditorInstance.E.S.fg = "#2080e1"; });
    await pen(line(100, 400, 200, 0.05, 1, 60));
    const t2 = [await thick(110, 160, 240), await thick(390, 160, 240)];
    check("…Pressure off: the same stroke is even (30 all along)", Math.abs(t2[0] - 30) <= 3 && Math.abs(t2[1] - 30) <= 3, t2);
    // Live Paint: a box with a line through it made Live Paint; a green blob painted in its left region joins the group
    const lp = await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      E.structOp("lp", () => {
        const R = E.makeLayer("Box", S.w, S.h, "shape"); R.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 460, y: 260, w: 300, h: 200, fill: "#ffd000", fillOn: true, stroke: "#000000", strokeW: 3, strokeOn: true, radius: 0, radii: null }); D.rasterize(R); S.layers.push(R);
        const Ln = E.makeLayer("Line", S.w, S.h, "shape"); Ln.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "line", x: 610, y: 240, w: 0, h: 240, fill: "#000000", stroke: "#000000", strokeW: 3, strokeOn: true }); D.rasterize(Ln); S.layers.push(Ln);
        S.picks = [R.id, Ln.id]; S.active = S.layers.indexOf(Ln);
      });
      E.ui.run("layer.livepaint"); const F = S.layers.find((l) => l.lpaint), n0 = E.livePaint.state(F).R.list.filter((r) => !r.outside && !r.speck).length;
      E.tools.livepaint.key({ key: "Escape" }); E.ui.run("layer.blobbrush"); S.fg = "#00a040"; E.blob.opt.pressure = true; return { n0, gid: F.parent };
    });
    await pen([[500, 340, 1], [540, 350, 1], [570, 360, 1]]);
    const l1 = await ev((gid) => { const E = window.imageEditorInstance.E, S = E.S, F = S.layers.find((l) => l.lpaint), B = S.layers.filter((l) => l.name === "Blob" && l.shape.fill === "#00a040"); return { n: B.length, inG: B.every((b) => b.parent === gid), regions: E.livePaint.state(F).R.list.filter((r) => !r.outside && !r.speck).length }; }, lp.gid);
    check("a blob painted inside a Live Paint group's region joins the group (its outline cuts a new region there)", l1.n === 1 && l1.inG && l1.regions === lp.n0 + 1, { lp, l1 });
    await pen([[560, 360, 1], [590, 400, 1]]);
    const l2 = await ev((gid) => { const S = window.imageEditorInstance.E.S; return S.layers.filter((l) => l.name === "Blob" && l.shape.fill === "#00a040" && l.parent === gid).length; }, lp.gid);
    check("…a second green stroke touching it, in the group = merged (still one green blob in the group)", l2 === 1, l2);
    const before = await ev(() => JSON.stringify(window.imageEditorInstance.E.S.layers.find((l) => l.name === "Box").shape.path || null));
    await pen([[700, 250, 1], [720, 275, 1]], true);
    const l3 = await ev((b) => { const E = window.imageEditorInstance.E, S = E.S, X = S.layers.find((l) => l.name === "Box"); return { changed: JSON.stringify(X.shape.path || null) !== b, kind: X.shape.kind, fillOn: X.shape.fillOn }; }, before);
    check("…Alt-drag (the eraser) across the group's box corner cuts the box's own outline (a Live Paint shape - no fill of its own)", l3.changed && l3.kind === "path" && l3.fillOn === false, l3);
    await p.screenshot({ path: "/tmp/bl3122.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + (e.stack || e.message)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
