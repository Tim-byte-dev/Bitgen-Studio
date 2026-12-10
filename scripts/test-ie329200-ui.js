#!/usr/bin/env node
/* bitGen Studio 3.292.0 in a REAL browser: 💡 L7 rest - the sun's ✨ BEAM through a 🪟 window of the 📦 room box (a haze + dust specks
 * between the glass and its patch) and the patch's ↺ BOUNCE (pcopenings beams / dust / patchBounce, pclights beamIn). The room of
 * test-ie328400-ui (✨ Fit grids makes the box + the window); the ☀ sun put behind the back wall: the bar has ✨ Beam / Particles /
 * Feather / ↺ Patch; Beam 150 brightens the air in the beam's middle (none at 0), Particles adds specks there, ↺ Patch lights the
 * left wall beside the patch; each change one undo step; 3.296.0: furniture standing in front of the beam hides it. Screenshot /tmp/ie3292.png.
 * (Built from test-ie328400-ui.js.) */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.lights && window.imageEditorInstance.E.openings && window.PCLightCam, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    // the room (1 floor, 2 ceiling, 3 walls, 4 a window on the back wall: x -0.6 .. 0.8, 0.9 .. 2.1 m up), its inverse depth
    await ev(() => {
      const C = window.PCLightCam, W = 800, H = 600, K = C.camera({ fov: 60, tilt: -4, W, H }), hc = 1.5, ceil = 2.7, kind = new Uint8Array(W * H), inv = new Float32Array(W * H);
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const R = C.ray(K, (i + 0.5) / W, (j + 0.5) / H), u = R[1] * K.up[1] + R[2] * K.up[2], f = R[1] * K.fw[1] + R[2] * K.fw[2], X = R[0]; let best = Infinity, k = 0;
        const hit = (t, kk) => { if (t > 1e-6 && t < best) { best = t; k = kk; } };
        if (u < 0) hit(-hc / u, 1); if (u > 0) hit((ceil - hc) / u, 2); if (f > 0) hit(6 / f, 7); if (X < 0) hit(-2 / X, 3); if (X > 0) hit(2.5 / X, 3);
        if (k === 7) { const x = X * best, y = hc + u * best; k = x > -0.6 && x < 0.8 && y > 0.9 && y < 2.1 ? 4 : 3; }
        kind[j * W + i] = k; inv[j * W + i] = 1 / best;
      }
      let lo = Infinity, hi = -Infinity; for (const v of inv) { if (v < lo) lo = v; if (v > hi) hi = v; } lo -= 0.15 * (hi - lo);
      const D = new Float32Array(W * H); for (let j = 0; j < D.length; j++) D[j] = (inv[j] - lo) / (hi - lo);
      window.__room = { W, H, K, kind, D, hc };
      const E = window.imageEditorInstance.E;
      E.openDoc(W, H, "ie3284.png", (g) => { const id = g.createImageData(W, H), col = [[0, 0, 0], [120, 84, 52], [232, 230, 226], [176, 170, 160], [190, 220, 250]]; for (let j = 0; j < W * H; j++) { const c = col[kind[j]], s = kind[j] === 4 ? 1 : 0.75 + 0.25 * D[j]; id.data[j * 4] = c[0] * s; id.data[j * 4 + 1] = c[1] * s; id.data[j * 4 + 2] = c[2] * s; id.data[j * 4 + 3] = 255; } g.putImageData(id, 0, 0); });
      if (E.fitView) E.fitView();
    });
    await p.waitForTimeout(400);
    // a light layer with one downlight; the stand-ins for SAM 3 (floor / ceiling / wall / window) and the depth model
    await ev(() => {
      const E = window.imageEditorInstance.E, R = window.__room; E.setTool("light_down"); const T = E.tools.light_down; T.down({}, 300, 60); T.up(); E.lights.done(); E.setTool("move");
      const png = (ks) => { const c = document.createElement("canvas"); c.width = 200; c.height = 150; const g = c.getContext("2d"), id = g.createImageData(200, 150); for (let y = 0; y < 150; y++) for (let x = 0; x < 200; x++) { const v = ks.includes(R.kind[Math.floor((y + 0.5) * 4) * R.W + Math.floor((x + 0.5) * 4)]) ? 255 : 0, o = (y * 200 + x) * 4; id.data[o] = id.data[o + 1] = id.data[o + 2] = v; id.data[o + 3] = 255; } g.putImageData(id, 0, 0); return c.toDataURL(); };
      E.segRequest = async (op, f) => { const k = { floor: [1], ceiling: [2], wall: [3], "window, glass door": [4] }[f.prompt]; return { masks: k ? [{ url: png(k) }] : [] }; };
      E.depth.ai = async () => ({ D: Float32Array.from(R.D), w: R.W, h: R.H });
      const L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"); E.setActive(E.S.layers.indexOf(L));
    });
    await ev(() => { const E = window.imageEditorInstance.E; E.ui.showTab && E.ui.showTab("pcProps"); E.refresh(); }); await p.waitForTimeout(400);
    await ev(() => document.querySelector('#ppLights [data-ltc="fit"]').click());
    await p.waitForFunction(() => { const L = window.imageEditorInstance.E.S.layers.find((x) => x.adj && x.adj.kind === "lights"); return L && L.adj.params.box; }, null, { timeout: 30000 });
    await p.waitForTimeout(400);
    const inkJs = `(c) => { const W = c.width, d = c.getContext("2d").getImageData(0, 0, W, c.height).data; let n = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; for (let i = 3; i < d.length; i += 4) if (d[i] > 100) { n++; const k = (i - 3) / 4, x = k % W, y = (k - x) / W; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return { n, x0, x1, y0, y1 }; }`;
    await ev((js) => { window.__ink = eval(js); window.__LL = () => window.imageEditorInstance.E.S.layers.find((x) => x.adj && x.adj.kind === "lights"); }, inkJs);
    // ✨ Fit grids: the window from SAM 3's mask is an opening on the back wall
    const f1 = await ev(() => {
      const P = window.__LL().adj.params, ops = P.openings || [], o = ops[0] || {}, m = o.face ? window.PCOpenings.sizeM(P.box, o) : null, ink = { x0: 1e9, x1: -1, y0: 1e9, y1: -1 }, R = window.__room;
      for (let j = 0; j < R.H; j++) for (let i = 0; i < R.W; i++) if (R.kind[j * R.W + i] === 4) { ink.x0 = Math.min(ink.x0, i); ink.x1 = Math.max(ink.x1, i); ink.y0 = Math.min(ink.y0, j); ink.y1 = Math.max(ink.y1, j); }
      const C = o.face ? window.PCOpenings.cornersPx(P.box, P.camfit, 800, 600, o).map(([x, y]) => [x * 800, y * 600]) : null;
      return { n: ops.length, face: o.face, kind: o.kind, src: o.src, glass: o.glass, m, C, ink, ui: !!document.querySelector("#ppLights [data-ltb-ops]") && document.querySelector("#ppLights [data-ltb-ops]").textContent };
    });
    const cx = (C) => [Math.min(...C.map((q) => q[0])), Math.max(...C.map((q) => q[0])), Math.min(...C.map((q) => q[1])), Math.max(...C.map((q) => q[1]))];
    check("✨ Fit grids with a 🪟 window surface: the box AND one glass window opening on its back wall from SAM 3's mask, where the window is on the picture (within 12 px); Properties ▸ 📦 counts it", f1.n === 1 && f1.face === "back" && f1.kind === "window" && f1.src === "sam" && f1.glass && f1.C && Math.abs(cx(f1.C)[0] - f1.ink.x0) < 12 && Math.abs(cx(f1.C)[1] - f1.ink.x1) < 12 && Math.abs(cx(f1.C)[2] - f1.ink.y0) < 12 && Math.abs(cx(f1.C)[3] - f1.ink.y1) < 12 && /1 window/.test(f1.ui || ""), f1);
    // the ☀ sun behind the back wall, 40° up: in through the window
    await ev(() => { const E = window.imageEditorInstance.E, L = window.__LL(); L.adj.params.sun = { on: true, height: 40, horizon: 180, lumens: 100000, kelvin: 5600, sky: 30 }; L.adj.params.opts = Object.assign({}, L.adj.params.opts, { beam: 0, dust: 0, dayBounce: 0, daylight: 150 }); E.lights.discard(); E.setActive(E.S.layers.indexOf(L)); E.setTool("light_down"); E.renderOptions(); });
    await p.waitForTimeout(300);
    const g1 = await ev(() => ["beam", "dust", "beamSoft", "dayBounce", "daylight"].filter((k) => document.querySelector(`#kxOpts [data-lt="${k}"]`)));
    check("the light tools' bar with a room box and the sun on: ✨ Beam, Particles, Feather, ↺ Patch (beside 🪟 Daylight)", g1.length === 5, g1);
    // the beam's middle in the air, and a spot on the left wall beside the patch (the box's own geometry)
    const set = (k, v) => ev(([k, v]) => { const E = window.imageEditorInstance.E, L = window.__LL(); E.setActive(E.S.layers.indexOf(L)); E.setTool("light_down"); E.renderOptions(); const el = document.querySelector(`#kxOpts [data-lt="${k}"]`); el.value = String(v); el.dispatchEvent(new Event("change")); return L.adj.params.opts[k]; }, [k, v]);
    const probe = () => ev(() => {
      const E = window.imageEditorInstance.E, P = window.__LL().adj.params, O = window.PCOpenings, C = window.PCLightCam, s0 = { el: 40, az: 180 };
      const bm = O.beams(P.box, P.openings, C.sunDir(s0.el, s0.az))[0]; if (!bm) return null;
      const cam = { fov: +P.camfit.fov, tilt: +P.camfit.tilt, hc: +P.camfit.hc }, mid = O.pxOf(cam, 800, 600, O.beamPt(bm, 0.5, 0.5, 0.45));
      const foot = O.beamPt(bm, 0, 0.5, 1), wall = window.PCRoomBox.onPx(P.box, cam, 800, 600, { face: "left", u: 0.85, v: 0.25, off: 0 });
      const c = E.flatten(), g = c.getContext("2d"), avg = (x, y, r) => { const d = g.getImageData(Math.round(x) - r, Math.round(y) - r, 2 * r, 2 * r).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return s / (d.length / 4) / 3; };
      const vari = (x, y, r) => { const d = g.getImageData(Math.round(x) - r, Math.round(y) - r, 2 * r, 2 * r).data; let s = 0, n = 0; for (let i = 4; i < d.length; i += 4) { s += Math.abs(d[i] - d[i - 4]); n++; } return s / n; };
      return { mid: [mid[0] * 800, mid[1] * 600], air: avg(mid[0] * 800, mid[1] * 600, 8), grain: vari(mid[0] * 800, mid[1] * 600, 14), wall: wall ? avg(wall.x * 800, wall.y * 600, 6) : null, wallAt: wall && [wall.x * 800, wall.y * 600], beams: E.lights.state() ? 1 : 0 };
    });
    const r0 = await probe(); await set("beam", 150); const r1 = await probe();
    check("✨ Beam 150: the air in the beam's middle (half way from the glass to the patch) is brighter than with 0", r0 && r1 && r1.air > r0.air + 6, { r0, r1 });
    await set("beam", 0); await set("dust", 3000); const r2 = await probe();
    check("Particles 3000 (Beam 0): specks in the beam - its middle gets grainy (bright dots), not just brighter", r2 && r2.grain > r0.grain + 0.8, { g0: r0.grain, g2: r2.grain });
    await set("dust", 0); await set("dayBounce", 200); const r3 = await probe();
    check("↺ Patch 200: the left wall beside the sun's patch is lit by its bounce (brighter than at 0)", r3 && r0.wall != null && r3.wall > r0.wall + 3, { w0: r0.wall, w3: r3.wall, at: r3.wallAt });
    const u = await ev(() => { const E = window.imageEditorInstance.E; E.undo(); return window.__LL().adj.params.opts.dayBounce; });
    check("each change is one undo step (↶ = ↺ Patch back to 0)", u === 0, u);
    // 3.296.0: a piece of furniture standing in front of the beam's middle (from the floor near the camera up past it) hides the beam there
    await set("dayBounce", 0); await set("dust", 0); await set("beam", 150);
    const fz = await ev((mid) => {
      const E = window.imageEditorInstance.E, L = window.__LL(), w = 200, h = 150, m = new Uint8Array(w * h), x0 = Math.floor(mid[0] / 800 * w) - 6, x1 = x0 + 12, y0 = Math.floor(mid[1] / 600 * h) - 8;
      for (let y = y0; y < h - 2; y++) for (let x = x0; x < x1; x++) m[y * w + x] = 255;
      L.adj.params = Object.assign({}, L.adj.params, { surfaces: (L.adj.params.surfaces || []).filter((q) => q.kind !== "furniture").concat([{ kind: "furniture", gloss: 0, mask: { w, h, b64: btoa(String.fromCharCode(...m)) } }]) });
      E.lights.discard(); E.refresh(); const FD = E.lights.furnDepth(L.adj.params, 800, 600); return FD ? FD.D[Math.floor(mid[1] / 600 * FD.gh) * FD.gw + Math.floor(mid[0] / 800 * FD.gw)] : null;
    }, r1.mid);
    const f150 = await probe(); await set("beam", 0); const f0 = await probe();
    check("a piece of furniture standing in front of the beam (its foot near the camera - " + (fz && fz.toFixed(2)) + " m off): the beam is hidden behind it (Beam 150 = Beam 0 there; without it +6 and more)", fz != null && fz < 4 && Math.abs(f150.air - f0.air) < 1.5, { fz, f150: f150.air, f0: f0.air, before: [r0.air, r1.air] });
    await ev(() => { const E = window.imageEditorInstance.E, L = window.__LL(); L.adj.params = Object.assign({}, L.adj.params, { surfaces: (L.adj.params.surfaces || []).filter((q) => q.kind !== "furniture") }); E.lights.discard(); E.refresh(); });
    await set("dayBounce", 80); await set("beam", 110); await set("dust", 600);
    await ev(() => { const E = window.imageEditorInstance.E; E.setTool("move"); E.drawOverlay(); }); await p.waitForTimeout(500);
    await p.screenshot({ path: "/tmp/ie3292.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
