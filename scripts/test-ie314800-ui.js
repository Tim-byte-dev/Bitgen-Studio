#!/usr/bin/env node
/* bitGen Studio 3.148.0 against the RUNNING app (+ a real browser, OpenCascade in the page): ⊞ PATTERN and ⇋ MIRROR in the image
 * editor's 3D bar - a pocket (an Offset with a depth) patterned in a row (Count / Spacing in the bar, its arrow dragged live),
 * the whole body patterned round an axis, the pocket mirrored across the body's middle, the body mirrored across a picked face.
 * Tim: "yes start there" (patterns + mirror, then construction planes, hole) "… i prefer our workstyle without the need to go
 * into a sketch mode". Screenshot /tmp/ie3148.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.bar3d && window.imageEditorInstance.E.bar3d.addPattern, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); localStorage.removeItem("h3.ie.bar3d.pick"); localStorage.removeItem("h3.ie.bar3d.into"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      if (window.Body3D.setEngine) window.Body3D.setEngine("occ");
      if (E.smartGuides && E.smartGuides.opt) E.smartGuides.opt.on = false;
      E.openDoc(800, 500, "ie3148.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500); });
      E.structOp("layers", () => { const L = E.makeLayer("Plate", S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { fillOn: true, strokeOn: false }, { kind: "rect", x: 250, y: 200, w: 100, h: 60, fill: "#c04040" }); D.rasterize(L); S.layers.push(L); });
      E.setActive(1); E.setTool("move"); E.refresh();
    });
    await p.waitForTimeout(300);
    await ev(() => document.getElementById("pc3dExtrude").click());
    await p.waitForFunction(() => window.imageEditorInstance.E.S.layers.some((l) => l.smart && l.smart.scene3d), null, { timeout: 120000 }); await idle();

    /* a pocket: Offset the top (inset 25 -> 50 × 10), Depth −10 = −5000 */
    await setSel("pc3dPickMode", "face"); const sf = await at3([50, 30, 40]); await p.mouse.click(sf[0], sf[1]); await p.waitForTimeout(300);
    await ev(() => document.getElementById("pc3dOffset").click()); await idle();
    await setIn("pc3d_inset", "25"); await idle(); await setIn("pc3d_depth", "-10"); await idle();
    const vP = await vol();
    await setSel("pc3dPickMode", "body");

    /* ⊞ Pattern the pocket: 3 along Y, spacing 12 (all three inside the 60 deep plate) */
    await ev(() => document.getElementById("pc3dPattern").click()); await idle();
    const p1 = await last(); await setSel("pc3d_dir", "y"); await idle(); await setIn("pc3d_spacing", "12"); await idle();
    const v3 = await vol(), bar = await ev(() => [...document.querySelectorAll("#pc3dBar select, #pc3dBar input")].map((x) => x.id).join(" "));
    check("an Offset pocket (50 × 10, 10 deep = " + (240000 - vP) + " out) picked in the bar ▸ ⊞ Pattern: Pattern1 OF that pocket; Along Y, Spacing 12, Count 3 in the bar = 3 pockets (" + (240000 - 15000) + ")",
      vP === 235000 && p1.type === "pattern" && p1.of && p1.kind === "rect" && v3 === 225000 && /pc3d_of/.test(bar) && /pc3d_count/.test(bar) && /pc3d_spacing/.test(bar), { vP, p1, v3, bar });
    await setIn("pc3d_count", "2"); await idle(); const v2 = await vol();
    await setIn("pc3d_count2", "2"); await idle(); await setSel("pc3d_dir2", "x"); await idle(); await setIn("pc3d_spacing2", "-20"); await idle(); const v4 = await vol();
    check("Count 2 = 2 pockets (230000); × rows 2 along X, −20 apart = a 2 × 2 grid (the rows overlap in X: 50 wide, 20 apart = 70 × 10 × 10 a row, 2 rows = 226000)", v2 === 230000 && v4 === 226000, { v2, v4 });
    await setIn("pc3d_count2", "1"); await idle(); await setIn("pc3d_count", "3"); await idle();
    // the arrow: dragging it widens the spacing (live)
    const A = await ev(() => { const E = window.imageEditorInstance.E, A = E.bar3d.arrow(); return A && { d: A.d, k: A.k, a: A.a, u: A.u, sg: A.sg, per: A.per, z: E.S.zoom }; });
    const g0 = await scr([A.a[0] + A.u[0] * A.sg * 46 * 0.7 / A.z, A.a[1] + A.u[1] * A.sg * 46 * 0.7 / A.z]), g1 = await scr([A.a[0] + A.u[0] * (A.sg * 46 * 0.7 / A.z + 5 * A.per), A.a[1] + A.u[1] * (A.sg * 46 * 0.7 / A.z + 5 * A.per)]);
    await p.mouse.move(g0[0], g0[1]); await p.mouse.down(); const drag0 = await ev(() => window.imageEditorInstance.E.bar3d.dragging());
    for (let k = 1; k <= 8; k++) { await p.mouse.move(g0[0] + ((g1[0] - g0[0]) * k) / 8, g0[1] + ((g1[1] - g0[1]) * k) / 8); await p.waitForTimeout(40); }
    await p.waitForTimeout(400); await p.waitForFunction(() => !window.imageEditorInstance.E.body.busy(), null, { timeout: 60000 });
    const live = await ev(() => window.imageEditorInstance.E.body.live(window.imageEditorInstance.E.layer())); await p.screenshot({ path: "/tmp/ie3148.png" });
    await p.mouse.up(); await idle(); const pA = await last();
    check("its arrow (Spacing, on the last copy) dragged 5 further: the copies move apart live, let go = Spacing 17", A && A.k === "spacing" && A.d === 12 && drag0 === true && live === true && pA.spacing === "17", { A, drag0, live, sp: pA.spacing });

    /* ⇋ Mirror the pocket across the body's middle - it is centred in X, so across Z: the same pocket in the bottom */
    const vPre = await vol(); await pickFeat("Offset1"); await ev(() => document.getElementById("pc3dMirror").click()); await idle();
    const m1 = await last(); await setSel("pc3d_axis", "z"); await idle(); const vM = await vol();
    check("Offset1 picked ▸ ⇋ Mirror: Mirror1 OF the pocket; Across Z (the body's middle) = the same pocket under the body too (one more pocket's worth out)", m1.type === "mirror" && m1.of && vM === vPre - 5000, { m1, vPre, vM });
    await reset();
    const vBase = await vol(), nB = (await last()).n;

    /* the whole body: circular pattern; mirror across a picked face */
    check("back to the plain plate (only Extrude1 committed) (240000, 1 feature)", vBase === 240000 && nB === 1, { vBase, nB });
    await ev(() => document.getElementById("pc3dPattern").click()); await idle();
    await setSel("pc3d_kind", "circ"); await idle(); await setIn("pc3d_count", "4"); await idle();
    const vC = await vol(), pc = await last();
    check("⊞ Pattern with the plain body: Of 'the whole body'; Circular, 4 round Z through its middle = 4 overlapping plates (more than 1, less than 4 × 240000)", !pc.of && pc.kind === "circ" && vC > 300000 && vC < 960000, { pc, vC });
    await reset();
    await setSel("pc3dPickMode", "face"); const sx = await at3([100, 30, 20]); await p.mouse.click(sx[0], sx[1]); await p.waitForTimeout(300);
    await ev(() => document.getElementById("pc3dMirror").click()); await idle();
    const mf = await last(), vF = await vol();
    check("Pick Face (the +X side) ▸ ⇋ Mirror: the whole body mirrored across that face = twice the plate (480000)", mf.type === "mirror" && mf.axis === "face" && !mf.of && vF === 480000, { mf, vF });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the run threw - " + (e.stack || e.message)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
