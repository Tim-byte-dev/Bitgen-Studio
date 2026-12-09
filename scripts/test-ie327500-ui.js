#!/usr/bin/env node
/* bitGen Studio 3.275.0 in a REAL browser: 📷 the light layer's camera + ✨ fit grids (pclights.js + pclightcam.js) - a room drawn
 * with a known camera (tilted 4° down, eye 1.5 m in a 2.7 m room), a stand-in SAM (its floor / wall / ceiling masks) and a stand-in
 * ✨ AI depth (the room's inverse depth stretched to 0..1): ⚙ Properties ▸ 📷 Camera ▸ ✨ Fit grids -> the floor, ceiling and three wall
 * grids, the tilt and the Eye from them, the ceiling's grid = the 📐 light plane; a typed ceiling height; 📏 a picked point + its
 * distance; the horizon dragged = the tilt; a grid corner dragged; undo. Screenshot /tmp/ie3275.png */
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
      E.openDoc(W, H, "ie3275.png", (g) => { const id = g.createImageData(W, H), col = [[0, 0, 0], [120, 84, 52], [232, 230, 226], [176, 170, 160]]; for (let j = 0; j < W * H; j++) { const c = col[kind[j]], s = 0.75 + 0.25 * D[j]; id.data[j * 4] = c[0] * s; id.data[j * 4 + 1] = c[1] * s; id.data[j * 4 + 2] = c[2] * s; id.data[j * 4 + 3] = 255; } g.putImageData(id, 0, 0); });
      if (E.fitView) E.fitView();
    });
    await p.waitForTimeout(400);
    // a light layer with one downlight; the stand-ins for SAM 3 and the depth model
    const st0 = await ev(() => {
      const E = window.imageEditorInstance.E, R = window.__room; E.setTool("light_down"); const T = E.tools.light_down; T.down({}, 300, 60); T.up(); E.lights.done(); E.setTool("move");
      window.__asked = []; window.__depthAsked = 0;
      const png = (k) => { const c = document.createElement("canvas"); c.width = 200; c.height = 150; const g = c.getContext("2d"), id = g.createImageData(200, 150); for (let y = 0; y < 150; y++) for (let x = 0; x < 200; x++) { const v = R.kind[Math.floor((y + 0.5) * 4) * R.W + Math.floor((x + 0.5) * 4)] === k ? 255 : 0, o = (y * 200 + x) * 4; id.data[o] = id.data[o + 1] = id.data[o + 2] = v; id.data[o + 3] = 255; } g.putImageData(id, 0, 0); return c.toDataURL(); };
      E.segRequest = async (op, f) => { window.__asked.push(f.prompt); const k = { floor: 1, ceiling: 2, wall: 3 }[f.prompt]; return { masks: k ? [{ url: png(k) }] : [] }; };
      E.depth.ai = async () => { window.__depthAsked++; return { D: Float32Array.from(R.D), w: R.W, h: R.H }; };
      const L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"); E.setActive(E.S.layers.indexOf(L));
      return { lights: L.adj.params.lights.length };
    });
    await ev(() => { const E = window.imageEditorInstance.E; E.ui.showTab && E.ui.showTab("pcProps"); E.refresh(); }); await p.waitForTimeout(400);
    const pr = await ev(() => { const b = document.getElementById("ppLights"); return b ? ["fov", "focal", "tilt", "hc", "hceil", "dist", "pick", "fit", "showGrids"].filter((k) => !b.querySelector(`[data-ltc="${k}"]`)) : null; });
    check("⚙ Properties ▸ 📷 Camera: lens ° / mm, tilt, camera height, ceiling height, 📏 pick + distance, ✨ Fit grids, 👁 grids", st0.lights === 1 && Array.isArray(pr) && pr.length === 0, { st0, missing: pr });
    await ev(() => document.querySelector('#ppLights [data-ltc="fit"]').click());
    await p.waitForFunction(() => { const L = window.imageEditorInstance.E.S.layers.find((x) => x.adj && x.adj.kind === "lights"); return L && L.adj.params.camfit; }, null, { timeout: 30000 });
    await p.waitForTimeout(500);
    const f1 = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"), P = L.adj.params; return { asked: window.__asked, depth: window.__depthAsked, kinds: P.grids.map((g) => g.kind), cf: P.camfit, plane: P.plane, ceil: (P.grids.find((g) => g.kind === "ceiling") || {}).pts, eye: P.opts.eye, walls: P.grids.filter((g) => g.kind === "wall").map((g) => [g.n.map((v) => Math.round(v * 100) / 100), g.d]), ai: !!P.ai, say: (document.querySelector("#ppLights [data-ltc-say]") || {}).textContent }; });
    check("✨ Fit grids: SAM asked for the surfaces (none yet - 7 kinds since 3.278.0: + the rug, the objects), the depth asked once and KEPT on the layer", f1.asked.length === 7 && f1.depth === 1 && f1.ai, f1);
    check("…a floor grid, a ceiling grid and three wall grids (the walls' one mask split into planes)", f1.kinds.filter((k) => k === "floor").length === 1 && f1.kinds.filter((k) => k === "ceiling").length === 1 && f1.kinds.filter((k) => k === "wall").length === 3, f1.kinds);
    check("…the tilt from the floor + ceiling (-4° ± 0.5, estimated), the eye 1.5 / 2.7 -> the reflections' Eye 56 %", Math.abs(f1.cf.tilt + 4) < 0.5 && f1.cf.est.tilt && Math.abs(f1.eye - 56) <= 1, { tilt: f1.cf.tilt, eye: f1.eye });
    check("…the far wall 6 m away, the side walls 2 m / 2.5 m (the room taken as 2.7 m high)", f1.walls.some(([n, d]) => Math.abs(n[1] - 1) < 0.1 && Math.abs(d - 6) < 0.4) && f1.walls.some(([n, d]) => Math.abs(n[0] + 1) < 0.1 && Math.abs(d - 2) < 0.2) && f1.walls.some(([n, d]) => Math.abs(n[0] - 1) < 0.1 && Math.abs(d - 2.5) < 0.2), f1.walls);
    check("…the ceiling's grid IS the 📐 light plane; the summary under the buttons", !!f1.plane && JSON.stringify(f1.plane.pts) === JSON.stringify(f1.ceil) && /tilt -?\d/.test(f1.say || "") && /3 walls/.test(f1.say || ""), { plane: f1.plane, say: f1.say });
    // a typed ceiling height -> fitted again, one undo step
    const f2 = await ev(() => { const E = window.imageEditorInstance.E, el = document.querySelector('#ppLights [data-ltc="hceil"]'); el.value = "3"; el.dispatchEvent(new Event("change")); const P = E.S.layers.find((x) => x.adj && x.adj.kind === "lights").adj.params; return { hceil: P.camfit.hceil, hc: P.camfit.hc, est: P.camfit.est, far: P.grids.filter((g) => g.kind === "wall").map((g) => g.d) }; });
    check("a typed ceiling height (3 m): kept, the camera = eye x 3 (1.67 m), the far wall further (6.67 m)", f2.hceil === 3 && !f2.est.hceil && Math.abs(f2.hc - 1.667) < 0.05 && f2.far.some((d) => Math.abs(d - 6.67) < 0.45), f2);
    const u1 = await ev(() => { const E = window.imageEditorInstance.E; E.undo(); const P = E.S.layers.find((x) => x.adj && x.adj.kind === "lights").adj.params; return { hceil: P.camfit.hceil, typed: (P.camera || {}).hceil }; });
    check("…undo: one step back to the estimate (2.7 m)", u1.hceil === 2.7 && u1.typed == null, u1);
    // 📏 pick a point on the far wall, then type its distance (10 % more than the room's): with no height typed, everything scales
    await ev(() => { window.imageEditorInstance.E.refresh(); }); await p.waitForTimeout(300);
    const f3 = await ev(() => {
      const E = window.imageEditorInstance.E, C = window.PCLightCam, R = window.__room, pt = C.project(R.K, C.toCam(R.K, [0.3, 1.2, 6], 1.5)), dist = Math.hypot(...C.toCam(R.K, [0.3, 1.2, 6], 1.5));
      document.querySelector('#ppLights [data-ltc="pick"]').click();
      const armed = E.lights.camPick() != null, T = E.tools[E.S.tool]; T.down({}, pt[0] * R.W, pt[1] * R.H); T.up();
      const P1 = E.S.layers.find((x) => x.adj && x.adj.kind === "lights").adj.params;
      E.refresh(); const el = document.querySelector('#ppLights [data-ltc="dist"]'); el.value = String(Math.round(dist * 1.1 * 100) / 100); el.dispatchEvent(new Event("change"));
      const P = E.S.layers.find((x) => x.adj && x.adj.kind === "lights").adj.params;
      return { armed, tool: E.S.tool, pt1: P1.camera.dist, cam: P.camera.dist, hceil: P.camfit.hceil, hc: P.camfit.hc, check: P.camfit.check, want: dist * 1.1 };
    });
    check("📏 pick a point: armed, the next click on the picture (a light tool on) is the point - no light put there", f3.armed && /^light_/.test(f3.tool) && f3.pt1 && f3.pt1.x > 0 && f3.pt1.m == null, f3);
    check("…its distance typed (no height typed): the metres follow it - the room 2.97 m, the camera 1.65 m", Math.abs(f3.hceil - 2.97) < 0.08 && Math.abs(f3.hc - 1.65) < 0.06 && Math.abs(f3.check - f3.want) < 0.01, f3);
    // the horizon dragged 60 px down = the camera looks further up (a typed tilt)
    await ev(() => { const E = window.imageEditorInstance.E; document.querySelector('#ppLights [data-ltc="distX"]').click(); }); await p.waitForTimeout(200);
    const f4 = await ev(() => {
      const E = window.imageEditorInstance.E, L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"), cf0 = L.adj.params.camfit, y0 = cf0.horizon * 600, T = E.tools[E.S.tool];
      const hit = E.lights.hitAt(20, y0); T.down({}, 20, y0); T.move({}, 20, y0 + 60); T.up();
      const P = L.adj.params; return { hit, t0: cf0.tilt, t1: P.camfit.tilt, typed: P.camera.tilt, est: P.camfit.est.tilt, hz: P.camfit.horizon, want: (y0 + 60) / 600, lights: P.lights.length };
    });
    check("the horizon line is a handle; dragged down 60 px = the tilt typed (looking further up), the horizon where it was dropped, no light added", f4.hit && f4.hit.k === "hz" && f4.typed != null && f4.t1 > f4.t0 + 3 && !f4.est && Math.abs(f4.hz - f4.want) < 0.01 && f4.lights === 1, f4);
    await ev(() => window.imageEditorInstance.E.undo());
    // 3.279.0: the fit BUILDS the 📦 room box - its corners are the handles now (a free grid's corner was; ⬚ Free grids gives them back)
    const f5 = await ev(() => {
      const E = window.imageEditorInstance.E, L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"), P = L.adj.params, q = window.PCRoomBox.cornersPx(P.box, P.camfit, 800, 600)[3], T = E.tools[E.S.tool];
      const x = q[0] * 800, y = q[1] * 600, hit = E.lights.hitAt(x, y), b0 = JSON.stringify(P.box); T.down({}, x, y); T.move({}, x + 30, y + 10); T.up();
      const P2 = L.adj.params, q2 = window.PCRoomBox.cornersPx(P2.box, P2.camfit, 800, 600)[3]; E.undo();
      return { hit, q, q2, back: JSON.stringify(L.adj.params.box) === b0 };
    });
    check("the fit built a 📦 box: its corner is the handle - dragged = the box + camera re-solved, the corner on the pointer (one undo step back)", f5.hit && f5.hit.k === "bc" && Math.hypot(f5.q2[0] - f5.q[0] - 30 / 800, f5.q2[1] - f5.q[1] - 10 / 600) < 0.006 && f5.back, f5);
    // a downlight put on the fitted ceiling lies on the 📐 plane
    const f6 = await ev(() => { const E = window.imageEditorInstance.E; E.setTool("light_down"); const T = E.tools.light_down; T.down({}, 420, 90); T.up(); const L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"), q = L.adj.params.lights[L.adj.params.lights.length - 1]; return { pu: q.pu, pv: q.pv, n: L.adj.params.lights.length, grids: L.adj.params.grids.length }; });
    check("a downlight put on the fitted ceiling sits on the 📐 plane (pu / pv); the grids stay", f6.pu != null && f6.pv != null && f6.n === 2 && f6.grids === 5, f6);
    await ev(() => window.imageEditorInstance.E.drawOverlay()); await p.waitForTimeout(400);
    await p.screenshot({ path: "/tmp/ie3275.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
