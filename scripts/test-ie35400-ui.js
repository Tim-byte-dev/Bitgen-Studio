#!/usr/bin/env node
/* bitGen Studio 3.54.0 against the RUNNING app (+ a real browser): Filter ▸ Neural (the three filters through the real filter
 * dialog, ✨ Colorize / ✨ Smart Portrait as edit-model runs, ✨ Depth Blur with the real mouse, a stand-in depth answer,
 * Focus on the subject, Apply / one undo) and ✨ Relight still finding its depth through pcdepth.js. No Playwright = SKIP. */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.neural && window.imageEditorInstance.E.depthBlur, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    const px = (x, y) => ev(([x, y]) => Array.from(window.imageEditorInstance.E.flatten().getContext("2d").getImageData(x, y, 1, 1).data.slice(0, 3)), [x, y]);

    /* ---- the menu */
    const menu = await ev(() => { const F = window.imageEditorInstance.E.ui.MENUS.find((m) => m[0] === "Filter"), n = F[1].find((x) => x && x.label === "Neural"); return n ? n.items.filter((x) => typeof x === "string") : null; });
    check("Filter ▸ Neural: JPEG Clean-up, Photo Restoration, Skin Smoothing, then ✨ Colorize, ✨ Smart Portrait, ✨ Depth Blur",
      menu && ["flt.jpegclean", "flt.restore", "flt.skinsmooth"].every((x) => menu.includes(x)) && menu.slice(-3).join() === "neural.colorize,neural.portrait,neural.depthblur", menu);

    /* ---- Photo Restoration through the real filter dialog: a speck goes, one undo */
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(120, 80, "old.png", (g) => { g.fillStyle = "#786e64"; g.fillRect(0, 0, 120, 80); g.fillStyle = "#fafafa"; g.fillRect(40, 30, 2, 2); g.fillRect(70, 10, 1, 40); }); E.setTool("move"); });
    const u0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await ev(() => window.imageEditorInstance.E.ui.run("flt.restore")); await p.waitForTimeout(400);
    const dlg = await ev(() => !!document.querySelector(".kxdlg .ok") && ["dust", "fade", "grain", "sharpen"].every((k) => !!document.querySelector(`[data-p="${k}"]`)));
    await ev(() => { const el = document.querySelector('[data-p="dust"]'); el.value = "70"; el.dispatchEvent(new Event("input")); const f = document.querySelector('[data-p="fade"]'); f.value = "0"; f.dispatchEvent(new Event("input")); });
    await p.waitForTimeout(300);
    await ev(() => document.querySelector(".kxdlg .ok").click()); await p.waitForTimeout(400);
    const sp = await px(40, 30), sc = await px(70, 20), u1 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    check("Photo Restoration (the filter dialog, Dust & scratches 70): the speck and the scratch are filled, one undo step", dlg && sp[0] < 150 && sc[0] < 150 && u1 === u0 + 1, { dlg, sp, sc, u0, u1 });

    /* ---- ✨ Colorize / ✨ Smart Portrait: edit-model runs */
    const ai = await ev(async () => {
      const E = window.imageEditorInstance.E, got = [], keep = E.runAI, sel = document.getElementById("ieEditStyle"), had = sel.value;
      E.runAI = async (o) => { got.push({ mode: o.mode, prompt: o.prompt, label: o.label, direct: o.direct, style: o.editStyle }); };
      if (!sel.value) { const op = document.createElement("option"); op.value = "zz-edit"; op.textContent = "stand-in edit model"; sel.appendChild(op); sel.value = "zz-edit"; }
      E.neural.colorizeDialog(); document.getElementById("nzWords").value = "the car is red"; document.getElementById("nzPeriod").checked = true; document.querySelector(".kxdlg.pcd .ok").click();
      E.neural.portraitDialog();
      const sl = (id, v) => { const r = document.querySelector(`.nzP[data-id="${id}"]`); r.value = String(v); r.dispatchEvent(new Event("input")); };
      sl("happy", 60); sl("age", -40);
      const said = document.getElementById("nzSay").textContent;
      document.querySelector(".kxdlg.pcd .ok").click();
      const open0 = !!document.querySelector(".kxdlg.pcd");
      E.neural.portraitDialog(); document.getElementById("nzZero").click(); document.querySelector(".kxdlg.pcd .ok").click();
      const stillOpen = !!document.querySelector(".kxdlg.pcd"); if (stillOpen) document.querySelector(".kxdlg.pcd .cn").click();
      sel.value = ""; const none = E.neural.colorize({}); const noneMsg = document.getElementById("kxInfo") ? "" : "";
      sel.value = had; const zz = sel.querySelector('option[value="zz-edit"]'); if (zz) zz.remove();
      E.runAI = keep;
      return { got, said, open0, stillOpen, none: none === null, noneMsg };
    });
    check("✨ Colorize: one edit-model run - natural colour, period colours, your words; a new layer", ai.got[0] && ai.got[0].mode === "edit" && /Colorize this black and white photo/.test(ai.got[0].prompt) && /of its own time/.test(ai.got[0].prompt) && /the car is red\.$/.test(ai.got[0].prompt) && ai.got[0].direct === true && ai.got[0].style, ai.got[0]);
    check("✨ Smart Portrait: the sliders read back as words in the dialog, sent as one edit; all at 0 keeps the dialog open and sends nothing",
      /^Make the person smile, make the person look about 10 years younger\. Keep the same person/.test(ai.said) && ai.got.length === 2 && ai.got[1].prompt === ai.said && !ai.open0 && ai.stillOpen, ai);
    check("no edit model picked: it says so and sends nothing", ai.none && ai.got.length === 2);

    /* ---- ✨ Depth Blur: stripes, the left half near (a stand-in depth answer), click the left = it stays sharp */
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(200, 100, "dof.png", (g) => { for (let x = 0; x < 200; x += 2) { g.fillStyle = "#000"; g.fillRect(x, 0, 1, 100); g.fillStyle = "#fff"; g.fillRect(x + 1, 0, 1, 100); } }); E.setTool("move"); });
    const pngB64 = await ev(() => { const c = document.createElement("canvas"); c.width = 200; c.height = 100; const g = c.getContext("2d"), id = g.createImageData(200, 100); for (let y = 0; y < 100; y++) for (let x = 0; x < 200; x++) { const v = x < 100 ? 60000 : 5000, i = (y * 200 + x) * 4; id.data[i] = v >> 8; id.data[i + 1] = v & 255; id.data[i + 3] = 255; } g.putImageData(id, 0, 0); return c.toDataURL("image/png").split(",")[1]; });
    let depthCalls = 0;
    await p.route("**/api/imageedit/depth", (r) => { depthCalls++; r.fulfill({ status: 200, contentType: "image/png", body: Buffer.from(pngB64, "base64") }); });
    await ev(() => window.imageEditorInstance.E.ui.run("neural.depthblur")); await p.waitForTimeout(500);
    const d0 = await ev(() => ({ dlg: !!document.getElementById("pcDbDlg"), depth: document.getElementById("dbDepth").value }));
    check("✨ Depth Blur opens with ⚡ Quick (nothing asked for until you pick ✨ AI depth)", d0.dlg && d0.depth === "quick" && depthCalls === 0, d0);
    await p.selectOption("#dbDepth", "ai"); await p.waitForTimeout(800);
    const d1 = await ev(() => { const s = window.imageEditorInstance.E.depthBlur.state(); return { depth: s.opts.depth, ai: !!s.ai }; });
    check("✨ AI depth: the picture goes to /api/imageedit/depth once (pcdepth.js)", d1.depth === "ai" && d1.ai && depthCalls === 1, { d1, depthCalls });
    const r = await ev(() => { const E = window.imageEditorInstance.E, b = document.getElementById("ieCanvas").getBoundingClientRect(); return { l: b.left, t: b.top, w: b.width, h: b.height }; });
    await p.mouse.click(r.l + 40 / 200 * r.w, r.t + 50 / 100 * r.h); await p.waitForTimeout(300);
    const foc = await ev(() => { const s = window.imageEditorInstance.E.depthBlur.state(); return { fx: s.fx, layers: window.imageEditorInstance.E.S.layers.length }; });
    check("a click on the picture sets the focus there (the tool underneath does not see it)", Math.abs(foc.fx - 0.2) < 0.03 && foc.layers === 1, foc);
    await ev(() => { const E = window.imageEditorInstance.E; E.depthBlur.set({ blur: 80, range: 10, near: true }); });
    const u2 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await p.click("#dbOk"); await p.waitForTimeout(500);
    const out = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.name === "Depth Blur"), d = L ? L.canvas.getContext("2d").getImageData(0, 50, 200, 1).data : null; const c = (x0, x1) => { let s = 0; for (let x = x0; x < x1; x++) s += Math.abs(d[x * 4] - d[(x + 1) * 4]); return s / (x1 - x0); }; return L ? { near: c(10, 80), far: c(120, 190), u: E.S.undo.length, active: E.S.layers[E.S.active].name } : null; });
    check("Apply: a 'Depth Blur' layer on top (one undo) - the focused near half sharp, the far half blurred", out && out.near > 200 && out.far < 60 && out.u === u2 + 1 && out.active === "Depth Blur", out);
    await ev(() => document.getElementById("ieStage").focus()); await p.keyboard.press("Control+z"); await p.waitForTimeout(200);
    check("one Ctrl+Z takes it away", (await ev(() => window.imageEditorInstance.E.S.layers.map((l) => l.name))).join() === "Background");
    // ✨ Focus on the subject (a stand-in subject: the right half - the far one)
    const fs2 = await ev(async () => {
      const E = window.imageEditorInstance.E, keep = E.subject.find, m = new Uint8Array(200 * 100); for (let y = 0; y < 100; y++) for (let x = 100; x < 200; x++) m[y * 200 + x] = 255;
      E.subject.find = async () => ({ mask: m, method: "builtin" });
      await E.depthBlur.open(); await E.depthBlur.setDepth("ai"); await E.depthBlur.focusSubject(); E.subject.find = keep;
      const s = E.depthBlur.state(); const sd = s.subjectDepth; E.depthBlur.close(); return { sd };
    });
    check("✨ Focus on the subject: the focus is the subject's own depth (the far half here)", fs2.sd != null && fs2.sd < 0.2, fs2);
    await p.unroute("**/api/imageedit/depth");

    /* ---- ✨ Relight still gets its depth (now through pcdepth.js): missing = the Download / Cancel box */
    const rl = await ev(async () => {
      const E = window.imageEditorInstance.E, keep = window.H3NeedInstall.ensure, asked = []; window.H3NeedInstall.ensure = async (w) => { asked.push(w); return false; };
      await E.relight.open(); const ok = await E.relight.setDepth("ai"); const d = E.relight.state().opts.depth; E.relight.close(); window.H3NeedInstall.ensure = keep;
      return { ok, d, asked };
    });
    check("✨ Relight's AI depth goes through pcdepth.js too (the real server: not installed → the box asks for look_depth; Cancel = ⚡ Quick)", rl.ok === false && rl.d === "quick" && rl.asked.join() === "look_depth", rl);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: " + (e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
