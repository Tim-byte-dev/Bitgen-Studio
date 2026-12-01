#!/usr/bin/env node
/* bitGen Studio 3.105.0 against the RUNNING app (+ a real browser): a TURNED symbol copy keeps its turn when the symbol
 * is updated, a PICTURE inside a symbol (copied, updated), ✎ EDIT SYMBOL (only the copy shows, ✔ Done updates every copy,
 * ✕ Cancel takes the edits back). Screenshot /tmp/sym3105.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.symbols, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      E.openDoc(1000, 700, "sym3105.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 1000, 700); });
      E.structOp("parts", () => {
        const A = E.makeLayer("Plate", S.w, S.h, "shape"); A.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 100, y: 100, w: 200, h: 100, fill: "#ff8800", fillOn: true }); D.rasterize(A);
        const P = E.makeLayer("Photo", S.w, S.h, "pixel"); const g = P.canvas.getContext("2d"); g.fillStyle = "#008800"; g.fillRect(120, 120, 60, 60);
        S.layers.push(A, P); const G = E.makeLayer("Tag", S.w, S.h, "group"); S.layers = D.group(S.layers, [A.id, P.id], G); S.active = S.layers.indexOf(G);
      });
    });
    const mk = await ev(() => { const E = window.imageEditorInstance.E, G = E.symbols.make(); return G && { def: G.symbol.def.map((d) => d.type + (d.px ? ":png" : "")).join(), m: G.symbol.m }; });
    check("a symbol from a shape + a PICTURE: the picture kept in the drawing (PNG), its matrix the identity", mk && mk.def === "shape,pixel:png" && mk.m.join() === "1,0,0,1,0,0", mk);
    const c2 = await ev(async () => { const E = window.imageEditorInstance.E, S = E.S, X = E.dockers; const N = await E.symbols.placeCopy(null, 500, 250); const b = X.boxOf(N), cx = b.x + b.w / 2, cy = b.y + b.h / 2, a = Math.PI / 6, c = Math.cos(a), s = Math.sin(a); X.xformLayer(N, [c, s, -s, c, cx - c * cx + s * cy, cy - s * cx - c * cy], []); const m = E.symbols.matrixOf(N); const pic = S.layers.find((l) => l.parent === N.id && l.type === "pixel"); const d = pic.canvas.getContext("2d").getImageData(Math.round(cx - 50), Math.round(cy - 10), 1, 1).data; return { ang: Math.atan2(m[1], m[0]) * 180 / Math.PI, pic: [...d] }; });
    check("⧉ Place Copy (the picture copied too), turned 30°: its matrix read back from its shape's nodes = 30°", Math.abs(c2.ang - 30) < 0.5 && c2.pic[1] > 100 && c2.pic[3] > 200, c2);
    // the first copy: the plate recoloured, the picture painted on, then Update
    const up = await ev(async () => { const E = window.imageEditorInstance.E, S = E.S; const G1 = S.layers.find((l) => l.symbol && l.name === "⧉ Tag"); const plate = S.layers.find((l) => l.parent === G1.id && l.type === "shape"); E.setLayer(plate, "blue", (x) => { x.shape = Object.assign({}, x.shape, { fill: "#2060d0" }); }); const ph = S.layers.find((l) => l.parent === G1.id && l.type === "pixel"); ph.canvas.getContext("2d").fillStyle = "#cc0000"; ph.canvas.getContext("2d").fillRect(240, 120, 40, 40); E.setActive(S.layers.indexOf(G1)); const n = await E.symbols.updateCopies(G1); const C2 = S.layers.find((l) => l.symbol && l !== G1); const m = E.symbols.matrixOf(C2), p2 = S.layers.find((l) => l.parent === C2.id && l.type === "shape"), ph2 = S.layers.find((l) => l.parent === C2.id && l.type === "pixel"); const red = [240 + 20, 140]; const q = [m[0] * red[0] + m[2] * red[1] + m[4], m[1] * red[0] + m[3] * red[1] + m[5]]; const px = ph2.canvas.getContext("2d").getImageData(Math.round(q[0]), Math.round(q[1]), 1, 1).data; return { n, fill: p2.shape.fill, ang: Math.atan2(m[1], m[0]) * 180 / Math.PI, red: [...px] }; });
    check("⟳ Update from the first copy: the turned copy turns blue AND stays turned 30°; the red painted on the picture shows in it, turned with it", up.n === 2 && up.fill === "#2060d0" && Math.abs(up.ang - 30) < 0.5 && up.red[0] > 150 && up.red[1] < 80, up);
    await p.screenshot({ path: "/tmp/sym3105.png" });
    // ✎ Edit symbol
    const ed = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, G1 = S.layers.find((l) => l.symbol && l.name === "⧉ Tag"); E.symbols.editSymbol(G1); const others = S.layers.filter((l) => l.symbol && l !== G1); return { banner: !!document.getElementById("pcSymBanner"), hidden: others[0].visible === false && S.layers.find((l) => l.name === "Background").visible === false, mine: G1.visible !== false }; });
    check("✎ Edit Symbol: a banner, only the copy shows (the other copy and the background hidden)", ed.banner && ed.hidden && ed.mine, ed);
    const done = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, G1 = S.layers.find((l) => l.symbol && l.name === "⧉ Tag"), plate = S.layers.find((l) => l.parent === G1.id && l.type === "shape"); E.setLayer(plate, "green", (x) => { x.shape = Object.assign({}, x.shape, { fill: "#00aa44" }); }); const n = E.symbols.endEdit(true); const C2 = S.layers.find((l) => l.symbol && l !== G1); return { n, fill: S.layers.find((l) => l.parent === C2.id && l.type === "shape").shape.fill, vis: S.layers.every((l) => l.visible !== false), banner: !!document.getElementById("pcSymBanner") }; });
    check("✔ Done: every copy takes the edit (green), everything shows again, the banner gone", done.n === 2 && done.fill === "#00aa44" && done.vis && !done.banner, done);
    const cancel = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, G1 = S.layers.find((l) => l.symbol && l.name === "⧉ Tag"); E.symbols.editSymbol(G1); const plate = S.layers.find((l) => l.parent === G1.id && l.type === "shape"); E.setLayer(plate, "pink", (x) => { x.shape = Object.assign({}, x.shape, { fill: "#ff00ff" }); }); E.symbols.endEdit(false); const p1 = S.layers.find((l) => l.parent === G1.id && l.type === "shape"); return { fill: p1.shape.fill, vis: S.layers.every((l) => l.visible !== false) }; });
    check("✕ Cancel: the edit taken back (still green), everything shows", cancel.fill === "#00aa44" && cancel.vis, cancel);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
