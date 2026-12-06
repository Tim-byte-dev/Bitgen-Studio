#!/usr/bin/env node
/* bitGen Studio 3.214.0 against the RUNNING app: ⌒ A 🧊 SOLID'S EDGE CURVED (C2 of claude/PROPOSAL-CURVE-EDGES.md; Tim: "right click
 * should work on edges too, edges cane be converted to bezier curve and edited in 3d or snap to plane (options) the face" + "go with
 * 1 and 2 and name the face"). A ⬚ box 1 m: right-click its front top edge = the menu NAMES the faces ("⌒ Curve - flat in the top
 * face" / "… the front face" / "free 3D"); picked = ONE ⌒ step (the solid grows by the curve's exact volume, its handles shown); a
 * handle dragged = the step changed (one undo step, still flat in the top); Esc hides them, a click on the curved edge shows them;
 * right-click the curved edge = ✥ Handles / 📐 Keep flat in the front face / 🌐 Free 3D / ╱ Make straight; ↶; a curve through the
 * solid is refused in words; the timeline's label; saved and read back. Screenshot /tmp/pp3214.png */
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
    const M = H3PushPull.state.M, so = M.solids[0]; let v = 0;
    M.f.forEach((F) => { if (F.grp !== so.gid) return; const [a, b, c] = F.loops[0].map((i) => M.v[i]); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; });
    const f = so.body.features.find((x) => x.type === "edgecurve");
    return { vol: +v.toFixed(5), feats: so.body.features.map((x) => x.type), undo: H3PushPull.state.undo.length, err: window.PPSolid.state.err, f: f ? { id: f.id, how: f.how, fname: f.fname, h: f.h, fns: (f.fns || []).map((x) => x.name), label: window.PPSolid.labelOf(f) } : null,
      shown: window.PPCurves.state.solid ? window.PPCurves.handles().length : 0, msg: (document.getElementById("ppMsg") || {}).textContent || "" };
  });
  const scr = (w) => ev((w) => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen(w); return [r.left + s[0], r.top + s[1], s[2]]; }, w);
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
    await ev(() => window.PPPrim.make("pr_box", { w: 1000, d: 1000, h: 1000 })); await idle();
    await ev(() => { const V = H3PushPull.state.V; V.view("iso"); V.extents(); H3PushPull.tool("select"); H3PushPull.setSel({}); }); await p.waitForTimeout(600);
    const bb = await ev(() => { const M = H3PushPull.state.M, xs = M.v; return { mn: [0, 1, 2].map((k) => Math.min(...xs.map((q) => q[k]))), mx: [0, 1, 2].map((k) => Math.max(...xs.map((q) => q[k]))) }; });
    const [x0, y0] = bb.mn, [x1, , H] = bb.mx, cx = (x0 + x1) / 2;
    const a0 = await info();
    check("a ⬚ box 1 m (1 m³)", Math.abs(a0.vol - 1) < 1e-3 && a0.feats.length === 1, a0);
    const rclick = async (w) => { const a = await scr(w); await p.mouse.move(a[0] - 8, a[1]); await p.mouse.move(a[0], a[1], { steps: 3 }); await p.waitForTimeout(150); await p.mouse.down({ button: "right" }); await p.mouse.up({ button: "right" }); await p.waitForTimeout(400); };
    const menu = () => ev(() => { const m = document.getElementById("ppFaceMenu"); return m ? { head: m.querySelector(".h").textContent, items: [...m.querySelectorAll("button")].map((x) => x.textContent) } : null; });
    const item = (re) => ev((s) => { const m = document.getElementById("ppFaceMenu"), x = m && [...m.querySelectorAll("button")].find((b) => new RegExp(s).test(b.textContent)); if (x) x.click(); return !!x; }, re);
    const edgeW = [cx + 0.1, y0, H];
    await rclick(edgeW);
    let m1 = await menu();
    if (m1 && /⏳/.test(m1.items[0] || "")) { await ev(() => window.PPFaceMenu.closeMenu()); await idle(); await rclick(edgeW); m1 = await menu(); }
    check("right-click the box's front top edge: '╱ An edge of <the box>' - ⌒ Curve - flat in the top face / flat in the front face / free 3D (the faces NAMED)",
      m1 && /^╱ An edge of /.test(m1.head) && m1.items.includes("⌒ Curve - flat in the top face") && m1.items.includes("⌒ Curve - flat in the front face") && m1.items[m1.items.length - 1] === "⌒ Curve - free 3D", m1);
    await item("flat in the top face"); await idle();
    const a1 = await info();
    // the default: bulge 0.267 × the edge out of the solid in the top's plane = area k·L/2 on top, the front face ruled down = × H / 2
    check("picked: ONE ⌒ step at the marker - flat in the top face, the box grows by EXACTLY (0.267 / 2) × ½ = 0.06675 m³, its 2 round handles shown",
      a1.feats.join() === "extrude,edgecurve" && a1.undo === a0.undo + 1 && a1.f.how === "plane" && a1.f.fname === "the top face" && Math.abs(a1.vol - 1.06675) < 2e-3 && a1.shown === 2 && !a1.err, a1);
    check("the timeline's label: '⌒ Curve edge 1 - flat in the top face'; both flat faces kept for 📐 later", a1.f.label === "⌒ Curve edge 1 - flat in the top face" && a1.f.fns.join() === "the top face,the front face" || a1.f.fns.join() === "the front face,the top face", a1.f);
    // drag handle 1 (by end a) further out, on the top's plane
    const hw = await ev(() => window.PPCurves.handles().map((h) => h.w));
    const hk = hw[0], A = await scr(hk), B = await scr([hk[0], hk[1] - 0.15, hk[2]]);
    await p.mouse.move(A[0], A[1], { steps: 3 }); await p.mouse.down(); await p.mouse.move((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, { steps: 4 }); await p.mouse.move(B[0], B[1], { steps: 4 });
    const mid = await info();
    await p.screenshot({ path: "/tmp/pp3214.png" });
    await p.mouse.up(); await idle();
    const a2 = await info(), hw2 = await ev(() => window.PPCurves.handles().map((h) => h.w));
    check("a round handle dragged: nothing built while it moves; let go = ONE step - the handle 15 cm further out (still in the top's plane), the box bigger",
      mid.undo === a1.undo && a2.undo === a1.undo + 1 && Math.abs(hw2[0][1] - (hk[1] - 0.15)) < 0.01 && Math.abs(hw2[0][2] - H) < 1e-6 && a2.vol > a1.vol + 0.01 && !a2.err, { mid: mid.undo, a2, hw2, hk });
    await ev(() => H3PushPull.state.V.canvas.focus()); await p.keyboard.press("Escape"); await p.waitForTimeout(300);
    const off = await ev(() => window.PPCurves.state.solid);
    // a click on the curved edge (its middle - the curve's point at ½) shows the handles again
    const cm = await ev(() => { const so = H3PushPull.state.M.solids[0], f = so.body.features[1], H = window.PPCurves.handlesOf(f); return window.PPSolid.toWorld(so.fr, window.PPCurves.bez(f.ref.a, H[0], H[1], f.ref.b, 0.5)); });
    await ev(() => H3PushPull.tool("select"));
    const c1 = await scr(cm); await p.mouse.move(c1[0] - 8, c1[1]); await p.mouse.move(c1[0], c1[1], { steps: 3 }); await p.mouse.click(c1[0], c1[1]); await p.waitForTimeout(500);
    const on = await info();
    check("Esc hides the handles; a click on the curved edge shows them again", off == null && on.shown === 2, { off, on: on.shown });
    await ev(() => { window.PPBrep.clearAuto(); H3PushPull.tool("select"); H3PushPull.setSel({}); });
    await rclick(cm);
    const m2 = await menu();
    check("right-click the curved edge: '⌒ A curved edge of …' - ✥ Handles / 📐 Keep flat in the front face / 🌐 Free 3D / ╱ Make straight",
      m2 && /^⌒ A curved edge of /.test(m2.head) && m2.items.join("|") === "✥ Handles|📐 Keep flat in the front face|🌐 Free 3D|╱ Make straight", m2);
    await item("Free 3D"); await idle();
    const a3 = await info();
    check("🌐 Free 3D: one step, the handles where they were (the same solid), the label says free 3D", a3.f.how === "free" && a3.undo === a2.undo + 1 && Math.abs(a3.vol - a2.vol) < 1e-4 && /free 3D$/.test(a3.f.label), a3);
    // a curve through the solid: refused in words, nothing changed
    const bad = await ev(() => { const so = H3PushPull.state.M.solids[0], f = so.body.features[1]; return window.PPSolid.featSet(so.id, f.id, { h: [[300, 3000, 0], [-300, 3000, 0]] }, "test").then((ok) => ({ ok, err: window.PPSolid.state.err })); });
    await idle();
    const a4 = await info();
    check("handles pulled right through the box: refused in words ('runs into the solid'), the box as it was", bad.ok === false && /runs into the solid/.test(bad.err) && a4.undo === a3.undo && Math.abs(a4.vol - a3.vol) < 1e-6, { bad, a4 });
    // saved and read back
    const rt = await ev(() => { const G = window.PPGeo, M = G.fromJson(JSON.parse(JSON.stringify(G.toJson(H3PushPull.state.M)))), f = M.solids[0].body.features[1]; return f && f.type === "edgecurve" && f.how === "free" && f.h.length === 2 && f.ref && f.ref.a.length === 3; });
    check("saved and read back (toJson / fromJson): the ⌒ step with its handles", rt === true, rt);
    await rclick(cm);
    await item("Make straight"); await idle();
    const a5 = await info();
    check("╱ Make straight: the ⌒ step taken out - the box again (1 m³), one step", a5.feats.join() === "extrude" && a5.undo === a3.undo + 1 && Math.abs(a5.vol - 1) < 1e-3, a5);
    await ev(() => H3PushPull.undo()); await idle();
    const a6 = await info();
    check("↶ = curved again", a6.feats.join() === "extrude,edgecurve" && Math.abs(a6.vol - a3.vol) < 1e-4, a6);
    // ✎ on the timeline = the handles
    await ev(() => { window.PPCurves.show(null); const so = H3PushPull.state.M.solids[0]; window.PPSolid.edit(so.id, so.body.features[1].id); }); await p.waitForTimeout(300);
    const a7 = await info();
    check("✎ Change… of the ⌒ step = its round handles on the solid (no panel)", a7.shown === 2 && !(await ev(() => !!window.PPSolid.sess())), a7.shown);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run (" + (e.message || e).slice(0, 300) + ")", false); }
  finally { try { await ev(() => { if (window.H3PushPull && H3PushPull.state.max && document.getElementById("ppMaxBtn")) document.getElementById("ppMaxBtn").click(); }); } catch (e) { /* fine */ } await b.close(); }
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
