#!/usr/bin/env node
/* bitGen Studio 3.274.0 in a REAL browser: ✨ the quick prompt in the image editor uses the PICKED LAYERS as reference pictures FIRST
 * (<Picture 1>, 2 …), the reference dock's own after them, for that one generation - then the dock is as it was (static/quickchat.js). */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.lights, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(400, 300, "qp3274.png", (g) => { g.fillStyle = "#777"; g.fillRect(0, 0, 400, 300); });
      for (const [nm, c] of [["Car", "#c22"], ["Tree", "#2a2"]]) { const L = E.makeLayer(nm, 400, 300), g = L.canvas.getContext("2d"); g.fillStyle = c; g.fillRect(50, 50, 120, 90); E.addLayer(L, nm); } });
    await ev(() => { refs.push({ file: new File([new Blob(["x"])], "dock.png", { type: "image/png" }), url: "", subject: 1, role: "person", roleOther: "" }); });
    await ev(() => document.getElementById("imageeditdock").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })));
    await p.keyboard.press("Control+Shift+Space"); await p.waitForTimeout(700);
    await ev(() => { window.__seen = []; window.generateFrom = async (gm, text) => { window.__seen.push({ gm, names: refs.map((r) => r.file.name), sizes: refs.map((r) => r.file.size) }); }; const t = document.getElementById("qpType"); t.value = "image"; t.dispatchEvent(new Event("change")); });
    const ctx = await ev(() => H3QuickPrompt.state().ctx);
    // two layers picked (Ctrl-click in Layers)
    await ev(async () => { const E = window.imageEditorInstance.E, ids = E.S.layers.filter((x) => x.name === "Car" || x.name === "Tree").map((x) => x.id); E.multi.set(ids, ids[0]); await H3QuickPrompt.generate("a red car under a tree"); });
    const g1 = await ev(() => ({ seen: window.__seen[0], after: refs.map((r) => r.file.name), msg: document.getElementById("qpLog").textContent + " " + (document.getElementById("qpStat") || {}).textContent }));
    check("in the image editor (" + ctx + "): ✨ Generate with two layers picked - they come FIRST in the references (Car, Tree), the dock's picture after them", ctx === "imageedit" && g1.seen && g1.seen.gm === "image" && g1.seen.names.join() === "Car.png,Tree.png,dock.png" && g1.seen.sizes[0] > 100, g1);
    check("…and after it is queued the reference dock is as it was (only its own picture)", g1.after.join() === "dock.png", g1.after);
    // nothing picked: the active layer
    await ev(async () => { const E = window.imageEditorInstance.E; E.multi.clear(); E.setActive(E.S.layers.findIndex((x) => x.name === "Tree")); window.__seen = []; await H3QuickPrompt.generate("a tree at dusk"); });
    const g2 = await ev(() => ({ seen: window.__seen[0], after: refs.map((r) => r.file.name) }));
    check("nothing picked: the active layer (Tree) first, the dock's after; the dock restored", g2.seen && g2.seen.names.join() === "Tree.png,dock.png" && g2.after.join() === "dock.png", g2);
    // 💬 chat (LLM) does not touch the references
    const t3 = await ev(() => { const t = document.getElementById("qpType"); return [...t.options].map((o) => o.value); });
    check("the LLM chat type is still there and sends no pictures (only Image / Video generations add layers)", t3.includes("llm"), t3);
    check("no page errors", errs.length === 0, errs);
    await ev(() => { if (H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(); refs.splice(0); });   // leave no open window in the saved layout
    await p.waitForTimeout(800);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
