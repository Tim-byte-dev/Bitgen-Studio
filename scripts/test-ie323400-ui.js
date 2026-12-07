#!/usr/bin/env node
/* bitGen Studio 3.234.0 against the RUNNING app (+ a real browser): a blend's outline (and colour) are its ENDS' - the Blend bar's
 * ⊘ / ▭ Outline, the palette (right-click ⊠ = no outline, a click = the fill) and ⚙ Properties' Stroke act on both ends, so on
 * every step, one undo step each. Tim (7 Dec): "can i remove the outlines after a blend?"
 * Screenshots /tmp/blendstroke3234-on.png, /tmp/blendstroke3234-off.png */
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
// the wiring (no browser needed)
{
  const root = path.join(__dirname, ".."), rd = (f) => fs.readFileSync(path.join(root, "ext/imageeditdock", f), "utf8");
  const bl = rd("pcblend.js"), pal = rd("pcpalette.js"), ui = rd("pcui.js");
  check("wiring: E.blend.ends / styleEnds (one structOp), the bar's #blStroke, the palette's targets() and Properties' Fill / Stroke act on a blend's ends; the redraw key reads the ends' colours / outline",
    /function styleEnds\(L, label, f\)/.test(bl) && /id="blStroke"/.test(bl) && /ends, styleEnds, state:/.test(bl) && /X\.shape\.strokeOn, X\.shape\.strokeW\]\)\]\)/.test(bl)
    && /x\.vblend \? E\.blend\.ends\(x\) : \[x\]/.test(pal) && /A\.vblend && E\.blend && E\.blend\.styleEnds && \/\^shape \(fill\|stroke\)\/\.test\(label\)/.test(ui) && /a blend shows its start shape's fill \/ stroke/.test(ui));
}
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log(`\nRESULT: ${pass} passed, ${fail} failed`); return; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.blend && window.imageEditorInstance.E.blend.styleEnds, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      E.openDoc(700, 400, "blendstroke3234.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 700, 400); });
      let A, B;
      E.structOp("shapes", () => {
        for (const [name, x, fill] of [["Red", 60, "#ff0000"], ["Blue", 520, "#0000ff"]]) {
          const L = E.makeLayer(name, S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x, y: 140, w: 120, h: 120, fill, fillOn: true, stroke: "#000000", strokeOn: true, strokeW: 6 }); D.rasterize(L); S.layers.push(L); if (name === "Red") A = L; else B = L;
        }
      });
      E.blend.create(A, B, 3); E.setTool("blend"); E.renderOptions(); E.drawOverlay();
    });
    await p.waitForTimeout(300);
    const st = () => ev(() => { const E = window.imageEditorInstance.E, S = E.S, L = S.layers.find((l) => l.vblend), g = L.canvas.getContext("2d"), by = (n) => S.layers.find((l) => l.name === n).shape;
      return { edge: [...g.getImageData(350, 141, 1, 1).data], mid: [...g.getImageData(350, 200, 1, 1).data], red: [by("Red").strokeOn, by("Red").fill], blue: [by("Blue").strokeOn, by("Blue").fill], undo: S.undo.length,
        btn: document.getElementById("blStroke") ? document.getElementById("blStroke").textContent : null, ss: document.getElementById("ppSSOn") ? document.getElementById("ppSSOn").checked : null, act: E.layer() && E.layer().name }; });
    const s0 = await st();
    check("ends with a 6 px black outline: every step has it too (black at a step's top edge); the bar says ▭ Outline", s0.edge[0] < 60 && s0.edge[2] < 60 && s0.edge[3] > 200 && s0.btn === "▭ Outline" && s0.red[0] && s0.blue[0], s0);
    await p.screenshot({ path: "/tmp/blendstroke3234-on.png" });
    // 1. the bar's button
    await ev(() => document.getElementById("blStroke").click()); await p.waitForTimeout(300);
    const s1 = await st();
    check("⊘ on the Blend bar: no outline on both ends and every step (the step's edge is its fill now), ONE undo step, the button says ⊘ No outline",
      !s1.red[0] && !s1.blue[0] && s1.edge[0] > 80 && s1.edge[2] > 80 && s1.edge[1] < 60 && s1.undo === s0.undo + 1 && s1.btn === "⊘ No outline", s1);
    await p.screenshot({ path: "/tmp/blendstroke3234-off.png" });
    await ev(() => window.imageEditorInstance.E.undo()); await p.waitForTimeout(200);
    const s2 = await st();
    check("↶ = the outlines back (ends and steps)", s2.red[0] && s2.blue[0] && s2.edge[0] < 60, s2);
    // 2. the palette: right-click ⊠ with the blend picked
    await ev(() => { const c = document.querySelector('.c.none[data-c="none"]'); c.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })); }); await p.waitForTimeout(300);
    const s3 = await st();
    check("the palette's right-click ⊠ with the blend picked = no outline on its ends and steps, one undo step", !s3.red[0] && !s3.blue[0] && s3.edge[0] > 80 && s3.undo === s2.undo + 1, s3);
    await ev(() => window.imageEditorInstance.E.undo()); await p.waitForTimeout(200);
    // 3. ⚙ Properties' Stroke box
    await ev(() => window.imageEditorInstance.E.renderLayersPanel && window.imageEditorInstance.E.renderLayersPanel()); await p.waitForTimeout(300);
    const s4 = await st();
    if (s4.ss === null) check("⚙ Properties' Stroke box is shown for the blend (its start shape's outline)", false, s4);
    else {
      check("⚙ Properties shows the blend's START shape's outline (Stroke ticked)", s4.ss === true, s4);
      await ev(() => { const c = document.getElementById("ppSSOn"); c.checked = false; c.dispatchEvent(new Event("change")); }); await p.waitForTimeout(300);
      const s5 = await st();
      check("unticking Stroke in ⚙ Properties = no outline on both ends and every step, one undo step", !s5.red[0] && !s5.blue[0] && s5.edge[0] > 80 && s5.undo === s4.undo + 1, s5);
    }
    // 4. a click on a palette colour = both ends' fill (the steps all that colour)
    await ev(() => { const c = [...document.querySelectorAll(".c[data-c]")].find((x) => /^#?00ff00$|^#0f0$/i.test(x.dataset.c)) || [...document.querySelectorAll(".c[data-c]")].find((x) => x.dataset.c !== "none" && x.dataset.c.toLowerCase() !== "#ffffff"); window.__col = c.dataset.c; c.click(); }); await p.waitForTimeout(300);
    const s6 = await st(), col = await ev(() => window.__col);
    check("a click on a palette colour with the blend picked = both ends filled with it (one colour through the blend)", s6.red[1].toLowerCase() === col.toLowerCase() && s6.blue[1].toLowerCase() === col.toLowerCase(), { s6, col });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: exception " + (e.stack || e)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
