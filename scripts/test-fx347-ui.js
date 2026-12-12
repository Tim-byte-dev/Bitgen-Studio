#!/usr/bin/env node
/* bitGen Studio 3.347.0 against the RUNNING app (+ a real browser): ➕ the effect on a new FX layer. A "landscape" (green) under a
 * "cats" layer (a red / blue picture); ➕ New layer + 🪟 stained glass on the cats: the cats hidden under a new FX layer, the landscape
 * through the glass and fully where panes are out, the bar still changes it, the cats painted = the glass follows, one undo step; a
 * 🧩 puzzle on a new layer: its holes show the landscape. Tim: "make the fx group a new layer that can still change it's properties ...
 * the landscape should show through the window and completely where the pieces are missing". Screenshot /tmp/fx347.png */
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
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  const settle = async () => { await p.waitForTimeout(250); await p.waitForFunction(() => !(window.H3Busy && H3Busy.activity && H3Busy.activity().length), null, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(250); };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.puzzle, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => { try { Object.keys(localStorage).filter((k) => /^pc\.pz\./.test(k)).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* fine */ } window.imageEditorInstance.E.setFull(true); }); await p.waitForTimeout(800);
    const setup = (name) => ev((name) => {
      const E = window.imageEditorInstance.E;
      E.openDoc(600, 400, name, (g) => { g.fillStyle = "#10c040"; g.fillRect(0, 0, 600, 400); });   // the landscape
      const C = E.makeLayer("Cats", 600, 400, "pixel"), cg = C.canvas.getContext("2d"); cg.fillStyle = "#e02020"; cg.fillRect(0, 0, 600, 400); cg.fillStyle = "#2020e0"; cg.fillRect(300, 0, 300, 400);
      E.addLayer(C, "cats"); E.setActive(E.S.layers.indexOf(C)); E.setTool("puzzle"); E.renderOptions();
    }, name);
    await setup("fx347-glass.png");
    // 3.352.0: no ☐ ➕ New layer any more - every effect goes on its own FX layer (the bar says so)
    const bar0 = await ev(() => ({ box: !!document.querySelector("#kxOpts [data-pznew]"), says: /on its own FX layer/.test(document.getElementById("kxOpts").textContent) }));
    check("the 🧩 bar: no ☐ New layer - it says ➕ on its own FX layer (3.352.0: always)", !bar0.box && bar0.says, bar0);
    await ev(() => { [...document.querySelectorAll("#kxOpts [data-pzl]")].find((x) => x.dataset.pzl === "glass").click(); }); await settle();
    const u0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await ev(() => window.imageEditorInstance.E.tools.puzzle.down({}, 150, 200)); await settle();
    const shown = await ev(() => window.imageEditorInstance.E.S.layers.find((x) => x.name === "Cats").visible);   // 3.352.0: Behind = the picture (the default) -> Cats shows under the glass
    await ev(() => { const E = window.imageEditorInstance.E; E.puzzle.put(E.layer(), { hole: "clear" }, false, "the layers below"); }); await settle();   // 🏞 the layers below it -> Cats hidden
    const a = await ev((u0) => { const E = window.imageEditorInstance.E, N = E.layer(), C = E.S.layers.find((x) => x.name === "Cats"), pz = E.puzzle.of(N);
      return { names: E.S.layers.map((x) => x.name), active: N.name, catsHidden: C.visible === false, src: pz && pz.src === C.id, srcName: pz && pz.srcName, look: pz && pz.look, catsPz: !!E.puzzle.of(C), undo: E.S.undo.length - u0, chip: /FX layer of "Cats"/.test(document.getElementById("kxOpts").textContent), below: /the layers below/.test(document.getElementById("kxOpts").textContent) }; }, u0);
    check("a click on \"Cats\": a new FX layer right over it with the 🪟 stained glass (src = Cats), Cats SHOWN under it (Behind = the picture), 🏞 the layers below hides it - left as it was, one undo step each; the bar names it",
      a.names.join("|") === "Background|Cats|Cats - stained glass" && a.active === "Cats - stained glass" && shown === true && a.catsHidden && a.src && a.srcName === "Cats" && a.look === "glass" && !a.catsPz && a.undo === 2 && a.chip && a.below, Object.assign({ shown }, a));
    // panes out: the landscape fully; through a pane: the landscape mixed in
    const r = await ev(() => { const E = window.imageEditorInstance.E, N = E.layer(), g = E.puzzle.genOf(N), pc = g.pieces.find((x) => x.cx < 250 && x.cy > 150 && x.cy < 250 && x.area > 2000) || g.pieces[0], other = g.pieces.find((x) => x.cx > 420 && x.cy > 150);
      E.puzzle.put(N, { removed: [pc.id], glass: 60 });
      const px = (x, y) => Array.from(E.flatten().getContext("2d").getImageData(Math.round(x), Math.round(y), 1, 1).data);
      const hole = px(pc.cx, pc.cy), pane = px(other.cx, other.cy);
      const bg = E.S.layers[0]; bg.visible = false; const paneNoLand = px(other.cx, other.cy); bg.visible = true;
      return { hole, pane, paneNoLand, glass: E.puzzle.of(N).glass, src: E.puzzle.of(N).src > 0 }; });
    check("a pane taken out shows the LANDSCAPE (not the cats) - fully", Math.abs(r.hole[0] - 0x10) < 12 && Math.abs(r.hole[1] - 0xc0) < 12 && Math.abs(r.hole[2] - 0x40) < 12, r.hole);
    check("…through the glass the landscape shows too (hide it and the pane changes); the bar still changes the FX layer (Glass 60 %, still an FX layer)", r.pane[1] - r.paneNoLand[1] > 20 && r.glass === 60 && r.src, r);
    // the source painted = the glass follows
    const live = await ev(() => { const E = window.imageEditorInstance.E, N = E.layer(), C = E.S.layers.find((x) => x.name === "Cats"), g = E.puzzle.genOf(N), pc = g.pieces.find((x) => x.cx > 420 && x.cy > 150);
      const px = () => Array.from(E.flatten().getContext("2d").getImageData(Math.round(pc.cx), Math.round(pc.cy), 1, 1).data); const before = px();
      const cg = C.canvas.getContext("2d"); cg.fillStyle = "#f0f000"; cg.fillRect(300, 0, 300, 400); C.ver = (C.ver || 0) + 1; return { before, after: px() }; });
    check("paint on the hidden Cats layer and the glass over it follows (live, not a copy)", live.after[0] - live.before[0] > 40 && live.after[1] - live.before[1] > 40, live);
    await p.screenshot({ path: "/tmp/fx347.png" });
    // undo: the FX layer gone, the cats shown
    const un = await ev(() => { const E = window.imageEditorInstance.E; while (E.S.layers.some((x) => / - stained glass$/.test(x.name)) && E.S.undo.length) E.undo(); return { names: E.S.layers.map((x) => x.name), cats: E.S.layers.find((x) => x.name === "Cats").visible }; });
    check("Ctrl+Z: the FX layer goes, Cats shows again", un.names.join("|") === "Background|Cats" && un.cats === true, un);
    // a puzzle on a new layer: the layer below only, its holes show the landscape
    await setup("fx347-pieces.png");
    await ev(() => { [...document.querySelectorAll("#kxOpts [data-pzl]")].find((x) => x.dataset.pzl === "pieces").click(); }); await settle();
    await ev(() => window.imageEditorInstance.E.tools.puzzle.down({}, 150, 200)); await settle();
    const pz = await ev(() => { const E = window.imageEditorInstance.E, N = E.layer(), g = E.puzzle.genOf(N), pc = g.pieces[Math.floor(g.pieces.length / 2)]; E.puzzle.toggle(N, pc.id);
      const px = (x, y) => Array.from(E.flatten().getContext("2d").getImageData(Math.round(x), Math.round(y), 1, 1).data), q = g.pieces[0];
      return { name: N.name, src: E.puzzle.of(N).srcName, hole: px(pc.cx, pc.cy), piece: px(q.cx, q.cy), nb: E.puzzle.newLayer() }; });
    check("➕ (remembered) + 🧩 pieces: a puzzle of the layer below (Cats) on its own layer - a piece out shows the landscape, the pieces show the cats",
      pz.name === "Cats - puzzle" && pz.src === "Cats" && Math.abs(pz.hole[1] - 0xc0) < 14 && pz.hole[0] < 40 && pz.piece[0] > 150 && pz.piece[1] < 90 && pz.nb === true, pz);
    // 🪟 the picture's colours / 🎨 Tint / Reflection
    await setup("fx347-tint.png");
    const tr = await ev(() => { const E = window.imageEditorInstance.E, C = E.S.layers.find((x) => x.name === "Cats"); E.puzzle.apply(C, { look: "glass", rows: 3, cols: 4, glass: 100, hole: "picture", tintOn: false, reflect: 0 });
      const g = E.puzzle.genOf(C), pc = g.pieces.find((x) => x.cx < 250 && x.cy > 120 && x.cy < 280) || g.pieces[0], px = () => Array.from(E.flatten().getContext("2d").getImageData(Math.round(pc.cx), Math.round(pc.cy), 1, 1).data);
      E.renderOptions(); const plain = px(), bar = { tint: !!document.querySelector("#kxOpts [data-pztint]"), refl: !!document.querySelector('#kxOpts input[data-pz="reflect"]'), tm: !!document.querySelector("#kxOpts [data-pztm]") };
      E.puzzle.put(C, { tintOn: true, tintMode: "color", tintColor: "#00ff00", tint: 100 }); const tinted = px();
      E.puzzle.put(C, { tintOn: false, reflect: 100 }); const lit = E.puzzle.genOf(C).pieces.map((q) => Array.from(E.flatten().getContext("2d").getImageData(Math.round(q.cx), Math.round(q.cy), 1, 1).data));
      E.renderOptions(); return { plain, tinted, lit, bar, tm2: !!document.querySelector("#kxOpts [data-pztm]") }; });
    check("🪟 glass off a red picture: the pane is the picture's own red (no jewel tint); 🎨 Tint ticked = one colour (green) over it; the bar has 🎨 Tint (its options only when ticked) and Reflection",
      tr.plain[0] > 200 && tr.plain[1] < 60 && tr.plain[2] < 60 && tr.tinted[0] < 60 && tr.bar.tint && tr.bar.refl && !tr.bar.tm, tr);
    check("…Reflection 100 %: the panes catch the light (lighter than the picture, some more than others)", tr.lit.some((q) => q[1] > 70) && new Set(tr.lit.map((q) => Math.round(q[1] / 8))).size > 3, tr.lit);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
