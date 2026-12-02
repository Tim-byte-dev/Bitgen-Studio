#!/usr/bin/env node
/* bitGen Studio 3.111.0 against the RUNNING app (+ a real browser): perfect binding (signatures) and creep reach the
 * imposed PDF; a text's and an outline's spot inks become Separation colours; View ▸ Overprint Preview mixes an
 * overprinting layer with what is under it. Screenshot /tmp/print3111.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.dtpOut && window.imageEditorInstance.E.separations, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      E.openDoc(620, 874, "print3111.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 620, 874); });   // A6 at 150 ppi
      E.structOp("layers", () => {
        const R = E.makeLayer("Red", S.w, S.h, "shape"); R.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 0, y: 0, w: 620, h: 300, fill: "#e02020", fillOn: true }); D.rasterize(R); S.layers.push(R);
        const B = E.makeLayer("Deep", S.w, S.h, "shape"); B.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 100, y: 450, w: 400, h: 300, fill: "#101040", fillOn: true }); D.rasterize(B); S.layers.push(B);
      });
    });
    await p.waitForTimeout(300);
    const go = (impose, std) => ev(async ([impose, std]) => { const E = window.imageEditorInstance.E; const r = await E.dtpOut.exportDoc("pdf", { embed: true, save: false, download: false, keepBytes: true, print: { on: true, bleedMm: 3, crop: true, reg: true, slug: false, cmyk: true, press: "coated", std, impose } }); if (!r || !r.bytes) return { r }; const s = new TextDecoder("latin1").decode(r.bytes); return { imposed: r.imposed, spot: r.spot, pages: (s.match(/\/Type \/Page\b/g) || []).length, gold: /\/Separation \/Gold \/DeviceCMYK/.test(s), silver: /\/Separation \/Silver \/DeviceCMYK/.test(s) }; }, [impose, std]);
    // the dialog's new fields
    await ev(() => window.imageEditorInstance.E.dtpOut.dialog());
    const dl = await ev(() => { const $ = (i) => document.getElementById(i); $("dtpPrint").checked = true; $("dtpPrint").dispatchEvent(new Event("change")); $("dtpImp").value = "perfect"; $("dtpImp").dispatchEvent(new Event("change")); const r = { creep: $("dtpCreepL").style.display, sig: $("dtpSigL").style.display, gap: $("dtpGap").parentNode.style.display }; $("dtpImp").value = "booklet"; $("dtpImp").dispatchEvent(new Event("change")); r.creepB = $("dtpCreepL").style.display; r.sigB = $("dtpSigL").style.display; document.getElementById("dtpCancel").click(); return r; });
    check("the export dialog: Perfect bound shows Creep and Signature (no Gap); Booklet shows Creep only", dl.creep === "" && dl.sig === "" && dl.gap === "none" && dl.creepB === "" && dl.sigB === "none", dl);
    const pf = await go({ mode: "perfect", sheet: "A4", sig: 2, creepMm: 1.5 }, "x4");
    check("Perfect bound, 2-sheet signatures, 1.5 mm creep: one signature = 4 sides (the page padded to 8), creep passed on", pf.imposed && pf.imposed.mode === "perfect" && pf.imposed.sheets === 4 && pf.pages === 4 && pf.imposed.signatures === 1 && pf.imposed.creep === 1.5, pf);
    // spot inks on a text and an outline
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      E.structOp("more", () => {
        const T = E.makeLayer("Gold text", S.w, S.h, "text"); T.text = Object.assign({}, D.TEXT_DEFAULT, { str: "GOLD", font: "Poppins", size: 80, x: 60, y: 520, color: "#000000" }); D.rasterize(T); S.layers.push(T);
        const O = E.makeLayer("Ring", S.w, S.h, "shape"); O.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "ellipse", x: 360, y: 500, w: 200, h: 200, fillOn: false, strokeOn: true, stroke: "#000000", strokeW: 12 }); D.rasterize(O); S.layers.push(O);
      });
      const sp = E.spotInk, gold = { name: "Gold", color: "#c9a227" }, silver = { name: "Silver", color: "#a0a4aa" };
      sp.setPartSpot(S.layers.find((l) => l.name === "Gold text"), "text", gold, 1);
      sp.setPartSpot(S.layers.find((l) => l.name === "Ring"), "stroke", silver, 0.8);
    });
    const ui = await ev(() => { const E = window.imageEditorInstance.E, S = E.S; E.setActive(S.layers.findIndex((l) => l.name === "Gold text")); E.propbar.render && E.propbar.render(); const t = !!document.getElementById("pbSpotT"); E.setActive(S.layers.findIndex((l) => l.name === "Ring")); E.propbar.render && E.propbar.render(); const o = !!document.getElementById("pbSpotO"); const L = S.layers.find((l) => l.name === "Gold text"), R = S.layers.find((l) => l.name === "Ring"); return { t, o, tcol: L.text.color, scol: R.shape.stroke, inks: Object.keys(E.spotInk.collect()).sort().join() }; });
    check("the property bar: a text's ink and an outline's ink; the look takes the ink's colour (tint 80 % lighter)", ui.t && ui.o && ui.tcol === "#c9a227" && ui.scol !== "#000000" && ui.inks === "Gold,Silver", ui);
    const sx = await go({ mode: "none" }, "x4");
    check("the PDF/X-4: Gold (the text) and Silver (the outline) as Separation colours, both counted", sx.gold && sx.silver && sx.spot && sx.spot.Gold >= 1 && sx.spot.Silver >= 1, sx);
    // overprint preview
    const op = await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      E.structOp("op", () => { const Y = E.makeLayer("Over", S.w, S.h, "shape"); Y.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 200, y: 100, w: 200, h: 150, fill: "#ffff00", fillOn: true, overprint: true }); D.rasterize(Y); S.layers.push(Y); });
      const at = () => [...E.flatten().getContext("2d").getImageData(300, 150, 1, 1).data];
      const off = at(); E.ui.run ? E.ui.run("view.oppreview") : null; if (!window.PCSpotInk.opPreview.on) { const c = E.ui.cmds && E.ui.cmds["view.oppreview"]; if (c && c.fn) c.fn(); }
      const flat = window.PCSpotInk.opPreview.on; S.layers.forEach((l) => { if (l.name === "Over") l.ver = (l.ver || 0) + 1; }); const on = at();
      const inMenu = E.ui.MENUS.find(([x]) => x === "View")[1].includes("view.oppreview");
      return { off, on, flat, inMenu };
    });
    check("View ▸ Overprint Preview: the yellow overprinting box over red shows red-orange-dark (multiplied), not yellow", op.inMenu && op.flat && op.off[1] > 200 && op.on[1] < 80 && op.on[0] > 150, op);
    await p.screenshot({ path: "/tmp/print3111.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + (e.stack || e.message)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
