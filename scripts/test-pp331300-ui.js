#!/usr/bin/env node
/* bitGen Studio 3.313.0 against the RUNNING app (+ a real browser, OpenCascade in the page): 📐 SECTION A-A from the ✂ section slider -
 * a ◼ box 200 × 100 × 80 with a ⌀ 40 ⊙ hole through it; the slider cuts it along green at its middle (PPSection.set); 📐 Drawing on its
 * panel = an .svg whose SECTION A-A is hatched (two pieces either side of the hole) with the A-A line on the top view; the slider off =
 * the iso view again. Screenshot /tmp/pp3313.png (the section drawn in the page). */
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
    const holes = await ev(() => H3PushPull.state.M.solids[0].body.features.map((f) => f.type).join());
    const mid = await ev(() => { const M = H3PushPull.state.M, so = M.solids[0], vs = new Set(); M.f.forEach((F) => { if (F.grp === so.gid) F.loops[0].forEach((k) => vs.add(k)); }); return window.PPGeo.bbox(M, [...vs]).center; });
    await ev((y) => { window.PPSection.set({ mode: "one", axis: "y", lo: y, hi: null }); }, mid[1]); await p.waitForTimeout(800);
    const planes = await ev(() => window.PPSection.planes());
    check("the ✂ slider cuts along green at the box's middle (one plane)", planes.length === 1 && Math.abs(Math.abs(planes[0].n[1]) - 1) < 1e-9, planes);
    const svg = await ev(() => { const so = H3PushPull.state.M.solids[0]; let txt = null; const a0 = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () {}; try { txt = window.PPDrawing.save([so], so.name); } finally { HTMLAnchorElement.prototype.click = a0; } return txt; });
    const msg = await ev(() => document.getElementById("ppMsg").textContent);
    const pieces = (svg || "").match(/<path class="cut" d="([^"]+)"/), nLoops = pieces ? (pieces[1].match(/M/g) || []).length : 0;
    check("📐 Drawing with the slider cutting: SECTION A-A hatched in the iso's place, " + (holes.includes("hole") ? "two pieces either side of the hole" : "the cut") + ", the A-A line on the top view; the message says so",
      /SECTION A-A/.test(svg || "") && /<pattern id="hatch"/.test(svg || "") && nLoops === (holes.includes("hole") ? 2 : 1) && /class="cutline"/.test(svg || "") && /SECTION A-A \(the ✂ slider's cut\)/.test(msg), { holes, nLoops, msg });
    await ev((svg) => { const w = document.createElement("div"); w.id = "pp3313shot"; w.style.cssText = "position:fixed;left:0;top:0;width:1400px;height:990px;background:#fff;z-index:99999"; w.innerHTML = svg.replace(/^<\?xml[^>]*>/, "").replace(/width="420mm" height="297mm"/, 'width="1400" height="990"'); document.body.appendChild(w); }, svg); await p.waitForTimeout(300);
    await p.screenshot({ path: "/tmp/pp3313.png" }); await ev(() => document.getElementById("pp3313shot").remove());
    await ev(() => window.PPSection.set({ mode: "one", lo: null, hi: null })); await p.waitForTimeout(500);
    const svg2 = await ev(() => { const so = H3PushPull.state.M.solids[0]; let txt = null; const a0 = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () {}; try { txt = window.PPDrawing.save([so], so.name); } finally { HTMLAnchorElement.prototype.click = a0; } return txt; });
    check("the slider off: the iso view again, no section", /id="v-iso"/.test(svg2 || "") && !/SECTION A-A/.test(svg2 || ""));
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
