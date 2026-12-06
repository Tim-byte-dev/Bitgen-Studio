#!/usr/bin/env node
/* bitGen Studio 3.202.0 against the RUNNING app (+ a real browser, OpenCascade in the page): 🔍 INSPECT. A ⬚ box 1 m: its panel's
 * 🔍 Inspect box says 1 m × 1 m × 1 m, 1 m³, a mass for PLA (1240 kg) and for steel when the material is changed (7850 kg),
 * the centre of mass at its middle, the thinnest wall 1 m; a ⌭ cylinder put 30 cm beside it: "Near" it = a 30 cm gap; the
 * cylinder moved into the box = it OVERLAPS. Screenshot /tmp/pp3202.png */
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
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    await ev(() => { try { localStorage.removeItem("h3.ppinspect.mat"); } catch (e) {} });
    await ev(() => window.PPAiBuild.run("b = box w=1000 d=1000 h=1000 at=0,0,0\nc = cylinder r=200 h=500 at=1000,0,0", { fresh: true }));
    await ev(() => { const s = H3PushPull.state, so = s.M.solids.find((x) => /^b/.test(x.name)); H3PushPull.setSel({ f: s.M.f.filter((F) => F.grp === so.gid).map((F) => F.id), e: [], k: [] }); }); await p.waitForTimeout(400);
    await ev(() => document.querySelector('#ppSolid button[data-inspect]').click()); await p.waitForTimeout(800);
    const txt = () => ev(() => (document.getElementById("ppInspect") || {}).innerText || "");
    const t1 = await txt();
    check("🔍 Inspect on a 1 m box: size 1 m × 1 m × 1 m, 1 m³, 1240 kg in PLA, centre 0, 0, 500 mm, thinnest wall 1 m", /Size: 1 m × 1 m × 1 m/.test(t1) && /Volume: 1 m³/.test(t1) && /Mass: 1240 kg/.test(t1) && /Centre of mass: 0, 0, 500 mm/.test(t1) && /Thinnest wall: 1 m/.test(t1), t1);
    await ev(() => { const s = [...document.querySelectorAll("#ppInspect select")][0]; s.value = "steel"; s.dispatchEvent(new Event("change", { bubbles: true })); }); await p.waitForTimeout(500);
    const t2 = await txt();
    check("the material changed to steel = 7850 kg (remembered)", /Mass: 7850 kg/.test(t2) && (await ev(() => localStorage.getItem("h3.ppinspect.mat"))) === "steel", t2);
    await ev(() => { const s = document.querySelector("#ppInspect select[data-inspect-with]"); s.value = s.options[1].value; s.dispatchEvent(new Event("change", { bubbles: true })); }); await p.waitForTimeout(1500);
    const t3 = await txt(), rel = await ev(() => { const d = document.querySelector("#ppInspect [data-relation]"); return d ? d.dataset.relation : ""; });
    check("Near: the cylinder 30 cm beside it = a gap of 30 cm", rel === "gap" && /gap to c 1: 30 cm/.test(t3), { rel, t3 });
    await p.screenshot({ path: "/tmp/pp3202.png" });
    await ev(() => window.PPAiBuild.run("d = cylinder r=200 h=500 at=300,0,0", { fresh: false })); await p.waitForTimeout(300);
    await ev(() => { const s = H3PushPull.state, so = s.M.solids.find((x) => /^b/.test(x.name)); H3PushPull.setSel({ f: s.M.f.filter((F) => F.grp === so.gid).map((F) => F.id), e: [], k: [] }); }); await p.waitForTimeout(500);
    await ev(() => { const s = document.querySelector("#ppInspect select[data-inspect-with]"); s.value = [...s.options].find((o) => /^d/.test(o.textContent)).value; s.dispatchEvent(new Event("change", { bubbles: true })); }); await p.waitForTimeout(1500);
    const rel2 = await ev(() => { const d = document.querySelector("#ppInspect [data-relation]"); return d ? d.dataset.relation + " | " + d.textContent : ""; });
    check("a cylinder standing half in the box = it OVERLAPS", /^overlap/.test(rel2), rel2);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  finally { try { await ev(() => { const d = document.getElementById("pushpulldock"); if (d && d.classList.contains("maxed")) document.getElementById("ppMaxBtn").click(); }); await p.waitForTimeout(500); } catch (e) { /* closed */ } }   // leave no maximized Sketcher behind (the saved layout)
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
