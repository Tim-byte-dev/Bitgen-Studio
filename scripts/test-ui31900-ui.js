#!/usr/bin/env node
/* bitGen Studio — 3.19.0 in a REAL browser: Type on a Path ▸ Effect (ext/imageeditdock/pctext.js). A text on a wavy path; the
 * Type on a Path tool's options bar Effect ▸ Skew redraws it (the letters upright, mirrored where the path runs back), one undo
 * puts Rainbow back; Align ▸ Ascender hangs the letters under the path. Tim: "can we add a text to follow a path like this?" */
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
  await p.addInitScript(() => { window.__H3_PENDING_AUTO = true; });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    try { await fetch(URL_ + "api/docker-status", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ docks: { imageeditdock: { state: "open", hidden: false, maximized: false } } }) }); } catch { /* older */ }
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.PCText, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    const r0 = await ev(() => {
      const E = window.imageEditorInstance.E, D = E.D, S = E.S;
      E.openDoc(820, 420, "Ribbon", (g) => { g.fillStyle = "#fdf6ec"; g.fillRect(0, 0, 820, 420); });
      const L = E.makeLayer("VARIETY", S.w, S.h, "text");
      // a path that runs right, then BACK to the left (the bottom of an S), then right again
      L.text = Object.assign({}, D.TEXT_DEFAULT, { str: "VARIETY IS THE SPICE OF LIFE", font: "Arial", weight: 900, size: 40, color: "#4a2a12", x: 60, y: 80,
        path: { kind: "curve", pts: [[0, 40], [300, 0], [380, 90], [300, 180], [40, 200], [0, 270], [120, 310], [600, 300]], offset: 0 } });
      D.rasterize(L); E.addLayer(L, "path text", false); S.active = S.layers.indexOf(L); E.setTool("typepath"); E.renderOptions();
      return { eff: !!document.getElementById("ptpEff"), al: !!document.getElementById("ptpAl"), opts: [...document.querySelectorAll("#ptpEff option")].map((o) => o.textContent) };
    });
    check("a path text picked with the Type on a Path tool: the options bar has Effect (Rainbow, Skew, 3D Ribbon, Stair Step, Gravity) and Align", r0.eff && r0.al && r0.opts.join() === "Rainbow,Skew,3D Ribbon,Stair Step,Gravity", r0);
    const sig = () => ev(() => { const L = window.imageEditorInstance.E.layer(), d = L.canvas.getContext("2d").getImageData(0, 0, 820, 420).data; let n = 0, s = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 128) { n++; s += i; } return { n, s, eff: L.text.path.effect || "rainbow", align: L.text.path.align || "baseline" }; });
    const a = await sig();
    await ev(() => { const s = document.getElementById("ptpEff"); s.value = "skew"; s.dispatchEvent(new Event("change")); });
    await p.waitForTimeout(150);
    const k = await sig();
    check("Effect ▸ Skew: the layer redrawn (other pixels), its setting kept on the layer", k.eff === "skew" && k.s !== a.s && k.n > 500, { a, k });
    // in Skew a letter where the path runs BACK is mirrored: check a letter's transform there
    const back = await ev(() => { const L = window.imageEditorInstance.E.layer(), g = L.canvas.getContext("2d"), pp = window.PCText.layoutPath ? null : null;
      const t = L.text, poly = window.PCText.polyOf(t), tab = window.PCText.arcTable(poly), pt = window.PCText.pointAt(tab, tab.total * 0.5, false);
      return { dirX: Math.cos(pt.a), m: window.PCText.effectMatrix("skew", pt.a) }; });
    check("…half-way, where the path runs back to the left, a Skew letter is mirrored and its sides stay upright", back.dirX < 0 && back.m[0] < 0 && back.m[2] === 0 && back.m[3] === 1, back);
    await ev(() => window.imageEditorInstance.E.ui.run("edit.undo"));
    const u = await sig();
    check("…one undo: Rainbow and its pixels back", u.eff === "rainbow" && u.s === a.s, { a, u });
    await ev(() => { const s = document.getElementById("ptpAl") || (window.imageEditorInstance.E.renderOptions(), document.getElementById("ptpAl")); s.value = "ascender"; s.dispatchEvent(new Event("change")); });
    await p.waitForTimeout(150);
    const al = await sig();
    check("Align ▸ Ascender: the letters move to hang under the path", al.align === "ascender" && al.s !== u.s, al);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: " + (e && e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
