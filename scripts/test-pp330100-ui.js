#!/usr/bin/env node
/* bitGen Studio 3.301.0 against the RUNNING app (+ a real browser): ◐ SUBDIVIDE A PLAIN MESH in the 📏 Sketcher (ppsubdiv.js) -
 * a box of 6 loose faces: right-click a face = the usual menu + ◐ Subdivide …; ◐ once = 24 quads in a smooth group, rounded, one
 * undo step; ◐ again goes on from the quads (96); keep sharp edges keeps a box; a flat shape / a 🧊 solid's face: no ◐.
 * Screenshot /tmp/pp3301.png */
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
    const box = await ev(() => { const P = window.H3PushPull, s = P.state, b0 = P.snapshot(), G = window.PPGeo, a = 0.1;
      const q = [[[0, 0, 0], [0, a, 0], [a, a, 0], [a, 0, 0]], [[0, 0, a], [a, 0, a], [a, a, a], [0, a, a]], [[0, 0, 0], [a, 0, 0], [a, 0, a], [0, 0, a]], [[a, 0, 0], [a, a, 0], [a, a, a], [a, 0, a]], [[a, a, 0], [0, a, 0], [0, a, a], [a, a, a]], [[0, a, 0], [0, 0, 0], [0, 0, a], [0, a, a]]];
      const ids = q.map((pts) => (G.addFace(s.M, pts, { keepWinding: true }) || {}).id); P.commit("t", b0); return { ids, n: s.M.f.length }; });
    check("a box of 6 loose faces", box.n === 6 && box.ids.every((x) => x != null), box);
    await ev(() => { const V = H3PushPull.state.V; V.view("iso"); V.extents(); }); await p.waitForTimeout(400);
    const menu = await ev((fid) => { const m = window.PPFaceMenu.itemsFor({ face: fid, point: [0.05, 0.05, 0.1] }, [500, 400]); return m ? { head: m.head, items: m.items.map((x) => x[0]) } : null; }, box.ids[1]);
    check("right-click a face: the usual items + ◐ Subdivide / × 2 / keep sharp edges / keep the outline", menu && menu.items.includes("⬆ Extrude") && ["◐ Subdivide (smooth)", "◐ Subdivide × 2", "◐ Subdivide, keep sharp edges", "◐ Subdivide, keep the outline"].every((x) => menu.items.includes(x)), menu);
    const u0 = await ev(() => H3PushPull.state.undo.length);
    await ev((fid) => { const m = window.PPFaceMenu.itemsFor({ face: fid, point: [0.05, 0.05, 0.1] }, [500, 400]); m.items.find((x) => x[0] === "◐ Subdivide (smooth)")[2](); }, box.ids[1]); await p.waitForTimeout(600);
    const s1 = await ev(() => { const M = H3PushPull.state.M, g = M.g.find((x) => x.soft && /smooth/.test(x.name)), fs = M.f.filter((F) => F.grp === (g && g.id)); let r = 0; fs.forEach((F) => F.loops[0].forEach((i) => { const p = M.v[i]; r = Math.max(r, Math.hypot(p[0] - 0.05, p[1] - 0.05, p[2] - 0.05)); }));
      return { faces: M.f.length, inGroup: fs.length, quads: fs.every((F) => F.loops[0].length === 4), g: g && { name: g.name, soft: g.soft, crease: g.crease }, maxR: r, undo: H3PushPull.state.undo.length }; });
    check("◐ once: 24 quads in a smooth group (crease 30), the box rounded (no point as far out as its corners), one undo step", s1.faces === 24 && s1.inGroup === 24 && s1.quads && s1.g && s1.g.soft && s1.g.crease === 30 && s1.maxR < 0.0866 * 0.8 && s1.undo === u0 + 1, s1);
    await p.screenshot({ path: "/tmp/pp3301.png" });
    const fid2 = await ev(() => H3PushPull.state.M.f[0].id);
    await ev((fid) => window.PPSubdiv.run(fid, { levels: 1 }), fid2); await p.waitForTimeout(500);
    const n2 = await ev(() => ({ n: H3PushPull.state.M.f.length, groups: H3PushPull.state.M.g.length }));
    check("◐ again: goes on from the quads - 96, the same group", n2.n === 96 && n2.groups === 1, n2);
    await ev(() => { H3PushPull.undo(); H3PushPull.undo(); }); await p.waitForTimeout(700);
    const back = await ev(() => H3PushPull.state.M.f.length);
    check("↶ twice: the 6 faces back", back === 6, back);
    const fid3 = await ev(() => H3PushPull.state.M.f[0].id);
    await ev((fid) => window.PPSubdiv.run(fid, { levels: 2, sharp: 60 }), fid3); await p.waitForTimeout(500);
    const s3 = await ev(() => { const M = H3PushPull.state.M; let off = 0; M.f.forEach((F) => F.loops[0].forEach((i) => { const p = M.v[i], d = Math.min(...p.map((x) => Math.min(Math.abs(x), Math.abs(x - 0.1)))); off = Math.max(off, d); })); return { n: M.f.length, off }; });
    check("keep sharp edges: 96 faces, every point still on the box's sides", s3.n === 96 && s3.off < 1e-9, s3);
    await ev(() => H3PushPull.undo()); await p.waitForTimeout(600);
    // a flat drawn shape: no ◐
    const flatMenu = await ev(() => { const P = window.H3PushPull, s = P.state, b0 = P.snapshot(); const F = window.PPGeo.addFace(s.M, [[0.3, 0, 0], [0.4, 0, 0], [0.4, 0.1, 0], [0.3, 0.1, 0]]); P.commit("t", b0); const m = window.PPFaceMenu.itemsFor({ face: F.id, point: [0.35, 0.05, 0] }, [500, 400]); return m ? m.items.map((x) => x[0]) : []; });
    check("a flat shape you drew: its usual menu, no ◐ (it would stay flat)", flatMenu.includes("⬆ Extrude") && !flatMenu.some((x) => /◐/.test(x)), flatMenu);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
