#!/usr/bin/env node
/* bitGen Studio 3.150.0 against the RUNNING app (+ a real browser, OpenCascade in the page): ◍ WRAP in the image editor's 3D bar -
 * ◍ Texture ▸ Bumps on a plate (straight on from the top, round domes; Depth minus = dimples), a user's pattern layer (a compound
 * shape) ▸ ◍ Wrap onto body (kept hidden - edited, the body follows), ◍ Texture ▸ Knurl on a rod (round the Z axis), ◍ Texture ▸
 * Dimples on a ball (all over, evenly - a golf ball). Tim: "can we add a shrink wrap … like if we want a golfball or a knurled
 * handle or a textured surface?" Screenshots /tmp/ie3150a.png (knurl), /tmp/ie3150b.png (golf ball) */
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
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  const idle = async () => { await p.waitForTimeout(300); await p.waitForFunction(() => !window.imageEditorInstance.E.body.busy(), null, { timeout: 120000 }); await p.waitForTimeout(400); };
  const setSel = (id, v) => ev(([id, v]) => { const s = document.getElementById(id); s.value = v; s.dispatchEvent(new Event("change")); }, [id, v]);
  const setIn = (id, v) => ev(([id, v]) => { const i = document.getElementById(id); i.value = v; i.dispatchEvent(new Event("change")); }, [id, v]);
  const scr = (c) => ev((c) => { const E = window.imageEditorInstance.E, r = E.stage.getBoundingClientRect(); return [r.left + E.S.panX + c[0] * E.S.zoom, r.top + E.S.panY + c[1] * E.S.zoom]; }, c);
  const at3 = async (q) => scr(await ev((q) => { const E = window.imageEditorInstance.E, L = E.layer(), b = E.body.active(L); return E.body.pointOnCanvas(L, window.PCBody.itemXf(b)(q[0], q[1], q[2])); }, q));
  const vol = () => ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), m = E.body.meshOf(L, E.body.active(L)); return m ? Math.round(m.volume) : null; });
  const last = () => ev(() => { const E = window.imageEditorInstance.E, ac = E.body.active(E.layer()), f = ac.features[ac.features.length - 1]; return Object.assign({}, f, { n: ac.features.length, names: ac.features.map((x) => x.name) }); });
  const pickFeat = (name) => ev((nm) => { const E = window.imageEditorInstance.E, ac = E.body.active(E.layer()), s = document.getElementById("pc3dFeat"); s.value = ac.features.find((f) => f.name === nm).id; s.dispatchEvent(new Event("change")); }, name);
  const reset = async () => { await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), b2 = JSON.parse(JSON.stringify(E.body.active(L))); b2.features = b2.features.slice(0, 1); E.body.commit(L, b2, "back to the plate"); }); await idle(); await pickFeat("Extrude1"); await idle(); };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.bar3d && window.imageEditorInstance.E.bar3d.addTexture, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); localStorage.removeItem("h3.ie.bar3d.pick"); localStorage.removeItem("h3.ie.bar3d.into"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      if (window.Body3D.setEngine) window.Body3D.setEngine("occ");
      if (E.smartGuides && E.smartGuides.opt) E.smartGuides.opt.on = false;
      E.openDoc(800, 500, "ie3150.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500); });
      E.structOp("layers", () => { const L = E.makeLayer("Plate", S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { fillOn: true, strokeOn: false }, { kind: "rect", x: 250, y: 200, w: 100, h: 60, fill: "#c04040" }); D.rasterize(L); S.layers.push(L); });
      E.setActive(1); E.setTool("move"); E.refresh();
    });
    await p.waitForTimeout(300);
    await ev(() => document.getElementById("pc3dExtrude").click());
    await p.waitForFunction(() => window.imageEditorInstance.E.S.layers.some((l) => l.smart && l.smart.scene3d), null, { timeout: 120000 }); await idle();

    const info = async () => ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), b = E.body.active(L), m = b && E.body.meshOf(L, b); return { vol: m ? Math.round(m.volume) : null, bb: m ? window.Body3D.meshInfo(m).bbox.map((v) => v.map((x) => Math.round(x * 10) / 10)) : null, err: E.body.lastError && E.body.lastError() }; });
    const tex = async (v) => { await setSel("pc3dTexture", v); await p.waitForTimeout(500); await p.waitForFunction(() => !window.imageEditorInstance.E.body.busy(), null, { timeout: 240000 }); await p.waitForTimeout(600); };
    const shape = (name, sh) => ev(([name, sh]) => { const E = window.imageEditorInstance.E, S = E.S, D = E.D; E.structOp("draw", () => { const L = E.makeLayer(name, S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { fillOn: true, strokeOn: false, fill: "#4060c0" }, sh); D.rasterize(L); S.layers.push(L); }); E.setActive(S.layers.length - 1); E.setTool("move"); E.refresh(); }, [name, sh]);
    const pathOf = (subs) => ({ kind: "path", path: { subs } });

    /* ◍ Texture ▸ Bumps on the plate */
    await tex("bumps");
    const t1 = await last(), i1 = await info(), lay1 = await ev(() => window.imageEditorInstance.E.S.layers.filter((l) => /^◍ /.test(l.name)).map((l) => [l.name, l.visible]));
    check("◍ Texture ▸ Bumps on the plate (100 × 60 × 40): a Bumps wrap - straight on from the top, Round, 8 × 5, raised 3 - its pattern layer '◍ Bump' kept HIDDEN; the plate grows",
      t1.type === "wrap" && t1.map === "plane" && t1.axis === "z" && t1.prof === "round" && t1.rep === "8" && t1.rep2 === "5" && t1.depth === "3" && i1.vol > 240000 + 40 * 50 && JSON.stringify(lay1) === '[["◍ Bump",false]]' && i1.bb[1][2] > 42, { t1, i1, lay1 });
    await setIn("pc3d_depth", "-3"); await idle();
    const i2 = await info();
    check("Depth −3 = pressed in: 40 round dimples - the plate loses as much as it gained (± 2 %)", i2.vol < 240000 && Math.abs((240000 - i2.vol) - (i1.vol - 240000)) / (i1.vol - 240000) < 0.02 && i2.bb[1][2] === 40, { i1: i1.vol, i2: i2.vol });
    await reset();

    /* a user's pattern: a compound shape of three circles ▸ ◍ Wrap onto body */
    const barIds = () => ev(() => [...document.querySelectorAll("#pc3dBar select, #pc3dBar input, #pc3dBar button")].map((x) => x.id).filter(Boolean).join(" "));
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S, D = E.D, P = window.PCPath; E.structOp("draw", () => { const L = E.makeLayer("Holes", S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { fillOn: true, strokeOn: false, fill: "#4060c0" }, { kind: "path", path: { subs: [P.ellipseSub(500, 100, 10, 10), P.ellipseSub(550, 100, 10, 10), P.ellipseSub(600, 100, 10, 10)] }, x: 490, y: 90, w: 120, h: 20 }); D.rasterize(L); S.layers.push(L); }); E.setActive(S.layers.length - 1); E.setTool("move"); E.refresh(); });
    await p.waitForTimeout(400); const barW = await barIds();
    await ev(() => document.getElementById("pc3dWrap").click()); await idle();
    const w1 = await last(), i3 = await info(), hid = await ev(() => window.imageEditorInstance.E.S.layers.find((l) => l.name === "Holes").visible), act = await ev(() => window.imageEditorInstance.E.layer().name);
    check("a compound shape (3 circles) picked: the bar offers ◍ Wrap onto body ▸ a Wrap1 of the plate (straight on from the top, flat, depth −2), the layer hidden, the 3D layer picked, 3 holes cut",
      /pc3dWrap/.test(barW) && w1.type === "wrap" && w1.name === "Wrap1" && w1.map === "plane" && w1.prof === "flat" && w1.depth === "-2" && hid === false && /3D Layer/.test(act) && i3.vol < 240000 - 100, { barW, w1, i3, hid, act });
    await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.name === "Holes"); E.structOp("edit", () => { L.shape.path.subs.pop(); E.D.rasterize(L); }); E.refresh(); });
    await p.waitForTimeout(800); await idle(); await p.waitForTimeout(600); await idle();
    const i4 = await info();
    // stretched all round: the layer's box (120 × 20 -> the plate's 100 × 60) - each circle r 10 an ellipse 8.33 × 30, 2 deep; two circles: a 70 × 20 box - 14.29 × 30
    check("3 holes = 240000 − 3·π·8.33·30·2 (the layer stretched over the top); the pattern layer edited (a circle taken out): the body FOLLOWS - 2 holes, each 14.29 × 30 (± 0.1 %)",
      Math.abs(240000 - i3.vol - 3 * Math.PI * (100 / 120) * 10 * 30 * 2) < 6 && Math.abs(240000 - i4.vol - 2 * Math.PI * (100 / 70) * 10 * 30 * 2) < 6, { i3: i3.vol, i4: i4.vol });
    await setSel("pc3d_fit", "own"); await idle(); const i5 = await info();
    check("Its own size: 2 holes r 10 (1 px = 1 unit), 2 deep = 240000 − 2·π·100·2 (± 1 %)", Math.abs(240000 - i5.vol - 400 * Math.PI) / (400 * Math.PI) < 0.01, i5);

    /* ◍ Texture ▸ Knurl on a rod */
    await shape("Rod", { kind: "ellipse", x: 100, y: 300, w: 60, h: 60, fill: "#909aa8" }); await p.waitForTimeout(300);
    await setSel("pc3dInto", "new"); await p.waitForTimeout(200);
    await ev(() => document.getElementById("pc3dExtrude").click()); await idle();
    const r0 = await info(); await tex("knurl");
    const k1 = await last(), r1 = await info();
    check("a rod (a 60 circle extruded 40) ▸ ◍ Texture ▸ Knurl: round the Z axis, raised flat diamonds - 39 round × 8 rows, 9 % apart; the rod grows, its box a little wider (not longer)",
      k1.type === "wrap" && k1.map === "cyl" && k1.axis === "z" && k1.prof === "flat" && k1.rep === "39" && k1.rep2 === "8" && k1.gap === "9" && +k1.depth > 0 && r1.vol > r0.vol + 1000 && r1.vol < r0.vol + 6000 && r1.bb[1][0] > r0.bb[1][0] && Math.abs(r1.bb[1][2] - r0.bb[1][2]) < 0.2 && !r1.err, { k1, r0, r1 });
    await p.screenshot({ path: "/tmp/ie3150a.png" });

    /* ◍ Texture ▸ Dimples on a ball (a half disc revolved) */
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S, D = E.D, P = window.PCPath, K = 0.5522847498, r = 40, x0 = 400, y0 = 300, a = (x, y, ix, iy, ox, oy) => P.anchor(x, y, ix, iy, ox, oy, false);
      E.structOp("draw", () => { const L = E.makeLayer("Half", S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { fillOn: true, strokeOn: false, fill: "#e8e8e0" }, { kind: "path", x: x0, y: y0, w: r, h: 2 * r, path: { subs: [{ closed: true, op: "add", pts: [a(x0, y0, x0, y0, x0 + r * K, y0), a(x0 + r, y0 + r, x0 + r, y0 + r - r * K, x0 + r, y0 + r + r * K), a(x0, y0 + 2 * r, x0 + r * K, y0 + 2 * r, x0, y0 + 2 * r)] }] } }); D.rasterize(L); S.layers.push(L); });
      E.setActive(S.layers.length - 1); E.setTool("move"); E.refresh(); });
    await p.waitForTimeout(300); await setSel("pc3dInto", "new"); await p.waitForTimeout(200);
    await ev(() => document.getElementById("pc3dRevolve").click()); await idle();
    const g0 = await info(); await tex("dimples");
    const d1 = await last(), g1 = await info();
    check("a ball (a half disc revolved, r 40) ▸ ◍ Texture ▸ Dimples: all over evenly, Round, size 6.4, about 300 of them, 0.45 deep - a GOLF BALL (it loses a little, its box the same)",
      d1.type === "wrap" && d1.map === "even" && d1.prof === "round" && d1.size === "6.4" && +d1.count > 250 && +d1.count < 350 && +d1.depth < 0 && g1.vol < g0.vol - 100 && g1.vol > g0.vol * 0.97 && Math.abs(g1.bb[1][0] - g0.bb[1][0]) < 0.3 && !g1.err, { d1, g0, g1 });
    await p.screenshot({ path: "/tmp/ie3150b.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the run threw - " + (e.stack || e.message)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
