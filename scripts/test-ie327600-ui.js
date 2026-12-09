#!/usr/bin/env node
/* bitGen Studio 3.276.0 in a REAL browser: 💡 light ON the walls (S2 part 2 - pclights.js + pclightcam.js wallWash). The room of
 * test-ie327500-ui (a known camera; SAM and the depth stood in for), fitted: a downlight put on the ceiling 0.4 m from the far wall washes
 * it in a scallop (brighter under it with Wash up, unchanged beside it past the cone, nothing with Wash 0); the top bar's Wash; a wall
 * light clicked on a wall grid sits ON it (L.wg), slides along it when dragged, throws a wash up and down; a refit keeps it on its wall.
 * Screenshot /tmp/ie3276.png */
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
    const st0 = await ev(async () => {
      const E = window.imageEditorInstance.E, R = window.__room; E.setTool("light_down"); const T = E.tools.light_down; T.down({}, 700, 560); T.up(); E.lights.done(); E.setTool("move");
      const png = (k) => { const c = document.createElement("canvas"); c.width = 200; c.height = 150; const g = c.getContext("2d"), id = g.createImageData(200, 150); for (let y = 0; y < 150; y++) for (let x = 0; x < 200; x++) { const v = R.kind[Math.floor((y + 0.5) * 4) * R.W + Math.floor((x + 0.5) * 4)] === k ? 255 : 0, o = (y * 200 + x) * 4; id.data[o] = id.data[o + 1] = id.data[o + 2] = v; id.data[o + 3] = 255; } g.putImageData(id, 0, 0); return c.toDataURL(); };
      E.segRequest = async (op, f) => { const k = { floor: 1, ceiling: 2, wall: 3 }[f.prompt]; return { masks: k ? [{ url: png(k) }] : [] }; };
      E.depth.ai = async () => ({ D: Float32Array.from(R.D), w: R.W, h: R.H });
      const L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"); E.setActive(E.S.layers.indexOf(L));
      await E.lights.fitGrids(L); const P = L.adj.params; return { walls: P.grids.filter((g) => g.kind === "wall").length, cf: !!P.camfit, plane: !!P.plane };
    });
    check("the room fitted (3 wall grids, the camera, the 📐 ceiling plane)", st0.walls === 3 && st0.cf && st0.plane, st0);
    const lum = `(c, x, y) => { const d = c.getContext("2d").getImageData(x - 2, y - 2, 5, 5).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return Math.round(s / 75); }`;
    const setOpt = `(k, v) => { const el = document.querySelector('#kxOpts [data-lt="' + k + '"]'); if (!el) return false; el.value = v; el.dispatchEvent(new Event("change")); return true; }`;
    // a downlight on the ceiling 0.4 m from the far wall (x 0.3 m), its light dimmed off the picture so the wash shows
    const w1 = await ev((a) => {
      const E = window.imageEditorInstance.E, C = window.PCLightCam, R = window.__room, setOpt = eval(a[1]), lu = eval(a[0]), pr = (w) => { const p = C.project(R.K, C.toCam(R.K, w, R.hc)); return [Math.round(p[0] * R.W), Math.round(p[1] * R.H)]; };
      E.setTool("light_down"); const T = E.tools.light_down, L0 = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"); const s = E.lights.state(); s.lights.length = 0;
      const at = pr([0.3, 2.7, 5.6]); T.down({}, at[0], at[1]); T.up(); const q = E.lights.state().lights[0]; q.lumens = 1500;
      E.renderOptions(); const hasWash = !!document.querySelector('#kxOpts [data-lt="wash"]');
      for (const [k, v] of [["dim", 85], ["diffuse", 0], ["bounce", 0], ["reflect", 0], ["shine", 0], ["wash", 0]]) setOpt(k, v);
      const under = pr([0.3, 1.3, 6]), beside = pr([1.9, 1.3, 6]), top = pr([0.3, 2.45, 6]);
      let f = E.flatten(); const a0 = { under: lu(f, ...under), beside: lu(f, ...beside), top: lu(f, ...top) };
      setOpt("wash", 150); f = E.flatten(); const a1 = { under: lu(f, ...under), beside: lu(f, ...beside), top: lu(f, ...top) };
      return { hasWash, pu: q.pu != null, a0, a1, info: E.lights.washInfo(L0), wash: L0.adj.params.opts.wash };
    }, [lum, setOpt]);
    check("the top bar's Wash shows (there are wall grids)", w1.hasWash, w1);
    check("a downlight on the ceiling near the far wall washes it: under it brighter with Wash 150 than 0", w1.pu && w1.wash === 150 && w1.a1.under > w1.a0.under + 12, w1);
    check("…a scallop: beside it past the cone and just under the ceiling (the cone not there yet) not lit by it", Math.abs(w1.a1.beside - w1.a0.beside) <= 3 && Math.abs(w1.a1.top - w1.a0.top) <= 3, w1);
    // a wall light clicked on the LEFT wall's grid
    const w2 = await ev(() => {
      const E = window.imageEditorInstance.E, C = window.PCLightCam, R = window.__room, pr = (w) => { const p = C.project(R.K, C.toCam(R.K, w, R.hc)); return [Math.round(p[0] * R.W), Math.round(p[1] * R.H)]; };
      E.setTool("light_wall"); const T = E.tools.light_wall, at = pr([-2, 1.7, 5]); T.down({}, at[0], at[1]); T.up();
      const s = E.lights.state(), q = s.lights[s.lights.length - 1], L0 = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"), g = L0.adj.params.grids[q.wg ? q.wg.i : 0];
      const wg0 = q.wg ? Object.assign({}, q.wg) : null, to = pr([-2, 1.7, 4]);
      T.down({}, at[0], at[1]); T.move({}, to[0], to[1]); T.up();
      const q2 = E.lights.state().lights[s.lights.length - 1];
      return { wg0, wg1: q2.wg, kind: g && g.kind, n: g && g.n, x: [q2.x * R.W, to[0]], info: E.lights.washInfo(L0) };
    });
    check("a wall light clicked on a wall grid sits ON it (L.wg - the left wall)", w2.wg0 && w2.kind === "wall" && Math.abs(w2.n[0] + 1) < 0.1, w2);
    check("…dragged: it slides along that wall (same wall, u changed, kept on the grid)", w2.wg1 && w2.wg1.i === w2.wg0.i && Math.abs(w2.wg1.u - w2.wg0.u) > 0.05 && w2.wg1.u >= 0 && w2.wg1.u <= 1, w2);
    check("…it throws a cone up and one down (2 more wash lights: 1 + 2 = 3)", w2.info.lights === 3 && w2.info.cells > 0, w2.info);
    // a refit (a typed ceiling height) keeps it on its wall
    const w3 = await ev(() => { const E = window.imageEditorInstance.E, L0 = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"); E.lights.done(); E.lights.setCamera(L0, "hceil", 2.9); const q = L0.adj.params.lights.find((x) => x.type === "wall"); const g = q && q.wg ? L0.adj.params.grids[q.wg.i] : null; return { wg: q && q.wg, kind: g && g.kind, n: g && g.n }; });
    check("a refit (ceiling 2.9 m typed) keeps the wall light on its wall", w3.wg && w3.kind === "wall" && Math.abs(w3.n[0] + 1) < 0.1, w3);
    await ev(() => { const E = window.imageEditorInstance.E; E.setTool("light_down"); E.drawOverlay(); }); await p.waitForTimeout(500);
    await p.screenshot({ path: "/tmp/ie3276.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
