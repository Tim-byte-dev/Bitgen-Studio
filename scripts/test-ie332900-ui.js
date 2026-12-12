#!/usr/bin/env node
/* bitGen Studio 3.329.0 against the RUNNING app (+ a real browser): 🧩 THE PUZZLE TOOL - a blue picture layer (400 x 300 on white) with
 * a drop shadow: the 🧩 tool (G group) shows the styles + Rows / Cols + DEPTH and FILLET on its bar; ▣ Square knobs, Rows 3, Cols 4 on the
 * bar, a real click on the layer = a 12-piece puzzle over its own pixels (one undo step); a click on a piece = a CLEAN HOLE (the white
 * shows through) with the drop shadow falling into it; Depth 80 shades the edges (a piece's middle stays its colour); ✕ Remove N takes
 * 3 more at random, ↺ Put all back; ✂ Cut-line layer = a red stroke-only shape over it (each edge once, 31 with the border); ⧉ Pieces to
 * layers = one layer per piece left, each only its piece; Ctrl+Z puts the puzzle back; ⤓ .svg + .dxf saves a zip; Filter ▸ 🧩 Puzzle
 * Pieces…. 3.331.0 (Tim: "it needs to show working while it is doing its work"): every action from the tool raises the busy pill
 * (H3Busy.heavy, painted first). Screenshot /tmp/ie3329.png */
