#!/usr/bin/env node
/* bitGen Studio 3.203.0 against the RUNNING app: 🖨 PRINT CHECKS in 🔍 Inspect. A mushroom built by script (a 20 mm stem + a
 * 100 × 100 × 10 cap on top, joined): "⚠ overhang over 45°" about 100 cm² as it stands, best side down +Z (the cap on the bed);
 * a 100 mm box shelled 0.5 mm: "⚠ a wall 0.5 mm - under 0.8 mm"; min wall 0.4 mm picked = ✓. Screenshot /tmp/pp3203.png */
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
    await ev(() => { try { localStorage.removeItem("h3.ppinspect.minwall"); } catch (e) {} });
    const open = async (re) => { await ev((re) => { const s = H3PushPull.state, so = s.M.solids.find((x) => new RegExp(re).test(x.name)); H3PushPull.setSel({ f: s.M.f.filter((F) => F.grp === so.gid).map((F) => F.id), e: [], k: [] }); }, re); await p.waitForTimeout(400);
      await ev(() => { if (!document.getElementById("ppInspect")) document.querySelector('#ppSolid button[data-inspect]').click(); }); await p.waitForTimeout(1200);
      return ev(() => { const b = document.getElementById("ppInspect"), q = (s) => b && b.querySelector(s); return { text: b ? b.innerText : "", oh: q("[data-overhang]") ? +q("[data-overhang]").dataset.overhang : null, best: q("[data-best-down]") ? q("[data-best-down]").dataset.bestDown : null }; }); };
    const r1 = await ev(() => window.PPAiBuild.run("stem = box w=20 d=20 h=40 at=0,0,0\ncap = box w=100 d=100 h=10 at=0,0,40\njoin stem cap", { fresh: true }));
    const m = await open("^stem");
    check("🖨 a mushroom standing: ⚠ about 96 cm² over 45° needs supports (the cap's underside less the stem), best side down +Z", r1.ok && m.oh > 9500 && m.oh < 10001 && m.best === "+Z" && /needs supports/.test(m.text), { r1: r1.errors, m });
    await p.screenshot({ path: "/tmp/pp3203.png" });
    await ev(() => window.PPAiBuild.run("b = box w=100 d=100 h=100\nshell b 0.5 open=top", { fresh: true }));
    const s1 = await open("^b");
    check("a box shelled 0.5 mm: ⚠ a wall 0.5 mm - under the 0.8 mm minimum", /⚠ a wall 0\.5 mm - under/.test(s1.text), s1.text);
    await ev(() => { const s = document.querySelector("#ppInspect select[data-min-wall]"); s.value = "0.4"; s.dispatchEvent(new Event("change", { bubbles: true })); }); await p.waitForTimeout(600);
    const s2 = await ev(() => document.getElementById("ppInspect").innerText);
    check("the minimum set to 0.4 mm = ✓ walls (remembered)", /✓ walls ≥/.test(s2) && (await ev(() => localStorage.getItem("h3.ppinspect.minwall"))) === "0.4", s2);
    await ev(() => { try { localStorage.removeItem("h3.ppinspect.minwall"); } catch (e) {} });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  finally { try { await ev(() => { const d = document.getElementById("pushpulldock"); if (d && d.classList.contains("maxed")) document.getElementById("ppMaxBtn").click(); }); await p.waitForTimeout(500); } catch (e) { /* closed */ } }   // leave no maximized Sketcher behind (the saved layout)
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
