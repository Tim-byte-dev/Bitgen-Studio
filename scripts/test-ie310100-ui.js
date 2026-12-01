#!/usr/bin/env node
/* bitGen Studio 3.101.0 against the RUNNING app (+ a real browser): PDF/X + preflight in File ▸ Export ▸ Document -
 * Standard PDF/X-4 forces CMYK and embedded fonts, 🔍 Preflight lists the problems (an edge box with no bleed, a
 * hairline, a font that is not on this computer, 150 ppi pictures), a PDF/X-1a export with a see-through layer is
 * stopped (Export anyway), a clean PDF/X-4 export is a real PDF/X-4 file. Screenshot /tmp/pdfx3101.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.dtpOut && window.PCPdfX, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      E.openDoc(1240, 1754, "pdfx3101.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 1240, 1754); });   // A5 at 150 ppi-ish
      E.structOp("layers", () => {
        const R = E.makeLayer("Edge box", S.w, S.h, "shape"); R.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 0, y: 0, w: 600, h: 300, fill: "#d02050", fillOn: true }); D.rasterize(R); S.layers.push(R);
        const H = E.makeLayer("Hairline", S.w, S.h, "shape"); H.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 300, y: 600, w: 400, h: 300, fillOn: false, strokeOn: true, strokeW: 0.3, stroke: "#000000" }); D.rasterize(H); S.layers.push(H);
        const T = E.makeLayer("Title", S.w, S.h, "text"); T.text = Object.assign({}, D.TEXT_DEFAULT, { str: "Spring sale", font: "Nofontxyz", size: 80, x: 200, y: 1000, color: "#000000" }); D.rasterize(T); S.layers.push(T);
        const G = E.makeLayer("Ghost", S.w, S.h, "shape"); G.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "ellipse", x: 700, y: 1200, w: 300, h: 200, fill: "#2060d0", fillOn: true }); G.opacity = 0.5; D.rasterize(G); S.layers.push(G);
      });
      E.dtpOut.dialog();
    });
    await p.waitForTimeout(400);
    await ev(() => { const $ = (i) => document.getElementById(i); $("dtpFmt").value = "pdf"; $("dtpPrint").checked = true; $("dtpPrint").dispatchEvent(new Event("change")); $("dtpBleed").value = "0"; $("dtpColour").value = "rgb"; $("dtpEmbed").checked = false; $("dtpStd").value = "x4"; $("dtpStd").dispatchEvent(new Event("change")); });
    const forced = await ev(() => { const $ = (i) => document.getElementById(i); return { colour: $("dtpColour").value, cdis: $("dtpColour").disabled, embed: $("dtpEmbed").checked, edis: $("dtpEmbed").disabled, opts: [...$("dtpStd").options].map((o) => o.textContent).join("|") }; });
    check("Standard: None / PDF/X-4 / PDF/X-1a; PDF/X-4 switches colour to CMYK and embedded fonts on (both locked)", forced.opts === "None|PDF/X-4|PDF/X-1a" && forced.colour === "cmyk" && forced.cdis && forced.embed && forced.edis, forced);
    await ev(() => document.getElementById("dtpPre").click());
    await p.waitForFunction(() => document.getElementById("dtpReport") && document.getElementById("dtpReport").style.display !== "none" && /Preflight:/.test(document.getElementById("dtpReport").textContent), null, { timeout: 60000 });
    const rep = await ev(() => { const R = document.getElementById("dtpReport"); return { text: R.textContent, codes: [...R.querySelectorAll(".pf")].map((x) => x.dataset.code + ":" + x.className.replace(/.*pf-/, "")) }; });
    check("🔍 Preflight lists: the missing font as an error (PDF/X), the edge box without bleed, the hairline, the 150 ppi page", rep.codes.includes("font:error") && rep.codes.includes("bleed:warn") && rep.codes.includes("hair:warn") && /Nofontxyz/.test(rep.text) && /Edge box/.test(rep.text) && /Hairline/.test(rep.text), rep.codes);
    check("…the see-through layer is fine in PDF/X-4 (info), the errors listed first", rep.codes.includes("transp:info") && rep.codes[0].endsWith(":error"), rep.codes);
    await p.screenshot({ path: "/tmp/pdfx3101.png" });
    // the font fixed + a bleed: then X-1a with the see-through layer = stopped
    await ev(() => { const E = window.imageEditorInstance.E, T = E.S.layers.find((l) => l.name === "Title"); E.setLayer(T, "font", (x) => { x.text = Object.assign({}, x.text, { font: "DejaVu Sans" }); }); const $ = (i) => document.getElementById(i); $("dtpBleed").value = "3"; $("dtpStd").value = "x1a"; $("dtpStd").dispatchEvent(new Event("change")); });
    await ev(() => document.getElementById("dtpGo").click());
    await p.waitForFunction(() => /Export anyway/.test(document.getElementById("dtpGo").textContent), null, { timeout: 60000 });
    const blk = await ev(() => { const R = document.getElementById("dtpReport"); return { codes: [...R.querySelectorAll(".pf")].map((x) => x.dataset.code + ":" + x.className.replace(/.*pf-/, "")), go: document.getElementById("dtpGo").textContent, text: R.textContent }; });
    check("PDF/X-1a with a see-through layer: the export stops - transparency is an error naming “Ghost”; the font now ok; the button = Export anyway (not PDF/X)", blk.codes.includes("transp:error") && /Ghost/.test(blk.text) && blk.codes.includes("font:ok") && blk.codes.includes("bleed:ok") && /Export anyway \(not PDF\/X\)/.test(blk.go), blk);
    await ev(() => document.getElementById("pcDtpDlg").remove());
    // a clean PDF/X-4 export, straight through the API
    const out = await ev(async () => { const E = window.imageEditorInstance.E; const r = await E.dtpOut.exportDoc("pdf", { embed: true, save: false, download: false, keepBytes: true, print: { on: true, bleedMm: 3, crop: true, reg: true, slug: true, cmyk: true, press: "coated", std: "x4" } }); if (!r || !r.bytes) return { r }; const s = new TextDecoder("latin1").decode(r.bytes); return { head: s.slice(0, 8), x: /\/GTS_PDFXVersion \(PDF\/X-4\)/.test(s), oi: /\/S \/GTS_PDFX/.test(s), xmp: /pdfxid:GTS_PDFXVersion>PDF\/X-4/.test(s), font: /\/FontFile2/.test(s), pdfx: r.pdfx, warnings: r.preflight && r.preflight.warnings, errors: r.preflight && r.preflight.errors }; });
    check("a PDF/X-4 export with no errors: a real PDF/X-4 file (PDF 1.6, the version key, the output intent, XMP, its font embedded)", out.head === "%PDF-1.6" && out.x && out.oi && out.xmp && out.font && out.pdfx && out.pdfx.version === "PDF/X-4" && out.errors === 0, out);
    const busy = await ev(() => !!(window.H3Busy && window.H3Busy.heavy));
    check("the busy pill is there for the wait", busy);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
