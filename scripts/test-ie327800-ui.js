#!/usr/bin/env node
/* bitGen Studio 3.278.0 in a REAL browser: ☀ L6 - the sun in 3D (pclights.js + pclightcam.js sunShade / sunWalls / the dome) + Tim's two
 * asks: 🧱 ✨ Surfaces / 📐 ✨ Fit grids on the light tool's top bar, and the construction (markers, cones, grids, the dome) HIDDEN while
 * another layer is active (a click with a light tool then picks the light layer again, no light added). The room of test-ie327700-ui
 * with its box; the sun on the dome dragged; by date; the box's shadow on the ground away from the sun. Screenshot /tmp/ie3278.png */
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
    await ev(() => {
      const C = window.PCLightCam, W = 800, H = 600, K = C.camera({ fov: 60, tilt: -4, W, H }), hc = 1.5, ceil = 2.7, kind = new Uint8Array(W * H), inv = new Float32Array(W * H), box = [-0.5, 0.5, 4, 4.8, 0.8];
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const R = C.ray(K, (i + 0.5) / W, (j + 0.5) / H), D = [R[0], R[1] * K.up[1] + R[2] * K.up[2], R[1] * K.fw[1] + R[2] * K.fw[2]], u = D[1], f = D[2]; let best = Infinity, k = 0;
        const hit = (t, kk) => { if (t > 1e-6 && t < best) { best = t; k = kk; } };
        if (u < 0) hit(-hc / u, 1); if (u > 0) hit((ceil - hc) / u, 2); if (f > 0) hit(6 / f, 3); if (R[0] < 0) hit(-2 / R[0], 3); if (R[0] > 0) hit(2.5 / R[0], 3);
        let t0 = -Infinity, t1 = Infinity; const o = [0, hc, 0], lo = [box[0], 0, box[2]], hi = [box[1], box[4], box[3]];
        for (let a = 0; a < 3; a++) { if (Math.abs(D[a]) < 1e-12) { if (o[a] < lo[a] || o[a] > hi[a]) { t0 = Infinity; break; } continue; } let ta = (lo[a] - o[a]) / D[a], tb = (hi[a] - o[a]) / D[a]; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); }
        if (t0 <= t1 && t0 > 0) hit(t0, 4);
        kind[j * W + i] = k; inv[j * W + i] = 1 / best;
      }
      let lo = Infinity, hi = -Infinity; for (const v of inv) { if (v < lo) lo = v; if (v > hi) hi = v; } lo -= 0.15 * (hi - lo);
      const Dn = new Float32Array(W * H); for (let j = 0; j < Dn.length; j++) Dn[j] = (inv[j] - lo) / (hi - lo);
      window.__room = { W, H, K, kind, D: Dn, hc };
      const E = window.imageEditorInstance.E;
      E.openDoc(W, H, "ie3277.png", (g) => { const id = g.createImageData(W, H), col = [[0, 0, 0], [120, 84, 52], [232, 230, 226], [176, 170, 160], [110, 110, 120]]; for (let j = 0; j < W * H; j++) { const c = col[kind[j]], s = 0.75 + 0.25 * Dn[j]; id.data[j * 4] = c[0] * s; id.data[j * 4 + 1] = c[1] * s; id.data[j * 4 + 2] = c[2] * s; id.data[j * 4 + 3] = 255; } g.putImageData(id, 0, 0); });
      if (E.fitView) E.fitView();
    });
    await p.waitForTimeout(400);
    const st0 = await ev(async () => {
      const E = window.imageEditorInstance.E, R = window.__room; E.setTool("light_down"); const T = E.tools.light_down; T.down({}, 700, 560); T.up(); E.lights.done(); E.setTool("move");
      const png = (k) => { const c = document.createElement("canvas"); c.width = 200; c.height = 150; const g = c.getContext("2d"), id = g.createImageData(200, 150); for (let y = 0; y < 150; y++) for (let x = 0; x < 200; x++) { const v = R.kind[Math.floor((y + 0.5) * 4) * R.W + Math.floor((x + 0.5) * 4)] === k ? 255 : 0, o = (y * 200 + x) * 4; id.data[o] = id.data[o + 1] = id.data[o + 2] = v; id.data[o + 3] = 255; } g.putImageData(id, 0, 0); return c.toDataURL(); };
      window.__asked = [];
      E.segRequest = async (op, f) => { window.__asked.push(f.prompt); const k = { floor: 1, ceiling: 2, wall: 3, "sofa, chair, table, cabinet": 4 }[f.prompt]; return { masks: k ? [{ url: png(k) }] : [] }; };
      E.depth.ai = async () => ({ D: Float32Array.from(R.D), w: R.W, h: R.H });
      const L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"); E.setActive(E.S.layers.indexOf(L));
      await E.lights.fitGrids(L); const P = L.adj.params; return { kinds: P.surfaces.map((q) => q.kind), cf: !!P.camfit, asked: window.__asked };
    });
    check("fitted (the box = furniture; SAM asked for 🌳 objects too)", st0.asked.includes("car, tree, person, bench, fence") && st0.kinds.includes("furniture") && st0.cf, st0);
    const ovSum = `() => { const c = document.getElementById("ieOverlay"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 3; i < d.length; i += 16) s += d[i]; return s; }`;
    const u1 = await ev((a) => {
      const E = window.imageEditorInstance.E, ov = eval(a[0]); E.setTool("light_sun"); E.renderOptions();
      const bar = { surf: !!document.querySelector('#kxOpts [data-lt="findSurf"]'), fit: !!document.querySelector('#kxOpts [data-lt="fitGrids"]') };
      E.drawOverlay(); const on = ov();
      const L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"), bg = E.S.layers.findIndex((x) => x !== L); E.setActive(bg); E.drawOverlay(); const off = ov();
      const n0 = L.adj.params.lights.length, T = E.tools.light_down; E.setTool("light_down"); T.down({}, 400, 100); T.up();
      return { bar, on, off, active: E.layer() === L, n0, n1: L.adj.params.lights.length };
    }, [ovSum]);
    check("🧱 ✨ Surfaces and 📐 ✨ Fit grids on the light tool's top bar", u1.bar.surf && u1.bar.fit, u1);
    check("another layer active: the construction (grids, horizon, markers…) hidden", u1.on > 0 && u1.off === 0, u1);
    check("…a click with a light tool then picks the light layer again (no light added)", u1.active && u1.n1 === u1.n0, u1);
    // the sun on the dome: put / dragged; its shadow
    const lum = `(c, x, y) => { const d = c.getContext("2d").getImageData(x - 2, y - 2, 5, 5).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return Math.round(s / 75); }`;
    const setOpt = `(k, v) => { const el = document.querySelector('#kxOpts [data-lt="' + k + '"]'); if (!el) return false; el.value = v; el.type === "checkbox" ? (el.checked = !!v) : 0; el.dispatchEvent(new Event("change")); return true; }`;
    const d1 = await ev((a) => {
      const E = window.imageEditorInstance.E, C = window.PCLightCam, R = window.__room, setOpt = eval(a[1]), lu = eval(a[0]), pr = (w) => { const p = C.project(R.K, C.toCam(R.K, w, R.hc)); return [Math.round(p[0] * R.W), Math.round(p[1] * R.H)]; };
      E.setTool("light_down"); E.lights.state().lights.length = 0; E.setTool("light_sun"); const T = E.tools.light_sun;
      // put the sun far left on the dome: a click left of the picture's middle on the floor area
      T.down({}, 120, 470); T.up(); const s1 = Object.assign({}, E.lights.state().sun);
      for (const [k, v] of [["dim", 60], ["diffuse", 0], ["bounce", 0], ["reflect", 0], ["shine", 0], ["fshadow", 0]]) setOpt(k, v);
      const st = E.lights.state(); st.sun.height = 30; st.sun.horizon = -90; st.sun.lumens = 6000; st.sun.sky = 0; E.lights.state().fast = false; setOpt("sky", 0);
      const right = pr([1.0, 0, 4.3]), left = pr([-1.1, 0, 4.3]);
      let f = E.flatten(); const a0 = { right: lu(f, ...right), left: lu(f, ...left) };
      setOpt("fshadow", 120); f = E.flatten(); const a1 = { right: lu(f, ...right), left: lu(f, ...left) };
      return { s1, a0, a1, hit: E.lights.hitAt(0, 0) };
    }, [lum, setOpt]);
    check("the sun put on the sky dome: a click to the left = from the left (az < -30), above the horizon", d1.s1.horizon < -30 && d1.s1.height >= 0 && d1.s1.byTime === false, d1.s1);
    check("the sun from the left (30° up): the box's shadow on the ground to its RIGHT (darker with 🛋 Shadow 120 than 0), its left side unchanged", d1.a1.right < d1.a0.right - 6 && Math.abs(d1.a1.left - d1.a0.left) <= 3, d1);
    const d2 = await ev((a) => {
      const E = window.imageEditorInstance.E, setOpt = eval(a[0]); E.setTool("light_sun"); E.renderOptions();
      setOpt("byDate", true); E.renderOptions(); const f = { lat: !!document.querySelector('#kxOpts [data-lt="lat"]'), day: !!document.querySelector('#kxOpts [data-lt="day"]'), facing: !!document.querySelector('#kxOpts [data-lt="facing"]') };
      setOpt("lat", -27.5); setOpt("day", 355); setOpt("time", 12); setOpt("facing", 0);
      const P = E.S.layers.find((x) => x.adj && x.adj.kind === "lights").adj.params.sun, s = window.PCLights.sunState(P);
      return { f, byDate: P.byDate, el: s.el, az: s.az };
    }, [setOpt]);
    check("☀ by date: Lat / Day / Facing on the top bar; Brisbane, 21 December, noon, camera facing north = 86° up, straight ahead (az 180)", d2.f.lat && d2.f.day && d2.f.facing && d2.byDate && Math.abs(d2.el - 86) < 1.5 && Math.abs(Math.abs(d2.az) - 180) < 2, d2);
    await ev(() => { const E = window.imageEditorInstance.E; const st = E.lights.state(); st.sun.byDate = false; st.sun.height = 35; st.sun.horizon = -60; E.drawOverlay(); }); await p.waitForTimeout(400);
    await p.screenshot({ path: "/tmp/ie3278.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
