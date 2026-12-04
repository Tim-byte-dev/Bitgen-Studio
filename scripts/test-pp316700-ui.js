#!/usr/bin/env node
/* bitGen Studio 3.167.0 against the RUNNING app (+ a real browser, OpenCascade in the page): ✎ EDIT A SWEEP'S 3D PATH + 👁 ISOLATE
 * in the 📏 Sketcher (ext/pushpulldock/pppath.js) - a square swept along a 3D path; ✎ Path: the solid see-through, the path's 4
 * nodes; a node dragged with the mouse (a live preview solid while dragging), let go = the real solid rebuilt (the volume
 * changes, one undo step); double-click the curve = a 5th node (the same solid); ● Smooth gives the picked node handles; Delete
 * takes it out; Esc ends it; 👁 Isolate with a second solid in the model = only the sweep drawn and the ✂ section's Z range is
 * the sweep's alone; ✕ shows the rest. Screenshot /tmp/pp3167.png (mid-drag). */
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
  const sw = () => ev(() => {
    const M = H3PushPull.state.M, so = M.solids.find((s) => s.body.features[0].type === "sweep"); if (!so) return null;
    let v = 0; M.f.forEach((F) => { if (F.grp !== so.gid) return; const [a, b, c] = F.loops[0].map((i) => M.v[i]); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; });
    const f = so.body.features[0], V = H3PushPull.state.V, PE = window.PPPath.state, g = V.scene.getObjectByName("pp-path");
    return { vol: +v.toFixed(7), nodes: so.sk[f.path].shapePath3.nodes, on: PE.on, sel: PE.sel, work: PE.nodes.length, ghost: !!(V.ghost && V.ghost.has(so.gid)), only: V.only ? [...V.only] : null, overlay: !!g, preview: !!(g && g.children.some((c) => c.userData.preview)), undo: H3PushPull.state.undo.length, gid: so.gid, err: window.PPSolid.state.err };
  });
  const nodeAt = (i) => ev((i) => { const s = H3PushPull.state, so = s.M.solids.find((x) => x.body.features[0].type === "sweep"), V = s.V, n = window.PPPath.state.nodes[i], w = window.PPSolid.toWorld(so.fr, n.p), r = V.canvas.getBoundingClientRect(), q = V.screen(w); return [r.left + q[0], r.top + q[1]]; }, i);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPPath && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => {
      localStorage.setItem("h3.pp.section.open", "0");
      const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock");
      const pd = document.getElementById("promptdock"); if (pd && !pd.classList.contains("dockgone")) toggleDockGone("promptdock", "tP");
      localStorage.setItem("h3.dockmax.off", "1"); document.getElementById("pushpulldock").scrollIntoView({ block: "start" });
    });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T, null, { timeout: 40000 });
    await ev(() => { if (window.Body3D.setEngine) window.Body3D.setEngine("occ"); document.getElementById("ppMaxBtn").click(); });
    await p.waitForTimeout(3000);
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    /* a second solid (a box far off, 2 m tall) - then the sweep */
    await ev(() => { const P = window.H3PushPull, s = P.state, b0 = P.snapshot(), F = window.PPGeo.addFace(s.M, [[3, 3, 0], [3.5, 3, 0], [3.5, 3.5, 0], [3, 3.5, 0]]); P.commit("t", b0); P.setSel({ f: [F.id] }); window.PPSolid.run("sx_extrude"); }); await idle();
    await ev(() => window.PPSolid.setField("dist", "2000")); await idle(); await ev(() => window.PPSolid.ok()); await idle();
    await ev(() => {
      const P = window.H3PushPull, s = P.state, b0 = P.snapshot(), G = window.PPGeo;
      const F = G.addFace(s.M, [[-0.05, -0.05, 0], [0.05, -0.05, 0], [0.05, 0.05, 0], [-0.05, 0.05, 0]]);
      const before = new Set(s.M.e.map((E) => E.id));
      G.addEdge(s.M, [0, 0, 0], [0, 0, 0.5]); G.addEdge(s.M, [0, 0, 0.5], [0.5, 0, 0.5]); G.addEdge(s.M, [0.5, 0, 0.5], [0.5, 0.5, 1]);
      P.commit("t", b0); P.setSel({ f: [F.id], e: s.M.e.filter((E) => !before.has(E.id)).map((E) => E.id) });
      window.PPSolid.run("sx_sweep");
    }); await idle();
    await ev(() => window.PPSolid.ok()); await idle();
    await ev(() => { const s = H3PushPull.state, so = s.M.solids.find((x) => x.body.features[0].type === "sweep"); H3PushPull.setSel({ f: s.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); s.V.view("iso"); s.V.extents(); }); await p.waitForTimeout(600);
    const i0 = await sw(), btns = await ev(() => [...document.querySelectorAll("#ppSolid button")].map((x) => x.textContent).filter((t) => /Path|Isolate/.test(t)));
    check("a 3D sweep picked: its panel has ✎ Path and 👁 Isolate", i0 && btns.join("|") === "✎ Path|👁 Isolate", { btns, i0 });

    await ev(() => [...document.querySelectorAll("#ppSolid button")].find((x) => x.textContent === "✎ Path").click()); await p.waitForTimeout(500);
    const i1 = await sw();
    check("✎ Path: the solid see-through (V.ghost), the path drawn with its 4 nodes, the bar on the view", i1.on && i1.ghost && i1.overlay && i1.work === 4 && await ev(() => !!document.getElementById("ppPathBar")), i1);

    /* drag node 2 (0,0,0.5 → the corner) 80 px to the left with the mouse */
    const n1 = await nodeAt(1);
    await p.mouse.move(n1[0], n1[1]); await p.mouse.down();
    for (let k = 1; k <= 8; k++) { await p.mouse.move(n1[0] - k * 10, n1[1] - k * 4); await p.waitForTimeout(40); }
    await p.waitForTimeout(200);
    const mid = await sw();
    await p.screenshot({ path: "/tmp/pp3167.png" });
    await p.mouse.up(); await idle();
    const i2 = await sw(), moved = Math.hypot(...i2.nodes[1].p.map((v, k) => v - i0.nodes[1].p[k]));
    check("dragging node 2: a live preview solid while the mouse moves; let go = the path's node moved (" + moved.toFixed(0) + " mm), the real solid rebuilt (another volume), one undo step",
      mid.preview && moved > 20 && Math.abs(i2.vol - i0.vol) > 1e-6 && i2.undo === i1.undo + 1 && !i2.err, { mid: mid.preview, moved, v0: i0.vol, v2: i2.vol, u: [i1.undo, i2.undo] });

    /* double-click the curve: a new node */
    const dc = await ev(() => { const s = H3PushPull.state, so = s.M.solids.find((x) => x.body.features[0].type === "sweep"), V = s.V, N = window.PPPath.state.nodes, w = window.PPSolid.toWorld(so.fr, window.PPPath.bezAt(N[2], N[3], 0.5)), r = V.canvas.getBoundingClientRect(), q = V.screen(w); return [r.left + q[0], r.top + q[1]]; });
    await p.mouse.dblclick(dc[0], dc[1]); await idle();
    const i3 = await sw();
    check("double-click the curve (the middle of the last span): a 5th node there, picked; the solid the same (the curve keeps its shape)", i3.nodes.length === 5 && i3.sel === 3 && Math.abs(i3.vol - i2.vol) < i2.vol * 0.002, { n: i3.nodes.length, sel: i3.sel, v: [i2.vol, i3.vol] });

    /* ● Smooth, then Delete */
    await ev(() => [...document.querySelectorAll("#ppPathBar button")].find((x) => x.textContent === "● Smooth").click()); await idle();
    const i4 = await sw(); i4.dbg = await ev(() => ({ sel: window.PPPath.state.sel, work: window.PPPath.state.nodes[3], bar: [...document.querySelectorAll("#ppPathBar button")].map((x) => x.textContent + (x.disabled ? "(off)" : "")), msg: (document.getElementById("ppMsg") || {}).textContent }));
    check("● Smooth on the picked node: it gets handles in and out", !!(i4.nodes[3].i && i4.nodes[3].o), { n: i4.nodes[3], dbg: i4.dbg, err: i4.err });
    await ev(() => H3PushPull.state.V.canvas.focus()); await p.keyboard.press("Delete"); await idle();
    const i5 = await sw();
    check("Delete: the picked node out - 4 nodes again, still a solid", i5.nodes.length === 4 && i5.vol > 0 && !i5.err, { n: i5.nodes.length, v: i5.vol });

    /* 👁 isolate: only the sweep, the section measures it alone */
    const zAll = await ev(() => { const c = window.PPSection.cuts(); return c.length ? c[0].ext : null; });
    await ev(() => [...document.querySelectorAll("#ppPathBar button")].find((x) => /Isolate/.test(x.textContent)).click()); await p.waitForTimeout(700);
    const i6 = await sw(), zIso = await ev(() => { window.PPSection.set({ mode: "one", axis: "z" }); const c = window.PPSection.cuts(); return c.length ? c[0].ext : null; });
    check("👁 Isolate: only the sweep drawn (V.only = its group) and the ✂ section's Z range is the sweep's (≈ 0 … 1 m, not the other solid's 2 m)", i6.only && i6.only.length === 1 && i6.only[0] === i6.gid && zAll && zAll[1] >= 1.99 && zIso && zIso[1] < 1.1, { only: i6.only, zAll, zIso });
    await ev(() => [...document.querySelectorAll("#ppPathBar button")].find((x) => /only ✕/.test(x.textContent)).click()); await p.waitForTimeout(500);
    const i7 = await sw();
    check("✕ shows the rest again (V.only gone)", i7.only === null, i7.only);

    await ev(() => H3PushPull.state.V.canvas.focus()); await p.keyboard.press("Escape"); await p.waitForTimeout(500);
    const i8 = await sw();
    check("Esc: editing ends - not see-through, no path overlay, no bar", !i8.on && !i8.ghost && !i8.overlay && await ev(() => !document.getElementById("ppPathBar")), i8);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
