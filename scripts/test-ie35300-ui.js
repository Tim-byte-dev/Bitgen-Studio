#!/usr/bin/env node
/* bitGen Studio 3.53.0 against the RUNNING app (+ a real browser): ✨ Restyle (the dialog → a Refine at the Intensity),
 * ✨ Recompose (the canvas grown to the shape, the new room as the outpaint's mask, one undo for the canvas), ✨ Select
 * People & Details (a stand-in segmenter: the parts → the selection, each part a channel) and where they sit in the menus.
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.people, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    const pic = () => ev(() => { const E = window.imageEditorInstance.E; E.openDoc(200, 100, "pic.png", (g) => { g.fillStyle = "#3070c0"; g.fillRect(0, 0, 200, 100); g.fillStyle = "#e0a040"; g.fillRect(80, 20, 40, 60); }); E.setTool("move"); });
    await pic();

    /* ---- the menus */
    const menus = await ev(() => { const M = window.imageEditorInstance.E.ui.MENUS, flat = (n) => JSON.stringify((M.find((m) => m[0] === n) || [0, []])[1]); return { img: flat("Image"), sel: flat("Select"), layer: flat("Layer") }; });
    const order = (s, ids) => ids.every((id, i) => i === 0 || s.indexOf('"' + ids[i - 1] + '"') < s.indexOf('"' + id + '"')) && ids.every((id) => s.includes('"' + id + '"'));
    check("Image ▸ ⏫ Upscale, ✨ Relight, ✨ Restyle, ✨ Recompose in a row; Select ▸ Subject, Subject Settings, ✨ People & Details; Layer ▸ Remove Background, ✨ Harmonize, ✨ Light on the Subject",
      order(menus.img, ["image.upscale", "image.relight", "image.restyle", "image.recompose"]) && order(menus.sel, ["sel.subjectauto", "sel.subjectset", "sel.people"]) && order(menus.layer, ["layer.removebg", "layer.harmonize", "layer.lightsubject"]), menus);

    /* ---- ✨ Restyle: the dialog → runAI refine at the Intensity */
    const spy = () => ev(() => { const E = window.imageEditorInstance.E; window.__ai = []; window.__aiKeep = E.runAI; E.runAI = async (o) => { window.__ai.push({ mode: o.mode, strength: o.strength, prompt: o.prompt, fillKind: o.fillKind, n: o.mask ? o.mask.length : 0, top: o.mask ? o.mask[5 * E.S.w + 100] : null, mid: o.mask ? o.mask[Math.round(E.S.h / 2) * E.S.w + 100] : null, label: o.label, direct: o.direct }); }; });
    const unspy = () => ev(() => { window.imageEditorInstance.E.runAI = window.__aiKeep; return window.__ai; });
    await spy();
    await ev(() => window.imageEditorInstance.E.ui.run("image.restyle")); await p.waitForTimeout(300);
    await p.selectOption("#rsLook", "pencil");
    await p.fill("#rsWords", "on blue paper");
    await ev(() => { const r = document.getElementById("rsInt"); r.value = "85"; r.dispatchEvent(new Event("input")); });
    const iv = await ev(() => document.getElementById("rsIntV").textContent);
    await ev(() => { document.getElementById("rsKeep").checked = true; });
    await p.click(".kxdlg.pcd .ok"); await p.waitForTimeout(300);
    let got = await unspy();
    check("✨ Restyle: Pencil sketch + your words at 85 % with Keep the composition = a Refine at 70 %, the look then your words, a new layer",
      iv === "85 %" && got.length === 1 && got[0].mode === "refine" && got[0].strength === 70 && /^the same picture as a graphite pencil sketch.*on blue paper, the same subjects/.test(got[0].prompt) && got[0].direct === true && /Pencil sketch 70 %/.test(got[0].label), { iv, got });

    /* ---- ✨ Recompose 1:1: the canvas grows, the picture kept in the middle, the new room = the mask */
    await spy();
    const u0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await ev(() => window.imageEditorInstance.E.ui.run("image.recompose")); await p.waitForTimeout(300);
    await p.selectOption("#rcR", "1:1");
    const sz = await ev(() => document.getElementById("rcSz").textContent);
    await p.click(".kxdlg.pcd .ok"); await p.waitForTimeout(400);
    got = await unspy();
    const doc1 = await ev(() => { const E = window.imageEditorInstance.E, d = E.flatten().getContext("2d"); return { w: E.S.w, h: E.S.h, u: E.S.undo.length, mid: Array.from(d.getImageData(100, 100, 1, 1).data), orange: Array.from(d.getImageData(100, 90, 1, 1).data) }; });
    check("✨ Recompose 1:1: 200×100 → 200×200 (shown in the dialog), the picture in the middle, one undo step for the canvas", sz === "200×100 → 200×200" && doc1.w === 200 && doc1.h === 200 && doc1.u === u0 + 1 && doc1.orange[0] > 200, { sz, doc1 });
    check("…then the new room (top and bottom strips) is outpainted: runAI generate / expand with that room as the mask, a new layer",
      got.length === 1 && got[0].mode === "generate" && got[0].fillKind === "expand" && got[0].n === 200 * 200 && got[0].top === 255 && got[0].mid === 0 && got[0].direct === true, got);
    await ev(() => document.getElementById("ieStage").focus());
    await p.keyboard.press("Control+z"); await p.waitForTimeout(250);
    check("one Ctrl+Z puts the canvas back to 200×100", await ev(() => window.imageEditorInstance.E.S.h) === 100);
    const same = await ev(() => window.imageEditorInstance.E.recompose.run({ ratio: "2:1" }));
    check("a picture already that shape is left alone", same && same.same === true);
    const leave = await ev(() => { const E = window.imageEditorInstance.E, keep = E.runAI; let called = 0; E.runAI = async () => { called++; }; const r = E.recompose.run({ ratio: "9:16", ax: 0.5, ay: 1, fill: false }); E.runAI = keep; return { r, called, w: E.S.w, h: E.S.h }; });
    check("New room ▸ Leave it as it is: only the canvas (200×356, anchored at the bottom), nothing painted", leave.called === 0 && leave.w === 200 && leave.h === 356, leave);

    /* ---- ✨ People & Details with a stand-in segmenter */
    await pic();
    const pd = await ev(async () => {
      const E = window.imageEditorInstance.E, keep = E.segRequest, asked = [];
      const maskUrl = (x0, x1) => { const c = document.createElement("canvas"); c.width = 200; c.height = 100; const g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, 200, 100); if (x1 > x0) { g.fillStyle = "#fff"; g.fillRect(x0, 10, x1 - x0, 30); } return c.toDataURL(); };
      E.segRequest = async (op, f) => { asked.push(op + ":" + f.prompt); return { masks: f.prompt === "hair" ? [{ url: maskUrl(10, 40) }] : f.prompt === "face" ? [{ url: maskUrl(60, 90) }] : [] }; };
      const ch0 = E.S.channels.length;
      E.people.dialog();
      document.querySelectorAll(".ppPart").forEach((x) => { x.checked = ["hair", "face", "shoes"].includes(x.value); });
      document.getElementById("ppCh").checked = true;
      document.querySelector(".kxdlg.pcd .ok").click();
      for (let i = 0; i < 40 && E.S.channels.length === ch0; i++) await new Promise((ok) => setTimeout(ok, 100));
      E.segRequest = keep;
      const s = E.S.sel;
      return { asked, hair: s[20 * 200 + 20], face: s[20 * 200 + 75], gap: s[20 * 200 + 50], chans: E.S.channels.slice(ch0).map((c) => c.name + ":" + c.data[20 * 200 + 20] + "/" + c.data[20 * 200 + 75]) };
    });
    check("✨ People & Details (Hair + Face + Shoes, channels on): each part asked for by its words, the found parts together are the selection",
      pd.asked.join() === "text:face,text:hair,text:shoe . boot" && pd.hair === 255 && pd.face === 255 && pd.gap === 0, pd);
    check("…each part FOUND saved as its own channel ('Face', 'Hair'); Shoes was not found, so no channel for it", pd.chans.join() === "Face:0/255,Hair:255/0", pd.chans);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: " + (e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
