#!/usr/bin/env node
/* bitGen Studio 3.317.0 against the RUNNING app (+ a real browser, OpenCascade in the page): 📐 THE DRAWING ON THE 📄 PLANS SHEETS - a ◼ box
 * 200 × 100 × 80 with a ⌀ 40 ⊙ hole and no rooms; 📄 Plans (PPSheetsDlg) with "📐 Solids - a drawing of each" ticked = one page: the box's
 * drawing (FRONT / TOP / RIGHT, ⌀ 40, SHEET 1 OF 1) in the preview; off = the "draw rooms first" note again; 💾 Save PDF = a one-page
 * A3 .pdf in the project (removed again). Screenshot /tmp/pp3317.png (the dialog). */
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
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  const idle = async () => { await p.waitForTimeout(300); await p.waitForFunction(() => !window.PPSolid.busy(), null, { timeout: 180000 }); await p.waitForTimeout(400); };
  const answer = async (text) => { await p.waitForSelector(".ppask input", { timeout: 10000 }); await p.fill(".ppask input", text); await p.click(".ppask .r button:last-child"); await p.waitForTimeout(400); };
  const box = (i) => ev((i) => { const M = H3PushPull.state.M, so = M.solids[i], vs = new Set(); M.f.forEach((F) => { if (F.grp === so.gid) F.loops[0].forEach((k) => vs.add(k)); }); const b = window.PPGeo.bbox(M, [...vs]); return { min: b.min.map((x) => +x.toFixed(4)), max: b.max.map((x) => +x.toFixed(4)) }; }, i);
  const row = (key) => ev((key) => { const r = [...document.querySelectorAll("#ppOutline .orow")].find((x) => x.dataset.key === key); return r ? r.textContent : null; }, key);
  const clickIn = (key, act) => ev(([key, act]) => { const r = [...document.querySelectorAll("#ppOutline .orow")].find((x) => x.dataset.key === key); const t = act ? r.querySelector(`[data-act="${act}"]`) : r.querySelector(".olab"); t.click(); }, [key, act]);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPDrawing && window.PPDrawing.sectionOf && window.PPSection && window.PPPrim, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => {
      const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock");
      const pd = document.getElementById("promptdock"); if (pd && !pd.classList.contains("dockgone")) toggleDockGone("promptdock", "tP");
      localStorage.setItem("h3.dockmax.off", "1"); document.getElementById("pushpulldock").scrollIntoView({ block: "start" });
    });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T, null, { timeout: 40000 });
    await ev(() => { if (window.Body3D.setEngine) window.Body3D.setEngine("occ"); window.PPSection.state.open = true; document.getElementById("ppMaxBtn").click(); });
    await p.waitForTimeout(3000);
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    await ev(() => window.PPPrim.make("pr_box", { w: 200, d: 100, h: 80 })); await idle();
    const sid = await ev(() => H3PushPull.state.M.solids[0].id);
    await ev((sid) => window.PPSolid.addFeat(sid, { type: "hole", dia: "40", depth: "0", thru: true, pts: [{ p: [0, 0, 80], n: [0, 0, 1] }] }), sid); await idle();
    await ev(() => { window.PPSheetsDlg.open(); }); await p.waitForTimeout(600);
    const box0 = await ev(() => !!document.getElementById("ppSdSolids"));
    await ev(() => { document.getElementById("ppSdSolids").checked = false; window.PPSheetsDlg.update(); }); await p.waitForTimeout(300);
    const off = await ev(() => ({ n: PPSheetsDlg.state.res.pages.length, warn: PPSheetsDlg.state.res.warn }));
    await p.check("#ppSdSolids"); await p.waitForTimeout(1500);
    const on = await ev(() => { const R = PPSheetsDlg.state.res, t = R.pages.map((pg) => pg.prims.filter((x) => x.t === "text").map((x) => x.str)); return { n: R.pages.length, warn: R.warn, solids: R.solids, t, w: R.pages[0].w, h: R.pages[0].h }; });
    check("📄 Plans has \"📐 Solids - a drawing of each\"; off (no rooms) = the note page as before", box0 && off.n === 1 && /draw rooms first/.test(off.warn), off);
    check("…ticked = the box's drawing as the set's page: FRONT / TOP / RIGHT, 2 holes' ⌀ 40 (Ø), SHEET 1 OF 1, A3", on.n === 1 && on.solids === 1 && on.warn === "" && ["FRONT", "TOP", "RIGHT", "SHEET 1 OF 1"].every((x) => on.t[0].includes(x)) && on.t[0].some((x) => /Ø 40/.test(x)) && on.w === 420 && on.h === 297, on);
    const ink = await ev(() => { const c = document.getElementById("ppSdCanvas"), x = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < x.length; i += 16) if (x[i] < 120) n++; return n; });
    check("…drawn in the preview", ink > 300, ink);
    await p.screenshot({ path: "/tmp/pp3317.png" });
    await ev(() => { document.getElementById("ppSdFile").value = "pp3317-solids"; const d = document.getElementById("ppSdDl"); if (d) d.checked = false; window.PPSheetsDlg.update(); }); await p.waitForTimeout(300);
    await p.click("#ppSdSave");
    await p.waitForFunction(() => window.PPSheetsDlg.state.last || !document.getElementById("ppSheetDlg").open, null, { timeout: 30000 }).catch(() => {});
    const last = await ev(() => window.PPSheetsDlg.state.last);
    const buf = Buffer.from(await (await fetch(URL_ + "api/pdf/file/pp3317-solids.pdf")).arrayBuffer()), LIB = require(path.join(__dirname, "..", "static", "vendor", "pdf-lib.min.js"));
    let n = 0, sz = null; try { const doc = await LIB.PDFDocument.load(buf); n = doc.getPageCount(); sz = doc.getPage(0).getSize(); } catch (e) { /* checked below */ }
    check("💾 Save PDF: pp3317-solids.pdf in the project - one A3 page", last && last.name === "pp3317-solids.pdf" && last.pages === 1 && n === 1 && sz && Math.abs(sz.width - 1190.55) < 1, { last, n, sz });
    try { fs.unlinkSync(path.join(require(path.join(__dirname, "..", "lib", "pdfStore.js")).dir(), "pp3317-solids.pdf")); } catch (e) { /* fine */ }
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
