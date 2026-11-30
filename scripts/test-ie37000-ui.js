#!/usr/bin/env node
/* bitGen Studio 3.70.0 against the RUNNING app (+ a real browser): A 3D PATH FOR TEXT (pcpath3d.js). A text round a circle
 * and a text on a straight path; Properties ▸ 🧊 3D path: ☐ 3D on (the ring squashed into a tilted ellipse, one undo
 * step), Tilt, Turn, Letters stand up, Back: Hide, the shapes (cylinder - letters round the side squeezed; spiral; ball),
 * undo back to flat; the subtext follows the 3D path; a straight text has no section. Screenshot: /tmp/ie37000-ring.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.path3d, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(600, 600, "ring.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 600); });
      const S = E.S, D = E.D, L = E.makeLayer("Ring", S.w, S.h, "text");
      L.text = Object.assign({}, D.TEXT_DEFAULT, { str: "AROUND THE RING • AROUND THE RING • AROUND THE RING • ROUND IT GOES • ", font: "DejaVu Sans", x: 300, y: 300, size: 30, color: "#1040c0", path: { kind: "circle", r: 220, start: 0, side: "top" } });
      D.rasterize(L); E.addLayer(L, "text", false); E.ui.showTab && E.ui.showTab("pcProps"); E.ui.props(); });
    await p.waitForTimeout(250);
    const inkBox = () => ev(() => { const L = window.imageEditorInstance.E.layer(), d = L.canvas.getContext("2d").getImageData(0, 0, 600, 600).data; let x0 = 600, x1 = -1, y0 = 600, y1 = -1, n = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 10) { const k = (i - 3) / 4, x = k % 600, y = (k - x) / 600; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return { w: x1 - x0 + 1, h: y1 - y0 + 1, n }; });
    const st = () => ev(() => { const E = window.imageEditorInstance.E, L = E.layer(); return { d3: L.text.path.d3 ? JSON.parse(JSON.stringify(L.text.path.d3)) : null, undo: E.S.undo.length }; });
    const sec = await ev(() => { const d = document.getElementById("pp3dPath"); return d ? { open: d.open, ids: [...d.querySelectorAll("[id]")].map((e) => e.id) } : null; });
    check("Properties ▸ 🧊 3D path for a text on a path (folded while off): 3D, Shape, Turn, Tilt, Lens, Back, Fade", sec && !sec.open && ["pp3On", "pp3S", "pp3T", "pp3I", "pp3L", "pp3B", "pp3F"].every((id) => sec.ids.includes(id)), sec);
    const b0 = await inkBox(), s0 = await st();
    await ev(() => { const c = document.getElementById("pp3On"); c.checked = true; c.dispatchEvent(new Event("change")); }); await p.waitForTimeout(200);
    const b1 = await inkBox(), s1 = await st();
    check("☐ 3D on: the ring tilted 60° - squashed into an ellipse (height < 70 % of the flat one), one undo step", s1.d3 && s1.d3.on && s1.undo === s0.undo + 1 && b1.h < b0.h * 0.7 && Math.abs(b1.w - b0.w) < b0.w * 0.25, { b0, b1, s1 });
    const setv = (id, v) => ev(([id, v]) => { const e = document.getElementById(id); if (e.type === "checkbox") e.checked = !!v; else e.value = String(v); e.dispatchEvent(new Event("change")); }, [id, v]);
    await setv("pp3I", 80); await p.waitForTimeout(150);
    const b2 = await inkBox();
    check("Tilt 80°: flatter still", b2.h < b1.h * 0.8, { b1, b2 });
    await setv("pp3U", true); await p.waitForTimeout(150);
    const b3 = await inkBox(), s3 = await st();
    check("Letters stand up: the ring is a band of upright letters (taller than the lying ring at 80°)", s3.d3.stand === true && b3.h > b2.h * 1.1, { b2, b3 });
    await setv("pp3B", "hide"); await p.waitForTimeout(150);
    const b4 = await inkBox();
    check("Back: Hide - the far side's letters gone (less ink)", b4.n < b3.n * 0.8, { b3: b3.n, b4: b4.n });
    await p.screenshot({ path: "/tmp/ie37000-ring.png" });
    // a subtext on the ring follows the same 3D path
    await ev(() => { const E = window.imageEditorInstance.E; E.subtext.set(E.layer(), { str: "SUBTEXT TOO" }); }); await p.waitForTimeout(150);
    const sub = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), q = window.PCSubText.subText(L.text); return !!(q && q.path.d3 && q.path.d3.on && window.PCText.pathPlaces(q, L.canvas.getContext("2d")).d3); });
    check("the subtext follows the 3D path", sub);
    // undo all the way back to flat
    const target = s0.undo;
    for (let i = 0; i < 10 && (await st()).undo > target; i++) { await ev(() => window.imageEditorInstance.E.undo()); await p.waitForTimeout(80); }
    const b5 = await inkBox(), s5 = await st();
    check("undo back: the flat ring again", (!s5.d3 || !s5.d3.on) && Math.abs(b5.h - b0.h) <= 2, { b0, b5 });

    /* a straight text: the shapes */
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S, D = E.D, L = E.makeLayer("Line", S.w, S.h, "text");
      L.text = Object.assign({}, D.TEXT_DEFAULT, { str: "WRAPPED ROUND A CYLINDER", font: "DejaVu Sans", x: 50, y: 300, size: 40, color: "#c03010", align: "left", path: { kind: "curve", pts: [[0, 0], [500, 0]], offset: 0 } });
      D.rasterize(L); E.addLayer(L, "text", false); E.ui.props(); });
    await p.waitForTimeout(200);
    const l0 = await inkBox();
    await ev(() => { const E = window.imageEditorInstance.E; E.path3d.set(E.layer(), { on: true, shape: "cylinder", wrap: 60, tilt: 0, turn: 0, back: "hide", fade: 0 }); }); await p.waitForTimeout(150);
    const l1 = await inkBox();
    check("Round a cylinder: the line of letters narrower (round the side), the back's letters hidden", l1.w < l0.w * 0.8 && l1.n < l0.n, { l0, l1 });
    await ev(() => { const E = window.imageEditorInstance.E; E.path3d.set(E.layer(), { shape: "helix", radius: 120, height: 260, tilt: 15, back: "show" }); }); await p.waitForTimeout(150);
    const l2 = await inkBox();
    check("A spiral: the letters climb (much taller than the straight line)", l2.h > 200, l2);
    await ev(() => { const E = window.imageEditorInstance.E; E.path3d.set(E.layer(), { shape: "sphere", wrap: 40, tilt: 0 }); }); await p.waitForTimeout(150);
    const l3 = await inkBox();
    check("Round a ball: drawn (narrower than flat)", l3.n > 500 && l3.w < l0.w, l3);
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S, D = E.D, L = E.makeLayer("Plain", S.w, S.h, "text"); L.text = Object.assign({}, D.TEXT_DEFAULT, { str: "plain", x: 20, y: 560, size: 20 }); D.rasterize(L); E.addLayer(L, "text", false); E.ui.props(); });
    check("a straight text (no path): no 3D path section", await ev(() => !document.getElementById("pp3dPath")));
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
