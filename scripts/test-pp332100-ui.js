#!/usr/bin/env node
/* bitGen Studio 3.321.0 against the RUNNING app (+ a real browser, OpenCascade in the page): ◈ MATERIALS FOR SOLIDS - a ◼ box 200 × 100 × 80:
 * the solid panel's ◈ Material (Steel for the whole solid - metal with a reflection), the colour box as a tint, a ◇ picked top face given
 * Walnut alone, kept through a ⊙ hole drilled (faces rebuilt), Inspect's mass from its own material. Screenshot /tmp/pp3321.png. */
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
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPMaterials && window.PPBrep && window.PPPrim && window.PPInspect !== undefined, null, { timeout: 60000 });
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
    const pickSolid = () => ev(() => { const s = H3PushPull.state, so = s.M.solids[0]; H3PushPull.setSel({ f: s.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); });
    const mats = () => ev(() => { const M = H3PushPull.state.M, so = M.solids[0], c = {}; M.f.forEach((F) => { if (F.grp === so.gid) c[F.mat] = (c[F.mat] || 0) + 1; }); return c; });
    const choose = (v) => ev((v) => { const s = document.querySelector("#ppSolid .ppmatsel"); s.value = v; s.dispatchEvent(new Event("change")); }, v);
    await pickSolid(); await p.waitForTimeout(500);
    const row0 = await ev(() => { const r = document.querySelector("#ppSolid .ppmatrow"); return r ? { t: r.textContent.slice(0, 40), n: r.querySelectorAll("option").length, g: [...r.querySelectorAll("optgroup")].map((g) => g.label) } : null; });
    check("the solid's panel has ◈ Material - the library in Metals / Plastics / Woods / Other", row0 && /◈ Material/.test(row0.t) && row0.n >= 31 && row0.g.join() === "Metals,Plastics,Woods,Other", row0);
    await choose("steel"); await idle(); await pickSolid(); await p.waitForTimeout(400);
    const m1 = await mats(), metal = await ev(() => { let n = 0; H3PushPull.state.V.scene.traverse((o) => { if (o.isMesh && o.material && o.material.metalness === 1 && o.material.envMap) n++; }); return n; });
    check("Steel for the whole solid: every face steel, drawn as metal with the studio reflection", Object.keys(m1).join() === "mat:pm-steel" && metal >= 1, { m1, metal });
    await ev(() => { const c = document.querySelector("#ppSolid .sh input[type=color]"); c.value = "#3366cc"; c.dispatchEvent(new Event("change")); }); await idle(); await pickSolid(); await p.waitForTimeout(400);
    const m2 = await mats(), tip = await ev(() => document.querySelector("#ppSolid .sh input[type=color]").title);
    check("the colour box then TINTS the steel (mat:pm-steel|#3366cc), its tip says so", Object.keys(m2).join() === "mat:pm-steel|#3366cc" && /tint/i.test(tip), { m2, tip });
    // ◇ the top face picked: only it gets walnut
    await ev((sid) => { window.PPBrep.start(sid, "face"); window.PPBrep.state.picks = [{ kind: "face", sid, g: 0, ref: { p: [20, 10, 80], n: [0, 0, 1] } }]; window.PPSolid.paint(); }, sid); await p.waitForTimeout(500);
    const row1 = await ev(() => { const r = document.querySelector("#ppSolid .ppmatrow"); return r ? r.textContent.slice(0, 40) : null; });
    check("with a ◇ face picked the row says so (1 picked face)", /1 picked face/.test(row1 || ""), row1);
    await choose("walnut"); await idle();
    const m3 = await mats(), fm = await ev(() => H3PushPull.state.M.solids[0].fmat);
    const topOk = await ev(() => { const M = H3PushPull.state.M, so = M.solids[0]; let up = 0, bad = 0; M.f.forEach((F) => { if (F.grp !== so.gid) return; const ps = F.loops[0].map((k) => M.v[k] || window.PPGeo.vtx && window.PPGeo.vtx(M, k)); const zs = ps.filter(Boolean).map((q) => q[2]); const top = zs.length && Math.min(...zs) > Math.max(...zs) - 1e-6 && Math.max(...zs) > 0; if (F.mat === "mat:pm-walnut") { if (!top) bad++; else up++; } }); return { up, bad }; });
    check("the picked top face alone walnut, the rest still tinted steel (so.fmat keeps it by place)", m3["mat:pm-walnut"] >= 2 && m3["mat:pm-steel|#3366cc"] >= 10 && Array.isArray(fm) && fm.length === 1 && fm[0].m === "walnut" && topOk.bad === 0, { m3, fm, topOk });
    await ev(() => window.PPBrep.stop()); await idle();
    await ev((sid) => window.PPSolid.addFeat(sid, { type: "hole", dia: "30", depth: "0", thru: true, pts: [{ p: [40, 0, 80], n: [0, 0, 1] }] }), sid); await idle();
    const m4 = await mats();
    check("a ⊙ hole drilled through the top (faces rebuilt): the top still walnut, the hole's wall the steel", m4["mat:pm-walnut"] >= 2 && Object.keys(m4).every((k) => k === "mat:pm-walnut" || k === "mat:pm-steel|#3366cc"), m4);
    await pickSolid(); await p.waitForTimeout(300);
    await ev(() => { const bt = document.querySelector("#ppSolid button[data-inspect]"); if (bt && !bt.classList.contains("on")) bt.click(); }); await p.waitForTimeout(800);
    await p.waitForFunction(() => document.querySelector("#ppInspect .ppownmass") || /Mass/.test((document.querySelector("#ppInspect") || {}).textContent || ""), null, { timeout: 60000 }).catch(() => {});
    const own = await ev(() => { const d = document.querySelector("#ppInspect .ppownmass"); return d ? d.textContent : null; });
    check("Inspect: the mass of its own material first (Steel, 7.85 g/cm³)", own !== null && /Steel/.test(own) && /7\.85/.test(own), own);
    await p.screenshot({ path: "/tmp/pp3321.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
