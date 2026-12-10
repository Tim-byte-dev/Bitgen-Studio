#!/usr/bin/env node
/* bitGen Studio 3.301.0 in a REAL browser - Tim (10 Dec, screenshot at 2576 px, the image editor DOCKED and maximised in its column,
 * the 🪧 Sign backlight tool): "the top 3rd row of buttons/properties are obscured in image editor". Fixed in 3.298.0 (.kxbar
 * flex-shrink 0 - the column squeezed the tool bar to one line); 3.298's test checked full screen only. Here: docked + ⛶ in the
 * column, at 2576 and 1400 px wide, the sign tool and the downlight tool - the bar as tall as its lines, nothing in it covered by
 * the Object row (or anything else in the editor). */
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
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 2576, height: 1440 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.lights, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await p.waitForTimeout(600);
    await ev(() => { if (typeof toggleMax === "function") toggleMax("imageeditdock"); }); await p.waitForTimeout(800);
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(1920, 1080, "bar.png", (g) => { g.fillStyle = "#333"; g.fillRect(0, 0, 1920, 1080); }); E.setTool("light_down"); const T = E.tools.light_down; T.down({}, 900, 300); T.up(); });
    const look = (tool) => ev((tool) => { const E = window.imageEditorInstance.E; E.setTool(tool); E.renderOptions();
      const bar = document.getElementById("kxBar"), kx = document.getElementById("ieKx"), r = bar.getBoundingClientRect(), out = { full: document.body.classList.contains("ie-full"), h: Math.round(r.height), need: bar.scrollHeight, n: 0, covered: [] };
      bar.querySelectorAll("button, input, select").forEach((e) => { const q = e.getBoundingClientRect(); if (!q.width || !q.height) return; out.n++; const at = document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2); if (at && !(at === e || e.contains(at) || bar.contains(at)) && kx.contains(at)) out.covered.push((e.textContent || e.dataset.lt || "").trim().slice(0, 18) + " <- " + (at.id || at.className)); });
      const obj = document.getElementById("pcObjRow"); out.objTop = obj ? Math.round(obj.getBoundingClientRect().top) : null; out.barBottom = Math.round(r.bottom); return out; }, tool);
    for (const [w, h] of [[2576, 1440], [1400, 1000]]) {
      await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(500);
      for (const tool of ["light_sign", "light_down"]) {
        const r = await look(tool);
        check(w + " px, docked, " + tool + ": the bar is as tall as its lines (" + r.h + " px), the Object row below it, nothing in it covered (" + r.n + " controls)", !r.full && r.h >= r.need - 1 && r.objTop >= r.barBottom - 1 && r.covered.length === 0 && r.n > 20, r);
      }
    }
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
