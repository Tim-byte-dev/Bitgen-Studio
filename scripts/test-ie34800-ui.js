#!/usr/bin/env node
/* bitGen Studio 3.48.0 against the RUNNING app (+ a real browser): 🧹 Layer Cleanup, ☁ Sky Replacement (live preview,
 * Apply = two layers in one undo), ⏫ Upscale opening the app's upscaler with the picture, 🔏 Content Credentials route.
 * IMAGE-EDITOR-GAP Round 1 item 4. No Playwright = SKIP. */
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
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.sky && window.imageEditorInstance.E.cleanup, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await p.evaluate(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => window.imageEditorInstance.E.docs.setTabs(true));

    // ---- 🧹 Layer Cleanup
    await ev(() => {
      const E = window.imageEditorInstance.E, D = E.D, S = E.S;
      E.openDoc(300, 200, "clean.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 300, 200); });
      const e1 = E.makeLayer("Layer 1", S.w, S.h); E.addLayer(e1, "l1", false);
      const r = E.makeLayer("Layer 2", S.w, S.h); const g = r.canvas.getContext("2d"); g.fillStyle = "#f00"; g.fillRect(10, 10, 50, 50); E.addLayer(r, "l2", false);
      const t = E.makeLayer("Text", S.w, S.h, "text"); t.text = Object.assign({}, D.TEXT_DEFAULT, { str: "Big Summer Sale\nnow", x: 10, y: 100, size: 20 }); D.rasterize(t); E.addLayer(t, "t", false);
      const mine = E.makeLayer("My logo", S.w, S.h); E.addLayer(mine, "mine", false);
    });
    const n0 = await ev(() => ({ n: window.imageEditorInstance.E.S.layers.length, u: window.imageEditorInstance.E.S.undo.length }));
    await ev(() => window.imageEditorInstance.E.ui.run("layer.cleanup"));
    await p.waitForSelector("#pcCleanDlg");
    const dl = await ev(() => document.getElementById("pcCleanDlg").textContent);
    check("Layer ▸ 🧹 Layer Cleanup: the dialog counts the empty layers and the default names", /Delete empty layers \(2\)/.test(dl) && /\(3: 1 text/.test(dl), dl);
    await p.uncheck("#pcclVision");
    await p.click("#pcclGo"); await p.waitForTimeout(400);
    const r1 = await ev(() => { const E = window.imageEditorInstance.E; return { names: E.S.layers.map((l) => l.name), u: E.S.undo.length }; });
    check("empty layers deleted (Layer 1 and the empty 'My logo'); the text named by its words; Layer 2 keeps its name (the vision part off); your names untouched", !r1.names.includes("Layer 1") && !r1.names.includes("My logo") && r1.names.includes("Big Summer Sale") && r1.names.includes("Layer 2"), r1);
    check("two undo steps (delete, names)", r1.u === n0.u + 2, { was: n0.u, now: r1.u });
    // with the vision part on: no vision model here - the layers keep their names, said, no error
    const v = await ev(async () => { const E = window.imageEditorInstance.E; const r = await E.cleanup.run({ empty: false, names: true, vision: true }); return { r, names: E.S.layers.map((l) => l.name) }; });
    check("the vision part with no model here: Layer 2 keeps its name, no page error", v.names.includes("Layer 2") && v.r && v.r.named === 0, v);
    const route = await ev(async () => { const r = await fetch("/api/imageedit/layernames", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ layers: [] }) }); return { s: r.status, j: await r.json() }; });
    check("POST /api/imageedit/layernames with nothing = 400 with a reason", route.s === 400 && /no layers/.test(route.j.error), route);

    // ---- ☁ Sky Replacement: blue sky over green ground
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(320, 200, "sky.png", (g) => { const gr = g.createLinearGradient(0, 0, 0, 100); gr.addColorStop(0, "#5a8fd8"); gr.addColorStop(1, "#9cc4ef"); g.fillStyle = gr; g.fillRect(0, 0, 320, 100); g.fillStyle = "#2f7a2a"; g.fillRect(0, 100, 320, 100); for (let x = 0; x < 320; x += 40) { g.fillStyle = "#3d2a14"; g.fillRect(x + 10, 70, 14, 30); } }); });
    const before = { top: await px(160, 20), ground: await px(160, 160) };
    await ev(() => window.imageEditorInstance.E.ui.run("edit.sky"));
    await p.waitForSelector("#pcSkyDlg");
    await p.selectOption("#pcskK", "sunset"); await p.waitForTimeout(500);
    const pv = await ev(() => { const g = document.getElementById("ieOverlay").getContext("2d"); return { top: Array.from(g.getImageData(160, 20, 1, 1).data), ground: Array.from(g.getImageData(160, 160, 1, 1).data) }; });
    check("Edit ▸ ☁ Sky Replacement: live preview on the canvas - the new sky over the sky, nothing over the ground", pv.top[3] > 200 && pv.ground[3] === 0, pv);
    const u0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await p.click("#pcskOk"); await p.waitForTimeout(400);
    const after = await ev(() => { const E = window.imageEditorInstance.E; return { names: E.S.layers.map((l) => l.name + ":" + l.type), u: E.S.undo.length, mask: !!E.S.layers.find((l) => l.name === "Sky").mask, dlg: !!document.getElementById("pcSkyDlg") }; });
    const top2 = await px(160, 20), ground2 = await px(160, 160);
    check("Apply: a Sky layer (with its mask) + Sky Lighting (adjustment), ONE undo step, the dialog closed", after.names.includes("Sky:pixel") && after.names.includes("Sky Lighting:adjust") && after.mask && after.u === u0 + 1 && !after.dlg, after);
    check("the sky changed (the sunset, not the old blue); the ground stays green (a little tinted)", (Math.abs(top2[0] - before.top[0]) + Math.abs(top2[2] - before.top[2])) > 40 && ground2[1] > ground2[0] && ground2[1] > ground2[2], { before, top2, ground2 });
    await ev(() => window.imageEditorInstance.E.undo());
    check("one undo takes both layers away", (await ev(() => window.imageEditorInstance.E.S.layers.length)) === 1);

    // ---- ⏫ Upscale: the app's upscaler opens with the picture
    await ev(() => window.imageEditorInstance.E.ui.run("image.upscale")); await p.waitForTimeout(800);
    const iu = await ev(() => { const el = document.getElementById("iuPanel"); return el ? { shown: !el.classList.contains("hidden"), src: (document.getElementById("iuSrc") || {}).textContent, name: window.ImgUpscalePanel.state().name } : null; });
    check("Image ▸ ⏫ Upscale: the ⏫ upscale panel opens with this picture (as an upload)", iu && iu.shown && iu.name === "sky.png", iu);
    await ev(() => window.ImgUpscalePanel.close());

    // ---- 🔏 Content Credentials: no C2PA Tool in this sandbox - the route says so
    const cc = await ev(async () => { const c = window.imageEditorInstance.E.flatten(); const bl = await new Promise((r) => c.toBlob(r, "image/png")); const r = await fetch("/api/imageedit/c2pa?ext=png&ai=1", { method: "POST", body: bl }); return { s: r.status, j: r.status === 200 ? null : await r.json() }; });
    check("POST /api/imageedit/c2pa: signed (200) when C2PA Tool is installed, else 409 naming Settings ▸ Add-ons", cc.s === 200 || (cc.s === 409 && /Add-ons/.test(cc.j.error)), cc);
    await ev(() => window.imageEditorInstance.E.ui.run("file.exportcc"));
    check("File ▸ 🔏 Export with Content Credentials: format + Made with AI", (await p.locator("#pcCCDlg #pcccF").count()) === 1 && (await p.locator("#pcCCDlg #pcccAI").count()) === 1);
    await ev(() => document.getElementById("pcCCDlg").remove());
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: " + (e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
