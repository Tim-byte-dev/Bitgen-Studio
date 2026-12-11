#!/usr/bin/env node
/* bitGen Studio 3.334.0 against the RUNNING app (+ a real browser): ⟲ REFIT and the new 🧱 textures. A puzzle on a blue square (a piece
 * out), the square's pixels moved 80 px right: the pieces stay where they were until ⟲ Refit on the bar lays them over the square again
 * (the piece out stays out, one undo step, the busy pill); 🧱 Texture = Marble on the bar -> pale stones, = Basalt -> dark ones.
 * Screenshot /tmp/ie3334.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.puzzle && window.imageEditorInstance.E.puzzle.refit, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => { try { Object.keys(localStorage).filter((k) => /^pc\.pz\./.test(k)).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* fine */ } window.imageEditorInstance.E.setFull(true); }); await p.waitForTimeout(800);
    const r0 = await ev(() => {
      const E = window.imageEditorInstance.E;
      window.__pzBusy = []; const H = window.H3Busy, h0 = H.heavy; H.heavy = (w, fn) => { window.__pzBusy.push(w); return h0(w, fn); };
      E.openDoc(600, 400, "refit3334.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 400); });
      const L = E.makeLayer("Square", 600, 400, "pixel"), g = L.canvas.getContext("2d"); g.fillStyle = "#2060c0"; g.fillRect(100, 100, 300, 200);
      E.addLayer(L, "square"); E.setActive(E.S.layers.indexOf(L)); E.setTool("puzzle");
      E.puzzle.apply(L, { look: "pieces", style: "square", rows: 2, cols: 3, depth: 0, seam: 0 }); E.puzzle.toggle(L, 0);
      // the layer's pixels moved 80 px right (as the Move tool leaves them)
      const c = document.createElement("canvas"); c.width = 600; c.height = 400; c.getContext("2d").drawImage(L.canvas, 0, 0); g.clearRect(0, 0, 600, 400); g.drawImage(c, 80, 0); L.ver = (L.ver || 0) + 1;
      E.renderOptions();
      const F = E.flatten().getContext("2d"), px = (x, y) => F.getImageData(x, y, 1, 1).data[2] > 150 && F.getImageData(x, y, 1, 1).data[0] < 100;
      return { box: L.styles.puzzle.box, holeOld: !px(230, 150) };
    });
    check("before Refit: the cut still where the layer was (its box 100,100 300 x 200)", JSON.stringify(r0.box) === "[100,100,300,200]", r0);
    const u0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await ev(() => [...document.querySelectorAll("#kxOpts [data-pzb]")].find((x) => x.dataset.pzb === "refit").click()); await p.waitForTimeout(500);
    const r1 = await ev((u0) => {
      const E = window.imageEditorInstance.E, L = E.S.layers.find((x) => x.name === "Square"), F = E.flatten().getContext("2d"), d = (x, y) => [...F.getImageData(x, y, 1, 1).data];
      return { box: L.styles.puzzle.box, removed: L.styles.puzzle.removed, undo: E.S.undo.length - u0, hole: d(230, 150), piece: d(330, 150), left: d(150, 150) };
    }, u0);
    check("⟲ Refit: the cut laid over the square where it is now (box 180,100), piece 1 still out - its hole moved with it, one undo step",
      JSON.stringify(r1.box) === "[180,100,300,200]" && JSON.stringify(r1.removed) === "[0]" && r1.undo === 1 && r1.hole[0] === 255 && r1.hole[2] === 255 && r1.piece[2] > 150 && r1.piece[0] < 100 && r1.left[0] === 255, r1);
    await ev(() => [...document.querySelectorAll("#kxOpts [data-pzl]")].find((x) => x.dataset.pzl === "stone").click()); await p.waitForTimeout(500);
    const tex = async (k) => { await ev((k) => { const s = document.querySelector("#kxOpts [data-pzt]"); s.value = k; s.dispatchEvent(new Event("change")); }, k); await p.waitForTimeout(500);
      return ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((x) => x.name === "Square"), gn = E.puzzle.genOf(L), F = E.flatten().getContext("2d"); const vals = gn.pieces.filter((q) => !L.styles.puzzle.removed.includes(q.id)).map((q) => { const d = F.getImageData(Math.round(q.cx), Math.round(q.cy), 1, 1).data; return (d[0] + d[1] + d[2]) / 3; }); return { texture: L.styles.puzzle.texture, mean: Math.round(vals.reduce((a, v) => a + v, 0) / vals.length), opts: [...document.querySelector("#kxOpts [data-pzt]").options].map((o) => o.value).filter((v) => !/^L:/.test(v)).join() }; }); };
    const m = await tex("marble"), bs = await tex("basalt");
    check("🧱 the bar's Texture lists all seven; Marble = pale stones, Basalt = dark ones", m.opts === "granite,sandstone,slate,marble,wood,terracotta,basalt" && m.texture === "marble" && m.mean > 180 && bs.texture === "basalt" && bs.mean < 90, { m, bs });
    await p.screenshot({ path: "/tmp/ie3334.png" });
    const pills = await ev(() => window.__pzBusy);
    check("the busy pill: fitting the pieces to the layer", pills.includes("🧩 Fitting the pieces to the layer"), pills);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
