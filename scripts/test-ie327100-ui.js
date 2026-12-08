#!/usr/bin/env node
/* bitGen Studio 3.271.0 in a REAL browser: 💡 Tim's room notes (pclights.js) - 📐 the light plane (a ceiling grid, its corners), downlights
 * put ON it (further away = shorter drop, a flat fixture), the white dot = the TARGET (dragged: the light goes there, its cone drawn),
 * 📷 WB + Bounce on a new light layer, a click on the light layer in Layers opens the light tools, right-click ▸ On the light plane.
 * Screenshot /tmp/ie3271.png */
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
    // a room: ceiling (light), back wall, wooden floor
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(800, 500, "ie3271.png", (g) => { g.fillStyle = "#b8b4ae"; g.fillRect(0, 0, 800, 160); g.fillStyle = "#9a948c"; g.fillRect(0, 160, 800, 200); g.fillStyle = "#8a5a32"; g.fillRect(0, 360, 800, 140); }); if (E.fitView) E.fitView(); });
    await p.waitForTimeout(400);
    const scr = (q) => ev((q) => { const s = window.imageEditorInstance.state, r = document.getElementById("ieStage").getBoundingClientRect(); return [r.left + s.panX + q[0] * s.zoom, r.top + s.panY + q[1] * s.zoom]; }, q);
    const lum = `(c, x, y) => { const d = c.getContext("2d").getImageData(x - 1, y - 1, 3, 3).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return Math.round(s / 27); }`;
    await ev(() => window.imageEditorInstance.E.setTool("light_down")); await p.waitForTimeout(300);
    await ev(() => document.querySelector('#kxOpts [data-lt="plane"]').click()); await p.waitForTimeout(300);
    const p0 = await ev(() => { const s = window.imageEditorInstance.E.lights.state(); return { plane: s.plane, wb: (document.querySelector('#kxOpts [data-lt="wb"]') || {}).value, bo: (document.querySelector('#kxOpts [data-lt="bounce"]') || {}).value, btn: document.querySelector('#kxOpts [data-lt="plane"]').textContent }; });
    check("📐 Plane: a light plane (four corners, shown); the button now hides it; a new light layer's 📷 WB 4000 + Bounce 40", !!p0.plane && p0.plane.pts.length === 4 && p0.plane.show && /Hide plane/.test(p0.btn) && p0.wb === "4000" && p0.bo === "40", p0);
    await ev(() => { for (const k of ["diffuse", "reflect"]) { const el = document.querySelector('#kxOpts [data-lt="' + k + '"]'); el.value = 0; el.dispatchEvent(new Event("change")); } });   // 3.272.0: these legs measure aim / flat fixtures without the room's fill
    await p.mouse.click(...(await scr([400, 30]))); await p.waitForTimeout(500);
    await p.mouse.click(...(await scr([400, 130]))); await p.waitForTimeout(500);
    const l2 = await ev(() => { const s = window.imageEditorInstance.E.lights.state(); return s.lights.map((q) => ({ pu: q.pu, pv: q.pv, x: q.x, y: q.y, tx: q.tx, ty: q.ty, drop: q.ty - q.y })); });
    check("two downlights clicked on the ceiling: both ON the plane (pu / pv), each with a target straight below it; the far one's drop shorter (perspective)", l2.length === 2 && l2.every((q) => q.pu != null && q.tx != null && Math.abs(q.tx - q.x) < 1e-6 && q.drop > 0) && l2[1].pv > l2[0].pv && l2[1].drop < l2[0].drop * 0.7, l2);
    // drag the first light's white dot (its target) to the floor on the right
    await ev(() => { const s = window.imageEditorInstance.E.lights.state(); s.sel = 0; window.imageEditorInstance.E.renderOptions(); const sh = document.querySelector('#kxOpts [data-lt="shadows"]'); sh.checked = false; sh.dispatchEvent(new Event("change")); });   // flat test colours: their guessed depth would shade the floor
    const t0 = await ev(() => { const E = window.imageEditorInstance.E, s = E.lights.state(); return E.lights.aimXY(s.lights[0]); });
    const [ax, ay] = await scr(t0); await p.mouse.move(ax, ay); await p.mouse.down(); const [bx, by] = await scr([620, 440]); await p.mouse.move(bx, by, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(700);
    const t1 = await ev((a) => { const E = window.imageEditorInstance.E, lu = eval(a[0]), s = E.lights.state(), q = s.lights[0], f = E.flatten(); return { tx: q.tx, ty: q.ty, aim: q.aim, right: lu(f, 620, 440), left: lu(f, 180, 440) }; }, [lum]);
    check("the white dot dragged to the floor on the right = its target there (aim follows); the floor there lit more than on the left", Math.abs(t1.tx - 0.775) < 0.02 && Math.abs(t1.ty - 0.88) < 0.02 && t1.aim[0] > 0.3 && t1.right > t1.left + 8, t1);
    // drag the second light further away along the plane
    const q1 = await ev(() => { const s = window.imageEditorInstance.E.lights.state(); return [s.lights[1].x * 800, s.lights[1].y * 500]; });
    await p.mouse.move(...(await scr(q1))); await p.mouse.down(); await p.mouse.move(...(await scr([q1[0] + 60, q1[1] + 25])), { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(500);
    const m1 = await ev(() => { const s = window.imageEditorInstance.E.lights.state(), q = s.lights[1], pl = s.plane, P = window.PCLights, J = P.planeJ(P.planeOf(pl), q.pu, q.pv); return { pv: q.pv, x: q.x, y: q.y, jx: J.x, jy: J.y, drop: q.ty - q.y }; });
    check("a light on the plane dragged further away: its pv grows, it stays ON the plane, its target comes along (a shorter drop)", m1.pv > l2[1].pv && Math.abs(m1.x - m1.jx) < 1e-6 && Math.abs(m1.y - m1.jy) < 1e-6 && m1.drop < l2[1].drop && m1.drop > 0, { m1, before: l2[1] });
    // a corner of the plane dragged: its lights follow
    const c0 = await ev(() => window.imageEditorInstance.E.lights.state().plane.pts[0].slice());
    await p.mouse.move(...(await scr([c0[0] * 800, c0[1] * 500]))); await p.mouse.down(); await p.mouse.move(...(await scr([c0[0] * 800 + 80, c0[1] * 500])), { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(500);
    const c1 = await ev(() => { const s = window.imageEditorInstance.E.lights.state(); return { pt: s.plane.pts[0], pu: s.lights[0].pu, x: s.lights[0].x }; });
    check("a plane corner dragged right: the plane changes, its lights keep their place ON it (pu the same, x moved)", c1.pt[0] > c0[0] + 0.05 && Math.abs(c1.pu - l2[0].pu) < 1e-9 && c1.x > l2[0].x + 0.01, { c0, c1, l0: l2[0] });
    // flat: the first light's fixture is a flat disc on the ceiling
    await p.mouse.click(...(await scr([l2[0].x * 800 + (c1.x - l2[0].x) * 800, l2[0].y * 500])), { button: "right" }); await p.waitForTimeout(300);
    const menu = await ev(() => [...document.querySelectorAll(".pcltmenu .mi")].map((x) => x.textContent));
    check("right-click a light: ✓ 📐 On the light plane first", /✓ 📐 On the light plane/.test(menu[0] || ""), menu);
    await ev(() => [...document.querySelectorAll(".pcltmenu .mi")].find((x) => /fixture/.test(x.textContent)).click()); await p.waitForTimeout(600);
    const fx = await ev(() => { const E = window.imageEditorInstance.E, q = E.lights.state().lights[0], f = E.flatten().getContext("2d"), X = Math.round(q.x * 800), Y = Math.round(q.y * 500), px = (x, y) => Array.from(f.getImageData(x, y, 1, 1).data.slice(0, 3)); return { show: q.show, side: px(X + 11, Y), below: px(X, Y + 12), X, Y }; });
    check("Draw the fixture on the plane: a FLAT trim ring - wide across (its pale rim beside it), thin up / down (none 12 px below)", fx.show === "fixture" && fx.side[0] > 185 && fx.side[2] > 185 && Math.abs(fx.below[0] - 0xc9) > 12, fx);
    // a click on the light layer in Layers opens the light tools (the last used) with its grid
    await ev(() => { const E = window.imageEditorInstance.E; E.lights.done(); E.setTool("move"); });
    await ev(() => { const rows = [...document.querySelectorAll(".kxlayer[data-i]")], E = window.imageEditorInstance.E, i = E.S.layers.findIndex((x) => x.adj && x.adj.kind === "lights"); rows.find((r) => +r.dataset.i === i).click(); }); await p.waitForTimeout(500);
    const rc = await ev(() => { const E = window.imageEditorInstance.E, s = E.lights.state(); return { tool: E.S.tool, n: s && s.lights.length, plane: !!(s && s.plane && s.plane.show !== false), saved: !!E.layer().adj.params.plane }; });
    check("Layers ▸ a click on 💡 Lighting: the light tools open on it (Downlight, the last used), its plane grid shown, its lights editable", rc.tool === "light_down" && rc.n === 2 && rc.plane && rc.saved, rc);
    await p.screenshot({ path: "/tmp/ie3271.png" });
    await ev(() => window.imageEditorInstance.E.undo()); await p.waitForTimeout(400);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
