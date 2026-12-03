#!/usr/bin/env node
/* bitGen Studio 3.152.0 against the RUNNING app (+ a real browser, OpenCascade in the page): MORE HOLES BY CLICKING - with a Hole
 * in the 3D bar a click on a face adds another hole there, a click on a hole adds none, Alt+click a hole takes it out (the last
 * one: the feature goes), "＋ click = a hole" off = clicks pick faces again. Tim: "allow user to put several holes on a face,
 * click will add a new hole alt+click on the hole or hole center will remove the hole". Screenshot /tmp/ie3152.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.bar3d && window.imageEditorInstance.E.bar3d.holeAt, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); localStorage.removeItem("h3.ie.bar3d.pick"); localStorage.removeItem("h3.ie.bar3d.into"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      if (window.Body3D.setEngine) window.Body3D.setEngine("occ");
      if (E.smartGuides && E.smartGuides.opt) E.smartGuides.opt.on = false;
      E.openDoc(800, 500, "ie3152.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500); });
      E.structOp("layers", () => { const L = E.makeLayer("Plate", S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { fillOn: true, strokeOn: false }, { kind: "rect", x: 250, y: 200, w: 100, h: 60, fill: "#c04040" }); D.rasterize(L); S.layers.push(L); });
      E.setActive(1); E.setTool("move"); E.refresh();
    });
    await p.waitForTimeout(300);
    await ev(() => document.getElementById("pc3dExtrude").click());
    await p.waitForFunction(() => window.imageEditorInstance.E.S.layers.some((l) => l.smart && l.smart.scene3d), null, { timeout: 120000 }); await idle();

    const PI = Math.PI, hole = PI * 9 * 15;
    const click = async (pt, alt) => { const s = await at3(pt); await p.mouse.move(s[0], s[1]); if (alt) await p.keyboard.down("Alt"); await p.mouse.click(s[0], s[1]); if (alt) await p.keyboard.up("Alt"); await p.waitForTimeout(300); await idle(); };
    const H = () => ev(() => { const E = window.imageEditorInstance.E, ac = E.body.active(E.layer()), f = ac.features.find((x) => x.type === "hole"); return { n: ac.features.length, pts: f ? f.pts.map((q) => q.p.map((x) => Math.round(x))) : null }; });
    await setSel("pc3dPickMode", "face"); const s1 = await at3([25, 45, 40]); await p.mouse.move(s1[0], s1[1]); await p.mouse.click(s1[0], s1[1]); await p.waitForTimeout(300);
    await ev(() => document.getElementById("pc3dHole").click()); await idle();
    const lab = await ev(() => { const c = document.getElementById("pc3dHoleAdd"); return c && [c.checked, c.parentNode.textContent]; });
    check("⊙ Hole made: the bar has '＋ click = a hole (1)', on", lab && lab[0] === true && /＋ click = a hole \(1\)/.test(lab[1]), lab);
    await click([70, 40, 40]); const h2 = await H(), v2 = await vol();
    check("a click on the top elsewhere ADDS a hole there (2 spots in the one Hole feature, 240000 − 2·π·9·15)", h2.n === 2 && h2.pts.length === 2 && JSON.stringify(h2.pts[1]) === "[70,40,40]" && Math.abs(240000 - v2 - 2 * hole) < 1, { h2, v2 });
    await click([60, 15, 40]); const h3 = await H(), v3 = await vol();
    check("…and another (3)", h3.pts.length === 3 && Math.abs(240000 - v3 - 3 * hole) < 1, { h3, v3 });
    await click([70, 40, 40]); const h4 = await H();
    check("a click ON a hole adds none (still 3)", h4.pts.length === 3, h4);
    await click([25, 45, 40], true); const h5 = await H(), v5 = await vol();
    check("Alt+click the first hole's middle: it is OUT (2 left: (70, 40) and (60, 15))", h5.pts.length === 2 && JSON.stringify(h5.pts) === "[[70,40,40],[60,15,40]]" && Math.abs(240000 - v5 - 2 * hole) < 1, { h5, v5 });
    await click([62.5, 15, 40], true); const h6 = await H();
    check("Alt+click inside a hole's rim (2.5 off its middle) takes that one out too (1 left)", h6.pts.length === 1 && JSON.stringify(h6.pts) === "[[70,40,40]]", h6);
    await p.screenshot({ path: "/tmp/ie3152.png" });
    await ev(() => window.imageEditorInstance.E.undo()); await idle(); const h7 = await H();
    check("Ctrl+Z puts it back (2)", h7.pts.length === 2, h7);
    await click([60, 15, 40], true); await click([70, 40, 40], true); const h8 = await H(), v8 = await vol();
    check("Alt+click the last ones: the Hole feature is GONE (the plate whole again)", h8.n === 1 && h8.pts === null && v8 === 240000, { h8, v8 });
    // the switch off: clicks pick faces again
    const s2 = await at3([25, 45, 40]); await p.mouse.move(s2[0], s2[1]); await p.mouse.click(s2[0], s2[1]); await p.waitForTimeout(300);
    await ev(() => document.getElementById("pc3dHole").click()); await idle();
    await ev(() => { const c = document.getElementById("pc3dHoleAdd"); c.checked = false; c.dispatchEvent(new Event("change")); }); await p.waitForTimeout(200);
    await click([70, 40, 40]); const h9 = await H(), k9 = await ev(() => { const k = window.imageEditorInstance.E.bar3d.state.pick; return k && k.kind; });
    check("'＋ click = a hole' OFF: a click picks the face (no new hole)", h9.pts.length === 1 && k9 === "face", { h9, k9 });
    await ev(() => { const c = document.getElementById("pc3dHoleAdd"); if (c) { c.checked = true; c.dispatchEvent(new Event("change")); } });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the run threw - " + (e.stack || e.message)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
