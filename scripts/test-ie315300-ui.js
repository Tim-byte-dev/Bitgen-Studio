#!/usr/bin/env node
/* bitGen Studio 3.153.0 against the RUNNING app (+ a real browser, OpenCascade in the page): CONSTRAINTS WITHOUT A SKETCH MODE - a
 * boss on a plate, the plate's top + the boss's top Shift-picked ▸ ↔ Dimension (10) - typed 25, its arrow dragged to 30 (the boss
 * follows), the dimension line drawn; ≡ Flush = the boss gone into the plate. Tim: "i would like constraints but i prefer our
 * workstyle without the need to go into a sketch mode" … "and go next". Screenshot /tmp/ie3153.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.bar3d && window.imageEditorInstance.E.bar3d.addDim, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); localStorage.removeItem("h3.ie.bar3d.pick"); localStorage.removeItem("h3.ie.bar3d.into"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      if (window.Body3D.setEngine) window.Body3D.setEngine("occ");
      if (E.smartGuides && E.smartGuides.opt) E.smartGuides.opt.on = false;
      E.openDoc(800, 500, "ie3153.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500); });
      E.structOp("layers", () => { const L = E.makeLayer("Plate", S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { fillOn: true, strokeOn: false }, { kind: "rect", x: 250, y: 200, w: 100, h: 60, fill: "#c04040" }); D.rasterize(L); S.layers.push(L); });
      E.setActive(1); E.setTool("move"); E.refresh();
    });
    await p.waitForTimeout(300);
    await ev(() => document.getElementById("pc3dExtrude").click());
    await p.waitForFunction(() => window.imageEditorInstance.E.S.layers.some((l) => l.smart && l.smart.scene3d), null, { timeout: 120000 }); await idle();

    const barIds = () => ev(() => [...document.querySelectorAll("#pc3dBar select, #pc3dBar input, #pc3dBar button")].map((x) => x.id).filter(Boolean).join(" "));
    const click = async (pt, shift) => { const s = await at3(pt); await p.mouse.move(s[0], s[1]); if (shift) await p.keyboard.down("Shift"); await p.mouse.click(s[0], s[1]); if (shift) await p.keyboard.up("Shift"); await p.waitForTimeout(300); };
    const two = async () => { await setSel("pc3dPickMode", "face"); await click([10, 50, 40]); await click([60, 32, 50], true); };
    /* a boss: the top offset in 25, raised 10 */
    await setSel("pc3dPickMode", "face"); await click([25, 45, 40]);
    await ev(() => document.getElementById("pc3dOffset").click()); await idle();
    await setIn("pc3d_inset", "25"); await idle(); await setIn("pc3d_depth", "10"); await idle();
    const v0 = await vol();
    await two(); const bar1 = await barIds(), np = await ev(() => { const B = window.imageEditorInstance.E.bar3d.state; return [B.pick].concat(B.sel || []).filter(Boolean).map((k) => k.kind).join(); });
    check("a boss (50 × 10 × 10) on the plate; its top + the plate's top Shift-picked: the bar offers ↔ Dimension and ≡ Flush (they face the same way)", v0 === 245000 && np === "face,face" && /pc3dDim/.test(bar1) && /pc3dFlush/.test(bar1), { v0, np, bar1 });
    await ev(() => document.getElementById("pc3dDim").click()); await idle();
    const d1 = await last(), v1 = await vol(), bar2 = await barIds();
    check("↔ Dimension: Dim1 = 10 (measured), the body as it was; Distance + Move in the bar", d1.type === "dimface" && d1.name === "Dim1" && d1.value === "10" && d1.move === "b" && v1 === 245000 && /pc3d_value/.test(bar2) && /pc3d_move/.test(bar2), { d1, v1, bar2 });
    await setIn("pc3d_value", "25"); await idle(); const v2 = await vol();
    check("Distance 25: the boss's top (the 2nd face) goes up to keep it - 240000 + 50·10·25", v2 === 252500, v2);
    const A = await ev(() => { const E = window.imageEditorInstance.E, A = E.bar3d.arrow(); return A && { d: A.d, k: A.k, word: A.word, a: A.a, u: A.u, sg: A.sg, per: A.per, z: E.S.zoom }; });
    const g0 = await scr([A.a[0] + A.u[0] * A.sg * 46 * 0.7 / A.z, A.a[1] + A.u[1] * A.sg * 46 * 0.7 / A.z]), g1 = await scr([A.a[0] + A.u[0] * (A.sg * 46 * 0.7 / A.z + 5 * A.per), A.a[1] + A.u[1] * (A.sg * 46 * 0.7 / A.z + 5 * A.per)]);
    await p.mouse.move(g0[0], g0[1]); await p.mouse.down(); const drag0 = await ev(() => window.imageEditorInstance.E.bar3d.dragging());
    for (let k = 1; k <= 8; k++) { await p.mouse.move(g0[0] + ((g1[0] - g0[0]) * k) / 8, g0[1] + ((g1[1] - g0[1]) * k) / 8); await p.waitForTimeout(40); }
    await p.waitForTimeout(300); await p.mouse.up(); await idle(); const d3 = await last(), v3 = await vol();
    check("its arrow (Distance, on the boss's top): dragged 5 further = 30 (240000 + 15000)", A && A.k === "value" && A.word === "Distance" && A.d === 25 && drag0 === true && d3.value === "30" && v3 === 255000, { A, drag0, value: d3.value, v3 });
    await p.screenshot({ path: "/tmp/ie3153.png" });
    await setIn("pc3d_value", "10"); await idle(); const d4 = await last();
    check("the Offset's own Depth stays 10 - the dimension is a feature of its own (after it in the history)", d4.names.join() === "Extrude1,Offset1,Dim1", d4.names);
    /* ≡ Flush */
    await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), b2 = JSON.parse(JSON.stringify(E.body.active(L))); b2.features = b2.features.slice(0, 2); E.body.commit(L, b2, "the boss only"); }); await idle();
    await two(); await ev(() => document.getElementById("pc3dFlush").click()); await idle();
    const f1 = await last(), vf = await vol();
    check("≡ Flush: Flush1 (0) - the boss's top flush with the plate's: the plain plate again (240000)", f1.type === "dimface" && f1.name === "Flush1" && f1.value === "0" && vf === 240000, { f1, vf });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the run threw - " + (e.stack || e.message)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
