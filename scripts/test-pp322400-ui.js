#!/usr/bin/env node
/* bitGen Studio 3.224.0 against the RUNNING app: ⤓ Export ▾ ▸ ".obj with quads (+ .mtl - welded, for subdividing)" (Tim: "quads on
 * export - yes"). A 🧊 box 100 × 60 × 20 mm + a box on its top (a boss): two downloads <model>_quads.obj + .mtl; the .obj welded
 * (each corner once) and quads only (the holed top = 4 quads round the boss); the usual ".obj (+ .mtl)" stays triangles; the
 * status says the counts. (Built from test-pp320400-ui.js.) */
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
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPQuads && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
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
    await ev(() => window.PPAiBuild.run("b = box w=100 d=60 h=20 at=0,0,0\nc = box w=20 d=10 h=5 at=0,0,20\njoin b c", { fresh: true })); await p.waitForTimeout(800);
    await p.waitForFunction(() => !window.PPSolid.busy(), null, { timeout: 120000 }); await p.waitForTimeout(500);
    const solids = await ev(() => (H3PushPull.state.M.solids || []).map((s) => s.body.features.map((f) => f.type + (f.mode ? ":" + f.mode : "")).join()));
    const pick = (re) => ev((s) => { const b = [...document.querySelectorAll("#pushpulldock button")].find((x) => /^⤓ Export/.test(x.textContent.trim())); if (b) b.click(); return new Promise((ok) => setTimeout(() => { const it = [...document.querySelectorAll(".ppmenu *")].find((x) => new RegExp(s).test(x.textContent.trim()) && x.children.length === 0); if (it) it.click(); ok(!!it); }, 600)); }, re);
    const grab = async (re, n) => {
      const got = []; const on = (d) => got.push(d); p.on("download", on);
      const ok = await pick(re);
      for (let i = 0; i < 40 && got.length < n; i++) await p.waitForTimeout(250);
      p.off("download", on);
      const files = {}; for (const d of got) { const f = "/tmp/pp3224-" + d.suggestedFilename(); await d.saveAs(f); files[d.suggestedFilename()] = require("fs").readFileSync(f, "utf8"); }
      return { ok, files };
    };
    const q = await grab("^\\.obj with quads \\(\\+ \\.mtl", 2);
    const names = Object.keys(q.files), objN = names.find((n) => /_quads\.obj$/.test(n)), mtlN = names.find((n) => /_quads\.mtl$/.test(n));
    const lines = objN ? q.files[objN].split("\n") : [], F = lines.filter((l) => /^f /.test(l)).map((l) => l.split(" ").length - 1), V = lines.filter((l) => /^v /.test(l));
    const status = await ev(() => document.body.innerText.match(/⤓ [^\n]*quads[^\n]*/) ? document.body.innerText.match(/⤓ [^\n]*quads[^\n]*/)[0] : "");
    check("one solid: the box with the box joined on top (the boss)", solids.length === 1 && /extrude:new,combine:join/.test(solids[0]), solids);
    check("⤓ Export ▾ ▸ .obj with quads = two downloads <model>_quads.obj + _quads.mtl (its mtllib)", q.ok && objN && mtlN && new RegExp("mtllib " + mtlN.replace(/\./g, "\\.")).test(q.files[objN]) && /newmtl pp_/.test(q.files[mtlN]), names);
    check("… quads only: 14 four-corner faces (5 box sides + the top's 4 round the boss + the boss's 5), no triangle; welded: 16 vertices", F.length === 14 && F.every((k) => k === 4) && V.length === 16, { faces: F, v: V.length });
    check("… the status says the counts", /14 quads, 0 triangles, 16 vertices \(welded\)/.test(status), status);
    const u = await grab("^\\.obj \\(\\+ \\.mtl\\)", 2), uo = Object.keys(u.files).find((n) => /\.obj$/.test(n)), uf = uo ? u.files[uo].split("\n").filter((l) => /^f /.test(l)) : [];
    check("the usual .obj (+ .mtl) is unchanged: triangles (28), not welded", uf.length === 28 && uf.every((l) => l.split(" ").length === 4), { n: uf.length });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run (" + (e.message || e).slice(0, 300) + ")", false); }
  finally { try { await ev(() => { if (window.H3PushPull && H3PushPull.state.max && document.getElementById("ppMaxBtn")) document.getElementById("ppMaxBtn").click(); }); } catch (e) { /* fine */ } await b.close(); }
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
