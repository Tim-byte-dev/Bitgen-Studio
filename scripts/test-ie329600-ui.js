#!/usr/bin/env node
/* bitGen Studio 3.296.0 in a REAL browser: Tim's fixes - 🧱 a drawn blocker's handles (corner = resize, ● = move, ▲ = height, one undo
 * step each), a 💡 lamp blocked by a box (its shadow on the ground), the 🪧 sign's light moved (its glow follows). The dark park of
 * test-ie329500-ui. Screenshot /tmp/ie3296.png. */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.lights && window.PCDapple, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, W = 800, H = 600;
      E.openDoc(W, H, "ie3296.png", (g) => { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#33502a"); gr.addColorStop(0.5, "#2a4020"); gr.addColorStop(0.55, "#4a3f2c"); gr.addColorStop(1, "#564832"); g.fillStyle = gr; g.fillRect(0, 0, W, H); });
      if (E.fitView) E.fitView();
      E.setTool("light_down"); const T = E.tools.light_down; T.down({}, 700, 80); T.up(); E.lights.done();
      const L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"); L.adj.params.sun = { on: true, height: 35, horizon: 180, lumens: 700, kelvin: 5600, sky: 20 };
      L.adj.params.lights = []; E.lights.discard(); E.setActive(E.S.layers.indexOf(L)); E.setTool("light_down"); E.renderOptions();
      window.__LL = () => E.S.layers.find((x) => x.adj && x.adj.kind === "lights");
    });
    await p.waitForTimeout(400);
    const W2 = (x, y, z) => ev(([x, y, z]) => { const P = window.__LL().adj.params, C = window.PCLightCam, cf = P.camfit, K = C.camOf(cf, 800, 600), q = C.project(K, C.toCam(K, [x, y, z], cf.hc)); return [q[0] * 800, q[1] * 600]; }, [x, y, z]);
    const lum = (x, y, r) => ev(([x, y, r]) => { const E = window.imageEditorInstance.E, d = E.flatten().getContext("2d").getImageData(Math.round(x) - r, Math.round(y) - r, 2 * r, 2 * r).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return s / (d.length / 4) / 3; }, [x, y, r || 5]);
    const tool = (t) => ev((t) => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.indexOf(window.__LL())); E.setTool(t); E.renderOptions(); }, t);
    const drag = (t, a, b) => ev(([t, a, b]) => { const E = window.imageEditorInstance.E, T = E.tools[t]; T.down({}, a[0], a[1]); for (let k = 1; k <= 4; k++) T.move({}, a[0] + (b[0] - a[0]) * k / 4, a[1] + (b[1] - a[1]) * k / 4); T.up(); }, [t, a, b]);
    // a box 9 .. 10 m off (a click), then its handles
    await tool("light_down"); await ev(() => document.querySelector('#kxOpts [data-lt="blkArm_box"]').click());
    const at = await W2(0, 0, 10); await drag("light_down", at, at);
    const H0 = await ev(() => window.imageEditorInstance.E.lights.blkPx());
    check("the picked blocker shows its handles on the canvas: 4 corners, ● centre, ▲ top", H0.length === 6 && ["c0", "c1", "c2", "c3", "centre", "top"].every((k) => H0.some((q) => q.part === k)), H0.map((q) => q.part));
    const q0 = await ev(() => window.__LL().adj.params.blockers[0]), c2 = H0.find((q) => q.part === "c2"), to2 = await W2(q0.b[0] + 1, 0, q0.b[1] + 1);
    await drag("light_down", [c2.x, c2.y], to2);
    const q1 = await ev(() => window.__LL().adj.params.blockers[0]);
    check("dragging its far-right corner 1 m out (x and z): the box grows there, its opposite corner stays", Math.abs(q1.b[0] - (q0.b[0] + 1)) < 0.08 && Math.abs(q1.b[1] - (q0.b[1] + 1)) < 0.12 && JSON.stringify(q1.a) === JSON.stringify(q0.a), { q0, q1 });
    const tp = (await ev(() => window.imageEditorInstance.E.lights.blkPx())).find((q) => q.part === "top");
    await drag("light_down", [tp.x, tp.y], [tp.x, tp.y - 60]);
    const q2 = await ev(() => window.__LL().adj.params.blockers[0]);
    check("dragging its ▲ top up 60 px: taller", q2.h > q1.h + 0.5, { h1: q1.h, h2: q2.h });
    const ce = (await ev(() => window.imageEditorInstance.E.lights.blkPx())).find((q) => q.part === "centre"), ce2 = await W2((q2.a[0] + q2.b[0]) / 2 - 2, 0, (q2.a[1] + q2.b[1]) / 2);
    await drag("light_down", [ce.x, ce.y], ce2);
    const q3 = await ev(() => window.__LL().adj.params.blockers[0]);
    check("dragging its ● centre 2 m left: it moves whole (same size)", Math.abs(q3.a[0] - (q2.a[0] - 2)) < 0.1 && Math.abs((q3.b[0] - q3.a[0]) - (q2.b[0] - q2.a[0])) < 0.01, { q2, q3 });
    const u = await ev(() => { const E = window.imageEditorInstance.E; E.undo(); return window.__LL().adj.params.blockers[0]; });
    check("each drag is one undo step (↶ = back where it was before the move)", Math.abs(u.a[0] - q2.a[0]) < 0.01 && u.h === q2.h, u);
    // a lamp behind a low box: the sun off, the box 1.5 m high from z 9.5 to 10.5, a bulb 2.5 m up at z 11 straight behind it
    await ev(() => { const L = window.__LL(); L.adj.params.sun = Object.assign({}, L.adj.params.sun, { on: false }); L.adj.params.blockers = [{ id: "bx", kind: "box", a: [-1, 9.5], b: [1, 10.5], h: 1.5, ridge: 0 }]; window.imageEditorInstance.E.lights.discard(); });
    await tool("light_bulb");
    const bulb = await W2(0, 2.5, 11);
    await ev(([x, y]) => { const E = window.imageEditorInstance.E, T = E.tools.light_bulb; T.down({}, x, y); T.up(); const L = window.imageEditorInstance.E.lights.state().lights.slice(-1)[0]; L.reach = 200; L.lumens = 6000; L.mh = 2.5; E.lights.done(); }, bulb);
    const sh = await W2(0, 0, 8.4), side = await W2(2.6, 0, 8.4);
    const withBox = [await lum(...sh, 4), await lum(...side, 4)];
    await ev(() => { const L = window.__LL(); L.adj.params = Object.assign({}, L.adj.params, { blockers: [] }); window.imageEditorInstance.E.lights.discard(); window.imageEditorInstance.E.refresh(); });
    await tool("light_down"); const noBox = [await lum(...sh, 4), await lum(...side, 4)];
    check("a lamp behind a low box: the box throws the LAMP's shadow on the ground in front of it (darker than without the box), beside it about the same", withBox[0] < noBox[0] - 3 && Math.abs(withBox[1] - noBox[1]) < 2.5, { withBox, noBox, sh, side });
    const mh = await ev(() => { const E = window.imageEditorInstance.E, L = window.__LL(); L.adj.params = Object.assign({}, L.adj.params, { blockers: [{ id: "bx", kind: "box", a: [-1, 9.5], b: [1, 10.5], h: 1.5, ridge: 0 }] }); E.lights.discard(); E.setTool("light_bulb"); E.renderOptions(); const s2 = E.lights.state(); s2.sel = s2.lights.length - 1; E.renderOptions(); return !!document.querySelector('#kxOpts [data-lt="mh"]'); });
    check("the lamp's bar has H m (its height above the ground) once there are blockers", mh, mh);
    // the 🪧 sign: a text, backlit, its light dragged 120 px right
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = window.PCDoc, T = E.makeLayer("OPEN", S.w, S.h, "text");
      T.text = Object.assign({}, D.TEXT_DEFAULT, { str: "OPEN", x: 300, y: 170, size: 90, weight: 700, font: "DejaVu Sans", color: "#f0e0c0", align: "left" }); D.rasterize(T); E.addLayer(T, "OPEN");
      const d = T.canvas.getContext("2d").getImageData(0, 0, S.w, S.h).data; let hit = null; for (let i = 3; i < d.length && !hit; i += 4) if (d[i] > 200) hit = [((i - 3) / 4) % S.w, Math.floor((i - 3) / 4 / S.w)];   // a pixel of the letters
      E.setActive(S.layers.indexOf(window.__LL())); E.setTool("light_sign"); E.renderOptions(); const Tl = E.tools.light_sign; Tl.down({}, hit[0] + 2, hit[1] + 2); Tl.up(); E.lights.done(); window.__hit = hit;
    });
    await tool("light_sign");
    const s0 = await ev(() => { const s2 = window.imageEditorInstance.E.lights.state(), i = s2.lights.findIndex((q) => q.type === "sign"); s2.sel = i; const L = s2.lights[i]; if (!L) return null; const xy = window.imageEditorInstance.E.lights.signXY(L); return { x: xy[0], y: xy[1], i }; });   // its dot: the sign's middle
    const rgt0 = await lum(s0.x + 230, s0.y, 8), lft0 = await lum(s0.x - 130, s0.y + 30, 8);
    await drag("light_sign", [s0.x, s0.y], [s0.x + 120, s0.y]);
    const sg = await ev(() => { const E = window.imageEditorInstance.E, L = window.__LL().adj.params.lights.find((q) => q.type === "sign"); E.renderOptions(); return { ox: L.ox, oy: L.oy, dot: E.lights.signXY(L), centre: !!document.querySelector('#kxOpts [data-lt="signCentre"]') }; });
    const rgt1 = await lum(s0.x + 230, s0.y, 8), lft1 = await lum(s0.x - 130, s0.y + 30, 8);
    check("the 🪧 sign's light dragged 120 px right: its offset kept (0.15 across), its dot moved with it, ↺ centre on the bar; its glow spills toward it - brighter on the right of the sign, the left as it was (still lit from the letters)",
      sg && Math.abs(sg.ox - 0.15) < 0.01 && Math.abs(sg.oy) < 0.01 && Math.abs(sg.dot[0] - (s0.x + 120)) < 2 && sg.centre && rgt1 > rgt0 + 10 && Math.abs(lft1 - lft0) < 2, { sg, rgt0, rgt1, lft0, lft1 });
    await p.waitForTimeout(300); await p.screenshot({ path: "/tmp/ie3296.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
