#!/usr/bin/env node
/* bitGen Studio 3.106.0 against the RUNNING app (+ a real browser): Layer ▸ Trace Picture - a picture layer (a red ring,
 * a blue box, a black line on white) traced in colour (a shape a colour, the ring's hole kept, the white left out), as
 * an outline, and as centrelines; ✎ ControlNet line art with no ComfyUI = says so and traces the picture as it is; one
 * undo step. Screenshot /tmp/trace3106.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.trace, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S;
      E.openDoc(800, 500, "trace3106.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500); });
      E.structOp("pic", () => {
        const P = E.makeLayer("Logo", S.w, S.h, "pixel"), g = P.canvas.getContext("2d");
        g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500);
        g.fillStyle = "#d02020"; g.beginPath(); g.arc(200, 250, 150, 0, 7); g.fill(); g.fillStyle = "#ffffff"; g.beginPath(); g.arc(200, 250, 70, 0, 7); g.fill();
        g.fillStyle = "#2040c0"; g.fillRect(450, 100, 250, 150);
        g.strokeStyle = "#000000"; g.lineWidth = 8; g.beginPath(); g.moveTo(420, 380); g.lineTo(760, 420); g.stroke();
        S.layers.push(P); S.active = S.layers.indexOf(P);
      });
    });
    const menu = await ev(() => window.imageEditorInstance.E.ui.MENUS.find(([x]) => x === "Layer")[1].includes("layer.trace"));
    await ev(() => window.imageEditorInstance.E.trace.dialog());
    const dlg = await ev(() => ({ modes: [...document.getElementById("trMode").options].map((o) => o.value).join(), title: document.querySelector("#pcTraceDlg div").textContent }));
    check("Layer ▸ Trace Picture…: Colour / Outline / Detailed (3.319.0) / Centreline, for the picked layer", menu && dlg.modes === "colour,outline,detailed,centre" && /Logo/.test(dlg.title), dlg);
    const u0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await ev(() => { const $ = (i) => document.getElementById(i); $("trMode").value = "colour"; $("trColors").value = "4"; $("trWhite").checked = true; $("trHide").checked = true; $("trLineart").checked = false; $("trGo").click(); });
    await p.waitForFunction(() => window.imageEditorInstance.E.S.layers.some((l) => /^Traced/.test(l.name)), null, { timeout: 60000 });
    const t1 = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, G = S.layers.find((l) => /^Traced/.test(l.name)), kids = S.layers.filter((l) => l.parent === G.id); return { n: kids.length, cols: kids.map((k) => k.shape.fill), subs: kids.map((k) => k.shape.path.subs.length), hidden: S.layers.find((l) => l.name === "Logo").visible === false, undo: S.undo.length }; });
    const near = (hx, rgb) => { const n = parseInt(hx.slice(1), 16); return Math.abs(((n >> 16) & 255) - rgb[0]) < 40 && Math.abs(((n >> 8) & 255) - rgb[1]) < 40 && Math.abs((n & 255) - rgb[2]) < 40; };
    check("Colour (4 colours, white left out): a group of vector shapes - the red, the blue and the black, no white; the picture hidden; one undo step", t1.n >= 3 && t1.cols.some((c) => near(c, [208, 32, 32])) && t1.cols.some((c) => near(c, [32, 64, 192])) && t1.cols.some((c) => near(c, [0, 0, 0])) && !t1.cols.some((c) => near(c, [255, 255, 255])) && t1.hidden && t1.undo === u0 + 1, t1);
    const px = await ev(() => { const g = window.imageEditorInstance.E.flatten().getContext("2d"), at = (x, y) => [...g.getImageData(x, y, 1, 1).data]; return { ring: at(200, 130), hole: at(200, 250), box: at(575, 175) }; });
    check("…the traced ring is red with its hole open (white shows through), the box blue", px.ring[0] > 180 && px.ring[2] < 80 && px.hole[0] > 240 && px.hole[1] > 240 && px.box[2] > 150 && px.box[0] < 80, px);
    await p.screenshot({ path: "/tmp/trace3106.png" });
    await ev(() => window.imageEditorInstance.E.undo());
    const und = await ev(() => { const S = window.imageEditorInstance.E.S; return { g: S.layers.some((l) => /^Traced/.test(l.name)), vis: S.layers.find((l) => l.name === "Logo").visible !== false }; });
    check("undo: the traced group gone, the picture back", !und.g && und.vis, und);
    // outline + centreline
    const ol = await ev(async () => { const E = window.imageEditorInstance.E, S = E.S; E.setActive(S.layers.findIndex((l) => l.name === "Logo")); const G = await E.trace.trace({ mode: "outline", smooth: 50, detail: 2, hide: false }); const kids = S.layers.filter((l) => l.parent === G.id); return { n: kids.length, fill: kids[0].shape.fill }; });
    check("Outline: one black shape (the dark parts)", ol.n === 1 && ol.fill === "#000000", ol);
    const cl = await ev(async () => { const E = window.imageEditorInstance.E, S = E.S; E.structOp("sketch", () => { const K = E.makeLayer("Sketch", S.w, S.h, "pixel"), g = K.canvas.getContext("2d"); g.strokeStyle = "#000"; g.lineWidth = 8; g.beginPath(); g.moveTo(420, 380); g.lineTo(760, 420); g.moveTo(100, 450); g.lineTo(300, 300); g.stroke(); S.layers.push(K); S.active = S.layers.length - 1; }); const G = await E.trace.trace({ mode: "centre", smooth: 50, detail: 3, hide: false }); const k = S.layers.find((l) => l.parent === G.id); const longest = k.shape.path.subs.map((s) => Math.hypot(s.pts[s.pts.length - 1].x - s.pts[0].x, s.pts[s.pts.length - 1].y - s.pts[0].y)).sort((a, b) => b - a)[0]; return { stroke: k.shape.strokeOn, w: k.shape.strokeW, fillOn: k.shape.fillOn, longest }; });
    check("Centreline on a line drawing: strokes (no fill) with the lines' width (~8 px); the long line one stroke ~340 px long", cl.stroke && !cl.fillOn && cl.w >= 5 && cl.w <= 12 && cl.longest > 300, cl);
    const la = await ev(async () => { const E = window.imageEditorInstance.E, S = E.S; E.setActive(S.layers.findIndex((l) => l.name === "Logo")); const n0 = S.layers.length; const G = await E.trace.trace({ mode: "centre", lineart: true, hide: false }); return { made: !!G && S.layers.length > n0, said: E.trace.lastError || "" }; });
    check("✎ ControlNet line art first, with no ComfyUI here: it says why and traces the picture as it is", la.made && la.said.length > 5, la);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
