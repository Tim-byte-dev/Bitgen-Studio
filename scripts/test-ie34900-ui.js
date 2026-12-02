#!/usr/bin/env node
/* bitGen Studio 3.49.0 against the RUNNING app (+ a real browser): ☐ Dynamic text in Properties - paragraph text whose
 * size fills its box as you type and as the box changes. No Playwright = SKIP. */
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
  const screenOf = async (x, y) => {
    const r = await ev(() => { const E = window.imageEditorInstance.E, b = document.getElementById("ieCanvas").getBoundingClientRect(); return { l: b.left, t: b.top, w: b.width, h: b.height, W: E.S.w, H: E.S.h }; });
    return [r.l + (x + 0.5) * r.w / r.W, r.t + (y + 0.5) * r.h / r.H];
  };
  const menu = () => ev(() => { const m = document.querySelector(".kxmenu"); return m ? [...m.children].map((c) => c.textContent.trim()).filter(Boolean) : null; });
  const closeMenus = () => ev(() => document.querySelectorAll(".kxmenu").forEach((m) => m.remove()));
  const active = () => ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers[E.S.active]; return L ? { name: L.name, type: L.type, text: L.text ? JSON.parse(JSON.stringify(L.text)) : null } : null; });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.PCType && window.PCType.fitTo, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await p.evaluate(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => window.imageEditorInstance.E.docs.setTabs(true));
    await ev(() => { const E = window.imageEditorInstance.E, D = E.D, S = E.S;
      E.openDoc(600, 400, "dyn.png", (g) => { g.fillStyle = "#fff"; g.fillRect(0, 0, 600, 400); });
      const L = E.makeLayer("Para", S.w, S.h, "text"); L.text = Object.assign({}, D.TEXT_DEFAULT, { str: "Big sale", x: 50, y: 50, size: 20, box: { w: 400, h: 200 } }); D.rasterize(L); E.addLayer(L, "para", false);
      if (E.ui.showTab) E.ui.showTab("pcProps"); if (E.ui.props) E.ui.props(); });
    await p.waitForSelector("#ppTDyn");
    await p.check("#ppTDyn"); await p.waitForTimeout(250);
    const a = await active();
    check("☐ Dynamic text on: the size grows until the words fill the 400 × 200 box", a.text.dyn === true && a.text.size > 60, { size: a.text.size, dyn: a.text.dyn });
    const ink = await ev(() => { const L = window.imageEditorInstance.E.S.layers.find((l) => l.name === "Para"), d = L.canvas.getContext("2d").getImageData(0, 0, 600, 400).data; let x1 = 0, y1 = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 60) { const k = (i - 3) / 4; x1 = Math.max(x1, k % 600); y1 = Math.max(y1, Math.floor(k / 600)); } return { x1, y1 }; });
    check("the letters stay inside the box (x ≤ 450, y ≤ 250)", ink.x1 <= 452 && ink.y1 <= 252, ink);
    await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.name === "Para"); E.setLayer(L, "more words", (x) => { x.text.str = "Big summer sale - everything must go this weekend only"; }); });
    const bb = await active();
    check("more words: smaller (it still fills the box)", bb.text.size < a.text.size && bb.text.size > 10, { was: a.text.size, now: bb.text.size });
    await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.name === "Para"); E.setLayer(L, "box", (x) => { x.text.box = { w: 560, h: 330 }; }); });
    const c = await active();
    check("a bigger box: bigger text", c.text.size > bb.text.size, { was: bb.text.size, now: c.text.size });
    await p.uncheck("#ppTDyn"); await p.waitForTimeout(200);
    const d2 = await active();
    check("off: the size stays as it was (no longer follows)", !d2.text.dyn && Math.abs(d2.text.size - c.text.size) < 0.01, d2.text.size);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: " + (e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
