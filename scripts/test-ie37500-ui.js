#!/usr/bin/env node
/* bitGen Studio 3.75.0 against the RUNNING app (+ a real browser): a text put on a Pen path keeps the path's own 3 nodes
 * (Bézier); Angle / Twist sliders (live, one undo step); the subtext's Align (Start / Middle / End of the text, Absolute =
 * a Position slider) - lined up with the main text and following it; 🧊 Orbit: a real double-click on the path adds a node. */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.onPath && window.imageEditorInstance.E.path3d, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    const r0 = await ev(() => {
      const E = window.imageEditorInstance.E; E.openDoc(800, 500, "arch.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500); });
      const S = E.S, D = E.D;
      S.paths = [{ id: 901, name: "Arch", path: { subs: [{ closed: false, op: "add", pts: [
        { x: 100, y: 380, ix: 100, iy: 380, ox: 100, oy: 200, smooth: true }, { x: 400, y: 150, ix: 230, iy: 150, ox: 570, oy: 150, smooth: true }, { x: 700, y: 380, ix: 700, iy: 200, ox: 700, oy: 380 }] }] } }];
      const L = E.makeLayer("Arch text", S.w, S.h, "text");
      L.text = Object.assign({}, D.TEXT_DEFAULT, { str: "OVER THE TOP", font: "DejaVu Sans", x: 100, y: 380, size: 36, color: "#000000", align: "left" });
      D.rasterize(L); E.addLayer(L, "text", false);
      const ref = { k: "saved", id: 901 }, c = { ref, name: "Path: Arch", polys: E.repeat.polysOf(E.repeat.pathOf(ref)) };
      E.onPath.attach(L, c, 400, 150, "text");
      E.ui.showTab && E.ui.showTab("pcProps"); E.ui.props();
      const t = L.text;
      return { pts: t.path.pts, bez: t.path.bez && t.path.bez.length, hint: (document.getElementById("ppOnPath") || {}).textContent || "" };
    });
    check("↝ Add Text to Path on a 3-anchor Bézier: the text keeps exactly the path's 3 nodes and their handles", r0.pts.length === 3 && r0.bez === 3 && JSON.stringify(r0.pts[1]) === JSON.stringify([300, -230]) && /3 nodes from the path/.test(r0.hint), r0);
    const dev = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), poly = window.PCText.polyOf(L.text), ref = window.PCPath.flatten(E.S.paths[0].path.subs[0], 0.2); let worst = 0; for (const q of poly) { let b = Infinity; for (let i = 1; i < ref.length; i++) { const a = ref[i - 1], c = ref[i], dx = c[0] - a[0], dy = c[1] - a[1], L2 = dx * dx + dy * dy, u = L2 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L2)) : 0; b = Math.min(b, Math.hypot(q[0] - a[0] - dx * u, q[1] - a[1] - dy * u)); } worst = Math.max(worst, b); } return worst; });
    check("...the text's path IS the Pen path (every point of it within 1 px of the Bézier)", dev < 1, dev);
    const st = () => ev(() => { const E = window.imageEditorInstance.E, L = E.layer(); return { path: JSON.parse(JSON.stringify(Object.assign({}, L.text.path, { rel: undefined }))), sub: L.text.sub ? JSON.parse(JSON.stringify(L.text.sub)) : null, undo: E.S.undo.length }; });
    const slide = (id, v) => ev(([id, v]) => { const e = document.getElementById(id); e.value = String(v); e.dispatchEvent(new Event("input")); }, [id, v]);
    const let_go = (id) => ev((id) => document.getElementById(id).dispatchEvent(new Event("change")), id);
    const s0 = await st();
    await slide("ppOpAn", 20); await slide("ppOpAn", 45); const mid = await st(); await let_go("ppOpAn"); await p.waitForTimeout(120);
    const s1 = await st(), lab = await ev(() => document.getElementById("ppOpAnV").textContent);
    check("Angle slider: live while dragged (45° before letting go), one undo step when let go, its value shown", mid.path.angle === 45 && s1.path.angle === 45 && s1.undo === s0.undo + 1 && lab === "45°", { mid: mid.path.angle, s1: s1.path.angle, u: [s0.undo, s1.undo], lab });
    await slide("ppOpTw", 90); await let_go("ppOpTw"); await p.waitForTimeout(120);
    const s2 = await st();
    check("Twist slider: 90° kept, one more undo step", s2.path.twist === 90 && s2.undo === s1.undo + 1, s2.path);
    await ev(() => { const E = window.imageEditorInstance.E; E.subtext.set(E.layer(), { str: "AND UNDER IT", size: 24 }); E.ui.props(); const d = document.getElementById("ppSub"); if (d) d.open = true; });
    await p.waitForTimeout(150);
    const ui = await ev(() => ({ opts: Array.from(document.querySelectorAll("#ppSubL option")).map((o) => o.value), val: document.getElementById("ppSubL").value, pos: !!document.getElementById("ppSubA"), an: !!document.getElementById("ppSubAn"), tw: !!document.getElementById("ppSubTw") }));
    check("Subtext ▸ Align: Start / Middle / End of the text + Absolute; a new subtext under the middle of the text (no Position slider); its own Angle / Twist sliders", ui.opts.join() === "left,center,right,abs" && ui.val === "center" && !ui.pos && ui.an && ui.tw, ui);
    const subMid = () => ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), T = window.PCText, q = window.PCSubText.subText(L.text), g = L.canvas.getContext("2d"); const pp = T.pathPlaces(q, g), mp = T.pathPlaces(L.text, g); const avg = (a) => a.reduce((s, p) => s + p.x, 0) / a.length; return { sub: avg(pp.places.filter((p) => p.on)), main: avg(mp.places.filter((p) => p.on)) }; });
    const m0 = await subMid();
    await ev(() => { const e = document.getElementById("ppOpA"); e.value = "35"; e.dispatchEvent(new Event("change")); }); await p.waitForTimeout(150);
    const m1 = await subMid();
    check("Middle: the subtext's middle sits under the main text's middle - and follows when the main text moves along (Start 35 %)", Math.abs(m0.sub - m0.main) < 25 && m1.main - m0.main > 80 && Math.abs(m1.sub - m1.main) < 25, { m0, m1 });
    await ev(() => { const e = document.getElementById("ppSubL"); e.value = "abs"; e.dispatchEvent(new Event("change")); }); await p.waitForTimeout(150);
    const hasPos = await ev(() => { const e = document.getElementById("ppSubA"); return e && e.type; });
    await slide("ppSubA", 70); await let_go("ppSubA"); await p.waitForTimeout(150);
    const s3 = await st(), m2 = await subMid();
    check("Absolute: a Position slider (range) - at 70 % the subtext leaves the main text and sits far along the arch", hasPos === "range" && s3.sub.align === "abs" && s3.sub.start === 70 && m2.sub > m1.main + 120, { hasPos, sub: s3.sub, m2 });
    await ev(() => { const E = window.imageEditorInstance.E; E.path3d.set(E.layer(), { on: true, shape: "tilt", tilt: 0, turn: 0, lens: 0, fade: 0 }); E.ui.run("path3d.orbit"); });
    await p.waitForTimeout(200);
    const h0 = await ev(() => window.imageEditorInstance.E.path3d.handles(window.imageEditorInstance.E.layer()).length);
    const tgt = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), T = window.PCText, abs = L.text.path.pts.map((q) => [L.text.x + q[0], L.text.y + q[1]]); const s = T.bezSamples(abs, L.text.path.bez, false).filter((q) => q[2] === 1 && q[3] > 0.45 && q[3] < 0.55)[0]; return [s[0], s[1]]; });
    const scr = await ev(([x, y]) => { const s = window.imageEditorInstance.state, r = document.getElementById("ieStage").getBoundingClientRect(); return [r.left + s.panX + x * s.zoom, r.top + s.panY + y * s.zoom]; }, tgt);
    const u0 = (await st()).undo;
    await p.mouse.dblclick(scr[0], scr[1]); await p.waitForTimeout(250);
    const s4 = await st(), h1 = await ev(() => window.imageEditorInstance.E.path3d.handles(window.imageEditorInstance.E.layer()).length);
    check("🧊 Orbit: 3 handles (the path's nodes); a real double-click on the second segment adds a node there (4 handles, one undo step, the shape kept)", h0 === 3 && h1 === 4 && s4.path.pts.length === 4 && s4.path.bez.length === 4 && s4.undo === u0 + 1 && Math.hypot(s4.path.pts[2][0] + 100 - tgt[0], s4.path.pts[2][1] + 380 - tgt[1]) < 3, { h0, h1, pts: s4.path.pts, tgt, u: [u0, s4.undo] });
    await p.screenshot({ path: "/tmp/ie37500.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
