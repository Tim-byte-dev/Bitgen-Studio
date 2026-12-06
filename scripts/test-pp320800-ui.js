#!/usr/bin/env node
/* bitGen Studio 3.208.0 against the RUNNING app: ╱ LINE ON A NODE in the Sketcher (Tim: "with pen tool or line tool in image editor
 * and sketcher double click on a node deletes it, click on the node selects it, click and drag moves it"). A 200 × 200 mm square
 * drawn on the ground; ╱ Line: press-drag its corner = the corner moves (the face follows, stays flat, one undo step); a click on a
 * corner = picked (sel.p) and the line starts there; a double-click on a corner = deleted (a triangle left). Screenshot /tmp/pp3208.png */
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
    await ev(() => { const st = H3PushPull.state; window.PPGeo.addFace(st.M, [[0, 0, 0], [0.2, 0, 0], [0.2, 0.2, 0], [0, 0.2, 0]]); st.V.rebuild(); st.V.view("top"); st.V.extents(); H3PushPull.tool("line"); });
    await p.waitForTimeout(600);
    const scr = (w) => ev((w) => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen(w); return [r.left + s[0], r.top + s[1]]; }, w);
    const face = () => ev(() => { const M = H3PushPull.state.M, F = M.f.find((F) => !F.grp); return F ? F.loops[0].map((i) => M.v[i].map((x) => Math.round(x * 1000))) : null; });
    const U = () => ev(() => H3PushPull.state.undo.length);
    const u0 = await U();
    const a = await scr([0.2, 0.2, 0]), b2 = await scr([0.3, 0.25, 0]);
    await p.mouse.move(a[0], a[1], { steps: 3 }); await p.mouse.down(); await p.mouse.move((a[0] + b2[0]) / 2, (a[1] + b2[1]) / 2, { steps: 4 }); await p.mouse.move(b2[0], b2[1], { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(400);
    const f1 = await face(), u1 = await U();
    check("╱ Line: press-drag a corner of the square = it moves to 300,250 (the face follows, still flat on the ground), one undo step",
      f1 && f1.length === 4 && f1.some((q) => Math.abs(q[0] - 300) <= 2 && Math.abs(q[1] - 250) <= 2) && f1.every((q) => q[2] === 0) && u1 === u0 + 1, { f1, u0, u1 });
    const c = await scr([0, 0, 0]); await p.mouse.move(c[0], c[1], { steps: 3 }); await p.mouse.click(c[0], c[1]); await p.waitForTimeout(400);
    const s2 = await ev(() => ({ p: (H3PushPull.state.sel.p || []).map((i) => H3PushPull.state.M.v[i].map((x) => Math.round(x * 1000))), msg: document.getElementById("ppMsg").textContent }));
    await p.screenshot({ path: "/tmp/pp3208.png" });
    check("a click on a corner = it is picked (sel.p) and the line starts there", s2.p.length === 1 && s2.p[0].join() === "0,0,0" && /node picked/.test(s2.msg), s2);
    await ev(() => H3PushPull.state.V.canvas.focus()); await p.keyboard.press("Escape"); await p.waitForTimeout(200);
    await ev(() => H3PushPull.tool("line")); await p.waitForTimeout(200);
    const d = await scr([0.2, 0, 0]); await p.mouse.move(d[0], d[1], { steps: 3 }); await p.mouse.dblclick(d[0], d[1]); await p.waitForTimeout(500);
    const f3 = await face();
    check("a double-click on a corner = deleted - a triangle left (0,0 / 300,250 / 0,200)", f3 && f3.length === 3 && !f3.some((q) => q[0] === 200 && q[1] === 0), f3);
    await ev(() => H3PushPull.undo()); await p.waitForTimeout(300);
    check("↶ = the corner back", ((await face()) || []).length === 4);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  finally { try { await ev(() => { const d = document.getElementById("pushpulldock"); if (d && d.classList.contains("maxed")) document.getElementById("ppMaxBtn").click(); }); await p.waitForTimeout(500); } catch (e) { /* closed */ } }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
