#!/usr/bin/env node
/* bitGen Studio 3.119.0 against the RUNNING app (+ a real browser): a print PDF keeps an appearance stack with effects as
 * VECTORS (only the blurred shadow is a picture; the multiply as /BM), a type stack as its letters' outlines; pdf.js draws
 * the PDF like the canvas; Recolor Artwork maps the colours to a library (the web's named colours) and shows their names.
 * Screenshot /tmp/rc3119.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.recolor && window.PCAppear.pdfPieces, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      E.openDoc(800, 500, "rc3119.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500); });
      E.structOp("layers", () => {
        const R = E.makeLayer("Box", S.w, S.h, "shape"); R.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 100, y: 120, w: 240, h: 160, fill: "#3060ff", fillOn: true, stroke: "#000000", strokeW: 4, strokeOn: true, radius: 0, radii: null,
          appear: [{ k: "fill", on: true, c: "#000000", a: 0.5, dx: 14, dy: 14, blur: 5 }, { k: "fill", on: true, c: "#ff8080", b: "multiply", dx: 20 }, { k: "base-fill", on: true }, { k: "fill", on: true, c: "#ffff00", off: -20 }, { k: "stroke", on: true, c: "#00a000", w: 6, off: 14 }, { k: "base-stroke", on: true }] });
        D.rasterize(R); S.layers.push(R);
        const T = E.makeLayer("Title", S.w, S.h, "text"); T.text = Object.assign({}, D.TEXT_DEFAULT, { str: "HELLO", x: 430, y: 160, size: 90, color: "#202020", font: "Arial, sans-serif", weight: 700, appear: [{ k: "stroke", on: true, c: "#ff0000", w: 6 }, { k: "base-fill", on: true }] }); D.rasterize(T); S.layers.push(T);
        S.picks = []; S.active = 0;
      });
    });
    // 1. the pages: the Box = a picture (the shadow) + vectors; the type = vectors only
    const pg = await ev(async () => { const E = window.imageEditorInstance.E, pages = await E.dtpOut.pagesOut({}); return pages[0].layers.map((l) => ({ name: l.name, items: l.items.map((i) => i.t + (i.t === "vec" ? ":" + i.items.length + (i.items.some((v) => v.bm) ? "bm" : "") : "") + (i.svg ? "+svg" : i.svgSkip ? "-svg" : "")) })); });
    const box = pg.find((l) => /Box/.test(l.name)), ti = pg.find((l) => /Title/.test(l.name));
    check("print pages: the Box = the shadow as a picture, then the rest as vectors (with a /BM); the SVG gets the whole stack once", box && box.items.length === 2 && /^img\+svg$/.test(box.items[0]) && /^vec:\d+bm-svg$/.test(box.items[1]), pg);
    check("…the type with an outline = vectors only (its letters' outlines + the ring), no picture", ti && ti.items.length === 1 && /^vec:\d+/.test(ti.items[0]) && +ti.items[0].split(":")[1].replace(/\D.*/, "") >= 2, ti);
    // 2. the PDF: 1 picture (the shadow), a /BM Multiply graphics state; pdf.js draws it like the canvas
    const pdf = await ev(async () => {
      const E = window.imageEditorInstance.E, x = await E.dtpOut.build("pdf", {}), bytes = x.bytes;
      const L = window.PDFLib, doc = await L.PDFDocument.load(bytes), images = [];
      for (const [, o] of doc.context.enumerateIndirectObjects()) {   // the pictures (a picture with transparency = it + its soft mask, the same size)
        const d = o && o.dict ? o.dict : o;
        if (d && d.get && d.get(L.PDFName.of("Subtype")) === L.PDFName.of("Image")) images.push(String(d.get(L.PDFName.of("Width"))) + "x" + String(d.get(L.PDFName.of("Height"))));
      }
      const res = String(doc.getPages()[0].node.Resources()), bm = (res.match(/\/BM \/\w+/g) || []);
      if (!window.pdfjsLib) await new Promise((ok, no) => { const sc = document.createElement("script"); sc.src = "/static/vendor/pdf.min.js"; sc.onload = ok; sc.onerror = no; document.head.appendChild(sc); });
      const J = window.pdfjsLib; if (J && J.GlobalWorkerOptions && !J.GlobalWorkerOptions.workerSrc) J.GlobalWorkerOptions.workerSrc = "/static/vendor/pdf.worker.min.js";
      let cmp = null;
      if (J) {
        const pd = await J.getDocument({ data: bytes.slice() }).promise, page = await pd.getPage(1), vp0 = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: 800 / vp0.width });
        const c = document.createElement("canvas"); c.width = Math.round(vp.width); c.height = Math.round(vp.height); const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
        await page.render({ canvasContext: g, viewport: vp }).promise;
        const f = E.flatten().getContext("2d"), pts = [[220, 200], [220, 125], [94, 200], [366, 140], [356, 296], [125, 200], [335, 200]];
        cmp = pts.map(([px, py]) => [[...g.getImageData(px, py, 1, 1).data].slice(0, 3), [...f.getImageData(px, py, 1, 1).data].slice(0, 3)]);
      }
      return { images, bm, cmp, pdfjs: !!J };
    });
    const diffs = pdf.cmp ? pdf.cmp.map(([a, b]) => Math.max(...a.map((v, i) => Math.abs(v - b[i])))) : [];
    const pics = pdf.images.filter((d) => d !== "800x500");   // the white Background layer is a picture of its own
    check("the PDF: besides the Background, ONE picture (the blurred shadow + its soft mask) - the rest vectors; a /BM /Multiply graphics state", pics.length === 2 && pics[0] === pics[1] && pdf.bm.includes("/BM /Multiply"), { images: pdf.images, bm: pdf.bm });
    check("…pdf.js draws the PDF like the canvas (the shrunk yellow, the blue, the green ring outside, the multiplied pink, the outline): 7 points within 45", pdf.pdfjs && diffs.length === 7 && diffs.every((d) => d <= 45), { diffs, cmp: pdf.cmp });
    // 3. Recolor: map to the web's named colours
    await ev(() => window.imageEditorInstance.E.ui.run("edit.recolor"));
    await p.selectOption("#rcLib", "web"); await p.click("#rcSw"); await p.waitForTimeout(250);
    const lib = await ev(() => { const st = window.imageEditorInstance.E.recolor.state(); return { names: [...document.querySelectorAll("#rcRows [data-ri] span[title]")].map((s) => s.textContent.trim()).filter(Boolean), blue: st.base.get("#3060ff") }; });
    check("Recolor ▸ Web colours (named) ▸ Map to library: every colour to its nearest named colour BY EYE (CIEDE2000), the rows show the names (royalblue for the blue)", lib.blue === "#4169e1" && lib.names.includes("royalblue") && lib.names.includes("black"), lib);
    await p.screenshot({ path: "/tmp/rc3119.png" });
    await p.click("#rcApply"); await p.waitForTimeout(200);
    const ap = await ev(() => window.imageEditorInstance.E.S.layers.find((l) => l.name === "Box").shape.fill);
    check("…✔ Apply: the box's fill is royalblue now", ap === "#4169e1", ap);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + (e.stack || e.message)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
