#!/usr/bin/env node
/* bitGen Studio 3.174.0 against the RUNNING app (+ a real browser, OpenCascade in the page): ◎ STATION HANDLES while ✎ Path is on - a ⊚
 * pipe ⌀ 50 up 1 m with a station at 50 %: ✎ Path draws its ring (pipes had none) and four handles (X, Y, the corner, the turn);
 * dragged with the mouse onto the station's plane: X to 160 %, the corner to 0.8 × (X 128 / Y 80), the turn to 30° - each one
 * undo step, the solid rebuilt. Screenshot /tmp/pp3174.png */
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
    const M = H3PushPull.state.M;
    return { solids: (M.solids || []).map((so) => { let v = 0; M.f.forEach((F) => { if (F.grp !== so.gid) return; const [a, b, c] = F.loops[0].map((i) => M.v[i]); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; });
      return { id: so.id, vol: +v.toFixed(9), feats: so.body.features, sk: so.sk }; }), undo: H3PushPull.state.undo.length, err: window.PPSolid.state.err };
  });
  const lines = (pts, closed) => ev(([pts, closed]) => {
    const P = window.H3PushPull, s = P.state, b0 = P.snapshot(), G = window.PPGeo, before = new Set(s.M.e.map((E) => E.id));
    for (let i = 0; i + 1 < pts.length; i++) G.addEdge(s.M, pts[i], pts[i + 1]); if (closed) G.addEdge(s.M, pts[pts.length - 1], pts[0]);
    P.commit("t", b0); P.setSel({ f: [], e: s.M.e.filter((E) => !before.has(E.id)).map((E) => E.id) });
  }, [pts, closed]);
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
    await lines([[0, 0, 0], [0, 0, 1]]);
    await ev(() => window.PPSolid.run("sx_pipe")); await idle();
    await ev(() => window.PPSolid.setField("dia", "50")); await idle(); await ev(() => window.PPSolid.ok()); await idle();
    const pick = () => ev(() => { const s = H3PushPull.state, so = s.M.solids[0]; H3PushPull.setSel({ f: s.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); });
    await pick(); await p.waitForTimeout(300);
    await ev(() => window.PPSection.set({ mode: "one", axis: "z", hi: 0.5, lo: null })); await p.waitForTimeout(500);
    await ev(() => document.querySelector('#ppSection button[data-station]').click()); await idle();
    await ev(() => window.PPSection.reset()); await pick(); await p.waitForTimeout(400);
    await ev(() => [...document.querySelectorAll("#ppSolid button")].find((x) => x.textContent === "✎ Path").click()); await p.waitForTimeout(500);
    await ev(() => { const V = H3PushPull.state.V; V.view("iso"); V.extents(); V.zoomBy ? V.zoomBy(2) : null; }); await p.waitForTimeout(500);
    const g0 = await ev(() => { const g = H3PushPull.state.V.scene.getObjectByName("pp-path"), so = H3PushPull.state.M.solids[0]; return { ring: !!(g && g.children.some((c) => c.userData.station)), hs: window.PPPath.stHandles(so).map((h) => h.kind) }; });
    check("✎ Path on a ⊚ pipe: its station's ring is drawn (pipes had none) and four handles - X, Y, the corner, the turn", g0.ring && g0.hs.join() === "x,y,xy,a", g0);
    // a handle's screen point, and the screen point of a spot on the station's plane (u, v along its turned X / Y, mm from its middle)
    const spot = (kind, u, v) => ev(([kind, u, v]) => { const V = H3PushPull.state.V, so = H3PushPull.state.M.solids[0], h = window.PPPath.stHandles(so).find((x) => x.kind === kind), r = V.canvas.getBoundingClientRect();
      const W = (q) => window.PPSolid.toWorld(so.fr, q), sc = (q) => { const s = V.screen(W(q)); return [r.left + s[0], r.top + s[1]]; };
      const t = u == null ? h.p : [0, 1, 2].map((i) => h.o[i] + h.xr[i] * u + h.yr[i] * v); return { from: sc(h.p), to: sc(t), h: { hx: h.hx, hy: h.hy, s0: h.s0, s1: h.s1, x: h.x, y: h.y, xr: h.xr, yr: h.yr } }; }, [kind, u, v]);
    const drag = async (sp) => { await p.mouse.move(sp.from[0], sp.from[1]); await p.mouse.down(); for (let i = 1; i <= 10; i++) { await p.mouse.move(sp.from[0] + (sp.to[0] - sp.from[0]) * i / 10, sp.from[1] + (sp.to[1] - sp.from[1]) * i / 10); await p.waitForTimeout(25); } await p.mouse.up(); await idle(); await p.waitForTimeout(300); };
    const stn = () => ev(() => Object.assign({}, H3PushPull.state.M.solids[0].body.features[0].stations[0]));
    const a0 = await info();
    let sp = await spot("x"); sp = await spot("x", sp.h.hx * 1.6, 0); await drag(sp);
    const s1 = await stn(), a1 = await info();
    check("the X handle dragged to 1.6 × the half width: X 160 % (" + s1.sx + "), one undo step, the solid rebuilt (bigger)", Math.abs(+s1.sx - 160) <= 3 && s1.sy === "100" && a1.undo === a0.undo + 1 && a1.solids[0].vol > a0.solids[0].vol, { s1, undo: [a0.undo, a1.undo], v: [a0.solids[0].vol, a1.solids[0].vol] });
    sp = await spot("xy"); sp = await spot("xy", sp.h.hx * sp.h.s0 * 0.8, sp.h.hy * sp.h.s1 * 0.8); await drag(sp);
    const s2 = await stn();
    check("the corner dragged to 0.8 ×: both in proportion - X 128 % / Y 80 % (" + s2.sx + " / " + s2.sy + ")", Math.abs(+s2.sx - 128) <= 3 && Math.abs(+s2.sy - 80) <= 3, s2);
    const R = await spot("a"); const ang = (30 - 45) * Math.PI / 180, Rr = 40;
    sp = await ev(([ang, Rr]) => { const V = H3PushPull.state.V, so = H3PushPull.state.M.solids[0], h = window.PPPath.stHandles(so).find((x) => x.kind === "a"), r = V.canvas.getBoundingClientRect();
      const W = (q) => window.PPSolid.toWorld(so.fr, q), sc = (q) => { const s = V.screen(W(q)); return [r.left + s[0], r.top + s[1]]; };
      const t = [0, 1, 2].map((i) => h.o[i] + (h.x[i] * Math.cos(ang) + h.y[i] * Math.sin(ang)) * Rr); return { from: sc(h.p), to: sc(t) }; }, [ang, Rr]);
    void R;
    await p.screenshot({ path: "/tmp/pp3174.png" });
    await drag(sp);
    const s3 = await stn();
    check("the turn handle dragged round to 30°: ↻ 30 (" + s3.a + ")", Math.abs(+s3.a - 30) <= 3, s3);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
