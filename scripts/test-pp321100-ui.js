#!/usr/bin/env node
/* bitGen Studio 3.211.0 against the RUNNING app: ⌒ CURVED EDGES in the Sketcher - C1 (claude/PROPOSAL-CURVE-EDGES.md; Tim: "right
 * click should work on edges too, edges cane be converted to bezier curve and edited in 3d or snap to plane (options) the face").
 * A 200 × 200 mm square on the ground, seen from the top: right-click its back edge = the menu names the face ("⌒ Curve - flat in
 * the top face"); picked = the edge is a curve (15 samples in the face's loop, the round handles shown); a handle dragged = the
 * curve follows (still flat, one undo step); Esc hides the handles, a click on the curve shows them; right-click a corner ◠ Smooth;
 * right-click the curve ╱ Make straight + ↶; ⬆ Extrude of the curved face = a solid of the TRUE curve (more than the sampled
 * polygon). Screenshot /tmp/pp3211.png */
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
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPSurf && window.PPBrep && window.PPCurves && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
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
    await ev(() => { const st = H3PushPull.state; window.PPGeo.addFace(st.M, [[0, 0, 0], [0.2, 0, 0], [0.2, 0.2, 0], [0, 0.2, 0]]); st.V.rebuild(); st.V.view("top"); st.V.extents(); H3PushPull.tool("select"); });
    await p.waitForTimeout(800);
    const scr = (w) => ev((w) => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen(w); return [r.left + s[0], r.top + s[1]]; }, w);
    const face = () => ev(() => { const M = H3PushPull.state.M, F = M.f.find((F) => !F.grp); return F ? { n: F.loops[0].length, id: F.id, flat: F.loops[0].every((i) => Math.abs(M.v[i][2]) < 1e-9), cv: (M.cv || []).length } : null; });
    const U = () => ev(() => H3PushPull.state.undo.length);
    const rclick = async (w) => { const a = await scr(w); await p.mouse.move(a[0], a[1], { steps: 3 }); await p.mouse.down({ button: "right" }); await p.mouse.up({ button: "right" }); await p.waitForTimeout(400); };
    const menu = () => ev(() => { const m = document.getElementById("ppFaceMenu"); return m ? { head: m.querySelector(".h").textContent, items: [...m.querySelectorAll("button")].map((x) => x.textContent) } : null; });
    const item = (re) => ev((s) => { const m = document.getElementById("ppFaceMenu"), x = m && [...m.querySelectorAll("button")].find((b) => new RegExp(s).test(b.textContent)); if (x) x.click(); return !!x; }, re);

    await rclick([0.1, 0.2, 0]);
    const m1 = await menu();
    check("right-click the square's back edge: '╱ An edge of a face' - ⌒ Curve - flat in the top face / ⌒ Curve - free 3D", m1 && m1.head === "╱ An edge of a face" && m1.items[0] === "⌒ Curve - flat in the top face" && m1.items[1] === "⌒ Curve - free 3D", m1);
    const u0 = await U();
    await item("flat in"); await p.waitForTimeout(400);
    const f1 = await face(), hs = await ev(() => window.PPCurves.handles().length), u1 = await U();
    check("…picked: the edge is a curve - 15 samples in the face's loop (19 corners), still flat, its 2 round handles shown, one undo step", f1.n === 19 && f1.flat && f1.cv === 1 && hs === 2 && u1 === u0 + 1, { f1, hs, u0, u1 });
    // drag the first handle
    const h0 = await ev(() => { const c = H3PushPull.state.M.cv[0]; return { h: c.h[0].slice(), mid: H3PushPull.state.M.v[c.mid[7]].slice() }; });
    const a = await scr(h0.h), b2 = await scr([h0.h[0] + 0.05, h0.h[1] + 0.08, 0]);
    await p.mouse.move(a[0], a[1], { steps: 3 }); await p.mouse.down(); await p.mouse.move((a[0] + b2[0]) / 2, (a[1] + b2[1]) / 2, { steps: 4 }); await p.mouse.move(b2[0], b2[1], { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(400);
    const h1 = await ev(() => { const c = H3PushPull.state.M.cv[0]; return { h: c.h[0].slice(), mid: H3PushPull.state.M.v[c.mid[7]].slice() }; }), f2 = await face(), u2 = await U();
    check("a round handle dragged: it moved (+50 / +80 mm), the curve's samples followed, the face still flat, ONE undo step",
      Math.abs(h1.h[0] - h0.h[0] - 0.05) < 0.004 && Math.abs(h1.h[1] - h0.h[1] - 0.08) < 0.004 && Math.abs(h1.h[2]) < 1e-9 && h1.mid[1] > h0.mid[1] + 0.02 && f2.flat && u2 === u1 + 1, { h0, h1, f2, u1, u2 });
    await p.screenshot({ path: "/tmp/pp3211.png" });
    await ev(() => H3PushPull.state.V.canvas.focus()); await p.keyboard.press("Escape"); await p.waitForTimeout(250);
    const off = await ev(() => window.PPCurves.state.active);
    const mid = await ev(() => { const M = H3PushPull.state.M, c = M.cv[0]; return M.v[c.mid[7]].slice(); });
    const mm = await scr(mid); await p.mouse.click(mm[0], mm[1]); await p.waitForTimeout(400);
    const on = await ev(() => window.PPCurves.handles().length);
    check("Esc hides the handles; a click on the curve shows them again", off == null && on === 2, { off, on });
    // a node: ◠ Smooth
    await rclick([0.2, 0.2, 0]);
    const m2 = await menu();
    check("right-click the curve's corner: '◆ A node' - ◠ Smooth / ◣ Corner", m2 && m2.head === "◆ A node" && /Smooth/.test(m2.items[0]) && /Corner/.test(m2.items[1]), m2);
    await item("Smooth"); await p.waitForTimeout(400);
    const sm = await ev(() => { const M = H3PushPull.state.M; return M.cv.map((c) => c.sm); });
    check("◠ Smooth: the straight side through it is a curve too (2 curves), both smooth at that node", sm.length === 2 && sm.every((s) => s.includes(true)), sm);
    await ev(() => H3PushPull.undo()); await p.waitForTimeout(300);
    // the curve: ╱ Make straight + ↶
    const m3p = await ev(() => { const M = H3PushPull.state.M, c = M.cv[0]; return M.v[c.mid[3]].slice(); });
    await rclick(m3p);
    const m3 = await menu();
    check("right-click the curve: '⌒ A curved edge' - ✥ Handles / 🌐 Free 3D / ╱ Make straight", m3 && m3.head === "⌒ A curved edge" && m3.items.join("|") === "✥ Handles|🌐 Free 3D|╱ Make straight", m3);
    await item("Make straight"); await p.waitForTimeout(400);
    const f4 = await face();
    await ev(() => H3PushPull.undo()); await p.waitForTimeout(400);
    const f5 = await face();
    check("╱ Make straight = a square again (4 corners, no curve); ↶ = the curve back", f4.n === 4 && f4.cv === 0 && f5.n === 19 && f5.cv === 1, { f4, f5 });
    // ⬆ Extrude the curved face: the TRUE curve
    await ev(() => { H3PushPull.setSel({ f: [H3PushPull.state.M.f.find((F) => !F.grp).id] }); window.PPSolid.run("sx_extrude"); }); await idle();
    const prof = await ev(() => { const s = window.PPSolid.state.sess, sk = s && s.sk; const pr = sk && (sk.shapeProfiles || (Object.values(sk)[0] || {}).shapeProfiles); return pr ? pr[0].outer.map((g) => g.k).join("") : null; });
    await ev(() => window.PPSolid.setField("dist", "100")); await idle(); await ev(() => window.PPSolid.ok()); await idle();
    const vol = await ev(() => {
      const M = H3PushPull.state.M, so = (M.solids || [])[0]; if (!so) return null; let v = 0;
      M.f.forEach((F) => { if (F.grp !== so.gid) return; const [a, b, c] = F.loops[0].map((i) => M.v[i]); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; });
      return v;
    });
    const want = 0.2 * 0.2 * 0.1, curveAdds = vol - want;
    check("⬆ Extrude of the curved face: its profile = 3 lines + ONE Bézier (LLBL…), the solid built and bigger than the square's 0.004 m³ by the bulge", prof && (prof.match(/B/g) || []).length === 1 && prof.length === 4 && vol && curveAdds > 0.0003, { prof, vol, curveAdds });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  finally { try { await ev(() => { const d = document.getElementById("pushpulldock"); if (d && d.classList.contains("maxed")) document.getElementById("ppMaxBtn").click(); }); await p.waitForTimeout(500); } catch (e) { /* closed */ } }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
