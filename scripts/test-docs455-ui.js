#!/usr/bin/env node
/* bitGen Studio 3.455.0 against the RUNNING app (+ a real browser): 📄 THE GALLERY'S DOCUMENTS TAB + THE PDF VIEWER. Tim (18 Dec): "can we add a
 * tab to gallery docker - Documents, add all generated/saved document types to this docker, create a pdf viewer dialog for pdf files".
 * A real 2-page PDF in dtp/ (Kevin's print folder), a deck in slides/: Gallery ▸ Documents lists them; the PDF opens in the viewer (both pages
 * drawn by pdf.js, ▶ next page, + zoom, Esc closes); the deck opens in the Slides docker. */
"use strict";
const path = require("path"), fs = require("fs");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const ROOT = path.join(__dirname, ".."), URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
/** a real PDF: n pages of A4 with a line of text each (xref offsets counted) */
function pdf(n) {
  const objs = ["<< /Type /Catalog /Pages 2 0 R >>", `<< /Type /Pages /Kids [${Array.from({ length: n }, (_, i) => `${4 + i * 2} 0 R`).join(" ")}] /Count ${n} >>`, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  for (let i = 0; i < n; i++) { const s = `BT /F1 36 Tf 72 700 Td (Page ${i + 1} - bitGen) Tj ET`; objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`, `<< /Length ${s.length} >>\nstream\n${s}\nendstream`); }
  let out = "%PDF-1.4\n"; const off = [];
  objs.forEach((o, i) => { off.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const x = out.length; out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + off.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("") + `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const core = require(path.join(ROOT, "lib", "core.js")), T = "UI455 " + process.pid, made = [];
  const put = (folder, name, buf) => { const d = core.pDir(folder); fs.mkdirSync(d, { recursive: true }); const p = path.join(d, name); fs.writeFileSync(p, buf); made.push(p); return p; };
  { const f = put("slides", T + " deck.bgk", JSON.stringify({ app: "bitGen Studio", slides: [{ items: [] }] })), t = Date.now() / 1000 - 60; fs.utimesSync(f, t, t); }   // a minute older
  put("dtp", T + " poster.pdf", pdf(2));   // newest - first in the list
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => { errs.push("native dialog: " + d.message()); d.dismiss().catch(() => {}); });
  const ev = (f, a) => p.evaluate(f, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3GalDocs && window.H3PdfView, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { const d = document.getElementById("rdock"); if (d && d.classList.contains("dockgone") && typeof toggleDockGone === "function") toggleDockGone("rdock", Object.keys(window.H3GoneDocks || {}).find((k) => window.H3GoneDocks[k] === "rdock")); if (d && d.classList.contains("collapsed")) toggleCollapse("rdock"); });
    await p.locator('.gtabs button[data-gtab="docs"]').click();
    await p.waitForFunction((t) => [...document.querySelectorAll("#gallery .gdoc")].some((e) => e.dataset.name === t + " poster.pdf"), T, { timeout: 8000 });
    // 3.458.0: icon boxes - the type's icon, the name without its extension, no view / slides buttons (the box is the button)
    const rows = await ev((t) => [...document.querySelectorAll("#gallery .gdoc")].filter((e) => e.dataset.name.startsWith(t)).map((e) => ({ n: e.dataset.name, k: e.dataset.kind, label: (e.querySelector(".gi text") || {}).textContent, gn: e.querySelector(".gn").textContent, title: e.title, btns: [...e.querySelectorAll("button")].map((b) => b.textContent) })), T);
    check("Gallery ▸ Documents: the print PDF (newest, a PDF icon, its 'print' folder in the tip) and the deck (a DECK icon) - no view buttons, only ✕",
      rows.length === 2 && rows[0].n === T + " poster.pdf" && rows[0].k === "pdf" && rows[0].label === "PDF" && rows[0].gn === T + " poster" && /print folder/.test(rows[0].title) && rows[1].label === "DECK" && rows.every((r) => r.btns.join() === "✕"), rows);
    // the PDF viewer
    await p.locator(`#gallery .gdoc[data-name="${T} poster.pdf"]`).click();
    await p.waitForFunction(() => window.H3PdfView.state().pages === 2 && window.H3PdfView.state().drawn >= 1, null, { timeout: 15000 });
    await p.waitForTimeout(800);
    let st = await ev(() => Object.assign(H3PdfView.state(), { open: document.getElementById("pdfvDlg").open, of: document.getElementById("pdfvOf").textContent, title: document.getElementById("pdfvTitle").textContent }));
    check("a click opens bitGen's PDF viewer: its name, 'of 2', page 1 drawn by pdf.js", st.open && st.of === "of 2" && st.title === "📄 " + T + " poster.pdf" && st.drawn >= 1, st);
    const ink = await ev(() => { const c = document.querySelector('#pdfvBody .pg[data-n="1"] canvas'); if (!c) return -1; const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 128) k++; return k; });
    check("…the page has its text drawn (dark pixels on white)", ink > 50, ink);
    await p.locator("#pdfvNext").click(); await p.waitForTimeout(800);
    st = await ev(() => H3PdfView.state());
    check("▶ goes to page 2 (drawn as it comes into view)", st.page === 2 && st.drawn === 2, st);
    const z0 = st.scale; await p.locator("#pdfvIn").click(); await p.waitForTimeout(300);
    check("+ zooms in", (await ev(() => H3PdfView.state())).scale > z0);
    const [dl] = await Promise.all([p.waitForEvent("download", { timeout: 8000 }), p.locator("#pdfvSave").click()]);
    check("⬇ downloads the PDF (3.458.0: with any edits)", dl.suggestedFilename() === T + " poster.pdf", dl.suggestedFilename());
    await p.keyboard.press("Escape"); await p.waitForTimeout(300);
    check("Esc closes it", !(await ev(() => document.getElementById("pdfvDlg").open)));
    // the deck -> the Slides docker
    await p.locator(`#gallery .gdoc[data-name="${T} deck.bgk"]`).click();
    await p.waitForFunction((t) => window.H3Slides && window.H3Slides.St && window.H3Slides.St.name === t + " deck", T, { timeout: 8000 }).catch(() => {});
    const sl = await ev(() => ({ name: window.H3Slides && H3Slides.St ? H3Slides.St.name : "", shown: !document.getElementById("slidesdock").classList.contains("dockgone") }));
    check("a deck opens in the Slides docker", sl.name === T + " deck" && sl.shown, sl);
    check("no page errors, no native dialogs", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  for (const f of made) { try { fs.unlinkSync(f); } catch (e) { /* gone */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
