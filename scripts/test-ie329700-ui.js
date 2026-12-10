#!/usr/bin/env node
/* bitGen Studio 3.297.0 in a REAL browser: Photoshop's blend keys pressed for real - Alt+Shift+S (Screen, "blend on black") and
 * Alt+Shift+M (Multiply, "blend on white") after a click on the picture, right after a pick from the Blend list, with the focus
 * fallen to the page, and not while typing in a box. */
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
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.ui && window.imageEditorInstance.E.ui.strayKey, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(400, 300, "k.png", (g) => { g.fillStyle = "#888"; g.fillRect(0, 0, 400, 300); }); E.addLayer(E.makeLayer("top", 400, 300), "top"); if (E.fitView) E.fitView(); });
    // the studio's 📷 Alt+Shift+S screenshot (static/screencap.js) listens on the page: count what reaches it
    await ev(() => { window.__shots = 0; document.addEventListener("keydown", (e) => { if (e.altKey && e.shiftKey && /^s$/i.test(e.key)) window.__shots++; }, false); });
    await p.waitForTimeout(400);
    const st = () => ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers[E.S.active], a = document.activeElement; return { blend: L && L.blend, sel: document.getElementById("kxBlend").value, active: a ? (a.id || a.tagName) : "", tool: E.S.tool }; });
    const box = await ev(() => { const r = document.getElementById("ieOverlay").getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    // 1. a click on the picture, then the keys straight away
    await p.mouse.click(box[0], box[1]);
    await p.keyboard.press("Alt+Shift+S"); await p.waitForTimeout(150);
    let s = await st(); check("Alt+Shift+S right after a click: Screen", s.blend === "screen" && s.sel === "screen", s);
    await p.keyboard.press("Alt+Shift+M"); await p.waitForTimeout(150);
    s = await st(); check("Alt+Shift+M: Multiply", s.blend === "multiply" && s.sel === "multiply", s);
    await p.keyboard.press("Alt+Shift+N"); await p.waitForTimeout(150);
    s = await st(); check("Alt+Shift+N: back to Normal", s.blend === "normal", s);
    // 2. a pick from the Blend list keeps the focus in the list
    await p.selectOption("#kxBlend", "overlay"); await p.focus("#kxBlend"); await p.waitForTimeout(150);
    s = await st(); check("the list picked Overlay and has the focus", s.blend === "overlay" && s.active === "kxBlend", s);
    await p.keyboard.press("Alt+Shift+S"); await p.waitForTimeout(150);
    s = await st(); check("Alt+Shift+S with the focus in the Blend list: Screen", s.blend === "screen" && s.sel === "screen", s);
    await p.keyboard.press("Control+Z"); await p.waitForTimeout(150);
    s = await st(); check("Ctrl+Z from the list undoes it (Overlay again)", s.blend === "overlay", s);
    // 3. the focus fell to the page
    await ev(() => { document.activeElement && document.activeElement.blur(); });
    s = await st(); check("the focus is on the page", s.active === "BODY", s);
    await p.keyboard.press("Alt+Shift+M"); await p.waitForTimeout(150);
    s = await st(); check("Alt+Shift+M with the focus on the page: Multiply, and the stage has the focus back", s.blend === "multiply" && s.active === "ieStage", s);
    await ev(() => { document.activeElement && document.activeElement.blur(); });
    await p.keyboard.press("b"); await p.waitForTimeout(150);
    s = await st(); check("a plain tool key from the page reaches the editor (B = the brush)", s.tool === "paint", s);
    // 4. typing in a box: the chord is the box's
    await p.focus("#kxLOpacityN"); await p.keyboard.press("Alt+Shift+N"); await p.waitForTimeout(150);
    s = await st(); check("Alt+Shift+N while typing in the opacity box changes nothing", s.blend === "multiply", s);
    check("the page's screenshot key never saw an Alt+Shift+S the editor took", (await ev(() => window.__shots)) === 0, await ev(() => window.__shots));
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
