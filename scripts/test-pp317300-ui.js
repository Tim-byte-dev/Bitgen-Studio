#!/usr/bin/env node
/* bitGen Studio 3.173.0 against the RUNNING app (+ a real browser, OpenCascade in the page): ⤳ HANDLES ON THE MODEL - a 200 mm cube's
 * +X face, ⤳ Sweep: five handles (Distance arrow, Bend arc, End width / End height arrows, the corner); dragged with the mouse: the
 * Distance arrow 40 px out = longer; the Bend arc toward ~30° = bent (Bend toward picked by itself); End width out = more than
 * 100 %; the corner = both sizes; ✓ OK = one ⤳ step with those values. Screenshot /tmp/pp3173.png */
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
    await ev(() => { const P = window.H3PushPull, s = P.state, b0 = P.snapshot(), F = window.PPGeo.addFace(s.M, [[0, 0, 0], [0.2, 0, 0], [0.2, 0.2, 0], [0, 0.2, 0]]); P.commit("t", b0); P.setSel({ f: [F.id] }); window.PPSolid.run("sx_extrude"); }); await idle();
    await ev(() => window.PPSolid.setField("dist", "200")); await idle(); await ev(() => window.PPSolid.ok()); await idle();
    await pickSolid(); await ev(() => { const V = H3PushPull.state.V; V.view("iso"); V.extents(); }); await p.waitForTimeout(600);
    const a0 = await info();
    await pickFace([0.2, 0.1, 0.1]);
    await ev(() => [...document.querySelectorAll("#ppSolid button")].find((x) => x.textContent === "⤳ Sweep").click()); await idle();
    await ev(() => { const V = H3PushPull.state.V; V.extents(); }); await p.waitForTimeout(500);
    const hs = await ev(() => window.PPSolid.handles().map((h) => h.kind + ":" + h.k));
    check("⤳ Sweep on the +X face: five handles on the model - Distance arrow, Bend arc, End width / End height arrows, the corner", hs.join() === "arrow:dist,arc:angle,arrow:scaleX,arrow:scaleY,arrow:scaleXY", hs);
    const scr = (k, v) => ev(([k, v]) => { const h = window.PPSolid.handles().find((x) => x.k === k), o = window.PPSolid.onScreen(h, v == null ? h.v : v), r = H3PushPull.state.V.canvas.getBoundingClientRect(); return o && { a: [r.left + o.a[0], r.top + o.a[1]], u: o.u }; }, [k, v]);
    const dragArrow = async (k, px) => { const o = await scr(k); if (!o) return false; const s0 = [o.a[0] + o.u[0] * 34, o.a[1] + o.u[1] * 34];
      await p.mouse.move(s0[0], s0[1]); await p.mouse.down(); for (let i = 1; i <= 8; i++) { await p.mouse.move(s0[0] + o.u[0] * px * i / 8, s0[1] + o.u[1] * px * i / 8); await p.waitForTimeout(30); } await p.mouse.up(); await idle(); return true; };
    const hv = await scr("scaleY"); await p.mouse.move(hv.a[0] + hv.u[0] * 34, hv.a[1] + hv.u[1] * 34); await p.waitForTimeout(400);
    await p.screenshot({ path: "/tmp/pp3173a.png" });
    const hov = await p.evaluate(() => { const c = document.getElementById("ppSolidHud"), g = c.getContext("2d"), d = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 240 && d[i + 1] > 240 && d[i + 2] > 240 && d[i + 3] > 200) n++; return n; });
    check("hovering a handle shows its name and value (End height 100 %) - white label text on the handle layer", hov > 150, hov);
    const d0 = await ev(() => Object.assign({}, window.PPSolid.sess().d));
    const okA = await dragArrow("dist", 40);
    const d1 = await ev(() => Object.assign({}, window.PPSolid.sess().d));
    check("the Distance arrow dragged 40 px out: longer", okA && +d1.dist > +d0.dist + 1, { d0: d0.dist, d1: d1.dist });
    const arc0 = await scr("angle"), arcTo = await scr("angle", 30);
    await p.mouse.move(arc0.a[0], arc0.a[1]); await p.mouse.down();
    for (let i = 1; i <= 10; i++) { await p.mouse.move(arc0.a[0] + (arcTo.a[0] - arc0.a[0]) * i / 10, arc0.a[1] + (arcTo.a[1] - arc0.a[1]) * i / 10); await p.waitForTimeout(30); }
    await p.screenshot({ path: "/tmp/pp3173.png" });
    await p.mouse.up(); await idle();
    const d2 = await ev(() => Object.assign({}, window.PPSolid.sess().d));
    check("the Bend arc dragged toward 30°: bent ~30° (" + d2.angle + "°), Bend toward picked by itself (" + d2.bend + ")", Math.abs(+d2.angle - 30) <= 6 && d2.bend && d2.bend !== "none" && Array.isArray(d2.bv), d2);
    await dragArrow("scaleX", 30);
    const d3 = await ev(() => Object.assign({}, window.PPSolid.sess().d));
    check("End width dragged out: more than 100 % (" + d3.scaleX + " %), End height unchanged", +d3.scaleX > 105 && d3.scaleY === "100", d3);
    await dragArrow("scaleXY", -25);
    const d4 = await ev(() => Object.assign({}, window.PPSolid.sess().d));
    check("the corner dragged in: both sizes smaller, in the same proportion", +d4.scaleX < +d3.scaleX && +d4.scaleY < 100 && Math.abs(+d4.scaleY / +d4.scaleX - 100 / +d3.scaleX) < 0.02, d4);
    await ev(() => window.PPSolid.ok()); await idle();
    const a1 = await info(), f1 = a1.feats[a1.feats.length - 1];
    check("✓ OK: one ⤳ step with the dragged values (and the face's points kept for its handles), bigger than the cube",
      f1.type === "facesweep" && f1.dist === d4.dist && f1.angle === d4.angle && f1.scaleX === d4.scaleX && Array.isArray(f1.fpts) && f1.fpts.length === 4 && a1.vol > a0.vol && a1.undo === a0.undo + 1 && !a1.err, { f1, vol: [a0.vol, a1.vol], undo: [a0.undo, a1.undo], err: a1.err });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
