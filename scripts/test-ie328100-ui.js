#!/usr/bin/env node
/* bitGen Studio 3.281.0 in a REAL browser: Tim's "put the perspective grid box, viewpoint, perspective plane tools in 1 group on the left
 * toolbar. when image-editor is in focus, confine quick prompt docker to the image-editor docker" - the 📦 / 👁 / 📐 group, the box drawn
 * with the 📦 tool on a picture with no light layer, its top bar's H, the 👁 tool's horizon click + lens, the 📐 tool after ⬚ Free grids,
 * the quick prompt with the image editor in full screen. Screenshot /tmp/ie3281.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.lights && window.PCLightCam, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    // the room, drawn from the camera: kind per pixel (1 floor, 2 ceiling, 3 walls), its inverse depth
    await ev(() => {
      const C = window.PCLightCam, W = 800, H = 600, K = C.camera({ fov: 60, tilt: -4, W, H }), hc = 1.5, ceil = 2.7, kind = new Uint8Array(W * H), inv = new Float32Array(W * H);
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const R = C.ray(K, (i + 0.5) / W, (j + 0.5) / H), u = R[1] * K.up[1] + R[2] * K.up[2], f = R[1] * K.fw[1] + R[2] * K.fw[2]; let best = Infinity, k = 0;
        const hit = (t, kk) => { if (t > 1e-6 && t < best) { best = t; k = kk; } };
        if (u < 0) hit(-hc / u, 1); if (u > 0) hit((ceil - hc) / u, 2); if (f > 0) hit(6 / f, 3); if (R[0] < 0) hit(-2 / R[0], 3); if (R[0] > 0) hit(2.5 / R[0], 3);
        kind[j * W + i] = k; inv[j * W + i] = 1 / best;
      }
      let lo = Infinity, hi = -Infinity; for (const v of inv) { if (v < lo) lo = v; if (v > hi) hi = v; } lo -= 0.15 * (hi - lo);
      const D = new Float32Array(W * H); for (let j = 0; j < D.length; j++) D[j] = (inv[j] - lo) / (hi - lo);
      window.__room = { W, H, K, kind, D, hc };
      const E = window.imageEditorInstance.E;
      E.openDoc(W, H, "ie3281.png", (g) => { const id = g.createImageData(W, H), col = [[0, 0, 0], [120, 84, 52], [232, 230, 226], [176, 170, 160]]; for (let j = 0; j < W * H; j++) { const c = col[kind[j]], s = 0.75 + 0.25 * D[j]; id.data[j * 4] = c[0] * s; id.data[j * 4 + 1] = c[1] * s; id.data[j * 4 + 2] = c[2] * s; id.data[j * 4 + 3] = 255; } g.putImageData(id, 0, 0); });
      if (E.fitView) E.fitView();
    });
    await p.waitForTimeout(400);
    // the tool column: one group with 📦 / 👁 / 📐
    const g0 = await ev(() => { const b = [...document.querySelectorAll('#kxTools .ietool')].find((x) => (x.dataset.tools || "").split(",").includes("light_box")); return b ? { tools: b.dataset.tools, group: b.dataset.group } : null; });
    check("the tool column: ONE group with the 📦 Room box, 👁 Viewpoint and 📐 Perspective plane tools (F9)", g0 && g0.tools === "light_box,light_view,light_plane" && g0.group === "f9", g0);
    // 📦 on a picture with no light layer yet: two clicks on the floor -> a 💡 Lighting layer + the box (no light added)
    const f1 = await ev(() => {
      const E = window.imageEditorInstance.E, C = window.PCLightCam; E.setTool("light_box"); const T = E.tools.light_box, n0 = E.S.layers.length;
      const K = C.camera({ fov: 60, tilt: 0, W: 800, H: 600 }), a = C.project(K, C.toCam(K, [-1.5, 0, 6], 1.6)), b = C.project(K, C.toCam(K, [2, 0, 6], 1.6));
      T.down({}, a[0] * 800, a[1] * 600); T.up(); E.renderOptions(); const bar1 = (document.querySelector("#kxOpts") || {}).textContent || ""; T.down({}, b[0] * 800, b[1] * 600); T.up();
      const L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"), P = L && L.adj.params; E.renderOptions();
      return { n0, n1: E.S.layers.length, box: P && P.box, lights: P ? (P.lights || []).length : -1, bar1: /RIGHT end/.test(bar1), bar2: ["boxL", "boxW", "boxH", "boxTurn", "boxShow", "boxDraw", "boxFree", "fitGrids", "findSurf"].filter((k) => !document.querySelector(`#kxOpts [data-lt="${k}"]`)), name: E.tools.light_box.name };
    });
    check("📦 Room box tool on a picture with no light layer: the first click makes the 💡 Lighting layer, two floor clicks = the box (6 m away, 3.5 m long), no light added", f1.n1 === f1.n0 + 1 && f1.box && f1.box.src === "drawn" && Math.abs(f1.box.z0 + f1.box.W - 6) < 0.05 && Math.abs(f1.box.L - 3.5) < 0.05 && f1.lights === 0 && f1.bar1 && f1.name === "📦 Room box", f1);
    check("…its top bar: L / W / H / Turn, Hide box, Draw again, ⬚ Free grids, ✨ Surfaces, ✨ Fit grids", f1.bar2.length === 0, f1.bar2);
    const f2 = await ev(() => { const E = window.imageEditorInstance.E, el = document.querySelector('#kxOpts [data-lt="boxH"]'); el.value = "3"; el.dispatchEvent(new Event("change")); const P = E.S.layers.find((x) => x.adj && x.adj.kind === "lights").adj.params; return { H: P.box.H, lock: P.box.lock, hceil: P.camfit.hceil }; });
    check("…H typed on the top bar = 3 m (kept), the ceiling height with it", f2.H === 3 && f2.lock && f2.lock.H === 3 && f2.hceil === 3, f2);
    // 👁 Viewpoint: a click puts the horizon there (the tilt); the lens typed on its top bar
    const f3 = await ev(() => {
      const E = window.imageEditorInstance.E; E.setTool("light_view"); E.renderOptions(); const T = E.tools.light_view;
      const miss = ["cam_fov", "cam_tilt", "cam_hc", "cam_hceil"].filter((k) => !document.querySelector(`#kxOpts [data-lt="${k}"]`));
      T.down({}, 400, 330); T.move({}, 400, 333); T.up(); const P = E.S.layers.find((x) => x.adj && x.adj.kind === "lights").adj.params, t1 = P.camfit.tilt, hz = P.camfit.horizon;
      E.renderOptions(); const el = document.querySelector('#kxOpts [data-lt="cam_fov"]'); el.value = "70"; el.dispatchEvent(new Event("change")); const P2 = E.S.layers.find((x) => x.adj && x.adj.kind === "lights").adj.params;
      return { miss, t1, hz, fov: P2.camfit.fov, typed: P2.camera.fov, name: E.tools.light_view.name, lights: (P2.lights || []).length };
    });
    check("👁 Viewpoint tool: lens / tilt / camera / ceiling on its top bar; a click + drag at 55.5 % down puts the horizon there (below the middle = looking up), no light added", f3.miss.length === 0 && Math.abs(f3.hz - 333 / 600) < 0.005 && f3.t1 > 1 && f3.lights === 0 && f3.name === "👁 Viewpoint", f3);
    check("…the lens typed (70°) = the camera's", f3.fov === 70 && f3.typed === 70, f3);
    // 📐 Perspective plane: with the box it says so; after ⬚ Free grids the click shows the free plane
    const f4 = await ev(() => {
      const E = window.imageEditorInstance.E; E.setTool("light_plane"); E.renderOptions(); const t0 = document.querySelector("#kxOpts").textContent;
      E.setTool("light_box"); E.renderOptions(); document.querySelector('#kxOpts [data-lt="boxFree"]').click(); const L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"), box = L.adj.params.box || null;
      E.setTool("light_plane"); E.renderOptions(); const T = E.tools.light_plane; T.down({}, 400, 100); T.up(); E.renderOptions();
      const s = E.lights.state(), q = s.plane ? s.plane.pts[2] : [0, 0], h = E.lights.hitAt(q[0] * 800, q[1] * 600);
      return { t0: /box's ceiling is the light plane/.test(t0), box, plane: !!s.plane, btn: (document.querySelector('#kxOpts [data-lt="plane"]') || {}).textContent, hit: h && h.k, lights: (L.adj.params.lights || []).length };
    });
    check("📐 Perspective plane tool: with a box it is the box's ceiling; after ⬚ Free grids the plane is free - its corners handles (k pc), no light added", f4.t0 && !f4.box && f4.plane && /Hide plane/.test(f4.btn || "") && f4.hit === "pc" && f4.lights === 0, f4);
    // the quick prompt with the image editor in full screen: its own, inside it
    await ev(() => { const E = window.imageEditorInstance.E; E.setFull(true); }); await p.waitForTimeout(600);
    await ev(() => {
      const Q = window.H3QuickPrompt; if (Q.isOpen()) Q.toggle(false); Q.setCtx("timeline", true);
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      Q.toggle(true); return true;
    }); await p.waitForTimeout(900);
    const inside = () => ev(() => { const Q = window.H3QuickPrompt, w = document.getElementById("sf-quickprompt") || document.getElementById("qpPanel"), h = document.getElementById("imageeditdock").getBoundingClientRect(), r = w.getBoundingClientRect(); return { ctx: Q.state().ctx, open: Q.isOpen(), ok: r.left >= h.left - 1 && r.top >= h.top - 1 && r.right <= h.right + 1 && r.bottom <= h.bottom + 1, full: document.body.classList.contains("ie-full"), r: [r.left, r.top, r.right, r.bottom].map(Math.round), h: [h.left, h.top, h.right, h.bottom].map(Math.round) }; });
    const f6 = await inside();
    check("the image editor in full screen: the quick prompt opens as the IMAGE EDITOR's (not the timeline's it was set to) and inside it", f6.full && f6.open && f6.ctx === "imageedit" && f6.ok, f6);
    await ev(() => { const w = document.getElementById("sf-quickprompt") || document.getElementById("qpPanel"); w.style.left = "2px"; w.style.top = "2px"; }); await p.waitForTimeout(700);
    const f7 = await inside();
    check("…dragged out over the menu bar: back inside the image editor", f7.ok, f7);
    await ev(() => { const Q = window.H3QuickPrompt; if (Q.isOpen()) Q.toggle(false); Q.setCtx("imageedit", true); window.imageEditorInstance.E.setFull(false); }); await p.waitForTimeout(500);
    await ev(() => { const E = window.imageEditorInstance.E; E.setTool("light_box"); E.drawOverlay(); }); await p.waitForTimeout(400);
    await p.screenshot({ path: "/tmp/ie3281.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); try { await ev(() => { const Q = window.H3QuickPrompt; if (Q && Q.isOpen()) Q.toggle(false); window.imageEditorInstance.E.setFull(false); }); } catch (x) { /* gone */ } }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
