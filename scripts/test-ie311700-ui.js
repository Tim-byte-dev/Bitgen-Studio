#!/usr/bin/env node
/* bitGen Studio 3.117.0 against the RUNNING app (+ a real browser): a grown gradient fill keeps its gradient out to the edge;
 * the document SVG export writes a stack with effects as vectors (rendered back by the browser: the same picture); a TYPE
 * layer gets an outline (＋ Outline in the panel) around its letters and exports as a picture; a Live Paint group with a
 * vector line keeps the line's arrowhead when its middle edge is coloured. Screenshot /tmp/ap3117.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.appearance && window.PCAppear.textStack, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      E.openDoc(800, 500, "ap3117.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500); });
      E.structOp("layers", () => {
        const R = E.makeLayer("Box", S.w, S.h, "shape"); R.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 100, y: 120, w: 240, h: 160, fill: "#3060ff", fillOn: true, stroke: "#000000", strokeW: 4, strokeOn: true, radius: 0, radii: null,
          appear: [{ k: "fill", on: true, c: "#ff0000", g: { type: "linear", angle: 0, c1: "#ff0000", c2: "#0000ff" }, off: 24 }, { k: "fill", on: true, c: "#000000", a: 0.6, dx: 14, dy: 14, blur: 4 }, { k: "base-fill", on: true }, { k: "stroke", on: true, c: "#00c000", w: 4, off: 10 }, { k: "base-stroke", on: true }] });
        D.rasterize(R); S.layers.push(R);
        const T = E.makeLayer("Title", S.w, S.h, "text"); T.text = Object.assign({}, D.TEXT_DEFAULT, { str: "HELLO", x: 430, y: 160, size: 90, color: "#202020", font: "Arial, sans-serif", weight: 700 }); D.rasterize(T); S.layers.push(T);
        S.active = S.layers.indexOf(R);
      });
    });
    const px = (pts) => ev((pts) => { const g = window.imageEditorInstance.E.flatten().getContext("2d"); return pts.map(([x, y]) => [...g.getImageData(x, y, 1, 1).data]); }, pts);
    // 1. the grown gradient
    const g1 = await px([[84, 200], [356, 200], [220, 104]]);
    check("a fill grown 24 px with a red -> blue gradient: its left edge red, its right edge blue (no flat red ring)", g1[0][0] > 180 && g1[0][2] < 90 && g1[1][2] > 180 && g1[1][0] < 90, g1);
    // 2. the SVG export: the stack as vectors, the browser's own rendering of it = the canvas
    const sv = await ev(async () => { const E = window.imageEditorInstance.E, pages = await E.dtpOut.pagesOut({}), svg = window.PCDtpOut.buildSvg(pages[0]); return svg; });
    check("SVG export: the Box with effects is vector (blur filter, mask, gradient) - not a picture; the type is a picture of its own", /feGaussianBlur/.test(sv) && /<mask id="apm/.test(sv) && /<linearGradient id="apg/.test(sv) && (sv.match(/<image /g) || []).length === 1, { images: (sv.match(/<image /g) || []).length, len: sv.length });
    const cmp = await ev(async (svg) => {
      const E = window.imageEditorInstance.E, im = new Image(); im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); await im.decode();
      const c = document.createElement("canvas"); c.width = 800; c.height = 500; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, 800, 500); g.drawImage(im, 0, 0, 800, 500);
      const f = E.flatten().getContext("2d"), pts = [[84, 200], [356, 200], [220, 200], [220, 96], [366, 300], [100 - 10, 200]];
      return pts.map(([x, y]) => [[...g.getImageData(x, y, 1, 1).data].slice(0, 3), [...f.getImageData(x, y, 1, 1).data].slice(0, 3)]);
    }, sv);
    const diff = cmp.map(([a, b]) => Math.max(...a.map((v, i) => Math.abs(v - b[i]))));
    check("…the browser draws the exported SVG like the canvas (grown gradient, blue fill, green ring, the shadow): 6 points within 40", diff.every((d) => d <= 40), { cmp, diff });
    // 3. type: ＋ Outline in the panel (fg red) around the letters
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S; E.setActive(S.layers.findIndex((l) => l.name === "Title")); S.fg = "#ff0000"; E.ui.run("win.appearance"); });
    await p.waitForTimeout(200);
    const t0 = await ev(() => { const L = window.imageEditorInstance.E.layer(), g = L.canvas.getContext("2d"), d = g.getImageData(0, 0, 800, 500).data; let n = 0, red = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] > 128) n++; if (d[i + 3] > 128 && d[i] > 200 && d[i + 1] < 70) red++; } return { n, red, row: (document.querySelector("#pcApDlg [data-ai]") || {}).textContent || "" }; });
    await p.click("#apStroke"); await p.waitForTimeout(400);
    const t1 = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), g = L.canvas.getContext("2d"), d = g.getImageData(0, 0, 800, 500).data; let n = 0, red = 0, redNextToDark = 0; const at = (i) => d[i] < 90 && d[i + 1] < 90 && d[i + 2] < 90 && d[i + 3] > 128;
      for (let i = 0; i < d.length; i += 4) { if (d[i + 3] > 128) n++; if (d[i + 3] > 128 && d[i] > 200 && d[i + 1] < 70) { red++; const x = (i / 4) % 800; for (const j of [i - 8, i + 8, i - 3200 * 2, i + 3200 * 2]) if (j >= 0 && j < d.length && at(j)) { redNextToDark++; break; } } }
      return { n, red, redNextToDark, ap: L.text.appear.map((i) => i.k + (i.c || "")).join(), rows: document.querySelectorAll("#pcApDlg [data-ai]").length }; });
    check("type: the panel shows “Type (as it is)”; ＋ Outline (a click) puts a red outline round every letter (more covered, red along the dark letters' edges), one item more", /Type \(as it is\)/.test(t0.row) && t0.red === 0 && t1.ap === "base-fill,stroke#ff0000" && t1.rows === 2 && t1.n > t0.n + 200 && t1.red > 300 && t1.redNextToDark > 100, { t0, t1 });
    const sv2 = await ev(async () => { const E = window.imageEditorInstance.E, pages = await E.dtpOut.pagesOut({}); const pg = pages[0], ti = pg.layers.find((l) => /Title/.test(l.name)); return ti && ti.items.map((i) => i.t).join(); });
    check("…a type layer with a stack exports as its letters' outlines - vectors (3.119.0; was a picture in 3.117.0)", sv2 === "vec", sv2);
    const un = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(); E.undo(); return L.text.appear == null || L.text.appear.length === 1; });
    check("undo: the outline goes", un === true);
    // 4. Live Paint with a vector line: its triangle head stays when its middle edge is coloured
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D, Q = window.PCPath, d = document.getElementById("pcApDlg"); if (d) E.appearance.panel();
      E.structOp("lp", () => {
        const B = E.makeLayer("Frame", S.w, S.h, "shape"); B.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 480, y: 280, w: 260, h: 160, fill: "#ffd000", fillOn: true, stroke: "#000000", strokeW: 4, strokeOn: true, radius: 0, radii: null }); D.rasterize(B); S.layers.push(B);
        const V = E.makeLayer("Arrow", S.w, S.h, "shape"); V.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "path", path: { subs: [{ closed: false, op: "add", pts: [Q.anchor(610, 250), Q.anchor(610, 480)] }] }, fillOn: false, strokeOn: true, stroke: "#000000", strokeW: 6, line: { style: "solid", cap: "round", join: "round", start: "none", end: "triangle", asize: 4 } });
        Q.syncShape(V.shape); D.rasterize(V); S.layers.push(V); S.picks = [B.id, V.id]; S.active = S.layers.indexOf(V);
      });
      E.livePaint.opt.paint = "both"; E.livePaint.opt.fillKind = "colour"; E.ui.run("layer.livepaint");
    });
    const h0 = await px([[616, 460]]);
    const ok4 = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, F = S.layers.find((l) => l.lpaint && S.layers.some((x) => x.name === "Arrow" && x.parent === l.parent)), k = E.livePaint.edgeAt(F, 610, 360, 3); if (k < 0) return "no edge"; E.livePaint.paintEdge(F, k, "#ff0000"); return "ok"; });
    const h1 = await px([[616, 460], [610, 360], [610, 265]]);
    check("Live Paint: a vector line's middle edge coloured red - the line's triangle head (past the box) is still drawn, the edge red, the top edge black", ok4 === "ok" && h0[0][0] < 80 && h1[0][0] < 80 && h1[1][0] > 200 && h1[1][1] < 70 && h1[2][0] < 80, { ok4, h0, h1 });
    const ex = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, F = S.layers.find((l) => l.lpaint && S.layers.some((x) => x.name === "Arrow" && x.parent === l.parent)); E.livePaint.expand(F); return S.layers.filter((l) => /^Arrow edge \d+$/.test(l.name)).map((l) => (l.shape.line ? l.shape.line.end : "-") + ":" + l.shape.stroke).join(); });
    const h2 = await px([[616, 460], [610, 360]]);
    check("…⤓ Expand: 3 edge lines, still vector lines - only the last one has the triangle; the picture the same", ex === "none:#000000,none:#ff0000,triangle:#000000" && h2[0][0] < 80 && h2[1][0] > 200, { ex, h2 });
    await p.screenshot({ path: "/tmp/ap3117.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + (e.stack || e.message)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
