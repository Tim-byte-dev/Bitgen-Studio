#!/usr/bin/env node
/* bitGen Studio 3.310.0 against the RUNNING app (+ a real browser): ALIGNMENT BY WHAT IS REALLY DRAWN in the 🖼 image editor - Tim: "it
 * wasn't only reflection aligment, all the text and shapes and layers did it. please fix the alignment for all of them".
 * E.dockers.inkBox (pcdockers.js) = a layer's pixels' exact extent. A text "Typography" (its line box is wider / taller than its
 * letters), a rectangle with a 20 px outline (its geometry box is 10 px inside what it draws), a group of both: Align & Distribute ▸
 * left / top to the page edge = their LETTERS / OUTLINE touch the edge; centre to the page = the letters centred; Layer ▸ Align
 * (alignLayer) the same; distribute spacing = equal gaps between what they draw; the Move tool's snapping box is the drawn one. */
"use strict";
const path = require("path"), fs = require("fs");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const GU = fs.readFileSync(path.join(__dirname, "..", "ext", "imageeditdock", "pcguides.js"), "utf8");
check("pcguides: the Move tool snaps the box it really draws (moveStart and the other layers' boxes)", /box: \(E\.dockers\.inkBox \|\| E\.dockers\.boxOf\)\(L\), L \} : null; return p; \}/.test(GU) && /const b = \(E\.dockers\.inkBox \|\| E\.dockers\.boxOf\)\(L\); if/.test(GU));
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); return; }
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.dockers && window.imageEditorInstance.E.dockers.inkBox, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    const r = await ev(() => {
      const E = window.imageEditorInstance.E, D = window.PCDoc, S = E.S, out = {}, K = E.dockers;
      E.openDoc(1000, 600, "align3310.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 1000, 600); });
      const T = E.makeLayer("Typography", 1000, 600, "text"); T.text = Object.assign({}, D.TEXT_DEFAULT, { str: "Typography", x: 120, y: 90, size: 80, color: "#202020" }); D.rasterize(T); E.addLayer(T, "Typography");
      const B = E.makeLayer("Framed", 1000, 600, "shape"); B.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 400, y: 300, w: 200, h: 120, fill: "#3080ff", fillOn: true, strokeOn: true, stroke: "#000000", strokeW: 20 }); D.rasterize(B); E.addLayer(B, "Framed");
      const ink = (L) => { const q = K.inkBox(L); return [q.x, q.y, q.x + q.w, q.y + q.h]; }, box = (L) => { const q = K.boxOf(L); return [Math.round(q.x), Math.round(q.y), Math.round(q.x + q.w), Math.round(q.y + q.h)]; };
      out.before = { tInk: ink(T), tBox: box(T), bInk: ink(B), bBox: box(B) };
      // Align ▸ left / top to the page edge: both picked
      S.picks = [T.id, B.id]; E.setActive(S.layers.indexOf(B)); K.settings.alignTo = "page-edge";
      K.doAlign("left"); K.doAlign("top");
      out.edge = { t: ink(T), b: ink(B) };
      // centre to the page
      K.settings.alignTo = "page-center"; K.doAlign("hcenter"); K.doAlign("vcenter");
      out.centre = { t: ink(T), b: ink(B) };
      // Layer ▸ Align (one layer, to the canvas): the text alone, right / bottom
      S.picks = []; E.setActive(S.layers.indexOf(T)); E.alignLayer("right"); E.alignLayer("bottom");
      out.layer = { t: ink(T) };
      // distribute spacing between three: the text, the framed box and a plain box spread out
      const C = E.makeLayer("Plain", 1000, 600, "shape"); C.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 820, y: 20, w: 100, h: 60, fill: "#ff3030", fillOn: true, strokeOn: false }); D.rasterize(C); E.addLayer(C, "Plain");
      K.settings.alignTo = "page-edge"; S.picks = [T.id, B.id, C.id]; E.setActive(S.layers.indexOf(T)); K.doAlign("left");
      const tw = ink(T)[2] - ink(T)[0]; S.picks = [B.id]; E.setActive(S.layers.indexOf(B)); E.dockers.xformLayer && 0;
      // spread them by hand along x: the text at 0, the box after it, the plain box at the right edge
      const moveTo = (L, x) => { const q = ink(L); E.shiftLayer(L, Math.round(x - q[0]), 0); D.rasterize(L); };
      moveTo(B, tw + 50); moveTo(C, 1000 - (ink(C)[2] - ink(C)[0]));
      S.picks = [T.id, B.id, C.id]; K.settings.distOver = "selection"; K.doDistribute("hspace");
      const a = ink(T), bb = ink(B), c = ink(C); out.dist = { gaps: [bb[0] - a[2], c[0] - bb[2]] };
      return out;
    });
    const t0 = r.before;
    check("the test's text: its line box (the handles) is wider / taller than its letters; the framed box draws 10 px outside its geometry", (t0.tBox[1] < t0.tInk[1] - 3 || t0.tBox[3] > t0.tInk[3] + 3) && Math.abs(t0.bInk[0] - (t0.bBox[0] - 10)) <= 1 && Math.abs(t0.bInk[3] - (t0.bBox[3] + 10)) <= 1, t0);
    check("Align ▸ left + top to the page edge: the LETTERS and the OUTLINE touch the edge (x 0, y 0)", r.edge.t[0] === 0 && r.edge.t[1] === 0 && r.edge.b[0] === 0 && r.edge.b[1] === 0, r.edge);
    const mid = (q) => [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2];
    check("Align ▸ centre to the page: what each draws is centred (500, 300 within a pixel)", mid(r.centre.t).every((v, i) => Math.abs(v - [500, 300][i]) <= 1) && mid(r.centre.b).every((v, i) => Math.abs(v - [500, 300][i]) <= 1), { t: mid(r.centre.t), b: mid(r.centre.b) });
    check("Layer ▸ Align right + bottom (one layer): the letters end at the picture's edge (1000, 600)", r.layer.t[2] === 1000 && r.layer.t[3] === 600, r.layer);
    check("Distribute ▸ spacing: equal gaps between what they draw (within a pixel)", Math.abs(r.dist.gaps[0] - r.dist.gaps[1]) <= 1 && r.dist.gaps[0] > 0, r.dist);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
