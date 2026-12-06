#!/usr/bin/env node
/* bitGen Studio 3.216.0 against the RUNNING app: ⌒ CURVED EDGES C3 (claude/PROPOSAL-CURVE-EDGES.md). A square on the ground, its back
 * edge curved: a handle dragged with SHIFT = the other one mirrored (a symmetric curve, one step). A ⬚ box: its ▤ Top rim picked
 * (4 edges), right-click one of them = "╱ 4 edges of …" ⌒ Curve 4 edges - flat in the top face = ONE step, 4 ⌒ features, the exact
 * volume; ↶. A curved line + ⊚ Pipe = the pipe's path is ONE Bézier span (2 nodes with handles). Screenshot /tmp/pp3216.png */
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
  const scr = (w) => ev((w) => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen(w); return [r.left + s[0], r.top + s[1], s[2]]; }, w);
  const U = () => ev(() => H3PushPull.state.undo.length);
  const rclick = async (w) => { const a = await scr(w); await p.mouse.move(a[0] - 8, a[1]); await p.mouse.move(a[0], a[1], { steps: 3 }); await p.waitForTimeout(150); await p.mouse.down({ button: "right" }); await p.mouse.up({ button: "right" }); await p.waitForTimeout(400); };
  const menu = () => ev(() => { const m = document.getElementById("ppFaceMenu"); return m ? { head: m.querySelector(".h").textContent, items: [...m.querySelectorAll("button")].map((x) => x.textContent) } : null; });
  const item = (re) => ev((s) => { const m = document.getElementById("ppFaceMenu"), x = m && [...m.querySelectorAll("button")].find((b) => new RegExp(s).test(b.textContent)); if (x) x.click(); return !!x; }, re);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPSurf && window.PPBrep && window.PPCurves && window.PPPrim && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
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

    /* 1. Shift = symmetric */
    await ev(() => { const st = H3PushPull.state; window.PPGeo.addFace(st.M, [[0, 0, 0], [0.2, 0, 0], [0.2, 0.2, 0], [0, 0.2, 0]]); st.V.rebuild(); st.V.view("top"); st.V.extents(); H3PushPull.tool("select"); });
    await p.waitForTimeout(800);
    await rclick([0.1, 0.2, 0]); await item("flat in"); await p.waitForTimeout(400);
    const u1 = await U(), h0 = await ev(() => H3PushPull.state.M.cv[0].h[0].slice());
    const A = await scr(h0), B = await scr([h0[0] + 0.03, h0[1] + 0.06, 0]);
    await p.mouse.move(A[0], A[1], { steps: 3 }); await p.keyboard.down("Shift"); await p.mouse.down(); await p.mouse.move(B[0], B[1], { steps: 6 }); await p.mouse.up(); await p.keyboard.up("Shift"); await p.waitForTimeout(400);
    const sy = await ev(() => { const M = H3PushPull.state.M, c = M.cv[0]; return { h: c.h, a: M.v[c.a], b: M.v[c.b] }; }), u2 = await U();
    const mid = [(sy.a[0] + sy.b[0]) / 2, (sy.a[1] + sy.b[1]) / 2], u = [sy.b[0] - sy.a[0], sy.b[1] - sy.a[1]], ul = Math.hypot(u[0], u[1]), un = [u[0] / ul, u[1] / ul];
    const dA = (q) => (q[0] - mid[0]) * un[0] + (q[1] - mid[1]) * un[1], perp = (q) => (q[0] - mid[0]) * -un[1] + (q[1] - mid[1]) * un[0];
    check("a handle dragged with SHIFT: the other one mirrored - the curve stays symmetric about its middle (one undo step)",
      Math.abs(dA(sy.h[0]) + dA(sy.h[1])) < 1e-6 && Math.abs(perp(sy.h[0]) - perp(sy.h[1])) < 1e-6 && Math.abs(sy.h[0][1] - h0[1]) > 0.01 && u2 === u1 + 1, { sy, h0, u1, u2 });

    /* 2. several edges of a solid */
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    await ev(() => window.PPPrim.make("pr_box", { w: 1000, d: 1000, h: 1000 })); await idle();
    await ev(() => { const V = H3PushPull.state.V; V.view("iso"); V.extents(); H3PushPull.tool("select"); H3PushPull.setSel({}); window.PPSolid.paint(); }); await p.waitForTimeout(600);
    const bb = await ev(() => { const M = H3PushPull.state.M, xs = M.v; return { mn: [0, 1, 2].map((k) => Math.min(...xs.map((q) => q[k]))), mx: [0, 1, 2].map((k) => Math.max(...xs.map((q) => q[k]))) }; });
    const [x0, y0] = bb.mn, [x1, , H] = bb.mx, cx = (x0 + x1) / 2;
    // pick the solid (its panel), then ▤ Top rim
    await ev(() => { const st = H3PushPull.state, so = st.M.solids[0]; H3PushPull.setSel({ f: st.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); window.PPSolid.paint(); }); await idle();
    const rim = await ev(() => { const x = document.querySelector('#ppSolid button[data-named="top"]'); if (x) x.click(); return !!x; }); await idle();
    const np = await ev(() => window.PPBrep.picked().filter((q) => q.kind === "edge").length), u3 = await U();
    await rclick([cx + 0.1, y0, H]);
    let m1 = await menu();
    if (m1 && /⏳/.test(m1.items[0] || "")) { await ev(() => window.PPFaceMenu.closeMenu()); await idle(); await rclick([cx + 0.1, y0, H]); m1 = await menu(); }
    check("▤ Top rim picks 4 edges; right-click one of them: '╱ 4 edges of …' - ⌒ Curve 4 edges - flat in the top face / free 3D", rim && np === 4 && m1 && /^╱ 4 edges of /.test(m1.head) && m1.items.join("|") === "⌒ Curve 4 edges - flat in the top face|⌒ Curve 4 edges - free 3D", { rim, np, m1 });
    await item("flat in the top face"); await idle();
    const r2 = await ev(() => { const st = H3PushPull.state, so = st.M.solids[0]; let v = 0; st.M.f.forEach((F) => { if (F.grp !== so.gid) return; const [a, b, c] = F.loops[0].map((i) => st.M.v[i]); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; }); return { v, feats: so.body.features.map((f) => f.type), shown: window.PPCurves.state.solid ? 1 : 0, err: window.PPSolid.state.err }; }), u4 = await U();
    await p.screenshot({ path: "/tmp/pp3216.png" });
    check("ONE step: 4 ⌒ features, the top flat with 4 curves = 1 + 4 × 0.06675 m³ = 1.267, a curve's handles shown", r2.feats.join() === "extrude,edgecurve,edgecurve,edgecurve,edgecurve" && u4 === u3 + 1 && Math.abs(r2.v - 1.267) < 3e-3 && r2.shown === 1 && !r2.err, { r2, u3, u4 });
    await ev(() => H3PushPull.undo()); await idle();
    const r3 = await ev(() => H3PushPull.state.M.solids[0].body.features.length);
    check("↶ = the box again (one step back)", r3 === 1, r3);

    /* 3. ⊚ Pipe along a curved line */
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    const pipe = await ev(() => {
      const st = H3PushPull.state, M = st.M; M.v.push([0, 0, 0], [0.5, 0, 0]); M.e.push({ id: M.n++, a: M.v.length - 2, b: M.v.length - 1 });
      const c = window.PPCurves.makeCurve(M, M.v.length - 2, M.v.length - 1, {}); st.V.rebuild(); st.V.extents();
      H3PushPull.setSel({ e: M.e.map((E) => E.id) }); window.PPSolid.run("sx_pipe"); const s = window.PPSolid.sess(); return { c: !!c, sess: s ? s.type : null };
    });
    await idle(); await ev(() => window.PPSolid.ok()); await idle();
    const pr = await ev(() => { const so = H3PushPull.state.M.solids[0], f = so && so.body.features[0], ps = f && so.sk[f.path]; return ps && ps.shapePath3 ? { n: ps.shapePath3.nodes.length, h: !!(ps.shapePath3.nodes[0].o && ps.shapePath3.nodes[1].i), pshape: f.pshape } : null; });
    check("⊚ Pipe along a ⌒ curved line: its path = ONE Bézier span (2 nodes with the curve's handles), a pipe solid", pipe.c && pipe.sess === "sweep" && pr && pr.n === 2 && pr.h && pr.pshape === "round", { pipe, pr });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run (" + (e.message || e).slice(0, 300) + ")", false); }
  finally { try { await ev(() => { if (window.H3PushPull && H3PushPull.state.max && document.getElementById("ppMaxBtn")) document.getElementById("ppMaxBtn").click(); }); } catch (e) { /* fine */ } await b.close(); }
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
