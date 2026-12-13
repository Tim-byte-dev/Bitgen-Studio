#!/usr/bin/env node
/* bitGen Studio 3.371.0 against the RUNNING app: THE 📏 SKETCHER COMPILES NO SHADERS WHILE YOU WORK. Tim: "smooth 3d operations in
 * sketcher it is getting slow with just 1 box". ppview rebuild() / paintSel() and ppbrep's highlight disposed their materials and made
 * new ones on every drag step and hover - each time the graphics card compiled the shaders again (54 compiles in a 20-step face drag).
 * Now (ppmatcache.js) the materials are made once: a ⬚ box, 30 hover moves over it, a 20-step face drag + its release - the shader
 * compiles are counted on the WebGL context (gl.compileShader). */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPBrep && window.PPMatCache && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
    await ev(() => { const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock");
      const pd = document.getElementById("promptdock"); if (pd && !pd.classList.contains("dockgone")) toggleDockGone("promptdock", "tP"); localStorage.setItem("h3.dockmax.off", "1"); });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T, null, { timeout: 40000 });
    await ev(() => { if (window.Body3D.setEngine) window.Body3D.setEngine("occ"); document.getElementById("ppMaxBtn").click(); }); await p.waitForTimeout(3000);
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(800);
    await ev(() => window.PPPrim.make("pr_box", { w: 1000, d: 1000, h: 1000 })); await idle();
    await ev(() => { const V = H3PushPull.state.V; V.view("iso"); V.extents(); H3PushPull.setSel({}); H3PushPull.tool("select"); }); await p.waitForTimeout(800);
    const pt = await ev(() => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen([0.5, 0, 0.5]); return [r.left + s[0], r.top + s[1]]; });
    const path30 = async () => { for (let i = 0; i < 30; i++) await p.mouse.move(pt[0] - 150 + i * 10, pt[1] + Math.sin(i) * 40); };
    // warm up: the same hover path once (the first face / edge / corner highlight's materials are made here - a one-time compile)
    await path30(); await p.mouse.move(pt[0] - 400, pt[1], { steps: 3 }); await p.waitForTimeout(300);
    await ev(() => { const V = H3PushPull.state.V, gl = V.R.getContext(); window.__cp = 0; const o = gl.compileShader.bind(gl); gl.compileShader = (sh) => { window.__cp++; return o(sh); };
      window.__rb = 0; const r0 = V.rebuild; V.rebuild = function () { window.__rb++; return r0.apply(this, arguments); }; });
    await path30();
    const h = await ev(() => window.__cp);
    check("the same 30 hover moves again (faces, edges, corners lighting up): no shader compiled", h === 0, h);
    await p.mouse.move(pt[0], pt[1]); await p.mouse.down(); for (let i = 1; i <= 20; i++) await p.mouse.move(pt[0] + i * 3, pt[1] - i * 2);
    const d = await ev(() => ({ cp: window.__cp, rb: window.__rb }));
    check("a 20-step face drag: the model redrawn live (" + d.rb + " rebuilds) - no shader compiled", d.rb >= 10 && d.cp === 0, d);
    await p.mouse.up(); await idle();
    const r = await ev(() => ({ cp: window.__cp, feats: H3PushPull.state.M.solids[0].body.features.map((f) => f.type), mats: H3PushPull.state.V.R.info.programs.length }));
    check("the release (a Push/Pull step, OpenCascade's rebuild): still no new shader", r.cp === 0 && r.feats[1] === "pushface", r);
    check("the view's materials stay cached (a few programs, not one per step)", r.mats <= 12, r);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
