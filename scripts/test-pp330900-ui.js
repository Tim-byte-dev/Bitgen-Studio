#!/usr/bin/env node
/* bitGen Studio 3.309.0 against the RUNNING app (+ a real browser, OpenCascade in the page): 🧩 COMPONENTS in the 📏 Sketcher (ppcomps.js) -
 * two ◼ boxes picked ▸ 🗂 Outline ▸ 🧩 Components ▸ ＋ (named "Base") = a component of both, its two bodies under it; ✥ Move 100 mm, 0, 0 =
 * both boxes moved as one (one undo step); a ◜ fillet on one afterwards = rebuilt where it now is (the solid follows the move); ⟳ 90°;
 * 📌 Ground = ✥ refused in words, and the ✥ Move tool pressed on its bodies refuses too; the row's click picks both; ↶ steps back.
 * Screenshot /tmp/pp3309.png */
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
  const answer = async (text) => { await p.waitForSelector(".ppask input", { timeout: 10000 }); await p.fill(".ppask input", text); await p.click(".ppask .r button:last-child"); await p.waitForTimeout(400); };
  const box = (i) => ev((i) => { const M = H3PushPull.state.M, so = M.solids[i], vs = new Set(); M.f.forEach((F) => { if (F.grp === so.gid) F.loops[0].forEach((k) => vs.add(k)); }); const b = window.PPGeo.bbox(M, [...vs]); return { min: b.min.map((x) => +x.toFixed(4)), max: b.max.map((x) => +x.toFixed(4)) }; }, i);
  const row = (key) => ev((key) => { const r = [...document.querySelectorAll("#ppOutline .orow")].find((x) => x.dataset.key === key); return r ? r.textContent : null; }, key);
  const clickIn = (key, act) => ev(([key, act]) => { const r = [...document.querySelectorAll("#ppOutline .orow")].find((x) => x.dataset.key === key); const t = act ? r.querySelector(`[data-act="${act}"]`) : r.querySelector(".olab"); t.click(); }, [key, act]);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPComps && window.PPPrim && window.PPOutline && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => {
      const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock");
      const pd = document.getElementById("promptdock"); if (pd && !pd.classList.contains("dockgone")) toggleDockGone("promptdock", "tP");
      localStorage.setItem("h3.dockmax.off", "1"); localStorage.setItem("pp.outline", "1"); document.getElementById("pushpulldock").scrollIntoView({ block: "start" });
    });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T, null, { timeout: 40000 });
    await ev(() => { if (window.Body3D.setEngine) window.Body3D.setEngine("occ"); document.getElementById("ppMaxBtn").click(); });
    await p.waitForTimeout(3000);
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    await ev(() => window.PPPrim.make("pr_box", { w: 100, d: 100, h: 100 })); await idle();
    await ev(() => window.PPPrim.make("pr_box", { w: 100, d: 100, h: 50 })); await idle();
    await ev(() => { const s = H3PushPull.state, g = new Set(s.M.solids.map((x) => x.gid)); H3PushPull.setSel({ f: s.M.f.filter((F) => g.has(F.grp)).map((F) => F.id) }); window.PPOutline.paint(); }); await p.waitForTimeout(400);
    const sec = await row("sec:comps");
    check("🗂 Outline: a 🧩 Components heading once there are solids, with its ＋", sec != null && /Components/.test(sec) && await ev(() => !![...document.querySelectorAll('#ppOutline .orow')].find((x) => x.dataset.key === "sec:comps").querySelector('[data-act="newcomp"]')), sec);
    const u0 = await ev(() => H3PushPull.state.undo.length);
    await clickIn("sec:comps", "newcomp"); await answer("Base"); await ev(() => window.PPOutline.paint()); await p.waitForTimeout(300);
    const c1 = await ev(() => ({ comps: H3PushPull.state.M.comps, undo: H3PushPull.state.undo.length, kids: [...document.querySelectorAll("#ppOutline .orow")].filter((x) => /^cb:/.test(x.dataset.key)).length }));
    check("＋ with both boxes picked, named 'Base' = one component of the two solids (one undo step), both bodies listed under it",
      c1.comps && c1.comps.length === 1 && c1.comps[0].name === "Base" && c1.comps[0].solids.length === 2 && c1.undo === u0 + 1 && c1.kids === 2, c1);
    const a0 = await box(0), b0 = await box(1);
    await clickIn("comp:1", "cmove"); await answer("100mm, 0, 0"); await p.waitForTimeout(300);
    const a1 = await box(0), b1 = await box(1), u1 = await ev(() => H3PushPull.state.undo.length);
    check("✥ Move 100 mm, 0, 0: BOTH boxes moved 0.1 m along red, one undo step", Math.abs(a1.min[0] - a0.min[0] - 0.1) < 1e-6 && Math.abs(b1.min[0] - b0.min[0] - 0.1) < 1e-6 && a1.min[1] === a0.min[1] && u1 === c1.undo + 1, { a0, a1, b0, b1 });
    const sid = await ev(() => H3PushPull.state.M.solids[0].id);
    await ev((sid) => window.PPSolid.addFeat(sid, { type: "fillet", radius: "5", edges: "vertical" }), sid); await idle();
    const a2 = await box(0);
    check("a ◜ fillet on the moved box afterwards: rebuilt WHERE IT NOW IS (the solid follows the component's move)", Math.abs(a2.min[0] - a1.min[0]) < 1e-4 && Math.abs(a2.max[0] - a1.max[0]) < 1e-4, { a1, a2 });
    await clickIn("comp:1", "cturn"); await answer("90"); await p.waitForTimeout(300);
    const a3 = await box(0), b3 = await box(1);
    check("⟳ 90°: turned round the component's middle (the two boxes swap from a row along red to one along green)", Math.abs((a3.max[1] - a3.min[1]) - 0.1) < 1e-3 && Math.abs(a3.min[0] - b3.min[0]) < 1e-3 && Math.abs(a3.min[1] - b3.min[1]) > 0.1, { a3, b3 });
    await clickIn("comp:1", "ground"); await p.waitForTimeout(300);
    const g1 = await ev(() => ({ ground: H3PushPull.state.M.comps[0].ground, icon: [...document.querySelectorAll("#ppOutline .orow")].find((x) => x.dataset.key === "comp:1").textContent }));
    await clickIn("comp:1", "cmove"); await p.waitForTimeout(300);
    const msg1 = await ev(() => ({ msg: document.getElementById("ppMsg").textContent, ask: !!document.querySelector(".ppask") }));
    check("📌 Ground: the component grounded (📌 on its row); ✥ then refused in words (no question asked)", g1.ground === true && /📌/.test(g1.icon) && /grounded - it stays put/.test(msg1.msg) && !msg1.ask, { g1, msg1 });
    // the ✥ Move tool (classic: M) pressed on its body - refused
    await clickIn("comp:1"); await p.waitForTimeout(300);
    const picked = await ev(() => H3PushPull.state.sel.f.length);
    await ev(() => { const V = H3PushPull.state.V; V.view("top"); V.extents(); H3PushPull.state.T.use("move"); }); await p.waitForTimeout(500);
    const so = await ev(() => { const M = H3PushPull.state.M, s = M.solids[0], vs = new Set(); M.f.forEach((F) => { if (F.grp === s.gid) F.loops[0].forEach((k) => vs.add(k)); }); const b = window.PPGeo.bbox(M, [...vs]); return [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, b.max[2]]; });
    const scr = await ev((w) => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen(w); return [r.left + s[0], r.top + s[1]]; }, so);
    const v0 = await box(0);
    await p.mouse.move(scr[0], scr[1]); await p.mouse.down(); await p.mouse.move(scr[0] + 60, scr[1] + 10, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(400);
    await p.mouse.click(scr[0] + 120, scr[1] + 40); await p.waitForTimeout(400);
    const v1 = await box(0), m2 = await ev(() => document.getElementById("ppMsg").textContent);
    check("…the ✥ Move tool pressed on its bodies refuses too (they stay put, it says why); the row's click picked both bodies", picked >= 12 && JSON.stringify(v0) === JSON.stringify(v1) && /Base is grounded/.test(m2), { picked, v0, v1, m2 });
    await p.screenshot({ path: "/tmp/pp3309.png" });
    const saved = await ev(() => JSON.parse(JSON.stringify(window.PPGeo.toJson(H3PushPull.state.M))).comps);
    check("saved with the model", Array.isArray(saved) && saved[0].name === "Base" && saved[0].ground === true && saved[0].solids.length === 2, saved);
    await ev(() => { H3PushPull.state.T.use("select"); H3PushPull.undo(); }); await p.waitForTimeout(600);
    const g2 = await ev(() => H3PushPull.state.M.comps[0].ground);
    check("↶ takes the 📌 back (free again)", !g2, g2);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
