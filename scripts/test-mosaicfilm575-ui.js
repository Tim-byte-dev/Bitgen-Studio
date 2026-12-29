#!/usr/bin/env node
/* bitGen Studio 3.575.0 in a REAL browser: 🧩 Photo Mosaic with a folder chosen in bitGen's own Select Folder dialog (the pictures of the folders
 * inside it too), 🎬 its film in the gallery, a film stopped half way (the mosaic stays, no file), and a feathered marquee with no hard edge.
 * H3_URL=http://127.0.0.1:8595/ node scripts/test-mosaicfilm575-ui.js */
"use strict";
const fs = require("fs"), path = require("path"), { execSync, execFileSync } = require("child_process");
let chromium = null; for (const q of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!q) continue; try { ({ chromium } = require(q)); break; } catch { /* next */ } }
const U = process.env.H3_URL || "http://127.0.0.1:8311/"; let pass = 0, fail = 0;
const check = (n, c, g) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (g === undefined ? "" : "\n      got " + JSON.stringify(g).slice(0, 700))); } };
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here\n\nRESULT: 0 passed, 0 failed"); return; }
  const pj = await (await fetch(U + "api/fdlg/places")).json().catch(() => ({})), base = (((pj.app || []).find((a) => /project/i.test(a.name)) || {}).path) || "";
  if (!base || !fs.existsSync(base)) { console.log("SKIP: the project folder is not on this computer\n\nRESULT: 0 passed, 0 failed"); return; }
  const dir = path.join(base, "zz mosaic575");
  execFileSync("python3", ["-c", "import os,sys,random\nfrom PIL import Image\nrandom.seed(4);r=sys.argv[1]\nfor d in ['sea','land/hills','land/town']:\n  os.makedirs(os.path.join(r,d),exist_ok=True)\n  for i in range(20): Image.new('RGB',(90,90),tuple(random.randint(0,255) for _ in range(3))).save(os.path.join(r,d,'p%d.jpg'%i))\nopen(os.path.join(r,'notes.txt'),'w').write('x')", dir]);
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1050 } }), ev = (f, a) => p.evaluate(f, a), errs = []; p.on("pageerror", (e) => errs.push(e.message)); const made = [];
  try {
    await fetch(U + "api/docker-status", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ docks: { imageeditdock: { state: "open", hidden: false, maximized: false } } }) }).catch(() => {});
    await p.goto(U, { waitUntil: "domcontentloaded" }); await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && imageEditorInstance.E && imageEditorInstance.E.mosaic, null, { timeout: 90000 }); await p.waitForTimeout(800);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock");
      const E = imageEditorInstance.E; E.mosaic.clear(); E.store.set("mosaic.o", ""); E.openDoc(320, 240, "zz575.png", (g) => { g.fillStyle = "#c33"; g.fillRect(0, 0, 160, 240); g.fillStyle = "#3a6"; g.fillRect(160, 0, 160, 240); }); });
    const open = async () => { await p.locator('#pcMenus [data-menu="Image"]').first().click(); await p.locator(".kxmenu div", { hasText: /^\W*Photo Mosaic/ }).last().click(); await p.waitForTimeout(400); };
    await open(); await p.click("#moDir"); await p.locator(".fdlg").getByText("This project", { exact: true }).click(); await p.locator(".fdlg").getByText("zz mosaic575", { exact: true }).last().click(); await p.locator(".fdlg button", { hasText: /^Select Folder$/ }).click();
    await p.waitForFunction(() => /^\d+ pictures loaded/.test(document.getElementById("moLib").textContent), null, { timeout: 30000 }).catch(() => {});
    const t = await p.textContent("#moLib"); check("bitGen's own folder chooser: all 60 pictures of the folders inside it", /^60 pictures loaded from zz mosaic575 \(3 folders/.test(t), t);
    await p.fill("#moAcross", "24"); await p.check("#moFilm"); await p.fill("#moFilmS", "6"); await p.locator(".kxdlg .ok").click();
    await p.waitForFunction(() => /in the Gallery/.test((document.getElementById("sbIe") || document.body).textContent), null, { timeout: 240000 }).catch(() => {});
    const st = await p.textContent("#sbIe"), nm = (st.match(/mosaic_\S+\.mp4/) || [])[0]; if (nm) made.push(nm); check("the film is made, named after the picture", /^mosaic_zz575(_\d+)?\.mp4$/.test(nm || "") && fs.existsSync(path.join(base, "output", nm)), st);
    if (nm) { const pr = execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=width,height,nb_frames", "-of", "csv=p=0", path.join(base, "output", nm)], { encoding: "utf8" }).trim(); check("1920 × 1080, 180 pictures", pr === "1920,1080,180", pr); }
    const n0 = fs.readdirSync(path.join(base, "output")).length, l0 = await ev(() => imageEditorInstance.E.S.layers.length); await open(); await p.fill("#moFilmS", "60"); await p.locator(".kxdlg .ok").click(); await p.waitForFunction(() => /the film… \d+ %/.test(document.getElementById("sbIe").textContent), null, { timeout: 60000 });
    await open(); const ask = await p.locator(".kxdlg").last().innerText(); await p.locator(".kxdlg .ok").last().click(); await p.waitForFunction(() => /film was stopped/.test(document.getElementById("sbIe").textContent), null, { timeout: 60000 }).catch(() => {});
    check("opened again while the film is made: it asks, ■ stops it, the mosaic stays, no file is left", /Stop the film/.test(ask) && /film was stopped/.test(await p.textContent("#sbIe")) && fs.readdirSync(path.join(base, "output")).length === n0 && await ev(() => imageEditorInstance.E.S.layers.length) === l0 + 1, [ask, await p.textContent("#sbIe")]);
    // the feather
    await ev(() => { imageEditorInstance.E.openDoc(400, 400, "zz575f", () => {}); imageEditorInstance.E.setFull(true); }); await p.waitForTimeout(900); const dkb = p.locator("button.dk:visible"); if (await dkb.count()) { await dkb.last().click(); await p.waitForTimeout(500); } await p.locator('[data-tool="rect"]').first().click(); await p.fill("#pcSelFeather", "60"); await p.press("#pcSelFeather", "Tab");
    const at = (x, y) => ev(([X, Y]) => { const z = imageEditorInstance.E.S.zoom, r = document.getElementById("kxPaper").getBoundingClientRect(); return [r.left + X * z, r.top + Y * z]; }, [x, y]);
    const a = await at(120, 120), c = await at(280, 280); await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move(...c, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(300);
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
    const row = await ev(() => Array.from({ length: 200 }, (_, x) => imageEditorInstance.E.S.sel[200 * 400 + x])); let j = 0; for (let x = 1; x < 200; x++) j = Math.max(j, Math.abs(row[x] - row[x - 1]));
    check("the marquee's Feather fades out to nothing, no hard line", row[50] === 0 && row[199] > 220 && Math.abs(row[120] - 128) < 30 && j < 12, [row[50], row[90], row[120], row[150], row[199], j, a, c, await ev(() => { const S = imageEditorInstance.E.S; return [S.w, S.h, S.tool, S.zoom, S.selFeather, S.sel && S.sel.reduce((q, v) => q + (v > 0), 0)]; })]); await p.fill("#pcSelFeather", "0"); await p.press("#pcSelFeather", "Tab");
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + e.stack); }
  await ev(() => { imageEditorInstance.E.store.set("mosaic.o", ""); }).catch(() => {}); await b.close(); for (const n of made) fs.rmSync(path.join(base, "output", n), { force: true }); fs.rmSync(dir, { recursive: true, force: true });
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
