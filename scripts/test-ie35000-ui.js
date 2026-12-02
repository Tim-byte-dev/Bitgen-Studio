#!/usr/bin/env node
/* bitGen Studio 3.50.0 against the RUNNING app (+ a real browser): the 🩹 Remove tool (real strokes, ⚡ Quick and ✨ AI
 * paths, strokes waiting for ✓ Remove), ✨ Find distractions (a stand-in segmenter - the real one needs its model), and
 * full screen Tab / Shift+Tab. No Playwright = SKIP. */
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
  const px = (x, y) => ev(([x, y]) => Array.from(window.imageEditorInstance.E.flatten().getContext("2d").getImageData(x, y, 1, 1).data.slice(0, 3)), [x, y]);
  const dark = (c) => c[0] < 120 && c[1] < 120 && c[2] < 120, white = (c) => c[0] > 230 && c[1] > 230 && c[2] > 230;
  const stroke = async (pts) => {                       // doc coordinates -> the screen, a real mouse stroke
    const r = await ev(() => { const E = window.imageEditorInstance.E, b = document.getElementById("ieCanvas").getBoundingClientRect(); return { l: b.left, t: b.top, w: b.width, h: b.height, W: E.S.w, H: E.S.h }; });
    const at = ([x, y]) => [r.l + (x + 0.5) * r.w / r.W, r.t + (y + 0.5) * r.h / r.H];
    const [x0, y0] = at(pts[0]); await p.mouse.move(x0, y0); await p.mouse.down();
    for (const q of pts.slice(1)) { const [x, y] = at(q); await p.mouse.move(x, y, { steps: 6 }); }
    await p.mouse.up(); await p.waitForTimeout(150);
  };
  const fresh = (name) => ev((n) => { const E = window.imageEditorInstance.E; E.openDoc(200, 100, n, (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 200, 100); }); E.setTool("paint"); E.setFg && E.setFg("#000000"); E.setSize && E.setSize(8); }, name);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.removeTool, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await p.evaluate(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => window.imageEditorInstance.E.docs.setTabs(true));
    const pic = (name) => ev((n) => { const E = window.imageEditorInstance.E; E.openDoc(200, 100, n, (g) => { g.fillStyle = "#808080"; g.fillRect(0, 0, 200, 100); g.fillStyle = "#ff0000"; g.fillRect(40, 40, 12, 12); g.fillStyle = "#0000ff"; g.fillRect(140, 40, 12, 12); }); E.setTool("remove"); E.setSize && E.setSize(26); }, name);
    const red = (c) => c[0] > 180 && c[1] < 80, grey = (c) => Math.abs(c[0] - 128) < 30 && Math.abs(c[1] - 128) < 30 && Math.abs(c[2] - 128) < 30;

    // ---- ⚡ Quick, after each stroke
    await pic("rm.png");
    await ev(() => { const E = window.imageEditorInstance.E; E.S.rmMode = "quick"; E.S.rmAuto = true; E.S.rmOut = "layer"; E.renderOptions(); });
    const opts = await ev(() => ["prmSize", "prmMode", "prmShadow", "prmAuto", "prmOut", "prmFind"].every((id) => !!document.getElementById(id)));
    check("the Remove tool's bar: Size, Mode (✨ AI / ⚡ Quick), Shadows too, After each stroke, Output, ✨ Find distractions", opts);
    const u0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await stroke([[42, 46], [50, 46]]);
    await p.waitForTimeout(300);
    const q1 = { dot: await px(46, 46), blue: await px(146, 46), u: await ev(() => window.imageEditorInstance.E.S.undo.length) };
    check("⚡ Quick: a real stroke over the red square removes it (grey now), the blue one stays, one undo step", grey(q1.dot) && q1.blue[2] > 200 && q1.u === u0 + 1, q1);
    await p.keyboard.press("Control+z"); await p.waitForTimeout(150);
    check("one undo brings it back", red(await px(46, 46)));

    // ---- strokes waiting, then ✓ Remove into a new layer
    await ev(() => { const E = window.imageEditorInstance.E; E.S.rmAuto = false; E.S.rmOut = "new"; E.renderOptions(); });
    await stroke([[42, 44], [50, 44]]); await stroke([[42, 48], [50, 48]]);
    const wait = await ev(() => ({ go: !!document.getElementById("prmGo"), still: window.imageEditorInstance.E.removeTool.state() }));
    check("After each stroke off: the strokes wait (red) and ✓ Remove appears", wait.go && wait.still.mask, wait);
    const n0 = await ev(() => window.imageEditorInstance.E.S.layers.length);
    await p.click("#prmGo"); await p.waitForTimeout(300);
    const nl = await ev(() => { const E = window.imageEditorInstance.E; return { n: E.S.layers.length, name: E.S.layers[E.S.active].name }; });
    check("✓ Remove with Output ▸ New layer: a 'Removed' layer on top, the picture grey there", nl.n === n0 + 1 && nl.name === "Removed" && grey(await px(46, 46)), nl);

    // ---- ✨ AI: runAI gets the strokes as the mask, the selection untouched
    await pic("rm2.png");
    const ai = await ev(async () => {
      const E = window.imageEditorInstance.E, got = {}; E.S.rmMode = "ai"; E.S.rmAuto = true; E.S.rmShadow = true; E.renderOptions();
      E.selectAll && E.selectAll(); const selBefore = E.S.selCount;
      const keep = E.runAI; E.runAI = async (o) => { got.mode = o.mode; got.n = o.mask ? o.mask.reduce((s, v) => s + (v > 127 ? 1 : 0), 0) : 0; got.below = o.mask ? o.mask[70 * 200 + 46] : 0; got.above = o.mask ? o.mask[22 * 200 + 46] : 0; };
      window.__rmKeep = keep; window.__rmGot = got; window.__selBefore = selBefore; return true;
    });
    await stroke([[42, 46], [50, 46]]); await p.waitForTimeout(200);
    const g = await ev(() => { const E = window.imageEditorInstance.E, got = window.__rmGot; E.runAI = window.__rmKeep; return Object.assign({ sel: E.S.selCount, selBefore: window.__selBefore }, got); });
    check("✨ AI: ✨ Remove runs with the stroke as its mask (grown; Shadows too reaches further down than up); the selection untouched", g.mode === "remove" && g.n > 200 && g.below > 127 && !(g.above > 127) && g.sel === g.selBefore, g);

    // ---- ✨ Find distractions with a stand-in segmenter (a mask over the blue square)
    await pic("rm3.png");
    const fd = await ev(async () => {
      const E = window.imageEditorInstance.E, c = document.createElement("canvas"); c.width = 200; c.height = 100; const gg = c.getContext("2d"); gg.fillStyle = "#000"; gg.fillRect(0, 0, 200, 100); gg.fillStyle = "#fff"; gg.fillRect(136, 36, 20, 20);
      const keep = E.segRequest, asked = []; E.segRequest = async (op, f) => { asked.push(op + ":" + f.prompt); return { masks: [{ url: c.toDataURL() }], note: "" }; };
      E.S.rmMode = "quick"; E.S.rmOut = "layer";
      await E.removeTool.findDistractions(["people"]); E.segRequest = keep;
      const ov = document.getElementById("ieOverlay").getContext("2d").getImageData(146, 46, 1, 1).data;
      return { asked, found: E.removeTool.state().found, red: Array.from(ov), go: !!document.getElementById("prmGo") };
    });
    check("✨ Find distractions ▸ People: Segment Anything asked for 'person', the found area shown in red, ✓ Remove offered", fd.asked.join() === "text:person" && fd.found && fd.red[3] > 60 && fd.red[0] > fd.red[2] && fd.go, fd);
    await p.click("#prmGo"); await p.waitForTimeout(300);
    check("✓ Remove takes the found area away (the blue square), the red one stays", grey(await px(146, 46)) && red(await px(46, 46)));

    // ---- full screen keys
    await ev(() => { if (!document.body.classList.contains("ie-full")) window.imageEditorInstance.E.setFull(true); window.imageEditorInstance.E.setTool("move"); document.getElementById("ieStage").focus(); });
    await p.waitForTimeout(300);
    await p.keyboard.press("Shift+Tab"); await p.waitForTimeout(200);
    const st1 = await ev(() => { const kx = document.querySelector(".kx"); return { full: document.body.classList.contains("ie-full"), tools: getComputedStyle(document.getElementById("kxTools")).display, side: getComputedStyle(document.getElementById("pcPanels")).display }; });
    check("full screen + Shift+Tab: the toolbox AND the panels hide (still full screen)", st1.full && st1.tools === "none" && st1.side === "none", st1);
    await p.keyboard.press("Shift+Tab"); await p.waitForTimeout(200);
    const st2 = await ev(() => ({ tools: getComputedStyle(document.getElementById("kxTools")).display, side: getComputedStyle(document.getElementById("pcPanels")).display }));
    check("Shift+Tab again: both back", st2.tools !== "none" && st2.side !== "none", st2);
    await p.keyboard.press("Shift+Tab"); await p.waitForTimeout(150);
    await p.keyboard.press("Tab"); await p.waitForTimeout(300);
    const st3 = await ev(() => ({ full: document.body.classList.contains("ie-full"), tools: getComputedStyle(document.getElementById("kxTools")).display }));
    check("Tab in full screen: back to normal mode, the toolbox shown again", !st3.full && st3.tools !== "none", st3);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: " + (e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
