#!/usr/bin/env node
/* bitGen Studio 3.333.0 against the RUNNING app (+ a real browser): 🪟 church glass from a picture, 🧱 stones from a stone photo behind,
 * never knobs. Tim: "don't use the standard puzzle pieces with the round nubs for stained glass or stone wall - also for stone wall i could
 * put a real picture of a stone texture behind, and for the stained glass we could also add a real picture behind and tint it like they
 * do in churches?". A classic puzzle with a piece out switched to 🪟 = broken tiles, all back in, no knob styles on the bar; the glass's
 * Picture = a half black / half white layer: panes over the black are dark, over the white coloured (tinted, its detail kept); 🧱 Texture
 * = a red -> blue photo layer: the stones show it where it lies (as it is), then "each its own patch". Screenshot /tmp/ie3333.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.puzzle && window.PCPuzzle && window.PCPuzzle.layerCanvas, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => { try { Object.keys(localStorage).filter((k) => /^pc\.pz\./.test(k)).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* fine */ } window.imageEditorInstance.E.setFull(true); }); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E;
      E.openDoc(600, 400, "church3333.png", (g) => { g.fillStyle = "#202020"; g.fillRect(0, 0, 600, 400); });
      const P = E.makeLayer("Saint", 600, 400, "pixel"), pg = P.canvas.getContext("2d"); pg.fillStyle = "#000000"; pg.fillRect(0, 0, 300, 400); pg.fillStyle = "#ffffff"; pg.fillRect(300, 0, 300, 400); P.visible = false; E.addLayer(P, "saint");
      const L = E.makeLayer("Window", 600, 400, "pixel"), g = L.canvas.getContext("2d"); g.fillStyle = "#ffffff"; g.fillRect(40, 40, 520, 320);
      E.addLayer(L, "window"); E.setActive(E.S.layers.indexOf(L)); E.setTool("puzzle");
      E.puzzle.apply(L, { look: "pieces", style: "classic", rows: 3, cols: 4 }); E.puzzle.toggle(L, 2); E.renderOptions();
    });
    await p.waitForTimeout(300);
    const s0 = await ev(() => document.querySelectorAll("#kxOpts [data-pzs]").length);
    await ev(() => [...document.querySelectorAll("#kxOpts [data-pzl]")].find((x) => x.dataset.pzl === "glass").click()); await p.waitForTimeout(500);
    const s1 = await ev(() => { const E = window.imageEditorInstance.E, pz = E.S.layers.find((x) => x.name === "Window").styles.puzzle; return { look: pz.look, style: pz.style, removed: pz.removed, knobs: document.querySelectorAll("#kxOpts [data-pzs]").length, jag: /Jagged/.test(document.getElementById("kxOpts").textContent) }; });
    check("a classic puzzle (a piece out) switched to 🪟 stained glass: broken tiles, every pane back in; the bar shows no knob styles (5 for pieces), Jagged instead of Knob",
      s0 === 5 /* 3.346.0: + 🌀 Unique */ && s1.look === "glass" && s1.style === "broken" && s1.removed.length === 0 && s1.knobs === 0 && s1.jag, [s0, s1]);
    await ev(() => { const E = window.imageEditorInstance.E; E.puzzle.put(E.S.layers.find((x) => x.name === "Window"), { tintOn: true }); E.renderOptions(); });   // 3.347.0: the tint is a choice now (🎨 Tint)
    await ev(() => { const s = document.querySelector("#kxOpts [data-pzp]"), E = window.imageEditorInstance.E; s.value = String(E.S.layers.find((x) => x.name === "Saint").id); s.dispatchEvent(new Event("change")); }); await p.waitForTimeout(500);
    const c1 = await ev(() => {
      const E = window.imageEditorInstance.E, L = E.S.layers.find((x) => x.name === "Window"), gn = E.puzzle.genOf(L), F = E.flatten().getContext("2d"), px = (x, y) => [...F.getImageData(Math.round(x), Math.round(y), 1, 1).data];
      const left = gn.pieces.filter((q) => q.cx < 230 && q.cx > 60).map((q) => px(q.cx, q.cy)), right = gn.pieces.filter((q) => q.cx > 370 && q.cx < 540).map((q) => px(q.cx, q.cy));
      return { pic: L.styles.puzzle.picName, left, right };
    });
    check("🪟 Picture = the 'Saint' layer: the panes show it where it lies - over its black half dark, over its white half bright and coloured (each pane its tint)",
      c1.pic === "Saint" && c1.left.length > 0 && c1.right.length > 0 && c1.left.every((q) => Math.max(q[0], q[1], q[2]) < 60) && c1.right.every((q) => Math.max(q[0], q[1], q[2]) > 110) && c1.right.some((q) => Math.max(q[0], q[1], q[2]) - Math.min(q[0], q[1], q[2]) > 40), c1);
    // 🧱 stones from a stone photo behind, as it is
    await ev(() => {
      const E = window.imageEditorInstance.E;
      E.openDoc(600, 400, "wall3333.png", (g) => { g.fillStyle = "#0000ff"; g.fillRect(0, 0, 600, 400); });
      const T = E.makeLayer("Stone photo", 600, 400, "pixel"), tg = T.canvas.getContext("2d"), gr = tg.createLinearGradient(0, 0, 600, 0); gr.addColorStop(0, "#ff0000"); gr.addColorStop(1, "#0000ff"); tg.fillStyle = gr; tg.fillRect(0, 0, 600, 400);
      T.visible = false; E.addLayer(T, "photo");
      const L = E.makeLayer("Wall", 600, 400, "pixel"), g = L.canvas.getContext("2d"); g.fillStyle = "#808080"; g.fillRect(50, 50, 500, 300);
      E.addLayer(L, "wall"); E.setActive(E.S.layers.indexOf(L)); E.setTool("puzzle");
      E.puzzle.apply(L, { look: "stone", texture: "granite", rows: 3, cols: 5, depth: 0, mortar: 4 }); E.renderOptions();
    });
    await p.waitForTimeout(300);
    await ev(() => { const s = document.querySelector("#kxOpts [data-pzt]"), E = window.imageEditorInstance.E; s.value = "L:" + E.S.layers.find((x) => x.name === "Stone photo").id; s.dispatchEvent(new Event("change")); }); await p.waitForTimeout(500);
    const w1 = await ev(() => {
      const E = window.imageEditorInstance.E, L = E.S.layers.find((x) => x.name === "Wall"), gn = E.puzzle.genOf(L), F = E.flatten().getContext("2d"), T = E.S.layers.find((x) => x.name === "Stone photo").canvas.getContext("2d");
      const pts = gn.pieces.map((q) => { const a = [...F.getImageData(Math.round(q.cx), Math.round(q.cy), 1, 1).data], t = [...T.getImageData(Math.round(q.cx), Math.round(q.cy), 1, 1).data]; return Math.max(Math.abs(a[0] - t[0]), Math.abs(a[2] - t[2])); });
      return { map: L.styles.puzzle.texMap, tex: L.styles.puzzle.texName, worst: Math.max(...pts), mapSel: !!document.querySelector("#kxOpts [data-pzm]") };
    });
    check("🧱 Texture = the 'Stone photo' layer: as it is - each stone shows the photo where it lies (within its light / dark shift); the bar offers Stones (as it is | each its own patch)",
      w1.map === "place" && w1.tex === "Stone photo" && w1.worst < 45 && w1.mapSel, w1);
    await ev(() => { const s = document.querySelector("#kxOpts [data-pzm]"); s.value = "shuffle"; s.dispatchEvent(new Event("change")); }); await p.waitForTimeout(500);
    const w2 = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((x) => x.name === "Wall"), gn = E.puzzle.genOf(L), F = E.flatten().getContext("2d"), T = E.S.layers.find((x) => x.name === "Stone photo").canvas.getContext("2d");
      return { map: L.styles.puzzle.texMap, worst: Math.max(...gn.pieces.map((q) => { const a = [...F.getImageData(Math.round(q.cx), Math.round(q.cy), 1, 1).data], t = [...T.getImageData(Math.round(q.cx), Math.round(q.cy), 1, 1).data]; return Math.max(Math.abs(a[0] - t[0]), Math.abs(a[2] - t[2])); })) }; });
    check("...Stones = each its own patch: the stones no longer match the photo where they lie", w2.map === "shuffle" && w2.worst > 60, w2);
    await p.screenshot({ path: "/tmp/ie3333.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
