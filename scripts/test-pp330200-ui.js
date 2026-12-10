#!/usr/bin/env node
/* bitGen Studio 3.302.0 against the RUNNING app (+ a real browser): ▽ DECIMATE A BIG MESH in the 📏 Sketcher (ppdecimate.js) - a
 * sphere of 1520 triangles in a soft group (as an import): right-click = ◐ Subdivide + ▽ Decimate to 50 / 25 / 10 %; ▽ 25 % = 380
 * triangles, still round and closed, one undo step; a small shape (under 20 faces) gets no ▽. Screenshot /tmp/pp3302.png */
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
    const sph = await ev(() => { const P = window.H3PushPull, s = P.state, M = s.M, b0 = P.snapshot(), NU = 40, NV = 20, r = 0.1, c = [0, 0, 0.1];
      const V = [[0, 0, 1]]; for (let j = 1; j < NV; j++) { const th = Math.PI * j / NV; for (let i = 0; i < NU; i++) { const ph = 2 * Math.PI * i / NU; V.push([Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)]); } } V.push([0, 0, -1]);
      const S = V.length - 1, at = (j, i) => 1 + (j - 1) * NU + (i % NU), T = [];
      for (let i = 0; i < NU; i++) T.push([0, at(1, i), at(1, i + 1)]);
      for (let j = 1; j < NV - 1; j++) for (let i = 0; i < NU; i++) { T.push([at(j, i), at(j + 1, i), at(j + 1, i + 1)]); T.push([at(j, i), at(j + 1, i + 1), at(j, i + 1)]); }
      for (let i = 0; i < NU; i++) T.push([S, at(NV - 1, i + 1), at(NV - 1, i)]);
      const base = M.v.length; V.forEach((p) => M.v.push([c[0] + p[0] * r, c[1] + p[1] * r, c[2] + p[2] * r]));
      const gid = M.n++; M.g.push({ id: gid, name: "Scan", soft: true, crease: 30 });
      T.forEach((t) => M.f.push({ id: M.n++, loops: [t.map((x) => base + x)], mat: "#88aacc", grp: gid }));
      P.commit("t", b0); return { n: M.f.length, first: M.f[0].id }; });
    check("an imported-like sphere: 1520 triangles in a soft group", sph.n === 1520, sph);
    await ev(() => { const V = H3PushPull.state.V; V.view("iso"); V.extents(); }); await p.waitForTimeout(400);
    const menu = await ev((fid) => { const m = window.PPFaceMenu.itemsFor({ face: fid, point: [0, 0, 0.2] }, [500, 400]); return m ? m.items.map((x) => x[0]) : null; }, sph.first);
    check("right-click: ◐ Subdivide and ▽ Decimate to 50 / 25 / 10 % together", menu && ["◐ Subdivide (smooth)", "▽ Decimate to 50 %", "▽ Decimate to 25 %", "▽ Decimate to 10 %"].every((x) => menu.includes(x)), menu);
    const u0 = await ev(() => H3PushPull.state.undo.length);
    await ev((fid) => { const m = window.PPFaceMenu.itemsFor({ face: fid, point: [0, 0, 0.2] }, [500, 400]); m.items.find((x) => x[0] === "▽ Decimate to 25 %")[2](); }, sph.first); await p.waitForTimeout(800);
    const d = await ev(() => { const M = H3PushPull.state.M, fs = M.f, E = new Map(); let lo = 1, hi = 0;
      fs.forEach((F) => { const l = F.loops[0]; l.forEach((a, k) => { const b = l[(k + 1) % l.length], key = a < b ? a + "_" + b : b + "_" + a; E.set(key, (E.get(key) || 0) + 1); const p = M.v[a], r = Math.hypot(p[0], p[1], p[2] - 0.1); lo = Math.min(lo, r); hi = Math.max(hi, r); }); });
      return { n: fs.length, tri: fs.every((F) => F.loops[0].length === 3), closed: [...E.values()].every((c) => c === 2), lo, hi, grp: new Set(fs.map((F) => F.grp)).size, mat: fs.every((F) => F.mat === "#88aacc"), undo: H3PushPull.state.undo.length }; });
    check("▽ 25 %: about 380 triangles, closed, within 3 % of the radius, one group, its colour kept, one undo step", d.n <= 380 && d.n >= 370 && d.tri && d.closed && d.lo > 0.097 && d.hi < 0.103 && d.grp === 1 && d.mat && d.undo === u0 + 1, d);
    await p.screenshot({ path: "/tmp/pp3302.png" });
    await ev(() => H3PushPull.undo()); await p.waitForTimeout(700);
    check("↶: the 1520 back", (await ev(() => H3PushPull.state.M.f.length)) === 1520);
    const small = await ev(() => { const P = window.H3PushPull, s = P.state, b0 = P.snapshot(), G = window.PPGeo, a = 0.1, o = 0.5;
      const q = [[[o, 0, 0], [o, a, 0], [o + a, a, 0], [o + a, 0, 0]], [[o, 0, a], [o + a, 0, a], [o + a, a, a], [o, a, a]], [[o, 0, 0], [o + a, 0, 0], [o + a, 0, a], [o, 0, a]], [[o + a, 0, 0], [o + a, a, 0], [o + a, a, a], [o + a, 0, a]], [[o + a, a, 0], [o, a, 0], [o, a, a], [o + a, a, a]], [[o, a, 0], [o, 0, 0], [o, 0, a], [o, a, a]]];
      const ids = q.map((pts) => (G.addFace(s.M, pts, { keepWinding: true }) || {}).id); P.commit("t", b0); const m = window.PPFaceMenu.itemsFor({ face: ids[1], point: [o + 0.05, 0.05, a] }, [500, 400]); return m ? m.items.map((x) => x[0]) : []; });
    check("a 6-face box: ◐ offered, ▽ not (under 20 faces - nothing to simplify)", small.some((x) => /◐/.test(x)) && !small.some((x) => /▽/.test(x)), small);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
