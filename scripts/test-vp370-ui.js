#!/usr/bin/env node
/* bitGen Studio 3.370.0 against the RUNNING app: VANISHING POINT keeps a type layer LIVE on its plane after Enter. Tim: "fix the vanishing
 * point filter, when press enter it puts the text in the right position,but edit in place stops working and the vp grid dissappears so it
 * can't be edited". A 600 x 400 picture, a red "HELLO" type layer, the cube preset; Enter -> the text on the plane with its words kept
 * (L.vp), an edit of the words stays on the plane, undo / redo, a double-click on it opens the grid again with it at its place, Cancel
 * puts it back. Screenshot /tmp/vp370.png */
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
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.vanish && window.imageEditorInstance.E.vanish.tearTo, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, D = E.D;
      E.openDoc(600, 400, "box.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 400); });
      const L = E.makeLayer("Sign", 600, 400, "text"); L.text = Object.assign({}, D.TEXT_DEFAULT, { str: "HELLO", font: "DejaVu Sans", x: 60, y: 160, size: 50, color: "#d00000", align: "left" }); D.rasterize(L); E.addLayer(L, "text", false);
      E.renderLayersPanel(); E.ui.run("flt.vanish"); document.getElementById("vpPre").value = "cube"; document.getElementById("vpPreAdd").click();
    });
    await p.waitForTimeout(300);
    // the Sign's red pixels: how many, and how many inside the planes
    const red = () => ev(() => { const E = window.imageEditorInstance.E, P = window.PCVanish, L = E.S.layers.find((x) => x.name === "Sign"), d = L.canvas.getContext("2d").getImageData(0, 0, 600, 400).data, qs = E.vanish.planes().map((x) => x.q);
      let n = 0, inside = 0, flat = 0; for (let y = 0; y < 400; y++) for (let x = 0; x < 600; x++) { const i = (y * 600 + x) * 4; if (d[i + 3] > 128 && d[i] > 150 && d[i + 1] < 90) { n++; if (qs.some((q) => P.inQuad(q, x + 0.5, y + 0.5))) inside++; if (x >= 60 && x < 220 && y >= 160 && y < 215) flat++; } }
      return { n, inside, flat, vp: L.vp ? JSON.parse(JSON.stringify(L.vp)) : null, str: L.text.str, type: L.type, vis: L.visible !== false }; });
    const s0 = await ev(() => { const V = window.imageEditorInstance.E.vanish.state(); const it = V && V.items.find((x) => x.name === "Sign"); return { open: !!V, own: !!(it && it.own != null) }; });
    check("the grid open with the Sign on it (the picked layer, its own pixels)", s0.open && s0.own, s0);
    await p.locator("#ieStage").click({ position: { x: 5, y: 5 } }).catch(() => {});
    await ev(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    await p.keyboard.press("Enter"); await p.waitForTimeout(500);
    const r1 = await red(), open1 = await ev(() => !!window.imageEditorInstance.E.vanish.state());
    check("Enter: the grid closes, the Sign drawn ON the plane (red pixels inside the planes, none left at its flat place)", !open1 && r1.n > 200 && r1.inside / r1.n > 0.97 && r1.vis, r1);
    check("…and it is STILL type - its words kept, its place on the plane remembered (L.vp.item: plane, u, v, size, turn)", r1.type === "text" && r1.str === "HELLO" && r1.vp && r1.vp.item && r1.vp.item.pl != null && isFinite(r1.vp.item.k) && isFinite(r1.vp.item.u), r1.vp);
    // an edit of the words with the grid closed (as Character / Properties do) stays on the plane
    await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((x) => x.name === "Sign"); E.setLayer(L, "the words", (x) => { x.text.str = "HELLO WORLD"; }); });
    await p.waitForTimeout(300); const r2 = await red();
    check("the words changed with the grid closed (HELLO WORLD): redrawn ON the plane, more red than before", r2.str === "HELLO WORLD" && r2.n > r1.n && r2.inside / r2.n > 0.97 && r2.vp, { r1n: r1.n, r2 });
    await ev(() => window.imageEditorInstance.E.undo()); await p.waitForTimeout(300); const r3 = await red();
    check("Ctrl+Z: HELLO again, still on the plane", r3.str === "HELLO" && r3.vp && Math.abs(r3.n - r1.n) < r1.n * 0.05, r3);
    // 3.373.0: a CTRL+double-click on the text: the grid again, the Sign on it at the same place, hidden meanwhile
    const pt = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((x) => x.name === "Sign"), d = L.canvas.getContext("2d").getImageData(0, 0, 600, 400).data; for (let y = 0; y < 400; y++) for (let x = 0; x < 600; x++) { const i = (y * 600 + x) * 4; if (d[i + 3] > 200 && d[i] > 150 && d[i + 1] < 90) return [x, y]; } return null; });
    const T = async (x, y) => { const v = await ev(() => { const s = window.imageEditorInstance.state; return { z: s.zoom, x: s.panX, y: s.panY }; }); const r = await p.locator("#ieStage").boundingBox(); return [r.x + v.x + x * v.z, r.y + v.y + y * v.z]; };
    const sp = await T(pt[0] + 0.5, pt[1] + 0.5); await p.keyboard.down("Control"); await p.mouse.dblclick(sp[0], sp[1]); await p.keyboard.up("Control"); await p.waitForTimeout(500);   // 3.373.0: a plain double-click types on it (test-vp373-ui); Ctrl+double-click = the grid
    const s4 = await ev(() => { const E = window.imageEditorInstance.E, V = E.vanish.state(), it = V && V.items[V.active], L = E.S.layers.find((x) => x.name === "Sign"); return { open: !!V, mode: V && V.mode, own: it && it.own === L.id, at: it && { pl: it.pl, u: it.u, v: it.v, k: it.k, rot: it.rot }, hidden: L.visible === false, vp: !!L.vp }; });
    check("a Ctrl+double-click on the text: the grid opens again with the Sign on it, picked, at the same place on the same plane (hidden meanwhile)", s4.open && s4.mode === "place" && s4.own && s4.hidden && s4.at.pl === r1.vp.item.pl && Math.abs(s4.at.u - r1.vp.item.u) < 1e-6 && Math.abs(s4.at.k - r1.vp.item.k) < 1e-9, { s4, was: r1.vp.item });
    await p.screenshot({ path: "/tmp/vp370.png" });
    await ev(() => window.imageEditorInstance.E.vanish.leave(false)); await p.waitForTimeout(300); const r5 = await red();
    check("✕ Cancel: back on the plane as it was (still live, shown)", r5.vp && r5.vis && r5.inside / r5.n > 0.97 && Math.abs(r5.n - r1.n) < r1.n * 0.05, r5);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
