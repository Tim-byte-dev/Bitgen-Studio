#!/usr/bin/env node
/* bitGen Studio 3.102.0 against the RUNNING app (+ a real browser): imposition in File ▸ Export ▸ Document (N-up on
 * A3, a booklet, PDF/X kept on the sheets) and View ▸ Separations Preview (the plates, inks on / off, the total ink
 * under the pointer, the over-limit check). Screenshot /tmp/sep3102.png */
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
      E.openDoc(620, 874, "imp3102.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 620, 874); });   // A6 at 150 ppi
      E.structOp("layers", () => {
        const R = E.makeLayer("Red", S.w, S.h, "shape"); R.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 0, y: 0, w: 620, h: 300, fill: "#e02020", fillOn: true }); D.rasterize(R); S.layers.push(R);
        const B = E.makeLayer("Deep", S.w, S.h, "shape"); B.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 100, y: 450, w: 400, h: 300, fill: "#101040", fillOn: true }); D.rasterize(B); S.layers.push(B);
      });
    });
    await p.waitForTimeout(300);
    // the dialog's imposition row
    await ev(() => window.imageEditorInstance.E.dtpOut.dialog());
    const row = await ev(() => { const $ = (i) => document.getElementById(i); $("dtpPrint").checked = true; $("dtpPrint").dispatchEvent(new Event("change")); const a = $("dtpSheet").style.display; $("dtpImp").value = "nup"; $("dtpImp").dispatchEvent(new Event("change")); return { modes: [...$("dtpImp").options].map((o) => o.value).join(), hidden: a, shown: $("dtpSheet").style.display, gap: $("dtpGap").parentNode.style.display, sheets: [...$("dtpSheet").options].map((o) => o.value).join(), sep: !!$("dtpSep") }; });
    check("Print-ready ▸ Imposition: None / N-up / Step & repeat / Booklet; the sheet and gap show once one is picked; ◐ Separations", row.modes === "none,nup,repeat,booklet,perfect" && row.hidden === "none" && row.shown === "" && row.gap === "" && row.sheets === "A4,A3,SRA3,Letter,Tabloid" && row.sep, row);
    await ev(() => document.getElementById("pcDtpDlg").remove());
    const go = (impose, std) => ev(async ([impose, std]) => { const E = window.imageEditorInstance.E; const r = await E.dtpOut.exportDoc("pdf", { embed: true, save: false, download: false, keepBytes: true, print: { on: true, bleedMm: 3, crop: true, reg: true, slug: false, cmyk: true, press: "coated", std, impose } }); if (!r || !r.bytes) return { r }; const s = new TextDecoder("latin1").decode(r.bytes); return { head: s.slice(0, 8), imposed: r.imposed, pages: (s.match(/\/Type \/Page\b/g) || []).length, forms: (s.match(/\/Subtype \/Form/g) || []).length, pdfx: r.pdfx, x: /GTS_PDFXVersion \(PDF\/X-4\)/.test(s), oc: /\/OCProperties/.test(s) }; }, [impose, std]);
    const a = await go({ mode: "repeat", sheet: "A3", gapMm: 6 }, "");
    check("Step & repeat on A3: one sheet holding the A6 page 4 times, as form objects, no layers", a.imposed && a.imposed.sheets === 1 && a.imposed.perSheet === 4 && a.forms >= 1 && !a.oc, a);
    const b = await go({ mode: "booklet", sheet: "A4" }, "x4");
    check("Booklet + PDF/X-4: 2 sides (padded to 4 pages), still a PDF/X-4 file (PDF 1.6, the version key)", b.imposed && b.imposed.mode === "booklet" && b.imposed.sheets === 2 && b.pages === 2 && b.head === "%PDF-1.6" && b.x && b.pdfx && b.pdfx.version === "PDF/X-4", b);
    // the separations preview
    await ev(() => { const E = window.imageEditorInstance.E; E.ui.run ? E.ui.run("view.separations") : E.separations.dialog(); });
    await p.waitForFunction(() => window.imageEditorInstance.E.sepView && window.imageEditorInstance.E.sepView.get(), null, { timeout: 60000 });
    const sp = await ev(() => { const s = window.imageEditorInstance.E.sepView.get(); const v = document.getElementById("sepView"); return { w: s.w, plates: document.querySelectorAll("[data-plate]").length, inks: [...document.querySelectorAll("[data-ink]")].map((x) => x.dataset.ink).join(""), vw: v.width }; });
    check("View ▸ Separations Preview: the page separated (4 plates shown), Cyan / Magenta / Yellow / Black switches", sp.plates === 4 && sp.inks === "CMYK" && sp.vw === sp.w && sp.w > 0, sp);
    const px = (x, y) => ev(([x, y]) => { const v = document.getElementById("sepView"), k = v.width / 620; return [...v.getContext("2d").getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data]; }, [x, y]);
    const red = await px(300, 150);
    await ev(() => { const m = document.querySelector('[data-ink="M"]'); m.checked = false; m.dispatchEvent(new Event("change")); });
    const noM = await px(300, 150);
    check("the red band prints red; Magenta off = it prints yellow", red[0] > 180 && red[1] < 90 && noM[0] > 200 && noM[1] > 200 && noM[2] < 100, { red, noM });
    const tac0 = await ev(() => document.getElementById("sepTac").value);
    await ev(() => { const t = document.getElementById("sepTac"); t.value = "200"; const o = document.getElementById("sepOver"); o.checked = true; o.dispatchEvent(new Event("change")); });
    const deep = await px(300, 600);
    check("⚠ Over the limit (the press's 300 % to start; set to 200 %): the deep navy painted red", tac0 === "300" && deep[0] === 255 && deep[1] === 0 && deep[2] === 0, { tac0, deep });
    const [vx, vy] = await ev(() => { const r = document.getElementById("sepView").getBoundingClientRect(); return [r.left + r.width * 300 / 620, r.top + r.height * 150 / 874]; });
    await p.mouse.move(vx, vy); await p.waitForTimeout(150);
    const info = await ev(() => document.getElementById("sepInfo").textContent);
    check("pointing at the red: its inks and the total", /^C \d+ %  M (\d+) %  Y (\d+) %  K \d+ %  ·  total \d+ %$/.test(info) && +/M (\d+)/.exec(info)[1] > 80, info);
    await p.screenshot({ path: "/tmp/sep3102.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
