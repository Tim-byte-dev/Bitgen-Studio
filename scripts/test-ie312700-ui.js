#!/usr/bin/env node
/* bitGen Studio 3.127.0 against the RUNNING app (+ a real browser): the pattern editing mode - two shapes made into a
 * pattern: copies round them live (the rest dimmed), brick by row shifts every other row, a shape drawn meanwhile joins,
 * ✓ Done = a seamless tile in the Pattern Library + the art kept in a hidden ▦ Pattern group, ▦ Edit Pattern opens it,
 * Esc cancels. Screenshot /tmp/pat3127.png */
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
  const NAME = "zz test pattern 3127";
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.patternEdit && window.imageEditorInstance.E.patterns, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev((NAME) => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      E.openDoc(600, 400, "pat3127.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 400); });
      if (E.smartGuides) E.smartGuides.opt.on = false;
      E.store.set("patternedit", {});
      E.structOp("layers", () => {
        const mk = (n, kind, x, y, w, h, c) => { const R = E.makeLayer(n, S.w, S.h, "shape"); R.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind, x, y, w, h, fill: c, fillOn: true, strokeOn: false, radius: 0 }); D.rasterize(R); S.layers.push(R); return R; };
        mk("Lone", "rect", 480, 300, 80, 60, "#2040e0"); mk("Dot", "ellipse", 200, 150, 40, 40, "#e02020"); mk("Bar", "rect", 205, 195, 30, 10, "#20a040");
      });
      S.picks = S.layers.filter((l) => l.name === "Dot" || l.name === "Bar").map((l) => l.id);
      E.setActive(S.layers.findIndex((l) => l.name === "Bar")); S.objSel = true; E.setTool("move");
      E.patternEdit.make();
      const pm = E.patternEdit.state(); pm.name = NAME; pm.opt.hsp = 20; pm.opt.vsp = 20; E.refresh();
    }, NAME);
    const px = (x, y) => ev(([x, y]) => { const E = window.imageEditorInstance.E; E.renderLayers(); return Array.from(E.cv.getContext("2d").getImageData(x, y, 1, 1).data); }, [x, y]);
    const st = () => ev(() => { const E = window.imageEditorInstance.E, pm = E.patternEdit.state(), S = E.S; return pm ? { ids: [...pm.ids].map((id) => S.layers.find((l) => l.id === id).name).sort(), opt: pm.opt, panel: document.getElementById("pcPatEd").style.display !== "none" } : null; });
    // art box: Dot 200..240 x 150..190 + Bar 205..235 x 195..205 -> 200..240 x 150..205 (40 x 55); + 20 spacing = a 60 x 75 tile
    const s1 = await st(), art = await px(220, 170), copyR = await px(280, 170), copyD = await px(220, 245), lone = await px(520, 330);
    await p.screenshot({ path: "/tmp/pat3127.png" });
    check("▦ Make Pattern with Dot + Bar picked: pattern editing, both are the art, the Pattern Options panel shows", s1 && JSON.stringify(s1.ids) === '["Bar","Dot"]' && s1.panel, s1);
    check("...copies round the art, 60 px across / 75 px down (the art's 40 x 55 + 20 spacing), dimmed; the art itself full red; the rest (Lone) veiled",
      art[0] > 200 && art[1] < 60 && copyR[0] > 200 && copyR[1] > 120 && copyR[1] < 230 && copyD[0] > 200 && copyD[1] > 120 && lone[0] > 140 && lone[2] > 200, { art, copyR, copyD, lone });
    const tc = await ev(() => { const c = window.imageEditorInstance.E.patternEdit.tileCanvas(); const g = c.getContext("2d"); const at = (x, y) => Array.from(g.getImageData(x, y, 1, 1).data); return { w: c.width, h: c.height, mid: at(30, 30), corner: at(2, 2) }; });
    check("the tile: 60 x 75, the dot in its middle, nothing in its corner", tc.w === 60 && tc.h === 75 && tc.mid[0] > 200 && tc.mid[3] > 200 && tc.corner[3] === 0, tc);
    await ev(() => { const s = document.getElementById("ppType"); s.value = "brickrow"; s.dispatchEvent(new Event("change")); });
    const br = await px(250, 245), brTile = await ev(() => { const c = window.imageEditorInstance.E.patternEdit.tileCanvas(); return [c.width, c.height]; });
    check("Tile type: Brick by Row - the row below shifts half a tile (a dot copy at x 250); the tile 60 x 150 (two rows)", br[0] > 200 && br[1] > 120 && br[1] < 230 && JSON.stringify(brTile) === "[60,150]", { br, brTile });
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S, D = E.D; const R = E.makeLayer("Star", S.w, S.h, "shape"); R.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 225, y: 140, w: 6, h: 6, fill: "#000000", fillOn: true }); D.rasterize(R); E.addLayer(R, "t", false); E.refresh(); });
    const s2 = await st();
    check("a shape added while editing joins the art", s2 && s2.ids.includes("Star"), s2 && s2.ids);
    await ev(() => window.imageEditorInstance.E.patternEdit.done());
    await p.waitForTimeout(1200);
    const d1 = await ev((NAME) => { const E = window.imageEditorInstance.E, S = E.S, G = S.layers.find((l) => l.patternDef); return { on: E.patternEdit.on(), lib: E.patterns.names().includes(NAME), G: G ? { name: G.name, vis: G.visible, def: G.patternDef.opt.type, kids: E.D.descendants(S.layers, G.id).map((l) => l.name).sort() } : null }; }, NAME);
    const after = await px(220, 170);
    check("✓ Done: the tile is in the Pattern Library; the art kept, hidden, in '▦ Pattern: …' (brick by row remembered); the canvas back to normal",
      !d1.on && d1.lib && d1.G && d1.G.vis === false && /^▦ Pattern: /.test(d1.G.name) && d1.G.def === "brickrow" && JSON.stringify(d1.G.kids) === '["Bar","Dot","Star"]' && after[0] > 240 && after[1] > 240, { d1, after });
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S; E.setActive(S.layers.findIndex((l) => l.patternDef)); E.ui.run("edit.editpattern"); });
    const e1 = await ev(() => { const E = window.imageEditorInstance.E, pm = E.patternEdit.state(), G = E.S.layers.find((l) => l.patternDef); return { on: !!pm, type: pm && pm.opt.type, name: pm && pm.name, vis: G.visible, typeSel: document.getElementById("ppType").value }; });
    check("Edit ▸ ▦ Edit Pattern on the group: editing again with its settings (brick by row, its name), the art shown", e1.on && e1.type === "brickrow" && e1.name === NAME && e1.vis === true && e1.typeSel === "brickrow", e1);
    await ev(() => window.imageEditorInstance.E.stage.focus());
    await p.keyboard.press("Escape"); await p.waitForTimeout(200);
    const e2 = await ev(() => { const E = window.imageEditorInstance.E, G = E.S.layers.find((l) => l.patternDef); return { on: E.patternEdit.on(), vis: G.visible, panel: document.getElementById("pcPatEd").style.display }; });
    check("Esc: cancelled - not editing, the group hidden again, the panel gone", !e2.on && e2.vis === false && e2.panel === "none", e2);
    await ev(async (NAME) => { try { await window.imageEditorInstance.E.patterns.remove(NAME); } catch (e) { /* fine */ } }, NAME);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the test ran", false, String(e.stack || e).slice(0, 600)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
