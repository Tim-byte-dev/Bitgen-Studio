#!/usr/bin/env node
/* bitGen Studio 3.314.0 against the RUNNING app (+ a real browser, OpenCascade in the page): 📐 HOLE POSITIONS on the drawing - a ◼ box
 * 200 × 100 × 80 with two ⌀ 20 ⊙ holes through it, 50 left / 20 back and 60 right / 25 forward of its middle; 📐 Drawing on its panel =
 * an .svg whose top view locates both holes from its left / bottom edges by ordinates (across 50, 160; up 25, 70) with a centre mark on
 * each; the front / right views (holes edge-on) none. Screenshot /tmp/pp3314.png (the sheet drawn in the page). */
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
    for (const q of [[-50, 20], [60, -25]]) { await ev(([sid, q]) => window.PPSolid.addFeat(sid, { type: "hole", dia: "20", depth: "0", thru: true, pts: [{ p: [q[0], q[1], 80], n: [0, 0, 1] }] }), [sid, q]); await idle(); }
    const holes = await ev(() => H3PushPull.state.M.solids[0].body.features.filter((f) => f.type === "hole").length);
    check("the box has its two ⊙ holes", holes === 2, holes);
    const R = await ev(() => { const so = H3PushPull.state.M.solids[0], r = window.PPDrawing.sheet(window.PPDrawing.meshOfSolids([so]), { name: so.name }); const o = (k) => ({ x: r.views[k].ords.x.map((e) => +e.v.toFixed(2)), y: r.views[k].ords.y.map((e) => +e.v.toFixed(2)) }); return { top: o("top"), front: o("front"), right: o("right") }; });
    check("the top view locates the holes from its left edge (50, 160) and its bottom edge (25, 70)", R.top.x.join() === "50,160" && R.top.y.join() === "25,70", R.top);
    check("the front / right views see the holes edge-on: no ordinates there", !R.front.x.length && !R.front.y.length && !R.right.x.length && !R.right.y.length, R);
    const svg = await ev(() => { const so = H3PushPull.state.M.solids[0]; let txt = null; const a0 = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () {}; try { txt = window.PPDrawing.save([so], so.name); } finally { HTMLAnchorElement.prototype.click = a0; } return txt; });
    const top = (svg || "").slice((svg || "").indexOf('<g id="v-top">'), (svg || "").indexOf('<g id="v-right">'));
    const txt = (cls) => { const m = top.match(new RegExp('<g class="dim ord ' + cls + '">([\\s\\S]*?)</g>')); return m ? [...m[1].matchAll(/>([^<]+)<\/text>/g)].map((x) => x[1]) : []; };
    check("📐 Drawing's .svg: the top view's ordinate row reads 0, 50, 160 and its column 0, 25, 70, a centre mark on each hole, 2× ⌀ 20",
      txt("ordx").join() === "0,50,160" && txt("ordy").join() === "0,25,70" && (top.match(/<g class="cl">/g) || []).length === 2 && /2× ⌀ 20</.test(top), { x: txt("ordx"), y: txt("ordy") });
    await ev((svg) => { const w = document.createElement("div"); w.id = "pp3314shot"; w.style.cssText = "position:fixed;left:0;top:0;width:1400px;height:990px;background:#fff;z-index:99999"; w.innerHTML = svg.replace(/^<\?xml[^>]*>/, "").replace(/width="420mm" height="297mm"/, 'width="1400" height="990"'); document.body.appendChild(w); }, svg); await p.waitForTimeout(300);
    await p.screenshot({ path: "/tmp/pp3314.png" }); await ev(() => document.getElementById("pp3314shot").remove());
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
