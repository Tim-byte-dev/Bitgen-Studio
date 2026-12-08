#!/usr/bin/env node
/* bitGen Studio 3.251.0 in a REAL browser: 💡 the lights tool (pclights.js) - the F9 group, the sun by its marker, a downlight placed and
 * aimed, the top bar, right-click Glow / Fixture / Invisible, Apply = a "💡 Lighting" layer that keeps its lights, Image ▸ ✨ Relight opens it.
 * Screenshot /tmp/ie3251.png */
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
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.lights, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(640, 400, "ie3251.png", (g) => { g.fillStyle = "#8a8a8a"; g.fillRect(0, 0, 640, 400); g.fillStyle = "#b0b0b0"; g.beginPath(); g.arc(320, 230, 110, 0, Math.PI * 2); g.fill(); }); if (E.fitView) E.fitView(); });
    await p.waitForTimeout(400);
    const scr = (q) => ev((q) => { const s = window.imageEditorInstance.state, r = document.getElementById("ieStage").getBoundingClientRect(); return [r.left + s.panX + q[0] * s.zoom, r.top + s.panY + q[1] * s.zoom]; }, q);
    const col = await ev(() => { const btn = document.querySelector('#kxTools .ietool[data-group="f9"]'); return btn ? { tools: btn.dataset.tools.split(","), title: btn.title } : null; });
    check("the tool column: 💡 F9 with Sun, Streetlight, Lamp post, Stadium, Hanging, Downlight, Wall, Tube, Bulb", !!col && col.tools.length === 9 && col.tools[0] === "light_sun" && /F9/.test(col.title), col);
    // the sun: a click puts its marker - left of the middle = from the left, near the top = high
    await ev(() => window.imageEditorInstance.E.setTool("light_sun")); await p.waitForTimeout(300);
    const [sx, sy] = await scr([140, 40]); await p.mouse.click(sx, sy); await p.waitForTimeout(600);
    const s1 = await ev(() => { const s = window.imageEditorInstance.E.lights.state(); return s && s.sun ? { h: s.sun.height, z: s.sun.horizon, bar: !!document.querySelector('#kxOpts [data-lt="time"]') } : null; });
    check("☀ Sun: a click top-left = the sun high and from the left; the top bar has Height / Horizon / Time / by time", !!s1 && s1.h > 50 && s1.z < -20 && s1.bar, s1);
    await ev(() => { const i = document.querySelector('#kxOpts [data-lt="byTime"]'); i.checked = true; i.dispatchEvent(new Event("change")); const t = document.querySelector('#kxOpts [data-lt="time"]'); t.value = "7"; t.dispatchEvent(new Event("change")); });
    const s2 = await ev(() => { const L = window.PCLights, s = window.imageEditorInstance.E.lights.state().sun, q = L.sunState(s); return { el: q.el, k: q.kelvin, byTime: s.byTime }; });
    check("…by time, 7 am: low and warm", s2.byTime && s2.el < 25 && s2.k < 3500, s2);
    // a downlight: click, then drag its round aim handle to the right
    await ev(() => window.imageEditorInstance.E.setTool("light_down")); await p.waitForTimeout(300);
    const [dx, dy] = await scr([450, 120]); await p.mouse.click(dx, dy); await p.waitForTimeout(400);
    const aim = await ev(() => { const E = window.imageEditorInstance.E, s = E.lights.state(), L = s.lights[s.sel]; return { xy: E.lights.aimXY(L), type: L.type, kind: L.kind, k: L.kelvin }; });
    const [ax, ay] = await scr(aim.xy); await p.mouse.move(ax, ay); await p.mouse.down(); await p.mouse.move(ax + 60, ay - 50, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(500);
    const d1 = await ev(() => { const s = window.imageEditorInstance.E.lights.state(), L = s.lights[s.sel]; return { aim: L.aim, n: s.lights.length, cone: !!document.querySelector('#kxOpts [data-lt="cone"]'), lm: (document.querySelector('#kxOpts [data-lt="lumens"]') || {}).value }; });
    check("Downlight: placed (a spot, 3000 K), its aim handle dragged up-right = aimed that way; the top bar: K, lm, Cone", aim.type === "spot" && aim.kind === "down" && aim.k === 3000 && d1.aim[0] > 0.3 && d1.aim[1] < 0.5 && d1.n === 1 && d1.cone && d1.lm === "700", { aim, d1 });
    // right-click it: how it shows
    await p.mouse.click(dx, dy, { button: "right" }); await p.waitForTimeout(200);
    const menu = await ev(() => [...document.querySelectorAll(".pcltmenu .mi")].map((x) => x.textContent));
    await ev(() => [...document.querySelectorAll(".pcltmenu .mi")].find((x) => /Invisible/.test(x.textContent)).click()); await p.waitForTimeout(200);
    const shown = await ev(() => { const s = window.imageEditorInstance.E.lights.state(); return s.lights[0].show; });
    check("right-click the light: Glow / Draw the fixture / Invisible / Delete - Invisible picked", menu.length === 4 && /Glow/.test(menu[0]) && /fixture/.test(menu[1]) && shown === "invisible", { menu, shown });
    // 3.252.0: move it in 3D with its gizmo (Z = height toward you, X = across only), then Draw the fixture
    const g0 = await ev(() => { const E = window.imageEditorInstance.E, s = E.lights.state(), L = s.lights[s.sel], z = 40 / E.S.zoom, G = window.PCLights.gizmo(L.x * E.S.w, L.y * E.S.h, z); return { G, x: L.x, y: L.y, h: L.height }; });
    const [zx, zy] = await scr(g0.G.z); await p.mouse.move(zx, zy); await p.mouse.down(); await p.mouse.move(zx - 30, zy + 30, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(300);
    const g1 = await ev(() => { const s = window.imageEditorInstance.E.lights.state(), L = s.lights[s.sel]; return { x: L.x, y: L.y, h: L.height }; });
    const g0b = await ev(() => { const E = window.imageEditorInstance.E, s = E.lights.state(), L = s.lights[s.sel]; return window.PCLights.gizmo(L.x * E.S.w, L.y * E.S.h, 40 / E.S.zoom); });
    const [gx, gy] = await scr(g0b.x); await p.mouse.move(gx, gy); await p.mouse.down(); await p.mouse.move(gx + 50, gy + 40, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(300);
    const g2 = await ev(() => { const s = window.imageEditorInstance.E.lights.state(), L = s.lights[s.sel]; return { x: L.x, y: L.y, h: L.height, zbar: (document.querySelector('#kxOpts [data-lt="height"]') || {}).value }; });
    check("the 3D gizmo: its blue Z arrow dragged toward you = higher (nearer), X / Y kept; its red X arrow = across only", g1.h > g0.h + 5 && Math.abs(g1.x - g0.x) < 1e-9 && Math.abs(g1.y - g0.y) < 1e-9 && g2.x > g1.x + 0.03 && Math.abs(g2.y - g1.y) < 1e-9 && g2.h === g1.h, { g0, g1, g2 });
    await p.mouse.click(...(await scr([g2.x * 640, g2.y * 400])), { button: "right" }); await p.waitForTimeout(200);
    await ev(() => [...document.querySelectorAll(".pcltmenu .mi")].find((x) => /fixture/.test(x.textContent)).click()); await p.waitForTimeout(700);
    const fx = await ev(() => { const s = window.imageEditorInstance.E.lights.state(), pv = s.preview, g = pv.getContext("2d"), L = s.lights[s.sel]; const d = g.getImageData(Math.round(L.x * pv.width) - 20, Math.round(L.y * pv.height) - 20, 40, 40).data; let dark = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 120 && Math.abs(d[i] - d[i + 1]) < 20 && d[i + 2] >= d[i]) dark++; return { show: L.show, dark }; });
    check("right-click ▸ Draw the fixture: the downlight's housing is drawn (dark pixels round it in the preview)", fx.show === "fixture" && fx.dark > 15, fx);
    await p.screenshot({ path: "/tmp/ie3251.png" });
    // Apply (Enter) = a 💡 Lighting layer that keeps its lights; picking it with a light tool brings them back
    const before = await ev(() => window.imageEditorInstance.E.S.layers.length);
    await ev(() => document.getElementById("ieStage").focus()); await p.keyboard.press("Enter"); await p.waitForTimeout(800);
    const a1 = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(); return { n: E.S.layers.length, name: L.name, lights: L.lighting && L.lighting.lights.length, sun: !!(L.lighting && L.lighting.sun), st: !!E.lights.state() }; });
    check("Enter = Apply: a \"💡 Lighting\" layer on top that keeps its light and the sun", a1.n === before + 1 && a1.name === "💡 Lighting" && a1.lights === 1 && a1.sun && !a1.st, a1);
    await ev(() => { const E = window.imageEditorInstance.E; E.setTool("move"); E.setTool("light_bulb"); }); await p.waitForTimeout(500);
    const back = await ev(() => { const s = window.imageEditorInstance.E.lights.state(); return s ? { n: s.lights.length, own: !!s.own, sun: !!s.sun } : null; });
    check("…the 💡 Lighting layer picked + a light tool: its lights and sun come back to change", !!back && back.n === 1 && back.own && back.sun, back);
    await ev(() => window.imageEditorInstance.E.lights.discard());
    await ev(() => { const E = window.imageEditorInstance.E; E.setTool("move"); E.ui.run("image.relight"); }); await p.waitForTimeout(300);
    check("Image ▸ ✨ Relight opens the 💡 tool (the Bulb)", (await ev(() => window.imageEditorInstance.E.S.tool)) === "light_bulb");
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
