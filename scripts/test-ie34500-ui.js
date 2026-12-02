#!/usr/bin/env node
/* bitGen Studio 3.45.0 against the RUNNING app (+ a real browser): Light / Clarity / Dehaze / Film Grain / Adjust Colors
 * as ADJUSTMENT LAYERS (made, re-coloured through their mask, re-opened) and 🎯 Adjust Colors on Canvas (a real click on
 * the red, a real drag left: the reds go grey, the blue stays). docs/IMAGE-EDITOR-GAP.md Round 1 item 2.
 * No Playwright = SKIP. */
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
  const ev = (f, a) => p.evaluate(f, a);
  const px = (x, y) => ev(([x, y]) => Array.from(window.imageEditorInstance.E.flatten().getContext("2d").getImageData(x, y, 1, 1).data.slice(0, 3)), [x, y]);
  const spread = (c) => Math.max(...c) - Math.min(...c);
  const screenOf = async (x, y) => {
    const r = await ev(() => { const E = window.imageEditorInstance.E, b = document.getElementById("ieCanvas").getBoundingClientRect(); return { l: b.left, t: b.top, w: b.width, h: b.height, W: E.S.w, H: E.S.h }; });
    return [r.l + (x + 0.5) * r.w / r.W, r.t + (y + 0.5) * r.h / r.H];
  };
  // red on the left, blue on the right, a grey band at the bottom
  const fresh = (name) => ev((n) => { const E = window.imageEditorInstance.E; E.openDoc(200, 100, n, (g) => { g.fillStyle = "#dc2a1e"; g.fillRect(0, 0, 100, 80); g.fillStyle = "#2850dc"; g.fillRect(100, 0, 100, 80); g.fillStyle = "#808080"; g.fillRect(0, 80, 200, 20); }); E.setTool("move"); }, name);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.adjustColors, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await p.evaluate(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => window.imageEditorInstance.E.docs.setTabs(true));

    // ---- the lists
    const lists = await ev(() => {
      const E = window.imageEditorInstance.E, K = window.PCDoc.ADJ_KINDS.map((x) => x[0]);
      return { kinds: ["light", "clarity", "dehaze", "adjustcolors", "filmgrain"].every((k) => K.includes(k)), cmds: ["adj.light", "adj.clarity", "adj.dehaze", "adj.adjustcolors", "adj.filmgrain", "image.adjcolors"].every((c) => !!E.ui.CMD.get(c)) };
    });
    check("the five are adjustment layer kinds AND Image ▸ Adjustments commands; 🎯 Adjust Colors on Canvas in the Image menu", lists.kinds && lists.cmds, lists);

    // ---- an adjustment layer: Light, through its mask
    await fresh("adj.png");
    const r0 = await px(50, 40);
    const L1 = await ev(() => { const E = window.imageEditorInstance.E, L = E.newAdjust("light"); E.setLayer(L, "light settings", (x) => { x.adj.params.exposure = 1.5; }); return { type: L.type, kind: L.adj.kind, n: E.S.layers.length }; });
    const r1 = await px(50, 40);
    check("☼ Light adjustment layer: made (type adjust, kind light), exposure +1.5 brightens what is below it", L1.type === "adjust" && L1.kind === "light" && r1[1] > r0[1] + 15, { L1, r0, r1 });
    const pix = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers[E.S.active]; const g = L.mask.canvas.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, 100, 100); L.mask.ver = (L.mask.ver || 0) + 1; E.refresh && E.refresh(); return Array.from(E.flatten().getContext("2d").getImageData(50, 40, 1, 1).data.slice(0, 3)); });
    check("its mask hides it: black on the left = the picture as it was there", Math.abs(pix[1] - r0[1]) <= 2, { pix, r0 });
    await ev(() => { const E = window.imageEditorInstance.E; E.S.layers[E.S.active].visible = false; E.refresh && E.refresh(); });

    // ---- Clarity / Dehaze / Film Grain layers render
    const grain = await ev(() => {
      const E = window.imageEditorInstance.E, L = E.newAdjust("filmgrain"); E.setLayer(L, "grain", (x) => { x.adj.params.grain = 70; });
      const d = E.flatten().getContext("2d").getImageData(0, 0, 100, 80).data; let ch = 0; for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - 0xdc) > 2) ch++;
      L.visible = false; return ch;
    });
    check("⁘ Film Grain layer: noise over the red", grain > 1000, grain);
    const others = await ev(() => { const E = window.imageEditorInstance.E; const a = E.newAdjust("clarity"), c = E.newAdjust("dehaze"); return [a && a.adj.kind, c && c.adj.kind, E.S.layers.filter((l) => l.type === "adjust").length]; });
    check("◇ Clarity and ◌ Dehaze layers made from the same list", others[0] === "clarity" && others[1] === "dehaze" && others[2] === 4, others);
    await ev(() => { const E = window.imageEditorInstance.E; for (const l of E.S.layers) if (l.type === "adjust") l.visible = false; E.refresh && E.refresh(); });

    // ---- 🎯 Adjust Colors on Canvas: a real click on the red + a drag left
    await fresh("ac.png");
    const steps0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await ev(() => window.imageEditorInstance.E.ui.run("image.adjcolors"));
    const armed = await ev(() => ({ on: window.imageEditorInstance.E.adjustColors.armed(), cur: document.getElementById("ieCanvas").closest("*") && window.imageEditorInstance.E.stage.style.cursor }));
    check("the command arms it (crosshair)", armed.on && armed.cur === "crosshair", armed);
    const [sx, sy] = await screenOf(40, 40);
    await p.mouse.move(sx, sy); await p.mouse.down(); await p.mouse.move(sx - 120, sy, { steps: 8 }); await p.mouse.move(sx - 240, sy, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(250);
    const ac = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers[E.S.active]; return { kind: L.adj && L.adj.kind, color: L.adj && L.adj.params.color, sat: L.adj && L.adj.params.saturation, steps: E.S.undo.length }; });
    const red = await px(40, 40), blue = await px(150, 40), grey = await px(40, 90);
    check("a click on the red: a new Adjust Colors layer that took the red (sampled from the picture)", ac.kind === "adjustcolors" && /^#d[a-f0-9]2/i.test(ac.color || ""), ac);
    check("the drag left took its saturation to −100: the red is grey now", ac.sat === -100 && spread(red) <= 4, { ac, red });
    check("the blue and the grey are untouched", spread(blue) > 150 && blue[2] > 200 && spread(grey) <= 2, { blue, grey });
    check("History: the new layer + one step for the drag", ac.steps === steps0 + 2, { was: steps0, now: ac.steps });
    // again on the same (now active) layer, Ctrl + drag = hue: it is retargeted, not a new one
    const nAdj = await ev(() => window.imageEditorInstance.E.S.layers.filter((l) => l.type === "adjust").length);
    const [bx, by] = await screenOf(150, 40);
    await p.keyboard.down("Control"); await p.mouse.move(bx, by); await p.mouse.down(); await p.mouse.move(bx + 120, by, { steps: 8 }); await p.mouse.up(); await p.keyboard.up("Control"); await p.waitForTimeout(250);
    const ac2 = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers[E.S.active]; return { n: E.S.layers.filter((l) => l.type === "adjust").length, color: L.adj.params.color, hue: L.adj.params.hue }; });
    check("a second click with an Adjust Colors layer active: the same layer takes the blue; Ctrl + drag right = hue +60", ac2.n === nAdj && /^#2[0-9a-f]5/i.test(ac2.color) && ac2.hue === 60, ac2);
    await p.keyboard.press("Escape"); await p.waitForTimeout(100);
    check("Esc ends it", !(await ev(() => window.imageEditorInstance.E.adjustColors.armed())));
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: " + (e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
