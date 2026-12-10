#!/usr/bin/env node
/* bitGen Studio 3.300.0 against the RUNNING app (+ a real browser, OpenCascade in the page): ↔ DRIVING DISTANCES in the 📏 Sketcher
 * (ppdrive.js) on a 100 mm cube - ◇ Pick ▸ Faces ▸ ↔ Distance (offered with two faces), bottom + top: the panel at 100, 150 = 1.5 ×
 * (the top to z 150 mm), one ↔ step, its arrow; ✎ from the timeline -> 60 (the faces follow); the Measurements box; both faces moving
 * half each. Screenshot /tmp/pp3300.png */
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
    const M = H3PushPull.state.M, so = M.solids[0]; let v = 0, zmax = -1e9;
    M.f.forEach((F) => { if (F.grp !== so.gid) return; const [a, b, c] = F.loops[0].map((i) => M.v[i]); [a, b, c].forEach((q) => { zmax = Math.max(zmax, q[2]); }); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; });
    return { id: so.id, vol: +v.toFixed(8), zmax, feats: so.body.features, undo: H3PushPull.state.undo.length, err: window.PPSolid.state.err };
  });
  const at = (w) => ev((w) => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen(w); return [r.left + s[0], r.top + s[1]]; }, w);
  const pickSolid = () => ev(() => { const s = H3PushPull.state, so = s.M.solids[0]; H3PushPull.setSel({ f: s.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); });
  const idle2 = async () => { await p.waitForTimeout(300); await p.waitForFunction(() => !window.PPSolid.busy() && !window.PPBrep.state.waiting, null, { timeout: 180000 }); await p.waitForTimeout(300); };
  const pickFace = async (w) => {
    await pickSolid(); await p.waitForTimeout(400);
    await p.click('#ppSolid button[data-pick="face"]'); await idle2();
    const f1 = await at(w); await p.mouse.move(f1[0], f1[1]); await p.waitForTimeout(300); await p.mouse.click(f1[0], f1[1]); await p.waitForTimeout(300);
    return ev(() => window.PPBrep.state.picks.map((x) => ({ kind: x.kind, ref: x.ref })));
  };  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPFlex && window.PPBrep && window.PPSection && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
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
    await ev(() => { const P = window.H3PushPull, s = P.state, b0 = P.snapshot(), F = window.PPGeo.addFace(s.M, [[0, 0, 0], [0.1, 0, 0], [0.1, 0.1, 0], [0, 0.1, 0]]); P.commit("t", b0); P.setSel({ f: [F.id] }); window.PPSolid.run("sx_extrude"); }); await idle();
    await ev(() => window.PPSolid.setField("dist", "100")); await idle(); await ev(() => window.PPSolid.ok()); await idle();
    await pickSolid(); await ev(() => { const V = H3PushPull.state.V; V.view("iso"); V.extents(); }); await p.waitForTimeout(500);
    const a0 = await info(), v0 = a0.vol;
    check("a 100 mm cube = 0.001 m³", Math.abs(v0 - 0.001) < 1e-8, v0);
    const pk = await pickFace([0.05, 0.05, 0.1]);
    const btn = await ev(() => { const b = [...document.querySelectorAll("#ppSolid button")].find((x) => x.textContent === "↔ Distance"); return b ? { dis: b.disabled } : null; });
    check("◇ Pick ▸ Faces offers ↔ Distance - off with one face picked", pk.length === 1 && btn && btn.dis === true, btn);
    await ev(() => { const x = [...document.querySelectorAll("#ppSolid button")].find((b) => b.textContent === "✕"); if (x) x.click(); });
    const sid = await ev(() => H3PushPull.state.M.solids[0].id);
    const start = (picks) => ev(([sid, picks]) => { const so = H3PushPull.state.M.solids.find((x) => x.id === sid); return !!window.PPDrive.start(so, picks); }, [sid, picks]);
    await start([{ ref: { p: [30, 40, 0], n: [0, 0, -1] } }, { ref: { p: [60, 20, 100], n: [0, 0, 1] } }]); await idle();
    const s1 = await ev(() => { const b = document.getElementById("ppSolid"), s = window.PPSolid.sess(); return { head: (b.querySelector(".sh") || {}).textContent, ks: [...b.querySelectorAll("[data-k]")].map((x) => x.dataset.k), type: s && s.type, d: s && s.d, arrows: window.PPSolid.handles().map((h) => h.kind + ":" + h.k + "=" + h.v), flush: [...b.querySelectorAll("button")].some((x) => /Flush/.test(x.textContent)) }; });
    check("↔ Distance's panel: Distance (100 now) / Moves (the 2nd face); its arrow = the distance; no ≡ Flush (they face apart)", /↔ Distance/.test(s1.head) && s1.type === "dimface" && s1.ks.includes("value") && s1.ks.includes("move") && s1.d.value === "100" && s1.d.move === "b" && s1.arrows.join() === "arrow:value=100" && !s1.flush, s1);
    await ev(() => window.PPSolid.setField("value", "150")); await idle();
    await p.screenshot({ path: "/tmp/pp3300.png" });
    await ev(() => window.PPSolid.ok()); await idle();
    const a1 = await info(), f1 = a1.feats[a1.feats.length - 1];
    check("✓ OK at 150: the top goes to z 150 mm - 1.5 ×, a ↔ step, one undo step", f1.type === "dimface" && f1.value === "150" && Math.abs(a1.vol / v0 - 1.5) < 1e-3 && Math.abs(a1.zmax - 0.15) < 1e-6 && a1.undo === a0.undo + 1, { f1: [f1.type, f1.value], r: a1.vol / v0, zmax: a1.zmax, err: a1.err });
    const lab = await ev(() => [...document.querySelectorAll("#ppSolid .sf span")].map((x) => x.textContent).find((t) => /↔/.test(t)) || "");
    check("the timeline: ↔ Distance 1 = 15 cm (or 150 mm)", /↔ Distance 1 = /.test(lab), lab);
    // ✎ change it later from the timeline -> 60
    await ev(([sid, fid]) => window.PPSolid.edit(sid, fid), [sid, f1.id]); await idle();
    const s2 = await ev(() => { const s = window.PPSolid.sess(); return s && { mode: s.mode, type: s.type, v: s.d.value, a: s.d.a, b: s.d.b }; });
    await ev(() => window.PPSolid.vcb("60mm")); await idle();
    const typed = await ev(() => window.PPSolid.sess().d.value);
    await ev(() => window.PPSolid.ok()); await idle();
    const a2 = await info();
    check("✎ from the timeline: the step reopens (its faces kept); typed 60 mm in the Measurements box -> 0.6 ×, top at z 60", s2 && s2.mode === "edit" && s2.type === "dimface" && s2.v === "150" && s2.a && s2.b && typed === "60" && Math.abs(a2.vol / v0 - 0.6) < 1e-3 && Math.abs(a2.zmax - 0.06) < 1e-6, { s2, typed, r: a2.vol / v0, zmax: a2.zmax, err: a2.err });
    // both faces, half each: 60 -> 100 = 20 mm down, 20 mm up (z -20 .. 80)
    await start([{ ref: { p: [50, 50, 0], n: [0, 0, -1] } }, { ref: { p: [50, 50, 60], n: [0, 0, 1] } }]); await idle();
    await ev(() => { window.PPSolid.setField("move", "sym"); window.PPSolid.setField("value", "100"); }); await idle();
    await ev(() => window.PPSolid.ok()); await idle();
    const a3 = await info();
    const zmin = await ev(() => { const M = H3PushPull.state.M, so = M.solids[0]; let z = 1e9; M.f.forEach((F) => { if (F.grp !== so.gid) return; F.loops[0].forEach((i) => { z = Math.min(z, M.v[i][2]); }); }); return z; });
    check("Moves: both, half each - 60 -> 100: z −20 to 80, the cube 1 × again", Math.abs(a3.vol / v0 - 1) < 1e-3 && Math.abs(a3.zmax - 0.08) < 1e-6 && Math.abs(zmin + 0.02) < 1e-6, { r: a3.vol / v0, zmax: a3.zmax, zmin, err: a3.err });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
