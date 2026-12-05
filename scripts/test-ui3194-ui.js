#!/usr/bin/env node
/* bitGen Studio — 3.194.0 in a REAL browser: the Sketcher's ⚙ view settings (background theme / one colour / gradient, the grid,
 * the X / Y / Z colours, the Blender look), the navigation gizmo (a click on Z = the top view) and a screenshot (SHOT=path).
 * Tim (verbatim): "check sketcher for bugs and add a settings button, for background color/gradient, grid color and color for
 * each axis. make the ui look more like blender". Against the running app (H3_URL, default :8311). No Playwright = SKIP. */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("SKIP: playwright is not installed here - the 3.194 browser test did not run"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, cond, got) => { if (cond) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };

(async () => {
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1700, height: 1050 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await ev(() => localStorage.removeItem("h3.ppview.look"));
    await p.reload({ waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPViewLook && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => {
      const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock");
      const pd = document.getElementById("promptdock"); if (pd && !pd.classList.contains("dockgone")) toggleDockGone("promptdock", "tP");
      localStorage.setItem("h3.dockmax.off", "1"); document.getElementById("pushpulldock").scrollIntoView({ block: "start" });
    });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T && document.getElementById("ppLookBtn") && document.getElementById("ppGizmo"), null, { timeout: 40000 });
    await ev(() => document.getElementById("ppMaxBtn").click());
    await p.waitForTimeout(1500);
    const a = await ev(() => { const V = H3PushPull.state.V; return { blend: document.getElementById("pushpulldock").classList.contains("ppblend"), grad: !!V.gradTex && V.scene.background === V.gradTex,
      ax: PPView.AX.map((x) => x.color), lineX: "#" + V.axes.children[0].material.color.getHexString() }; });
    check("by default: the Blender look, a gradient behind the model, Blender's axis colours (the lines and the tips)", a.blend && a.grad && a.ax.join() === "#ff3352,#8bdc00,#2890ff" && a.lineX === "#ff3352", a);
    await p.click("#ppLookBtn");
    await p.waitForSelector("#ppLookPanel");
    await ev(() => { const s = document.getElementById("ppLookBg"); s.value = "color"; s.dispatchEvent(new Event("change")); const c = document.getElementById("ppLookColor"); c.value = "#203040"; c.dispatchEvent(new Event("input")); });
    await p.waitForTimeout(300);
    const b1 = await ev(() => { const V = H3PushPull.state.V, c = V.R.getClearColor(new V.T.Color()); return { bg: V.scene.background, clear: "#" + c.getHexString(), store: JSON.parse(localStorage.getItem("h3.ppview.look")).bg }; });
    check("One colour: no gradient, the view cleared to it, kept", b1.bg === null && b1.clear === "#203040" && b1.store === "color", b1);
    await ev(() => { const g = document.getElementById("ppLookGrid"); g.value = "#ff00ff"; g.dispatchEvent(new Event("input")); const x = document.getElementById("ppLookAx2"); x.value = "#00ffff"; x.dispatchEvent(new Event("input")); });
    await p.waitForTimeout(300);
    const b2 = await ev(() => { const V = H3PushPull.state.V, at = V.grid.geometry.getAttribute("color"), k = new V.T.Color(at.getX(0), at.getY(0), at.getZ(0)); return { grid: "#" + k.getHexString(), z: "#" + V.axes.children[4].material.color.getHexString(), tip: PPView.AX[2].color }; });
    check("the grid and the Z axis take their colours (the lines + the inference tip)", b2.grid === "#ff00ff" && b2.z === "#00ffff" && b2.tip === "#00ffff", b2);
    await ev(() => { const s = document.getElementById("ppLookBg"); s.value = "gradient"; s.dispatchEvent(new Event("change")); });
    await p.waitForTimeout(300);
    check("Gradient again: the scene's background", await ev(() => { const V = H3PushPull.state.V; return !!V.gradTex && V.scene.background === V.gradTex; }));
    await ev(() => document.querySelector('#ppLookPanel [data-pre="bitgen"]').click());
    await p.waitForTimeout(300);
    const c1 = await ev(() => ({ blend: document.getElementById("pushpulldock").classList.contains("ppblend"), bg: H3PushPull.state.V.scene.background, ax: PPView.AX[0].color }));
    check("the bitGen preset: the theme's look back, no gradient, the old red", !c1.blend && c1.bg === null && c1.ax === "#e0302c", c1);
    await ev(() => document.querySelector('#ppLookPanel [data-pre="blender"]').click());
    await ev(() => PPViewLook.close());
    // the gizmo: a click on the Z ball = the top view
    await p.waitForTimeout(400);
    const z = await ev(() => { const c = document.getElementById("ppGizmo"), pt = (c._pts || []).find((x) => x.k === "z"), r = c.getBoundingClientRect(); return pt ? { x: r.left + pt.x * r.width / c.width, y: r.top + pt.y * r.height / c.height } : null; });
    if (z) await p.mouse.click(z.x, z.y);
    await p.waitForTimeout(500);
    const top = await ev(() => { const V = H3PushPull.state.V, c = V.cam(), d = c.getWorldDirection(new V.T.Vector3()); return d.z; });
    check("the gizmo: a click on Z looks straight down (the top view)", z && top < -0.99, { z, top });
    if (process.env.SHOT) { await ev(() => H3PushPull.state.V.view("iso")); await p.waitForTimeout(800); await p.screenshot({ path: process.env.SHOT }); }
    check("no page errors", errs.length === 0, errs);
  } catch (e) {
    check("the browser run finished", false, String(e && e.stack || e).slice(0, 900));
  } finally {
    try { await ev(() => { localStorage.removeItem("h3.ppview.look"); const d = document.getElementById("pushpulldock"); if (d && d.classList.contains("maxed")) document.getElementById("ppMaxBtn").click(); }); await p.waitForTimeout(500); } catch (e) { /* closed */ }   // leave no maximized Sketcher behind (the saved layout)
    await b.close();
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
