#!/usr/bin/env node
/* bitGen Studio 3.330.0 against the RUNNING app (+ a real browser): 🧩 PHOTO MOSAIC PIECES - Tim: "when user chooses a photo mosaic add
 * an option to make the photos into puzzle pieces" (release 3 of claude/PROPOSAL-PUZZLE.md). A picture black on the left, white on the
 * right, and a library of two pictures (all black, all white): Pieces = 🧩 Classic, 6 across -> every piece is its own picture CLIPPED
 * TO ITS PIECE - where a knob of a black piece reaches into a white cell it is still black (the picture covers its whole piece, knobs
 * and all), and the other way round; Depth lights a piece's edge facing the light; 💔 Broken tiles = a piece per cell, every pixel filled;
 * the dialog's Pieces / Knob / Depth / Fillet make a layer named "… classic pieces …". Screenshot /tmp/ie3330.png */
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
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.mosaic && window.PCPuzzle && window.PCPuzzle.pieceRelief, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    const lib = await ev(async () => {
      const E = window.imageEditorInstance.E; E.mosaic.clear(); E.store.set("mosaic.o", "");
      E.openDoc(600, 400, "Halves", (g) => { g.fillStyle = "#000000"; g.fillRect(0, 0, 300, 400); g.fillStyle = "#ffffff"; g.fillRect(300, 0, 300, 400); });
      const file = (col, name) => new Promise((ok) => { const c = document.createElement("canvas"); c.width = c.height = 160; const g = c.getContext("2d"); g.fillStyle = col; g.fillRect(0, 0, 160, 160); c.toBlob((bl) => ok(new File([bl], name, { type: "image/png" })), "image/png"); });
      const r = await E.mosaic.addFiles([await file("#000000", "black.png"), await file("#ffffff", "white.png")]);
      return r.added;
    });
    check("the library: two pictures (all black, all white)", lib === 2, lib);
    const r = await ev(async () => {
      const E = window.imageEditorInstance.E, src = E.S.layers[0].canvas;
      const m = await E.mosaic.build(src, { across: 6, noRepeat: 0, tint: 0, blend: 0, gap: 0, cut: "classic", knob: 24, depth: 0 });
      const d = m.canvas.getContext("2d").getImageData(0, 0, 600, 400).data, at = (x, y) => d[(Math.round(y) * 600 + Math.round(x)) * 4];
      const out = { cols: m.cols, rows: m.rows, cut: m.cut, pieces: m.gen && m.gen.pieces.length, knobs: [] };
      // the edges between column 2 (black cells) and column 3 (white): a point well inside each knob's head
      for (const e of m.gen.edges) {
        if (e.border || Math.abs(e.a[0] - 300) > 8 || Math.abs(e.b[0] - 300) > 8) continue;
        const hx = e.segs[2][6], hy = e.segs[2][7], bx = (e.a[0] + e.b[0]) / 2, by = (e.a[1] + e.b[1]) / 2, px = bx + (hx - bx) * 0.72, py = by + (hy - by) * 0.72;
        out.knobs.push({ into: hx > 300 ? "white cell" : "black cell", want: hx > 300 ? 0 : 255, got: at(px, py), x: Math.round(px) });
      }
      out.mid = [at(150, 50), at(450, 50)];
      return out;
    });
    check("🧩 Classic, 6 across: 6 × 4 cells = 24 pieces from the jigsaw engine", r.cols === 6 && r.rows === 4 && r.cut === "classic" && r.pieces === 24, r);
    check("each picture covers its WHOLE piece, clipped to it: a black piece's knob reaching into a white cell is black, a white one's into a black cell white (4 knobs)",
      r.knobs.length === 4 && r.knobs.every((k) => Math.abs(k.got - k.want) < 40) && r.mid[0] < 10 && r.mid[1] > 245, r.knobs);
    const dep = await ev(async () => {
      const E = window.imageEditorInstance.E, src = E.S.layers[0].canvas;
      const m = await E.mosaic.build(src, { across: 6, noRepeat: 0, tint: 0, blend: 0, cut: "square", depth: 90, fillet: 6 });
      const d = m.canvas.getContext("2d").getImageData(0, 0, 600, 400).data, at = (x, y) => d[(y * 600 + x) * 4];
      return { lit: at(103, 30), mid: at(150, 50), shade: at(196, 30) };
    });
    check("Depth 90 / Fillet 6: a black piece's left edge (facing the light) is lit, its middle stays black", dep.lit > dep.mid + 40 && dep.mid < 10, dep);
    const br = await ev(async () => {
      const E = window.imageEditorInstance.E, src = E.S.layers[0].canvas;
      const m = await E.mosaic.build(src, { across: 6, noRepeat: 0, tint: 0, blend: 0, cut: "broken", depth: 40 });
      const d = m.canvas.getContext("2d").getImageData(0, 0, 600, 400).data; let holes = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 255) holes++;
      return { pieces: m.gen.pieces.length, cut: m.cut, holes, edgeShared: m.gen.edges.filter((e) => !e.border).every((e) => e.p.length === 2) };
    });
    check("💔 Broken tiles: a cracked piece per cell (24), every crack shared by two, every pixel filled", br.pieces === 24 && br.cut === "broken" && br.edgeShared && br.holes === 0, br);
    await ev(() => window.imageEditorInstance.E.ui.run("image.mosaic")); await p.waitForTimeout(400);
    const dlg = await ev(() => { const d = document.querySelector(".kxdlg.pcd"), s = d && d.querySelector("#moCut"); return s ? { opts: [...s.options].map((o) => o.value).join(), knob: !!d.querySelector("#moKnob"), depth: !!d.querySelector("#moDepth"), fillet: !!d.querySelector("#moFillet") } : null; });
    check("the dialog: Pieces (none, classic, square, wonky, broken) + Knob, Depth, Fillet", dlg && dlg.opts === "none,classic,square,wonky,broken" && dlg.knob && dlg.depth && dlg.fillet, dlg);
    await ev(() => { const d = document.querySelector(".kxdlg.pcd"); d.querySelector("#moAcross").value = "8"; d.querySelector("#moNoRep").value = "0"; d.querySelector("#moBlend").value = "0"; d.querySelector("#moTint").value = "0"; d.querySelector("#moOut").value = "layer"; d.querySelector("#moCut").value = "classic"; d.querySelector("#moDepth").value = "50"; d.querySelector(".ok").click(); });
    await p.waitForFunction(() => /^🧩 Mosaic/.test((window.imageEditorInstance.E.layer() || {}).name || ""), null, { timeout: 60000 });
    const lay = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), a = L.canvas.getContext("2d").getImageData(0, 0, 600, 400).data; let holes = 0; for (let i = 3; i < a.length; i += 4) if (a[i] < 255) holes++; return { name: L.name, holes, saved: JSON.parse(E.store.get("mosaic.o", "{}")).cut }; });
    check("the dialog's 🧩 Make the mosaic with Pieces = Classic: a layer '🧩 Mosaic - 8 × 5 classic pieces, …', every pixel filled; the choice remembered",
      /^🧩 Mosaic - 8 × 5 classic pieces, 2 of 2 pictures/.test(lay.name) && lay.holes === 0 && lay.saved === "classic", lay);
    await p.screenshot({ path: "/tmp/ie3330.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
