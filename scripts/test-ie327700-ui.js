#!/usr/bin/env node
/* bitGen Studio 3.277.0 in a REAL browser: 🛋 S3 - furniture blocks the light (pclights.js + pclightcam.js blockers / floorShade). The
 * room of test-ie327500-ui with a box on the floor (a sofa, 1 m x 0.8 m x 0.8 m, 4 m away); SAM and the depth stood in for (the box =
 * "sofa, chair, table, cabinet"; the rug its own word): ✨ Fit grids, a downlight on the ceiling behind the box -> the floor in front of
 * it (its shadow) darker with 🛋 Shadow 120 than 0, beside it unchanged; the blockers drawn with the grids; Properties lists the 🧶 Rug.
 * Screenshot /tmp/ie3277.png */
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
    check("SAM asked for the rug on its own ('rug, carpet') and the furniture without it; the box = furniture; fitted", st0.asked.includes("rug, carpet") && st0.asked.includes("sofa, chair, table, cabinet") && st0.kinds.includes("furniture") && st0.cf, st0);
    const lum = `(c, x, y) => { const d = c.getContext("2d").getImageData(x - 2, y - 2, 5, 5).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return Math.round(s / 75); }`;
    const setOpt = `(k, v) => { const el = document.querySelector('#kxOpts [data-lt="' + k + '"]'); if (!el) return false; el.value = v; el.dispatchEvent(new Event("change")); return true; }`;
    const s1 = await ev((a) => {
      const E = window.imageEditorInstance.E, C = window.PCLightCam, R = window.__room, setOpt = eval(a[1]), lu = eval(a[0]), pr = (w) => { const p = C.project(R.K, C.toCam(R.K, w, R.hc)); return [Math.round(p[0] * R.W), Math.round(p[1] * R.H)]; };
      E.setTool("light_down"); const T = E.tools.light_down, L0 = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"); E.lights.state().lights.length = 0;
      const at = pr([0, 2.7, 5.5]); T.down({}, at[0], at[1]); T.up(); const q = E.lights.state().lights[0]; q.lumens = 2500; q.cone = 150;
      E.renderOptions(); const has = !!document.querySelector('#kxOpts [data-lt="fshadow"]');
      for (const [k, v] of [["dim", 85], ["diffuse", 0], ["bounce", 0], ["reflect", 0], ["shine", 0], ["wash", 0], ["fshadow", 0]]) setOpt(k, v);
      const sh = pr([0, 0, 3.5]), side = pr([1.6, 0, 3.5]);
      let f = E.flatten(); const a0 = { sh: lu(f, ...sh), side: lu(f, ...side) };
      setOpt("fshadow", 120); f = E.flatten(); const a1 = { sh: lu(f, ...sh), side: lu(f, ...side) };
      return { has, a0, a1, info: E.lights.washInfo(L0), v: L0.adj.params.opts.fshadow };
    }, [lum, setOpt]);
    check("🛋 Shadow on the top bar (furniture + a fitted camera)", s1.has, s1);
    check("a downlight behind the box: the floor in front of it (its shadow) darker with 🛋 Shadow 120 than 0", s1.v === 120 && s1.a1.sh < s1.a0.sh - 6 && s1.info.blockers > 20, s1);
    check("…beside it (1.6 m to the side) unchanged", Math.abs(s1.a1.side - s1.a0.side) <= 2, s1);
    await ev(() => { const E = window.imageEditorInstance.E; E.ui.showTab && E.ui.showTab("pcProps"); E.refresh(); }); await p.waitForTimeout(400);
    const pr2 = await ev(() => { const s = document.querySelector('#ppLights [data-ltp="selKind"]'); return s ? [...s.options].map((o) => o.value) : null; });
    check("Properties ▸ 🧱 Surfaces lists the 🧶 Rug (＋ selection as)", Array.isArray(pr2) && pr2.includes("rug"), pr2);
    await ev(() => { const E = window.imageEditorInstance.E; E.setTool("light_down"); E.drawOverlay(); }); await p.waitForTimeout(500);
    await p.screenshot({ path: "/tmp/ie3277.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
