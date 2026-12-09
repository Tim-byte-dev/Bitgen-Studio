#!/usr/bin/env node
/* bitGen Studio 3.270.0 in a REAL browser: 🪧 the sign backlight (L5 of claude/PROPOSAL-LIGHTS-TOOL.md, pclights.js) - the F9 group's
 * Sign backlight tool, a click on a layer = that layer backlit (the background refused), Halo (the wall round it lit, the face dark),
 * the top bar (Mode, Stand-off, 🎨 colour), right-click ▸ Lightbox / Edge-lit, it FOLLOWS its layer when the Move tool moves it, undo,
 * Delete. Screenshot /tmp/ie3270.png */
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
    // a grey wall and a SIGN layer: four "letters" (mid grey, so a glowing face can show) with see-through round them
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(800, 500, "ie3270.png", (g) => { g.fillStyle = "#606060"; g.fillRect(0, 0, 800, 500); });
      const L = E.makeLayer("SIGN", 800, 500), g = L.canvas.getContext("2d"); g.fillStyle = "#a0a0a0"; for (let k = 0; k < 4; k++) g.fillRect(250 + k * 70, 200, 50, 80);
      E.addLayer(L, "SIGN"); E.setActive(0); if (E.fitView) E.fitView(); });
    await p.waitForTimeout(400);
    const scr = (q) => ev((q) => { const s = window.imageEditorInstance.state, r = document.getElementById("ieStage").getBoundingClientRect(); return [r.left + s.panX + q[0] * s.zoom, r.top + s.panY + q[1] * s.zoom]; }, q);
    const lum = `(c, x, y) => { const d = c.getContext("2d").getImageData(x - 1, y - 1, 3, 3).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return Math.round(s / 27); }`;
    const rgbAt = `(c, x, y) => Array.from(c.getContext("2d").getImageData(x, y, 1, 1).data.slice(0, 3))`;
    const col = await ev(() => { const btn = document.querySelector('#kxTools .ietool[data-group="f9"]'); return btn ? btn.dataset.tools.split(",") : null; });
    check("the 💡 F9 group ends with the 🪧 Sign backlight tool", !!col && col[col.length - 1] === "light_sign", col);
    await ev(() => window.imageEditorInstance.E.setTool("light_sign")); await p.waitForTimeout(300);
    const hint = await ev(() => (document.getElementById("kxOpts") || {}).textContent || "");
    check("the top bar asks for a sign to click", /click a sign/.test(hint), hint.slice(0, 120));
    // the background fills the picture: refused
    await p.mouse.click(...(await scr([100, 100]))); await p.waitForTimeout(400);
    const r0 = await ev(() => { const s = window.imageEditorInstance.E.lights.state(); return { n: s ? s.lights.length : -1, said: (document.getElementById("ieStatus") || document.body).textContent }; });
    check("a click on the background (it fills the picture) makes no sign light", r0.n === 0, r0.n);
    const before = await ev((a) => { const E = window.imageEditorInstance.E, lu = eval(a[0]), f = E.flatten(); return { below: lu(f, 275, 290), face: lu(f, 275, 240), far: lu(f, 100, 450) }; }, [lum]);
    // a click on a letter: the SIGN layer is backlit (Halo)
    await p.mouse.click(...(await scr([275, 240]))); await p.waitForTimeout(800);
    await ev(() => { const el = document.querySelector('#kxOpts [data-lt="signRefl"]'); if (el) { el.value = "0"; el.dispatchEvent(new Event("change")); } }); await p.waitForTimeout(300);   // 3.286.0: a new sign mirrors itself under it (Reflect 30) - these legs are about its halo
    const h1 = await ev((a) => { const E = window.imageEditorInstance.E, lu = eval(a[0]), s = E.lights.state(), q = s.lights[s.sel], f = E.flatten(), sign = E.S.layers.find((x) => x.name === "SIGN");
      return { n: s.lights.length, type: q && q.type, mode: q && q.mode, layer: q && String(q.layer) === String(sign.id), order: E.S.layers.map((x) => x.name), below: lu(f, 275, 290), between: lu(f, 310, 240), face: lu(f, 275, 240), far: lu(f, 100, 450),
        bar: { mode: !!document.querySelector('#kxOpts [data-lt="mode"]'), so: !!document.querySelector('#kxOpts [data-lt="standoff"]'), color: !!document.querySelector('#kxOpts [data-lt="color"]') } }; }, [lum]);
    check("a click on a letter: ONE sign light on the SIGN layer (Halo), on a 💡 Lighting layer under it", h1.n === 1 && h1.type === "sign" && h1.mode === "halo" && h1.layer && h1.order.join() === "Background,💡 Lighting,SIGN", h1);
    check("Halo: the wall under the letters and between them lit, the letters' faces darker (backlit), the far wall only dimmed", h1.below > h1.far + 25 && h1.between > h1.far + 25 && h1.face < before.face - 25 && Math.abs(h1.far - before.far) < 30, { before, h1 });
    check("the top bar: Mode, Stand-off, 🎨 colour", h1.bar.mode && h1.bar.so && h1.bar.color, h1.bar);
    // the marker sits in the middle of the sign
    const mk = await ev(() => { const E = window.imageEditorInstance.E, h = E.lights.hitAt(380, 240); return h; });
    check("its marker is in the middle of the SIGN layer (a hit there)", !!mk && mk.k === "light" && mk.i === 0, mk);
    // Stand-off up: a wider halo
    const so = await ev((a) => { const E = window.imageEditorInstance.E, lu = eval(a[0]); const el = document.querySelector('#kxOpts [data-lt="standoff"]'), f0 = E.flatten(), w0 = lu(f0, 275, 310); el.value = 100; el.dispatchEvent(new Event("change")); const f1 = E.flatten(); return { w0, w1: lu(f1, 275, 310), v: E.lights.state().lights[0].standoff }; }, [lum]);
    check("Stand-off 100: the halo reaches further down the wall", so.v === 100 && so.w1 > so.w0 + 5, so);
    // 🎨 a red sign: a red halo
    const red = await ev((a) => { const E = window.imageEditorInstance.E, rg = eval(a[0]); const el = document.querySelector('#kxOpts [data-lt="color"]'); el.value = "#ff2020"; el.dispatchEvent(new Event("change")); const f = E.flatten(); return { c: rg(f, 275, 290), color: E.lights.state().lights[0].color, k: !!document.querySelector('#kxOpts [data-lt="colorK"]') }; }, [rgbAt]);
    check("🎨 its own colour (red): the halo is red, a K button to go back", red.color === "#ff2020" && red.c[0] > red.c[2] + 30 && red.k, red);
    // right-click its marker: the modes
    await p.mouse.click(...(await scr([380, 240])), { button: "right" }); await p.waitForTimeout(300);
    const menu = await ev(() => [...document.querySelectorAll(".pcltmenu .mi")].map((x) => x.textContent));
    check("right-click the sign's marker: Halo / Lightbox / Edge-lit / Delete (Halo ticked)", menu.length === 4 && /✓ Halo/.test(menu[0]) && /Lightbox/.test(menu[1]) && /Edge-lit/.test(menu[2]) && /Delete/.test(menu[3]), menu);
    await ev(() => [...document.querySelectorAll(".pcltmenu .mi")].find((x) => /Lightbox/.test(x.textContent)).click()); await p.waitForTimeout(500);
    const lb = await ev((a) => { const E = window.imageEditorInstance.E, lu = eval(a[0]), f = E.flatten(); return { mode: E.lights.state().lights[0].mode, face: lu(f, 275, 240), bloom: lu(f, 275, 284) }; }, [lum]);
    check("▸ Lightbox: the letters' faces glow (brighter than they were), a bloom just past them", lb.mode === "lightbox" && lb.face > before.face + 15 && lb.bloom > before.far + 20, { before, lb });
    await p.mouse.click(...(await scr([380, 240])), { button: "right" }); await p.waitForTimeout(300);
    await ev(() => [...document.querySelectorAll(".pcltmenu .mi")].find((x) => /Edge-lit/.test(x.textContent)).click()); await p.waitForTimeout(500);
    const ne = await ev((a) => { const E = window.imageEditorInstance.E, lu = eval(a[0]), f = E.flatten(); return { mode: E.lights.state().lights[0].mode, edge: lu(f, 252, 240), mid: lu(f, 275, 240), tube: !!document.querySelector('#kxOpts [data-lt="tube"]'), so: !!document.querySelector('#kxOpts [data-lt="standoff"]') }; }, [lum]);
    check("▸ Edge-lit / neon: the outline brighter than the middle of the letter; the top bar swaps Stand-off for Tube", ne.mode === "neon" && ne.edge > ne.mid + 20 && ne.tube && !ne.so, ne);
    // back to Halo (the top bar's Mode), then the Move tool moves the SIGN layer: its light follows
    await ev(() => { const s = document.querySelector('#kxOpts [data-lt="mode"]'); s.value = "halo"; s.dispatchEvent(new Event("change")); }); await p.waitForTimeout(300);
    await ev(() => { document.querySelector('#kxOpts [data-lt="colorK"]').click(); const el = document.querySelector('#kxOpts [data-lt="standoff"]'); el.value = 30; el.dispatchEvent(new Event("change")); }); await p.waitForTimeout(300);
    const kc = await ev(() => { const q = window.imageEditorInstance.E.lights.state().lights[0]; return { color: q.color, so: q.standoff, mode: q.mode }; });
    check("the top bar's Mode back to Halo, K = the Kelvin colour again, Stand-off 30", kc.mode === "halo" && kc.color === undefined && kc.so === 30, kc);
    await ev(() => { const E = window.imageEditorInstance.E; E.lights.done(); E.setTool("move"); E.S.autoSelect = false; E.setActive(E.S.layers.findIndex((x) => x.name === "SIGN")); });
    const m0 = await ev((a) => { const E = window.imageEditorInstance.E, lu = eval(a[0]), f = E.flatten(); return { old: lu(f, 275, 290), next: lu(f, 275, 440), far: lu(f, 100, 450) }; }, [lum]);
    const [ax, ay] = await scr([275, 240]); await p.mouse.move(ax, ay); await p.mouse.down(); await p.mouse.move(ax, ay + 150 * (await ev(() => window.imageEditorInstance.state.zoom)), { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(700);
    const m1 = await ev((a) => { const E = window.imageEditorInstance.E, lu = eval(a[0]), f = E.flatten(); return { old: lu(f, 275, 290), next: lu(f, 275, 440), letter: lu(f, 275, 390) }; }, [lum]);
    check("the Move tool moves the SIGN down 150 px: its halo goes with it (lit under its new place, the old place back to the plain wall)", m1.next > m0.next + 20 && m1.old < m0.old - 20, { m0, m1 });
    await ev(() => { const E = window.imageEditorInstance.E; E.setTool("light_sign"); }); await p.waitForTimeout(400);
    const mk2 = await ev(() => { const E = window.imageEditorInstance.E; return { at: E.lights.hitAt(380, 390), old: E.lights.hitAt(380, 240) }; });
    check("…its marker moved with it", !!mk2.at && mk2.at.k === "light" && !mk2.old, mk2);
    await p.screenshot({ path: "/tmp/ie3270.png" });
    await ev(() => window.imageEditorInstance.E.undo()); await p.waitForTimeout(500);
    const u = await ev((a) => { const E = window.imageEditorInstance.E, lu = eval(a[0]), f = E.flatten(); return { old: lu(f, 275, 290), next: lu(f, 275, 440) }; }, [lum]);
    check("Ctrl+Z: the SIGN back up - and its halo with it", Math.abs(u.old - m0.old) < 6 && Math.abs(u.next - m0.next) < 6, { m0, u });
    // a second click on the same sign picks its light (no second light); Delete takes it off
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((x) => x.name === "Background")); E.setTool("light_sign"); });
    await p.mouse.click(...(await scr([345, 260]))); await p.waitForTimeout(400);
    const n2 = await ev(() => window.imageEditorInstance.E.lights.state().lights.length);
    check("a click on the same sign again picks its light (still one)", n2 === 1, n2);
    await ev(() => document.querySelector('#kxOpts [data-lt="del"]').click()); await p.waitForTimeout(500);
    const d = await ev((a) => { const E = window.imageEditorInstance.E, lu = eval(a[0]), f = E.flatten(); return { n: E.lights.state().lights.length, face: lu(f, 275, 240) }; }, [lum]);
    check("🗑: the sign light gone - the letters' faces as before (only the light layer's dim)", d.n === 0 && d.face > h1.face + 15, { d, h1 });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
