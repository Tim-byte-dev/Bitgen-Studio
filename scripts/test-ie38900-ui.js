#!/usr/bin/env node
/* bitGen Studio 3.89.0 against the RUNNING app (+ a real browser): words drawn in known fonts on a picture, a selection round
 * them; Match Font finds the font (by the words' shapes; bold too; by the look without the words: in the first five);
 * the dialog: a real typed word list, 🔍 Find, ✔ Use it = a new text in that font, the ink's colour. Screenshot /tmp/mf389.png */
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
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.matchFont, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    const fams = await ev(async () => (await window.imageEditorInstance.E.matchFont.families()));
    check("the fonts to compare come from this computer (/api/fonts)", fams.length >= 3 && fams.some((f) => /DejaVu Serif/.test(f)), fams.slice(0, 12));
    // three lines of words, each in a known font
    const rows = [["DejaVu Serif", "", "Grand Hotel Paris", 40], ["DejaVu Sans Mono", "", "Room 42 open", 140], ["DejaVu Sans", "bold", "Quick Brown Fox", 240]];
    await ev((rows) => {
      const E = window.imageEditorInstance.E;
      E.openDoc(700, 320, "sign.png", (g) => { g.fillStyle = "#f4efe6"; g.fillRect(0, 0, 700, 320); g.fillStyle = "#1d3a8a"; for (const [f, st, w, y] of rows) { g.font = `${st} 48px "${f}"`.trim(); g.textBaseline = "top"; g.fillText(w, 30, y); } });
    }, rows);
    const sel = (y) => ev((y) => { const E = window.imageEditorInstance.E, m = new Uint8Array(700 * 320); for (let yy = y - 8; yy < y + 70; yy++) for (let x = 15; x < 690; x++) m[yy * 700 + x] = 255; E.setSel(m); return E.hasSel(); }, y);
    const res = [];
    for (const [f, st, w, y] of rows) {
      await sel(y);
      const r = await ev(async (w) => { const o = await window.imageEditorInstance.E.matchFont.run({ words: w }); return o.results.slice(0, 5).map((x) => ({ n: x.name, s: x.style, sc: Math.round(x.score * 100) })); }, w);
      res.push(r);
      check(`by the words' shapes: "${w}" in ${f}${st ? " " + st : ""} - found first`, r[0].n === f && (st ? /bold/.test(r[0].s) : !/bold|italic/.test(r[0].s)), r);
    }
    await sel(40);
    const nw = await ev(async () => { const o = await window.imageEditorInstance.E.matchFont.run({ words: "", styles: false }); return o.results.slice(0, 5).map((x) => x.name); });
    check("without the words (letter by letter): DejaVu Serif among the first three", nw.slice(0, 3).includes("DejaVu Serif"), nw);
    // the dialog
    await ev(() => window.imageEditorInstance.E.ui.run("type.matchfont")); await p.waitForTimeout(200);
    await p.locator("#mfWords").fill("Grand Hotel Paris"); await p.locator("#mfGo").click();
    await p.waitForFunction(() => document.querySelectorAll("#mfList .mfrow").length > 0, null, { timeout: 60000 }); await p.waitForTimeout(150);
    await p.screenshot({ path: "/tmp/mf389.png" });
    const first = await ev(() => document.querySelector("#mfList .mfrow b").textContent);
    await p.locator(".kxdlg.pcd .ok").click(); await p.waitForTimeout(300);
    const L = await ev(() => { const E = window.imageEditorInstance.E, A = E.layer(); return A && A.type === "text" ? { font: A.text.font, str: A.text.str, color: A.text.color, size: A.text.size } : null; });
    check("the dialog: real typing, 🔍 Find, ✔ Use it = a new text layer in the font found, with the words, about the ink's colour and size", first === "DejaVu Serif" && L && L.font === "DejaVu Serif" && L.str === "Grand Hotel Paris" && /^#(1[a-f0-9]|2[0-9a-f])/i.test(L.color) && L.size > 35 && L.size < 70, { first, L });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
