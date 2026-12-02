#!/usr/bin/env node
/* bitGen Studio 3.109.0 against the RUNNING app (+ a real browser): a blend spread along a curve (Path on the Blend bar),
 * ⟳ Rotate, ⤒ Ends, the blend following the curve; a text's envelope ⤓ Apply = curves; the gradient's ◇ free-scale /
 * skew handle squashing an elliptical fill. Screenshot /tmp/blend3109.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.envelope, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D, Q = window.PCPath;
      E.openDoc(900, 600, "blend3109.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 900, 600); });
      E.structOp("layers", () => {
        const mk = (n, sh) => { const R = E.makeLayer(n, S.w, S.h, "shape"); R.shape = Object.assign({}, D.SHAPE_DEFAULT, sh); if (Q.syncShape && sh.kind === "path") Q.syncShape(R.shape); D.rasterize(R); S.layers.push(R); return R; };
        mk("Red", { kind: "rect", x: 40, y: 260, w: 40, h: 40, fill: "#e02020", fillOn: true });
        mk("Blue", { kind: "rect", x: 800, y: 260, w: 40, h: 40, fill: "#2040e0", fillOn: true });
        const arc = []; for (let i = 0; i <= 40; i++) { const a = Math.PI * i / 40; arc.push([450 - 350 * Math.cos(a), 420 - 300 * Math.sin(a)]); }
        mk("Arc", { kind: "path", path: { subs: [Object.assign(Q.fromPolygon(arc, false, 0.3, 40), { op: "add" })] }, fillOn: false, strokeOn: true, stroke: "#999999", strokeW: 2 });
        const T = E.makeLayer("Word", S.w, S.h, "text"); T.text = Object.assign({}, D.TEXT_DEFAULT, { str: "WAVE", font: "Poppins", size: 60, x: 60, y: 470, color: "#118844" }); D.rasterize(T); S.layers.push(T);
        mk("Glow", { kind: "rect", x: 560, y: 450, w: 200, h: 120, fill: "#ffcc00", fillOn: true, fillGrad: { type: "radial", x0: 660, y0: 510, x1: 760, y1: 510, stops: [{ t: 0, c: "#ffff00" }, { t: 1, c: "#ff0000" }] } });
      });
    });
    // blend Red -> Blue, then along the arc
    const bl = await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, by = (n) => S.layers.find((l) => l.name === n);
      E.setTool("blend"); E.setActive(S.layers.indexOf(by("Red")));
      E.tools.blend.down({}, 60, 280); E.tools.blend.move({}, 820, 280); E.tools.blend.up({}, 820, 280);
      const L = S.layers.find((l) => l.vblend); E.setActive(S.layers.indexOf(L)); E.renderOptions();
      const opts = [...document.getElementById("blPath").options].map((o) => o.textContent);
      const sel = document.getElementById("blPath"); sel.value = by("Arc").id; sel.dispatchEvent(new Event("change"));
      const v = S.layers.find((l) => l.vblend).vblend, st = window.PCBlend.along(window.PCBlend.steps(v.A, v.B, v.steps, v.accel), v.P, v.rot);
      const mid = st.map((s) => [s.pts.reduce((a, b) => a + b[0], 0) / s.pts.length, s.pts.reduce((a, b) => a + b[1], 0) / s.pts.length]);
      return { opts, path: !!v.path, P: !!v.P, mid, bar: !!document.getElementById("blRot") && !!document.getElementById("blEnds") };
    });
    const onArc = bl.mid.every(([x, y]) => Math.abs(Math.hypot((x - 450) / 350, (y - 420) / 300) - 1) < 0.03);
    check("Blend bar: Path lists the other vector layers; picking the arc spreads the 10 steps along it (each step's middle on the arc); ⟳ Rotate and ⤒ Ends appear", bl.opts.includes("Arc") && bl.path && bl.P && bl.mid.length === 10 && onArc && bl.bar, bl);
    const top = await ev(() => { const g = window.imageEditorInstance.E.flatten().getContext("2d"), d = g.getImageData(440, 110, 20, 20).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 150 && d[i + 2] > 100) n++; return n; });
    check("…drawn: a purple-ish step at the top of the arc (half way from red to blue)", top > 100, top);
    // the blend follows the arc when it moves
    const fol = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, A = S.layers.find((l) => l.name === "Arc"); E.setLayer(A, "move arc", (x) => { window.imageEditorInstance.E.dockers.xformLayer(x, [1, 0, 0, 1, 0, -60], []); }); E.refresh(); const v = S.layers.find((l) => l.vblend).vblend; const s = window.PCBlend.along(window.PCBlend.steps(v.A, v.B, v.steps, v.accel), v.P, v.rot); return Math.min(...s.map((q) => Math.min(...q.pts.map((p) => p[1])))); });
    check("the blend follows its path: the arc moved up 60 px, the steps with it", fol < 70, fol);
    // ends onto the path + rotate
    const en = await ev(() => { const E = window.imageEditorInstance.E, S = E.S; document.getElementById("blEnds").click(); document.getElementById("blRot") && document.getElementById("blRot").click(); const by = (n) => S.layers.find((l) => l.name === n), c = (L) => { const p = window.PCBlend.polyOf(L.shape); return [p.pts.reduce((a, b) => a + b[0], 0) / p.pts.length, p.pts.reduce((a, b) => a + b[1], 0) / p.pts.length]; }; return { red: c(by("Red")), blue: c(by("Blue")), rot: S.layers.find((l) => l.vblend).vblend.rot }; });
    check("⤒ Ends: the red end at the arc's start (100, 360), the blue at its end (800, 360); ⟳ Rotate on", Math.hypot(en.red[0] - 100, en.red[1] - 360) < 4 && Math.hypot(en.blue[0] - 800, en.blue[1] - 360) < 4 && en.rot, en);
    await p.screenshot({ path: "/tmp/blend3109.png" });
    // separate keeps the path's places
    const sep = await ev(() => { const E = window.imageEditorInstance.E, S = E.S; document.getElementById("blSep").click(); const ks = S.layers.filter((l) => /^Blend .* \d+$/.test(l.name)); return ks.map((l) => { const b = window.PCPath.bbox(l.shape.path); return [b.x + b.w / 2, b.y + b.h / 2]; }); });
    check("⤓ Separate: 10 shape layers where the steps were (on the arc)", sep.length === 10 && sep.every(([x, y]) => Math.abs(Math.hypot((x - 450) / 350, (y - 360) / 300) - 1) < 0.04), sep.slice(0, 3));
    // text envelope -> curves
    const tx = await ev(async () => {
      const E = window.imageEditorInstance.E, S = E.S, W = S.layers.find((l) => l.name === "Word");
      E.setActive(S.layers.indexOf(W)); E.setTool("envelope"); E.envelope.preset(W, "arch"); E.renderOptions();
      const btn = !!document.getElementById("envApply"), n0 = S.undo.length;
      const N = await E.envelope.bake(E.layer());
      const now = S.layers.find((l) => l.name === "Word");
      return { btn, type: now.type, subs: now.shape && now.shape.path.subs.length, fill: now.shape && now.shape.fill, undo: S.undo.length - n0, err: N ? "" : document.querySelector(".kx") && "" };
    });
    check("a text's envelope: ⤓ Apply shows; it becomes curves (a shape of its outlines, ≥ 4 contours, its colour), one undo step", tx.btn && tx.type === "shape" && tx.subs >= 4 && tx.fill === "#118844" && tx.undo === 1, tx);
    const arch = await ev(() => { const L = window.imageEditorInstance.E.S.layers.find((l) => l.name === "Word"), b = window.PCPath.bbox(L.shape.path); const pts = L.shape.path.subs.flatMap((q) => q.pts); const mid = pts.filter((q) => Math.abs(q.x - (b.x + b.w / 2)) < b.w * 0.1).map((q) => q.y), ends = pts.filter((q) => q.x < b.x + b.w * 0.1).map((q) => q.y); return { midTop: Math.min(...mid), endTop: Math.min(...ends) }; });
    check("…bent by the arch (the middle higher than the ends)", arch.midTop < arch.endTop - 5, arch);
    // the ◇ free-scale / skew handle
    const sk = await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, G = S.layers.find((l) => l.name === "Glow");
      E.setActive(S.layers.indexOf(G)); E.setTool("gradient"); E.renderOptions(); E.drawOverlay();
      const T = E.tools.gradient; T.down({}, 660, 610); T.move({}, 660, 560); T.up({}, 660, 560);   // the handle starts at (660, 610): perpendicular, as long as the line
      return { gr: G.shape.fillGrad, undo: S.undo.length };
    });
    check("◇ handle dragged half way in: the elliptical fill squashed (aspect 0.5, no skew)", Math.abs(sk.gr.aspect - 0.5) < 0.02 && Math.abs(sk.gr.skew || 0) < 1, sk.gr);
    const px = await ev(() => { const g = window.imageEditorInstance.E.flatten().getContext("2d"), at = (x, y) => [...g.getImageData(x, y, 1, 1).data]; return { side: at(720, 510), down: at(660, 545) }; });
    check("…drawn squashed: 35 px down is redder than 60 px across (t 0.7 vs 0.6 - round it would be 0.35)", px.side[1] > 80 && px.down[1] < 120 && px.down[1] < px.side[1], px);
    const rs = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, G = S.layers.find((l) => l.name === "Glow"), T = E.tools.gradient; T.down({}, 660, 560); T.up({}, 660, 560); T.down({}, 660, 560); T.up({}, 660, 560); return G.shape.fillGrad.aspect; });
    check("double-click the ◇: round again", rs === undefined, rs);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + (e.stack || e.message)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
