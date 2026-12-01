#!/usr/bin/env node
/* bitGen Studio 3.46.0 against the RUNNING app (+ a real browser): the image editor's type set - Find and Replace Text
 * (across text layers, one undo), Glyphs (a real click puts the character at the caret, the typing box stays open),
 * copy / paste character style, placeholder text, spell check in the typing box. IMAGE-EDITOR-GAP Round 1 item 3.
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
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.typeset, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await p.evaluate(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => window.imageEditorInstance.E.docs.setTabs(true));
    await ev(() => {
      const E = window.imageEditorInstance.E, D = window.PCDoc;
      E.openDoc(400, 200, "type.png", (g) => { g.fillStyle = "#fff"; g.fillRect(0, 0, 400, 200); });
      const mk = (str, y, more) => { const L = E.makeLayer("T" + y, 400, 200, "text"); L.text = Object.assign({}, D.TEXT_DEFAULT, { str, size: 24, x: 10, y }, more || {}); D.rasterize(L); E.addLayer(L, "text"); return L; };
      mk("The cat sat on the mat", 10, { font: "Georgia", color: "#cc0000", weight: 700 });
      mk("Concatenate the cat", 80);
    });

    // ---- Find and Replace
    await ev(() => window.imageEditorInstance.E.ui.run("edit.findtext"));
    await p.waitForSelector("#pcFindDlg #pcfQ");
    await p.fill("#pcfQ", "cat"); await p.fill("#pcfR", "dog"); await p.check("#pcfWhole");
    const steps0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await p.click("#pcfNext"); await p.waitForTimeout(250);
    const f1 = await ev(() => { const ed = window.imageEditorInstance.E.textEditing(); return ed ? { str: ed.ta.value, s: ed.ta.selectionStart, e: ed.ta.selectionEnd, focus: document.activeElement === ed.ta } : null; });
    check("Find Next: the text opened with the whole-word match picked", f1 && f1.str.slice(f1.s, f1.e).toLowerCase() === "cat" && f1.s === (f1.str.startsWith("The") ? 4 : 16), f1);
    await p.click("#pcfAllBtn"); await p.waitForTimeout(300);
    const r = await ev(() => { const E = window.imageEditorInstance.E; return { a: E.S.layers.filter((l) => l.type === "text").map((l) => l.text.str), steps: E.S.undo.length }; });
    check("Replace All (whole word): every 'cat' in both layers, not inside Concatenate", r.a.join("|") === "The dog sat on the mat|Concatenate the dog", r);
    check("Replace All is one History step", r.steps === steps0 + 1, { was: steps0, now: r.steps });
    await ev(() => { document.getElementById("pcFindDlg").remove(); window.imageEditorInstance.E.undo(); });
    const u = await ev(() => window.imageEditorInstance.E.S.layers.filter((l) => l.type === "text").map((l) => l.text.str).join("|"));
    check("one undo puts both back", u === "The cat sat on the mat|Concatenate the cat", u);

    // ---- Glyphs while typing
    await ev(() => { const E = window.imageEditorInstance.E, i = E.S.layers.findIndex((l) => l.type === "text" && /^Concat/.test(l.text.str)); E.setActive(i); E.editText(E.S.layers[i]); });
    await p.waitForTimeout(100);
    await ev(() => { const ed = window.imageEditorInstance.E.textEditing(); ed.ta.focus(); ed.ta.setSelectionRange(11, 11); });
    await ev(() => window.imageEditorInstance.E.ui.run("type.glyphs"));
    await p.waitForSelector("#pcGlyphs #pcgGrid button");
    await p.selectOption("#pcgSet", "Arrows");
    await p.waitForTimeout(150);
    await ev(() => { const ed = window.imageEditorInstance.E.textEditing(); ed.ta.focus(); ed.ta.setSelectionRange(11, 11); });
    await p.click('#pcGlyphs button[data-ch="→"]'); await p.waitForTimeout(250);
    const g = await ev(() => { const E = window.imageEditorInstance.E, ed = E.textEditing(); return { open: !!ed, val: ed && ed.ta.value, focus: ed && document.activeElement === ed.ta, layer: E.S.layers[E.S.active].text.str }; });
    check("Glyphs: a real click on → puts it at the caret; the typing box stays open with the focus; the layer has it", g.open && g.val === "Concatenate→ the cat" && g.focus && g.layer === g.val, g);
    const rec = await ev(() => { document.querySelector("#pcgSet").value = "Recent"; document.querySelector("#pcgSet").dispatchEvent(new Event("change")); return [...document.querySelectorAll("#pcgGrid [data-ch]")].map((x) => x.dataset.ch).slice(0, 1).join(""); });
    check("the Recent set has it first", rec === "→", rec);
    await ev(() => { document.getElementById("pcGlyphs").remove(); window.imageEditorInstance.E.endText(); });

    // ---- spell check
    const sp = await ev(() => { const E = window.imageEditorInstance.E, i = E.S.layers.findIndex((l) => l.type === "text"); E.setActive(i); E.editText(E.S.layers[i]); const on = E.textEditing().ta.spellcheck; E.typeset.toggleSpell(false); const off = E.textEditing().ta.spellcheck; E.typeset.toggleSpell(true); E.endText(); return { on, off, cmd: !!E.ui.CMD.get("type.spell") }; });
    check("the typing box checks spelling (on by default); Type: Check Spelling as You Type turns it off / on", sp.on === true && sp.off === false && sp.cmd, sp);

    // ---- character style
    const cs = await ev(() => {
      const E = window.imageEditorInstance.E, T = E.S.layers.filter((l) => l.type === "text");
      E.setActive(E.S.layers.indexOf(T[0])); E.ui.run("type.copystyle");
      E.setActive(E.S.layers.indexOf(T[1])); E.ui.run("type.pastestyle");
      const t = T[1].text; return { font: t.font, color: t.color, weight: t.weight, size: t.size, x: t.x, y: t.y, str: t.str };
    });
    check("Copy / Paste Character Style: font, colour, weight onto the other layer; its words and place stay", cs.font === "Georgia" && cs.color === "#cc0000" && cs.weight === 700 && cs.y === 80 && /^Concatenate/.test(cs.str), cs);

    // ---- placeholder text
    const lo = await ev(() => { const E = window.imageEditorInstance.E, n = E.S.layers.length; E.ui.run("type.lorem"); const L = E.S.layers[E.S.active]; return { n: E.S.layers.length - n, type: L.type, lorem: /^Lorem ipsum/.test(L.text && L.text.str), box: !!(L.text && L.text.box) }; });
    check("Paste Placeholder Text (not typing): a new paragraph text layer of Lorem ipsum", lo.n === 1 && lo.type === "text" && lo.lorem && lo.box, lo);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: " + (e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
