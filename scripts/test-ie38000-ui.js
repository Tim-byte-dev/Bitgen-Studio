#!/usr/bin/env node
/* bitGen Studio 3.80.0 against the RUNNING app (+ a real browser): Vanishing Point ⬚ Marquee. A wall in perspective made
 * with four real clicks; ⬚ Marquee - a real drag draws a rectangle round a red square ON the wall; a real drag moves it
 * along the wall (smaller further away) and fills where it was; Alt+drag leaves a copy; Ctrl+drag fills an empty
 * rectangle from where you drag; Heal On redoes the last one blended with the wall; Ctrl+Z takes a drag back; Esc
 * deselects; ✔ Apply = a new layer with it. Screenshot: /tmp/vp380.png */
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
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.vanish && window.imageEditorInstance.E.vanish.mqRun, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E;
      E.openDoc(600, 400, "wall.png", (g) => { g.fillStyle = "#e8e8e8"; g.fillRect(0, 0, 600, 400); g.fillStyle = "#585858"; g.fillRect(0, 255, 600, 145); g.fillStyle = "#d00000"; g.fillRect(100, 180, 40, 40); });
      E.renderLayersPanel(); E.ui.run("flt.vanish");
    });
    await p.waitForTimeout(200);
    const T = async (x, y) => { const v = await ev(() => { const s = window.imageEditorInstance.state; return { z: s.zoom, x: s.panX, y: s.panY }; }); const r = await p.locator("#ieStage").boundingBox(); return [r.x + v.x + x * v.z, r.y + v.y + y * v.z]; };
    const click = async (x, y) => { const a = await T(x, y); await p.mouse.click(a[0], a[1]); await p.waitForTimeout(60); };
    const drag = async (x0, y0, x1, y1, key) => {
      const a = await T(x0, y0), c = await T(x1, y1);
      if (key) await p.keyboard.down(key);
      await p.mouse.move(a[0], a[1]); await p.mouse.down(); await p.mouse.move(c[0], c[1], { steps: 10 }); await p.mouse.up();
      if (key) await p.keyboard.up(key);
      await p.waitForFunction(() => !window.imageEditorInstance.E.vanish.state().busy, null, { timeout: 60000 }); await p.waitForTimeout(120);
    };
    for (const [x, y] of [[40, 60], [560, 110], [560, 290], [40, 340]]) await click(x, y);       // the wall (smaller to the right)
    check("a wall in perspective made with four real clicks", await ev(() => window.imageEditorInstance.E.vanish.planes().length === 1));
    await p.locator('[data-vpm="marquee"]').click(); await p.waitForTimeout(100);
    const bar = await ev(() => ["vpFeather", "vpMqOp", "vpHeal", "vpDesel"].map((id) => !!document.getElementById(id)));
    check("⬚ Marquee on the bar: Feather, Opacity, Heal, Deselect", bar.every(Boolean), bar);
    await drag(94, 172, 146, 228);
    const s1 = await ev(() => { const V = window.imageEditorInstance.E.vanish.state(); return V.mq && { w: V.mq.r.w, h: V.mq.r.h }; });
    check("a real drag draws the marquee ON the wall (a rectangle in its plane)", s1 && s1.w > 30 && s1.h > 40, s1);
    // the red square's centre on the plane, and where a 300-plane-px move to the right puts it
    const geo = await ev(() => { const E = window.imageEditorInstance.E, P = window.PCVanish, pl = P.planeOf(E.vanish.planes()[0].q), c = P.toPlane(pl, 120, 200), to = P.toPic(pl, c[0] + 300, c[1]); return { c, to }; });
    const red = (x, y) => ev(([x, y]) => { const R = window.imageEditorInstance.E.vanish.render(), d = R.getContext("2d").getImageData(Math.round(x), Math.round(y), 1, 1).data, F = window.imageEditorInstance.E.flatten().getContext("2d").getImageData(Math.round(x), Math.round(y), 1, 1).data; const px = d[3] > 0 ? d : F; return px[0] > 150 && px[1] < 90; }, [x, y]);
    const to = await T(geo.to[0], geo.to[1]);
    const a0 = await T(120, 200); await p.mouse.move(a0[0], a0[1]); await p.mouse.down();
    // drag along the wall: 300 plane px to the right (the pointer read on the plane)
    await p.mouse.move(to[0], to[1], { steps: 14 }); await p.mouse.up();
    await p.waitForFunction(() => !window.imageEditorInstance.E.vanish.state().busy, null, { timeout: 60000 }); await p.waitForTimeout(150);
    const s2 = await ev(() => { const E = window.imageEditorInstance.E, P = window.PCVanish, V = E.vanish.state(), pl = P.planeOf(E.vanish.planes()[0].q), q = P.rectOutline(E.vanish.pieces(V.mq.pl), V.mq.r, 2); const xs = q.map((c) => c[0]), ys = q.map((c) => c[1]); return { pw: Math.max(...xs) - Math.min(...xs), ph: Math.max(...ys) - Math.min(...ys) }; });
    check("a real drag MOVES the square along the wall: red where it went, smaller there (perspective)", await red(geo.to[0], geo.to[1]) && s2.ph < 52, { s2, to: geo.to });
    check("...and where it was is filled from round it (no red left)", !(await red(120, 200)));
    const pos2 = await ev(() => { const E = window.imageEditorInstance.E, P = window.PCVanish, pl = P.planeOf(E.vanish.planes()[0].q), V = E.vanish.state(); const c = [V.mq.r.u + V.mq.r.w / 2, V.mq.r.v + V.mq.r.h / 2]; return { at: P.toPic(pl, c[0], c[1]), back: P.toPic(pl, c[0] - 150, c[1]) }; });
    await drag(pos2.at[0], pos2.at[1], pos2.back[0], pos2.back[1], "Alt");
    check("Alt+drag leaves a COPY: red at both places", await red(pos2.at[0], pos2.at[1]) && await red(pos2.back[0], pos2.back[1]), pos2);
    const h0 = await ev(() => window.imageEditorInstance.E.vanish.state().hist.length);
    // an empty rectangle low on the wall, Ctrl+drag from it to the copy = filled from there
    const emp = await ev(() => { const E = window.imageEditorInstance.E, P = window.PCVanish, pl = P.planeOf(E.vanish.planes()[0].q), V = E.vanish.state(), r = V.mq.r; return { a: P.toPic(pl, r.u, r.v + 72), b: P.toPic(pl, r.u + r.w, r.v + r.h + 72), c: P.toPic(pl, r.u + r.w / 2, r.v + r.h / 2 + 72), src: P.toPic(pl, r.u + r.w / 2, r.v + r.h / 2) }; });
    await drag(emp.a[0], emp.a[1], emp.b[0], emp.b[1]);
    check("...the empty rectangle is on the dark part of the wall", await ev(([x, y]) => window.imageEditorInstance.E.flatten().getContext("2d").getImageData(Math.round(x), Math.round(y), 1, 1).data[0] < 120, [emp.c[0], emp.c[1]]));
    check("...before: the empty rectangle has no red", !(await red(emp.c[0], emp.c[1])));
    await drag(emp.c[0], emp.c[1], emp.src[0], emp.src[1], "Control");
    check("Ctrl+drag FILLS the selection from where you drag (the copy's red)", await red(emp.c[0], emp.c[1]));
    await ev(() => { const s = document.getElementById("vpHeal"); s.value = "on"; s.onchange(); });
    await p.waitForFunction(() => !window.imageEditorInstance.E.vanish.state().busy, null, { timeout: 60000 }); await p.waitForTimeout(150);
    const healed = await ev(([x, y]) => Array.from(window.imageEditorInstance.E.vanish.render().getContext("2d").getImageData(Math.round(x), Math.round(y), 1, 1).data), [emp.c[0], emp.c[1]]);
    check("Heal On redoes it blended with the light where it landed (the dark part of the wall): darker than the copy's red", healed[0] < 170 && healed[0] > healed[1], healed);
    await p.locator("#ieStage").focus(); await p.keyboard.press("Control+z"); await p.waitForTimeout(150);
    check("Ctrl+Z takes the fill back (one step a drag)", !(await red(emp.c[0], emp.c[1])) && await ev(() => window.imageEditorInstance.E.vanish.state().hist.length) === h0);
    await p.screenshot({ path: "/tmp/vp380.png" });
    await p.keyboard.press("Escape"); await p.waitForTimeout(100);
    check("Esc deselects (Vanishing Point stays open)", await ev(() => { const V = window.imageEditorInstance.E.vanish.state(); return !!V && V.mq === null; }));
    await p.locator("#vpOk").click(); await p.waitForTimeout(300);
    const s9 = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.name === "Vanishing Point"); return { L: !!L, open: !!E.vanish.state() }; });
    check("✔ Apply = a new layer with the moved and copied squares", s9.L && !s9.open, s9);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
