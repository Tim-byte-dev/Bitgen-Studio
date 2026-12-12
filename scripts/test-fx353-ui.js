#!/usr/bin/env node
/* bitGen Studio 3.353.0 in a REAL browser: FX layers are told apart in the Layers panel (🪟 FX on the FX layer, ⤴ FX on the layer it is
 * drawn from - each click goes to the FX layer with the 🧩 tool), and a layer that still carries an effect from before 3.352 gets
 * ➕ Make it an FX layer on the 🧩 bar - a 🎛 preset on it moves it to an FX layer first. (Tim: "continue next" after 3.352.0's FX layers.) */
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
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1050 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.message).slice(0, 300)));
  const ev = (f, a) => p.evaluate(f, a), settle = () => p.waitForTimeout(450);
  try {
    try { await fetch(URL_ + "api/docker-status", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ docks: { imageeditdock: { state: "open", hidden: false, maximized: false } } }) }); } catch { /* older */ }
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.puzzle, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => { try { Object.keys(localStorage).filter((k) => /^pc\.pz\./.test(k)).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* fine */ } window.imageEditorInstance.E.setFull(true); }); await p.waitForTimeout(700);
    // ---- the chips
    await ev(() => {
      const E = window.imageEditorInstance.E;
      E.openDoc(600, 400, "fx353.png", (g) => { g.fillStyle = "#10c040"; g.fillRect(0, 0, 600, 400); });
      E.setActive(0); E.setTool("puzzle"); E.renderOptions();
      [...document.querySelectorAll("#kxOpts [data-pzl]")].find((x) => x.dataset.pzl === "glass").click();
    }); await settle();
    await ev(() => window.imageEditorInstance.E.tools.puzzle.down({}, 150, 200)); await settle();
    await ev(() => window.imageEditorInstance.E.renderLayers()); await p.waitForTimeout(300);
    const chips = await ev(() => [...document.querySelectorAll(".kxlayer")].map((r) => ({ name: (r.querySelector(".nm") || {}).textContent, chip: (r.querySelector(".pzfx") || {}).textContent || "", kind: (r.querySelector(".pzfx") || { dataset: {} }).dataset.pzfx || "" })));
    const fxRow = chips.find((c) => c.name === "Background - stained glass"), srcRow = chips.find((c) => c.name === "Background");
    check("Layers panel: the FX layer has a 🪟 FX chip, the layer it is drawn from a ⤴ FX chip", fxRow && fxRow.chip === "🪟 FX" && fxRow.kind === "fx" && srcRow && srcRow.chip === "⤴ FX" && srcRow.kind === "src", chips);
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((x) => x.name === "Background")); E.setTool("move"); E.renderLayers(); }); await p.waitForTimeout(300);
    await ev(() => [...document.querySelectorAll(".kxlayer .pzfx")].find((x) => x.dataset.pzfx === "src").click()); await settle();
    const go = await ev(() => { const E = window.imageEditorInstance.E; return { active: E.layer().name, tool: E.S.tool || (E.tool && E.tool.id) || "", fxChip: /FX layer of "Background"/.test(document.getElementById("kxOpts").textContent) }; });
    check("…a click on ⤴ FX goes to the FX layer with the 🧩 tool (its settings on the bar)", go.active === "Background - stained glass" && go.fxChip, go);
    // ---- an effect ON a layer (before 3.352): ➕ Make it an FX layer / a 🎛 preset
    await ev(() => { const E = window.imageEditorInstance.E;
      E.openDoc(600, 400, "fx353-old.png", (g) => { g.fillStyle = "#2040d0"; g.fillRect(0, 0, 600, 400); });
      E.puzzle.apply(E.S.layers[0], { look: "glass", rows: 3, cols: 4, removed: [] }); E.setActive(0); E.setTool("puzzle"); E.renderOptions(); }); await settle();
    const bar = await ev(() => { const b = document.querySelector('#kxOpts [data-pzb="tofx"]'); return { btn: !!b, text: b && b.textContent }; });
    check("a layer with the effect ON it: the 🧩 bar offers ➕ Make it an FX layer", bar.btn && /Make it an FX layer/.test(bar.text), bar);
    await ev(() => document.querySelector('#kxOpts [data-pzb="tofx"]').click()); await settle();
    const mv = await ev(() => { const E = window.imageEditorInstance.E, bg = E.S.layers.find((x) => x.name === "Background"), N = E.layer(), pz = E.puzzle.of(N);
      return { names: E.S.layers.map((x) => x.name), bgPz: !!E.puzzle.of(bg), src: pz && pz.src === bg.id, rows: pz && pz.rows, btn: !!document.querySelector('#kxOpts [data-pzb="tofx"]') }; });
    check("…clicked: the effect is on its own FX layer (the same settings), the layer as it was, the button gone", mv.names.join("|") === "Background|Background - stained glass" && !mv.bgPz && mv.src && mv.rows === 3 && !mv.btn, mv);
    await ev(() => { const E = window.imageEditorInstance.E;
      E.openDoc(600, 400, "fx353-pre.png", (g) => { g.fillStyle = "#2040d0"; g.fillRect(0, 0, 600, 400); });
      E.puzzle.apply(E.S.layers[0], { look: "pieces", rows: 3, cols: 4, removed: [] }); E.setActive(0); E.setTool("puzzle"); E.renderOptions(); }); await settle();
    const pre = await ev(async () => { const E = window.imageEditorInstance.E, P = window.PCPuzzlePresets, id = "church"; E.puzzle.preset(id); await new Promise((r) => setTimeout(r, 500));
      const bg = E.S.layers.find((x) => x.name === "Background"), N = E.layer(), pz = E.puzzle.of(N); return { id, names: E.S.layers.map((x) => x.name), bgPz: !!E.puzzle.of(bg), src: pz && pz.src === bg.id, look: pz && pz.look }; });
    check("a 🎛 preset on a layer with the effect ON it: moved to its own FX layer first, the preset on that", pre.names.length === 2 && !pre.bgPz && pre.src && pre.look === "glass", pre);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
