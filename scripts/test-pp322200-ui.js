#!/usr/bin/env node
/* bitGen Studio 3.222.0 against the RUNNING app: 🔗 A BOSS WELDED TO ITS FACE (W1 + W2 of claude/PROPOSAL-WELD.md - Tim, 6 Dec: "make
 * sure that it is welded to the existing face so it can't move away from the face it's on but it can still move inside the face
 * boundries on the face plane"). A 100 × 60 × 20 mm box; a 20 × 10 mm rectangle drawn on its top, ⬆ Extruded 5 mm = Join by itself:
 * the step is welded ("· 🔗 its top face", the timeline's 🔗). Its side picked + dragged = it SLIDES on the top (still 20..25 high, the
 * same volume), ONE step; dragged far = it stops at the face's edge; the panel's 🔗 row: X 5 mm = at x 15..35, ⟳ 90° = turned round
 * its middle; ↶; 🔗 Unweld = the old free move (the panel's row gone, the label "⛓ unwelded"). Screenshot /tmp/pp3222.png.
 * (Built from test-pp322100-ui.js.) */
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
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPSurf && window.PPBrep && window.PPWeld && window.PPPrim && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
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

    // the solid's volume (mm³) + its features + the boss: the box of its corners above the top face (mm)
    const info = () => ev(() => {
      const st = H3PushPull.state, so = (st.M.solids || [])[0]; if (!so) return null;
      let v = 0; const hi = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
      st.M.f.forEach((F) => { if (F.grp !== so.gid) return; const P = F.loops[0].map((i) => st.M.v[i]), [a, b2, c] = P; v += (a[0] * (b2[1] * c[2] - b2[2] * c[1]) - a[1] * (b2[0] * c[2] - b2[2] * c[0]) + a[2] * (b2[0] * c[1] - b2[1] * c[0])) / 6;
        P.forEach((q) => { if (q[2] > 0.0201) for (let k = 0; k < 3; k++) { hi[0][k] = Math.min(hi[0][k], q[k] * 1000); hi[1][k] = Math.max(hi[1][k], q[k] * 1000); } }); });
      const f = so.body.features[1] || null;
      return { mm3: Math.round(v * 1e9), feats: so.body.features.map((x) => x.type + (x.mode ? ":" + x.mode : "")), weld: f && f.weld, slide: f && f.slide, boss: hi.map((a) => a.map((x) => Math.round(x * 100) / 100)), lab: f ? window.PPSolid.labelOf(f) : "" };
    });
    const pickSolid = () => ev(() => { const st = H3PushPull.state, so = st.M.solids[0]; H3PushPull.setSel({ f: st.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); window.PPSolid.paint(); });
    await ev(() => window.PPSolid.create(window.PPPrim.specOf("box", { w: 100, d: 60, h: 20 }, [0, 0, 0]))); await idle();
    // the rectangle drawn on the box's top (x 10..30, y 5..15 mm), ⬆ Extrude - Into: Join by itself, 5 mm
    const into = await ev(() => { const P = window.H3PushPull, s = P.state, b0 = P.snapshot(), F = window.PPGeo.addFace(s.M, [[0.01, 0.005, 0.02], [0.03, 0.005, 0.02], [0.03, 0.015, 0.02], [0.01, 0.015, 0.02]]); P.commit("t", b0); P.setSel({ f: [F.id] }); window.PPSolid.run("sx_extrude"); return (window.PPSolid.sess() || { d: {} }).d.into; });
    await idle(); await ev(() => window.PPSolid.setField("dist", "5")); await idle(); await ev(() => window.PPSolid.ok()); await idle();
    const i0 = await info();
    check("a rectangle drawn on the box's top + ⬆ Extrude (Join by itself, 5 mm) = ONE combine step WELDED to its top face: 121 000 mm³, the boss at x 10..30, y 5..15, 20..25 high", /^join:/.test(into || "") && i0 && i0.feats.join() === "extrude:new,combine:join" && i0.weld && i0.weld.face === "top face" && Math.abs(i0.mm3 - 121000) < 30 && Math.abs(i0.boss[0][0] - 10) < 0.01 && Math.abs(i0.boss[1][0] - 30) < 0.01 && Math.abs(i0.boss[0][1] - 5) < 0.01 && Math.abs(i0.boss[1][1] - 15) < 0.01 && Math.abs(i0.boss[1][2] - 25) < 0.01, { into, i0 });
    await pickSolid(); await p.waitForTimeout(400);
    const tlw = await ev(() => { const it = [...document.querySelectorAll("#ppTimeline .tli")].map((x) => x.textContent); const pn = (document.getElementById("ppSolid") || {}).textContent || ""; return { it, pn: / · Join · 🔗 its top face/.test(pn), btn: !!document.querySelector('#ppSolid button[data-act="weld"]') }; });
    check("W2: the panel lists it '… · Join · 🔗 its top face' with a 🔗 button; the timeline's icon is 🔗", tlw.pn && tlw.btn && tlw.it[1] === "🔗", tlw);

    // W1: its side face picked by a click (the view looks at it), then dragged = it slides on the top
    await ev(() => { const V = H3PushPull.state.V; V.view("iso"); V.extents(); H3PushPull.tool("select"); }); await p.waitForTimeout(600);
    const sides = [[0.02, 0.005, 0.0225], [0.03, 0.01, 0.0225], [0.01, 0.01, 0.0225], [0.02, 0.015, 0.0225]];
    let side = null, at = null;
    for (const w of sides) {
      const a = await scr(w);
      await p.mouse.move(a[0] + 20, a[1] + 20); await p.mouse.move(a[0], a[1], { steps: 3 }); await p.waitForTimeout(150);
      await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(500);
      at = await ev(() => { const S = window.PPSolid, so = H3PushPull.state.M.solids[0], r = window.PPWeld.at(so, window.PPBrep.picked()); return r ? { side: r.side, f: r.f.name } : null; });
      if (at && at.side) { side = { w, a }; break; }
    }
    const row = await ev(() => { const x = document.querySelector('#ppSolid [data-k="weld"]'); return x ? { t: x.textContent.slice(0, 120), x: (x.querySelector('input[data-k="weldx"]') || {}).value, un: !!x.querySelector('button[data-act="unweld"]') } : null; });
    check("a click on the boss's side picks it - it is the welded step's (PPWeld.at: side); the panel's 🔗 row (X 0 mm, ⟳, 🔗 Unweld)", !!side && row && /🔗 Extrude/.test(row.t) && row.x === "0 mm" && row.un, { at, row });
    const u0 = await U();
    if (side) {
      await p.waitForTimeout(900);   // past a double-click; the click that picked = ✥ Move by itself (3.199.0) - a press-drag on the picked side = the move: a press on a PICKED part = ⟳ (3.199.0) - a press that picks + drags = the move
      const a = side.a, t = [a[0] + 60, a[1] + 10];                       // 60 px (the view shows the whole grid: ~4 mm a pixel)
      await p.mouse.move(a[0] + 30, a[1] + 30); await p.mouse.move(a[0], a[1], { steps: 4 }); await p.waitForTimeout(150); await p.mouse.down(); await p.mouse.move((a[0] + t[0]) / 2, (a[1] + t[1]) / 2, { steps: 6 }); await p.mouse.move(t[0], t[1], { steps: 6 });
      await p.waitForTimeout(300); const live = await ev(() => H3PushPull.state.M.solids.length); await p.mouse.up();
      await p.waitForTimeout(800); await idle(); void live;
    }
    const i1 = await info(), u1 = await U();
    const dx = i1.boss[0][0] - 10, dy = i1.boss[0][1] - 5;
    check("pick, then drag (✥ by itself): ONE step - the slide in its face (its sketch moved, not its corners): the boss moved yet the same 20 × 10, still 20..25 high, 121 000 mm³; the label says moved",
      u1 === u0 + 1 && i1.feats.join() === "extrude:new,combine:join" && i1.slide && Math.hypot(dx, dy) > 1 && Math.abs(i1.boss[1][0] - i1.boss[0][0] - 20) < 0.02 && Math.abs(i1.boss[1][1] - i1.boss[0][1] - 10) < 0.02 && Math.abs(i1.boss[1][2] - 25) < 0.01 && Math.abs(i1.mm3 - 121000) < 30 && /🔗 its top face \(moved /.test(i1.lab), { i1, u0, u1 });
    const still = await ev(() => { const so = H3PushPull.state.M.solids[0], r = window.PPWeld.at(so, window.PPBrep.picked()); return { n: window.PPBrep.picked().length, w: !!r }; });
    check("… the side face stays picked where it went (on the slid boss)", still.n === 1 && still.w, still);
    // dragged far right: it stops at the face's edge (x 50)
    await ev(() => H3PushPull.state.V.extents()); await p.waitForTimeout(300);
    const pk = await ev(() => { const so = H3PushPull.state.M.solids[0], m = window.PPSolid.meshCached(so), pk = window.PPBrep.picked()[0], P = window.PPWeld.partPts(m, pk); const c = [0, 1, 2].map((k) => P.reduce((a, q) => a + q[k], 0) / P.length); return window.PPSolid.toWorld(so.fr, c); });
    await ev(() => { window.PPBrep.clearAuto(); H3PushPull.tool("select"); }); await p.waitForTimeout(200);
    const a2 = await scr(pk), t2 = await scr([pk[0] + 0.2, pk[1], pk[2]]);
    await p.mouse.move(a2[0], a2[1]); await p.mouse.down(); await p.mouse.move(Math.min(1650, t2[0]), t2[1], { steps: 10 }); await p.waitForTimeout(200); await p.mouse.up();
    await p.waitForTimeout(800); await idle();
    const i2 = await info();
    check("➤ Select, a press-drag on the (unpicked) side dragged far past the face's edge: it stops there - x .. 50 mm (not off the box), still 20 × 10 on the top", Math.abs(i2.boss[1][0] - 50) < 0.1 && Math.abs(i2.boss[1][0] - i2.boss[0][0] - 20) < 0.05 && Math.abs(i2.mm3 - 121000) < 30, i2);
    // typed: X 5 mm, Y 0 (from where it was drawn), then ⟳ 90°
    const typed = await ev(() => { const y = document.querySelector('#ppSolid input[data-k="weldy"]'); if (!y) return false; y.value = "0"; y.dispatchEvent(new Event("change")); return true; }); await p.waitForTimeout(500); await idle();
    const iy = await info();
    check("the panel's Y typed 0: the slide's y = 0 (x kept, at the face's edge)", typed && iy.slide && Math.abs(iy.slide.y) < 1e-6 && Math.abs(iy.boss[1][0] - 50) < 0.1, { typed, iy });
    await ev(() => { const so = H3PushPull.state.M.solids[0], f = so.body.features[1]; return window.PPWeld.setSlide(so.id, f.id, { x: 5, y: 0, turn: 0 }); }); await idle();
    const i3 = await info();
    check("typed X 5, Y 0 (the panel / setSlide): the boss at x 15..35, y 5..15", Math.abs(i3.boss[0][0] - 15) < 0.02 && Math.abs(i3.boss[1][0] - 35) < 0.02 && Math.abs(i3.boss[0][1] - 5) < 0.02 && Math.abs(i3.boss[1][1] - 15) < 0.02, i3);
    await ev(() => { const so = H3PushPull.state.M.solids[0], f = so.body.features[1]; return window.PPWeld.setSlide(so.id, f.id, { turn: 90 }); }); await idle();
    const i4 = await info();
    check("⟳ 90°: turned round its middle (25, 10) - x 20..30, y 0..20, still on the top", Math.abs(i4.boss[0][0] - 20) < 0.02 && Math.abs(i4.boss[1][0] - 30) < 0.02 && Math.abs(i4.boss[0][1]) < 0.02 && Math.abs(i4.boss[1][1] - 20) < 0.02 && Math.abs(i4.mm3 - 121000) < 30 && /⟳ 90°/.test(i4.lab), i4);
    await p.screenshot({ path: "/tmp/pp3222.png" });
    await ev(() => H3PushPull.undo()); await p.waitForTimeout(600); await idle();
    const i5 = await info();
    check("↶ = back to x 15..35 (not turned)", Math.abs(i5.boss[0][0] - 15) < 0.02 && Math.abs(i5.boss[1][1] - 15) < 0.02 && !(i5.slide && +i5.slide.turn), i5);
    // 🔗 Unweld: the feature's button - the free move again
    await pickSolid(); await p.waitForTimeout(300);
    await ev(() => document.querySelector('#ppSolid button[data-act="weld"]').click()); await p.waitForTimeout(600); await idle();
    const i6 = await info(), un = await ev(() => { const so = H3PushPull.state.M.solids[0]; return { tl: [...document.querySelectorAll("#ppTimeline .tli")].map((x) => x.textContent)[1], welded: window.PPWeld.welded(so.body.features[1]), btn: (document.querySelector('#ppSolid button[data-act="weld"]') || {}).textContent }; });
    check("🔗 Unweld: '· ⛓ unwelded', the timeline's icon ⊕ again, the button ⛓ (Weld again); where it was stays", i6.weld && i6.weld.off === true && / · ⛓ unwelded$/.test(i6.lab) && !un.welded && un.tl === "⊕" && un.btn === "⛓" && Math.abs(i6.boss[0][0] - 15) < 0.02, { i6, un });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run (" + (e.message || e).slice(0, 300) + ")", false); }
  finally { try { await ev(() => { if (window.H3PushPull && H3PushPull.state.max && document.getElementById("ppMaxBtn")) document.getElementById("ppMaxBtn").click(); }); } catch (e) { /* fine */ } await b.close(); }
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
