#!/usr/bin/env node
/* bitGen Studio 3.315.0 against the RUNNING app (+ a real browser, OpenCascade in the page): 📐 THE DRAWING AS .pdf / .dxf - a ◼ box
 * 200 × 100 × 80 with a ⌀ 40 ⊙ hole; its panel's 📐 Drawing opens .svg / .pdf / .dxf; .pdf = a real download (%PDF-1.4, one A3 page,
 * the views' texts), .dxf = R12 text with its layers and ⌀ as %%c; ⤓ Export ▸ To this computer has .pdf / .dxf drawing too (its .dxf
 * downloaded). The files are kept in /tmp/pp3315.pdf / .dxf. */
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
    const dlFrom = async (pick, label) => { const [dl] = await Promise.all([p.waitForEvent("download", { timeout: 60000 }), ev(([pick, label]) => { if (pick === "panel") [...document.querySelectorAll("#ppSolid button")].find((x) => x.textContent === "📐 Drawing").click(); else H3PushPull.exportMenu(); const it = [...document.querySelectorAll(".ppmenu div")].find((x) => x.textContent.startsWith(label)); it.click(); }, [pick, label])]); const f = await dl.path(); return { name: dl.suggestedFilename(), buf: require("fs").readFileSync(f) }; };
    await ev(() => [...document.querySelectorAll("#ppSolid button")].find((x) => x.textContent === "📐 Drawing").click()); await p.waitForTimeout(300);
    const rows = await ev(() => [...document.querySelectorAll(".ppmenu div")].map((x) => x.textContent));
    check("📐 Drawing opens a menu: .svg / .pdf / .dxf (one A3 sheet) + 3.323.0's ⚙ Title sheet & background", rows.length === 5 && /A3/.test(rows[0]) && /^\.svg/.test(rows[1]) && /^\.pdf/.test(rows[2]) && /^\.dxf/.test(rows[3]) && /^⚙ Title sheet/.test(rows[4]), rows);
    await ev(() => document.querySelectorAll(".ppmenu").forEach((x) => x.remove()));
    const pdf = await dlFrom("panel", ".pdf"), ps = pdf.buf.toString("latin1"); require("fs").writeFileSync("/tmp/pp3315.pdf", pdf.buf);
    const msg = await ev(() => document.getElementById("ppMsg").textContent);
    check("…▸ .pdf = a download \"" + pdf.name + "\": PDF 1.4, one A3 page, the views' names, ⌀ 40 (as Ø), the message names it",
      /drawing\.pdf$/.test(pdf.name) && ps.startsWith("%PDF-1.4") && /\/MediaBox \[0 0 1190\.551 841\.89\]/.test(ps) && /\(FRONT\) Tj/.test(ps) && /\(TOP\) Tj/.test(ps) && /\(\\330 40\) Tj/.test(ps) && /drawing\.pdf/.test(msg), { name: pdf.name, msg });
    const dx = await dlFrom("panel", ".dxf"), ds = dx.buf.toString("utf8"); require("fs").writeFileSync("/tmp/pp3315.dxf", dx.buf);
    check("…▸ .dxf = a download \"" + dx.name + "\": R12 text, its layers (VISIBLE / HIDDEN / CENTER / DIM), ⌀ 40 as %%c 40, EOF",
      /drawing\.dxf$/.test(dx.name) && /\$ACADVER\n1\nAC1009/.test(ds) && ["VISIBLE", "HIDDEN", "CENTER", "DIM"].every((l) => new RegExp("\n0\nLAYER\n2\n" + l + "\n").test(ds)) && /\n1\n%%c 40\n/.test(ds) && /\nEOF\n$/.test(ds), dx.name);
    await ev(() => H3PushPull.exportMenu()); await p.waitForTimeout(300);
    const ex = await ev(() => [...document.querySelectorAll(".ppmenu div")].map((x) => x.textContent).filter((t) => /drawing/.test(t)));
    await ev(() => document.querySelectorAll(".ppmenu").forEach((x) => x.remove()));
    check("⤓ Export ▸ To this computer: .svg / .pdf / .dxf drawing", ex.length === 3 && /^\.svg drawing/.test(ex[0]) && /^\.pdf drawing/.test(ex[1]) && /^\.dxf drawing/.test(ex[2]), ex);
    const wx = await dlFrom("export", ".dxf drawing");
    check("…its .dxf drawing downloads (the whole model as drawn)", /drawing\.dxf$/.test(wx.name) && /AC1009/.test(wx.buf.toString("utf8")) && /\nEOF\n$/.test(wx.buf.toString("utf8")), wx.name);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
