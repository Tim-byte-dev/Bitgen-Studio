#!/usr/bin/env node
/* bitGen Studio 3.285.0 in a REAL browser: the quick prompt's ✏ EDIT in the image editor (Tim: "quick prompt docker doesn't work
 * properly, it doesn't allow me to edit layers as reference images like the prompt docker does"): its kinds (✏ Edit first, a stored
 * 🖼 Image moved to ✏ Edit once), ✏ Edit on the selected layer = the prompt docker's ▾ Edit (H3ImgOp) + its Generate -> the image
 * editor's edit of THAT layer (E.runAI with the layer's picture), two picked = composed (E.runCompose with both), 🔁 Refine, the chat
 * turn tagged with the layers, the prompt docker's ▾ follows. The editor's runAI / runCompose are stood in (no ComfyUI here). */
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
    await p.addInitScript(() => { try { localStorage.setItem("h3.qp.type.imageedit", "image"); localStorage.removeItem("h3.qp.edit3285"); } catch (e) { /* fine */ } });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.H3ImgOp && typeof window.H3TakeGenerate === "function", null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(400, 300, "qp3285.png", (g) => { g.fillStyle = "#777"; g.fillRect(0, 0, 400, 300); });
      for (const [nm, c] of [["Sign", "#c90"], ["Marble", "#222"]]) { const L = E.makeLayer(nm, 400, 300), g = L.canvas.getContext("2d"); g.fillStyle = c; g.fillRect(50, 50, 220, 120); E.addLayer(L, nm); }
      window.__asked = []; E.runAI = (o) => { window.__asked.push({ fn: "runAI", prompt: o.prompt, src: o.source ? [o.source.width, o.source.height] : null, keep: o.keep && o.keep.name, label: o.label, editStyle: o.editStyle }); };
      E.runCompose = (o) => { window.__asked.push({ fn: "runCompose", prompt: o.prompt, layers: (o.layers || []).map((L) => L.name) }); };
      if (E.aiFill) E.aiFill.edit = () => false; });
    await ev(() => document.getElementById("imageeditdock").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })));
    await p.keyboard.press("Control+Shift+Space"); await p.waitForTimeout(700);
    const k1 = await ev(() => { const t = document.getElementById("qpType"); return { ctx: H3QuickPrompt.state().ctx, types: [...t.options].map((o) => o.value), labels: [...t.options].map((o) => o.textContent), now: t.value, go: document.getElementById("qpGo").textContent }; });
    check("in the image editor the quick prompt's kinds are ✏ Edit, 🔁 Refine, 🖼 New background, 🖼 Image, 💬 LLM - and a stored 🖼 Image is moved to ✏ Edit (once); its button reads ✏ Edit", k1.ctx === "imageedit" && k1.types.join() === "edit,refine,background,image,llm" && k1.now === "edit" && /✏ Edit/.test(k1.go), k1);
    // ✏ Edit on the selected layer (Sign)
    const e1 = await ev(async () => { const E = window.imageEditorInstance.E; E.multi.clear(); E.setActive(E.S.layers.findIndex((x) => x.name === "Sign")); window.__asked = []; await H3QuickPrompt.generate("turn image 1 into a backlit sign, gold text on black marble"); await new Promise((r) => setTimeout(r, 300));
      const u = [...document.querySelectorAll("#qpLog .qpm.user")].pop(); return { asked: window.__asked, op: window.H3ImgOp.get(), opSel: (document.getElementById("pmOpSel") || {}).value, tag: u && u.querySelector(".qptag") && u.querySelector(".qptag").textContent, msg: (document.getElementById("qpMsg") || {}).textContent, gm: document.getElementById("genModeSel").value }; });
    check("✏ Edit with Sign selected = the prompt docker's ✏ Edit: the image editor edits THAT layer's picture (runAI with its 400 x 300 picture, kept as Sign's edit) with the prompt", e1.asked.length === 1 && e1.asked[0].fn === "runAI" && e1.asked[0].keep === "Sign" && e1.asked[0].src && e1.asked[0].src[0] === 400 && /backlit sign/.test(e1.asked[0].prompt) && /Sign edit/.test(e1.asked[0].label), e1);
    check("…the prompt docker's ▾ follows (✏ Edit); the chat keeps the turn tagged ✏ Edit · ▦ Sign; it says where the result comes", e1.op === "edit" && e1.opSel === "edit" && /✏ Edit · ▦ Sign/.test(e1.tag || "") && /✓ Apply/.test(e1.msg || ""), e1);
    // two picked = composed
    const e2 = await ev(async () => { const E = window.imageEditorInstance.E, ids = E.S.layers.filter((x) => x.name === "Sign" || x.name === "Marble").map((x) => x.id); E.multi.set(ids, ids[0]); window.__asked = []; await H3QuickPrompt.generate("put the sign from picture 1 on the marble in picture 2"); await new Promise((r) => setTimeout(r, 300)); return { asked: window.__asked, msg: (document.getElementById("qpMsg") || {}).textContent }; });
    check("two layers picked (Ctrl-click): composed together (runCompose with both layers) - the prompt docker's way", e2.asked.length === 1 && e2.asked[0].fn === "runCompose" && e2.asked[0].layers.slice().sort().join() === "Marble,Sign" && /composed/.test(e2.msg), e2);
    // 🔁 Refine
    const e3 = await ev(async () => { const E = window.imageEditorInstance.E; E.multi.clear(); E.setActive(E.S.layers.findIndex((x) => x.name === "Marble")); const t = document.getElementById("qpType"); t.value = "refine"; t.dispatchEvent(new Event("change")); window.__asked = []; await H3QuickPrompt.generate("more detail in the veins"); await new Promise((r) => setTimeout(r, 300)); return { asked: window.__asked, op: window.H3ImgOp.get() }; });
    check("🔁 Refine: the selected layer (Marble) redrawn - the prompt docker's ▾ Refine", e3.op === "refine" && e3.asked.length === 1 && e3.asked[0].fn === "runAI" && e3.asked[0].keep === "Marble" && /refine/.test(e3.asked[0].label || ""), e3);
    check("no page errors", errs.length === 0, errs);
    await ev(() => { if (H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(); window.H3ImgOp.set("generate"); });   // leave no open window / op in the saved state
    await p.waitForTimeout(800);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
