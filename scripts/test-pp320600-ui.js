#!/usr/bin/env node
/* bitGen Studio 3.206.0 against the RUNNING app: RIGHT-CLICK A SHAPE DRAWN ON A SOLID'S FACE (Tim: "... open a context for loft or
 * sweep, remove outside, remove inside ..."). A 400 × 300 × 100 mm box; its top clicked, ▭ a 150 × 130 rectangle drawn on it with
 * the real tool; a right-click on it = the menu (⧖ Loft to… / ➰ Sweep to / along… / ✂ Remove outside / ✂ Remove inside);
 * ✂ Remove inside = a hole right through (one ✂ step in the timeline), 40 mm typed + Enter = a 40 mm pocket; ↶ then ✂ Remove
 * outside = only the rectangle's prism left; a right DRAG pans (no menu); a loose shape on the ground: ⬆ Extrude / ⧖ Loft to… /
 * ➰ Sweep along…; ⧖ Loft to… + Esc = cancelled; ⧖ Loft to… + a click on a shape 100 mm above = the Loft panel, Into = Join, ✓ OK
 * = the box + the prismatoid; ➰ Sweep to… + a click on that parallel shape = ⬆ Extrude 100 mm. Screenshots /tmp/pp3206*.png */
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
  const idle = async () => { await p.waitForTimeout(300); await p.waitForFunction(() => !window.PPSolid.busy() && !window.PPBrep.state.waiting, null, { timeout: 180000 }); await p.waitForTimeout(500); };
  const scr = (w) => ev((w) => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen(w); return [r.left + s[0], r.top + s[1]]; }, w);
  const vol = () => ev(() => { const st = H3PushPull.state, so = (st.M.solids || [])[0]; return so ? window.PPAiBuild.facts(so).volume_mm3 : null; });
  const menu = () => ev(() => { const m = document.getElementById("ppFaceMenu"); return m ? { head: m.querySelector(".h").textContent, items: [...m.querySelectorAll("button")].map((x) => x.textContent) } : null; });
  const item = (t) => ev((t) => { const x = [...document.querySelectorAll("#ppFaceMenu button")].find((b) => b.textContent === t); if (x) x.click(); return !!x; }, t);
  const rclick = async (w) => { const c = await scr(w); await p.mouse.move(c[0], c[1], { steps: 3 }); await p.mouse.click(c[0], c[1], { button: "right" }); await p.waitForTimeout(400); };
  const lclick = async (w) => { const c = await scr(w); await p.mouse.move(c[0], c[1], { steps: 3 }); await p.mouse.click(c[0], c[1]); await p.waitForTimeout(400); };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPFaceMenu && window.PPBrep && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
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
    await ev(() => window.PPAiBuild.run("b = box w=400 d=300 h=100 at=0,0,0", { fresh: true })); await idle();
    await ev(() => { const V = H3PushPull.state.V; V.view("top"); V.extents(); H3PushPull.tool("select"); H3PushPull.setSel({}); }); await p.waitForTimeout(500);
    const V0 = await vol();
    // ▭ a rectangle on the box's top, with the real tool (the top clicked first = the sketch plane)
    await lclick([0.15, 0.1, 0.1]);
    await ev(() => H3PushPull.tool("rect")); await p.waitForTimeout(200);
    const a = await scr([-0.1, -0.05, 0.1]), c2 = await scr([0.05, 0.08, 0.1]);
    await p.mouse.move(a[0], a[1], { steps: 3 }); await p.mouse.click(a[0], a[1]); await p.waitForTimeout(150); await p.mouse.move(c2[0], c2[1], { steps: 4 }); await p.mouse.click(c2[0], c2[1]); await p.waitForTimeout(500);
    const rect = await ev(() => { const M = H3PushPull.state.M, F = M.f.find((F) => !F.grp && F.loops[0].length === 4); if (!F) return null; const P = F.loops[0].map((i) => M.v[i]); return { id: F.id, w: Math.round((Math.max(...P.map((q) => q[0])) - Math.min(...P.map((q) => q[0]))) * 1000), d: Math.round((Math.max(...P.map((q) => q[1])) - Math.min(...P.map((q) => q[1]))) * 1000) }; });
    const A = rect ? rect.w * rect.d : 0;
    // a right DRAG = the view pans, no menu
    const ra = await scr([-0.02, 0.01, 0.1]); await p.mouse.move(ra[0], ra[1]); await p.mouse.down({ button: "right" }); await p.mouse.move(ra[0] + 60, ra[1] + 20, { steps: 6 }); await p.mouse.up({ button: "right" }); await p.waitForTimeout(400);
    const afterDrag = await menu();
    await ev(() => { const V = H3PushPull.state.V; V.view("top"); V.extents(); }); await p.waitForTimeout(400);
    await rclick([-0.02, 0.01, 0.1]);
    const m1 = await menu();
    await p.screenshot({ path: "/tmp/pp3206a.png" });
    check("▭ 150 × 130 drawn on the box's top; a right DRAG pans (no menu); a right-CLICK on the rectangle = the menu: ⧖ Loft to… / ➰ Sweep to / along… / ✂ Remove outside / ✂ Remove inside",
      rect && rect.w === 150 && rect.d === 130 && !afterDrag && m1 && /A shape on b/.test(m1.head) && m1.items.join("|") === "⧖ Loft to…|➰ Sweep to / along…|✂ Remove outside|✂ Remove inside", { rect, afterDrag, m1 });
    await item("✂ Remove inside"); await idle();
    const v1 = await vol(), tl1 = await ev(() => { const so = H3PushPull.state.M.solids[0]; return { n: so.body.features.length, label: window.PPSolid.labelOf(so.body.features[so.body.features.length - 1]), icon: [...document.querySelectorAll("#ppTimeline .tli")].map((x) => x.textContent).join(""), shape: H3PushPull.state.M.f.some((F) => !F.grp) }; });
    check("✂ Remove inside = a hole right through: the box − 150 × 130 × 100 (within 0.5 %); ONE ✂ step in the timeline; the rectangle used up",
      Math.abs(v1 - (V0 - A * 100)) < V0 * 0.005 && tl1.n === 2 && /^✂ Remove inside 1 - through all$/.test(tl1.label) && /✂/.test(tl1.icon) && !tl1.shape, { V0, v1, want: V0 - A * 100, tl1 });
    await p.screenshot({ path: "/tmp/pp3206b.png" });
    await ev(() => H3PushPull.state.V.canvas.focus()); await p.keyboard.type("40mm"); await p.waitForTimeout(150);
    const vcbIn = await ev(() => document.getElementById("ppVcb").value);
    await ev(() => { const i = document.getElementById("ppVcb"); i.value = "40mm"; i.focus(); }); await p.keyboard.press("Enter"); await idle();
    const v2 = await vol(), lb2 = await ev(() => { const so = H3PushPull.state.M.solids[0]; return window.PPSolid.labelOf(so.body.features[so.body.features.length - 1]); });
    check("40mm + Enter right after = that step changed to a 40 mm pocket: the box − 150 × 130 × 40", Math.abs(v2 - (V0 - A * 40)) < V0 * 0.005 && /^✂ Remove inside 1 - .*deep$/.test(lb2), { v2, want: V0 - A * 40, lb2, vcbIn });
    // ↶ twice (the depth, the remove): the rectangle back - ✂ Remove outside
    await ev(() => { H3PushPull.undo(); H3PushPull.undo(); }); await p.waitForTimeout(600);
    const back = await ev(() => ({ shape: H3PushPull.state.M.f.some((F) => !F.grp && F.loops[0].length === 4), n: H3PushPull.state.M.solids[0].body.features.length }));
    await rclick([-0.02, 0.01, 0.1]); await item("✂ Remove outside"); await idle();
    const v3 = await vol();
    check("↶ ↶ = the rectangle back; ✂ Remove outside = only its prism left: 150 × 130 × 100", back.shape && back.n === 1 && Math.abs(v3 - A * 100) < A * 100 * 0.005, { back, v3, want: A * 100 });
    await ev(() => { H3PushPull.undo(); }); await p.waitForTimeout(600);
    // ⧖ Loft to: a second shape 100 mm above, a little off to the side (put in the model - the first one drawn with the tool)
    await ev(() => { const st = H3PushPull.state; window.PPGeo.addFace(st.M, window.PPGeo.rectPts([0.06, -0.04, 0.2], [0.14, 0.04, 0.2], [0, 0, 1])); st.V.rebuild(); });
    await p.waitForTimeout(400);
    await rclick([-0.02, 0.01, 0.1]); await item("⧖ Loft to…"); await p.waitForTimeout(200);
    const w1 = await ev(() => ({ wait: !!window.PPFaceMenu.state.wait, msg: document.getElementById("ppMsg").textContent }));
    await ev(() => H3PushPull.state.V.canvas.focus()); await p.keyboard.press("Escape"); await p.waitForTimeout(200);
    const w2 = await ev(() => !!window.PPFaceMenu.state.wait);
    check("⧖ Loft to… waits with a status line (click the face to loft to); Esc cancels", w1.wait && /click the face to loft to/.test(w1.msg) && !w2, { w1, w2 });
    await rclick([-0.02, 0.01, 0.1]); await item("⧖ Loft to…"); await p.waitForTimeout(200);
    await lclick([0.1, 0, 0.2]); await idle();
    const ss = await ev(() => { const s = window.PPSolid.sess(); return s ? { type: s.type, into: s.d.into, faces: s.faces.length } : { msg: document.getElementById("ppMsg").textContent, wait: window.PPFaceMenu.state.wait, f: H3PushPull.state.M.f.filter((F) => !F.grp).length }; });
    await p.screenshot({ path: "/tmp/pp3206c.png" });
    await ev(() => document.getElementById("ppSolidOk").click()); await idle();
    const v4 = await vol(), pm = (100 / 6) * (A + 4 * ((150 + 80) / 2) * ((130 + 80) / 2) + 80 * 80);
    check("… a click on the shape above = the ⧖ Loft panel, Into = Join · b (the gap is outside the box); ✓ OK = the box + the prismatoid (h/6 (A1 + 4 Am + A2)) within 1 %, both shapes used up",
      ss && ss.type === "loft" && /^join:/.test(ss.into) && ss.faces === 2 && Math.abs((v4 - V0) / pm - 1) < 0.01 && !(await ev(() => H3PushPull.state.M.f.some((F) => !F.grp))), { ss, v4, want: V0 + pm });
    await ev(() => { H3PushPull.undo(); }); await p.waitForTimeout(600);
    await rclick([-0.02, 0.01, 0.1]); await item("➰ Sweep to / along…"); await p.waitForTimeout(200);
    await lclick([0.1, 0, 0.2]); await idle();
    const sw = await ev(() => { const s = window.PPSolid.sess(); return s ? { type: s.type, dist: s.d.dist, into: s.d.into } : null; });
    check("➰ Sweep to… + a click on that parallel shape = ⬆ Extrude up to its plane (100 mm), joined", sw && sw.type === "extrude" && Math.abs(+sw.dist - 100) < 1e-6 && /^join:/.test(sw.into), sw);
    await ev(() => document.getElementById("ppSolidCancel").click()); await p.waitForTimeout(300);
    // a loose shape on the ground: the other menu
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    await ev(() => { const st = H3PushPull.state, M = st.M; window.PPGeo.addFace(M, window.PPGeo.rectPts([-0.1, -0.1, 0], [0.1, 0.1, 0], [0, 0, 1])); st.V.rebuild(); st.V.view("top"); st.V.extents(); H3PushPull.tool("select"); });
    await p.waitForTimeout(500);
    await rclick([0, 0, 0]);
    const m2 = await menu();
    check("a loose shape on the ground: ⬆ Extrude / ⧖ Loft to… / ➰ Sweep along… (no Remove)", m2 && m2.items.join("|") === "⬆ Extrude|⧖ Loft to…|➰ Sweep along…", m2);
    await item("⬆ Extrude"); await p.waitForTimeout(500);
    const ex = await ev(() => { const s = window.PPSolid.sess(); return s ? s.type : null; });
    check("… ⬆ Extrude = the Extrude panel for that shape", ex === "extrude", ex);
    await ev(() => document.getElementById("ppSolidCancel").click()); await p.waitForTimeout(300);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  finally { try { await ev(() => { const d = document.getElementById("pushpulldock"); if (d && d.classList.contains("maxed")) document.getElementById("ppMaxBtn").click(); }); await p.waitForTimeout(500); } catch (e) { /* closed */ } }   // leave no maximized Sketcher behind (the saved layout)
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
