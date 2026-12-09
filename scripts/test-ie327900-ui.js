#!/usr/bin/env node
/* bitGen Studio 3.279.0 in a REAL browser: 📦 the room box (B1 of claude/PROPOSAL-ROOM-BOX.md - pclights.js + pcroombox.js). The room of
 * test-ie327500-ui (a known camera, a stand-in SAM and ✨ AI depth): ✨ Fit grids BUILDS the box (its faces are the grids, its ceiling the
 * 📐 plane); a downlight on its ceiling; Shift-drag a ceiling corner (a taller room, the camera kept, the light carried); undo; a plain
 * corner drag (the box + the camera re-solve); ⚙ Properties ▸ 📦 L / W typed; a typed tilt / camera height with an edited box; the top
 * bar's 📦 Hide / Show box; ⬚ Free grids; 📦 Draw (two clicks on the floor). Screenshot /tmp/ie3279.png */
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
      E.openDoc(W, H, "ie3279.png", (g) => { const id = g.createImageData(W, H), col = [[0, 0, 0], [120, 84, 52], [232, 230, 226], [176, 170, 160]]; for (let j = 0; j < W * H; j++) { const c = col[kind[j]], s = 0.75 + 0.25 * D[j]; id.data[j * 4] = c[0] * s; id.data[j * 4 + 1] = c[1] * s; id.data[j * 4 + 2] = c[2] * s; id.data[j * 4 + 3] = 255; } g.putImageData(id, 0, 0); });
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
    // ✨ Fit grids BUILDS the box
    await ev(() => document.querySelector('#ppLights [data-ltc="fit"]').click());
    await p.waitForFunction(() => { const L = window.imageEditorInstance.E.S.layers.find((x) => x.adj && x.adj.kind === "lights"); return L && L.adj.params.camfit; }, null, { timeout: 30000 });
    await p.waitForTimeout(500);
    const f1 = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"), P = L.adj.params; return { box: P.box, faces: P.grids.map((g) => g.face), plane: JSON.stringify(P.plane.pts) === JSON.stringify(P.grids.find((g) => g.kind === "ceiling").pts), hceil: P.camfit.hceil, from: P.camfit.from.box, props: ["L", "W", "H", "turn", "draw", "free"].filter((k) => !document.querySelector(`#ppLights [data-ltb="${k}"]`)) }; });
    check("✨ Fit grids builds the 📦 room box: its faces ARE the grids (floor, ceiling, back, left, right - the front hidden), its ceiling = the 📐 plane, its height = the camera's ceiling", f1.box && f1.box.src === "fit" && f1.faces.join() === "floor,ceiling,back,left,right" && f1.plane && f1.hceil === f1.box.H && f1.from === "✨ fit", f1);
    check("…the room as drawn: 4.5 m across (2 m left, 2.5 m right of the camera), the back wall 6 m away, square on (±0.25 m / ±2°)", Math.abs(f1.box.x0 + 2) < 0.25 && Math.abs(f1.box.L - 4.5) < 0.3 && Math.abs(f1.box.z0 + f1.box.W - 6) < 0.35 && Math.abs(f1.box.turn) < 2, f1.box);
    check("⚙ Properties ▸ 📦 Room box: L, W, H, Turn, 📦 Draw again, ⬚ Free grids", f1.props.length === 0, f1.props);
    await ev(() => { const E = window.imageEditorInstance.E; E.setTool("light_down"); E.drawOverlay(); }); await p.waitForTimeout(500);
    await p.screenshot({ path: "/tmp/ie3279a.png" });   // the fitted box
    // a downlight on the ceiling, then Shift-drag the far-right ceiling corner up: a taller room, the camera kept, the light stays in its place in the room
    const f2 = await ev(() => {
      const E = window.imageEditorInstance.E, RB = window.PCRoomBox, C = window.PCLightCam; E.setTool("light_down"); const T = E.tools.light_down; T.down({}, 420, 90); T.up();
      const L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"), P = L.adj.params, q = P.lights[P.lights.length - 1];
      const where = (P2, q2) => { const K = C.camera({ fov: P2.camfit.fov, tilt: P2.camfit.tilt, W: 800, H: 600 }), w = C.onLevel(K, P2.camfit.hc, q2.x, q2.y, P2.box.H); return RB.rel(P2.box, RB.local(P2.box, w)); };
      const r0 = where(P, q), c6 = RB.cornersPx(P.box, P.camfit, 800, 600)[6], x = c6[0] * 800, y = c6[1] * 600, hit = E.lights.hitAt(x, y), fov0 = P.camfit.fov, H0 = P.box.H;
      T.down({ shiftKey: true }, x, y); T.move({ shiftKey: true }, x, y - 30); T.up();
      const P2 = L.adj.params, q2 = P2.lights[P2.lights.length - 1], r1 = where(P2, q2), J = window.PCLights.planeJ(window.PCLights.planeOf(P2.plane), q2.pu, q2.pv);
      return { pu: q.pu, hit, H0, H1: P2.box.H, fov0, fov1: P2.camfit.fov, src: P2.box.src, r0, r1, onPl: Math.hypot(J.x - q2.x, J.y - q2.y), hceil: P2.camfit.hceil, eye: P2.opts.eye };
    });
    check("a downlight on the box's ceiling sits on its 📐 plane (pu / pv); the box's corner is a handle (k bc)", f2.pu != null && f2.hit && f2.hit.k === "bc" && f2.hit.c === 6, f2);
    check("Shift-drag the far-right ceiling corner up: a taller room, the lens kept, the box 'edited', the ceiling height + the Eye follow", f2.H1 > f2.H0 + 0.1 && f2.fov1 === f2.fov0 && f2.src === "edited" && f2.hceil === f2.H1 && Math.abs(f2.eye - Math.round(1.5 / f2.H1 * 100)) <= 3, f2);
    check("…the downlight went up with the ceiling: still on the plane, the same place in the room (across / away within 1 %)", f2.onPl < 1e-3 && Math.abs(f2.r1[0] - f2.r0[0]) < 0.01 && Math.abs(f2.r1[1] - f2.r0[1]) < 0.01, { r0: f2.r0, r1: f2.r1, on: f2.onPl });
    const u1 = await ev(() => { const E = window.imageEditorInstance.E; E.undo(); const L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"); return { H: L.adj.params.box.H, src: L.adj.params.box.src }; });
    check("…undo: one step back (the fitted height)", Math.abs(u1.H - f2.H0) < 1e-9 && u1.src === "fit", u1);
    // a plain drag of the far-right floor corner: the box AND the camera re-solve, the corner lands on the pointer
    const f3 = await ev(() => {
      const E = window.imageEditorInstance.E, RB = window.PCRoomBox, T = E.tools.light_down, L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"), P = L.adj.params, c2 = RB.cornersPx(P.box, P.camfit, 800, 600)[2], cf0 = [P.camfit.fov, P.camfit.tilt];
      const x = Math.min(c2[0], 0.97) * 800, y = c2[1] * 600; T.down({}, x, y); T.move({}, x - 25, y + 12); T.up();
      const P2 = L.adj.params, c2b = RB.cornersPx(P2.box, P2.camfit, 800, 600)[2]; return { c2, c2b, x, y, cf0, cf1: [P2.camfit.fov, P2.camfit.tilt], faces: P2.grids.length };
    });
    check("a plain corner drag: the box + the camera re-solved (lens / tilt changed), the corner on the pointer (±1 %)", (Math.abs(f3.cf1[0] - f3.cf0[0]) > 0.01 || Math.abs(f3.cf1[1] - f3.cf0[1]) > 0.01) && Math.hypot(f3.c2b[0] * 800 - f3.x + 25, f3.c2b[1] * 600 - f3.y - 12) < 8 && f3.faces === 5, f3);
    await ev(() => window.imageEditorInstance.E.undo());
    // Properties: L typed -> kept (bold), the left side stays; W typed -> the back wall stays
    await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"); E.setActive(E.S.layers.indexOf(L)); E.refresh(); }); await p.waitForTimeout(300);
    const f4 = await ev(() => {
      const E = window.imageEditorInstance.E, L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"), b0 = Object.assign({}, L.adj.params.box);
      let el = document.querySelector('#ppLights [data-ltb="L"]'); el.value = "5"; el.dispatchEvent(new Event("change"));
      const b1 = Object.assign({}, L.adj.params.box); E.refresh();
      el = document.querySelector('#ppLights [data-ltb="W"]'); el.value = "8"; el.dispatchEvent(new Event("change"));
      const b2 = Object.assign({}, L.adj.params.box); E.refresh(); const bold = /bold/.test((document.querySelector('#ppLights [data-ltb="L"]') || {}).getAttribute("style") || "");
      return { b0, b1, b2, bold };
    });
    check("Properties L = 5 m: kept (locked, shown bold), its left side stays", f4.b1.L === 5 && f4.b1.lock && f4.b1.lock.L === 5 && f4.b1.x0 === f4.b0.x0 && f4.bold && f4.b1.src === "edited", f4);
    check("…W = 8 m: the back wall stays (z0 moved back)", f4.b2.W === 8 && Math.abs(f4.b2.z0 + f4.b2.W - (f4.b1.z0 + f4.b1.W)) < 1e-6, f4);
    // an edited box: a typed tilt re-solves round it (the corners stay put on the picture); a typed camera height scales the room
    const f5 = await ev(() => {
      const E = window.imageEditorInstance.E, RB = window.PCRoomBox, L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"), P = L.adj.params, c0 = RB.cornersPx(P.box, P.camfit, 800, 600);
      E.lights.setCamera(L, "tilt", -2);
      const P1 = L.adj.params, c1 = RB.cornersPx(P1.box, P1.camfit, 800, 600), mv = [2, 3, 6, 7].map((c) => (c0[c] && c1[c] ? Math.hypot(c1[c][0] - c0[c][0], c1[c][1] - c0[c][1]) : 0));
      const H1 = P1.box.H; E.lights.setCamera(L, "hc", 1.8); const P2 = L.adj.params, c2 = RB.cornersPx(P2.box, P2.camfit, 800, 600), mv2 = [2, 3, 6, 7].map((c) => (c1[c] && c2[c] ? Math.hypot(c2[c][0] - c1[c][0], c2[c][1] - c1[c][1]) : 0));
      return { tilt: P1.camfit.tilt, mv, H1, H2: P2.box.H, hc: P2.camfit.hc, mv2 };
    });
    check("an edited box + a typed tilt (-2°): the camera takes it, the box re-solves round it - its corners stay put (±2 %)", f5.tilt === -2 && Math.max(...f5.mv) < 0.02, f5);
    check("…a typed camera height (1.8 m): the whole room scales with it (H x 1.8 / 1.5), the picture unchanged", Math.abs(f5.H2 - f5.H1 * 1.8 / 1.5) < 0.01 && f5.hc === 1.8 && Math.max(...f5.mv2) < 1e-3, f5);
    // the top bar: 📦 Hide box / Show box
    const f6 = await ev(() => {
      const E = window.imageEditorInstance.E; E.setTool("light_down"); E.renderOptions(); const bt = document.querySelector('#kxOpts [data-lt="boxShow"]'), t0 = bt && bt.textContent; bt.click();
      const RB = window.PCRoomBox, L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"), P = L.adj.params, c = RB.cornersPx(P.box, P.camfit, 800, 600)[3], hit = E.lights.hitAt(c[0] * 800, c[1] * 600);
      const t1 = (document.querySelector('#kxOpts [data-lt="boxShow"]') || {}).textContent; document.querySelector('#kxOpts [data-lt="boxShow"]').click(); const hit2 = E.lights.hitAt(c[0] * 800, c[1] * 600);
      return { t0, t1, hit, hit2, plane: !document.querySelector('#kxOpts [data-lt="plane"]') };
    });
    check("the top bar: 📦 Hide box -> hidden (its corners no handles) -> 📦 Show box; no 📐 Plane button while there is a box", /Hide box/.test(f6.t0) && /Show box/.test(f6.t1) && !(f6.hit && f6.hit.k === "bc") && f6.hit2 && f6.hit2.k === "bc" && f6.plane, f6);
    // ⬚ Free grids: the box goes, its faces stay as free grids (each corner its own handle again)
    await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"); E.setActive(E.S.layers.indexOf(L)); E.refresh(); }); await p.waitForTimeout(300);
    const f7 = await ev(() => {
      const E = window.imageEditorInstance.E; document.querySelector('#ppLights [data-ltb="free"]').click();
      const L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"), P = L.adj.params, fl = P.grids.find((g) => g.kind === "floor"), q = fl.pts[3]; E.setTool("light_down"); const hit = E.lights.hitAt(q[0] * 800, q[1] * 600);
      return { box: P.box || null, grids: P.grids.length, hit, boxBtn: !!document.querySelector('#kxOpts [data-lt="boxDraw"]') };
    });
    check("⬚ Free grids: the box gone, its 5 faces stay as free grids - a corner is a grid handle again (k gc); the top bar offers 📦 Box", !f7.box && f7.grids === 5 && f7.hit && f7.hit.k === "gc" && f7.boxBtn, f7);
    // 📦 drawn: two clicks on the floor at the back wall's foot
    const f8 = await ev(() => {
      const E = window.imageEditorInstance.E, R = window.__room, C = window.PCLightCam, L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"), cf = L.adj.params.camfit, K = C.camera({ fov: cf.fov, tilt: cf.tilt, W: 800, H: 600 });
      const a = C.project(K, C.toCam(K, [-1.6, 0, 6], cf.hc)), b = C.project(K, C.toCam(K, [2.1, 0, 6], cf.hc));
      E.lights.boxDraw(L); const armed = !!E.lights.boxState(); const T = E.tools.light_down; T.down({}, a[0] * 800, a[1] * 600); T.up(); const one = E.lights.boxState() && E.lights.boxState().pts.length; T.down({}, b[0] * 800, b[1] * 600); T.up();
      return { armed, one, box: L.adj.params.box, faces: L.adj.params.grids.map((g) => g.face), n: L.adj.params.lights.length };
    });
    check("📦 Draw: two clicks on the floor at the back wall's foot -> a box on that line (6 m away, square on, the room's height), no light added by the clicks", f8.armed && f8.one === 1 && f8.box && f8.box.src === "drawn" && Math.abs(f8.box.z0 + f8.box.W - 6) < 0.05 && Math.abs(f8.box.turn) < 0.5 && f8.faces.includes("back") && f8.n === 2, f8);
    await ev(() => { const E = window.imageEditorInstance.E; E.setTool("light_down"); E.drawOverlay(); }); await p.waitForTimeout(500);
    await p.screenshot({ path: "/tmp/ie3279.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
