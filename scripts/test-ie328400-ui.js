#!/usr/bin/env node
/* bitGen Studio 3.284.0 in a REAL browser: 🚪 B4 - doors / windows in the 📦 room box (pcopenings.js): the room of test-ie328200-ui with a
 * bright window painted on its back wall; ✨ Fit grids (SAM 3 stand-in: its 🪟 window mask) builds the box AND the window opening; the 📦
 * tool's 🪟 Window (a dragged rectangle) / 🚪 Door (a click = a standard door on the floor), W typed on its bar, dragged along its wall,
 * Del; a wall light clicked onto the window is pushed off it; a text laid over the window is pushed off it; 🪟 Daylight lights the floor
 * in front of the window. Screenshot /tmp/ie3284.png */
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
    // the 📦 tool: its bar has 🚪 Door / 🪟 Window; a 🪟 Window dragged on the right part of the back wall
    const f2 = await ev(() => {
      const E = window.imageEditorInstance.E, L = window.__LL(); E.setActive(E.S.layers.indexOf(L)); E.setTool("light_box"); E.renderOptions();
      const bar = ["arm_door", "arm_window"].filter((k) => document.querySelector(`#kxOpts [data-op="${k}"]`));
      document.querySelector('#kxOpts [data-op="arm_window"]').click();
      const P = L.adj.params, RB = window.PCRoomBox, a = RB.onPx(P.box, P.camfit, 800, 600, { face: "back", u: 0.78, v: 0.35, off: 0 }), b = RB.onPx(P.box, P.camfit, 800, 600, { face: "back", u: 0.93, v: 0.7, off: 0 }), T = E.tools.light_box;
      window.__dbg = { arm: E.openings.state().arm, hitAt: E.lights.hitAt(a.x * 800, a.y * 600), hit: window.PCOpenings.hit(P.box, P.camfit, 800, 600, window.PCOpenings.list(P), a.x, a.y), tool: E.S.tool };
      T.down({}, a.x * 800, a.y * 600); T.move({}, (a.x + b.x) / 2 * 800, (a.y + b.y) / 2 * 600); const mid = !!(E.openings.state().drag); window.__dbg.after = E.openings.state(); T.move({}, b.x * 800, b.y * 600); T.up();
      const ops = window.__LL().adj.params.openings, o = ops[1] || {};
      return { bar, mid, n: ops.length, o, pick: E.openings.state().pick, fields: ["kind", "w", "h", "sill", "glass", "del"].filter((k) => !document.querySelector(`#kxOpts [data-op="${k}"]`)) };
    });
    check("📦 tool: 🚪 Door / 🪟 Window on its bar; 🪟 Window + a rectangle dragged on the back wall = a second (drawn) window there, picked - W / H / Sill / glass / 🗑 on the bar", f2.bar.length === 2 && f2.mid && f2.n === 2 && f2.o.face === "back" && f2.o.kind === "window" && f2.o.src === "drawn" && Math.abs(f2.o.u0 - 0.78) < 0.02 && Math.abs(f2.o.v1 - 0.7) < 0.02 && f2.pick === 1 && f2.fields.length === 0, f2);
    const f3 = await ev(() => {
      const E = window.imageEditorInstance.E, el = document.querySelector('#kxOpts [data-op="w"]'); el.value = "0.5"; el.dispatchEvent(new Event("change"));
      const P = window.__LL().adj.params, w1 = window.PCOpenings.sizeM(P.box, P.openings[1]).w, u0 = P.openings[1].u0;
      const C = window.PCOpenings.cornersPx(P.box, P.camfit, 800, 600, P.openings[1]), m = [(C[0][0] + C[2][0]) / 2 * 800, (C[0][1] + C[2][1]) / 2 * 600], T = E.tools.light_box;
      T.down({}, m[0], m[1]); T.move({}, m[0] - 40, m[1]); T.up();
      const P2 = window.__LL().adj.params; return { w1, u0, u1: P2.openings[1].u0, v0a: P.openings[1].v0, v0b: P2.openings[1].v0 };
    });
    check("W m typed 0.5 = 0.5 m wide (about its middle); dragged 40 px left = it slides along the back wall (one undo step each)", Math.abs(f3.w1 - 0.5) < 0.011 && f3.u1 < f3.u0 - 0.02 && Math.abs(f3.v0a - f3.v0b) < 0.03, f3);
    // 🚪 Door: a click on the left wall = a standard door standing on the floor
    const f4 = await ev(() => {
      const E = window.imageEditorInstance.E, P = window.__LL().adj.params, RB = window.PCRoomBox; document.querySelector('#kxOpts [data-op="arm_door"]').click();
      const q = RB.onPx(P.box, P.camfit, 800, 600, { face: "left", u: 0.8, v: 0.4, off: 0 }), T = E.tools.light_box; T.down({}, q.x * 800, q.y * 600); T.up();
      const ops = window.__LL().adj.params.openings, d = ops[2] || {}; return { n: ops.length, d, m: d.face ? window.PCOpenings.sizeM(P.box, d) : null };
    });
    check("🚪 Door + a click on the left wall = a standard door (0.9 x 2.05 m) standing on the floor, no glass", f4.n === 3 && f4.d.face === "left" && f4.d.kind === "door" && f4.d.v0 === 0 && f4.m.w === 0.9 && f4.m.h === 2.05 && f4.d.glass === false, f4);
    const f5 = await ev(() => { const E = window.imageEditorInstance.E, T = E.tools.light_box; T.key({ key: "Delete" }); return { n: window.__LL().adj.params.openings.length, kinds: window.__LL().adj.params.openings.map((o) => o.kind).join() }; });
    check("Del removes the picked one (the door)", f5.n === 2 && f5.kinds === "window,window", f5);
    // a wall light clicked onto the first window: pushed off it
    const f6 = await ev(() => {
      const E = window.imageEditorInstance.E, P = window.__LL().adj.params, o = P.openings[0], q = window.PCRoomBox.onPx(P.box, P.camfit, 800, 600, { face: "back", u: (o.u0 + o.u1) / 2, v: o.v0 + 0.8 * (o.v1 - o.v0), off: 0 }), m = [q.x * 800, q.y * 600];   // its upper part (its middle is at eye level - the horizon line's handle)
      E.setTool("light_wall"); const T = E.tools.light_wall; T.down({}, m[0], m[1]); T.up(); E.lights.done();
      const L = window.__LL().adj.params.lights.slice(-1)[0]; return { on: L.on, o, inside: L.on && L.on.face === o.face && L.on.u > o.u0 && L.on.u < o.u1 && L.on.v > o.v0 && L.on.v < o.v1 };
    });
    check("a wall light clicked onto the window sits on the back wall just OFF it (nothing goes on a window)", f6.on && f6.on.face === "back" && !f6.inside && Math.min(Math.abs(f6.on.u - f6.o.u0), Math.abs(f6.on.u - f6.o.u1), Math.abs(f6.on.v - f6.o.v0), Math.abs(f6.on.v - f6.o.v1)) < 0.1, f6);
    // a text laid on the back wall over the window: pushed off it
    const f7 = await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = window.PCDoc, T = E.makeLayer("EXIT", S.w, S.h, "text");
      T.text = Object.assign({}, D.TEXT_DEFAULT, { str: "EXIT", x: 100, y: 500, size: 80, weight: 700, font: "DejaVu Sans", color: "#20c040", align: "left" });
      D.rasterize(T); E.addLayer(T, "EXIT"); E.setActive(S.layers.indexOf(T)); E.ui.showTab && E.ui.showTab("pcProps"); E.refresh();
      const P = window.__LL().adj.params, o = P.openings[0], sel = document.querySelector('#ppBoxOn [data-pbl="face"]'); sel.value = "back"; sel.dispatchEvent(new Event("change")); E.refresh();
      for (const [k, v] of [["w", 0.8], ["u", (o.u0 + o.u1) / 2 * 100], ["v", (o.v0 + o.v1) / 2 * 100]]) { const el = document.querySelector(`#ppBoxOn [data-pbl="${k}"]`); el.value = String(v); el.dispatchEvent(new Event("change")); E.refresh(); }
      const C = window.PCOpenings.cornersPx(P.box, P.camfit, 800, 600, o).map(([x, y]) => [x * 800, y * 600]);
      return { ink: window.__ink(T.canvas), C, on: T.text.boxOn, o };
    });
    const ov = (a, C) => { const b = cx(C); return Math.max(0, Math.min(a.x1, b[1]) - Math.max(a.x0, b[0])) * Math.max(0, Math.min(a.y1, b[3]) - Math.max(a.y0, b[2])); };
    check("a text laid on the back wall with Across / Up at the window's middle is pushed just off the window (its letters beside it, none over the glass)", f7.ink.n > 50 && ov(f7.ink, f7.C) < 30 && !(f7.on.u > f7.o.u0 && f7.on.u < f7.o.u1 && f7.on.v > f7.o.v0 && f7.on.v < f7.o.v1), f7);
    // 🪟 Daylight: the floor in front of the window
    const lum = async (dl) => ev((dl) => {
      const E = window.imageEditorInstance.E, L = window.__LL(); E.setActive(E.S.layers.indexOf(L)); E.setTool("light_down"); E.renderOptions();
      const el = document.querySelector('#kxOpts [data-lt="daylight"]'); if (!el) return null; el.value = String(dl); el.dispatchEvent(new Event("change"));
      const P = L.adj.params, o = P.openings[0], RB = window.PCRoomBox, q = RB.onPx(P.box, P.camfit, 800, 600, { face: "floor", u: (o.u0 + o.u1) / 2 * (P.box.L ? 1 : 1), v: 0.93, off: 0 });
      const c = E.flatten(), d = c.getContext("2d").getImageData(Math.round(q.x * 800) - 6, Math.round(q.y * 600) - 6, 12, 12).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2];
      return { s: s / (d.length / 4) / 3, at: [q.x * 800, q.y * 600], v: P.opts.daylight };
    }, dl);
    const d0 = await lum(0), d1 = await lum(150);
    check("🪟 Daylight on the light tools' bar (with glass openings): 150 lights the floor in front of the window well above 0", d0 && d1 && d1.s > d0.s + 12 && d1.v === 150, { d0, d1 });
    await ev(() => { const E = window.imageEditorInstance.E, L = window.__LL(); E.setActive(E.S.layers.indexOf(L)); E.setTool("light_box"); E.openings.pick(1); E.drawOverlay(); }); await p.waitForTimeout(500);
    await p.screenshot({ path: "/tmp/ie3284.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
