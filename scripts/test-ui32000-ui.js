#!/usr/bin/env node
/* bitGen Studio — 3.20.0 in a REAL browser: 🔁 Pattern (Repeat the Shape) (ext/imageeditdock/pcrepeat.js). A star shape, an
 * S-curve drawn as the Pen's path: Path (upright copies along it), To path (turned with it), Rectangular, Circular; the shape
 * picked first then a shape layer as the path; the Paths panel's right-click; the pattern layer changed again; one undo each.
 * Tim: "is it possible to add a pattern to path, the user clicks a shape then a path, right click add pattern to path ...
 * in pattern properties, we have path, rectangular, circular or to path, number" */
"use strict";
const fs = require("fs");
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
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1050 } });
  await p.addInitScript(() => { window.__H3_PENDING_AUTO = true; });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    try { await fetch(URL_ + "api/docker-status", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ docks: { imageeditdock: { state: "open", hidden: false, maximized: false } } }) }); } catch { /* older */ }
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.repeat, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    // a star shape + an S-curve as the Pen's work path
    const s0 = await ev(() => {
      const E = window.imageEditorInstance.E, D = E.D, S = E.S;
      E.store.set("repeat.o", "");
      E.openDoc(900, 500, "Pattern", (g) => { g.fillStyle = "#fdf6ec"; g.fillRect(0, 0, 900, 500); });
      E.structOp("star", () => { const L = E.makeLayer("Star", S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "polygon", sides: 5, star: true, x: 40, y: 40, w: 50, h: 50, fill: "#d2402a" }); D.rasterize(L); S.layers.push(L); S.active = S.layers.length - 1; });
      const pts = []; for (let i = 0; i <= 40; i++) { const x = 100 + i * 17.5, y = 250 + 140 * Math.sin(i / 40 * Math.PI * 2); pts.push({ x, y, ix: x, iy: y, ox: x, oy: y, smooth: false }); }
      S.work = { subs: [{ closed: false, op: "add", pts }] }; S.ptarget = { k: "work" }; if (E.ui.paths) E.ui.paths();
      const star = E.layer(), bx = E.alphaBox(star.canvas);
      return { star: star.name, filled: !!bx && bx.w > 20, paths: E.repeat.pathList().map((x) => x.name) };
    });
    check("a star shape and the Pen's S-curve; the paths offered: the Work Path (+ the shape layers' outlines)", s0.filled && s0.paths[0] === "Work Path", s0);
    // the Paths panel: right-click a path -> its menu starts with 🔁 Pattern Along This Path…
    await ev(() => { const E = window.imageEditorInstance.E; if (E.ui.showTab) E.ui.showTab("pcPaths"); if (E.ui.paths) E.ui.paths(); }); await p.waitForTimeout(200);
    const ctx = await ev(() => { const row = document.querySelector(".pnrow"); if (!row) return { row: false }; row.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 300, clientY: 300 }));
      const items = [...document.querySelectorAll(".kxmenu .mi, .kxmenu div, .kxmenu button")].map((x) => x.textContent.trim()).filter(Boolean); document.body.click(); return { row: true, items: items.slice(0, 4) }; });
    check("the Paths panel: right-click a path - the menu has 🔁 Pattern Along This Path…", ctx.row && ctx.items.some((t) => /Pattern Along This Path/.test(t)), ctx);
    // Path: 12 copies along the curve, upright
    const r1 = await ev(() => { const E = window.imageEditorInstance.E, S = E.S; S.active = S.layers.findIndex((l) => l.name === "Star"); E.repeat.dialog();
      const d = document.querySelector(".kxdlg.pcd"); d.querySelector("#paType").value = "path"; d.querySelector("#paCount").value = "12"; d.querySelector("#paType").dispatchEvent(new Event("change"));
      return { title: d.querySelector("h4").textContent, src: d.querySelector("#paSrc").selectedOptions[0].textContent, path: d.querySelector("#paPath").selectedOptions[0].textContent }; });
    await p.waitForTimeout(200);
    check("🔁 Pattern opens: Repeat = Star (the shape), Path = the Work Path; a live preview", /Pattern/.test(r1.title) && r1.src === "Star" && r1.path === "Work Path", r1);
    const r2 = await ev(() => { const d = document.querySelector(".kxdlg.pcd"); const msg = d.querySelector("#paMsg").textContent; d.querySelector(".ok").click();
      const E = window.imageEditorInstance.E, L = E.layer(), D = L.canvas.getContext("2d").getImageData(0, 0, 900, 500).data;
      // the copies' middles: blobs of red along the curve
      const col = []; for (let x = 0; x < 900; x += 4) { let hit = false; for (let y = 0; y < 500; y += 2) { const k = (y * 900 + x) * 4; if (D[k + 3] > 128 && D[k] > 150) { hit = true; break; } } col.push(hit); }
      let blobs = 0; col.forEach((h, i) => { if (h && !col[i - 1]) blobs++; });
      return { msg, name: L.name, rep: L.repeat && L.repeat.o.type, count: L.repeat && L.repeat.o.count, blobs, srcHidden: E.S.layers.find((l) => l.name === "Star").visible === false, undo: E.S.undo.length }; });
    check("Path, Number 12: a '🔁 Pattern of Star' layer with 12 copies along the curve (the preview said 12), the original hidden", r2.name === "🔁 Pattern of Star" && r2.rep === "path" && r2.count === 12 && /^12 copies/.test(r2.msg) && r2.blobs >= 10 && r2.srcHidden, r2);
    const shot = await ev(() => { const E = window.imageEditorInstance.E; if (E.flattenCache) E.flattenCache(); return E.flatten().toDataURL("image/png"); });
    if (process.env.REPEAT_SHOT) fs.writeFileSync(process.env.REPEAT_SHOT + "-path.png", Buffer.from(shot.split(",")[1], "base64"));
    // the pattern layer picked: 🔁 again changes IT (To path, 20) - same layer, one undo
    const r3 = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), n0 = E.S.layers.length; E.repeat.dialog(); const d = document.querySelector(".kxdlg.pcd");
      d.querySelector("#paType").value = "topath"; d.querySelector("#paCount").value = "20"; d.querySelector(".ok").click();
      return { same: E.layer() === L, n: E.S.layers.length - n0, type: L.repeat.o.type, count: L.repeat.o.count }; });
    check("the pattern layer picked, 🔁 again: To path, 20 - the same layer changed (no new one)", r3.same && r3.n === 0 && r3.type === "topath" && r3.count === 20, r3);
    const shot2 = await ev(() => { const E = window.imageEditorInstance.E; if (E.flattenCache) E.flattenCache(); return E.flatten().toDataURL("image/png"); });
    if (process.env.REPEAT_SHOT) fs.writeFileSync(process.env.REPEAT_SHOT + "-topath.png", Buffer.from(shot2.split(",")[1], "base64"));
    // Rectangular and Circular straight from the API
    const r4 = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, star = S.layers.find((l) => l.name === "Star");
      const g = E.repeat.render(star, null, { type: "rect", cols: 5, rows: 3, gapX: 20, gapY: 30 }), c = E.repeat.render(star, null, { type: "circle", count: 8, radius: 150, cx: 450, cy: 250 });
      return { g: g.n, gp: g.places.slice(0, 2).concat([g.places[5]]).map((q) => [Math.round(q.x), Math.round(q.y)]), c: c.n, cp: c.places.slice(0, 3).map((q) => [Math.round(q.x), Math.round(q.y)]) }; });
    check("Rectangular 5 x 3: 15 copies, a step of the star's width + the gap across and its height + the gap down", r4.g === 15 && r4.gp[1][0] - r4.gp[0][0] > 60 && r4.gp[2][1] - r4.gp[0][1] > 70 && r4.gp[2][0] === r4.gp[0][0], r4);
    check("Circular 8: round (450, 250) at 150 px - the first at the top, then clockwise", r4.c === 8 && JSON.stringify(r4.cp[0]) === "[450,100]" && r4.cp[1][0] > 450 && r4.cp[1][1] < 250 && JSON.stringify(r4.cp[2]) === "[600,250]", r4);
    // the shape picked first, then a SHAPE LAYER as the path (it becomes active): the shape is still the one repeated
    const r5 = await ev(() => { const E = window.imageEditorInstance.E, D = E.D, S = E.S;
      E.structOp("line", () => { const L = E.makeLayer("Wave line", S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "ellipse", x: 200, y: 120, w: 500, h: 260, fill: "none", stroke: "#333", strokeWidth: 2 }); D.rasterize(L); S.layers.push(L); });
      const star = S.layers.findIndex((l) => l.name === "Star"), line = S.layers.findIndex((l) => l.name === "Wave line");
      E.setActive(star); E.setActive(line); S.ptarget = { k: "shape", id: S.layers[line].id };
      const g = E.repeat.guess(); return { src: g.src && g.src.name, path: g.pathRef && g.pathRef.k, pid: g.pathRef && g.pathRef.id === S.layers[line].id }; });
    check("the shape clicked, then a shape layer as the path: Repeat = the star, Path = that layer's outline", r5.src === "Star" && r5.path === "shape" && r5.pid, r5);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: " + (e && e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
