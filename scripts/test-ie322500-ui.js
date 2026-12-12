#!/usr/bin/env node
/* bitGen Studio 3.225.0 against the RUNNING app (+ a real browser): a blend picked by a click on its steps (the box round the
 * steps and both ends), moved by a drag / the arrow keys (the ends move, the steps follow, one undo step), turned a quarter
 * turn with the Move tool's rotate handles (the preview carries the ends), a click on an end picks the end; the contour's ⌖
 * centre dragged (the rings lean toward it, one undo step, ⌖ Re-centre, Esc cancels). Tim (7 Dec): "are u able to fix the
 * blend in image-editor tools, allow the blend layers to be picked , moved or rotated,allow user to drag contour center in
 * contour tool". Screenshots /tmp/blend3225-moved.png, /tmp/blend3225-turned.png, /tmp/contour3225.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.blend, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      E.openDoc(700, 400, "blend3225.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 700, 400); });
      let A, B;
      E.structOp("shapes", () => {
        for (const [name, kind, x, fill] of [["Red", "rect", 60, "#ff0000"], ["Blue", "ellipse", 520, "#0000ff"]]) {
          const L = E.makeLayer(name, S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind, x, y: 140, w: 120, h: 120, fill, fillOn: true }); D.rasterize(L); S.layers.push(L); if (name === "Red") A = L; else B = L;
        }
      });
      E.blend.create(A, B);
      E.setTool("move"); if (E.deselectAll) E.deselectAll(); E.drawOverlay();
    });
    await p.waitForTimeout(300);
    const XY = (x, y) => ev(([x, y]) => { const E = window.imageEditorInstance.E, S = E.S, r = E.stage.getBoundingClientRect(); return [r.left + S.panX + x * S.zoom, r.top + S.panY + y * S.zoom]; }, [x, y]);
    async function drag(pts, steps, during) { const s = []; for (const [x, y] of pts) s.push(await XY(x, y)); await p.mouse.move(s[0][0], s[0][1]); await p.mouse.down(); for (let i = 1; i < s.length; i++) for (let k = 1; k <= (steps || 8); k++) await p.mouse.move(s[i - 1][0] + (s[i][0] - s[i - 1][0]) * k / (steps || 8), s[i - 1][1] + (s[i][1] - s[i - 1][1]) * k / (steps || 8)); const got = during ? await during() : null; await p.mouse.up(); await p.waitForTimeout(300); return got; }
    const state = () => ev(() => { const E = window.imageEditorInstance.E, S = E.S, L = E.layer(), bl = S.layers.find((l) => l.vblend), by = (n) => S.layers.find((l) => l.name === n); const c = (n) => { const b = E.dockers.boxOf(by(n)); return [Math.round(b.x + b.w / 2), Math.round(b.y + b.h / 2)]; }; return { act: L && L.name, box: bl && E.dockers.boxOf(bl), hbox: E.handles && E.handles.box(), red: c("Red"), blue: c("Blue"), undo: S.undo.length, objSel: S.objSel, mid: [...bl.canvas.getContext("2d").getImageData(350, 240, 1, 1).data] }; });
    // 1. a click on a step picks the blend - the frame / handles round the steps AND the ends
    let [x, y] = await XY(350, 200); await p.mouse.click(x, y); await p.waitForTimeout(300);
    const s1 = await state();
    check("a click on the blend's steps picks the blend; its box = both ends + the steps (60,140 580 x 120), the Move tool's handles round it",
      s1.act === "Blend Red → Blue" && s1.box && s1.box.x === 60 && s1.box.y === 140 && s1.box.w === 580 && s1.box.h === 120 && s1.hbox && s1.hbox.w === 580 && s1.objSel !== false, s1);
    // 3.354.0: since 3.241.0 a CLICK on a blend with the Move tool opens the Blend tool on it (its bar + handles) - a drag still moves it
    // with the Move tool, so back to the Move tool (V) before dragging (this test clicked first and dragged with the Blend tool since then)
    const t1 = await ev(() => window.imageEditorInstance.E.S.tool);
    check("3.241.0: that click opened the Blend tool on it", t1 === "blend", t1);
    await ev(() => { const E = window.imageEditorInstance.E; E.setTool("move"); E.drawOverlay(); }); await p.waitForTimeout(200);
    // 2. a drag moves it - the ends move, the steps are drawn again; one undo step
    await drag([[350, 200], [350, 240]], 8);
    const s2 = await state();
    check("a drag of 40 px down moves the whole blend: both ends 40 px lower, the steps redrawn (purple at 350,240), ONE undo step",
      s2.act === "Blend Red → Blue" && s2.red[1] === 240 && s2.blue[1] === 240 && s2.red[0] === 120 && s2.box.y === 180 && s2.mid[3] > 200 && s2.mid[2] > 80 && s2.mid[0] > 80 && s2.undo === s1.undo + 1, s2);
    await p.screenshot({ path: "/tmp/blend3225-moved.png" });
    // arrow keys (nudge) move it too
    await ev(() => window.imageEditorInstance.E.nudge(0, -10));
    const s2b = await state();
    check("the arrow keys (nudge 10 px up) move the ends with it", s2b.red[1] === 230 && s2b.blue[1] === 230 && s2b.box.y === 170, s2b);
    await ev(() => window.imageEditorInstance.E.undo());
    // 3. the rotate handles: a corner dragged a quarter turn round the middle
    await ev(() => window.imageEditorInstance.E.handles.setMode("rotate"));
    const b3 = await ev(() => window.imageEditorInstance.E.handles.box());
    const cx = b3.x + b3.w / 2, cy = b3.y + b3.h / 2, ne = [b3.x + b3.w, b3.y], r = Math.hypot(ne[0] - cx, ne[1] - cy), a0 = Math.atan2(ne[1] - cy, ne[0] - cx);
    const arc = []; for (let k = 0; k <= 12; k++) { const a = a0 + (Math.PI / 2) * k / 12; arc.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
    const u3 = (await state()).undo;
    const dur = await drag(arc, 2, () => ev(() => { const E = window.imageEditorInstance.E, S = E.S; return { dragging: E.handles.state().dragging, redHidden: S.layers.find((l) => l.name === "Red").visible === false, blendHidden: S.layers.find((l) => l.vblend).visible === false }; }));
    check("while turning, the preview carries the ends too (Red and the blend hidden in place, drawn turned)", dur && dur.dragging && dur.redHidden && dur.blendHidden, dur);
    const s3 = await state();
    check("a quarter turn of the blend: the red end goes to the top (350, 10), the blue one to the bottom (350, 470), ONE undo step",
      Math.abs(s3.red[0] - 350) <= 3 && Math.abs(s3.red[1] - 10) <= 3 && Math.abs(s3.blue[0] - 350) <= 3 && Math.abs(s3.blue[1] - 470) <= 3 && s3.undo === u3 + 1, s3);
    const vert = await ev(() => { const L = window.imageEditorInstance.E.S.layers.find((l) => l.vblend), g = L.canvas.getContext("2d"); return [[...g.getImageData(350, 150, 1, 1).data], [...g.getImageData(250, 240, 1, 1).data]]; });
    check("the steps are drawn again between the turned ends (a step at 350,150; none left at 250,240)", vert[0][3] > 200 && vert[1][3] < 10, vert);
    await p.screenshot({ path: "/tmp/blend3225-turned.png" });
    await ev(() => window.imageEditorInstance.E.undo());
    const s4 = await state();
    check("↶ puts the ends (and the steps) back", s4.red[0] === 120 && s4.red[1] === 240 && s4.blue[0] === 580 && s4.mid[3] > 200, s4);
    // 4. a click on an end still picks that end alone
    await ev(() => { const E = window.imageEditorInstance.E; E.handles.setMode("scale"); if (E.deselectAll) E.deselectAll(); });
    [x, y] = await XY(100, 240); await p.mouse.click(x, y); await p.waitForTimeout(250);
    check("a click on an end picks that end alone (it can still be edited)", (await state()).act === "Red");
    // 5. the contour's centre
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      E.openDoc(400, 400, "contour3225.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 400, 400); });
      E.structOp("sq", () => { const L = E.makeLayer("Sq", S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 60, y: 140, w: 120, h: 120, fill: "#ff0000", fillOn: true }); D.rasterize(L); S.layers.push(L); S.active = S.layers.length - 1; });
      E.setLayer(E.layer(), "contour", (x) => { x.styles = Object.assign({}, x.styles || {}); x.styles.contour = { on: true, dir: "inside", steps: 4, offset: 10, color: "#ffffff", from: "#ff0000" }; });
      E.setTool("contour"); E.renderOptions(); E.drawOverlay();
    });
    await p.waitForTimeout(250);
    const comp = (pts) => ev((pts) => { const E = window.imageEditorInstance.E, c = E.flatten(), g = c.getContext("2d"); return pts.map(([x, y]) => [...g.getImageData(x, y, 1, 1).data].slice(0, 3)); }, pts);
    const h0 = await ev(() => window.imageEditorInstance.E.blend.centreOf(window.imageEditorInstance.E.layer()));
    const before = await comp([[160, 200], [105, 200]]);
    check("the Contour tool shows the ⌖ handle on the contour's centre (120, 200); before: 160,200 is ring 2 (#ff8080), 105,200 the inner ring (white)",
      h0 && h0.x === 120 && h0.y === 200 && Math.abs(before[0][1] - 128) < 4 && before[1][1] === 255, { h0, before });
    const u5 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await drag([[120, 200], [150, 200]], 8);
    const c5 = await ev(() => { const E = window.imageEditorInstance.E; return { c: E.layer().styles.contour, undo: E.S.undo.length, h: E.blend.centreOf(E.layer()), mid: !!document.getElementById("ctMid") }; });
    const after = await comp([[160, 200], [105, 200]]);
    check("dragging the ⌖ 30 px right: dx 30, ONE undo step, the handle follows, ⌖ Re-centre on the bar", c5.c.dx === 30 && c5.c.dy === 0 && c5.undo === u5 + 1 && c5.h.x === 150 && c5.mid, c5);
    check("the rings lean toward it: 160,200 is now the inner ring (white), 105,200 ring 2 (#ff8080)", after[0][1] === 255 && Math.abs(after[1][1] - 128) < 4, after);
    await p.screenshot({ path: "/tmp/contour3225.png" });
    await ev(() => window.imageEditorInstance.E.undo());
    const c6 = await ev(() => window.imageEditorInstance.E.layer().styles.contour);
    check("↶ puts the centre back", !c6.dx && !c6.dy, c6);
    await ev(() => window.imageEditorInstance.E.redo());
    await ev(() => { window.imageEditorInstance.E.renderOptions(); document.getElementById("ctMid").click(); });
    const c7 = await ev(() => window.imageEditorInstance.E.layer().styles.contour);
    check("⌖ Re-centre puts the rings back in the middle", c7.on && !c7.dx && !c7.dy, c7);
    // Esc while dragging the centre cancels it
    const [hx, hy] = await XY(120, 200), [mx, my] = await XY(170, 220);
    await p.mouse.move(hx, hy); await p.mouse.down(); await p.mouse.move((hx + mx) / 2, (hy + my) / 2); await p.mouse.move(mx, my); await p.keyboard.press("Escape"); await p.mouse.up(); await p.waitForTimeout(200);
    const c8 = await ev(() => window.imageEditorInstance.E.layer().styles.contour);
    check("Esc while dragging the centre = nothing changed", !c8.dx && !c8.dy, c8);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { try { await ev(() => window.imageEditorInstance.E.setFull(false)); } catch (e) { /* closed */ } await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
