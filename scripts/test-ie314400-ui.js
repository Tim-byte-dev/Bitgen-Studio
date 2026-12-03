#!/usr/bin/env node
/* bitGen Studio 3.144.0 against the RUNNING app (+ a real browser, OpenCascade in the page): the image editor's 3D bar -
 * REALTIME handle drags (the body built live under the pointer, one undo step at the end), an extruded EDGE moved ANY way
 * by its ring (Blender's grab: in the view's plane, X / Y / Z = one axis, Esc = put back), G / E keys, a VERTEX extruded
 * with E and moved, the bar's X / Y / Z fields. Tim: "drag faces and edges with the arrow in realtime to show exactly where
 * it is, when user extrudes an edge allow the user to move the edge in all directions, extrapolate to fit, when user moves
 * a vertex, make it more like the blender editor for this portion". Screenshots /tmp/ie3144a.png (live) /tmp/ie3144b.png (grab) */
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
  const idle = async () => { await p.waitForTimeout(300); await p.waitForFunction(() => !window.imageEditorInstance.E.body.busy(), null, { timeout: 120000 }); await p.waitForTimeout(400); };
  const setIn = (id, v) => ev(([id, v]) => { const i = document.getElementById(id); i.value = v; i.dispatchEvent(new Event("change")); }, [id, v]);
  const setSel = (id, v) => ev(([id, v]) => { const s = document.getElementById(id); s.value = v; s.dispatchEvent(new Event("change")); }, [id, v]);
  const undoN = () => ev(() => window.imageEditorInstance.E.S.undo.length);
  const scr = (c) => ev((c) => { const E = window.imageEditorInstance.E, r = E.stage.getBoundingClientRect(); return [r.left + E.S.panX + c[0] * E.S.zoom, r.top + E.S.panY + c[1] * E.S.zoom]; }, c);
  const cnv = (q) => ev((q) => { const E = window.imageEditorInstance.E, L = E.layer(), b = E.body.active(L); return E.body.pointOnCanvas(L, window.PCBody.itemXf(b)(q[0], q[1], q[2])); }, q);
  const box = () => ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), m = E.body.meshOf(L, E.body.active(L)); return m && window.Body3D.meshInfo(m).bbox.map((v) => v.map((x) => Math.round(x * 10) / 10)); });
  const feat = () => ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), ac = E.body.active(L), f = ac.features[ac.features.length - 1]; return { name: f.name, type: f.type, dir: f.dir, vec: f.vec, dist: f.dist, n: ac.features.length }; });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.bar3d && window.imageEditorInstance.E.bar3d.grab, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); localStorage.removeItem("h3.ie.bar3d.pick"); localStorage.removeItem("h3.ie.bar3d.into"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      if (window.Body3D.setEngine) window.Body3D.setEngine("occ");
      if (E.smartGuides && E.smartGuides.opt) E.smartGuides.opt.on = false;
      E.openDoc(800, 500, "ie3144.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500); });
      E.structOp("layers", () => { const L = E.makeLayer("Plate", S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { fillOn: true, strokeOn: false }, { kind: "rect", x: 250, y: 200, w: 100, h: 60, fill: "#c04040" }); D.rasterize(L); S.layers.push(L); });
      E.setActive(1); E.setTool("move"); E.refresh();
    });
    await p.waitForTimeout(300);
    await ev(() => document.getElementById("pc3dExtrude").click());
    await p.waitForFunction(() => window.imageEditorInstance.E.S.layers.some((l) => l.smart && l.smart.scene3d), null, { timeout: 120000 }); await idle();

    /* ---- a face pushed: its arrow dragged, the body built LIVE */
    await setSel("pc3dPickMode", "face");
    const tf = await scr(await cnv([50, 30, 40])); await p.mouse.click(tf[0], tf[1]); await p.waitForTimeout(300);
    await ev(() => document.getElementById("pc3dExtPick").click()); await idle();
    const A = await ev(() => { const E = window.imageEditorInstance.E, A = E.bar3d.arrow(); return A && { d: A.d, a: A.a, u: A.u, sg: A.sg, per: A.per, z: E.S.zoom }; });
    const u0 = await undoN(), b0 = await box();
    const g0 = await scr([A.a[0] + A.u[0] * A.sg * 46 * 0.7 / A.z, A.a[1] + A.u[1] * A.sg * 46 * 0.7 / A.z]), g1 = await scr([A.a[0] + A.u[0] * (A.sg * 46 * 0.7 / A.z + 15 * A.per), A.a[1] + A.u[1] * (A.sg * 46 * 0.7 / A.z + 15 * A.per)]);
    await p.mouse.move(g0[0], g0[1]); await p.mouse.down();
    for (let k = 1; k <= 8; k++) { await p.mouse.move(g0[0] + ((g1[0] - g0[0]) * k) / 8, g0[1] + ((g1[1] - g0[1]) * k) / 8); await p.waitForTimeout(40); }
    await p.waitForTimeout(400); await p.waitForFunction(() => { const E = window.imageEditorInstance.E; return !E.body.busy(); }, null, { timeout: 60000 }); await p.waitForTimeout(200);
    const mid = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), ac = E.body.active(L); return { live: E.body.live(L), dist: ac.features[ac.features.length - 1].dist, undo: E.S.undo.length }; }), bMid = await box();
    await p.screenshot({ path: "/tmp/ie3144a.png" });
    await p.mouse.up(); await idle();
    const fin = await feat(), bFin = await box();
    check("Pick Face (the top), ⬆ Extrude face (" + A.d + "), its arrow dragged 15 further and HELD: the body is built LIVE (the layer shows Distance " + (A.d + 15) + " - top at z " + (40 + A.d + 15) + ") with no undo step yet; let go = ONE undo step, the same",
      b0[1][2] === 40 + A.d && mid.live === true && mid.dist === String(A.d + 15) && bMid[1][2] === 40 + A.d + 15 && mid.undo === u0 && fin.dist === String(A.d + 15) && bFin[1][2] === 40 + A.d + 15 && (await undoN()) === u0 + 1 && !(await ev(() => window.imageEditorInstance.E.body.live(window.imageEditorInstance.E.layer()))), { A, b0, mid, bMid, fin, bFin });

    /* ---- an edge extruded, then moved any way by its ring */
    await ev(() => { document.querySelector("#pc3dBar button").ownerDocument; });
    await setSel("pc3dPickMode", "edge");
    const te = await scr(await cnv([50, 0, 0])); await p.mouse.click(te[0], te[1]); await p.waitForTimeout(300);
    const pk = await ev(() => { const k = window.imageEditorInstance.E.bar3d.state.pick; return k && { kind: k.kind, a: k.ref.a, b: k.ref.b }; });
    await ev(() => document.getElementById("pc3dExtPick").click()); await idle();
    const e0 = await feat(), G0 = await ev(() => { const G = window.imageEditorInstance.E.bar3d.grab(); return G && { c: G.c, V0: G.V0, end: G.end }; });
    const r0 = await scr(G0.c), r1 = [r0[0] + 60, r0[1] - 35], u1 = await undoN();
    await p.mouse.move(r0[0], r0[1]); await p.mouse.down();
    for (let k = 1; k <= 8; k++) { await p.mouse.move(r0[0] + (60 * k) / 8, r0[1] - (35 * k) / 8); await p.waitForTimeout(40); }
    await p.waitForTimeout(300); await p.waitForFunction(() => !window.imageEditorInstance.E.body.busy(), null, { timeout: 60000 }); await p.waitForTimeout(200);
    const gs = await ev(() => window.imageEditorInstance.E.bar3d.grabState()), live2 = await ev(() => window.imageEditorInstance.E.body.live(window.imageEditorInstance.E.layer()));
    await p.screenshot({ path: "/tmp/ie3144b.png" });
    await p.mouse.up(); await idle();
    const e1 = await feat(), G1 = await ev(() => { const G = window.imageEditorInstance.E.bar3d.grab(); return G && { c: G.c, end: G.end }; }), c1 = await scr(G1.c);
    // the end moved in the view's plane: on the screen it is where the pointer let go (within rounding)
    check("Pick Edge (the bottom front), ⬆ Extrude edge = EdgeExtrude1 (out); its RING dragged 60 px right / 35 up: a live preview while moving, then dir Free, the edge's end exactly under the pointer (within 3 px), one undo step",
      pk && pk.kind === "edge" && e0.type === "edgeface" && e0.dir === "out" && G0 && gs && live2 === true && e1.dir === "free" && Array.isArray(e1.vec) && Math.hypot(c1[0] - r1[0], c1[1] - r1[1]) < 3 && (await undoN()) === u1 + 1, { pk, e0, G0, gs, live2, e1, c1, r1 });

    /* ---- G: grab it again, Z only (Blender), click = done */
    await p.mouse.move(r1[0], r1[1]); await ev(() => window.imageEditorInstance.E.stage.focus());
    const v1 = e1.vec.map((x, i) => x * 1);
    await p.keyboard.press("g"); await p.waitForTimeout(150);
    const gm = await ev(() => window.imageEditorInstance.E.bar3d.grabState());
    await p.keyboard.press("z"); await p.mouse.move(r1[0] + 20, r1[1] - 40, { steps: 6 }); await p.waitForTimeout(300);
    const gz = await ev(() => window.imageEditorInstance.E.bar3d.grabState());
    await p.mouse.click(r1[0] + 20, r1[1] - 40); await idle();
    const e2 = await feat();
    const V1 = e1.vec.map((x) => x / Math.hypot(...e1.vec) * +e1.dist), V2 = e2.vec.map((x) => x / Math.hypot(...e2.vec) * +e2.dist);
    check("G with the EdgeExtrude picked: a grab without a button (modal); Z = along the body's Z only - X and Y stay, Z changes; a click = done",
      gm && gm.modal === true && gz && gz.axis === "z" && Math.abs(V2[0] - V1[0]) < 0.01 && Math.abs(V2[1] - V1[1]) < 0.01 && Math.abs(V2[2] - V1[2]) > 5, { gm, gz, V1, V2 });

    /* ---- Esc puts it back */
    const u3 = await undoN();
    await p.keyboard.press("g"); await p.mouse.move(r1[0] - 80, r1[1] + 30, { steps: 6 }); await p.waitForTimeout(500);
    await p.waitForFunction(() => !window.imageEditorInstance.E.body.busy(), null, { timeout: 60000 });
    await p.keyboard.press("Escape"); await idle();
    const e3 = await feat();
    check("G, moved, Esc = put back: the same move, no undo step, the live preview gone", JSON.stringify(e3.vec) === JSON.stringify(e2.vec) && e3.dist === e2.dist && (await undoN()) === u3 && !(await ev(() => window.imageEditorInstance.E.body.live(window.imageEditorInstance.E.layer()))), { e2, e3 });

    /* ---- the bar's X / Y / Z */
    const vx = await ev(() => (document.getElementById("pc3d_vx") || {}).value);
    await setIn("pc3d_vx", String(+vx + 10)); await idle();
    const e4 = await feat(), V4 = e4.vec.map((x) => x / Math.hypot(...e4.vec) * +e4.dist);
    check("the bar shows Direction: Free with X / Y / Z (the move); X + 10 typed = moved 10 along X", e4.dir === "free" && Math.abs(V4[0] - (V2[0] + 10)) < 0.05 && Math.abs(V4[2] - V2[2]) < 0.05, { vx, e4, V2, V4 });

    /* ---- a vertex: E extrudes the picked one and grabs it */
    await setSel("pc3dPickMode", "vertex");
    const tv = await scr(await cnv([100, 0, 40 + A.d + 15])); await p.mouse.click(tv[0], tv[1]); await p.waitForTimeout(300);   // a top corner (the top was pushed up)
    const pv = await ev(() => { const k = window.imageEditorInstance.E.bar3d.state.pick; return k && k.kind; }), n0 = (await feat()).n;
    await p.mouse.move(tv[0] + 2, tv[1]); await ev(() => window.imageEditorInstance.E.stage.focus());
    await p.keyboard.press("e"); await idle();
    const gv = await ev(() => window.imageEditorInstance.E.bar3d.grabState());
    await p.mouse.move(tv[0] + 70, tv[1] - 20, { steps: 8 }); await p.waitForTimeout(300); await p.mouse.click(tv[0] + 70, tv[1] - 20); await idle();
    const e5 = await feat(), G5 = await ev(() => { const G = window.imageEditorInstance.E.bar3d.grab(); return G && G.c; }); const c5 = G5 ? await scr(G5) : [0, 0];
    check("Pick Vertex (a top corner) + E = VertexExtrude1 made and grabbed at once from the vertex (Blender's E: the new end follows the pointer from there); moved and clicked: dir Free, its end under the pointer (within 3 px)",
      pv === "vertex" && e5.type === "vertline" && e5.n === n0 + 1 && gv && gv.modal === true && e5.dir === "free" && Math.hypot(c5[0] - tv[0] - 70, c5[1] - tv[1] + 20) < 3 + 2, { pv, gv, e5, c5, tv });   // the E press was 2 px right of the vertex
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the run threw - " + (e.stack || e.message)); try { await p.screenshot({ path: "/tmp/ie3144b.png" }); } catch (x) { /* fine */ } }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
