#!/usr/bin/env node
/* bitGen Studio — 3.18.0 in a REAL browser: 🧩 Photo Mosaic (ext/imageeditdock/pcmosaic.js) - a folder with folders inside it
 * picked in the dialog (every picture read, a text file and a broken JPEG skipped), the mosaic made as a layer that looks like
 * the picture (much closer than the same tiles shuffled), no picture repeated within the distance asked, and a new picture 3×
 * bigger. Builds its own folder of test pictures (python3 + Pillow) under the temp folder.
 * Tim: "is is possible to use a picture/photo and a folder and its sub folders to automatically make a photo mosaic of the
 * reference picture from hundreds of pictures? in image-editor?" */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execSync, execFileSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
function makePictures() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mosaic-")), root = path.join(dir, "Holiday");
  const py = `
import random, os, sys
from PIL import Image, ImageDraw
random.seed(3); root=sys.argv[1]; n=0
for d in ["", "beach", "beach/day2", "city", "family/2025", "family/2026"]:
    os.makedirs(os.path.join(root,d), exist_ok=True)
    for i in range(60 if d else 20):
        w,h=random.choice([(200,150),(150,200),(160,160)])
        c1=tuple(random.randint(0,255) for _ in range(3)); c2=tuple(random.randint(0,255) for _ in range(3))
        im=Image.new("RGB",(w,h)); dr=ImageDraw.Draw(im)
        for y in range(h):
            t=y/h; dr.line([(0,y),(w,y)],fill=tuple(int(c1[k]*(1-t)+c2[k]*t) for k in range(3)))
        x,y=random.randint(0,w),random.randint(0,h); r=random.randint(10,50)
        dr.ellipse([x-r,y-r,x+r,y+r],fill=tuple(random.randint(0,255) for _ in range(3)))
        im.save(os.path.join(root,d,"p%04d.%s" % (n, random.choice(["jpg","png","webp"])))); n+=1
open(os.path.join(root,"notes.txt"),"w").write("x")
open(os.path.join(root,"city","broken.jpg"),"wb").write(b"not a jpeg")
`;
  execFileSync("python3", ["-c", py, root]);
  return { dir, root };
}
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  let pics; try { pics = makePictures(); } catch (e) { console.log("SKIP: could not make the test pictures (python3 + Pillow): " + e.message); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1050 } });
  await p.addInitScript(() => { window.__H3_PENDING_AUTO = true; });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    try { await fetch(URL_ + "api/docker-status", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ docks: { imageeditdock: { state: "open", hidden: false, maximized: false } } }) }); } catch { /* older */ }
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.mosaic, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    // the picture: a sunset - sky orange to purple, a dark sun-disc, green ground
    await ev(() => { const E = window.imageEditorInstance.E; E.mosaic.clear(); E.store.set("mosaic.o", "");
      E.openDoc(600, 400, "Sunset", (g) => { const gr = g.createLinearGradient(0, 0, 0, 280); gr.addColorStop(0, "#ff8a00"); gr.addColorStop(1, "#5b1a8a"); g.fillStyle = gr; g.fillRect(0, 0, 600, 280);
        g.fillStyle = "#2a7a2a"; g.fillRect(0, 280, 600, 120); g.fillStyle = "#151515"; g.beginPath(); g.arc(300, 180, 70, 0, Math.PI * 2); g.fill(); }); });
    await ev(() => window.imageEditorInstance.E.ui.run("image.mosaic"));
    check("Image ▸ 🧩 Photo Mosaic… opens its dialog (folder picker = a folder AND its folders)", await ev(() => !!document.getElementById("moDirIn") && document.getElementById("moDirIn").hasAttribute("webkitdirectory")));
    await p.setInputFiles("#moDirIn", pics.root);
    await p.waitForFunction(() => /^\d+ pictures loaded/.test((document.getElementById("moLib") || {}).textContent || ""), null, { timeout: 120000 });
    const lib = await ev(() => { const E = window.imageEditorInstance.E; return { n: E.mosaic.lib.tiles.length, skipped: E.mosaic.lib.skipped, folders: E.mosaic.lib.folders, from: E.mosaic.lib.from, line: document.getElementById("moLib").textContent }; });
    check("the folder read: all 320 pictures from it and its 5 folders inside; the text file and the broken JPEG skipped", lib.n === 320 && lib.skipped === 2 && lib.folders === 5 && lib.from === "Holiday" && /320 pictures loaded from Holiday/.test(lib.line), lib);
    // make it as a layer: 40 across, no repeats within 3
    await ev(() => { const d = document.querySelector(".kxdlg.pcd"); d.querySelector("#moAcross").value = "40"; d.querySelector("#moNoRep").value = "3"; d.querySelector("#moBlend").value = "0"; d.querySelector("#moTint").value = "0"; d.querySelector("#moOut").value = "layer"; d.querySelector(".ok").click(); });
    await p.waitForFunction(() => /^🧩 Mosaic/.test((window.imageEditorInstance.E.layer() || {}).name || ""), null, { timeout: 60000 });
    const r1 = await ev(() => {
      const E = window.imageEditorInstance.E, L = E.layer(), S = E.S;
      const a = L.canvas.getContext("2d").getImageData(0, 0, 600, 400).data, bg = S.layers[0].canvas.getContext("2d").getImageData(0, 0, 600, 400).data;
      // how far each 15-px block's mean colour is from the picture's (the mosaic vs the same tiles' colours shuffled)
      const mean = (d, x0, y0) => { let r = 0, g = 0, b = 0; for (let y = y0; y < y0 + 15; y++) for (let x = x0; x < x0 + 15; x++) { const k = (y * 600 + x) * 4; r += d[k]; g += d[k + 1]; b += d[k + 2]; } return [r / 225, g / 225, b / 225]; };
      const M = [], T = []; for (let y = 0; y < 400; y += 15) for (let x = 0; x < 600; x += 15) if (y + 15 <= 400) { M.push(mean(a, x, y)); T.push(mean(bg, x, y)); }
      const err = (A) => A.reduce((s, c, i) => s + Math.hypot(c[0] - T[i][0], c[1] - T[i][1], c[2] - T[i][2]), 0) / A.length;
      const sh = M.slice(); let seed = 5; for (let i = sh.length - 1; i > 0; i--) { seed = (seed * 16807) % 2147483647; const j = seed % (i + 1); [sh[i], sh[j]] = [sh[j], sh[i]]; }
      return { name: L.name, near: Math.round(err(M)), shuffled: Math.round(err(sh)), opaque: a[3] === 255 && a[(399 * 600 + 599) * 4 + 3] === 255, undo: S.undo.length };
    });
    check("a new layer '🧩 Mosaic - 40 × 27 tiles, … of 320 pictures', every pixel filled", /^🧩 Mosaic - 40 × 27 tiles, \d+ of 320 pictures/.test(r1.name) && r1.opaque, r1);
    check("…it looks like the picture: much closer than the same tiles in a random order", r1.near < r1.shuffled * 0.6, r1);
    const rep = await ev(async () => {
      const E = window.imageEditorInstance.E; if (E.flattenCache) E.flattenCache();
      const r = await E.mosaic.build(E.S.layers[0].canvas, { across: 30, noRepeat: 2, blend: 0, tint: 0 }), c = r.cols, n = r.pick.length; let bad = 0;
      for (let k = 0; k < n; k++) { const x = k % c, y = (k - x) / c; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { if (!dx && !dy) continue; const xx = x + dx, yy = y + dy; if (xx < 0 || xx >= c || yy < 0 || yy * c + xx >= n) continue; if (r.pick[yy * c + xx] === r.pick[k]) bad++; } }
      const r2 = await E.mosaic.build(E.S.layers[0].canvas, { across: 30, noRepeat: 0, maxUse: 1, blend: 0, tint: 0 });
      const counts = {}; for (const t of r2.pick) counts[t] = (counts[t] || 0) + 1;
      return { bad, relaxed: r.relaxed, max1: Math.max(...Object.values(counts)), cells2: r2.pick.length, relaxed2: r2.relaxed };
    });
    check("Don't repeat within 2: no picture appears twice that close", rep.bad === 0 && rep.relaxed === 0, rep);
    check("Use each picture at most once (600 tiles > 320 pictures): once each until they run out, then the rule gives (counted)", rep.relaxed2 === rep.cells2 - 320, rep);
    // a new picture 3x bigger
    const r3 = await ev(async () => { const E = window.imageEditorInstance.E; const before = E.S.name; E.S.active = 0; await E.mosaic.make({ across: 40, out: "doc", scale: 3, blend: 10, tint: 35, source: "layer" }); return { before, name: E.S.name, w: E.S.w, h: E.S.h, layers: E.S.layers.length }; });
    check("Make it as a new picture 3× bigger: 1800 × 1200, its own document 'Sunset mosaic'", r3.w === 1800 && r3.h === 1200 && r3.name === "Sunset mosaic" && r3.layers === 1, r3);
    if (process.env.MOSAIC_SHOT) { const url = await ev(() => window.imageEditorInstance.E.S.layers[0].canvas.toDataURL("image/jpeg", 0.85)); fs.writeFileSync(process.env.MOSAIC_SHOT, Buffer.from(url.split(",")[1], "base64")); }
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: " + (e && e.stack || e)); }
  await b.close();
  try { fs.rmSync(pics.dir, { recursive: true, force: true }); } catch { /* temp */ }
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
