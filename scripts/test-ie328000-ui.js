#!/usr/bin/env node
/* bitGen Studio 3.280.0 in a REAL browser: 💡 B2 - lights ON a face of the 📦 room box + an offset (pclights.js + pcroombox.js). The room
 * of test-ie327500-ui fitted into a box: a pendant clicked in (0.6 m below the ceiling, its wash from there), dragged over the ceiling,
 * the top bar's Off m, the box made taller (it stays below its ceiling), a wall light on the left wall (8 cm off), On ▾ floor / —,
 * a 3.279 light moved onto the box. Screenshot /tmp/ie3280.png */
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
      E.openDoc(W, H, "ie3280.png", (g) => { const id = g.createImageData(W, H), col = [[0, 0, 0], [120, 84, 52], [232, 230, 226], [176, 170, 160]]; for (let j = 0; j < W * H; j++) { const c = col[kind[j]], s = 0.75 + 0.25 * D[j]; id.data[j * 4] = c[0] * s; id.data[j * 4 + 1] = c[1] * s; id.data[j * 4 + 2] = c[2] * s; id.data[j * 4 + 3] = 255; } g.putImageData(id, 0, 0); });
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
    // a pendant clicked where it should hang (0.6 m below the ceiling, half-way across, 60 % back)
    const f1 = await ev(() => {
      const E = window.imageEditorInstance.E, RB = window.PCRoomBox, L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"), P = L.adj.params, q = RB.onPx(P.box, P.camfit, 800, 600, { face: "ceiling", u: 0.5, v: 0.6, off: 0.6 });
      E.setActive(E.S.layers.indexOf(L)); E.setTool("light_hanging"); const T = E.tools.light_hanging; T.down({}, q.x * 800, q.y * 600); T.up();
      const P2 = L.adj.params, k = P2.lights.length - 1, l = P2.lights[k], ws = E.lights.washFrom(L);
      return { on: l.on, ax: l.ay, y: l.y, pu: l.pu, H: P2.box.H, ws: ws.map((w) => Math.round(w[1] * 1000) / 1000), k };
    });
    check("a pendant clicked into the box: ON the ceiling, 0.6 m below it (on = {ceiling, u 0.5, v 0.6, off 0.6}); drawn below where it is fixed", f1.on && f1.on.face === "ceiling" && Math.abs(f1.on.off - 0.6) < 1e-9 && Math.abs(f1.on.u - 0.5) < 0.01 && Math.abs(f1.on.v - 0.6) < 0.01 && f1.y > f1.ax + 0.05 && f1.pu != null, f1);
    check("…its light washes the walls from where it hangs: H - 0.6 m (down + up cones)", f1.ws.filter((y) => Math.abs(y - (f1.H - 0.6)) < 1e-3).length === 2, f1);
    // dragged: it slides over the ceiling at its height
    const f2 = await ev((k) => {
      const E = window.imageEditorInstance.E, L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"), l = L.adj.params.lights[k], T = E.tools.light_hanging, x = l.x * 800, y = l.y * 600;
      E.lights.state().sel = k; T.down({}, x, y); T.move({}, x + 60, y + 15); T.up(); const l2 = L.adj.params.lights[k];
      return { on0: l.on, on1: l2.on, x: l2.x * 800, y: l2.y * 600, tx: x + 60, ty: y + 15 };
    }, f1.k);
    check("dragged: it slides over the ceiling at its 0.6 m (u / v change, the face and offset stay), on the pointer", f2.on1.face === "ceiling" && f2.on1.off === 0.6 && (f2.on1.u !== f2.on0.u || f2.on1.v !== f2.on0.v) && Math.hypot(f2.x - f2.tx, f2.y - f2.ty) < 2, f2);
    // the top bar's Off m: 1.0 m
    const f3 = await ev((k) => {
      const E = window.imageEditorInstance.E, L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"); E.lights.state().sel = k; E.renderOptions();
      const face = document.querySelector('#kxOpts [data-lt="onFace"]'), el = document.querySelector('#kxOpts [data-lt="onOff"]'), y0 = L.adj.params.lights[k].y; el.value = "1"; el.dispatchEvent(new Event("change"));
      const l = L.adj.params.lights[k]; return { face: face && face.value, opts: face ? [...face.options].map((o) => o.value) : null, off: l.on.off, y0, y1: l.y, ws: E.lights.washFrom(L).map((w) => Math.round(w[1] * 1000) / 1000), H: L.adj.params.box.H };
    }, f1.k);
    check("the top bar: On ▾ (—, floor, ceiling, back, left, right) shows ceiling; Off m = 1 -> it hangs lower on the picture, its wash from H - 1 m", f3.face === "ceiling" && f3.opts.join() === ",floor,ceiling,back,left,right" && f3.off === 1 && f3.y1 > f3.y0 + 0.02 && f3.ws.filter((y) => Math.abs(y - (f3.H - 1)) < 1e-3).length === 2, f3);
    // the box made taller (Shift-drag a ceiling corner): it stays 1 m below the new ceiling
    const f4 = await ev((k) => {
      const E = window.imageEditorInstance.E, RB = window.PCRoomBox, L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"), P = L.adj.params, c6 = RB.cornersPx(P.box, P.camfit, 800, 600)[6], T = E.tools.light_hanging;
      T.down({ shiftKey: true }, c6[0] * 800, c6[1] * 600); T.move({ shiftKey: true }, c6[0] * 800, c6[1] * 600 - 30); T.up();
      const P2 = L.adj.params, l = P2.lights[k]; return { H0: P.box.H, H1: P2.box.H, on: l.on, ws: E.lights.washFrom(L).map((w) => Math.round(w[1] * 1000) / 1000) };
    }, f1.k);
    check("the box made taller: the pendant stays 1 m below ITS ceiling (its share of the room kept)", f4.H1 > f4.H0 + 0.1 && f4.on.off === 1 && f4.ws.filter((y) => Math.abs(y - (f4.H1 - 1)) < 2e-3).length === 2, f4);
    // a wall light clicked on the left wall: 8 cm off it
    const f5 = await ev(() => {
      const E = window.imageEditorInstance.E, RB = window.PCRoomBox, L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"), P = L.adj.params, q = RB.onPx(P.box, P.camfit, 800, 600, { face: "left", u: 0.7, v: 0.6, off: 0 });
      E.setTool("light_wall"); const T = E.tools.light_wall; T.down({}, q.x * 800, q.y * 600); T.up();
      const P2 = L.adj.params, k = P2.lights.length - 1, l = P2.lights[k], g = l.wg ? P2.grids[l.wg.i] : null, w = RB.onPoint(P2.box, l.on), lw = RB.local(P2.box, w);
      return { k, on: l.on, wgFace: g && g.face, a: lw[0] - P2.box.x0 };
    });
    check("a wall light clicked on the left wall: ON it, 8 cm off it, on its wall grid (wg) too", f5.on && f5.on.face === "left" && f5.on.off === 0.08 && f5.wgFace === "left" && Math.abs(f5.a - 0.08) < 1e-6, f5);
    // On ▾ floor, then — (free)
    const f6 = await ev((k) => {
      const E = window.imageEditorInstance.E, L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"); E.lights.state().sel = k; E.renderOptions();
      const sel = document.querySelector('#kxOpts [data-lt="onFace"]'); sel.value = "floor"; sel.dispatchEvent(new Event("change"));
      const l1 = JSON.parse(JSON.stringify(L.adj.params.lights[k]));
      const sel2 = document.querySelector('#kxOpts [data-lt="onFace"]'); sel2.value = ""; sel2.dispatchEvent(new Event("change"));
      const l2 = L.adj.params.lights[k]; return { on1: l1.on, wg1: !!l1.wg, on2: l2.on || null, wg2: l2.wg || null, pu2: l2.pu == null };
    }, f5.k);
    check("On ▾ floor: a floor lamp 0.8 m above the floor (no wall grid); On ▾ — : a free light on the picture (no on, wg, pu)", f6.on1 && f6.on1.face === "floor" && f6.on1.off === 0.8 && !f6.wg1 && !f6.on2 && !f6.wg2 && f6.pu2, f6);
    // a 3.279 light (on the plane by pu / pv, no on) is moved onto the box when the layer is opened
    const f7 = await ev(() => {
      const E = window.imageEditorInstance.E, RB = window.PCRoomBox, PLs = window.PCLights, L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"), P = L.adj.params, q = RB.onPx(P.box, P.camfit, 800, 600, { face: "ceiling", u: 0.25, v: 0.5, off: 0 });
      const uv = PLs.toPlane(PLs.planeOf(P.plane), q.x, q.y), old = { type: "spot", kind: "down", kelvin: 3000, lumens: 700, height: 4, reach: 55, cone: 70, aim: [0, 1], x: q.x, y: q.y, pu: uv[0], pv: uv[1], show: "glow" };
      P.lights.push(old); const i = P.lights.length - 1; E.lights.discard(); const s = E.lights.begin();
      return { on: s.lights[i].on, pu: old.pu != null };
    });
    check("a 3.279 downlight (pu / pv, no on) is put ON the box's ceiling when the layer is opened", f7.on && f7.on.face === "ceiling" && f7.on.off === 0 && f7.pu, f7);
    await ev(() => { const E = window.imageEditorInstance.E; E.setTool("light_hanging"); E.drawOverlay(); }); await p.waitForTimeout(600);
    await p.screenshot({ path: "/tmp/ie3280.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
