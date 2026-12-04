#!/usr/bin/env node
/* bitGen Studio 3.169.0 against the RUNNING app (+ a real browser, OpenCascade in the page): ⇔ MAKE FLEXIBLE + ⌿ MAKE THE CUT REAL
 * in the 📏 Sketcher - a 200 mm square extruded 1 m: its panel offers ⇔ Make flexible; click = a sweep along a straight path (the
 * same volume, one undo step, ✎ Path offered); the ✂ section cut at 0.3 m offers ⌿ Keep / ⌿ Split; ⌿ Split = the part shown
 * stays (0.3 of it) + a new solid with the rest (0.7) in ONE undo step; undone; ⌿ Keep = 0.3 kept, a ⌿ Cut step in its timeline;
 * the step edited (Plane 500 = half kept, Keep the other side = the top 0.5). Screenshot /tmp/pp3169.png */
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
  const info = () => ev(() => {
    const M = H3PushPull.state.M, out = (M.solids || []).map((so) => {
      let v = 0; M.f.forEach((F) => { if (F.grp !== so.gid) return; const [a, b, c] = F.loops[0].map((i) => M.v[i]); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; });
      return { id: so.id, name: so.name, vol: +v.toFixed(8), types: so.body.features.map((f) => f.type), feats: so.body.features, sk: so.sk };
    });
    return { solids: out, undo: H3PushPull.state.undo.length, err: window.PPSolid.state.err };
  });
  const pick = (i) => ev((i) => { const s = H3PushPull.state, so = s.M.solids[i || 0]; H3PushPull.setSel({ f: s.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); }, i);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPFlex && window.PPSection && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => {
      localStorage.setItem("h3.pp.section.open", "1");
      const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock");
      const pd = document.getElementById("promptdock"); if (pd && !pd.classList.contains("dockgone")) toggleDockGone("promptdock", "tP");
      localStorage.setItem("h3.dockmax.off", "1"); document.getElementById("pushpulldock").scrollIntoView({ block: "start" });
    });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T, null, { timeout: 40000 });
    await ev(() => { if (window.Body3D.setEngine) window.Body3D.setEngine("occ"); window.PPSection.state.open = true; document.getElementById("ppMaxBtn").click(); });
    await p.waitForTimeout(3000);
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    await ev(() => { const P = window.H3PushPull, s = P.state, b0 = P.snapshot(), F = window.PPGeo.addFace(s.M, [[0, 0, 0], [0.2, 0, 0], [0.2, 0.2, 0], [0, 0.2, 0]]); P.commit("t", b0); P.setSel({ f: [F.id] }); window.PPSolid.run("sx_extrude"); }); await idle();
    await ev(() => window.PPSolid.setField("dist", "1000")); await idle(); await ev(() => window.PPSolid.ok()); await idle();
    await pick(); await ev(() => { H3PushPull.state.V.view("iso"); H3PushPull.state.V.extents(); }); await p.waitForTimeout(500);
    const a0 = await info(), v0 = a0.solids[0] && a0.solids[0].vol;
    check("a 200 mm square extruded 1 m = 0.04 m³", Math.abs(v0 - 0.04) < 1e-6, a0.solids.map((s) => s.vol));
    const fb = await ev(() => { const x = document.querySelector("#ppSolid button[data-flex]"); return x && { t: x.textContent, dis: x.disabled }; });
    check("its panel offers ⇔ Make flexible", fb && fb.t === "⇔ Make flexible" && !fb.dis, fb);
    await ev(() => document.querySelector("#ppSolid button[data-flex]").click()); await idle(); await pick(); await p.waitForTimeout(400);
    const a1 = await info(), s1 = a1.solids[0], f1 = s1.feats[0], p1 = s1.sk[f1.path];
    const hasPath = await ev(() => [...document.querySelectorAll("#ppSolid button")].some((x) => x.textContent === "✎ Path") && !document.querySelector("#ppSolid button[data-flex]"));
    check("⇔: the extrusion is a sweep along a straight 2-node path - the same volume, one undo step; the panel now offers ✎ Path (no ⇔)",
      f1.type === "sweep" && p1 && p1.shapePath3 && p1.shapePath3.nodes.length === 2 && Math.abs(s1.vol - v0) < 1e-7 && a1.undo === a0.undo + 1 && hasPath, { f1, p1, vol: s1.vol, undo: [a0.undo, a1.undo], hasPath });
    await ev(() => window.PPSection.set({ mode: "one", axis: "z", hi: 0.3, lo: null })); await p.waitForTimeout(600);
    const cb = await ev(() => [...document.querySelectorAll("#ppSection button[data-cut]")].map((x) => x.dataset.cut + ":" + x.textContent));
    await p.screenshot({ path: "/tmp/pp3169.png" });
    check("the ✂ section cut at 0.3 m offers ⌿ Keep and ⌿ Split", cb.join() === "keep:⌿ Keep,both:⌿ Split", cb);
    await ev(() => document.querySelector('#ppSection button[data-cut="both"]').click()); await idle();
    const a2 = await info(), k2 = a2.solids.map((s) => s.vol / v0);
    check("⌿ Split: the part the section shows stays (0.3) + a new solid \"… (cut off)\" with the rest (0.7) - ONE undo step, each with a ⌿ Cut step",
      a2.solids.length === 2 && Math.abs(k2[0] - 0.3) < 1e-4 && Math.abs(k2[1] - 0.7) < 1e-4 && /\(cut off\)$/.test(a2.solids[1].name) && a2.undo === a1.undo + 1 && a2.solids.every((s) => s.types[s.types.length - 1] === "split"), { k2, names: a2.solids.map((s) => s.name), undo: [a1.undo, a2.undo], types: a2.solids.map((s) => s.types), err: a2.err });
    await ev(() => H3PushPull.undo()); await p.waitForTimeout(800);
    const a3 = await info();
    check("↶ undo: one solid again, the whole volume", a3.solids.length === 1 && Math.abs(a3.solids[0].vol - v0) < 1e-7, a3.solids.map((s) => s.vol));
    await p.waitForTimeout(300);
    await ev(() => document.querySelector('#ppSection button[data-cut="keep"]').click()); await idle();
    const a4 = await info(), s4 = a4.solids[0], cutF = s4 && s4.feats[s4.feats.length - 1];
    check("⌿ Keep: the solid keeps the 0.3 the section shows - a ⌿ Cut step (split, plane any) last in its timeline, one undo step",
      a4.solids.length === 1 && Math.abs(s4.vol / v0 - 0.3) < 1e-4 && cutF.type === "split" && cutF.plane === "any" && a4.undo === a3.undo + 1, { vol: s4 && s4.vol / v0, cutF, undo: [a3.undo, a4.undo] });
    await ev(() => window.PPSection.reset()); await pick(); await p.waitForTimeout(300);
    const tl = await ev(() => document.getElementById("ppTimeline") ? document.getElementById("ppTimeline").textContent : "");
    check("the timeline shows the ⌿ Cut step", /⌿/.test(tl), tl.slice(0, 200));
    await ev(([sid, fid]) => window.PPSolid.edit(sid, fid), [s4.id, cutF.id]); await p.waitForTimeout(500);
    const fields = await ev(() => [...document.querySelectorAll("#ppSolid [data-k]")].map((x) => x.dataset.k));
    check("✎ editing the ⌿ Cut step shows Plane and Keep", fields.includes("c") && fields.includes("keep"), fields);
    await ev((c) => window.PPSolid.setField("c", c), String(+cutF.c + (cutF.n[2] < 0 ? 200 : -200))); await idle();
    await ev(() => window.PPSolid.ok()); await idle();
    const a5 = await info();
    check("Plane moved 200 mm toward the rest: half of the solid kept (0.5)", Math.abs(a5.solids[0].vol / v0 - 0.5) < 1e-4, a5.solids[0].vol / v0);
    await ev(([sid, fid]) => window.PPSolid.edit(sid, fid), [s4.id, cutF.id]); await p.waitForTimeout(500);
    await ev(() => window.PPSolid.setField("keep", "neg")); await idle(); await ev(() => window.PPSolid.ok()); await idle();
    const a6 = await info(), zs = await ev(() => { const M = H3PushPull.state.M, so = M.solids[0], z = []; M.f.forEach((F) => { if (F.grp === so.gid) F.loops[0].forEach((i) => z.push(M.v[i][2])); }); return [Math.min(...z), Math.max(...z)]; });
    check("Keep: the other side - the top half (z 0.5 … 1 m)", Math.abs(a6.solids[0].vol / v0 - 0.5) < 1e-4 && Math.abs(zs[0] - 0.5) < 1e-6 && Math.abs(zs[1] - 1) < 1e-6, { r: a6.solids[0].vol / v0, zs });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
