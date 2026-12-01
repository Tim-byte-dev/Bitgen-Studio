#!/usr/bin/env node
/* bitGen Studio 3.104.0 against the RUNNING app (+ a real browser): symbols (a group made a symbol, a copy placed, moved
 * and doubled in size, the first copy recoloured + ⟳ Update Copies = every copy changes in its own place and size, ✂ Break
 * Link) and object styles (＋ New from selection, Apply, ⟳ Redefine = every layer with it changes), the Symbols & Styles
 * window, the menus. Screenshot /tmp/sym3104.png */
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
      E.openDoc(1000, 700, "sym3104.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 1000, 700); });
      E.structOp("badge", () => {
        const A = E.makeLayer("Disc", S.w, S.h, "shape"); A.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "ellipse", x: 100, y: 100, w: 120, h: 120, fill: "#ff8800", fillOn: true }); D.rasterize(A);
        const B = E.makeLayer("Bar", S.w, S.h, "shape"); B.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 120, y: 150, w: 80, h: 20, fill: "#ffffff", fillOn: true }); D.rasterize(B);
        S.layers.push(A, B); const G = E.makeLayer("Badge", S.w, S.h, "group"); S.layers = D.group(S.layers, [A.id, B.id], G); S.active = S.layers.indexOf(G);
      });
    });
    const menus = await ev(() => { const E = window.imageEditorInstance.E, L = E.ui.MENUS.find(([x]) => x === "Layer")[1], W = E.ui.MENUS.find(([x]) => x === "Window")[1]; const sub = L.find((x) => x && x.label === "Symbols"); return { sub: sub && sub.items.join(), win: W.includes("win.symbols") }; });
    check("Layer ▸ Symbols (Make / Place Copy / Edit (3.105.0) / Update Copies / Break Link) and Window ▸ Symbols & Styles…", menus.sub === "layer.symbolmake,layer.symbolcopy,layer.symboledit,layer.symbolupdate,layer.symbolbreak" && menus.win, menus);
    const m1 = await ev(() => { const E = window.imageEditorInstance.E, G = E.symbols.make(); return G && { name: G.name, def: G.symbol.def.length, box: G.symbol.box }; });
    check("⧉ Make Symbol on the group: marked ⧉, its drawing (2 shapes) and frame remembered", m1 && m1.name === "⧉ Badge" && m1.def === 2 && m1.box.w === 120, m1);
    const c2 = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, X = E.dockers, N = E.symbols.placeCopy(null, 400, 0); X.xformLayer(N, [2, 0, 0, 2, -500, -100], []); return { copies: S.layers.filter((l) => l.symbol).length, box: X.boxOf(N), kids: S.layers.filter((l) => l.parent === N.id).length }; });
    check("⧉ Place Copy: a second copy (its own 2 layers), moved and doubled in size", c2.copies === 2 && c2.kids === 2 && Math.round(c2.box.w) === 240 && Math.round(c2.box.x) === 500, c2);
    const u = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, X = E.dockers; const G1 = S.layers.find((l) => l.symbol && l.name === "⧉ Badge"); const disc = S.layers.find((l) => l.parent === G1.id && l.name === "Disc"); E.setLayer(disc, "recolour", (x) => { x.shape = Object.assign({}, x.shape, { fill: "#2060d0" }); }); E.setActive(S.layers.indexOf(G1)); const u0 = S.undo.length; const n = E.symbols.updateCopies(); const C2 = S.layers.filter((l) => l.symbol)[1] === G1 ? S.layers.filter((l) => l.symbol)[0] : S.layers.filter((l) => l.symbol)[1]; const d2 = S.layers.find((l) => l.parent === C2.id && l.name === "Disc"); return { n, fill: d2 && d2.shape.fill, box: X.boxOf(C2), box1: X.boxOf(G1), undo: S.undo.length - u0 }; });
    check("the first copy's disc recoloured + ⟳ Update Copies: both copies blue, the second still doubled at its own place; one undo step", u.n === 2 && u.fill === "#2060d0" && Math.round(u.box.w) === 240 && Math.round(u.box.x) === 500 && Math.round(u.box1.w) === 120 && u.undo === 1, u);
    const px = await ev(() => [...window.imageEditorInstance.E.flatten().getContext("2d").getImageData(620, 140, 1, 1).data]);
    check("…the doubled copy shows the new blue in the picture", px[2] > 180 && px[0] < 80, px);
    await p.screenshot({ path: "/tmp/sym3104.png" });
    const br = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, C = S.layers.filter((l) => l.symbol)[1]; E.symbols.breakLink(C); return { left: S.layers.filter((l) => l.symbol).length, name: C.name }; });
    check("✂ Break Link: plain layers again (one symbol copy left)", br.left === 1 && br.name === "Badge", br);
    // object styles
    const st = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, D = E.D; localStorage.removeItem("pc.objStyles"); let P, Q2; E.structOp("two", () => { P = E.makeLayer("Plain", S.w, S.h, "shape"); P.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 100, y: 450, w: 150, h: 100, fill: "#cc0000", fillOn: true, strokeOn: true, stroke: "#000000", strokeW: 6 }); D.rasterize(P); Q2 = E.makeLayer("Other", S.w, S.h, "shape"); Q2.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "ellipse", x: 400, y: 450, w: 150, h: 100, fill: "#00aa00", fillOn: true }); D.rasterize(Q2); S.layers.push(P, Q2); S.active = S.layers.indexOf(P); }); const sty = E.symbols.newStyle("Warning"); const n = E.symbols.applyStyle(sty.id, [Q2]); const q = S.layers.find((l) => l.name === "Other"); return { id: sty.id, n, fill: q.shape.fill, sw: q.shape.strokeW, so: q.shape.strokeOn, tag: q.ostyle && q.ostyle.name }; });
    check("＋ New from selection “Warning” (red, 6 px black outline), Apply on the ellipse: it takes the fill and the outline", st.n === 1 && st.fill === "#cc0000" && st.sw === 6 && st.so === true && st.tag === "Warning", st);
    const rd = await ev((id) => { const E = window.imageEditorInstance.E, S = E.S, P = S.layers.find((l) => l.name === "Plain"); E.setLayer(P, "yellow", (x) => { x.shape = Object.assign({}, x.shape, { fill: "#ffcc00" }); }); E.setActive(S.layers.indexOf(P)); const n = E.symbols.redefine(id); return { n, fills: S.layers.filter((l) => l.ostyle).map((l) => l.shape.fill) }; }, st.id);
    check("⟳ Redefine from the (now yellow) rectangle: every layer with “Warning” turns yellow", rd.n === 2 && rd.fills.every((f) => f === "#ffcc00"), rd);
    const pn = await ev(() => { const E = window.imageEditorInstance.E; E.symbols.panel(); const d = document.getElementById("pcSymDlg"); return { syms: d.querySelectorAll("[data-sym]").length, styles: d.querySelectorAll("[data-st]").length, text: d.textContent }; });
    check("Window ▸ Symbols & Styles…: the symbol (1 copy) and the style listed with their buttons", pn.syms === 1 && pn.styles >= 1 && /1 copy/.test(pn.text) && /Warning/.test(pn.text), pn);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
