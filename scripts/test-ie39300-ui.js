#!/usr/bin/env node
/* bitGen Studio 3.93.0 against the RUNNING app (+ a real browser): the Drop Shadow tool's kinds - a PERSPECTIVE shadow
 * dragged from the bottom edge (lies on the ground, sheared; its handle; Fade and Stretch on the bar), the feather
 * direction, ◩ an INNER shadow dragged on the canvas, ▰ a BLOCK shadow swept along the drag. Screenshot /tmp/sh393.png */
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
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.shadowTool && window.imageEditorInstance.E.shadowTool.setKind, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E;
      E.openDoc(600, 400, "shadow393.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 400); });
      E.ui.run("layer.new"); const L = E.layer(); L.name = "Red"; const g = L.canvas.getContext("2d"); g.fillStyle = "#ff0000"; g.fillRect(200, 150, 100, 100); E.refresh(); E.renderLayersPanel();
      E.setTool("dropshadow"); E.shadowTool.setKind("drop");
    });
    await p.waitForTimeout(300);
    const XY = (x, y) => ev(([x, y]) => { const E = window.imageEditorInstance.E, S = E.S, r = E.stage.getBoundingClientRect(); return [r.left + S.panX + x * S.zoom, r.top + S.panY + y * S.zoom]; }, [x, y]);
    const px = (x, y) => ev(([x, y]) => Array.from(window.imageEditorInstance.E.flatten().getContext("2d").getImageData(x, y, 1, 1).data), [x, y]);
    const st = (k) => ev((k) => { const s = window.imageEditorInstance.E.layer().styles; return s && s[k] ? JSON.parse(JSON.stringify(s[k])) : null; }, k);
    async function drag(x0, y0, x1, y1) { const [a, b2] = await XY(x0, y0), [c, d] = await XY(x1, y1); await p.mouse.move(a, b2); await p.mouse.down(); for (let k = 1; k <= 10; k++) await p.mouse.move(a + (c - a) * k / 10, b2 + (d - b2) * k / 10); await p.mouse.up(); await p.waitForTimeout(300); }
    const kinds = await ev(() => [...document.querySelectorAll("[data-dsk]")].map((x) => x.dataset.dsk).join());
    check("the Drop Shadow tool's bar: ◪ Drop, ◩ Inner, ▰ Block", kinds === "drop,inner,block", kinds);
    // a perspective shadow from the bottom edge: the top's middle (250, 150) dragged to (320, 200)
    await drag(250, 246, 320, 200);
    let s = await st("shadow");
    check("pressed in the bottom edge band + dragged: a perspective shadow from the bottom (kx 0.7, ky 0.5)", s && s.on && s.persp && s.persp.on && s.persp.edge === "bottom" && Math.abs(s.persp.kx - 0.7) < 0.03 && Math.abs(s.persp.ky - 0.5) < 0.03, s);
    await ev(() => { const o = document.querySelector("#pdsSize"); o.value = "0"; o.dispatchEvent(new Event("input")); o.dispatchEvent(new Event("change")); });
    await ev(() => { const o = document.querySelector("#pdsFade"); o.value = "0"; o.dispatchEvent(new Event("input")); o.dispatchEvent(new Event("change")); });
    await p.waitForTimeout(250);
    const lying = await px(320, 225), above = await px(320, 170), body = await px(250, 200), far0 = await px(340, 205);
    check("…drawn lying on the ground: dark at (320, 225) beside the square, white above it at (320, 170), the square red", lying[0] < 120 && above[0] > 245 && above[1] > 245 && body[0] > 240 && body[1] < 20, { lying, above, body });
    const h = await ev(() => window.imageEditorInstance.E.shadowTool.handleOf(window.imageEditorInstance.E.layer()));
    check("…its handle where the pointer let go (320, 200), the line from the bottom edge's middle", Math.abs(h.x - 320) < 2 && Math.abs(h.y - 200) < 2 && Math.abs(h.ax - 250) < 2 && Math.abs(h.ay - 250) < 3 && h.persp === "bottom", h);
    await ev(() => { const o = document.querySelector("#pdsFade"); o.value = "100"; o.dispatchEvent(new Event("input")); o.dispatchEvent(new Event("change")); }); await p.waitForTimeout(250);
    const farEnd = await px(340, 205), mid = await px(320, 225);
    check("Fade 100 %: the far end almost gone (it was dark with Fade 0), half way lighter too", far0[0] < 120 && farEnd[0] > far0[0] + 100 && mid[0] > lying[0] + 30, { far0, farEnd, lying, mid });
    await ev(() => { const o = document.querySelector("#pdsStr"); o.value = "200"; o.dispatchEvent(new Event("input")); o.dispatchEvent(new Event("change")); }); await p.waitForTimeout(250);
    const h2 = await ev(() => window.imageEditorInstance.E.shadowTool.handleOf(window.imageEditorInstance.E.layer()));
    check("Stretch 200 %: the shadow twice as long (its handle at (390, 150))", Math.abs(h2.x - 390) < 3 && Math.abs(h2.y - 150) < 3, h2);
    await p.screenshot({ path: "/tmp/sh393.png" });
    // drag the handle back
    await drag(h2.x, h2.y, 300, 200);
    s = await st("shadow");
    check("dragging the handle reshapes it (still from the bottom edge, its stretch kept)", s.persp.edge === "bottom" && s.persp.stretch === 200 && Math.abs(s.persp.kx * 2 - 0.5) < 0.04, s.persp);
    // a flat one with Feather Inside: nothing soft outside the shifted square
    await ev(() => { const E = window.imageEditorInstance.E; E.undo(); E.undo(); E.undo(); E.undo(); E.undo(); E.setLayer(E.layer(), "t", (x) => { x.styles = Object.assign({}, x.styles); x.styles.shadow = { on: false }; }); E.renderOptions(); });
    await drag(250, 200, 270, 220);
    await ev(() => { const o = document.querySelector("#pdsSize"); o.value = "30"; o.dispatchEvent(new Event("input")); o.dispatchEvent(new Event("change")); }); await p.waitForTimeout(200);
    const soft = await px(260, 278);
    await ev(() => { const o = document.querySelector("#pdsFd"); o.value = "inside"; o.dispatchEvent(new Event("change")); }); await p.waitForTimeout(250);
    const inside = await px(260, 278), core = await px(310, 260);
    check("Feather Inside: the blur no longer spills past the shadow's edge (the corner below stays white), the shadow is still there", soft[0] < 250 && inside[0] > 250 && core[0] < 200, { soft, inside, core });
    s = await st("shadow");
    check("…a flat shadow (no perspective), feather inside kept on the style", s.fdir === "inside" && !(s.persp && s.persp.on) && s.distance === 28, s);
    // ◩ Inner
    await ev(() => window.imageEditorInstance.E.shadowTool.setKind("inner"));
    await drag(250, 200, 262, 212);
    const ins = await st("innerShadow"), inPx = await px(205, 155), farPx = await px(295, 245);
    check("◩ Inner: the drag sets the inner shadow (17 px), dark inside the top-left edge, the far corner red", ins && ins.on && ins.distance === 17 && inPx[0] < 200 && farPx[0] > inPx[0] + 80 && farPx[1] < 30, { ins, inPx, farPx });
    // ▰ Block
    await ev(() => window.imageEditorInstance.E.shadowTool.setKind("block"));
    await ev(() => { const c = document.querySelector("#pdsBColor"); c.value = "#123456"; c.dispatchEvent(new Event("change")); });
    await drag(250, 200, 290, 240);
    const bk = await st("blockShadow"), sw = await px(330, 270), left = await px(190, 200);
    check("▰ Block: a solid shadow swept along the drag (57 px at 135° - the light's side, as the drop shadow's angle) - its colour at (330, 270) beyond the corner, nothing on the left", bk && bk.on && bk.depth === 57 && bk.angle === 135 && sw[0] === 0x12 && sw[1] === 0x34 && sw[2] === 0x56 && left[0] > 245, { bk, sw, left });
    const und = await ev(() => { const E = window.imageEditorInstance.E; E.undo(); const s = E.layer().styles.blockShadow; return s ? !!s.on : false; });
    check("Ctrl+Z takes the block shadow away", und === false);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
