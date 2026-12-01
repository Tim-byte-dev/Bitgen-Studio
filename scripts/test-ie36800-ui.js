#!/usr/bin/env node
/* bitGen Studio 3.68.0 against the RUNNING app (+ a real browser, real mouse clicks / drags on the picture): VANISHING
 * POINT (pcvanish.js). A picture with a wall in perspective; Filter ▸ Vanishing Point… (in the Filter menu, Alt+Ctrl+V);
 * ⊞ four clicks make a plane (a folded-in four make none); ✥ a corner dragged; 🖼 a layer's picture placed on the plane
 * in perspective (narrower at the far end) and dragged along it (smaller further away), clipped to the plane; ⎘ Alt+click
 * a source, paint - the copy lands in perspective; Ctrl+Z takes a stroke back; ✔ Apply = a new "Vanishing Point" layer,
 * one undo step; the planes kept with the document (and in the .bgi's document record); ✕ Cancel adds nothing.
 * Screenshot: /tmp/ie36800-*.png */
"use strict";
const path = require("path"), fs = require("fs");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
// the wall: near edge on the left (tall), far edge on the right (short) - a plane going away
const WALL = [[100, 100], [600, 200], [600, 400], [100, 500]];
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.vanish, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev((W) => { const E = window.imageEditorInstance.E;
      E.openDoc(800, 600, "wall.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 600); g.fillStyle = "#c8c8c8"; g.beginPath(); W.forEach((c, i) => (i ? g.lineTo(c[0], c[1]) : g.moveTo(c[0], c[1]))); g.closePath(); g.fill();
        g.fillStyle = "#ff0000"; g.fillRect(140, 250, 40, 40); });           // a red tile on the wall near its near edge (the stamp's source)
      const S = E.S, L = E.makeLayer("Logo", S.w, S.h); const g = L.canvas.getContext("2d"); g.fillStyle = "#00a000"; g.fillRect(650, 20, 120, 80); E.addLayer(L, "pixel", false); }, WALL);
    await p.waitForTimeout(300);
    const T = async (x, y) => { const v = await ev(() => { const s = window.imageEditorInstance.state; return { z: s.zoom, x: s.panX, y: s.panY }; }); const r = await p.locator("#ieStage").boundingBox(); return [r.x + v.x + x * v.z, r.y + v.y + y * v.z]; };
    const click = async (x, y, mods) => { await p.waitForTimeout(80); const [a, c] = await T(x, y); for (const m of mods || []) await p.keyboard.down(m); await p.mouse.click(a, c); for (const m of mods || []) await p.keyboard.up(m); await p.waitForTimeout(60); };
    const drag = async (pts, mods) => { await p.waitForTimeout(80); const s = []; for (const q of pts) s.push(await T(q[0], q[1])); for (const m of mods || []) await p.keyboard.down(m); await p.mouse.move(s[0][0], s[0][1]); await p.mouse.down(); for (const q of s.slice(1)) await p.mouse.move(q[0], q[1], { steps: 6 }); await p.mouse.up(); for (const m of mods || []) await p.keyboard.up(m); await p.waitForTimeout(80); };
    const st = () => ev(() => { const E = window.imageEditorInstance.E, V = E.vanish.state(); return { tool: E.S.tool, on: !!V, mode: V && V.mode, planes: JSON.parse(JSON.stringify(E.vanish.planes())), items: V ? V.items.map((i) => ({ u: i.u, v: i.v, k: i.k, w: i.w, h: i.h })) : null, layers: E.S.layers.map((l) => l.name), undo: E.S.undo.length }; });
    const inMenu = await ev(() => { const m = window.imageEditorInstance.E.ui.MENUS.find(([n]) => n === "Filter"); const c = window.imageEditorInstance.E.ui.CMD.get("flt.vanish"); return { inMenu: !!m && m[1].includes("flt.vanish"), key: c && c.key }; });
    check("Filter ▸ Vanishing Point… is in the Filter menu (Alt+Ctrl+V)", inMenu.inMenu && /Alt\+Ctrl\+V/.test(inMenu.key || ""), inMenu);
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(0); });   // 3.79.0: the picked layer is shown on the grid at once - the Background (the photo) is not, so + Place is tested on its own
    await ev(() => window.imageEditorInstance.E.ui.run("flt.vanish")); await p.waitForTimeout(200);
    let s = await st();
    check("it opens the workspace: its own tool, ⊞ Create Plane (no planes yet), the options bar with Apply / Cancel", s.tool === "vanishpt" && s.on && s.mode === "create" && await ev(() => !!document.getElementById("vpOk") && !!document.getElementById("vpCancel")), s);
    // a folded-in four: no plane
    for (const q of [[100, 100], [600, 400], [600, 200], [100, 500]]) await click(q[0], q[1]);
    s = await st(); check("four corners that cross make no plane", s.planes.length === 0, s.planes);
    for (const q of WALL) await click(q[0], q[1]);
    s = await st();
    check("⊞ four clicks round the wall: a plane (those corners), ✥ Edit Plane picked", s.planes.length === 1 && s.mode === "edit" && s.planes[0].q.every((c, i) => Math.hypot(c[0] - WALL[i][0], c[1] - WALL[i][1]) < 2), s.planes);
    await drag([[600, 400], [620, 410]]);
    s = await st(); check("✥ dragging a corner moves it", Math.hypot(s.planes[0].q[2][0] - 620, s.planes[0].q[2][1] - 410) < 2, s.planes[0].q);
    await drag([[620, 410], [600, 400]]);

    /* 🖼 Place the Logo layer on the plane */
    await ev(() => { document.querySelector('[data-vpm="place"]').click(); });
    await p.waitForTimeout(100);
    await ev(() => { const s = document.getElementById("vpLayer"); const o = [...s.options].find((x) => x.textContent === "Logo"); s.value = o.value; s.dispatchEvent(new Event("change")); document.getElementById("vpPlace").click(); });
    await p.waitForTimeout(200);
    s = await st();
    check("🖼 + Place: the Logo's picture (120 × 80) on the plane, in the middle", s.items && s.items.length === 1 && s.items[0].w === 120 && s.items[0].h === 80, s.items);
    // perspective: the near (left) end of the green is taller than the far (right) end
    const colH = (x) => ev((x) => { const R = window.imageEditorInstance.E.vanish.render(), d = R.getContext("2d").getImageData(x, 0, 1, 600).data; let n = 0; for (let y = 0; y < 600; y++) if (d[y * 4 + 3] > 128 && d[y * 4 + 1] > 120 && d[y * 4] < 80) n++; return n; }, x);
    const ext = await ev(() => { const R = window.imageEditorInstance.E.vanish.render(), d = R.getContext("2d").getImageData(0, 0, 800, 600).data; let x0 = 800, x1 = -1; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128 && d[i + 1] > 120 && d[i] < 80) { const x = (i / 4) % 800; if (x < x0) x0 = x; if (x > x1) x1 = x; } return { x0, x1 }; });
    const hNear = await colH(ext.x0 + 3), hFar = await colH(ext.x1 - 3);
    check("...in perspective: taller at its near end than at its far end", hNear > hFar + 3 && hFar > 10, { ext, hNear, hFar });
    const item0 = s.items[0];
    // drag it further away (to the right) - it gets smaller
    const mid = [(ext.x0 + ext.x1) / 2, 0];
    const cy = await ev((x) => { const R = window.imageEditorInstance.E.vanish.render(), d = R.getContext("2d").getImageData(Math.round(x), 0, 1, 600).data; let a = 0, n = 0; for (let y = 0; y < 600; y++) if (d[y * 4 + 3] > 128) { a += y; n++; } return n ? a / n : 300; }, mid[0]);
    await drag([[mid[0], cy], [mid[0] + 150, cy + 10]]);
    s = await st();
    const ext2 = await ev(() => { const R = window.imageEditorInstance.E.vanish.render(), d = R.getContext("2d").getImageData(0, 0, 800, 600).data; let x0 = 800, x1 = -1; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128 && d[i + 1] > 120 && d[i] < 80) { const x = (i / 4) % 800; if (x < x0) x0 = x; if (x > x1) x1 = x; } return { x0, x1 }; });
    check("dragged further along the plane: it moves on the plane and looks smaller (narrower on the picture)", s.items[0].u > item0.u + 50 && (ext2.x1 - ext2.x0) < (ext.x1 - ext.x0) - 5 && ext2.x1 <= 602, { before: ext, after: ext2, u0: item0.u, u1: s.items[0].u });

    /* ⎘ Stamp: Alt+click the red tile, paint further along the wall */
    await ev(() => { document.querySelector('[data-vpm="stamp"]').click(); });
    await p.waitForTimeout(100);
    await ev(() => { const z = document.getElementById("vpSize"); z.value = "50"; z.dispatchEvent(new Event("change")); const h = document.getElementById("vpHard"); h.value = "90"; h.dispatchEvent(new Event("change")); });
    await click(160, 270, ["Alt"]);
    const srcSet = await ev(() => !!window.imageEditorInstance.E.vanish.state().srcPt);
    await drag([[300, 300], [302, 301]]);
    const redAt = (x0, y0, w, h) => ev(([x0, y0, w, h]) => { const R = window.imageEditorInstance.E.vanish.render(), d = R.getContext("2d").getImageData(x0, y0, w, h).data; let n = 0, xs = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128 && d[i] > 200 && d[i + 1] < 60) { n++; xs += (i / 4) % w; } return { n, cx: n ? x0 + xs / n : null }; }, [x0, y0, w, h]);
    const red = await redAt(200, 200, 200, 200);
    check("⎘ Alt+click sets the source; a dab at the same height further along copies the red tile there", srcSet && red.n > 300, { srcSet, red });
    // in perspective: the copy is narrower than the 40 px source (it is further away on the plane)
    const redW = await ev(() => { const R = window.imageEditorInstance.E.vanish.render(), d = R.getContext("2d").getImageData(0, 285, 800, 1).data; let x0 = 800, x1 = -1; for (let x = 0; x < 800; x++) { const i = x * 4; if (d[i + 3] > 128 && d[i] > 200 && d[i + 1] < 60) { if (x < x0) x0 = x; if (x > x1) x1 = x; } } return x1 - x0 + 1; });
    check("...the copy is smaller than the tile (further away on the plane)", redW > 8 && redW < 38, redW);
    await p.keyboard.press("Control+z"); await p.waitForTimeout(150);
    check("Ctrl+Z in the workspace takes the stroke back", (await redAt(200, 200, 200, 200)).n === 0);
    await drag([[300, 300], [302, 301]]);
    await p.screenshot({ path: "/tmp/ie36800-workspace.png" });

    /* ✔ Apply */
    const u0 = (await st()).undo;
    await ev(() => document.getElementById("vpOk").click()); await p.waitForTimeout(250);
    s = await st();
    const lay = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), d = L.canvas.getContext("2d").getImageData(0, 0, 800, 600).data; let g = 0, r = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] > 128 && d[i + 1] > 120 && d[i] < 80) g++; if (d[i + 3] > 128 && d[i] > 200 && d[i + 1] < 60) r++; } return { name: L.name, g, r }; });
    check("✔ Apply: a new layer \"Vanishing Point\" on top with the placed picture and the stamping, one undo step, the tool back", !s.on && s.tool !== "vanishpt" && lay.name === "Vanishing Point" && lay.g > 500 && lay.r > 300 && s.undo === u0 + 1, { s, lay });
    check("the plane stays with the document", s.planes.length === 1);
    await ev(() => window.imageEditorInstance.E.undo()); await p.waitForTimeout(150);
    check("undo: the layer gone", !(await st()).layers.includes("Vanishing Point"));
    // ✕ Cancel: nothing added
    await ev(() => window.imageEditorInstance.E.vanish.enter()); await p.waitForTimeout(100);
    s = await st(); check("opening again: the plane is there, ✥ Edit Plane", s.on && s.mode === "edit" && s.planes.length === 1, s);
    await ev(() => { document.querySelector('[data-vpm="place"]').click(); }); await p.waitForTimeout(60);
    await ev(() => document.getElementById("vpPlace").click()); await p.waitForTimeout(100);
    const n0 = (await st()).layers.length;
    await ev(() => document.getElementById("vpCancel").click()); await p.waitForTimeout(150);
    s = await st(); check("✕ Cancel: no layer added, the workspace closed", !s.on && s.layers.length === n0, s);
    // the .bgi's document record carries the planes (pcbgi.js) - the saved shape
    const bgi = fs.readFileSync(path.join(__dirname, "..", "ext", "imageeditdock", "pcbgi.js"), "utf8");
    check("Save Project (.bgi) keeps the planes (vp in the document record, read back)", /vp: clone\(S\.vp \|\| null\)/.test(bgi) && /S\.vp = m\.vp && Array\.isArray\(m\.vp\.planes\)/.test(bgi));
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