"use strict";
const path = require("path"), fs = require("fs");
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
  const p = await b.newPage({ viewport: { width: 1500, height: 950 }, acceptDownloads: true });
  // 3.352.0: every puzzle effect is on its own FX layer "<name> - …" over the layer clicked - the tests read that one once it is there
  await p.addInitScript(() => { window.__fxL = (n) => { const S = window.imageEditorInstance.E.S; return S.layers.find((x) => x.name.indexOf(n + " - ") === 0) || S.layers.find((x) => x.name === n); }; });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.puzzle && window.imageEditorInstance.E.reflect, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => { try { Object.keys(localStorage).filter((k) => /^pc\.pz\./.test(k)).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* fine */ } window.imageEditorInstance.E.setFull(true); }); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E;
      E.openDoc(600, 400, "puzzle3329.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 400); });
      const L = E.makeLayer("Photo", 600, 400, "pixel"), g = L.canvas.getContext("2d"); g.fillStyle = "#2060c0"; g.fillRect(100, 50, 400, 300);
      L.styles = { shadow: { on: true, color: "#000000", opacity: 1, distance: 8, angle: 135, size: 0 } };
      E.addLayer(L, "photo"); E.setActive(E.S.layers.indexOf(L)); E.zoomFit && E.zoomFit();
      E.setTool("puzzle");
      window.__pzBusy = []; const H = window.H3Busy, h0 = H.heavy; H.heavy = (w, fn) => { window.__pzBusy.push(w); return h0(w, fn); };   // 3.331.0: which actions raise the pill
    });
    await p.waitForTimeout(400);
    const bar = await ev(() => ({ styles: [...document.querySelectorAll("#kxOpts [data-pzs]")].map((x) => x.textContent), depth: !!document.querySelector('#kxOpts input[type=range][data-pz="depth"]'), fillet: !!document.querySelector('#kxOpts input[type=range][data-pz="fillet"]'), rows: !!document.querySelector('#kxOpts [data-pz="rows"]') }));
    check("the 🧩 tool's bar: 5 styles (incl. 💔 Broken tiles, 3.346.0 🌀 Unique), Rows / Cols, a DEPTH and a FILLET slider", bar.styles.length === 5 && bar.styles.some((t) => /Broken tiles/.test(t)) && bar.depth && bar.fillet && bar.rows, bar);
    await ev(() => {
      [...document.querySelectorAll("#kxOpts [data-pzs]")].find((x) => x.dataset.pzs === "square").click();
      for (const [k, v] of [["rows", 3], ["cols", 4]]) { const el = document.querySelector(`#kxOpts [data-pz="${k}"]`); el.value = v; el.dispatchEvent(new Event("change")); }
    });
    const XY = (x, y) => ev(([x, y]) => { const E = window.imageEditorInstance.E, S = E.S, r = E.stage.getBoundingClientRect(); return [r.left + S.panX + x * S.zoom, r.top + S.panY + y * S.zoom]; }, [x, y]);
    const click = async (x, y) => { const [a, c] = await XY(x, y); await p.mouse.click(a, c); await p.waitForTimeout(300); };
    const u0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await click(130, 80);
    const r1 = await ev((u0) => { const E = window.imageEditorInstance.E, L = window.__fxL("Photo"), pz = L.styles.puzzle; return { pz, n: E.puzzle.genOf(L).pieces.length, undo: E.S.undo.length - u0 }; }, u0);
    check("a click on the layer: a ▣ square-knob puzzle, 3 x 4 = 12 pieces over the layer's own pixels (its box 100,50 400 x 300), one undo step",
      r1.pz && r1.pz.on && r1.pz.style === "square" && r1.n === 12 && JSON.stringify(r1.pz.box) === "[100,50,400,300]" && r1.undo === 1, r1);
    const px = (x, y) => ev(([x, y]) => [...window.imageEditorInstance.E.flatten().getContext("2d").getImageData(x, y, 1, 1).data], [x, y]);
    await click(250, 200);                                                   // the middle of row 1, column 1 (cells 100 x 100)
    const hole = { rem: await ev(() => window.__fxL("Photo").styles.puzzle.removed), mid: await px(250, 200), far: await px(290, 240), shade: await px(204, 154), other: await px(150, 300) };
    check("a click on a piece takes it out: a CLEAN HOLE - the white below shows through; the other pieces stay blue", JSON.stringify(hole.rem) === "[5]" && hole.mid.slice(0, 3).every((v) => v === 255) && hole.far.slice(0, 3).every((v) => v === 255) && hole.other[2] > 150 && hole.other[0] < 90, hole);
    check("...and the layer's drop shadow falls into the hole (its top-left inside edge is dark)", hole.shade[0] < 60 && hole.shade[2] < 60, hole.shade);
    const u1 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await ev(() => { const el = document.querySelector('#kxOpts input[data-pz="depth"]'); el.value = 80; el.dispatchEvent(new Event("input")); el.dispatchEvent(new Event("change")); });
    await p.waitForTimeout(300);
    const dep = { d: await ev(() => window.__fxL("Photo").styles.puzzle.depth), undo: await ev((u1) => window.imageEditorInstance.E.S.undo.length - u1, u1), mid: await px(150, 100), lit: await px(203, 65), dark: await px(196, 65) };
    check("DEPTH 80 (the bar's slider, one undo step): each piece's edge facing the light is lit, the one facing away shaded; a piece's middle keeps its blue",
      dep.d === 80 && dep.undo === 1 && Math.abs(dep.mid[0] - 32) < 3 && Math.abs(dep.mid[2] - 192) < 3 && dep.lit[0] > dep.mid[0] + 25 && dep.dark[2] < dep.mid[2] - 25, dep);
    await ev(() => { const n = document.querySelector("#kxOpts [data-pzn]"); n.value = 3; n.dispatchEvent(new Event("change")); [...document.querySelectorAll("#kxOpts [data-pzb]")].find((x) => x.dataset.pzb === "random").click(); });
    await p.waitForTimeout(400);
    const nr = await ev(() => window.__fxL("Photo").styles.puzzle.removed.length);
    await ev(() => [...document.querySelectorAll("#kxOpts [data-pzb]")].find((x) => x.dataset.pzb === "back").click()); await p.waitForTimeout(400);
    const nb = await ev(() => window.__fxL("Photo").styles.puzzle.removed.length);
    check("✕ Remove N (3) takes 3 more out at random; ↺ Put all back = none out", nr === 4 && nb === 0, [nr, nb]);
    const seed0 = await ev(() => window.__fxL("Photo").styles.puzzle.seed);
    await ev(() => [...document.querySelectorAll("#kxOpts [data-pzb]")].find((x) => x.dataset.pzb === "seed").click()); await p.waitForTimeout(400);
    const seed1 = await ev(() => window.__fxL("Photo").styles.puzzle.seed);
    check("🎲 a new cut (another seed) - 3.331.0 under the busy pill", seed1 !== seed0, [seed0, seed1]);
    await ev(() => [...document.querySelectorAll("#kxOpts [data-pzb]")].find((x) => x.dataset.pzb === "cut").click()); await p.waitForTimeout(300);
    const cut = await ev(() => { const S = window.imageEditorInstance.E.S, i = S.layers.findIndex((x) => x.name === "Photo cut lines"), C = S.layers[i]; return C ? { above: S.layers[i - 1].name, kind: C.shape.kind, subs: C.shape.path.subs.length, open: C.shape.path.subs.every((s) => !s.closed), stroke: C.shape.strokeOn && C.shape.stroke, fill: C.shape.fillOn, ink: C.canvas.getContext("2d").getImageData(200, 120, 1, 1).data[3] } : null; });
    check("✂ Cut-line layer: a red stroke-only shape right above the puzzle - every edge once (31 with the border), drawn on the seams", cut && cut.above === "Photo - puzzle" /* 3.352.0: its FX layer */ && cut.kind === "path" && cut.subs === 31 && cut.open && cut.stroke === "#ff0000" && cut.fill === false && cut.ink > 0, cut);
    const ex = await ev(async () => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.indexOf(window.__fxL("Photo"))); return E.puzzle.exportCut(); });
    check("⤓ .svg + .dxf: a zip saved in the project's dtp folder (the .svg, the .dxf and a README)", ex && /\(cut lines\)\.zip$/.test(ex.name) && ex.files.some((f) => /\.svg$/.test(f)) && ex.files.some((f) => /\.dxf$/.test(f)) && ex.edges === 31, ex);
    try { if (ex && ex.name) { const st = require(path.join(__dirname, "..", "lib", "dtpStore.js")); fs.unlinkSync(st.file(ex.name)); } } catch (e) { /* fine */ }
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.indexOf(window.__fxL("Photo"))); E.puzzle.toggle(window.__fxL("Photo"), 0); E.renderOptions(); });
    const u2 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await ev(() => [...document.querySelectorAll("#kxOpts [data-pzb]")].find((x) => x.dataset.pzb === "layers").click()); await p.waitForTimeout(400);
    const lay = await ev((u2) => { const S = window.imageEditorInstance.E.S, ls = S.layers.filter((x) => /^Photo piece /.test(x.name)), a = (L, x, y) => L.canvas.getContext("2d").getImageData(x, y, 1, 1).data[3];
      const p2 = ls.find((x) => x.name === "Photo piece 2"); return { n: ls.length, photo: S.layers.some((x) => x.name === "Photo"), undo: S.undo.length - u2, p2in: p2 && a(p2, 250, 100), p2out: p2 && a(p2, 150, 100), shadow: p2 && !!(p2.styles && p2.styles.shadow && p2.styles.shadow.on), nopz: ls.every((x) => !(x.styles && x.styles.puzzle)), first: ls.some((x) => x.name === "Photo piece 1") }; }, u2);
    check("⧉ Pieces to layers: one layer per piece left (11 - piece 1 was out), each only its own piece, the drop shadow kept; one undo step",
      lay.n === 11 && !lay.first && lay.photo /* 3.352.0: the FX layer is replaced - "Photo" itself kept, hidden */ && lay.undo === 1 && lay.p2in > 200 && lay.p2out === 0 && lay.shadow && lay.nopz, lay);
    await p.screenshot({ path: "/tmp/ie3329.png" });
    const back = await ev(() => { const E = window.imageEditorInstance.E; E.undo(); const L = window.__fxL("Photo"); return { photo: !!L, pz: !!(L && L.styles.puzzle && L.styles.puzzle.on), pieces: E.S.layers.filter((x) => /^Photo piece /.test(x.name)).length }; });
    check("Ctrl+Z: the puzzle layer back (still a puzzle), the piece layers gone", back.photo && back.pz && back.pieces === 0, back);
    const pills = await ev(() => window.__pzBusy);
    check("3.331.0: the busy pill shows for each piece of work - cutting into pieces, a piece out, a recut, Remove N, Put all back, the cut lines, pieces to layers",
      ["Making a new FX layer over \"Photo\"", "Taking the piece out", "Cutting the pieces", "Taking pieces out", "Putting the pieces back", "Drawing the cut lines", "Making a layer per piece"].every((w) => pills.includes("🧩 " + w)), pills);
    const menu = await ev(() => { const c = window.imageEditorInstance.E.ui.CMD.get("flt.puzzle"); return c ? c.label || c.name || c.title || "x" : null; });
    check("Filter ▸ 🧩 Puzzle Pieces… is a command", !!menu, menu);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
