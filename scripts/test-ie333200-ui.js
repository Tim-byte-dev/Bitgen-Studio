#!/usr/bin/env node
/* bitGen Studio 3.332.0 against the RUNNING app (+ a real browser): 🧱 STONE WALL - Tim: "we can also use it for a stone wall if we could
 * add a texture map (not the standard puzzle pieces but the broken tile pieces)". A red "Wall" layer over blue: Filter ▸ 🧱 Stone Wall… =
 * broken-tile stones of granite (grey, textured - not the red), sunk mortar on the cracks, a stone clicked out = a clean hole (the blue);
 * the bar's Texture (a picture LAYER - a green / yellow checker - becomes the stones' texture), Mortar, Colour; a picture FILE comes in as
 * a hidden layer at the bottom and the stones take it; the busy pill. Screenshot /tmp/ie3332.png */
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
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  // 3.352.0: every puzzle effect is on its own FX layer "<name> - …" over the layer clicked - the tests read that one once it is there
  await p.addInitScript(() => { window.__fxL = (n) => { const S = window.imageEditorInstance.E.S; return S.layers.find((x) => x.name.indexOf(n + " - ") === 0) || S.layers.find((x) => x.name === n); }; });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.puzzle && window.imageEditorInstance.E.puzzle.textureFromImage, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => { try { Object.keys(localStorage).filter((k) => /^pc\.pz\./.test(k)).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* fine */ } window.imageEditorInstance.E.setFull(true); }); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E;
      window.__pzBusy = []; const H = window.H3Busy, h0 = H.heavy; H.heavy = (w, fn) => { window.__pzBusy.push(w); return h0(w, fn); };
      E.openDoc(600, 400, "wall3332.png", (g) => { g.fillStyle = "#0000ff"; g.fillRect(0, 0, 600, 400); });
      const C = E.makeLayer("Checker", 600, 400, "pixel"), cg = C.canvas.getContext("2d"); for (let y = 0; y < 200; y += 20) for (let x = 0; x < 200; x += 20) { cg.fillStyle = (x + y) % 40 ? "#ffff00" : "#00a000"; cg.fillRect(x, y, 20, 20); }
      C.visible = false; E.addLayer(C, "checker");
      const L = E.makeLayer("Wall", 600, 400, "pixel"), g = L.canvas.getContext("2d"); g.fillStyle = "#cc2222"; g.fillRect(100, 50, 400, 300);
      E.addLayer(L, "wall"); E.setActive(E.S.layers.indexOf(L));
      E.ui.run("flt.stone");
    });
    await p.waitForTimeout(600);
    const patch = (F, x, y) => { const d = F.getImageData(Math.round(x) - 4, Math.round(y) - 4, 9, 9).data; let r = 0, g = 0, bb = 0, g2 = 0; for (let i = 0; i < 81; i++) { r += d[i * 4]; g += d[i * 4 + 1]; bb += d[i * 4 + 2]; g2 += d[i * 4 + 1] ** 2; } const m = g / 81; return { r: Math.round(r / 81), g: Math.round(m), b: Math.round(bb / 81), sd: Math.round(Math.sqrt(Math.max(0, g2 / 81 - m * m))) }; };
    const s1 = await ev((ps) => {
      const patch = new Function("return " + ps)(), E = window.imageEditorInstance.E, L = window.__fxL("Wall"), pz = L.styles.puzzle, gn = E.puzzle.genOf(L), F = E.flatten().getContext("2d");
      const pc = gn.pieces.slice().sort((a, b) => b.area - a.area).find((q) => q.cx > 170 && q.cx < 430 && q.cy > 110 && q.cy < 290), e = gn.edges.find((q) => !q.border && q.p.includes(pc.id)), sg = e.segs[Math.floor(e.segs.length / 2)];
      return { look: pz.look, style: pz.style, texture: pz.texture, stone: patch(F, pc.cx, pc.cy), mortar: [...F.getImageData(Math.round(sg[0]), Math.round(sg[1]), 1, 1).data], id: pc.id, cx: pc.cx, cy: pc.cy };
    }, patch.toString());
    check("Filter ▸ 🧱 Stone Wall…: a stone wall of broken-tile stones, granite", s1.look === "stone" && s1.style === "broken" && s1.texture === "granite", s1);
    check("a stone is granite - grey and textured (varies), not the layer's red", Math.abs(s1.stone.r - s1.stone.b) < 30 && s1.stone.sd > 6 && s1.stone.r < 230, s1.stone);
    check("a crack is sunk mortar: the mortar's grey-brown in shade", s1.mortar[0] > 50 && s1.mortar[0] < 150 && Math.abs(s1.mortar[0] - s1.mortar[1]) < 25 && s1.mortar[2] < s1.mortar[0] + 10, s1.mortar);
    const XY = (x, y) => ev(([x, y]) => { const E = window.imageEditorInstance.E, S = E.S, r = E.stage.getBoundingClientRect(); return [r.left + S.panX + x * S.zoom, r.top + S.panY + y * S.zoom]; }, [x, y]);
    const [ax, ay] = await XY(s1.cx, s1.cy); await p.mouse.click(ax, ay); await p.waitForTimeout(500);
    const hole = await ev((s1) => { const E = window.imageEditorInstance.E; return { removed: window.__fxL("Wall").styles.puzzle.removed, px: [...E.flatten().getContext("2d").getImageData(Math.round(s1.cx), Math.round(s1.cy), 1, 1).data] }; }, s1);
    check("a click on a stone takes it out: a clean hole (the blue below)", JSON.stringify(hole.removed) === JSON.stringify([s1.id]) && hole.px[2] === 255 && hole.px[0] === 0, hole);
    const bar = await ev(() => { const s = document.querySelector("#kxOpts [data-pzt]"); return s ? { opts: [...s.options].map((o) => o.value), mortar: !!document.querySelector('#kxOpts input[data-pz="mortar"]'), colour: !!document.querySelector('#kxOpts input[data-pz="stoneTint"]'), file: !!document.querySelector('#kxOpts [data-pzb="texfile"]') } : null; });
    check("the bar: Texture (granite, sandstone, slate + the document's other layers), 📂 Picture…, Mortar, Colour", bar && bar.opts.slice(0, 3).join() === "granite,sandstone,slate" && bar.opts.some((v) => /^L:\d+$/.test(v)) && bar.mortar && bar.colour && bar.file, bar);
    await ev(() => { const s = document.querySelector("#kxOpts [data-pzt]"), E = window.imageEditorInstance.E, C = E.S.layers.find((x) => x.name === "Checker"); s.value = "L:" + C.id; s.dispatchEvent(new Event("change")); });
    await p.waitForTimeout(600);
    // 3.333.0: a layer as the texture starts "as it is" (a stone photo behind) - this checks "each its own patch"
    await ev(() => { const m = document.querySelector("#kxOpts [data-pzm]"); m.value = "shuffle"; m.dispatchEvent(new Event("change")); });
    await p.waitForTimeout(600);
    const s2 = await ev((s1) => { const E = window.imageEditorInstance.E, L = window.__fxL("Wall"), gn = E.puzzle.genOf(L), F = E.flatten().getContext("2d"); let yel = 0, grn = 0, n = 0;
      for (const pc of gn.pieces) { if (pc.id === s1.id) continue; const d = F.getImageData(Math.round(pc.cx), Math.round(pc.cy), 1, 1).data; n++; if (d[0] > 150 && d[1] > 150 && d[2] < 110) yel++; else if (d[1] > d[0] + 40 && d[2] < 110) grn++; }
      return { texture: L.styles.puzzle.texture, name: L.styles.puzzle.texName, yel, grn, n }; }, s1);
    check("Texture = the Checker layer: the stones are cut from it (yellow and green stones), by the layer's id and name", s2.texture === "layer" && s2.name === "Checker" && s2.yel > 0 && s2.grn > 0 && s2.yel + s2.grn >= s2.n * 0.6, s2);
    const s3 = await ev(async () => {
      const E = window.imageEditorInstance.E, c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"); g.fillStyle = "#a020d0"; g.fillRect(0, 0, 64, 64);
      const img = new Image(); await new Promise((ok) => { img.onload = ok; img.src = c.toDataURL("image/png"); });
      E.puzzle.textureFromImage(img, "purple.png");
      const T = E.S.layers[0], L = window.__fxL("Wall"), gn = E.puzzle.genOf(L), pc = gn.pieces.find((q) => !L.styles.puzzle.removed.includes(q.id) && q.cx > 170 && q.cx < 430), d = E.flatten().getContext("2d").getImageData(Math.round(pc.cx), Math.round(pc.cy), 1, 1).data;
      return { first: T.name, hidden: T.visible === false, tex: L.styles.puzzle.texName, px: [...d] };
    });
    check("📂 a picture file: a hidden layer 'Stone texture - purple.png' at the bottom, and the stones are cut from it (purple)", s3.first === "Stone texture - purple.png" && s3.hidden && s3.tex === s3.first && s3.px[0] > 80 && s3.px[2] > 120 && s3.px[1] < 90, s3);
    await p.screenshot({ path: "/tmp/ie3332.png" });
    const pills = await ev(() => window.__pzBusy);
    check("the busy pill: cutting the stones, a stone out", ["🧩 Cutting the stones", "🧩 Taking the piece out"].every((w) => pills.includes(w)), pills);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
