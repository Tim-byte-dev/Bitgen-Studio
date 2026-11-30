#!/usr/bin/env node
/* bitGen Studio 3.56.0 against the RUNNING app (+ a real browser): colour management - a PNG carrying an Adobe RGB profile
 * opened through File ▸ Open (kept / converted / asked), shown as sRGB on screen, Convert to Profile + one undo, Assign,
 * the profile embedded on export (PNG + JPEG), the ✨ AI's sRGB, the badge, Color Settings. No Playwright = SKIP. */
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
const near = (a, b, t) => a && a.every((v, i) => Math.abs(v - b[i]) <= t);
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.icc, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    // a 40 x 20 PNG whose NUMBERS are Adobe RGB's red (219, 0, 0) on the left and grey on the right, with an Adobe RGB profile in it
    const b64 = await ev(async () => {
      const c = document.createElement("canvas"); c.width = 40; c.height = 20; const g = c.getContext("2d"); g.fillStyle = "rgb(219,0,0)"; g.fillRect(0, 0, 20, 20); g.fillStyle = "rgb(128,128,128)"; g.fillRect(20, 0, 20, 20);
      const png = new Uint8Array(await (await new Promise((ok) => c.toBlob(ok, "image/png"))).arrayBuffer());
      const I = window.PCIcc, out = await I.pngWithICC(png, I.writeICC(I.spaceOf("clay")), "ClayRGB (1998 wide gamut)", window.imageEditorInstance.E.icc.deflate);
      let s = ""; for (const x of out) s += String.fromCharCode(x); return btoa(s);
    });
    const file = { name: "adobe.png", mimeType: "image/png", buffer: Buffer.from(b64, "base64") };
    const setS = (o) => ev((o) => localStorage.setItem("h3.ie.color.settings", JSON.stringify(o)), o);
    const state = () => ev(() => { const E = window.imageEditorInstance.E, f = E.flatten().getContext("2d"), v = document.getElementById("ieCanvas").getContext("2d");
      return { w: E.S.w, prof: E.S.profile ? E.S.profile.name : null, num: Array.from(f.getImageData(5, 5, 1, 1).data.slice(0, 3)), screen: Array.from(v.getImageData(5, 5, 1, 1).data.slice(0, 3)), badge: (document.getElementById("pcProfile") || {}).textContent || "" }; });

    /* ---- Keep its profile */
    await setS({ working: "srgb", onOpen: "keep", embed: true });
    await p.setInputFiles("#ieFile", file); await p.waitForTimeout(900);
    const k = await state();
    check("File ▸ Open, Keep its profile: the document is Adobe RGB (1998), its numbers as in the file (219, 0, 0)", k.w === 40 && k.prof === "ClayRGB (1998 wide gamut)" && near(k.num, [219, 0, 0], 1), k);
    check("…shown on screen converted to sRGB (≈ 255, 0, 0), the badge names the profile", near(k.screen, [255, 0, 0], 3) && /ClayRGB/.test(k.badge), k);
    const ai = await ev(() => { const E = window.imageEditorInstance.E, c = E.aiIn(E.flatten()); return Array.from(c.getContext("2d").getImageData(5, 5, 1, 1).data.slice(0, 3)); });
    check("the ✨ AI is handed sRGB (≈ 255, 0, 0)", near(ai, [255, 0, 0], 3), ai);
    /* ---- the profile embedded on export */
    const ex = await ev(async () => {
      const E = window.imageEditorInstance.E, I = window.PCIcc, f = E.flatten();
      const png = await E.fileInfoBlob(await new Promise((ok) => f.toBlob(ok, "image/png")), "image/png"), jpg = await E.fileInfoBlob(await new Promise((ok) => f.toBlob(ok, "image/jpeg", 0.9)), "image/jpeg");
      const a = await I.extractICC(new Uint8Array(await png.arrayBuffer()), E.icc.inflate), j = await I.extractICC(new Uint8Array(await jpg.arrayBuffer()), null);
      return { png: a && I.parseICC(a).name, jpg: j && I.parseICC(j).name };
    });
    check("export: the PNG and the JPEG carry the document's profile (☐ Embed on)", ex.png === "ClayRGB (1998 wide gamut)" && ex.jpg === "ClayRGB (1998 wide gamut)", ex);
    /* ---- Convert to Profile ▸ sRGB, one undo */
    const u0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await ev(() => window.imageEditorInstance.E.ui.run("edit.convertprofile")); await p.waitForTimeout(200);
    await p.selectOption("#icC", "srgb"); await p.click(".kxdlg.pcd .ok"); await p.waitForTimeout(400);
    const c1 = await state();
    check("Convert to Profile ▸ sRGB: it looks the same, the numbers are sRGB's now (≈ 255, 0, 0); the badge goes", c1.prof === null && near(c1.num, [255, 0, 0], 3) && near(c1.screen, [255, 0, 0], 3) && c1.badge === "", c1);
    await ev(() => document.getElementById("ieStage").focus()); await p.keyboard.press("Control+z"); await p.waitForTimeout(300);
    const c2 = await state();
    check("one Ctrl+Z: back to Adobe RGB, numbers (219, 0, 0)", c2.prof === "ClayRGB (1998 wide gamut)" && near(c2.num, [219, 0, 0], 1) && (await ev(() => window.imageEditorInstance.E.S.undo.length)) === u0, c2);
    /* ---- Convert it to the working space on open */
    await setS({ working: "srgb", onOpen: "convert", embed: true });
    await p.setInputFiles("#ieFile", file); await p.waitForTimeout(900);
    const cv = await state();
    check("Convert it to the working space (sRGB) on open: an sRGB document, numbers ≈ (255, 0, 0)", cv.prof === null && near(cv.num, [255, 0, 0], 3), cv);
    /* ---- Ask each time */
    await setS({ working: "srgb", onOpen: "ask", embed: true });
    await p.setInputFiles("#ieFile", file); await p.waitForTimeout(600);
    const asked = await ev(() => { const d = document.querySelector(".kxdlg.pcd"); return d ? d.textContent : ""; });
    await ev(() => { document.querySelector('input[name="icOp"][value="keep"]').checked = true; document.querySelector(".kxdlg.pcd .ok").click(); }); await p.waitForTimeout(800);
    const ak = await state();
    check("Ask each time: a box names the file's profile and the working space; Keep its profile → an Adobe RGB document", /ClayRGB \(1998 wide gamut\)/.test(asked) && /working space is sRGB/.test(asked) && ak.prof === "ClayRGB (1998 wide gamut)", { asked: asked.slice(0, 200), ak });
    /* ---- Assign (numbers stay, the look changes) */
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(20, 10, "plain.png", (g) => { g.fillStyle = "rgb(0,200,0)"; g.fillRect(0, 0, 20, 10); }); });
    await ev(() => window.imageEditorInstance.E.ui.run("edit.assignprofile")); await p.waitForTimeout(200);
    await p.selectOption("#icA", "prophoto"); await p.click(".kxdlg.pcd .ok"); await p.waitForTimeout(400);
    const as = await state();
    check("Assign Profile ▸ ProPhoto RGB: the numbers stay (0, 200, 0), the screen shows them as ProPhoto means them (a different green)", as.prof === "ProPhoto RGB" && near(as.num, [0, 200, 0], 0) && !near(as.screen, [0, 200, 0], 10), as);
    /* ---- an untagged picture opens as before */
    await setS({ working: "srgb", onOpen: "convert", embed: true });
    const plainB64 = await ev(async () => { const c = document.createElement("canvas"); c.width = 10; c.height = 10; const g = c.getContext("2d"); g.fillStyle = "rgb(10,120,200)"; g.fillRect(0, 0, 10, 10); const u = new Uint8Array(await (await new Promise((ok) => c.toBlob(ok, "image/png"))).arrayBuffer()); let s = ""; for (const x of u) s += String.fromCharCode(x); return btoa(s); });
    await p.setInputFiles("#ieFile", { name: "plain.png", mimeType: "image/png", buffer: Buffer.from(plainB64, "base64") }); await p.waitForTimeout(900);
    const pl = await state();
    check("a picture without a profile, sRGB working space: opened as before (sRGB, numbers kept)", pl.w === 10 && pl.prof === null && near(pl.num, [10, 120, 200], 1), pl);
    /* ---- Color Settings */
    await ev(() => window.imageEditorInstance.E.ui.run("edit.colorsettings")); await p.waitForTimeout(200);
    await p.selectOption("#icW", "p3"); await p.selectOption("#icO", "keep"); await p.click(".kxdlg.pcd .ok"); await p.waitForTimeout(200);
    const cs = await ev(() => JSON.parse(localStorage.getItem("h3.ie.color.settings")));
    check("Edit ▸ Color Settings…: the working space and what to do on open are kept", cs.working === "p3" && cs.onOpen === "keep" && cs.embed === true, cs);
    await setS({ working: "srgb", onOpen: "convert", embed: true });
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: " + (e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
