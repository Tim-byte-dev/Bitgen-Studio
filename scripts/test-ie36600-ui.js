#!/usr/bin/env node
/* bitGen Studio 3.66.0 against the RUNNING app (+ a real browser): VARIABLE FONTS - a variable font (made by
 * scripts/make_varfont.py: "Bitgen Var Test", wght 100-900, wdth 50-200, BLOB 0-100, five named instances) added to
 * the studio's fonts, GET /api/fonts marking it variable, GET /api/fonts/axes reading its fvar, the font lists saying
 * "(variable)", and in the image editor: a text in it, Character ▸ Variable's sliders - Width 50 halves the letters
 * (any value, not the nine keywords), Weight 350 lands between 300 and 400, the font's own BLOB axis changes the ink and
 * not the width, a slider drag = ONE undo step, a named instance, the OpenType engine (fontkit) at the same axes, and a
 * plain font showing no Variable rows. Needs fontTools (python) for the test font - FAILS (says why) without it. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const { execSync, execFileSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const FAM = "Bitgen Var Test";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bgvf-")), ttf = path.join(tmp, "BitgenVarTest.ttf");
  try { execFileSync("python3", [path.join(__dirname, "make_varfont.py"), ttf], { stdio: "pipe" }); }
  catch (e) { check("the test font is made (scripts/make_varfont.py needs fontTools: pip install fonttools)", false, String(e.stderr || e.message).slice(0, 400)); console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(1); }
  let installed = null;
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    /* ---- the server: install, list, axes */
    const ins = await (await fetch(URL_ + "api/fonts/install?name=BitgenVarTest-" + process.pid + ".ttf", { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: fs.readFileSync(ttf) })).json();
    installed = ins.file;
    check("POST /api/fonts/install takes the variable font (family " + FAM + ")", ins.ok && ins.family === FAM, ins);
    const list = await (await fetch(URL_ + "api/fonts")).json();
    check("GET /api/fonts lists it among the families AND as variable (and a plain font is not)", list.families.includes(FAM) && list.variable.includes(FAM) && !list.variable.includes("DejaVu Sans"), { variable: list.variable });
    const ax = await (await fetch(URL_ + "api/fonts/axes?family=" + encodeURIComponent(FAM))).json();
    check("GET /api/fonts/axes: wght 100-400-900, wdth 50-100-200, BLOB 0-0-100 with their names, 5 named instances (Wide Bold = wght 700 wdth 200)",
      ax.variable && ax.axes.map((a) => `${a.tag}:${a.name}:${a.min}-${a.def}-${a.max}`).join(",") === "wght:Weight:100-400-900,wdth:Width:50-100-200,BLOB:Blob:0-0-100"
      && ax.instances.length === 5 && JSON.stringify(ax.instances[4]) === JSON.stringify({ name: "Wide Bold", coords: { wght: 700, wdth: 200, BLOB: 0 } }), ax);
    const plain = await (await fetch(URL_ + "api/fonts/axes?family=DejaVu%20Sans")).json();
    check("...a plain font: variable false, no axes", plain.variable === false && plain.axes.length === 0, plain);

    /* ---- the editor */
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.vfont, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(900, 300, "variable.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 900, 300); }); });
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S, D = E.D; if (!S.w) return;
      const L = E.makeLayer("Var", S.w, S.h, "text"); L.text = Object.assign({}, D.TEXT_DEFAULT, { str: "HHHH", font: "Bitgen Var Test", x: 20, y: 40, size: 80, color: "#000000", weight: 400 }); D.rasterize(L); E.addLayer(L, "text", false); E.ui.showTab("pcChar"); });
    const hasDoc = await ev(() => !!window.imageEditorInstance.E.S.w);
    check("a document to work in", hasDoc);
    // the face comes in (the axes fetched, the file loaded under its alias, the text drawn again)
    let ready = ""; for (let i = 0; i < 80 && ready !== "ready"; i++) { await p.waitForTimeout(100); ready = await ev(() => window.PCVFont.state(window.imageEditorInstance.E.layer().text)); }
    await p.waitForTimeout(300);
    const m = () => ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), S = E.S, d = L.canvas.getContext("2d").getImageData(0, 0, S.w, S.h).data;
      let ink = 0, x0 = 1e9, x1 = -1; for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) { const a = d[(y * S.w + x) * 4 + 3]; if (a > 100) { ink++; if (x < x0) x0 = x; if (x > x1) x1 = x; } }
      return { ink, w: x1 - x0 + 1, box: Math.round(E.D.textBox(L.text, L.canvas.getContext("2d")).w), font: E.D.fontCss(L.text), undo: S.undo.length, weight: L.text.weight, axes: L.text.axes || null }; });
    const m0 = await m();
    check("the text's face is ready - drawn with its own alias (\"bgvf-…\") face", ready === "ready" && /"bgvf-[0-9a-f]{8}"/.test(m0.font), { ready, m0 });
    // the glyph: 40 + 500 + 40 units -> 580 / 1000 em; 4 letters at 80px = 185.6 px of advance, the ink 4 x 500 + 3 x 80 gaps
    check("...the letters drawn at the font's default (box ≈ 4 × 0.58 em × 80 px)", Math.abs(m0.box - 185.6) < 4, m0);
    const panel = await ev(() => ({ sl: [...document.querySelectorAll("#pcChar [data-vax]")].map((r) => r.dataset.vax + ":" + r.min + "-" + r.max + "=" + r.value), inst: [...document.querySelectorAll("#pcyVInst option")].map((o) => o.textContent),
      txt: /\bVariable\b/.test(document.querySelector("#pcChar .pcty").innerText) ? "Variable" : "", opt: [...document.querySelectorAll("#pcyFont option")].filter((o) => o.value === "Bitgen Var Test").map((o) => o.textContent).join("|"), val: document.getElementById("pcyFont").value }));
    check("Character ▸ Variable: a slider per axis (Weight, Width, Blob) at the text's values, the five named instances",
      panel.sl.join(",") === "wght:100-900=400,wdth:50-200=100,BLOB:0-100=0" && panel.inst.slice(1).join(",") === "Light,Regular,Bold,Condensed,Wide Bold" && /Variable/.test(panel.txt), panel);
    check("the font list says the family is variable: one \"Bitgen Var Test (variable)\" row, still picked by its family name", panel.opt === "Bitgen Var Test (variable)" && panel.val === "Bitgen Var Test", panel);
    check("this browser applies the variationSettings descriptor (the probe: the font's own axes can be set)", await ev(() => window.PCVFont.vsOK() === true));

    /* a slider drag: several inputs, one change -> one undo step */
    const slide = (tag, vals) => ev(([tag, vals]) => { const r = document.querySelector(`#pcChar [data-vax="${tag}"]`); for (const v of vals) { r.value = String(v); r.dispatchEvent(new Event("input")); } r.dispatchEvent(new Event("change")); }, [tag, vals]);
    const settle = async (want) => { for (let i = 0; i < 60; i++) { await p.waitForTimeout(80); const st = await ev(() => window.PCVFont.state(window.imageEditorInstance.E.layer().text)); if (st === "ready") break; } await p.waitForTimeout(250); return m(); };
    await slide("wdth", [90, 75, 60, 50]);
    const mW = await settle();
    check("Width dragged to 50: the letters half as wide (box ≈ 4 × 0.33 em × 80 px = 105.6), one undo step for the whole drag",
      Math.abs(mW.box - 105.6) < 4 && mW.undo === m0.undo + 1 && mW.axes && mW.axes.wdth === 50, { m0: m0.box, mW });
    await slide("wdth", [137]);
    const m137 = await settle();
    check("...Width 137 (no CSS keyword is 137%): box ≈ 4 × (0.08 + 0.5 × 1.74 × ...) - between the keywords' widths", Math.abs(m137.box - 80 * 4 * (80 + (500 + (137 - 100) / 100 * 500)) / 1000) < 4, m137);
    await ev(() => window.imageEditorInstance.E.undo()); await p.waitForTimeout(150);
    await ev(() => window.imageEditorInstance.E.undo()); await p.waitForTimeout(150);
    const mU = await settle();
    check("two undos: the default width back, no axes kept on the text", Math.abs(mU.box - m0.box) < 2 && !mU.axes && mU.undo === m0.undo, mU);
    await ev(() => window.imageEditorInstance.E.ui.character());
    await slide("wght", [300]); const m300 = await settle();
    await slide("wght", [350]); const m350 = await settle();
    await slide("wght", [400]); const m400 = await settle();
    await slide("wght", [900]); const m900 = await settle();
    check("Weight 300 < 350 < 400 < 900 in ink (350 is no named weight - the axis is continuous), the width unchanged, t.weight = the value",
      m300.ink < m350.ink && m350.ink < m400.ink && m400.ink < m900.ink && Math.abs(m900.box - m0.box) < 2 && m350.weight === 350 && m900.weight === 900, { m300: m300.ink, m350: m350.ink, m400: m400.ink, m900: m900.ink, w: m900.box });
    await slide("wght", [400]); await settle();
    await slide("BLOB", [100]); const mB = await settle();
    check("the font's own axis (BLOB 100): more ink (the counter shrinks), the same width - set through variationSettings", mB.ink > m400.ink + 200 && Math.abs(mB.box - m0.box) < 2 && mB.axes && mB.axes.BLOB === 100, { m400: m400.ink, mB });
    await ev(() => { const s = document.getElementById("pcyVInst"); const k = [...s.options].findIndex((o) => o.textContent === "Wide Bold"); s.selectedIndex = k; s.dispatchEvent(new Event("change")); });
    const mI = await settle();
    const sel = await ev(() => { const s = document.getElementById("pcyVInst"); return s.options[s.selectedIndex].textContent; });
    check("instance Wide Bold: weight 700, width 200 (box ≈ 4 × 1.08 em × 80 px = 345.6), BLOB back to its default, the list shows it",
      mI.weight === 700 && mI.axes && mI.axes.wdth === 200 && !("BLOB" in mI.axes) && Math.abs(mI.box - 345.6) < 5 && sel === "Wide Bold", { mI, sel });
    await ev(() => document.getElementById("pcyVReset").click());
    const mR = await settle();
    check("⟲: every axis back to the default (weight 400, no axes)", mR.weight === 400 && !mR.axes && Math.abs(mR.box - m0.box) < 2, mR);

    /* the OpenType engine (fontkit) draws the same variation */
    await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(); E.setLayer(L, "test", (x) => { x.text.axes = { wdth: 50 }; x.text.ot = { frac: true }; }); });
    let ot = ""; for (let i = 0; i < 60 && ot !== "ready"; i++) { await p.waitForTimeout(100); ot = await ev(() => window.PCOType.stateOf(window.imageEditorInstance.E.layer().text)); }
    await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(); E.D.rasterize(L); E.renderSoon(); }); await p.waitForTimeout(250);
    const mO = await m(), vAx = await ev(() => { const F = window.PCOType.fontFor(window.imageEditorInstance.E.layer().text); return F && F.variationAxes ? Object.keys(F.variationAxes).join(",") : null; });
    check("OpenType features on (fontkit draws the glyphs): the same Width 50 - the font at the text's axes (getVariation)", ot === "ready" && vAx === "wght,wdth,BLOB" && Math.abs(mO.w - mW.w) < 4, { ot, vAx, mO, mW: mW.w });

    /* a plain font: no Variable rows */
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S, D = E.D; const L = E.makeLayer("Plain", S.w, S.h, "text"); L.text = Object.assign({}, D.TEXT_DEFAULT, { str: "plain", font: "DejaVu Sans", x: 20, y: 160, size: 40 }); D.rasterize(L); E.addLayer(L, "text", false); E.ui.character(); });
    await p.waitForTimeout(600); await ev(() => window.imageEditorInstance.E.ui.character());
    const pl = await ev(() => ({ n: document.querySelectorAll("#pcChar [data-vax]").length, font: window.imageEditorInstance.E.D.fontCss(window.imageEditorInstance.E.layer().text) }));
    check("a plain font (DejaVu Sans): no Variable rows, its own family in the font string", pl.n === 0 && !/bgvf-/.test(pl.font), pl);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally {
    await b.close();
    try { if (installed && /BitgenVarTest-/.test(installed)) fs.unlinkSync(installed); } catch { /* fine */ }
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* fine */ }
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
