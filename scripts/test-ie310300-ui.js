#!/usr/bin/env node
/* bitGen Studio 3.103.0 against the RUNNING app (+ a real browser): Layer ▸ Barcode / QR Code (an EAN-13 and a QR code
 * as vector groups) and spot inks on the property bar (＋ New spot ink, Tint, ⊕ Overprint) - in the separations preview
 * as a plate of their own, in the PDF as a Separation colour. Screenshot /tmp/spot3103.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.barcode && window.imageEditorInstance.E.spotInk, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(1240, 874, "spot3103.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 1240, 874); }); });
    await p.waitForTimeout(300);
    const menu = await ev(() => { const E = window.imageEditorInstance.E; return E.ui.MENUS.find(([x]) => x === "Layer")[1].includes("layer.barcode"); });
    await ev(() => window.imageEditorInstance.E.barcode.dialog());
    await ev(() => { const $ = (i) => document.getElementById(i); $("bcKind").value = "ean13"; $("bcText").value = "400638133393"; $("bcMm").value = "40"; $("bcGo").click(); });
    await p.waitForTimeout(500);
    const ean = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, G = S.layers.find((l) => l.type === "group" && /^EAN-13 4006381333931/.test(l.name)); const kids = S.layers.filter((l) => G && l.parent === G.id); const bars = kids.find((l) => l.type === "shape"), dig = kids.find((l) => l.type === "text"); return { G: !!G, bars: bars && bars.shape.path.subs.length, kind: bars && bars.shape.kind, w: bars && Math.round(bars.shape.w), dig: dig && dig.text.str, dlg: !!document.getElementById("pcBarDlg") }; });
    check("Layer ▸ Barcode / QR Code…: an EAN-13 group - the bars as one vector path (30 bars), the digits as type, 40 mm wide at 150 ppi (236 px with the quiet zones; the bars 95 modules = 192 px)", menu && ean.G && ean.kind === "path" && ean.bars === 30 && ean.dig === "4  006381  333931" && Math.abs(ean.w - 192) <= 1 && !ean.dlg, ean);
    await ev(() => window.imageEditorInstance.E.barcode.dialog());
    await ev(() => { const $ = (i) => document.getElementById(i); $("bcKind").value = "qr"; $("bcText").value = "https://tigerart.com.au"; $("bcMm").value = "30"; $("bcGo").click(); });
    await p.waitForFunction(() => window.imageEditorInstance.E.S.layers.some((l) => l.name === "QR code"), null, { timeout: 20000 });
    const qr = await ev(() => { const S = window.imageEditorInstance.E.S, G = S.layers.find((l) => l.name === "QR code"), b = S.layers.find((l) => l.parent === G.id && l.type === "shape"); return { subs: b.shape.path.subs.length, w: Math.round(b.shape.w), h: Math.round(b.shape.h) }; });
    check("a QR code (from the server's encoder): a square vector path of module runs", qr.subs > 100 && Math.abs(qr.w - qr.h) <= 1 && qr.w > 120, qr);
    const bad = await ev(async () => { const E = window.imageEditorInstance.E; E.barcode.dialog(); const $ = (i) => document.getElementById(i); $("bcKind").value = "ean13"; $("bcText").value = "4006381333932"; $("bcGo").click(); await new Promise((r) => setTimeout(r, 300)); const t = $("bcErr").textContent; $("bcCancel").click(); return t; });
    check("a wrong check digit: the dialog says which one it should be", /should be 1/.test(bad), bad);
    // a spot ink on a rectangle
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S, D = E.D; E.structOp("box", () => { const R = E.makeLayer("Logo", S.w, S.h, "shape"); R.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 100, y: 500, w: 400, h: 250, fill: "#888888", fillOn: true }); D.rasterize(R); S.layers.push(R); S.active = S.layers.length - 1; }); E.setTool("move"); E.renderOptions(); E.propbar.render(); });
    await p.waitForTimeout(300);
    await ev(() => { const s = document.getElementById("pbSpot"); s.value = "+"; s.dispatchEvent(new Event("change")); });
    await ev(() => { const $ = (i) => document.getElementById(i); $("spName").value = "Brand Orange"; $("spCol").value = "#e8743b"; $("spOk").click(); });
    await p.waitForTimeout(300);
    const s1 = await ev(() => { const L = window.imageEditorInstance.E.layer(); return { spot: L.shape.spot, fill: L.shape.fill, sel: document.getElementById("pbSpot").value, tint: !!document.getElementById("pbTint") }; });
    check("◉ Spot ▸ ＋ New spot ink… “Brand Orange”: the rectangle takes it (its look, a CMYK stand-in), the bar shows it and a Tint", s1.spot && s1.spot.name === "Brand Orange" && s1.fill === "#e8743b" && s1.spot.cmyk.length === 4 && s1.sel === "Brand Orange" && s1.tint, s1);
    await ev(() => { const t = document.getElementById("pbTint"); t.value = "50"; t.dispatchEvent(new Event("change")); });
    await ev(() => document.getElementById("pbOP").click());
    const s2 = await ev(() => { const L = window.imageEditorInstance.E.layer(); return { tint: L.shape.spot.tint, fill: L.shape.fill, op: L.shape.overprint, on: document.getElementById("pbOP").classList.contains("on") }; });
    check("Tint 50 %: the look halfway to white; ⊕ Overprint on", s2.tint === 0.5 && s2.fill === "#f4ba9d" && s2.op === true && s2.on, s2);
    // the separations preview
    await ev(() => window.imageEditorInstance.E.separations.dialog());
    await p.waitForFunction(() => window.imageEditorInstance.E.sepView && window.imageEditorInstance.E.sepView.get(), null, { timeout: 60000 });
    const sp = await ev(() => ({ inks: [...document.querySelectorAll("[data-ink]")].map((x) => x.dataset.ink).join(","), plates: document.querySelectorAll("[data-plate]").length, label: [...document.querySelectorAll("#pcSepDlg label")].map((l) => l.textContent.trim()).filter((t) => /Brand/.test(t)).join() }));
    check("the separations preview: the spot ink a plate of its own (a 5th switch and plate)", sp.inks === "C,M,Y,K,S0" && sp.plates === 5 && /Brand Orange/.test(sp.label), sp);
    await p.screenshot({ path: "/tmp/spot3103.png" });
    await ev(() => document.getElementById("pcSepDlg").remove());
    const pdf = await ev(async () => { const E = window.imageEditorInstance.E; const r = await E.dtpOut.exportDoc("pdf", { embed: true, save: false, download: false, keepBytes: true, print: { on: true, bleedMm: 3, crop: false, reg: false, slug: false, cmyk: true, press: "coated", std: "x4" } }); const s = new TextDecoder("latin1").decode(r.bytes); return { sep: /\/Separation \/Brand#20Orange \/DeviceCMYK/.test(s), spot: r.spot, x4: r.pdfx && r.pdfx.version, pre: r.preflight && r.preflight.list.filter((x) => x.code === "spot").map((x) => x.msg).join() }; });
    check("the PDF/X-4 export: a Separation colour named Brand Orange, the preflight lists the spot ink", pdf.sep && pdf.spot && pdf.spot["Brand Orange"] === 1 && pdf.x4 === "PDF/X-4" && /Brand Orange/.test(pdf.pre), pdf);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
