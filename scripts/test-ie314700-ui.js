#!/usr/bin/env node
/* bitGen Studio 3.147.0 against the RUNNING app (+ a real browser, OpenCascade in the page): EDITABLE 3D TEXT - a text layer is a
 * profile of its own (its letters' outlines from the font file, kept and read again when it changes): T Text on face makes a
 * TEXT layer, ⬆ Extrude raises it, the 3D bar's Text / Size change it and the body follows (one undo step; Ctrl+Z puts it
 * back); any text layer picked can be extruded into a body too. Tim: "can we keep the text editable, that will be very useful". */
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
  /** idle: nothing building, the text's outlines read, the 3D layers checked again (pcbody's quiet rebuild after 350 ms) */
  const idle = async () => { await p.waitForTimeout(500); await p.waitForFunction(() => !window.imageEditorInstance.E.body.busy(), null, { timeout: 120000 }); await p.waitForTimeout(900); await p.waitForFunction(() => !window.imageEditorInstance.E.body.busy(), null, { timeout: 120000 }); await p.waitForTimeout(300); };
  const setSel = (id, v) => ev(([id, v]) => { const s = document.getElementById(id); s.value = v; s.dispatchEvent(new Event("change")); }, [id, v]);
  const setIn = (id, v) => ev(([id, v]) => { const i = document.getElementById(id); i.value = v; i.dispatchEvent(new Event("change")); }, [id, v]);
  const scr = (c) => ev((c) => { const E = window.imageEditorInstance.E, r = E.stage.getBoundingClientRect(); return [r.left + E.S.panX + c[0] * E.S.zoom, r.top + E.S.panY + c[1] * E.S.zoom]; }, c);
  const at3 = async (q) => scr(await ev((q) => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.smart && l.smart.scene3d), b = E.body.active(L); return E.body.pointOnCanvas(L, window.PCBody.itemXf(b)(q[0], q[1], q[2])); }, q));
  const vol = (name) => ev((nm) => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.smart && l.smart.scene3d && (!nm || l.name === nm)), m = E.body.meshOf(L, E.body.active(L)); return m ? Math.round(m.volume) : null; }, name);
  const undoN = () => ev(() => window.imageEditorInstance.E.S.undo.length);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.bar3d && window.imageEditorInstance.E.bar3d.editText, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); localStorage.removeItem("h3.ie.bar3d.pick"); localStorage.removeItem("h3.ie.bar3d.into"); localStorage.removeItem("h3.ie.bar3d.text"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      if (window.Body3D.setEngine) window.Body3D.setEngine("occ");
      if (E.smartGuides && E.smartGuides.opt) E.smartGuides.opt.on = false;
      E.openDoc(800, 500, "ie3147.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500); });
      E.structOp("layers", () => { const L = E.makeLayer("Plate", S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { fillOn: true, strokeOn: false }, { kind: "rect", x: 250, y: 200, w: 100, h: 60, fill: "#c04040" }); D.rasterize(L); S.layers.push(L); });
      E.setActive(1); E.setTool("move"); E.refresh();
    });
    await p.waitForTimeout(300);
    await ev(() => document.getElementById("pc3dExtrude").click());
    await p.waitForFunction(() => window.imageEditorInstance.E.S.layers.some((l) => l.smart && l.smart.scene3d), null, { timeout: 120000 }); await idle();
    const L3 = await ev(() => window.imageEditorInstance.E.layer().name);

    /* ---- text on the top face: a TEXT layer, extruded */
    await setSel("pc3dPickMode", "face"); const s = await at3([50, 30, 40]); await p.mouse.click(s[0], s[1]); await p.waitForTimeout(300);
    await ev(() => document.getElementById("pc3dTextFace").click()); await p.waitForTimeout(300);
    await ev(() => { document.getElementById("b3tStr").value = "AB"; document.getElementById("b3tFont").value = "Open Sans"; document.getElementById("b3tBold").checked = true; });
    await ev(() => [...document.querySelectorAll("button")].find((x) => x.textContent === "T Place the text").click());
    await p.waitForFunction(() => window.imageEditorInstance.E.S.layers.some((l) => /^T AB/.test(l.name)), null, { timeout: 30000 }); await idle();
    const tl = await ev(() => { const L = window.imageEditorInstance.E.layer(); return { type: L.type, str: L.text && L.text.str, bar: document.getElementById("pc3dBar").innerText }; });
    await ev(() => document.getElementById("pc3dExtrude").click()); await idle();
    const vAB = await vol(L3), bar = await ev(() => ({ text: (document.getElementById("pc3dText") || {}).value, size: (document.getElementById("pc3dTextSize") || {}).value, font: (document.getElementById("pc3dTextFont") || {}).value }));
    check("T Text on face 'AB' now makes a TEXT layer (it stays text), on the face; ⬆ Extrude = raised letters; the 3D bar shows the feature's Text / Font / Size", tl.type === "text" && tl.str === "AB" && /on a face of/.test(tl.bar) && vAB > 240000 && bar.text === "AB" && bar.font === "Open Sans" && +bar.size > 0, { tl, vAB, bar });

    /* ---- edit the text in the 3D bar: the body follows */
    const u0 = await undoN();
    await setIn("pc3dText", "ABC"); await idle();
    const vABC = await vol(L3), t2 = await ev(() => { const E = window.imageEditorInstance.E, T = E.S.layers.find((l) => /^T AB/.test(l.name)); return T && { str: T.text.str, name: T.name, visible: T.visible }; }), u1 = await undoN();
    check("the bar's Text 'ABC': the text layer changed (renamed, still hidden), its letters read again and the body follows - more raised letters (" + (vABC - 240000) + " vs " + (vAB - 240000) + "); ONE undo step", t2 && t2.str === "ABC" && t2.name === "T ABC" && t2.visible === false && vABC - 240000 > (vAB - 240000) * 1.25 && u1 === u0 + 1, { t2, vAB, vABC, u0, u1 });
    const sz0 = await ev(() => +document.getElementById("pc3dTextSize").value);
    await setIn("pc3dTextSize", String(Math.round(sz0 * 0.5))); await idle();
    const vSmall = await vol(L3);
    check("Size halved: smaller letters - the raised part a good deal less (" + (vSmall - 240000) + ")", vSmall - 240000 < (vABC - 240000) * 0.6 && vSmall > 240000, { sz0, vSmall, vABC });
    await ev(() => window.imageEditorInstance.E.undo()); await idle(); await ev(() => window.imageEditorInstance.E.undo()); await idle();
    const vBack = await vol(L3), t3 = await ev(() => window.imageEditorInstance.E.S.layers.find((l) => /^T AB/.test(l.name)).text.str);
    check("Ctrl+Z twice: 'AB' again and the body follows back (" + vBack + " = " + vAB + ")", t3 === "AB" && Math.abs(vBack - vAB) <= 2, { t3, vBack, vAB });

    /* ---- any text layer: picked, ⬆ Extrude in the 3D bar, edited by the Type tool's model */
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S; E.structOp("a text", () => { const L = E.makeLayer("Hi", S.w, S.h, "text"); L.text = Object.assign({}, E.D.TEXT_DEFAULT, { str: "Hi", font: "Open Sans", size: 60, x: 60, y: 60, color: "#1060c0" }); E.D.rasterize(L); S.layers.push(L); S.active = S.layers.length - 1; }); E.setTool("move"); E.refresh(); });
    await p.waitForTimeout(1200); await ev(() => window.imageEditorInstance.E.bar3d.paint());
    const tb = await ev(() => ({ on: document.getElementById("pc3dRow").classList.contains("on"), ext: !!document.getElementById("pc3dExtrude") }));
    await ev(() => { const off = document.getElementById("pc3dFaceOff"); if (off) off.click(); });   // the face is still the drawing plane - off it
    await p.waitForTimeout(200);
    await ev(() => { const s = document.getElementById("pc3dInto"); s.value = "new"; s.dispatchEvent(new Event("change")); });
    await ev(() => document.getElementById("pc3dExtrude").click());
    await p.waitForFunction(() => window.imageEditorInstance.E.S.layers.filter((l) => l.smart && l.smart.scene3d).length === 2, null, { timeout: 120000 }); await idle();
    const L4 = await ev(() => window.imageEditorInstance.E.layer().name), vHi = await vol(L4);
    await ev(() => { const E = window.imageEditorInstance.E, T = E.S.layers.find((l) => l.name === "Hi"); E.structOp("type", () => { T.text.str = "Hi!!"; E.D.rasterize(T); }); E.refresh(); E.drawOverlay(); }); await idle();
    const vHi2 = await vol(L4);
    check("any text layer picked: the 3D bar's ⬆ Extrude makes a body of its letters (a new 3D layer, " + vHi + "); the text edited as text ('Hi!!') - the body follows (" + vHi2 + ")", tb.on && tb.ext && vHi > 0 && vHi2 > vHi, { tb, vHi, vHi2 });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the run threw - " + (e.stack || e.message)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
