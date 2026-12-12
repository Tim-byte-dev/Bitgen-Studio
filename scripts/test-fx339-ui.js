#!/usr/bin/env node
/* bitGen Studio 3.339.0 against the RUNNING app (+ a real browser): holes that show the picture, 🪟 a mosaic of a picture, 💥 shattered
 * glass, 🔫 bullet holes, the FX tool group. Tim: "with the stained glass in image-editor, when a piece is removed show the layer behind it,
 * same with stone wall ... a button to input image or vector to stained glass properties, and the stained glass will become a mosaic of
 * that picture, still showing whatever layer is under it ... shattered glass with hole(adjustable) and add bullet holes common items for
 * movie making, we add them to a dropdown in puzzles (change the group to FX". A red layer behind a blue -> green picture; the effects on
 * the picture itself (his case). Screenshot /tmp/fx339.png */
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
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.puzzle && window.PCPuzzle && window.PCPuzzle.layerCanvas, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => { try { Object.keys(localStorage).filter((k) => /^pc\.pz\./.test(k)).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* fine */ } window.imageEditorInstance.E.setFull(true); }); await p.waitForTimeout(800);
    await ev(() => { window.__busy = []; const H = window.H3Busy; if (H && H.heavy) { const o = H.heavy.bind(H); H.heavy = (w, f) => { window.__busy.push(w); return o(w, f); }; } });
    // a red layer BEHIND, the picture on top (a blue -> green gradient): Tim's case - the effect on the picture itself
    const setup = (name) => ev((name) => {
      const E = window.imageEditorInstance.E;
      E.openDoc(600, 400, name, (g) => { g.fillStyle = "#ff0000"; g.fillRect(0, 0, 600, 400); });
      const L = E.makeLayer("Picture", 600, 400, "pixel"), g = L.canvas.getContext("2d"), gr = g.createLinearGradient(0, 0, 600, 0); gr.addColorStop(0, "#0000ff"); gr.addColorStop(1, "#00ff00"); g.fillStyle = gr; g.fillRect(0, 0, 600, 400);
      E.addLayer(L, "picture"); E.setActive(E.S.layers.indexOf(L)); E.setTool("puzzle"); E.renderOptions();
    }, name);
    const pix = (x, y) => ev(([x, y]) => [...window.imageEditorInstance.E.flatten().getContext("2d").getImageData(Math.round(x), Math.round(y), 1, 1).data], [x, y]);
    const want = (x) => [0, Math.round(255 * x / 600), Math.round(255 - 255 * x / 600)];
    const near = (a, b, d) => Math.abs(a[0] - b[0]) <= d && Math.abs(a[1] - b[1]) <= d && Math.abs(a[2] - b[2]) <= d;
    for (const look of ["glass", "stone"]) {
      await setup("fx339-" + look + ".png");
      const pc = await ev((look) => { const E = window.imageEditorInstance.E, L = E.layer(); E.puzzle.apply(L, { look, rows: 3, cols: 4, hole: "" }); const pc = E.puzzle.genOf(L).pieces[5]; E.puzzle.toggle(L, pc.id); E.renderOptions(); return { cx: pc.cx, cy: pc.cy, hole: E.puzzle.of(L).hole }; }, look);
      await p.waitForTimeout(400);
      const a = await pix(pc.cx, pc.cy);
      check(`${look === "glass" ? "🪟 stained glass" : "🧱 stone wall"}: a piece taken out shows the PICTURE under it (not the background, not transparent - not white when saved)`, pc.hole === "picture" && near(a, want(pc.cx), 4), { a, want: want(pc.cx), hole: pc.hole });
      await ev(() => { const s = document.querySelector("#kxOpts [data-pzh]"); s.value = "clear"; s.dispatchEvent(new Event("change")); }); await p.waitForTimeout(500);
      const b2 = await pix(pc.cx, pc.cy);
      check(`...Hole ◌ see-through on the bar: the hole shows the layer under it (red)`, near(b2, [255, 0, 0], 3), b2);
    }
    await setup("fx339-mosaic.png");
    await ev(async () => {
      const E = window.imageEditorInstance.E, L = E.layer(); E.puzzle.apply(L, { look: "glass", rows: 4, cols: 5, glass: 60, hole: "clear" });   // 3.342.0: Behind ◌ = the layers under it (the default sits on its own picture)
      const c = document.createElement("canvas"); c.width = 300; c.height = 200; const g = c.getContext("2d"); g.fillStyle = "#ffff00"; g.fillRect(0, 0, 150, 200); g.fillStyle = "#ff00ff"; g.fillRect(150, 0, 150, 200);
      const img = new Image(); await new Promise((r) => { img.onload = r; img.src = c.toDataURL(); }); E.puzzle.mosaicFromImage(img, "two.png"); E.renderOptions();
    });
    await p.waitForTimeout(500);
    const m = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), gn = E.puzzle.genOf(L), F = E.flatten().getContext("2d"), px = (x, y) => [...F.getImageData(Math.round(x), Math.round(y), 1, 1).data];
      const left = gn.pieces.filter((q) => q.bb[2] < 270), right = gn.pieces.filter((q) => q.bb[0] > 330);
      return { layer: E.puzzle.of(L).mosaicLayer, hidden: !E.S.layers.find((x) => x.id === E.puzzle.of(L).mosaicLayer).visible, L: px(left[0].cx, left[0].cy), R: px(right[0].cx, right[0].cy), btn: (document.querySelector('#kxOpts [data-pzb="mosaic"]') || {}).textContent, off: !!document.querySelector('#kxOpts [data-pzb="mosaicoff"]') }; });
    // Glass 60 %: 0.6 x the pane's colour + 0.4 x the red under it
    check("🪟 🎨 Mosaic picture (a yellow | magenta picture): it comes in as a hidden layer; panes on its left are yellow, on its right magenta - with Behind ◌ see-through to the red layer under the glass",
      m.layer > 0 && m.hidden && near(m.L, [255, 0.6 * 255, 0], 12) && near(m.R, [255, 0, 0.6 * 255], 12) && /two/.test(m.btn) && m.off, m);
    // 3.342.0: the default, Behind 🖼 = the glass sits ON its own picture (Tim: "it doesn't show the layer under"): the picture stays solid under the panes
    await ev(() => { const s = document.querySelector("#kxOpts [data-pzh]"); s.value = "picture"; s.dispatchEvent(new Event("change")); }); await p.waitForTimeout(500);
    const m2 = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), gn = E.puzzle.genOf(L), px = (c, x, y) => [...c.getContext("2d").getImageData(Math.round(x), Math.round(y), 1, 1).data];
      const q = gn.pieces.filter((x) => x.bb[2] < 270)[0], cut = window.PCPuzzle.cutContent({ newCanvas: (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; } }, L, L.canvas, E.puzzle.of(L), 600, 400);
      return { label: document.querySelector("#kxOpts [data-pzh]").closest("label").textContent.trim().slice(0, 6), hole: E.puzzle.of(L).hole, a: px(cut, q.cx, q.cy)[3], f: px(E.flatten(), q.cx, q.cy), x: q.cx }; });
    const pic = want(m2.x), exp = [0.6 * 255 + 0.4 * pic[0], 0.6 * 255 + 0.4 * pic[1], 0.4 * pic[2]];
    check("…Behind 🖼 the picture (the default): the glass sits ON the layer's own picture - the layer stays solid (nothing turns transparent / white when saved), the picture shows through the panes at 100 - Glass %",
      m2.label === "Behind" && m2.hole === "picture" && m2.a === 255 && near(m2.f, exp, 14), { m2, exp });
    await ev(() => document.querySelector('#kxOpts [data-pzb="mosaicoff"]').click()); await p.waitForTimeout(500);
    check("...✕ = no mosaic picture (the panes tinted again)", (await ev(() => window.imageEditorInstance.E.puzzle.of(window.imageEditorInstance.E.layer()).mosaicLayer)) === 0);
    await setup("fx339-shatter.png");
    const fx0 = await ev(() => { const s = document.querySelector("#kxOpts [data-pzfx]"); return s ? [...s.options].map((o) => o.value).join() : null; });
    check("the bar's FX dropdown: 💥 Shattered glass, 🔫 Bullet holes", fx0 === ",shatter,cobweb,bullets" /* 3.345.0: + 🕸 */, fx0);
    await ev(() => { const s = document.querySelector("#kxOpts [data-pzfx]"); s.value = "shatter"; s.dispatchEvent(new Event("change")); }); await p.waitForTimeout(300);
    await ev(() => window.imageEditorInstance.E.tools.puzzle.down({}, 300, 200)); await p.waitForTimeout(600);
    const s1 = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), o = E.puzzle.of(L); return { look: o && o.look, n: E.puzzle.genOf(L).pieces.length, hole: o.hole, size: !!document.querySelector('#kxOpts input[data-pz="holeSize"]'), imp: !!document.querySelector('#kxOpts [data-pzb="impact"]') }; });
    check("💥 FX ▸ Shattered glass, then a click on the layer: it shatters (rings x cracks of shards round a hole); Hole % and ◎ Impact point on the bar", s1.look === "shatter" && s1.n > 20 && s1.hole === "picture" && s1.size && s1.imp, s1);
    const c1 = await pix(300, 200);
    check("...the hole at the impact shows the picture (a clean hole)", near(c1, want(300), 4), c1);
    await ev(() => document.querySelector('#kxOpts [data-pzb="impact"]').click()); await p.waitForTimeout(200);
    await ev(() => window.imageEditorInstance.E.tools.puzzle.down({}, 150, 100)); await p.waitForTimeout(600);
    const s2 = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), g = E.puzzle.genOf(L); return { imp: E.puzzle.of(L).impact, hc: [g.pieces[0].cx, g.pieces[0].cy] }; });
    check("...◎ Impact point, then a click: the break moves there", Math.abs(s2.hc[0] - 150) < 12 && Math.abs(s2.hc[1] - 100) < 12, s2);
    const shard = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), g = E.puzzle.genOf(L), q = g.pieces.find((q) => q.r === 2 && q.cx > 100 && q.cx < 500 && q.cy > 30 && q.cy < 370); E.tools.puzzle.down({}, q.cx, q.cy); return { id: q.id, cx: q.cx, cy: q.cy }; });
    await p.waitForTimeout(600);
    const s3 = await ev((id) => window.imageEditorInstance.E.puzzle.of(window.imageEditorInstance.E.layer()).removed.includes(id), shard.id);
    check("...a click on a shard knocks it out (and the hole there shows the picture)", s3 && near(await pix(shard.cx, shard.cy), want(shard.cx), 6), shard);
    await setup("fx339-bullets.png");
    await ev(() => { const s = document.querySelector("#kxOpts [data-pzfx]"); s.value = "bullets"; s.dispatchEvent(new Event("change")); }); await p.waitForTimeout(300);
    await ev(() => window.imageEditorInstance.E.tools.puzzle.down({}, 300, 200)); await p.waitForTimeout(500);
    await ev(() => window.imageEditorInstance.E.tools.puzzle.down({}, 200, 120)); await p.waitForTimeout(500);
    await ev(() => window.imageEditorInstance.E.tools.puzzle.down({}, 420, 260)); await p.waitForTimeout(500);
    const b1 = await ev(() => { const E = window.imageEditorInstance.E, o = E.puzzle.of(E.layer()); return { look: o.look, n: o.holes.length, hole: o.hole, clear: !!document.querySelector('#kxOpts [data-pzb="clearholes"]') }; });
    const hp = await pix(200, 120);
    check("🔫 FX ▸ Bullet holes: the first click makes the layer ready, each next click a bullet hole (2 holes) - dark in the middle, ↺ Clear holes on the bar", b1.look === "bullets" && b1.n === 2 && b1.hole === "dark" && hp[0] < 40 && hp[1] < 40 && hp[2] < 40 && b1.clear, { b1, hp });
    await ev(() => window.imageEditorInstance.E.tools.puzzle.down({}, 201, 121)); await p.waitForTimeout(500);
    check("...a click on a hole takes it away", (await ev(() => window.imageEditorInstance.E.puzzle.of(window.imageEditorInstance.E.layer()).holes.length)) === 1);
    await ev(() => { const s = document.querySelector("#kxOpts [data-pzh]"); s.value = "clear"; s.dispatchEvent(new Event("change")); }); await p.waitForTimeout(500);
    const hc = await pix(420, 260);
    check("...Hole ◌ see-through: the hole shows the layer under it (red)", near(hc, [255, 0, 0], 3), hc);
    await p.screenshot({ path: "/tmp/fx339.png" });
    await ev(() => document.querySelector('#kxOpts [data-pzb="clearholes"]').click()); await p.waitForTimeout(500);
    check("...↺ Clear holes: none left", (await ev(() => window.imageEditorInstance.E.puzzle.of(window.imageEditorInstance.E.layer()).holes.length)) === 0);
    const busyW = await ev(() => window.__busy.join(" | "));
    check("each wait has its busy pill (holes, shattering, bullet holes, the mosaic)", /Redrawing the holes/.test(busyW) && /Shattering the glass/.test(busyW) && /Making a bullet hole/.test(busyW) && /Clearing the bullet holes/.test(busyW), busyW);
    const gr = await ev(() => { const b = document.querySelector('.ietool[data-group="g"]'); b.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })); const hd = document.querySelector(".pcfly .pcflyhd"); const r = { name: b.dataset.groupName, title: b.title, hd: hd && hd.textContent }; document.body.click(); return r; });
    check("the G tool group is named FX: its tooltip, the flyout's heading (the key is still G)", gr.name === "FX" && /^FX ▸ /.test(gr.title) && /\(G, Shift\+G cycles/.test(gr.title) && gr.hd === "FX", gr);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
