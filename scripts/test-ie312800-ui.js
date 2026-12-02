#!/usr/bin/env node
/* bitGen Studio 3.128.0 against the RUNNING app (+ a real browser): 🔁 Pattern's Scatter brush and Pattern brush - leaves
 * strewn along a curve, a two-colour tile bent along a line, both following their path when its nodes move (live), the
 * dialog's rows for each type. Screenshots /tmp/pb3128a.png (the dialog), /tmp/pb3128b.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.repeat && window.imageEditorInstance.E.pathBrush, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D, Q = window.PCPath;
      E.openDoc(700, 420, "pb3128.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 700, 420); });
      const node = (x, y) => ({ x, y, ix: x, iy: y, ox: x, oy: y });
      E.structOp("layers", () => {
        const leaf = E.makeLayer("Leaf", S.w, S.h, "shape"); leaf.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "ellipse", x: 20, y: 20, w: 30, h: 14, fill: "#20a040", fillOn: true, strokeOn: false }); D.rasterize(leaf); S.layers.push(leaf);
        const tile = E.makeLayer("Tile", S.w, S.h); const g = tile.canvas.getContext("2d"); g.fillStyle = "#e02020"; g.fillRect(100, 20, 30, 20); g.fillStyle = "#2040e0"; g.fillRect(130, 20, 30, 20); S.layers.push(tile);
        const mkPath = (n, pts) => { const L = E.makeLayer(n, S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "path", path: { subs: [{ closed: false, op: "add", pts: pts.map(([x, y]) => node(x, y)) }] }, fillOn: false, strokeOn: true, strokeW: 1, stroke: "#999999" }); Q.syncShape(L.shape); D.rasterize(L); S.layers.push(L); return L; };
        mkPath("Curve", [[60, 150], [200, 110], [340, 150], [480, 110], [620, 150]]); mkPath("Line", [[60, 320], [600, 320]]);
      });
      const by = (n) => S.layers.find((l) => l.name === n);
      window.__sc = E.repeat.make(by("Leaf"), { k: "shape", id: by("Curve").id }, { type: "scatter", spacing: 150, sizeLo: 70, sizeHi: 130, scatter: 40, rotRand: 25, seed: 5, hideSrc: true, hidePath: false });
      window.__br = E.repeat.make(by("Tile"), { k: "shape", id: by("Line").id }, { type: "brush", fit: "stretch", hideSrc: true, hidePath: false });
      E.refresh();
    });
    const info = () => ev(() => { const S = window.imageEditorInstance.E.S; return S.layers.filter((l) => l.repeat).map((l) => ({ name: l.name, type: l.repeat.o.type, live: l.repeat.o.live })); });
    const lpx = (name, x, y) => ev(([name, x, y]) => { const S = window.imageEditorInstance.E.S, L = S.layers.find((l) => l.name === name); return Array.from(L.canvas.getContext("2d").getImageData(x, y, 1, 1).data); }, [name, x, y]);
    const count = (name, x0, y0, x1, y1, f) => ev(([name, a, b2, c, d, f]) => { const S = window.imageEditorInstance.E.S, L = S.layers.find((l) => l.name === name); const D = L.canvas.getContext("2d").getImageData(a, b2, c - a, d - b2).data; const fn = new Function("r", "g", "b", "al", "return " + f); let n = 0; for (let i = 0; i < D.length; i += 4) if (fn(D[i], D[i + 1], D[i + 2], D[i + 3])) n++; return n; }, [name, x0, y0, x1, y1, f]);
    const L0 = await info();
    check("🔁 Scatter brush of Leaf along Curve + Pattern brush of Tile along Line: two layers, live on", L0.length === 2 && L0.some((x) => x.type === "scatter" && x.live) && L0.some((x) => x.type === "brush" && x.live), L0);
    const scName = L0.find((x) => x.type === "scatter").name, brName = L0.find((x) => x.type === "brush").name;
    const nearCurve = await count(scName, 40, 80, 660, 190, "al > 100 && g > r"), farAway = await count(scName, 40, 220, 660, 400, "al > 100");
    check("...the leaves strewn along the curve (green near it), none far from it", nearCurve > 1500 && farAway === 0, { nearCurve, farAway });
    const red = await count(brName, 60, 305, 600, 335, "al > 200 && r > 180 && b < 80"), blue = await count(brName, 60, 305, 600, 335, "al > 200 && b > 180 && r < 80");
    const stripe = []; for (let x = 70; x < 600; x += 30) stripe.push((await lpx(brName, x, 320))[0] > 150 ? "r" : "b");
    check("...the tile bent along the line: red and blue halves taking turns all the way (540 px = 9 tiles of 60), 20 high", red > 4000 && blue > 4000 && /^(rb)+r?$/.test(stripe.join("")) && (await lpx(brName, 300, 331))[3] === 0, { red, blue, stripe: stripe.join("") });
    await p.screenshot({ path: "/tmp/pb3128b.png" });
    // live: the line's end node moved up - the brush follows
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S, L = S.layers.find((l) => l.name === "Line"); E.setLayer(L, "move the node", () => { const a = L.shape.path.subs[0].pts[1]; a.y = a.iy = a.oy = 200; window.PCPath.syncShape(L.shape); E.D.rasterize(L); }); E.renderLayers(); });
    const after = await count(brName, 560, 300, 600, 340, "al > 200"), raised = await count(brName, 560, 190, 610, 230, "al > 200");
    check("live: the line's end raised to y 200 - the Pattern brush follows (nothing left at the old end, the tile up there)", after < 50 && raised > 300, { after, raised });
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S, L = S.layers.find((l) => l.name === "Leaf"); E.setLayer(L, "recolour", () => { L.shape.fill = "#ff00ff"; E.D.rasterize(L); }); E.renderLayers(); });
    const pink = await count(scName, 40, 80, 660, 190, "al > 100 && r > 200 && b > 200 && g < 80");
    check("live: the leaf recoloured magenta - the scattered copies too", pink > 1500, pink);
    await ev(() => { const E = window.imageEditorInstance.E; E.undo(); E.renderLayers(); });
    const green = await count(scName, 40, 80, 660, 190, "al > 100 && g > r");
    check("undo the recolour: the copies green again (they follow the shape back)", green > 1500, green);
    // the dialog: the rows for each type
    await ev((n) => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((l) => l.name === n)); E.repeat.dialog(); }, scName);
    await p.waitForTimeout(300);
    const dl = await ev(() => { const v = (s) => { const e = document.querySelector(s); return e ? getComputedStyle(e).display !== "none" : null; }; const t = document.getElementById("paType");
      const a = { type: t.value, scat: v(".paScat"), brush: v(".paBrush"), num: v(".paNum"), seed: document.getElementById("paSeed").value };
      t.value = "brush"; t.dispatchEvent(new Event("change")); const bb = { scat: v(".paScat"), brush: v(".paBrush"), tileOpts: document.querySelectorAll("#paTile option").length };
      return { a, bb }; });
    await p.screenshot({ path: "/tmp/pb3128a.png" });
    check("🔁 Pattern… on the scatter layer: Scatter brush with its row (seed 5), no Number; switched to Pattern brush: the tile / fit row instead",
      dl.a.type === "scatter" && dl.a.scat && !dl.a.brush && !dl.a.num && dl.a.seed === "5" && !dl.bb.scat && dl.bb.brush && dl.bb.tileOpts >= 1, dl);
    await ev(() => { const c = [...document.querySelectorAll(".kxdlg button")].find((x) => /cancel/i.test(x.textContent)); if (c) c.click(); });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the test ran", false, String(e.stack || e).slice(0, 600)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
