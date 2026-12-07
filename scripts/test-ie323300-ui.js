#!/usr/bin/env node
/* bitGen Studio 3.233.0 against the RUNNING app (+ a real browser): the blend's path - from the start shape to the end shape
 * whichever way it was drawn, and its nodes / curves edited on the canvas with the Blend tool (pcblendpath.js).
 * Tim (7 Dec): "in image-editor can we make the contour path always start from the first shape selected to the last shape, can
 * we add nodes to the path and convert to curves?"
 * A path drawn end -> start: the reddest step by the start shape. A straight blend: a double-click on its line = a node (an own
 * glued path, one step); the node dragged up = the steps follow; right-click ▸ ⌒ To curve + a handle dragged = a bend; the end
 * shape moved = the path's end follows; double-click the node = deleted; ↶. Screenshots /tmp/blendpath3233-*.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.blendPath, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    // 1. a path drawn from the END shape to the start shape
    const dir = await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D, Q = window.PCPath;
      E.openDoc(700, 400, "blendpath3233a.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 700, 400); });
      let A, B;
      E.structOp("shapes", () => {
        for (const [name, x, fill] of [["Red", 100, "#ff0000"], ["Blue", 560, "#0000ff"]]) { const L = E.makeLayer(name, S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x, y: 300, w: 40, h: 40, fill, fillOn: true }); D.rasterize(L); S.layers.push(L); if (name === "Red") A = L; else B = L; }
        const C = E.makeLayer("Curve", S.w, S.h, "shape"); C.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "path", path: { subs: [{ closed: false, op: "add", pts: [Q.anchor(580, 320), Q.anchor(350, 40), Q.anchor(120, 320)] }] }, fillOn: false, strokeOn: true, strokeW: 1, stroke: "#999999" }); Q.syncShape(C.shape); D.rasterize(C); S.layers.push(C);
      });
      const L = E.blend.create(A, B); E.setTool("blend"); E.renderOptions();
      const sel = document.getElementById("blPath"), opt = [...sel.options].find((o) => o.textContent === "Curve"); sel.value = opt.value; sel.dispatchEvent(new Event("change"));
      const st = window.PCBlend.laid(L.vblend), c0 = window.PCBlend.ctrlLine(L.vblend)[0], first = st[0], mid = first.pts.reduce((s, q) => [s[0] + q[0] / first.pts.length, s[1] + q[1] / first.pts.length], [0, 0]);
      const px = [...L.canvas.getContext("2d").getImageData(Math.round(mid[0]), Math.round(mid[1]), 1, 1).data];
      return { mid: mid.map(Math.round), px, c0 };
    });
    check("a path drawn from the END shape: the blend still starts at the START shape - its first step (red) is by Red, the control line starts there",
      dir.mid[0] < 250 && dir.px[0] > 180 && dir.px[2] < 80 && dir.c0[0] < 130, dir);
    await p.screenshot({ path: "/tmp/blendpath3233-dir.png" });

    // 2. a straight blend: a double-click on its line = a node
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      E.openDoc(700, 400, "blendpath3233b.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 700, 400); });
      let A, B;
      E.structOp("shapes", () => { for (const [name, x, fill] of [["Red", 100, "#ff0000"], ["Blue", 560, "#0000ff"]]) { const L = E.makeLayer(name, S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x, y: 280, w: 40, h: 40, fill, fillOn: true }); D.rasterize(L); S.layers.push(L); if (name === "Red") A = L; else B = L; } });
      E.blend.create(A, B, 12); E.setTool("blend"); E.renderOptions(); E.drawOverlay();
    });
    await p.waitForTimeout(300);
    const XY = (x, y) => ev(([x, y]) => { const E = window.imageEditorInstance.E, S = E.S, r = E.stage.getBoundingClientRect(); return [r.left + S.panX + x * S.zoom, r.top + S.panY + y * S.zoom]; }, [x, y]);
    async function drag(pts, steps) { const s = []; for (const [x, y] of pts) s.push(await XY(x, y)); await p.mouse.move(s[0][0], s[0][1]); await p.mouse.down(); for (let i = 1; i < s.length; i++) for (let k = 1; k <= (steps || 8); k++) await p.mouse.move(s[i - 1][0] + (s[i][0] - s[i - 1][0]) * k / (steps || 8), s[i - 1][1] + (s[i][1] - s[i - 1][1]) * k / (steps || 8)); await p.mouse.up(); await p.waitForTimeout(300); }
    const st = () => ev(() => { const E = window.imageEditorInstance.E, S = E.S, L = S.layers.find((l) => l.vblend), v = L && L.vblend, P = v && v.path != null ? S.layers.find((l) => l.id === v.path) : null;
      const pts = P && P.shape.path ? P.shape.path.subs[0].pts.map((a) => [Math.round(a.x), Math.round(a.y), Math.round(a.ox), Math.round(a.oy), Math.round(a.ix), Math.round(a.iy)]) : null;
      const blue = S.layers.find((l) => l.name === "Blue"), bb = E.dockers.boxOf(blue);
      return { undo: S.undo.length, path: !!(v && v.path), own: v && v.ownPath, glue: v && v.glue, hidden: P ? P.visible === false : null, pts, blue: [Math.round(bb.x + bb.w / 2), Math.round(bb.y + bb.h / 2)], bp: E.blendPath.state() }; });
    const alpha = (x, y) => ev(([x, y]) => window.imageEditorInstance.E.S.layers.find((l) => l.vblend).canvas.getContext("2d").getImageData(x, y, 1, 1).data[3], [x, y]);
    const s0 = await st();
    let [dx, dy] = await XY(250, 300); await p.mouse.dblclick(dx, dy); await p.waitForTimeout(400);
    const s1 = await st();
    check("a double-click on a straight blend's line = a node there: the line becomes a path of its own (hidden, glued to the shapes), 3 nodes, ONE undo step",
      s1.path && s1.own && s1.glue && s1.hidden === true && s1.pts && s1.pts.length === 3 && Math.abs(s1.pts[1][0] - 250) <= 2 && s1.pts[0][0] === 120 && s1.pts[2][0] === 580 && s1.undo === s0.undo + 1, { s0, s1 });
    // 3. the node dragged up - the steps follow
    await drag([[250, 300], [250, 180]], 8);
    const s2 = await st();
    check("the node dragged 120 px up: the path goes through (250, 180), the steps follow (one at the node), ONE undo step", s2.pts[1][1] === 180 && (await alpha(250, 180)) > 200 && s2.undo === s1.undo + 1, s2);
    await p.screenshot({ path: "/tmp/blendpath3233-node.png" });
    // 4. right-click the second segment ▸ ⌒ To curve, then drag a handle
    const seg = [415, 240];                                    // on the line from (250,180) to (580,300)
    [dx, dy] = await XY(seg[0], seg[1]); await p.mouse.click(dx, dy, { button: "right" }); await p.waitForTimeout(300);
    const menu = await ev(() => [...document.querySelectorAll(".kxmenu [data-cmd]")].map((d) => d.dataset.cmd + (d.classList.contains("dis") ? "(off)" : "")));
    check("right-click on the line: + Add node, ⌒ To curve, ⌒ All to curves", menu.includes("blendpath.add") && menu.includes("blendpath.curve") && menu.includes("blendpath.allcurve"), menu);
    await ev(() => document.querySelector('.kxmenu [data-cmd="blendpath.curve"]').click()); await p.waitForTimeout(300);
    const s3 = await st();
    check("⌒ To curve: that part has handles (the middle node's out handle at a third of the way), ONE undo step", s3.pts[1][2] === 360 && s3.pts[1][3] === 220 && s3.undo === s2.undo + 1, s3.pts);
    await drag([[360, 220], [420, 110]], 8);
    const s4 = await st(), bent = await ev(() => { const L = window.imageEditorInstance.E.S.layers.find((l) => l.vblend); return window.PCBlend.laid(L.vblend).map((q) => q.pts.reduce((m, r) => [m[0] + r[0] / q.pts.length, m[1] + r[1] / q.pts.length], [0, 0])).filter(([x, y]) => x > 270 && x < 560 && y < 180 + (x - 249) * 120 / 331 - 20).length; });
    check("the handle dragged: the path bends out - steps now sit well above where the straight part ran, ONE undo step", s4.pts[1][2] === 420 && s4.pts[1][3] === 110 && bent >= 2 && s4.undo === s3.undo + 1, { pts: s4.pts, bent });
    await p.screenshot({ path: "/tmp/blendpath3233-curve.png" });
    // 5. the end shape moved (■ dragged) - the glued path's end follows
    await drag([[580, 300], [620, 340]], 8);
    const s5 = await st();
    check("■ dragged: Blue moves and the path's last node stays on its middle (glued)", s5.blue[0] === 620 && s5.blue[1] === 340 && s5.pts[2][0] === 620 && s5.pts[2][1] === 340, s5);
    // 6. right-click on the node: ◠ / ◣ / ✕; a double-click on the node deletes it
    [dx, dy] = await XY(250, 180); await p.mouse.click(dx, dy, { button: "right" }); await p.waitForTimeout(300);
    const menu2 = await ev(() => [...document.querySelectorAll(".kxmenu [data-cmd]")].map((d) => d.dataset.cmd));
    check("right-click on a node: ◠ Smooth, ◣ Cusp, ✕ Delete node", menu2.includes("blendpath.smooth") && menu2.includes("blendpath.cusp") && menu2.includes("blendpath.del"), menu2);
    await ev(() => window.imageEditorInstance.E.ui.closeMenus());
    [dx, dy] = await XY(250, 180); await p.mouse.dblclick(dx, dy); await p.waitForTimeout(400);
    const s6 = await st();
    check("a double-click on the node deletes it (2 nodes left - the glued ends stay)", s6.pts.length === 2 && s6.pts[0][0] === 120, s6.pts);
    await ev(() => window.imageEditorInstance.E.undo());
    check("↶ brings the node back", (await st()).pts.length === 3);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: exception " + (e.stack || e)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
