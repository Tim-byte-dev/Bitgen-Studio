#!/usr/bin/env node
/* bitGen Studio 3.205.0 against the RUNNING app: A SHAPE DRAWN ON A SOLID'S FACE IS PICKABLE (Tim: "if a shape is drawn on a face
 * in sketcher it is not selectable i can only select the complete face"). A 400 × 300 × 100 mm box; its top clicked (the sketch
 * plane), ▭ Rectangle drawn on it; ➤ a click inside the rectangle = THAT face picked (not the solid's top); a click on the top
 * outside it = the solid's top face part, as before. Screenshot /tmp/pp3205.png */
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
  const idle = async () => { await p.waitForTimeout(300); await p.waitForFunction(() => !window.PPSolid.busy() && !window.PPBrep.state.waiting && !window.PPSurf.state.busy, null, { timeout: 180000 }); await p.waitForTimeout(500); };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPSurf && window.PPBrep && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => {
      const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock");
      const pd = document.getElementById("promptdock"); if (pd && !pd.classList.contains("dockgone")) toggleDockGone("promptdock", "tP");
      localStorage.setItem("h3.dockmax.off", "1"); document.getElementById("pushpulldock").scrollIntoView({ block: "start" });
    });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T, null, { timeout: 40000 });
    await ev(() => { if (window.Body3D.setEngine) window.Body3D.setEngine("occ"); document.getElementById("ppMaxBtn").click(); });
    await p.waitForTimeout(3000);
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    await ev(() => window.PPAiBuild.run("b = box w=400 d=300 h=100 at=0,0,0", { fresh: true })); await p.waitForTimeout(500);
    await ev(() => { const V = H3PushPull.state.V; V.view("top"); V.extents(); H3PushPull.tool("select"); H3PushPull.setSel({}); }); await p.waitForTimeout(500);
    const scr = (w) => ev((w) => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen(w); return [r.left + s[0], r.top + s[1]]; }, w);
    const top = await scr([0.15, 0.1, 0.1]); await p.mouse.move(top[0], top[1]); await p.mouse.click(top[0], top[1]); await p.waitForTimeout(400);
    await ev(() => H3PushPull.tool("rect")); await p.waitForTimeout(200);
    const a = await scr([-0.1, -0.05, 0.1]), b = await scr([0.05, 0.08, 0.1]);
    await p.mouse.move(a[0], a[1], { steps: 3 }); await p.mouse.click(a[0], a[1]); await p.waitForTimeout(150); await p.mouse.move(b[0], b[1], { steps: 4 }); await p.mouse.click(b[0], b[1]); await p.waitForTimeout(500);
    const rect = await ev(() => { const M = H3PushPull.state.M, F = M.f.find((F) => !F.grp && F.loops[0].length === 4); return F ? { id: F.id, z: M.v[F.loops[0][0]][2] } : null; });
    await ev(() => H3PushPull.tool("select")); await p.waitForTimeout(200);
    const c = await scr([-0.02, 0.01, 0.1]); await p.mouse.move(c[0], c[1], { steps: 3 }); await p.mouse.click(c[0], c[1]); await p.waitForTimeout(500);
    const s1 = await ev(() => ({ f: (H3PushPull.state.sel.f || []).slice(), parts: window.PPBrep.picked().length }));
    await p.screenshot({ path: "/tmp/pp3205.png" });
    check("▭ a rectangle drawn on the box's top, then ➤ a click inside it = the RECTANGLE picked (not the solid's top)", rect && Math.abs(rect.z - 0.1) < 1e-6 && s1.f.length === 1 && s1.f[0] === rect.id && s1.parts === 0, { rect, s1 });
    await ev(() => { H3PushPull.tool("select"); H3PushPull.setSel({}); window.PPBrep.clearAuto(); }); await p.waitForTimeout(200);
    const o = await scr([0.15, -0.1, 0.1]); await p.mouse.move(o[0], o[1], { steps: 3 }); await p.mouse.click(o[0], o[1]); await p.waitForTimeout(500);
    const s2 = await ev(() => window.PPBrep.picked().map((x) => x.kind).join());
    check("a click on the top OUTSIDE the rectangle = the solid's top face picked, as before", s2 === "face", s2);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  finally { try { await ev(() => { const d = document.getElementById("pushpulldock"); if (d && d.classList.contains("maxed")) document.getElementById("ppMaxBtn").click(); }); await p.waitForTimeout(500); } catch (e) { /* closed */ } }   // leave no maximized Sketcher behind (the saved layout)
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
