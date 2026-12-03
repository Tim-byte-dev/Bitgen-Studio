#!/usr/bin/env node
/* bitGen Studio 3.151.0 against the RUNNING app (+ a real browser, OpenCascade in the page): ⊙ HOLE in the image editor's 3D bar -
 * a face clicked ▸ ⊙ Hole right at that spot (⌀ / Depth / Through all / Counterbore in the bar), its depth arrow dragged live,
 * ⊞ Pattern of the hole, two faces Shift-picked ▸ ⊙ Holes (one feature). Tim: "… and go for next" (after the wrap: Hole).
 * Screenshot /tmp/ie3151.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.bar3d && window.imageEditorInstance.E.bar3d.addHole, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); localStorage.removeItem("h3.ie.bar3d.pick"); localStorage.removeItem("h3.ie.bar3d.into"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      if (window.Body3D.setEngine) window.Body3D.setEngine("occ");
      if (E.smartGuides && E.smartGuides.opt) E.smartGuides.opt.on = false;
      E.openDoc(800, 500, "ie3151.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500); });
      E.structOp("layers", () => { const L = E.makeLayer("Plate", S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { fillOn: true, strokeOn: false }, { kind: "rect", x: 250, y: 200, w: 100, h: 60, fill: "#c04040" }); D.rasterize(L); S.layers.push(L); });
      E.setActive(1); E.setTool("move"); E.refresh();
    });
    await p.waitForTimeout(300);
    await ev(() => document.getElementById("pc3dExtrude").click());
    await p.waitForFunction(() => window.imageEditorInstance.E.S.layers.some((l) => l.smart && l.smart.scene3d), null, { timeout: 120000 }); await idle();

    const barIds = () => ev(() => [...document.querySelectorAll("#pc3dBar select, #pc3dBar input, #pc3dBar button")].map((x) => x.id).filter(Boolean).join(" "));
    const PI = Math.PI;
    /* the top clicked at (25, 45) ▸ ⊙ Hole */
    await setSel("pc3dPickMode", "face"); const s1 = await at3([25, 45, 40]); await p.mouse.move(s1[0], s1[1]); await p.mouse.click(s1[0], s1[1]); await p.waitForTimeout(300);
    const bar0 = await barIds();
    await ev(() => document.getElementById("pc3dHole").click()); await idle();
    const h1 = await last(), v1 = await vol(), bar1 = await barIds(), q = h1.pts && h1.pts[0];
    check("the top clicked at (25, 45) ▸ ⊙ Hole: Hole1 RIGHT THERE (the click carried onto the face, not the face's middle), into the body; ⌀ 6 × 15 (from the body) = 240000 − π·9·15; ⌀ / Through all / Depth in the bar",
      /pc3dHole/.test(bar0) && h1.type === "hole" && q && Math.abs(q.p[0] - 25) < 0.6 && Math.abs(q.p[1] - 45) < 0.6 && Math.abs(q.p[2] - 40) < 0.01 && JSON.stringify(q.n) === "[0,0,1]" && h1.dia === "6" && h1.depth === "15" && Math.abs(240000 - v1 - PI * 135) < 1 && /pc3d_dia/.test(bar1) && /pc3d_depth/.test(bar1), { bar0, h1, v1, bar1 });
    await ev(() => { const c = [...document.querySelectorAll("#pc3dBar label")].find((l) => /Through all/.test(l.textContent)).querySelector("input"); c.checked = true; c.dispatchEvent(new Event("change")); }); await idle();
    const v2 = await vol(), bar2 = await barIds();
    check("✓ Through all: right through the 40 plate (π·9·40), no Depth field", Math.abs(240000 - v2 - PI * 360) < 1 && !/pc3d_depth/.test(bar2), { v2, bar2 });
    await ev(() => { const c = [...document.querySelectorAll("#pc3dBar label")].find((l) => /Through all/.test(l.textContent)).querySelector("input"); c.checked = false; c.dispatchEvent(new Event("change")); }); await idle();
    await setSel("pc3d_kind", "cbore"); await idle(); const v3 = await vol(), bar3 = await barIds(), h3 = await last();
    check("Counterbore: Bore ⌀ 11 × 3.6 over ⌀ 6 × 15 (from the ⌀) = π·30.25·3.6 + π·9·11.4; its fields shown", h3.cbDia === "11" && h3.cbDepth === "3.6" && Math.abs(240000 - v3 - (PI * 30.25 * 3.6 + PI * 9 * 11.4)) < 1 && /pc3d_cbDia/.test(bar3) && /pc3d_cbDepth/.test(bar3), { h3, v3, bar3 });
    await setSel("pc3d_kind", "simple"); await idle();
    // its depth arrow: dragged 5 further = Depth 20 (live)
    const A = await ev(() => { const E = window.imageEditorInstance.E, A = E.bar3d.arrow(); return A && { d: A.d, k: A.k, word: A.word, a: A.a, u: A.u, sg: A.sg, per: A.per, z: E.S.zoom }; });
    const g0 = await scr([A.a[0] + A.u[0] * A.sg * 46 * 0.7 / A.z, A.a[1] + A.u[1] * A.sg * 46 * 0.7 / A.z]), g1 = await scr([A.a[0] + A.u[0] * (A.sg * 46 * 0.7 / A.z + 5 * A.per), A.a[1] + A.u[1] * (A.sg * 46 * 0.7 / A.z + 5 * A.per)]);
    await p.mouse.move(g0[0], g0[1]); await p.mouse.down(); const drag0 = await ev(() => window.imageEditorInstance.E.bar3d.dragging());
    for (let k = 1; k <= 8; k++) { await p.mouse.move(g0[0] + ((g1[0] - g0[0]) * k) / 8, g0[1] + ((g1[1] - g0[1]) * k) / 8); await p.waitForTimeout(40); }
    await p.waitForTimeout(300); await p.mouse.up(); await idle(); const h4 = await last(), v4 = await vol();
    check("its arrow (Depth, from the hole's bottom down into the body): dragged 5 further = Depth 20 (π·9·20)", A && A.k === "depth" && A.d === 15 && drag0 === true && h4.depth === "20" && Math.abs(240000 - v4 - PI * 180) < 1, { A, drag0, depth: h4.depth, v4 });
    await ev(() => document.getElementById("pc3dPattern").click()); await idle();
    const pt = await last(), v5 = await vol();
    check("⊞ Pattern with Hole1 in the bar: OF the hole - 3 holes along X (20 apart)", pt.type === "pattern" && pt.of === h1.id && Math.abs(240000 - v5 - 3 * PI * 180) < 2, { pt, v5 });
    /* two faces Shift-picked ▸ ⊙ Holes */
    await reset(); await setSel("pc3dPickMode", "face");
    const a1 = await at3([70, 30, 40]), a2 = await at3([100, 30, 20]);
    await p.mouse.move(a1[0], a1[1]); await p.mouse.click(a1[0], a1[1]); await p.waitForTimeout(250);
    await p.mouse.move(a2[0], a2[1]); await p.keyboard.down("Shift"); await p.mouse.click(a2[0], a2[1]); await p.keyboard.up("Shift"); await p.waitForTimeout(300);
    const barM = await barIds(); await ev(() => document.getElementById("pc3dHole").click()); await idle();
    const hm = await last(), vm = await vol();
    check("the top + the right side Shift-picked ▸ ⊙ Holes: ONE feature, 2 holes, each along its own face's normal (2 · π·9·15)", /pc3dHole/.test(barM) && hm.type === "hole" && hm.pts.length === 2 && JSON.stringify(hm.pts.map((x) => x.n).sort()) === "[[0,0,1],[1,0,0]]" && Math.abs(240000 - vm - 2 * PI * 135) < 1, { barM, hm, vm });
    await ev(() => [...document.querySelectorAll("#pc3dBar button")].find((x) => x.textContent === "⌂").click()); await idle();
    await p.screenshot({ path: "/tmp/ie3151.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the run threw - " + (e.stack || e.message)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
