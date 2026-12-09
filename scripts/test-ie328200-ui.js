#!/usr/bin/env node
/* bitGen Studio 3.282.0 in a REAL browser: 🖼 B3 - a text layer ON a face of the 📦 room box (pcboxlayers.js + pclivewarp.js): the room of
 * test-ie327500-ui fitted into a box; ⚙ Properties ▸ 📦 On the room box ▸ back wall (laid on it, still text), typed into (stays on the
 * wall), Across %, the box made taller (it follows), the floor, — (off). Screenshot /tmp/ie3282.png */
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
      E.openDoc(W, H, "ie3282.png", (g) => { const id = g.createImageData(W, H), col = [[0, 0, 0], [120, 84, 52], [232, 230, 226], [176, 170, 160]]; for (let j = 0; j < W * H; j++) { const c = col[kind[j]], s = 0.75 + 0.25 * D[j]; id.data[j * 4] = c[0] * s; id.data[j * 4 + 1] = c[1] * s; id.data[j * 4 + 2] = c[2] * s; id.data[j * 4 + 3] = 255; } g.putImageData(id, 0, 0); });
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
    const LL = "E.S.layers.find((x) => x.adj && x.adj.kind === \"lights\")";
    await ev(() => document.querySelector('#ppLights [data-ltc="fit"]').click());
    await p.waitForFunction(() => { const L = window.imageEditorInstance.E.S.layers.find((x) => x.adj && x.adj.kind === "lights"); return L && L.adj.params.box; }, null, { timeout: 30000 });
    await p.waitForTimeout(400);
    const inkJs = `(c) => { const W = c.width, d = c.getContext("2d").getImageData(0, 0, W, c.height).data; let n = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; for (let i = 3; i < d.length; i += 4) if (d[i] > 100) { n++; const k = (i - 3) / 4, x = k % W, y = (k - x) / W; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return { n, x0, x1, y0, y1 }; }`;
    await ev((js) => { window.__ink = eval(js); }, inkJs);
    // a text layer, then ⚙ Properties ▸ 📦 On the room box ▸ back wall
    const f1 = await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = window.PCDoc, T = E.makeLayer("EXIT", S.w, S.h, "text");
      T.text = Object.assign({}, D.TEXT_DEFAULT, { str: "EXIT", x: 100, y: 500, size: 80, weight: 700, font: "DejaVu Sans", color: "#20c040", align: "left" });
      D.rasterize(T); E.addLayer(T, "EXIT"); E.setActive(S.layers.indexOf(T)); E.ui.showTab && E.ui.showTab("pcProps"); E.refresh();
      const sel = document.querySelector('#ppBoxOn [data-pbl="face"]'), opts = sel ? [...sel.options].map((o) => o.value) : null;
      sel.value = "back"; sel.dispatchEvent(new Event("change")); E.refresh();
      const L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"), bk = L.adj.params.grids.find((g) => g.face === "back").pts.map(([x, y]) => [x * 800, y * 600]);
      const ink = window.__ink(T.canvas), txt = T.text;
      return { opts, on: txt.boxOn, mesh: !!(txt.mesh && txt.mesh.P.length === 169), type: T.type, ink, bk, fields: ["u", "v", "w", "off"].filter((k) => !document.querySelector(`#ppBoxOn [data-pbl="${k}"]`)) };
    });
    const inQuad = (b, q) => { const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]); return b.n > 50 && b.x0 >= Math.min(...xs) - 2 && b.x1 <= Math.max(...xs) + 2 && b.y0 >= Math.min(...ys) - 2 && b.y1 <= Math.max(...ys) + 2; };
    check("⚙ Properties ▸ 📦 On the room box: On ▾ lists the box's faces; ▮ back wall = the text laid on it (a 13 x 13 live lattice), still a TEXT layer", f1.opts && f1.opts.join() === ",floor,ceiling,back,left,right" && f1.on && f1.on.face === "back" && f1.mesh && f1.type === "text" && f1.fields.length === 0, f1);
    check("…its letters ON the back wall (inside the wall's grid on the picture), in the middle of it", inQuad(f1.ink, f1.bk) && Math.abs((f1.ink.x0 + f1.ink.x1) / 2 - (Math.min(...f1.bk.map((p) => p[0])) + Math.max(...f1.bk.map((p) => p[0]))) / 2) < 30, { ink: f1.ink, bk: f1.bk });
    // typed into: still on the wall, wider
    const f2 = await ev(() => { const E = window.imageEditorInstance.E, D = window.PCDoc, T = E.S.layers.find((x) => x.name === "EXIT"), w0 = window.__ink(T.canvas); T.text.str = "EXIT HERE"; if (window.PCLiveWarp.dirty) window.PCLiveWarp.dirty(T); D.rasterize(T); const w1 = window.__ink(T.canvas); return { w0: w0.x1 - w0.x0, w1: w1.x1 - w1.x0, h0: w0.y1 - w0.y0, h1: w1.y1 - w1.y0, mesh: T.text.mesh.P.length }; });
    check("typed into (EXIT -> EXIT HERE): still text on the wall - the same width there (1.8 m), the letters smaller to fit", f2.mesh === 169 && Math.abs(f2.w1 - f2.w0) < 8 && f2.h1 < f2.h0, f2);
    // Across / Width typed; the box made taller: it moves with the wall
    const f3 = await ev(() => {
      const E = window.imageEditorInstance.E, T = E.S.layers.find((x) => x.name === "EXIT"); E.setActive(E.S.layers.indexOf(T)); E.refresh();
      const el = document.querySelector('#ppBoxOn [data-pbl="u"]'); el.value = "25"; el.dispatchEvent(new Event("change")); const a = window.__ink(T.canvas);
      const L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"); E.setActive(E.S.layers.indexOf(L)); E.setTool("light_box"); const RB = window.PCRoomBox, P = L.adj.params, c7 = RB.cornersPx(P.box, P.camfit, 800, 600)[7], TT = E.tools.light_box;
      TT.down({ shiftKey: true }, c7[0] * 800, c7[1] * 600); TT.move({ shiftKey: true }, c7[0] * 800, c7[1] * 600 - 40); TT.up(); const b = window.__ink(T.canvas);
      return { u: T.text.boxOn.u, a, b, H0: P.box.H, H1: L.adj.params.box.H };
    });
    check("Across 25 %: it moves left along the wall; the box made taller (a corner dragged): the text moves with the wall (redrawn)", f3.u === 0.25 && f3.H1 > f3.H0 + 0.1 && (f3.a.x0 !== f3.b.x0 || f3.a.y0 !== f3.b.y0 || f3.a.y1 !== f3.b.y1), f3);
    // the floor: its top away; then — = off the box
    const f4 = await ev(() => {
      const E = window.imageEditorInstance.E, T = E.S.layers.find((x) => x.name === "EXIT"); E.setActive(E.S.layers.indexOf(T)); E.refresh();
      let s = document.querySelector('#ppBoxOn [data-pbl="face"]'); s.value = "floor"; s.dispatchEvent(new Event("change")); const fl = window.__ink(T.canvas), L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"), fq = L.adj.params.grids.find((g) => g.face === "floor").pts.map(([x, y]) => [x * 800, y * 600]); E.refresh();
      s = document.querySelector('#ppBoxOn [data-pbl="face"]'); s.value = ""; s.dispatchEvent(new Event("change"));
      return { fl, fq, on: T.text.boxOn || null, mesh: T.text.mesh || null, flat: window.__ink(T.canvas) };
    });
    check("On ▾ floor: on the floor (below the horizon, inside the floor's grid); — : off the box, a plain text layer again", f4.fl.n > 50 && f4.fl.y0 > 600 * 0.52 && inQuad(f4.fl, f4.fq.map(([x, y]) => [x, Math.min(y, 1e5)])) && !f4.on && !f4.mesh && f4.flat.n > 50, f4);
    await ev(() => { const E = window.imageEditorInstance.E, T = E.S.layers.find((x) => x.name === "EXIT"); E.setActive(E.S.layers.indexOf(T)); E.refresh(); const s = document.querySelector('#ppBoxOn [data-pbl="face"]'); s.value = "left"; s.dispatchEvent(new Event("change")); E.setTool("light_box"); E.drawOverlay(); }); await p.waitForTimeout(500);
    await p.screenshot({ path: "/tmp/ie3282.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
