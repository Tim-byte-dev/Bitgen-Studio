#!/usr/bin/env node
/* bitGen Studio 3.201.0 against the RUNNING app (+ a real browser, OpenCascade in the page): 🎛 THE CHAT'S LLM BUILDS SKETCHER
 * SOLIDS FROM A SHORT SCRIPT (ppaibuild.js - what the chat's sketch_build tool runs) + ▤ named edge picks. A script: a box with
 * its 4 vertical edges filleted, a cylinder post joined on top, a hole through the box beside it = one solid, volume
 * 120000 − 4·(1 − π/4)·2²·20 + π·10²·40 − π·3²·20 mm³, the steps in its timeline; a box with a slot box cut out; a fillet too big
 * is reported with ITS line and the rest still built; sketch_state answers the facts. The ▤ Edges row: Vertical = 4 edges picked,
 * Top rim = 4. Screenshot /tmp/pp3201.png */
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
    const script = ["# a bracket", "base = box w=100 d=60 h=20 at=0,0,0", "fillet base 2 vertical", "post = cylinder r=10 h=40 at=30,0,20", "join base post", "hole base d=6 at=-30,15 through"].join("\n");
    const r1 = await ev((s) => window.PPAiBuild.run(s, { fresh: true }), script);
    const want = 120000 - 4 * (1 - Math.PI / 4) * 4 * 20 + Math.PI * 100 * 40 - Math.PI * 9 * 20;
    const s1 = r1.solids && r1.solids[0];
    check("a script = ONE solid built step by step: box, fillet vertical, post joined, hole through - volume " + Math.round(want) + " mm³, 100×60×60 mm, its steps in the timeline", r1.ok && r1.solids.length === 1 && Math.abs(s1.volume_mm3 - want) < want * 2e-3 && s1.size_mm.join() === "100,60,60" && s1.features.length === 4, r1);
    await p.screenshot({ path: "/tmp/pp3201.png" });
    const r2 = await ev(() => window.PPAiBuild.run("plate = box w=80 d=40 h=10\nslot = box w=40 d=10 h=20 at=0,0,-5\ncut plate slot\nfillet plate 50 all\nchamfer plate 1 top", { fresh: true }));
    const s2 = r2.solids && r2.solids[0];
    check("a slot cut out of a plate (32000 − 4000 mm³); a fillet too big fails with ITS line (4) and the chamfer after it is still built", !r2.ok && r2.errors.length === 1 && r2.errors[0].line === 4 && r2.solids.length === 1 && s2.features.length === 3 && s2.volume_mm3 < 28000 && s2.volume_mm3 > 27800, r2);
    const bad = await ev(() => window.PPAiBuild.run("thing = blob r=3\nfillet nobody 2 top", { fresh: false }));
    check("an unknown shape / a missing name = errors by line, nothing broken", !bad.ok && bad.errors.some((e) => e.line === 1 && /unknown shape/.test(e.why)) && bad.errors.some((e) => e.line === 2 && /no solid called/.test(e.why)), bad);
    const st = await ev(() => window.PPAiBuild.act({ do: "sketch_state" }));
    check("sketch_state = the solids' facts (name, size, volume, faces, steps)", st.ok && /"solids":\[\{"name"/.test(st.result) && /volume_mm3/.test(st.result), st);
    // ▤ named edges
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    await ev(() => window.PPPrim.make("pr_box", {})); await idle();
    await ev(() => { const s = H3PushPull.state, so = s.M.solids[0]; H3PushPull.setSel({ f: s.M.f.filter((F) => F.grp === so.gid).map((F) => F.id), e: [], k: [] }); }); await p.waitForTimeout(400);
    const pickN = async (k) => { await ev((k) => document.querySelector('#ppSolid button[data-named="' + k + '"]').click(), k); await p.waitForTimeout(300); return ev(() => window.PPBrep.picked().map((x) => x.kind).join()); };
    const v = await pickN("vertical"), t = await pickN("top"), a = await pickN("all");
    check("▤ Edges: Vertical = the box's 4 upright edges picked, Top rim = its 4 top edges, All = 12", v === "edge,edge,edge,edge" && t === "edge,edge,edge,edge" && a.split(",").length === 12, { v, t, a });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  finally { try { await ev(() => { const d = document.getElementById("pushpulldock"); if (d && d.classList.contains("maxed")) document.getElementById("ppMaxBtn").click(); }); await p.waitForTimeout(500); } catch (e) { /* closed */ } }   // leave no maximized Sketcher behind (the saved layout)
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
