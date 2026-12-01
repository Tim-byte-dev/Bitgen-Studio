#!/usr/bin/env node
/* bitGen Studio 3.82.0 against the RUNNING app (+ a real browser): Properties ▸ Rotate on a text (a real slider drag, one
 * undo step); the Pen draws two paths - each its own row (Path 1, Path 2) with a 👁; a row's 👁 and 👁 Hide / Show all
 * paths; the Move tool over a path = the black arrow; a real click on it opens Properties with its 〰 Path block; ☑ 3D
 * path - a text then put on that path takes it, unticking takes it off the text too. Screenshot /tmp/path382.png */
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
  const ev = (f, a) => p.evaluate(f, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.pathVis, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, D = E.D;
      E.openDoc(600, 400, "p.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 400); });
      const L = E.makeLayer("Title", 600, 400, "text"); L.text = Object.assign({}, D.TEXT_DEFAULT, { str: "ROUND", font: "DejaVu Sans", x: 200, y: 180, size: 40, color: "#000000", align: "left" }); D.rasterize(L); E.addLayer(L, "text", false);
      E.renderLayersPanel(); E.ui.showTab("pcProps"); E.ui.props();
    });
    await p.waitForTimeout(200);
    const T = async (x, y) => { const v = await ev(() => { const s = window.imageEditorInstance.state; return { z: s.zoom, x: s.panX, y: s.panY }; }); const r = await p.locator("#ieStage").boundingBox(); return [r.x + v.x + x * v.z, r.y + v.y + y * v.z]; };
    const click = async (x, y) => { const a = await T(x, y); await p.mouse.click(a[0], a[1]); await p.waitForTimeout(80); };
    /* 1 the Rotate slider */
    const sl = p.locator("#ppTRot");
    check("text Properties has a Rotate slider", await sl.count() === 1);
    const u0 = await ev(() => window.imageEditorInstance.state.undo.length);
    const bb = await sl.boundingBox(); await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.mouse.down(); await p.mouse.move(bb.x + bb.width * 0.75, bb.y + bb.height / 2, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(200);
    const r1 = await ev(() => { const s = window.imageEditorInstance.state, L = s.layers.find((l) => l.name === "Title"); return { rot: L.text.rot, undo: s.undo.length }; });
    check("a real drag on it turns the text (≈ +90°) - one undo step", r1.rot > 60 && r1.rot < 120 && r1.undo === u0 + 1, { r1, u0 });
    /* 2 the Pen: two paths, each its own row */
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S; S.penMode = "path"; S.penOp = "new"; E.pen.setTarget(null); E.setTool("pen"); });
    await click(80, 80); await click(300, 60); await click(520, 90); await p.keyboard.press("Enter"); await p.waitForTimeout(100);
    await click(80, 330); await click(300, 300); await click(520, 340); await p.keyboard.press("Enter"); await p.waitForTimeout(100);
    await ev(() => { const E = window.imageEditorInstance.E; E.ui.showTab("pcPaths"); E.ui.paths(); });
    await p.waitForTimeout(150);
    const s2 = await ev(() => { const S = window.imageEditorInstance.state; return { names: S.paths.map((e) => e.name), work: !!S.work, rows: [...document.querySelectorAll("#pcPaths .pnrow")].map((r) => r.textContent), all: (document.getElementById("pnAllB") || {}).textContent }; });
    check("the Pen draws two paths - each its own row with a 👁 (Path 1, Path 2), no Work Path", s2.names.join() === "Path 1,Path 2" && !s2.work && s2.rows.filter((t) => /^👁Path [12]$/.test(t)).length === 2 && /Hide all paths/.test(s2.all), s2);
    await p.locator("#pcPaths .pnrow .pneye").first().click(); await p.waitForTimeout(100);
    const s3 = await ev(() => window.imageEditorInstance.state.paths.map((e) => !!e.hidden));
    check("a row's 👁 hides that path only", s3.filter(Boolean).length === 1, s3);
    await p.locator("#pnAllB").click(); await p.waitForTimeout(100);
    const s4 = await ev(() => ({ h: window.imageEditorInstance.state.paths.map((e) => !!e.hidden), t: document.getElementById("pnAllB").textContent }));
    check("👁 at the top of the tab: some still showing -> all hidden, the button now says Show all", s4.h.every(Boolean) && /Show all paths/.test(s4.t), s4);
    await p.locator("#pnAllB").click(); await p.waitForTimeout(100);
    check("...and again: every path shown", await ev(() => window.imageEditorInstance.state.paths.every((e) => !e.hidden)));
    /* 3 the black arrow, a click opens Path properties */
    await ev(() => { const E = window.imageEditorInstance.E; E.pen.setTarget(null); E.setTool("move"); E.ui.showTab("pcLayers"); });
    const on = await ev(() => { const S = window.imageEditorInstance.state, Q = window.PCPath, e = S.paths[1], c = Q.segs(e.path.subs[0])[0]; return Q.cubicAt(c, 0.5); });
    const a = await T(on[0], on[1]), off = await T(300, 200);
    await p.mouse.move(off[0], off[1]); await p.mouse.move(a[0], a[1], { steps: 4 }); await p.waitForTimeout(80);
    const c1 = await ev(() => ({ on: window.imageEditorInstance.E.pathArrow(), cur: document.getElementById("ieStage").style.cursor }));
    await p.mouse.move(off[0], off[1], { steps: 4 }); await p.waitForTimeout(80);
    const c2 = await ev(() => ({ on: window.imageEditorInstance.E.pathArrow(), cur: document.getElementById("ieStage").style.cursor }));
    check("the Move tool over a path = the black arrow; off it = the tool's own cursor again", c1.on && /svg/.test(c1.cur) && !c2.on && !/svg/.test(c2.cur), { c1: c1.cur.slice(0, 40), c2 });
    await p.mouse.move(a[0], a[1], { steps: 3 }); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(200);
    const s5 = await ev(() => { const S = window.imageEditorInstance.state; return { t: S.ptarget, block: !!document.getElementById("ppPath"), cb: !!document.getElementById("ppP3D"), name: (document.getElementById("ppPName") || {}).value, propsOn: document.getElementById("pcProps").classList.contains("on") }; });
    check("a real click on it picks Path 2 and opens Properties with its 〰 Path block (name, ☐ 🧊 3D path)", s5.t && s5.t.k === "saved" && s5.block && s5.cb && s5.name === "Path 2" && s5.propsOn, s5);
    await p.locator("#ppP3D").check(); await p.waitForTimeout(150);
    const s6 = await ev(() => { const S = window.imageEditorInstance.state; return { d3: S.paths[1].d3 && S.paths[1].d3.on, turn: !!document.getElementById("ppP3T") }; });
    check("☑ 🧊 3D path: the path is 3D, its Turn / Tilt / Lens show", s6.d3 && s6.turn, s6);
    await p.screenshot({ path: "/tmp/path382.png" });
    /* 4 a text put on that path takes its 3D; unticking takes it off the text too */
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S; E.setActive(S.layers.findIndex((l) => l.name === "Title")); E.ui.run("layer.addtexttopath"); });
    await p.waitForTimeout(100);
    const on2 = await ev(() => { const S = window.imageEditorInstance.state, Q = window.PCPath, c = Q.segs(S.paths[1].path.subs[0])[1]; return Q.cubicAt(c, 0.5); });
    await click(on2[0], on2[1]); await p.waitForTimeout(200);
    const s7 = await ev(() => { const L = window.imageEditorInstance.state.layers.find((l) => l.name === "Title"); return { onp: !!(L.text.path && L.text.path.src), d3: !!(L.text.path && L.text.path.d3 && L.text.path.d3.on) }; });
    check("Title put on Path 2 takes the path's 3D", s7.onp && s7.d3, s7);
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S; E.pen.setTarget({ k: "saved", id: S.paths[1].id }); E.ui.showTab("pcProps"); E.ui.props(); });
    const lst = await ev(() => (document.getElementById("ppPath") || {}).textContent || "");
    await p.locator("#ppP3D").uncheck(); await p.waitForTimeout(200);
    const s8 = await ev(() => { const S = window.imageEditorInstance.state, L = S.layers.find((l) => l.name === "Title"); return { path: !!(S.paths[1].d3 && S.paths[1].d3.on), text: !!(L.text.path.d3 && L.text.path.d3.on) }; });
    check("the Path block lists what is on it (Title); ☐ 3D path off = off on the text too", /On it: Title/.test(lst) && !s8.path && !s8.text, { s8, lst: lst.slice(0, 200) });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
