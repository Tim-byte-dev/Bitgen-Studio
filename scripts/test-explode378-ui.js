#!/usr/bin/env node
/* bitGen Studio 3.378.0 against the RUNNING app: ✂ EXPLODE KEEPS A FRAME'S CONTENTS AND THE GRADIENT. Tim (14 Dec): "when a shape is
 * "exploded" keep whats inside it (if it is a frame for contents etc) keep the gradient and fill the same if no other contents inside".
 * A square with a bar cut through it, a red -> blue gradient across it, made a FRAME with a green picture in its top half and a magenta
 * one in its bottom half: Explode -> two pieces, both frames, the green picture inside the top piece and the magenta inside the bottom one
 * (still clipped to them, right below them in Layers); the gradient keeps the whole square's points - the same colour at the same x in
 * both pieces (it used to restart across each piece). One undo step. */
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
  if (!chromium) { console.log("FAIL: playwright is not installed here - this test needs it"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.explode && window.PCFrames, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    const r = await ev(() => {
      const E = window.imageEditorInstance.E, D = window.PCDoc, S = E.S;
      E.openDoc(600, 400, "explode378.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 400); });
      const sq = (x0, y0, x1, y1, op) => ({ closed: true, op, pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => ({ x, y, ix: x, iy: y, ox: x, oy: y })) });
      const L = E.makeLayer("Framed", 600, 400, "shape");
      L.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "path", path: { subs: [sq(150, 80, 450, 320, "add"), sq(120, 180, 480, 220, "subtract")] }, fill: "#ff0000", fillOn: true, strokeOn: false, fillGrad: { type: "linear", angle: 0, c1: "#ff0000", c2: "#0000ff" } });
      D.rasterize(L); E.addLayer(L, "shape", false);
      const G = E.makeLayer("Green", 600, 400); G.canvas.getContext("2d").fillStyle = "#00c000"; G.canvas.getContext("2d").fillRect(250, 100, 60, 40); G.ver = 1;
      const M = E.makeLayer("Magenta", 600, 400); M.canvas.getContext("2d").fillStyle = "#e000e0"; M.canvas.getContext("2d").fillRect(250, 260, 60, 40); M.ver = 1;
      S.layers.push(G, M); G.parent = L.id; M.parent = L.id; L.frame = { geo: window.PCFrames.geoOf(L.shape), lock: true };
      S.layers = D.normalize(S.layers); E.renderLayersPanel(); E.setActive(S.layers.indexOf(L));
      const sh = L.shape, bx = { x: Math.min(sh.x, sh.x + sh.w), w: Math.abs(sh.w) };
      return { g0: [Math.round(bx.x), Math.round(bx.x + bx.w)], u0: S.undo.length, isFrame: !!L.frame, kids: S.layers.filter((x) => x.parent === L.id).length };
    });
    check("set up: a frame with two pictures inside it (green top, magenta bottom), a red -> blue gradient across it", r.isFrame && r.kids === 2, r);
    await ev(() => window.imageEditorInstance.E.explode.explode()); await p.waitForTimeout(500);
    const x = await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, pcs = S.layers.filter((l) => /^Framed \d$/.test(l.name)), top = pcs.find((l) => l.name === "Framed 1"), bot = pcs.find((l) => l.name === "Framed 2");
      const G = S.layers.find((l) => l.name === "Green"), M = S.layers.find((l) => l.name === "Magenta");
      const pix = (L, xx, yy) => [...L.canvas.getContext("2d").getImageData(xx, yy, 1, 1).data];
      const flat = E.flatten(), fp = (xx, yy) => [...flat.getContext("2d").getImageData(xx, yy, 1, 1).data];
      return { n: pcs.length, frames: pcs.every((l) => !!l.frame), gParent: G && top ? G.parent === top.id : false, mParent: M && bot ? M.parent === bot.id : false,
        order: S.layers.map((l) => l.name), grads: pcs.map((l) => l.shape.fillGrad && [Math.round(l.shape.fillGrad.x0), Math.round(l.shape.fillGrad.x1)]),
        topMid: top ? pix(top, 300, 90) : null, botMid: bot ? pix(bot, 300, 310) : null, topLeft: top ? pix(top, 152, 90) : null, botRight: bot ? pix(bot, 448, 310) : null,
        green: fp(280, 120), magenta: fp(280, 280), undo: S.undo.length };
    });
    check("exploded into two pieces, both still frames", x.n === 2 && x.frames, x);
    check("…the green picture is inside the top piece, the magenta inside the bottom one", x.gParent && x.mParent, x.order);
    check("…they still show (clipped inside their pieces)", x.green[1] > 150 && x.green[0] < 80 && x.magenta[0] > 180 && x.magenta[2] > 180 && x.magenta[1] < 80, { g: x.green, m: x.magenta });
    check("…the gradient keeps the whole square's points (120 -> 480, the same as before) in both pieces", JSON.stringify(x.grads) === JSON.stringify([r.g0, r.g0]), x.grads);
    check("…so the same x has the same colour in both pieces (it restarted across each piece before), red at the left, blue at the right", x.topMid && x.botMid && Math.abs(x.topMid[0] - x.botMid[0]) <= 2 && Math.abs(x.topMid[2] - x.botMid[2]) <= 2 && x.topLeft[0] > 220 && x.botRight[2] > 220, x);
    check("…one undo step", x.undo === r.u0 + 1, x.undo);
    await ev(() => window.imageEditorInstance.E.undo()); await p.waitForTimeout(300);
    const u = await ev(() => { const S = window.imageEditorInstance.E.S, L = S.layers.find((l) => l.name === "Framed"); return { back: !!L, kids: L ? S.layers.filter((k) => k.parent === L.id).length : 0 }; });
    check("Ctrl+Z: the one frame back with both pictures inside", u.back && u.kids === 2, u);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
