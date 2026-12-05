#!/usr/bin/env node
/* bitGen Studio 3.198.0 against the RUNNING app (+ a real browser, OpenCascade in the page): ✥ LIVE MOVE / ⟳ ROTATE OF A SOLID'S
 * PICKED FACE / EDGE / CORNER (L1). A ⬚ box 1 m: ➤ click its top (picked) → ✥ Move: click on it, move the pointer straight up =
 * the top rises LIVE (still 12 triangles, no step yet), the click = ONE ✥ Move corners feature (volume 1 + d); Ctrl+Z = back;
 * its front top EDGE picked + ✥ Move + typed 0,0.5,0 = a wedge (0.75 m³); the top turned 30° with ⟳ Rotate (typed) = a turned
 * vmove (each corner its own vector); a plain drawn face moves live with ✥ Move too (one step). Screenshot /tmp/pp3198.png */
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
  const info = () => ev(() => {
    const M = H3PushPull.state.M, so = M.solids[0]; let v = 0, zx = -1e9;
    M.f.forEach((F) => { if (F.grp !== so.gid) return; const [a, b, c] = F.loops[0].map((i) => M.v[i]); [a, b, c].forEach((q) => { zx = Math.max(zx, q[2]); }); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; });
    return { vol: +v.toFixed(6), zmax: +zx.toFixed(4), tris: M.f.filter((F) => F.grp === so.gid).length, feats: so.body.features.map((f) => f.type + ":" + (f.dist || "")), undo: H3PushPull.state.undo.length, err: window.PPSolid.state.err, loose: M.f.filter((F) => !F.grp).length,
      status: (document.getElementById("ppInfo") || {}).textContent || "", msg: (document.getElementById("ppMsg") || {}).textContent || "" };
  });
  const scr = (w) => ev((w) => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen(w); return [r.left + s[0], r.top + s[1], s[2]]; }, w);
  const clear = () => ev(() => H3PushPull.setSel({}));
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPSurf && window.PPBrep && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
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
    await ev(() => window.PPPrim.make("pr_box", { w: 1000, d: 1000, h: 1000 })); await idle();
    await ev(() => { const V = H3PushPull.state.V; V.view("iso"); V.extents(); H3PushPull.tool("select"); }); await clear(); await p.waitForTimeout(600);
    const bb = await ev(() => { const M = H3PushPull.state.M, xs = M.v; return { mn: [0, 1, 2].map((k) => Math.min(...xs.map((q) => q[k]))), mx: [0, 1, 2].map((k) => Math.max(...xs.map((q) => q[k]))) }; });
    const [x0, y0] = bb.mn, [x1, y1, H] = bb.mx, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const vcb = (t) => ev((t) => { const v = document.getElementById("ppVcb"); v.value = t; v.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); }, t);
    const pickAt = async (w) => { await ev(() => H3PushPull.tool("select")); const s = await scr(w); await p.mouse.move(s[0] - 10, s[1]); await p.mouse.move(s[0], s[1], { steps: 3 }); await p.mouse.click(s[0], s[1]); await p.waitForTimeout(400); return ev(() => window.PPBrep.picked().map((x) => x.kind).join()); };
    const a0 = await info();
    check("a ⬚ box 1 m (1 m³, 12 triangles)", Math.abs(a0.vol - 1) < 1e-3 && a0.tris === 12, a0);
    const k1 = await pickAt([cx + 0.1, cy - 0.1, H]);
    await ev(() => H3PushPull.tool("move")); await p.waitForTimeout(200);
    const b = await scr([cx, cy, H]);
    await p.mouse.move(b[0], b[1], { steps: 3 }); await p.mouse.click(b[0], b[1]); await p.waitForTimeout(200);
    for (let k = 1; k <= 8; k++) { await p.mouse.move(b[0], b[1] - k * 12); await p.waitForTimeout(40); }
    await p.waitForTimeout(300);
    const mid = await info();
    check("➤ the top picked, ✥ Move: click on it, move straight up = the top rises LIVE (12 triangles, no step, no feature yet)", k1 === "face" && mid.zmax > H + 0.05 && mid.tris === 12 && mid.undo === a0.undo && mid.feats.length === 1, { k1, mid });
    await p.screenshot({ path: "/tmp/pp3198.png" });
    await p.mouse.click(b[0], b[1] - 96); await idle(); await p.waitForTimeout(400);
    const a1 = await info(), d1 = a1.zmax - H;
    check("the click = ONE ✥ Move corners feature in the timeline: volume 1 × (1 + d), the top level", a1.feats.length === 2 && /^vmove/.test(a1.feats[1]) && a1.undo === a0.undo + 1 && d1 > 0.05 && Math.abs(a1.vol - (1 + d1)) < 2e-3 && !a1.err && !a1.loose, a1);
    await ev(() => H3PushPull.undo()); await idle(); await p.waitForTimeout(300);
    const a2 = await info();
    check("Ctrl+Z = the box back (1 m³, one feature)", Math.abs(a2.vol - 1) < 1e-3 && a2.feats.length === 1, a2);
    const k2 = await pickAt([cx, y0, H]);
    await ev(() => H3PushPull.tool("move")); await p.waitForTimeout(200);
    const e = await scr([cx, y0, H]); await p.mouse.move(e[0], e[1], { steps: 3 }); await p.mouse.click(e[0], e[1]); await p.waitForTimeout(200);
    await p.mouse.move(e[0] + 30, e[1] - 10, { steps: 4 }); await p.waitForTimeout(200);
    await vcb("0,0.5,0"); await idle(); await p.waitForTimeout(400);
    const a3 = await info();
    check("its front top EDGE picked + ✥ Move + typed 0,0.5,0 = the edge moved back 0.5 m: a wedge, 0.75 m³", k2 === "edge" && a3.feats.length === 2 && /^vmove/.test(a3.feats[1]) && Math.abs(a3.vol - 0.75) < 2e-3 && !a3.err, { k2, a3 });
    await ev(() => H3PushPull.undo()); await idle(); await p.waitForTimeout(300);
    const k3 = await pickAt([cx + 0.1, cy - 0.1, H]);
    await ev(() => H3PushPull.tool("rotate")); await p.waitForTimeout(200);
    const c0 = await scr([cx, cy, H]), c1 = await scr([cx + 0.3, cy, H]);
    await p.mouse.move(c0[0], c0[1], { steps: 3 }); await p.mouse.click(c0[0], c0[1]); await p.waitForTimeout(150);
    await p.mouse.move(c1[0], c1[1], { steps: 3 }); await p.mouse.click(c1[0], c1[1]); await p.waitForTimeout(150);
    const c2 = await scr([cx + 0.2, cy + 0.2, H]); await p.mouse.move(c2[0], c2[1], { steps: 4 }); await p.waitForTimeout(300);
    const midR = await info();
    await vcb("30"); await idle(); await p.waitForTimeout(400);
    const a4 = await ev(() => { const so = H3PushPull.state.M.solids[0], f = so.body.features[1]; return f ? { type: f.type, n: f.moves.length, distinct: new Set(f.moves.map((m) => m.d.map((x) => x.toFixed(3)).join())).size } : null; }), a4i = await info();
    check("⟳ Rotate with the top picked: live while turning (no step), typed 30 = ONE turned ✥ Move corners (4 corners, each its own way): the sides split in two - prismatoid 1.121 m³", k3 === "face" && midR.undo === a2.undo && midR.feats.length === 1 && a4 && a4.type === "vmove" && a4.n === 4 && a4.distinct === 4 && !a4i.err && Math.abs(a4i.vol - 1.121) < 5e-3, { k3, midR, a4, a4i });
    // plain geometry: a drawn face moves live with ✥ Move
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    await ev(() => { const P = window.H3PushPull, s = P.state, b0 = P.snapshot(); const F = window.PPGeo.addFace(s.M, [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]]); P.commit("t", b0); P.setSel({ f: [s.M.f[0].id], e: [], k: [] }); s.V.view("iso"); s.V.extents(); H3PushPull.tool("move"); });
    await p.waitForTimeout(500);
    const u0 = await ev(() => H3PushPull.state.undo.length), q0 = await scr([0.5, 0.5, 0]), q1 = await scr([1.3, 0.5, 0]);
    await p.mouse.move(q0[0], q0[1], { steps: 3 }); await p.mouse.click(q0[0], q0[1]); await p.waitForTimeout(150);
    await p.mouse.move(q1[0], q1[1], { steps: 6 }); await p.waitForTimeout(300);
    const live = await ev(() => { const M = H3PushPull.state.M; return { xmax: Math.max(...M.v.map((q) => q[0])), undo: H3PushPull.state.undo.length }; });
    await p.mouse.click(q1[0], q1[1]); await p.waitForTimeout(400);
    const done = await ev(() => { const M = H3PushPull.state.M; return { xmax: Math.max(...M.v.map((q) => q[0])), undo: H3PushPull.state.undo.length }; });
    check("a plain drawn face + ✥ Move: it moves LIVE (its corners really move, no step), the click = one step", live.xmax > 1.3 && live.undo === u0 && done.undo === u0 + 1 && Math.abs(done.xmax - live.xmax) < 0.05, { live, done, u0 });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  finally { try { await ev(() => { const d = document.getElementById("pushpulldock"); if (d && d.classList.contains("maxed")) document.getElementById("ppMaxBtn").click(); }); await p.waitForTimeout(500); } catch (e) { /* closed */ } }   // leave no maximized Sketcher behind (the saved layout)
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
