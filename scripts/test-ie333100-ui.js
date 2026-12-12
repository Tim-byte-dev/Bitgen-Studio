#!/usr/bin/env node
/* bitGen Studio 3.331.0 against the RUNNING app (+ a real browser): 🪟 STAINED GLASS - Tim: "we could use the puzzle layer to do stained
 * glass if we raise the cracks and made it have opacity, we could put it in a shape or selection?". A white "Window" layer over black:
 * Filter ▸ 🪟 Stained Glass… = broken-tile panes, see-through (the black shows a little through each) and tinted, raised lead lines on the
 * cracks; a click on a pane takes it out - a clean hole, its lead frame left; the bar's Look / Lead / Glass / Tint (Look back to 🧩
 * Pieces and again); with an elliptical SELECTION a click makes a new layer cut to it, glass only inside (one undo step); the busy
 * pill for each. Screenshot /tmp/ie3331.png */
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
  // 3.352.0: every puzzle effect is on its own FX layer "<name> - …" over the layer clicked - the tests read that one once it is there
  await p.addInitScript(() => { window.__fxL = (n) => { const S = window.imageEditorInstance.E.S; return S.layers.find((x) => x.name.indexOf(n + " - ") === 0) || S.layers.find((x) => x.name === n); }; });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.puzzle && window.imageEditorInstance.E.puzzle.inSelection, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => { try { Object.keys(localStorage).filter((k) => /^pc\.pz\./.test(k)).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* fine */ } window.imageEditorInstance.E.setFull(true); }); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E;
      window.__pzBusy = []; const H = window.H3Busy, h0 = H.heavy; H.heavy = (w, fn) => { window.__pzBusy.push(w); return h0(w, fn); };
      E.openDoc(600, 400, "glass3331.png", (g) => { g.fillStyle = "#000000"; g.fillRect(0, 0, 600, 400); });
      const L = E.makeLayer("Window", 600, 400, "pixel"), g = L.canvas.getContext("2d"); g.fillStyle = "#ffffff"; g.fillRect(100, 50, 400, 300);
      E.addLayer(L, "window"); E.setActive(E.S.layers.indexOf(L));
      E.ui.run("flt.glass");
    });
    await p.waitForTimeout(600);
    await ev(() => { const E = window.imageEditorInstance.E; E.puzzle.put(window.__fxL("Window"), { tintOn: true }); });   // 3.347.0: the tint is a choice now (🎨 Tint)
    const g1 = await ev(() => {
      const E = window.imageEditorInstance.E, L = window.__fxL("Window"), pz = L.styles.puzzle, gn = E.puzzle.genOf(L), F = E.flatten().getContext("2d"), px = (x, y) => [...F.getImageData(Math.round(x), Math.round(y), 1, 1).data];
      // a pane's middle; a point on an inside crack (the middle of a crack's middle segment)
      const pc = gn.pieces.find((q) => q.cx > 160 && q.cx < 440 && q.cy > 110 && q.cy < 290), e = gn.edges.find((q) => !q.border && q.p.includes(pc.id)), s = e.segs[Math.floor(e.segs.length / 2)];
      return { look: pz.look, style: pz.style, n: gn.pieces.length, id: pc.id, pane: px(pc.cx, pc.cy), lead: px(s[0], s[1]), cx: pc.cx, cy: pc.cy, lx: s[0], ly: s[1] };
    });
    check("Filter ▸ 🪟 Stained Glass…: the layer is stained glass (look glass, broken-tile panes)", g1.look === "glass" && g1.style === "broken" && g1.n >= 12, g1);
    check("a pane is see-through and tinted: not the solid white, not the black under it", Math.max(...g1.pane.slice(0, 3)) < 240 && Math.max(...g1.pane.slice(0, 3)) > 40 && !(g1.pane[0] === g1.pane[1] && g1.pane[1] === g1.pane[2]), g1.pane);
    check("a crack is raised lead: grey (the lead colour, lit or shaded), solid", Math.abs(g1.lead[0] - g1.lead[1]) < 25 && Math.abs(g1.lead[1] - g1.lead[2]) < 25 && g1.lead[0] > 15 && g1.lead[0] < 200, g1.lead);
    const XY = (x, y) => ev(([x, y]) => { const E = window.imageEditorInstance.E, S = E.S, r = E.stage.getBoundingClientRect(); return [r.left + S.panX + x * S.zoom, r.top + S.panY + y * S.zoom]; }, [x, y]);
    const [ax, ay] = await XY(g1.cx, g1.cy); await p.mouse.click(ax, ay); await p.waitForTimeout(500);
    const g2 = await ev((g1) => { const E = window.imageEditorInstance.E, L = window.__fxL("Window"), F = E.flatten().getContext("2d"), px = (x, y) => [...F.getImageData(Math.round(x), Math.round(y), 1, 1).data]; return { removed: L.styles.puzzle.removed, pane: px(g1.cx, g1.cy), lead: px(g1.lx, g1.ly) }; }, g1);
    check("a click on a pane takes it out: a clean hole (the black shows), its lead frame left in place", JSON.stringify(g2.removed) === JSON.stringify([g1.id]) && g2.pane.slice(0, 3).every((v) => v === 0) && Math.abs(g2.lead[0] - g1.lead[0]) < 30 && g2.lead[0] > 15, g2);
    const bar = await ev(() => ({ looks: [...document.querySelectorAll("#kxOpts [data-pzl]")].map((x) => x.dataset.pzl).join(), lead: !!document.querySelector('#kxOpts input[data-pz="lead"]'), glass: !!document.querySelector('#kxOpts input[data-pz="glass"]'), tint: !!document.querySelector('#kxOpts input[data-pz="tint"]'), seam: !!document.querySelector('#kxOpts input[data-pz="seam"]') }));
    check("the bar: Look (🧩 Pieces | 🪟 Stained glass), Lead, Glass, Tint (no Seam in glass)", /^pieces,glass/.test(bar.looks) &&   /* 3.332.0: + stone */ bar.lead && bar.glass && bar.tint && !bar.seam, bar);
    await ev(() => { const el = document.querySelector('#kxOpts input[data-pz="glass"]'); el.value = 100; el.dispatchEvent(new Event("input")); el.dispatchEvent(new Event("change")); });
    const solid = await ev((g1) => { const E = window.imageEditorInstance.E, L = window.__fxL("Window"), gn = E.puzzle.genOf(L), pc = gn.pieces.find((q) => q.id !== g1.id && q.cx > 160 && q.cx < 440), F = E.flatten().getContext("2d"); return { glass: L.styles.puzzle.glass, a: [...F.getImageData(Math.round(pc.cx), Math.round(pc.cy), 1, 1).data] }; }, g1);
    check("Glass 100 %: the panes solid (brighter than see-through over black)", solid.glass === 100 && Math.max(...solid.a.slice(0, 3)) > Math.max(...g1.pane.slice(0, 3)), solid);
    await ev(() => [...document.querySelectorAll("#kxOpts [data-pzl]")].find((x) => x.dataset.pzl === "pieces").click()); await p.waitForTimeout(400);
    const lk1 = await ev(() => window.__fxL("Window").styles.puzzle.look);
    await ev(() => [...document.querySelectorAll("#kxOpts [data-pzl]")].find((x) => x.dataset.pzl === "glass").click()); await p.waitForTimeout(400);
    const lk2 = await ev(() => window.__fxL("Window").styles.puzzle.look);
    check("Look: back to 🧩 Pieces and to 🪟 Stained glass again (the panes taken out kept)", lk1 === "pieces" && lk2 === "glass", [lk1, lk2]);
    // inside an elliptical selection
    await ev(() => {
      const E = window.imageEditorInstance.E, W = 600, H = 400;
      E.openDoc(W, H, "sel3331.png", (g) => { const q = g.createLinearGradient(0, 0, W, H); q.addColorStop(0, "#ffb347"); q.addColorStop(1, "#5b86e5"); g.fillStyle = q; g.fillRect(0, 0, W, H); });
      const m = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (((x - 300) / 200) ** 2 + ((y - 200) / 130) ** 2 <= 1) m[y * W + x] = 255;
      E.setSel(m); E.setActive(0); E.setTool("puzzle");
    });
    const u0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    const [bx, by] = await XY(300, 200); await p.mouse.click(bx, by); await p.waitForTimeout(600);
    const sel = await ev((u0) => { const E = window.imageEditorInstance.E, S = E.S, N = S.layers[S.active], a = (x, y) => N.canvas.getContext("2d").getImageData(x, y, 1, 1).data[3];
      return { name: N.name, look: N.styles && N.styles.puzzle && N.styles.puzzle.look, box: N.styles.puzzle.box, inA: a(300, 200), outA: a(20, 20), edgeA: a(95, 200), layers: S.layers.length, undo: S.undo.length - u0 }; }, u0);
    check("with a selection: a click makes a new layer cut to it ('Background (stained glass)'), glass only inside the ellipse, one undo step",
      /\(stained glass\)$/.test(sel.name) && sel.look === "glass" && sel.inA === 255 && sel.outA === 0 && sel.edgeA === 0 && sel.layers === 2 && sel.undo === 1 && sel.box[0] >= 99 && sel.box[0] <= 101, sel);
    await p.screenshot({ path: "/tmp/ie3331.png" });
    const back = await ev(() => { const E = window.imageEditorInstance.E; E.undo(); return E.S.layers.length; });
    check("Ctrl+Z: the glass layer gone", back === 1, back);
    const pills = await ev(() => window.__pzBusy);
    check("the busy pill: leading the glass, a pane out, the Look, the selection", ["🧩 Leading the glass", "🧩 Taking the piece out", "🧩 Shading the pieces", "🧩 Cutting the selection into stained glass"].every((w) => pills.includes(w)), pills);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
