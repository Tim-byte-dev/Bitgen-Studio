#!/usr/bin/env node
/* bitGen Studio 3.198.0 / 3.199.0 against the RUNNING app (+ a real browser, OpenCascade in the page): ✥ LIVE MOVE / ⟳ ROTATE
 * OF A SOLID'S PICKED FACE / EDGE / CORNER (L1) + Tim's 3.199.0 fixes: a click that picks something = ✥ Move at once; press on the
 * picked part and drag = it moves live (one ✥ Move corners step on release - 3.371.0: a picked FACE = its ⇧ Push/Pull along its normal
 * - the part stays picked); a click on it = ⟳ Rotate
 * (drag = it turns round blue through its middle), a click again = ✥; Esc in ⟳ / 🔄 Orbit with something picked = ✥; edges
 * move (drag in ✥, and a press-drag straight on an edge in ➤ Select); a picked edge is drawn with two end nodes only.
 * A ⬚ box 1 m: top dragged up = 1 + d m³; Ctrl+Z; an edge + typed 0,0.5,0 = a wedge 0.75 m³; the top turned 30° = 0.955 m³
 * (3.200.0: each bent side one ruled face - Simpson exact); a plain drawn face moves live. Screenshot /tmp/pp3198.png */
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
    const a0 = await info(), tool = () => ev(() => H3PushPull.state.T.name());
    check("a ⬚ box 1 m (1 m³, 12 triangles)", Math.abs(a0.vol - 1) < 1e-3 && a0.tris === 12, a0);
    const k1 = await pickAt([cx + 0.1, cy - 0.1, H]), t1 = await tool();
    check("➤ a click on the box's top picks it AND turns ✥ Move on (Tim: the move tool selected automatically)", k1 === "face" && t1 === "move", { k1, t1 });
    const b = await scr([cx, cy, H]);
    await p.mouse.move(b[0], b[1], { steps: 3 }); await p.mouse.down();
    for (let k = 1; k <= 8; k++) { await p.mouse.move(b[0], b[1] - k * 12); await p.waitForTimeout(40); }
    await p.waitForTimeout(300);
    const mid = await info();
    check("✥ press on the picked top and drag straight up = it rises LIVE (12 triangles, no step, no feature yet)", mid.zmax > H + 0.05 && mid.tris === 12 && mid.undo === a0.undo && mid.feats.length === 1, mid);
    await p.screenshot({ path: "/tmp/pp3198.png" });
    await p.mouse.up(); await idle(); await p.waitForTimeout(400);
    const a1 = await info(), d1 = a1.zmax - H, kk = await ev(() => window.PPBrep.picked().map((x) => x.kind).join());
    check("let go = ONE step - 3.371.0: a picked FACE dragged moves along its normal = a ⇧ Push/Pull (Tim: \"move in the direction of the face normal\"; was a ✥ Move corners): volume 1 × (1 + d), the moved top STILL picked, still ✥", a1.feats.length === 2 && /^pushface/.test(a1.feats[1]) && a1.undo === a0.undo + 1 && d1 > 0.05 && Math.abs(a1.vol - (1 + d1)) < 2e-3 && !a1.err && kk === "face" && (await tool()) === "move", { a1, kk });
    await ev(() => H3PushPull.undo()); await idle(); await p.waitForTimeout(300);
    const a2 = await info();
    check("Ctrl+Z = the box back (1 m³, one feature)", Math.abs(a2.vol - 1) < 1e-3 && a2.feats.length === 1, a2);
    // an edge: a press-drag straight on it in ➤ Select moves it; its pick is drawn with 2 end nodes
    await ev(() => { H3PushPull.tool("select"); window.PPBrep.clearAuto(); H3PushPull.setSel({}); });
    const e = await scr([cx, y0, H]), eb = await scr([cx, y0 + 0.4, H]);
    await p.mouse.move(e[0] - 10, e[1]); await p.mouse.move(e[0], e[1], { steps: 3 }); await p.waitForTimeout(250);
    await p.mouse.down(); await p.mouse.move(e[0] + (eb[0] - e[0]) / 2, e[1] + (eb[1] - e[1]) / 2, { steps: 5 }); await p.waitForTimeout(250);
    const midE = await info(), nodes = await ev(() => { const g = window.PPBrep.state.group; let n = 0; if (g) g.traverse((o) => { if (o.type === "Points") n += o.geometry.attributes.position.count; }); return n; });
    await p.mouse.up(); await idle(); await p.waitForTimeout(400);
    const a3 = await info();
    check("➤ press on an edge and drag = the edge MOVES (live, then one ✥ Move corners step - the box changed shape)", midE.undo === a2.undo && a3.feats.length === 2 && /^vmove/.test(a3.feats[1]) && Math.abs(a3.vol - 1) > 0.01 && !a3.err, { midE, a3 });
    check("a picked / hovered edge = the line + 2 end nodes (not dozens of dots)", nodes > 0 && nodes <= 4, nodes);
    await ev(() => H3PushPull.undo()); await idle(); await p.waitForTimeout(300);
    const k2 = await pickAt([cx, y0, H]), t2 = await tool();
    await vcb("0,0.5,0"); await idle(); await p.waitForTimeout(400);
    const a4 = await info();
    check("its front top EDGE picked (= ✥) + typed 0,0.5,0 = moved back 0.5 m: a wedge, 0.75 m³", k2 === "edge" && t2 === "move" && a4.feats.length === 2 && /^vmove/.test(a4.feats[1]) && Math.abs(a4.vol - 0.75) < 2e-3 && !a4.err, { k2, t2, a4 });
    await ev(() => H3PushPull.undo()); await idle(); await p.waitForTimeout(300);
    // ✥ ⇄ ⟳ by clicking the picked part; Esc in ⟳ / Orbit = ✥
    const k3 = await pickAt([cx + 0.1, cy - 0.1, H]), c0 = await scr([cx + 0.1, cy - 0.1, H]);
    await p.mouse.move(c0[0], c0[1], { steps: 2 }); await p.mouse.click(c0[0], c0[1]); await p.waitForTimeout(300);
    const t3 = await tool();
    await p.mouse.click(c0[0], c0[1]); await p.waitForTimeout(300);
    const t4 = await tool();
    await p.mouse.click(c0[0], c0[1]); await p.waitForTimeout(300);
    await p.keyboard.press("Escape"); await p.waitForTimeout(300);
    const t5 = await tool(), kp = await ev(() => window.PPBrep.picked().length);
    await ev(() => H3PushPull.tool("orbit")); await p.keyboard.press("Escape"); await p.waitForTimeout(300);
    const t6 = await tool();
    check("a click on the picked top = ⟳ Rotate, again = ✥ Move; Esc in ⟳ = ✥ (still picked); Esc in 🔄 Orbit = ✥", k3 === "face" && t3 === "rotate" && t4 === "move" && t5 === "move" && kp === 1 && t6 === "move", { k3, t3, t4, t5, kp, t6 });
    // ⟳: drag on the picked top = it turns live round blue through its middle
    await p.mouse.click(c0[0], c0[1]); await p.waitForTimeout(300);
    const r1 = await scr([cx + 0.4, cy + 0.3, H]);
    await p.mouse.down(); await p.mouse.move(r1[0], r1[1], { steps: 6 }); await p.waitForTimeout(300);
    const midR = await ev(() => ({ undo: H3PushPull.state.undo.length }));
    await p.mouse.up(); await idle(); await p.waitForTimeout(400);
    const a5 = await info();
    check("⟳ drag on the picked top = it turns LIVE (no step yet) and the release = one turned ✥ Move corners", midR.undo === a2.undo && a5.feats.length === 2 && /^vmove/.test(a5.feats[1]) && !a5.err, { midR, a5 });
    await ev(() => H3PushPull.undo()); await idle(); await p.waitForTimeout(300);
    await pickAt([cx + 0.1, cy - 0.1, H]); await ev(() => H3PushPull.tool("rotate"));
    await vcb("30"); await idle(); await p.waitForTimeout(400);
    const a6 = await ev(() => { const so = H3PushPull.state.M.solids[0], f = so.body.features[1]; return f ? { type: f.type, n: f.moves.length, distinct: new Set(f.moves.map((m) => m.d.map((x) => x.toFixed(3)).join())).size } : null; }), a6i = await info();
    check("the top picked, ⟳ + typed 30 = ONE turned ✥ Move corners round its middle (4 corners, each its own way): its 4 sides stay ONE bent face each (3.200.0, 6 faces) - (1 + 1 + 4·cos²15°)/6 = 0.955 m³", a6 && a6.type === "vmove" && a6.n === 4 && a6.distinct === 4 && !a6i.err && Math.abs(a6i.vol - 0.9553) < 3e-3 && a6i.status.includes("6 faces"), { a6, a6i });
    // 3.200.0: one CORNER moved out and up - the three faces round it bend but stay ONE face each (Blender's quads)
    await ev(() => H3PushPull.undo()); await idle(); await p.waitForTimeout(300);
    const kc = await pickAt([x1, y0, H]);
    await vcb("0.3,0,0.3"); await idle(); await p.waitForTimeout(500);
    const ac = await info(), fg = await ev(() => { const so = H3PushPull.state.M.solids[0], m = window.PPSolid.meshCached(so); return m ? m.faceGroups.length : -1; });
    await ev(() => { H3PushPull.setSel({}); window.PPBrep.clearAuto(); }); await p.waitForTimeout(300);
    await p.screenshot({ path: "/tmp/pp3200.png" });
    check("3.200.0: a corner moved 0.3 out + 0.3 up = the 3 faces round it bend but each stays ONE face (6 faces, 6 face groups, no triangles split off)", kc === "vertex" && ac.feats.length === 2 && /^vmove/.test(ac.feats[1]) && !ac.err && fg === 6 && /\b6 faces\b/.test((await info()).status), { kc, ac, fg });
    // plain geometry: a drawn face moves live (press-drag on it)
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    await ev(() => { const P = window.H3PushPull, s = P.state, b0 = P.snapshot(); window.PPGeo.addFace(s.M, [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]]); P.commit("t", b0); P.setSel({ f: [s.M.f[0].id], e: [], k: [] }); s.V.view("iso"); s.V.extents(); H3PushPull.tool("move"); });
    await p.waitForTimeout(500);
    const u0 = await ev(() => H3PushPull.state.undo.length), q0 = await scr([0.5, 0.5, 0]), q1 = await scr([1.3, 0.5, 0]);
    await p.mouse.move(q0[0], q0[1], { steps: 3 }); await p.mouse.down(); await p.mouse.move(q1[0], q1[1], { steps: 6 }); await p.waitForTimeout(300);
    const live = await ev(() => { const M = H3PushPull.state.M; return { xmax: Math.max(...M.v.map((q) => q[0])), undo: H3PushPull.state.undo.length }; });
    await p.mouse.up(); await p.waitForTimeout(400);
    const done = await ev(() => { const M = H3PushPull.state.M; return { xmax: Math.max(...M.v.map((q) => q[0])), undo: H3PushPull.state.undo.length }; });
    check("a plain drawn face, ✥ press-drag on it: it moves LIVE (no step), let go = one step", live.xmax > 1.3 && live.undo === u0 && done.undo === u0 + 1 && Math.abs(done.xmax - live.xmax) < 0.05, { live, done, u0 });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  finally { try { await ev(() => { const d = document.getElementById("pushpulldock"); if (d && d.classList.contains("maxed")) document.getElementById("ppMaxBtn").click(); }); await p.waitForTimeout(500); } catch (e) { /* closed */ } }   // leave no maximized Sketcher behind (the saved layout)
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
