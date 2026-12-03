#!/usr/bin/env node
/* bitGen Studio 3.149.0 against the RUNNING app (+ a real browser, OpenCascade in the page): ◇ CONSTRUCTION PLANES in the image
 * editor's 3D bar - a face picked ▸ ◇ Plane = a plane offset from it (drawn, its Offset in the bar, its arrow dragged live), the
 * plane picked by its border ▸ ⇋ Mirror across it (the mirror follows the plane), ✎ Sketch on plane + a circle extruded from it.
 * Tim: "ok, go for next" (after patterns + mirror: construction planes, then Hole; no sketch mode). Screenshot /tmp/ie3149.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.bar3d && window.imageEditorInstance.E.bar3d.addPlane, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); localStorage.removeItem("h3.ie.bar3d.pick"); localStorage.removeItem("h3.ie.bar3d.into"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      if (window.Body3D.setEngine) window.Body3D.setEngine("occ");
      if (E.smartGuides && E.smartGuides.opt) E.smartGuides.opt.on = false;
      E.openDoc(800, 500, "ie3149.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500); });
      E.structOp("layers", () => { const L = E.makeLayer("Plate", S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { fillOn: true, strokeOn: false }, { kind: "rect", x: 250, y: 200, w: 100, h: 60, fill: "#c04040" }); D.rasterize(L); S.layers.push(L); });
      E.setActive(1); E.setTool("move"); E.refresh();
    });
    await p.waitForTimeout(300);
    await ev(() => document.getElementById("pc3dExtrude").click());
    await p.waitForFunction(() => window.imageEditorInstance.E.S.layers.some((l) => l.smart && l.smart.scene3d), null, { timeout: 120000 }); await idle();

    const B3 = async () => ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), b = E.body.active(L), m = E.body.meshOf(L, b), pl = E.bar3d.planesOf(L, b); return { vol: m ? Math.round(m.volume) : null, bb: m ? window.Body3D.meshInfo(m).bbox.map((v) => v.map((x) => Math.round(x * 10) / 10)) : null, planes: pl.map((x) => ({ name: x.f.name, o: x.o, n: x.n, C: x.C })) }; });
    const barIds = () => ev(() => [...document.querySelectorAll("#pc3dBar select, #pc3dBar input, #pc3dBar button")].map((x) => x.id).filter(Boolean).join(" "));

    /* the +X side picked ▸ ◇ Plane = offset from it */
    await setSel("pc3dPickMode", "face"); const sx = await at3([100, 30, 20]); await p.mouse.click(sx[0], sx[1]); await p.waitForTimeout(300);
    await ev(() => document.getElementById("pc3dPlane").click()); await idle();
    const pl1 = await last(), s1 = await B3(), bar1 = await barIds();
    check("Pick the +X side ▸ ◇ Plane: Plane1 offset 20 from it (a quarter of the body, rounded), drawn at x 120 facing +X; the body unchanged (240000); Offset in the bar",
      pl1.type === "plane" && pl1.how === "offset" && pl1.name === "Plane1" && pl1.dist === "20" && s1.vol === 240000 && s1.planes.length === 1 && s1.planes[0].o[0] === 120 && JSON.stringify(s1.planes[0].n) === "[1,0,0]" && /pc3d_dist/.test(bar1) && /pc3dSketchPlane/.test(bar1), { pl1, s1, bar1 });
    await setIn("pc3d_dist", "10"); await idle();
    const s2 = await B3();
    check("Offset 10 in the bar = the plane at x 110", s2.planes[0].o[0] === 110, s2.planes);
    // its arrow: dragged 5 further = Offset 15 (live)
    const A = await ev(() => { const E = window.imageEditorInstance.E, A = E.bar3d.arrow(); return A && { d: A.d, k: A.k, word: A.word, a: A.a, u: A.u, sg: A.sg, per: A.per, z: E.S.zoom }; });
    const g0 = await scr([A.a[0] + A.u[0] * A.sg * 46 * 0.7 / A.z, A.a[1] + A.u[1] * A.sg * 46 * 0.7 / A.z]), g1 = await scr([A.a[0] + A.u[0] * (A.sg * 46 * 0.7 / A.z + 5 * A.per), A.a[1] + A.u[1] * (A.sg * 46 * 0.7 / A.z + 5 * A.per)]);
    await p.mouse.move(g0[0], g0[1]); await p.mouse.down(); const drag0 = await ev(() => window.imageEditorInstance.E.bar3d.dragging());
    for (let k = 1; k <= 8; k++) { await p.mouse.move(g0[0] + ((g1[0] - g0[0]) * k) / 8, g0[1] + ((g1[1] - g0[1]) * k) / 8); await p.waitForTimeout(40); }
    await p.waitForTimeout(300); const sLive = await B3(); await p.mouse.up(); await idle(); const pl2 = await last(), s3 = await B3();
    check("its arrow (Offset): dragged 5 further, the plane follows live, let go = Offset 15 (x 115)", A && A.k === "dist" && A.word === "Offset" && A.d === 10 && drag0 === true && Math.abs(sLive.planes[0].o[0] - 115) < 0.6 && pl2.dist === "15" && s3.planes[0].o[0] === 115, { A, drag0, live: sLive.planes[0], dist: pl2.dist });

    /* the plane picked by its border (off the body) ▸ ⇋ Mirror across it */
    const C = s3.planes[0].C, lo = C.reduce((a, c) => (c[1] > a[1] ? c : a)), lj = C.indexOf(lo), nb = C[(lj + 1) % 4], ed = [(lo[0] + nb[0]) / 2, (lo[1] + nb[1]) / 2];
    await ev(() => { window.imageEditorInstance.E.bar3d.state.pick = null; window.imageEditorInstance.E.bar3d.state.sel = []; });
    const pe = await scr(ed); await p.mouse.move(pe[0], pe[1]); await p.waitForTimeout(200); await p.mouse.click(pe[0], pe[1]); await p.waitForTimeout(300);
    const k1 = await ev(() => { const k = window.imageEditorInstance.E.bar3d.state.pick; return k && { kind: k.kind, name: k.name, n: k.ref.n }; }), bar2 = await barIds();
    check("a click on the plane's border picks the PLANE (kind plane, Plane1): ✎ Sketch on plane, ⊥ Look at, ⇋ Mirror across it", k1 && k1.kind === "plane" && k1.name === "Plane1" && /pc3dSketchFace/.test(bar2) && /pc3dMirrorPlane/.test(bar2), { k1, bar2 });
    await ev(() => document.getElementById("pc3dMirrorPlane").click()); await idle();
    const m1 = await last(), s4 = await B3();
    check("⇋ Mirror across it: the whole body mirrored across Plane1 (axis plane) = two plates, 30 apart (x 0..230, 480000)", m1.type === "mirror" && m1.axis === "plane" && !m1.of && m1.planeId === pl1.id && s4.vol === 480000 && s4.bb[1][0] === 230, { m1, s4: { vol: s4.vol, bb: s4.bb } });
    await pickFeat("Plane1"); await idle(); await setIn("pc3d_dist", "0"); await idle();
    const s5 = await B3();
    check("Plane1's Offset 0: the mirror FOLLOWS the plane - the plates side by side (x 0..200, 480000)", s5.vol === 480000 && s5.bb[1][0] === 200, { vol: s5.vol, bb: s5.bb });
    await pickFeat("Mirror1"); await idle(); const bar3 = await barIds();
    check("Mirror1 in the bar: Across 'a plane' + the Plane select", /pc3d_axis/.test(bar3) && /pc3d_planeId/.test(bar3) && (await ev(() => document.getElementById("pc3d_axis").value)) === "plane", bar3);

    /* ✎ Sketch on plane: a circle on a plane 30 off the side, extruded out of it */
    await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), b2 = JSON.parse(JSON.stringify(E.body.active(L))); b2.features = b2.features.slice(0, 2); b2.features[1].dist = "30"; E.body.commit(L, b2, "the plane only"); }); await idle();
    await pickFeat("Plane1"); await idle();
    await ev(() => document.getElementById("pc3dSketchPlane").click()); await idle();
    const look = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(); return window.PCBody.toScreen(L.smart.scene3d.view, [1, 0, 0]).map((x) => Math.round(x * 1000) / 1000); }), onF = await ev(() => window.imageEditorInstance.E.bar3d.onFace());
    check("✎ Sketch on plane: it is the drawing plane now, looked at straight (+X points at you)", onF === true && JSON.stringify(look) === "[0,0,1]", { onF, look });
    const cc = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), b = E.body.active(L); return E.body.pointOnCanvas(L, window.PCBody.itemXf(b)(130, 30, 20)); });
    await ev(([c, d]) => { const E = window.imageEditorInstance.E, S = E.S, D = E.D; E.structOp("draw", () => { const L = E.makeLayer("Peg", S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { fillOn: true, strokeOn: false }, { kind: "ellipse", x: c[0] - d / 2, y: c[1] - d / 2, w: d, h: d, fill: "#30a050" }); D.rasterize(L); S.layers.push(L); }); E.setActive(S.layers.length - 1); E.setTool("move"); E.refresh(); }, [cc, 20]);
    await p.waitForTimeout(300);
    await ev(() => document.getElementById("pc3dExtrude").click()); await idle();
    const s6 = await B3(), vp = 240000 + Math.PI * 100 * 40;
    check("a circle (d 20) drawn on it ▸ ⬆ Extrude: a peg r 10 from the plane (x 130) out 40 = x 0..170, " + Math.round(vp) + " within 0.5 %", s6.bb && Math.abs(s6.bb[1][0] - 170) < 0.6 && Math.abs(s6.vol - vp) / vp < 0.005, { vol: s6.vol, bb: s6.bb });
    await ev(() => [...document.querySelectorAll("#pc3dBar button")].find((x) => x.textContent === "⌂").click()); await idle();
    await p.screenshot({ path: "/tmp/ie3149.png" });

    /* an edge picked ▸ ◇ Plane = at 45° hinged on it; three vertices (Shift) ▸ ◇ Plane = through them */
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((l) => l.smart && l.smart.scene3d)); E.refresh(); }); await p.waitForTimeout(300);
    await reset(); await setSel("pc3dPickMode", "edge"); await p.waitForTimeout(200);
    const se = await at3([50, 0, 40]); await p.mouse.move(se[0], se[1]); await p.mouse.click(se[0], se[1]); await p.waitForTimeout(300);
    const ek = await ev(() => { const k = window.imageEditorInstance.E.bar3d.state.pick; return k && k.kind; });
    await ev(() => document.getElementById("pc3dPlane").click()); await idle();
    const pa = await last(), sa = await B3(), bara = await barIds();
    const r3 = (v) => v.map((x) => Math.round(x * 1000) / 1000);
    check("the top front edge picked ▸ ◇ Plane: at an angle (45) hinged on the edge - tilted half way from the top to the front (0, −0.707, 0.707), through the edge; Angle in the bar",
      ek === "edge" && pa.type === "plane" && pa.how === "angle" && pa.angle === "45" && sa.planes.length === 1 && JSON.stringify(r3(sa.planes[0].n)) === "[0,-0.707,0.707]" && sa.planes[0].o[1] === 0 && sa.planes[0].o[2] === 40 && /pc3d_angle/.test(bara), { ek, pa, n: sa.planes[0] && sa.planes[0].n, bara });
    await setIn("pc3d_angle", "90"); await idle(); const sb = await B3();
    check("Angle 90 = the edge's other face (the front or the top - 0° is the first of its two faces)", ["[0,-1,0]", "[0,0,1]"].includes(JSON.stringify(r3(sb.planes[0].n))), sb.planes[0]);
    await reset(); await setSel("pc3dPickMode", "vertex"); await p.waitForTimeout(200);
    const vs = [[100, 0, 40], [0, 0, 40], [100, 60, 40]];
    for (let i = 0; i < 3; i++) { const v = await at3(vs[i]); await p.mouse.move(v[0], v[1]); if (i) await p.keyboard.down("Shift"); await p.mouse.click(v[0], v[1]); if (i) await p.keyboard.up("Shift"); await p.waitForTimeout(250); }
    const nv = await ev(() => { const B = window.imageEditorInstance.E.bar3d.state; return [B.pick].concat(B.sel || []).filter(Boolean).map((k) => k.kind); });
    await ev(() => document.getElementById("pc3dPlane").click()); await idle();
    const pt = await last(), st = await B3();
    check("three corners of the top Shift+picked ▸ ◇ Plane: through them (the top's plane, z 40)", nv.length === 3 && nv.every((k) => k === "vertex") && pt.how === "three" && st.planes.length === 1 && Math.abs(Math.abs(st.planes[0].n[2]) - 1) < 1e-6 && st.planes[0].o[2] === 40, { nv, pt, pl: st.planes[0] });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the run threw - " + (e.stack || e.message)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
