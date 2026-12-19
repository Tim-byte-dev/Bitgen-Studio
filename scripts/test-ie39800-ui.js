#!/usr/bin/env node
/* bitGen Studio 3.98.0 against the RUNNING app (+ a real browser): the Envelope tool (Arch on a TEXT - it stays text,
 * a side's middle dragged, the envelope follows new words; Bulge on a rectangle, ⤓ Apply = a vector path) and the
 * Distort tool (push dragged right, Amount on the bar, ✕ Clear; zipper; twister dragged round). Screenshots
 * /tmp/env398.png, /tmp/dist398.png */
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
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      E.openDoc(800, 500, "env398.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500); });
      E.structOp("layers", () => {
        const T = E.makeLayer("Word", S.w, S.h, "text"); T.text = Object.assign({}, D.TEXT_DEFAULT, { str: "ENVELOPE", font: "DejaVu Sans", size: 70, x: 60, y: 60, color: "#d01060" }); D.rasterize(T); S.layers.push(T);
        const R = E.makeLayer("Box", S.w, S.h, "shape"); R.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 100, y: 300, w: 160, h: 100, fill: "#2060d0", fillOn: true }); D.rasterize(R); S.layers.push(R);
        const Z = E.makeLayer("Star", S.w, S.h, "shape"); Z.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 520, y: 290, w: 120, h: 120, fill: "#20a050", fillOn: true }); D.rasterize(Z); S.layers.push(Z);
        S.active = S.layers.indexOf(T);
      });
      E.setTool("envelope"); E.renderOptions();
    });
    await p.waitForTimeout(300);
    const XY = (x, y) => ev(([x, y]) => { const E = window.imageEditorInstance.E, S = E.S, r = E.stage.getBoundingClientRect(); return [r.left + S.panX + x * S.zoom, r.top + S.panY + y * S.zoom]; }, [x, y]);
    async function drag(pts, steps) { const s = []; for (const [x, y] of pts) s.push(await XY(x, y)); await p.mouse.move(s[0][0], s[0][1]); await p.mouse.down(); for (let i = 1; i < s.length; i++) for (let k = 1; k <= (steps || 8); k++) await p.mouse.move(s[i - 1][0] + (s[i][0] - s[i - 1][0]) * k / (steps || 8), s[i - 1][1] + (s[i][1] - s[i - 1][1]) * k / (steps || 8)); await p.mouse.up(); await p.waitForTimeout(300); }
    const alphaTop = () => ev(() => { const L = window.imageEditorInstance.E.layer(), c = L.canvas, d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, W = c.width; const top = (x) => { let best = c.height; for (let xx = Math.max(0, x - 25); xx <= Math.min(W - 1, x + 25); xx++) for (let y = 0; y < best; y++) if (d[(y * W + xx) * 4 + 3] > 100) { best = y; break; } return best; }; let x0 = W, x1 = 0; for (let y = 0; y < c.height; y += 2) for (let x = 0; x < W; x += 2) if (d[(y * W + x) * 4 + 3] > 100) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); } return { mid: top(Math.round((x0 + x1) / 2)), left: top(x0 + 25), x0, x1 }; });
    const grp = await ev(() => document.querySelector('.ietool[data-group="g"]').dataset.tools);
    check("the tool column: Distort and Envelope in the Gradient group (G)", /blend,contour,distort,envelope(,|$)/.test(grp), grp);
    const t0 = await alphaTop();
    const u0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await ev(() => document.querySelector('[data-envp="arch"]').click());
    await p.waitForTimeout(300);
    const t1 = await alphaTop();
    const st1 = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(); return { type: L.type, str: L.text.str, mesh: !!(L.text.mesh && L.text.mesh.P.length === 16), undo: E.S.undo.length, bar: !!document.getElementById("envOff"), apply: !!document.getElementById("envApply") }; });
    // 3.467.0: re-pinned - since 3.109.0 a text's envelope has ⤓ Apply too ("a text's envelope applied as curves": the text becomes curves)
    check("◠ Arch on a text: the text bent (its middle higher than its ends), still a text layer, one undo step; ✕ Remove and ⤓ Apply (as curves) on the bar", st1.type === "text" && st1.str === "ENVELOPE" && st1.mesh && st1.undo === u0 + 1 && st1.bar && st1.apply && t1.mid < t0.mid - 10 && t1.mid < t1.left - 5, { t0, t1, st1 });
    // the bottom side's middle dragged down
    const A = await ev(() => { const E = window.imageEditorInstance.E, a = E.envelope.absOf(E.layer()), V = window.PCEnvelope; return V.edgeMid(a.P, "bottom"); });
    await drag([[A[0], A[1]], [A[0], A[1] + 50]], 8);
    const B = await ev(() => { const E = window.imageEditorInstance.E, a = E.envelope.absOf(E.layer()); return { m: window.PCEnvelope.edgeMid(a.P, "bottom"), undo: E.S.undo.length }; });
    check("the bottom side's middle (◇) dragged down 50 px = that side passes through the new point; one more undo step", Math.abs(B.m[1] - (A[1] + 50)) < 2 && B.undo === u0 + 2, { A, B });
    await p.screenshot({ path: "/tmp/env398.png" });
    await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(); E.setLayer(L, "type", (x) => { x.text = Object.assign({}, x.text, { str: "ENVELOPED TEXT" }); }); });
    await p.waitForTimeout(300);
    const t2 = await alphaTop();
    check("new words: the envelope follows (still bent, wider)", t2.x1 - t2.x0 > t1.x1 - t1.x0 + 50 && t2.mid < t2.left - 8, { t1, t2 });
    // Bulge on the rectangle, then Apply
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((l) => l.name === "Box")); E.renderOptions(); document.querySelector('[data-envp="bulge"]').click(); });
    await p.waitForTimeout(200);
    await ev(() => document.getElementById("envApply").click());
    await p.waitForTimeout(200);
    const ap = await ev(() => { const s = window.imageEditorInstance.E.layer().shape; return { kind: s.kind, mesh: !!s.mesh, w: s.w, h: s.h, n: s.path && s.path.subs[0].pts.length }; });
    check("◯ Bulge on a rectangle + ⤓ Apply = a vector path, wider and taller than 160 x 100, no envelope left", ap.kind === "path" && !ap.mesh && ap.w > 180 && ap.h > 115 && ap.n >= 4, ap);
    // the Distort tool
    await ev(() => { const E = window.imageEditorInstance.E; localStorage.removeItem("pc.distort"); E.setActive(E.S.layers.findIndex((l) => l.name === "Star")); E.setTool("distort"); E.renderOptions(); document.querySelector('[data-dk="pushpull"]').click(); });
    const u1 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await drag([[580, 350], [616, 350]], 8);
    const d1 = await ev(() => { const E = window.imageEditorInstance.E, s = E.layer().shape; return { kind: s.kind, d: s.distort && { k: s.distort.kind, a: s.distort.amount }, w: s.w, undo: E.S.undo.length, bar: !!document.getElementById("dsA") }; });
    check("⇔ push: a drag 36 px right on a 120 px square = +60 % - the shape a vector path, its sides bulging (wider), one undo step, Amount on the bar", d1.kind === "path" && d1.d && d1.d.k === "pushpull" && Math.abs(d1.d.a - 60) < 3 && d1.w > 125 && d1.undo === u1 + 1 && d1.bar, d1);
    await ev(() => { const o = document.getElementById("dsA"); o.value = "-60"; o.dispatchEvent(new Event("change")); });
    await p.waitForTimeout(200);
    const d2 = await ev(() => { const s = window.imageEditorInstance.E.layer().shape; return { a: s.distort.amount, w: s.w }; });
    check("Amount -60 on the bar = pull: the corners out (wider still), the sides in", d2.a === -60 && d2.w > 150, d2);
    await p.screenshot({ path: "/tmp/dist398.png" });
    await ev(() => document.getElementById("dsOff").click());
    const d3 = await ev(() => { const s = window.imageEditorInstance.E.layer().shape; return { d: !!s.distort, n: s.path.subs[0].pts.length, w: Math.round(s.w) }; });
    check("✕ Clear: the square's outline as it was", !d3.d && d3.n === 4 && d3.w === 120, d3);
    await ev(() => { document.querySelector('[data-dk="zipper"]').click(); });
    await drag([[580, 350], [580, 368]], 6);
    const d4 = await ev(() => { const s = window.imageEditorInstance.E.layer().shape; return { k: s.distort && s.distort.kind, a: s.distort && s.distort.amount, n: s.path.subs[0].pts.length, bar: !!document.getElementById("dsF") }; });
    check("⩘ zipper: an 18 px drag = 6 px teeth, many nodes; Frequency on the bar", d4.k === "zipper" && Math.abs(d4.a - 6) < 0.5 && d4.n > 30 && d4.bar, d4);
    await ev(() => { document.getElementById("dsOff").click(); document.querySelector('[data-dk="twister"]').click(); });
    await drag([[630, 350], [580, 300], [530, 350]], 12);
    const d5 = await ev(() => { const s = window.imageEditorInstance.E.layer().shape; return { k: s.distort && s.distort.kind, a: s.distort && s.distort.amount }; });
    check("꩜ twister: a half circle dragged round the middle = about half a turn (counter-clockwise on screen = -)", d5.k === "twister" && Math.abs(Math.abs(d5.a) - 0.5) < 0.08, d5);
    await ev(() => window.imageEditorInstance.E.undo());
    const d6 = await ev(() => { const s = window.imageEditorInstance.E.layer().shape; return { d: !!s.distort, n: s.path ? s.path.subs[0].pts.length : 0 }; });
    check("undo: the twist gone", !d6.d && d6.n === 4, d6);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
