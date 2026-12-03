#!/usr/bin/env node
/* bitGen Studio 3.142.0 against the RUNNING app (+ a real browser, OpenCascade in the page): the image editor's 3D bar -
 * a FILLET / CHAMFER size handle on the canvas, a "Two sides" extrude's second arrow, the HOVER highlight of Pick Face /
 * Edge / Vertex. Screenshot /tmp/ie3142.png */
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
/** a box a × b × c with all twelve edges rounded r (spherical corners) */
const roundBox = (a, b, c, r) => (a - 2 * r) * (b - 2 * r) * (c - 2 * r) + 2 * r * ((a - 2 * r) * (b - 2 * r) + (b - 2 * r) * (c - 2 * r) + (a - 2 * r) * (c - 2 * r)) + Math.PI * r * r * (a + b + c - 6 * r) + (4 / 3) * Math.PI * r * r * r;
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  const idle = async () => { await p.waitForTimeout(300); await p.waitForFunction(() => !window.imageEditorInstance.E.body.busy(), null, { timeout: 120000 }); await p.waitForTimeout(400); };
  const setIn = (id, v) => ev(([id, v]) => { const i = document.getElementById(id); i.value = v; i.dispatchEvent(new Event("change")); }, [id, v]);
  const val = (id) => ev((id) => (document.getElementById(id) || {}).value, id);
  const scr = (c) => ev((c) => { const E = window.imageEditorInstance.E, r = E.stage.getBoundingClientRect(); return [r.left + E.S.panX + c[0] * E.S.zoom, r.top + E.S.panY + c[1] * E.S.zoom]; }, c);
  const mesh = () => ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), m = E.body.meshOf(L, E.body.active(L)); return m && { vol: Math.round(m.volume), bb: window.Body3D.meshInfo(m).bbox.map((v) => v.map((x) => Math.round(x * 10) / 10)) }; });
  const undoN = () => ev(() => window.imageEditorInstance.E.S.undo.length);
  /** drag from canvas point a to canvas point c in steps */
  const drag = async (a, c, shot) => {
    const A = await scr(a), C = await scr(c); await p.mouse.move(A[0], A[1]); await p.mouse.down();
    for (let k = 1; k <= 8; k++) { await p.mouse.move(A[0] + ((C[0] - A[0]) * k) / 8, A[1] + ((C[1] - A[1]) * k) / 8); await p.waitForTimeout(25); }
    const mid = await ev(() => window.imageEditorInstance.E.bar3d.dragging()); if (shot) await p.screenshot({ path: shot });
    await p.mouse.up(); await idle(); return mid;
  };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.bar3d && window.imageEditorInstance.E.bar3d.size, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); localStorage.removeItem("h3.ie.bar3d.pick"); localStorage.removeItem("h3.ie.bar3d.into"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      if (window.Body3D.setEngine) window.Body3D.setEngine("occ");
      if (E.smartGuides && E.smartGuides.opt) E.smartGuides.opt.on = false;
      E.openDoc(800, 500, "ie3142.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500); });
      E.structOp("layers", () => { const L = E.makeLayer("Plate", S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { fillOn: true, strokeOn: false }, { kind: "rect", x: 250, y: 200, w: 100, h: 60, fill: "#c04040" }); D.rasterize(L); S.layers.push(L); });
      E.setActive(1); E.setTool("move"); E.refresh();
    });
    await p.waitForTimeout(300);
    await ev(() => document.getElementById("pc3dExtrude").click());
    await p.waitForFunction(() => window.imageEditorInstance.E.S.layers.some((l) => l.smart && l.smart.scene3d), null, { timeout: 120000 }); await idle();
    // ---- the fillet's radius handle
    await ev(() => document.getElementById("pc3dAddFillet").click()); await idle();
    const Z0 = await ev(() => { const Z = window.imageEditorInstance.E.bar3d.size(); return Z && { v: Z.v, k: Z.k, word: Z.word, kind: Z.kind }; }), v4 = (await mesh()).vol;
    check("◜ Fillet on the extruded plate (100 × 60 × 40, r 4, all edges): a Radius handle on a rounded edge (v 4); the volume " + Math.round(roundBox(100, 60, 40, 4)) + " within 0.5 %",
      Z0 && Z0.v === 4 && Z0.k === "radius" && Z0.word === "Radius" && Math.abs(v4 - roundBox(100, 60, 40, 4)) / roundBox(100, 60, 40, 4) < 0.005, { Z0, v4 });
    const u0 = await undoN(), f4 = await ev(() => window.imageEditorInstance.E.bar3d.size().at(4)), f10 = await ev(() => window.imageEditorInstance.E.bar3d.size().at(10));
    const mid = await drag(f4, f10, "/tmp/ie3142.png"), v10 = (await mesh()).vol, r10 = await val("pc3d_radius");
    check("drag the handle away from the edge to where r 10 lies: the radius 10 (shown in the bar), rebuilt once (one undo step); the volume " + Math.round(roundBox(100, 60, 40, 10)) + " within 0.5 %",
      mid === true && r10 === "10" && (await undoN()) === u0 + 1 && Math.abs(v10 - roundBox(100, 60, 40, 10)) / roundBox(100, 60, 40, 10) < 0.005, { mid, r10, v10, undo: await undoN(), u0 });
    const at = (r) => ev((r) => window.imageEditorInstance.E.bar3d.size().at(r), r), fz = await at(10), fz2 = await at(10.2), fz4 = await at(10.4);
    await drag(fz, fz2);                                                    // 10.2 -> 10 (0.5 steps): nothing changes
    const t1 = await scr(fz), t2 = await scr(fz4); await p.mouse.move(t1[0], t1[1]); await p.mouse.down(); await p.keyboard.down("Shift");   // press first, then Shift (Shift + press = add to the selection)
    for (let k = 1; k <= 6; k++) { await p.mouse.move(t1[0] + ((t2[0] - t1[0]) * k) / 6, t1[1] + ((t2[1] - t1[1]) * k) / 6); await p.waitForTimeout(25); }
    await p.mouse.up(); await p.keyboard.up("Shift"); await idle();
    check("0.5 steps (a small drag snaps back to 10 - no change, no undo step); Shift held while moving: 0.1 steps (10.4)", (await val("pc3d_radius")) === "10.4" && (await undoN()) === u0 + 2, { r: await val("pc3d_radius"), undo: await undoN() });
    // ---- a Two sides extrude: the second arrow
    await ev(() => { const s = document.getElementById("pc3dFeat"); s.value = s.options[0].value; s.dispatchEvent(new Event("change")); });
    await setIn("pc3d_dir", "two"); await idle(); await setIn("pc3d_dist2", "20"); await idle();
    const As = await ev(() => window.imageEditorInstance.E.bar3d.arrows().map((A) => ({ d: A.d, k: A.k, word: A.word }))), m20 = await mesh();
    check("Extrude1 set to Two sides (Other side 20): two arrows - Depth 40 and Other side 20; the body z -20 … 40", As.length === 2 && As[0].k === "dist" && As[0].d === 40 && As[1].k === "dist2" && As[1].d === 20 && As[1].word === "Other side" && m20.bb[0][2] === -20 && m20.bb[1][2] === 40, { As, m20 });
    const g2 = await ev(() => { const E = window.imageEditorInstance.E, A = E.bar3d.arrows()[1], z = E.S.zoom, s = (46 * 0.7) / z; const a = [A.a[0] + A.u[0] * A.sg * s, A.a[1] + A.u[1] * A.sg * s]; return [a, [a[0] + A.u[0] * A.per * 10, a[1] + A.u[1] * A.per * 10]]; });
    await drag(g2[0], g2[1]); const m30 = await mesh();
    check("drag the second arrow out by 10: Other side 30 (the bar's field), the body z -30 … 40, Depth still 40", (await val("pc3d_dist2")) === "30" && m30.bb[0][2] === -30 && m30.bb[1][2] === 40 && (await val("pc3d_dist")) === "40", { d2: await val("pc3d_dist2"), m30 });
    // ---- a chamfer's size handle (a second body in the same 3D layer)
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      E.structOp("layers", () => { const L = E.makeLayer("Cube", S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { fillOn: true, strokeOn: false }, { kind: "rect", x: 520, y: 120, w: 60, h: 60, fill: "#40a040" }); D.rasterize(L); S.layers.push(L); });
      E.setActive(S.layers.length - 1); E.setTool("move"); E.refresh();
    });
    await p.waitForTimeout(300); await ev(() => document.getElementById("pc3dChamfer").click()); await idle();
    const C0 = await ev(() => { const E = window.imageEditorInstance.E, Z = E.bar3d.size(); return Z && { v: Z.v, k: Z.k, kind: Z.kind, body: E.body.active(E.layer()).name }; }), c4 = await mesh();
    const a4 = await ev(() => window.imageEditorInstance.E.bar3d.size().at(4)), a8 = await ev(() => window.imageEditorInstance.E.bar3d.size().at(8));
    await drag(a4, a8); const c8 = await mesh();
    check("◺ Chamfer on the Cube shape (a body with a 4 bevel, in the same 3D layer): a Size handle (a diamond); dragged to 8 = Size 8, less volume, the same box",
      C0 && C0.v === 4 && C0.k === "dist" && C0.kind === "chamfer" && C0.body === "Cube" && (await val("pc3d_dist")) === "8" && c8.vol < c4.vol - 1000 && JSON.stringify(c8.bb) === JSON.stringify(c4.bb), { C0, c4, c8, d: await val("pc3d_dist") });
    // ---- hover: Pick Face
    await ev(() => { const s = document.getElementById("pc3dPickMode"); s.value = "face"; s.dispatchEvent(new Event("change")); });
    const top = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), b = E.body.active(L); return E.body.pointOnCanvas(L, window.PCBody.itemXf(b)(30, 30, 40)); });
    const ts = await scr(top); await p.mouse.move(ts[0] - 3, ts[1]); await p.mouse.move(ts[0], ts[1]); await p.waitForTimeout(250);
    const h1 = await ev(() => { const h = window.imageEditorInstance.E.bar3d.hover(); return h && { kind: h.kind, n: h.ref.n }; }), cur1 = await ev(() => window.imageEditorInstance.E.stage.style.cursor);
    const off = await scr([30, 470]); await p.mouse.move(off[0], off[1]); await p.waitForTimeout(250);
    const h2 = await ev(() => window.imageEditorInstance.E.bar3d.hover()), pk0 = await ev(() => window.imageEditorInstance.E.bar3d.state.pick);
    check("Pick: Face - hovering the Cube's top lights up that face (normal +Z, the pointer a hand) before any click; off the body: nothing; nothing picked by hovering",
      h1 && h1.kind === "face" && Math.abs(h1.n[2] - 1) < 1e-3 && cur1 === "pointer" && h2 === null && pk0 === null, { h1, cur1, h2, pk0 });
    await p.mouse.click(ts[0], ts[1]); await p.waitForTimeout(250); await p.mouse.move(ts[0] + 2, ts[1] + 1); await p.waitForTimeout(250);
    const h3 = await ev(() => window.imageEditorInstance.E.bar3d.hover()), pk1 = await ev(() => { const k = window.imageEditorInstance.E.bar3d.state.pick; return k && k.kind; });
    await ev(() => { const s = document.getElementById("pc3dPickMode"); s.value = "edge"; s.dispatchEvent(new Event("change")); });
    const e0 = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), b = E.body.active(L); return E.body.pointOnCanvas(L, window.PCBody.itemXf(b)(30, 0, 0)); });
    const es = await scr(e0); await p.mouse.move(es[0] - 2, es[1]); await p.mouse.move(es[0], es[1]); await p.waitForTimeout(250);
    const h4 = await ev(() => { const h = window.imageEditorInstance.E.bar3d.hover(); return h && h.kind; });
    check("clicked: the face is picked and hovering it shows no second highlight; Pick: Edge - the front bottom edge lights up under the pointer", pk1 === "face" && h3 === null && h4 === "edge", { pk1, h3, h4 });
    await ev(() => { const s = document.getElementById("pc3dPickMode"); s.value = "body"; s.dispatchEvent(new Event("change")); }); await p.mouse.move(es[0] + 1, es[1]); await p.waitForTimeout(250);
    check("Pick: Body - no hover highlight", (await ev(() => window.imageEditorInstance.E.bar3d.hover())) === null);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the run threw - " + (e.stack || e.message)); try { await p.screenshot({ path: "/tmp/ie3142.png" }); } catch (x) { /* fine */ } }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
