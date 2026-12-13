#!/usr/bin/env node
/* bitGen Studio 3.371.0 against the RUNNING app (+ a real browser, OpenCascade in the page): A FACE DRAGGED IN THE 📏 SKETCHER -
 * Tim: "when user clicks a face and drags move in the direction of the face normal, no scale no rotate, if user alt+drag on face then
 * rotate face, if user ctrl+drag face then scale". A ⬚ box 1 m, its +X face:
 *   drag (not picked)          = ⇧ Push/Pull along +X (the box gets longer in X only)
 *   click it, then drag        = the same Push/Pull (the auto ✥ Move used to slide the face in the view's plane - a shear)
 *   Alt+drag                   = the face TILTED (a ✥ Move corners step; its corners off the x = 0.5 plane, its middle kept)
 *   Ctrl+drag (away)           = the face SCALED bigger in its own plane (corners still at x = 0.5, the face wider / taller)
 *   Ctrl+click (no drag)       = the usual Ctrl+click: the face picked, the box unchanged
 * Each from a fresh box (↶ only after a step). Screenshot /tmp/pp3371.png */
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
  // the +X face's corners (the box's own triangles with x near its max), the box's extent, its features
  const info = () => ev(() => {
    const M = H3PushPull.state.M, so = M.solids[0], xs = []; M.f.forEach((F) => { if (F.grp === so.gid) F.loops[0].forEach((i) => xs.push(M.v[i])); });
    const lo = (L, k) => L.reduce((a, q) => Math.min(a, q[k]), Infinity), hi = (L, k) => L.reduce((a, q) => Math.max(a, q[k]), -Infinity);
    const mn = [0, 1, 2].map((k) => lo(xs, k)), mx = [0, 1, 2].map((k) => hi(xs, k));
    const right = xs.filter((q) => q[0] > 0.3);   // the moved face's corners
    return { mn: mn.map((x) => +x.toFixed(3)), mx: mx.map((x) => +x.toFixed(3)), feats: so.body.features.map((f) => f.type), undo: H3PushPull.state.undo.length, err: window.PPSolid.state.err,
      rx: [lo(right, 0), hi(right, 0)].map((x) => +x.toFixed(3)), ry: [lo(right, 1), hi(right, 1)].map((x) => +x.toFixed(3)),
      rz: [lo(right, 2), hi(right, 2)].map((x) => +x.toFixed(3)), picks: window.PPBrep.picked().map((x) => x.kind), msg: (document.getElementById("ppMsg") || {}).textContent || "",
      twist: so.body.features[0].twist, scale: so.body.features[0].scale, topZ: hi(xs, 2), topY: (() => { const T = xs.filter((q) => q[2] > 0.99); return [lo(T, 1), hi(T, 1)]; })() };
  });
  const fresh = async () => {
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(700);
    await ev(() => window.PPPrim.make("pr_box", { w: 1000, d: 1000, h: 1000 })); await idle();
    await ev(() => { const V = H3PushPull.state.V; V.view("iso"); V.extents(); H3PushPull.setSel({}); if (window.PPBrep.clearAuto) window.PPBrep.clearAuto(); H3PushPull.tool("select"); }); await p.waitForTimeout(700);
    return ev(() => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen([0.5, 0, 0.5]); return [r.left + s[0], r.top + s[1]]; });
  };
  const drag = async (pt, dx, dy, mods) => {
    for (const k of mods || []) await p.keyboard.down(k);
    await p.mouse.move(pt[0], pt[1]); await p.mouse.down(); await p.mouse.move(pt[0] + dx / 2, pt[1] + dy / 2, { steps: 5 }); await p.mouse.move(pt[0] + dx, pt[1] + dy, { steps: 5 });
    await p.mouse.up(); for (const k of (mods || []).slice().reverse()) await p.keyboard.up(k); await idle();
  };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPBrep && window.PPFaceDrag && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
    await ev(() => { const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock");
      const pd = document.getElementById("promptdock"); if (pd && !pd.classList.contains("dockgone")) toggleDockGone("promptdock", "tP"); localStorage.setItem("h3.dockmax.off", "1"); });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T, null, { timeout: 40000 });
    await ev(() => { if (window.Body3D.setEngine) window.Body3D.setEngine("occ"); document.getElementById("ppMaxBtn").click(); }); await p.waitForTimeout(3000);

    let pt = await fresh(); const a0 = await info();
    check("a ⬚ box 1 m (x -0.5 .. 0.5)", a0.mx[0] === 0.5 && a0.mn[0] === -0.5 && a0.feats.length === 1, a0);
    await drag(pt, 40, -30);
    let a = await info();
    check("drag the +X face: ⇧ Push/Pull - longer in X only, Y and Z unchanged", a.feats[1] === "pushface" && a.mx[0] > 0.52 && a.mn[1] === -0.5 && a.mx[1] === 0.5 && a.mx[2] === 1, a);

    pt = await fresh();
    await p.mouse.click(pt[0], pt[1]); await p.waitForTimeout(600);
    const pk = await info();
    check("a click picks the face (◇ 1 face)", pk.picks.length === 1 && pk.picks[0] === "face", pk);
    await drag(pt, 40, -30);
    a = await info();
    check("…then a drag on it: the same Push/Pull along its normal (no ✥ Move corners, no shear: Y and Z unchanged)", a.feats[1] === "pushface" && a.mx[0] > 0.52 && a.mn[1] === -0.5 && a.mx[1] === 0.5 && a.mn[2] === 0 && a.mx[2] === 1, a);
    const tl = await ev(() => H3PushPull.state.T.name());
    check("…and the face is still picked where it went, ✥ Move on again (a click on it would turn ⟳ on - 3.199.0)", a.picks.length === 1 && a.picks[0] === "face" && tl === "move", { picks: a.picks, tool: tl });

    pt = await fresh();
    await drag(pt, 0, -60, ["Alt"]);
    a = await info();
    check("Alt+drag on a SIDE face (not an extrusion's end): nothing changed, and it says why", a.feats.length === 1 && /END face of an extrusion/.test(a.msg), a);
    // the box's TOP (its extrusion's end): Alt = twist, Ctrl = end size
    const topAt = () => ev(() => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen([0, 0, 1]), q = V.screen([0.3, 0.3, 1]); return { m: [r.left + s[0], r.top + s[1]], q: [r.left + q[0], r.top + q[1]] }; });
    pt = await fresh(); let tp = await topAt();
    await drag(tp.m, 80, 0, ["Alt"]);
    a = await info();
    check("Alt+drag on the box's TOP: the extrusion TWISTED round the normal (its Twist set - one feature still), the top's corners turned", a.feats.length === 1 && Math.abs(+a.twist) >= 20 && !a.err && Math.abs(a.topZ - 1) < 0.01, a);
    check("…and says so (twisted N°)", /twisted -?\d+(\.\d)?°/.test(a.msg), a.msg);
    await ev(() => H3PushPull.undo()); await idle();
    a = await info();
    check("↶ takes the twist back (Twist 0)", +a.twist === 0, a);
    pt = await fresh();
    const mid = await ev(() => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen([0.5, 0, 0.5]), q = V.screen([0.5, 0.35, 0.8]); return { m: [r.left + s[0], r.top + s[1]], q: [r.left + q[0], r.top + q[1]] }; });
    // press off the middle (toward a corner), drag further out = bigger
    await drag(mid.q, (mid.q[0] - mid.m[0]) * 0.6, (mid.q[1] - mid.m[1]) * 0.6, ["Control"]);
    a = await info();
    check("Ctrl+drag away from the middle: the face SCALED - one ✥ Move corners step", a.feats.length === 2 && a.feats[1] === "vmove" && !a.err, a);
    check("…bigger in its own plane: still at x = 0.5, wider than 1 m in Y and taller in Z", a.rx[0] === 0.5 && a.rx[1] === 0.5 && a.ry[1] - a.ry[0] > 1.1 && a.rz[1] - a.rz[0] > 1.1, a);
    check("…and says so (scaled N %)", /scaled \d+ %/.test(a.msg), a.msg);
    await p.screenshot({ path: "/tmp/pp3371.png" });
    await ev(() => H3PushPull.undo()); await idle();
    a = await info();
    check("↶ takes the scale back (a 1 m box again)", a.feats.length === 1 && a.ry[1] - a.ry[0] === 1, a);

    // a filleted box: Ctrl / Alt on its top still work (the extrusion changes, the fillet is made again - no snap back)
    pt = await fresh();
    await ev(() => window.PPSolid.addFeat(H3PushPull.state.M.solids[0].id, { type: "fillet", radius: "60", edges: "all" })); await idle();
    let f0 = await info();
    check("a ⬚ box with a 60 mm fillet on every edge", f0.feats.length === 2 && f0.feats[1] === "fillet" && !f0.err, f0);
    tp = await topAt();
    await drag(tp.q, (tp.q[0] - tp.m[0]) * 0.8, (tp.q[1] - tp.m[1]) * 0.8, ["Control"]);
    a = await info();
    check("Ctrl+drag on the filleted top: the WHOLE face scales (the extrusion's End size), built - not snapped back", a.feats.length === 2 && +a.scale > 120 && !a.err && a.topY[1] - a.topY[0] > 1.1, a);
    await drag(tp.m, -70, 0, ["Alt"]);
    a = await info();
    check("Alt+drag on the filleted top: the extrusion twists, built (the fillet made again)", a.feats.length === 2 && Math.abs(+a.twist) >= 20 && !a.err, a);
    await p.screenshot({ path: "/tmp/pp3372.png" });
    pt = await fresh(); const c0 = await info();
    await p.keyboard.down("Control"); await p.mouse.click(pt[0], pt[1]); await p.keyboard.up("Control"); await p.waitForTimeout(700);
    a = await info();
    check("Ctrl+click (no drag): the usual click - the face picked, nothing changed", a.picks.length === 1 && a.feats.length === 1 && a.undo === c0.undo, a);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
