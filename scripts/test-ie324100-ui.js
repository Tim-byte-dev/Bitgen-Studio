#!/usr/bin/env node
/* bitGen Studio 3.241.0 against the RUNNING app (+ a real browser): Tim's notes on 3.239 / 3.237 -
 *  "outline remains even when turned off in both places" - a shape layer's own path line is no longer drawn over it with Move;
 *  "add an input to its properties panel and top properties bar for number of points" - ✦ Points / ◇ Sharpness (⬠ Sides);
 *  "when a blend layer is clicked show the same tools as when it was first created" - a click on a blend = the Blend tool;
 *  "add input to blend properties both in the panel and top properties bar for steps" - ⇶ Steps in the top bar (+ Properties).
 * Screenshot /tmp/ie3241.png */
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
  const ev = (fn, a) => p.evaluate(fn, a);
  const XY = (x, y) => ev(([x, y]) => { const E = window.imageEditorInstance.E, S = E.S, r = E.stage.getBoundingClientRect(); return [r.left + S.panX + x * S.zoom, r.top + S.panY + y * S.zoom]; }, [x, y]);
  const drag = async (a, b2) => { const [x0, y0] = await XY(a[0], a[1]), [x1, y1] = await XY(b2[0], b2[1]); await p.mouse.move(x0, y0); await p.mouse.down(); await p.mouse.move(x1, y1, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(300); };
  const click = async (x, y) => { const [cx, cy] = await XY(x, y); await p.mouse.click(cx, cy); await p.waitForTimeout(350); };
  const set = async (sel, v) => { await ev(([sel, v]) => { const el = document.querySelector(sel); el.value = String(v); el.dispatchEvent(new Event("change")); }, [sel, v]); await p.waitForTimeout(350); };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.starNodes && window.imageEditorInstance.E.blend && window.imageEditorInstance.E.blend.toBlendTool, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(900, 500, "ie3241.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 900, 500); }); E.fitView && E.fitView(); E.S.cd.points = 5; E.S.cd.sharp = 53; E.setTool("cstar"); });
    await p.waitForTimeout(300);

    /* 1 a star, its outline off: no line drawn over it with the Move tool */
    await drag([60, 60], [360, 360]);
    await ev(() => window.imageEditorInstance.E.setTool("move"));   /* 3.243.0: the Star tool stays after drawing - pick the Move tool */
    await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(); E.setLayer(L, "red", (x) => { x.shape.fill = "#ff0000"; }); });
    await ev(() => { const c = document.getElementById("ppSSOn"); c.checked = false; c.dispatchEvent(new Event("change")); }); await p.waitForTimeout(300);
    const ov = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), a = L.shape.path.subs[0].pts[3], ovc = document.querySelector("#ieStage canvas:nth-of-type(2)") || [...document.querySelectorAll("#ieStage canvas")].pop();
      E.drawOverlay(); const og = E.ov || null; const c = og || [...document.querySelectorAll("canvas")].find((x) => x.width === E.S.w && x.height === E.S.h && x !== L.canvas && x.style && x.style.pointerEvents === "none");
      let blue = 0; if (c) { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 60 && d[i + 2] > 180 && d[i] < 90) blue++; }
      return { tool: E.S.tool, strokeOn: L.shape.strokeOn, blue, found: !!c }; });
    check("a red star, Stroke off in Properties, the Move tool on it: no outline in its pixels and no blue path line over it (only the 8 handles)", ov.tool === "move" && ov.strokeOn === false && ov.found && ov.blue < 400, ov);

    /* 2 ✦ Points in the top bar and in Properties */
    const bar = await ev(() => ({ n: document.getElementById("pbStN") && document.getElementById("pbStN").value, sh: document.getElementById("pbStSh") && document.getElementById("pbStSh").value, pn: document.getElementById("ppStN") && document.getElementById("ppStN").value, psh: !!document.getElementById("ppStSh") }));
    check("the picked star: ✦ Points 5 + ◇ Sharpness in the top bar, ✦ Star Points + Sharpness in Properties", bar.n === "5" && bar.sh === "53" && bar.pn === "5" && bar.psh, bar);
    const u0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await set("#pbStN", 7);
    const s1 = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(); return { n: L.shape.gen.points, N: L.shape.path.subs[0].pts.length, undo: E.S.undo.length, live: !!L.shape.gen, pn: document.getElementById("ppStN") && document.getElementById("ppStN").value }; });
    check("top bar ✦ 7: a 7-point star (14 nodes), still live, one undo step; Properties shows 7", s1.n === 7 && s1.N === 14 && s1.live && s1.undo === u0 + 1 && s1.pn === "7", s1);
    // an edited star (a node added on every side) keeps its edits when Properties sets 6
    await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), X = window.PCStar, g = JSON.parse(JSON.stringify(L.shape.gen)); g.frame = E.cdraw.frameNow(L.shape.gen, L.shape.path); E.vline.once("t", () => { L.shape.gen = X.insert(g, 0, 0.5); L.shape.path = E.cdraw.genPath(L.shape.gen); window.PCPath.syncShape(L.shape); E.D.rasterize(L); }); });
    await p.waitForTimeout(400);
    await set("#ppStN", 6);
    const s2 = await ev(() => { const L = window.imageEditorInstance.E.layer(); return { n: L.shape.gen.points, m: L.shape.gen.unit && L.shape.gen.unit.length, N: L.shape.path.subs[0].pts.length, top: document.getElementById("pbStN") && document.getElementById("pbStN").value }; });
    check("Properties ✦ 6 on an edited star: 6 points, the added node kept on every side (18 nodes); the top bar follows", s2.n === 6 && s2.m === 3 && s2.N === 18 && s2.top === "6", s2);
    await set("#pbStSh", 80);
    check("top bar ◇ Sharpness 80", await ev(() => window.imageEditorInstance.E.layer().shape.gen.sharp === 80));
    // a polygon: ⬠ Sides
    await ev(() => { const E = window.imageEditorInstance.E; E.S.cd.sides = 6; E.setTool("cpolygon"); });
    await drag([420, 300], [560, 440]);
    const pg = await ev(() => ({ tool: window.imageEditorInstance.E.S.tool, n: document.getElementById("pbStN") && document.getElementById("pbStN").value, sh: !!document.getElementById("pbStSh"), pp: document.getElementById("ppStRow") && document.getElementById("ppStRow").textContent }));
    check("a polygon: ⬠ Sides in the top bar (no Sharpness) and ⬠ Polygon Sides in Properties", pg.n === "6" && !pg.sh && /Sides/.test(pg.pp || ""), pg);
    await set("#pbStN", 8);
    check("⬠ 8: an octagon", await ev(() => { const L = window.imageEditorInstance.E.layer(); return L.shape.gen.sides === 8 && L.shape.path.subs[0].pts.length === 8; }));

    /* 3 a blend: a click with Move = the Blend tool; ⇶ Steps in the top bar + Properties */
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D; let A, B;
      E.structOp("shapes", () => { for (const [name, x, fill] of [["Red", 560, "#ff0000"], ["Blue", 780, "#0000ff"]]) { const L = E.makeLayer(name, S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x, y: 40, w: 80, h: 80, fill, fillOn: true }); D.rasterize(L); S.layers.push(L); if (name === "Red") A = L; else B = L; } });
      E.blend.create(A, B, 4); E.setTool("move"); E.renderOptions();
    });
    await p.waitForTimeout(400);
    await click(30, 470);                                              // away from everything: nothing picked
    await ev(() => window.imageEditorInstance.E.setTool("move")); await p.waitForTimeout(200);
    const stepX = await ev(() => { const L = window.imageEditorInstance.E.S.layers.find((x) => x.vblend); const v = L.vblend; return 600 + (820 - 600) * 0.4; });
    await click(stepX, 80);
    const b1 = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(); return { tool: E.S.tool, blend: !!(L && L.vblend), opts: !!document.getElementById("blN"), steps: document.getElementById("blN") && document.getElementById("blN").value }; });
    check("a click on the blend's steps with the Move tool: it is picked AND the Blend tool comes on - its bar as when it was made (Steps 4 …)", b1.tool === "blend" && b1.blend && b1.opts && b1.steps === "4", b1);
    const b2 = await ev(() => ({ top: document.getElementById("pbBlN") && document.getElementById("pbBlN").value, prop: document.getElementById("ppBlN") && document.getElementById("ppBlN").value, btn: !!document.getElementById("pbBlTool") }));
    check("⇶ Steps in the top bar (+ ⚙ Blend) and in Properties", b2.top === "4" && b2.prop === "4" && b2.btn, b2);
    const u1 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await set("#pbBlN", 9);
    const b3 = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((x) => x.vblend); return { steps: L.vblend.steps, undo: E.S.undo.length, bar: document.getElementById("blN") && document.getElementById("blN").value, prop: document.getElementById("ppBlN") && document.getElementById("ppBlN").value }; });
    check("top bar ⇶ 9: the blend has 9 steps (one step), the Blend bar and Properties follow", b3.steps === 9 && b3.undo === u1 + 1 && b3.bar === "9" && b3.prop === "9", b3);
    // a DRAG with the Move tool still moves it (no switch)
    await ev(() => window.imageEditorInstance.E.setTool("move")); await p.waitForTimeout(200);
    const x0 = await ev(() => window.imageEditorInstance.E.S.layers.find((x) => x.name === "Red").shape.x);
    await drag([stepX, 80], [stepX, 130]);
    const d1 = await ev(() => ({ tool: window.imageEditorInstance.E.S.tool, y: window.imageEditorInstance.E.S.layers.find((x) => x.name === "Red").shape.y }));
    check("a DRAG on the blend with the Move tool still moves it (the tool stays Move)", d1.tool === "move" && Math.abs(d1.y - 90) < 3, Object.assign({ x0 }, d1));
    // its Layers row clicked with no tool = the Blend tool
    await ev(() => { const E = window.imageEditorInstance.E; E.setTool("none"); const i = E.S.layers.findIndex((x) => x.name === "Red"); E.setActive(i); }); await p.waitForTimeout(200);
    const row = await ev(() => { const L = window.imageEditorInstance.E.S.layers.find((x) => x.vblend); const S = window.imageEditorInstance.E.S, r = [...document.querySelectorAll("#kxLayers .kxlayer")].find((el) => el.dataset && el.dataset.i === String(S.layers.indexOf(L)) && el.offsetParent); return r ? (() => { const b = r.getBoundingClientRect(); return [b.left + b.width * 0.6, b.top + b.height / 2]; })() : null; });
    if (row) { await p.mouse.click(row[0], row[1]); await p.waitForTimeout(400); }
    const r1 = await ev(() => ({ tool: window.imageEditorInstance.E.S.tool, blend: !!(window.imageEditorInstance.E.layer() || {}).vblend }));
    check("its Layers row clicked (no tool): the Blend tool on it", row && r1.tool === "blend" && r1.blend, Object.assign({ row }, r1));
    await ev(() => window.imageEditorInstance.E.drawOverlay()); await p.screenshot({ path: "/tmp/ie3241.png" });

    /* 4 right-click ▸ 🔁 Pattern ▸ Rectangular, then File ▸ New: the preview goes with its dialog */
    await ev(() => { const E = window.imageEditorInstance.E; E.setTool("move"); E.setActive(E.S.layers.findIndex((x) => x.name === "Polygon 1")); });
    await ev(() => window.imageEditorInstance.E.repeat.dialog()); await p.waitForTimeout(500);
    await ev(() => { const s = [...document.querySelectorAll(".kxdlg.pcd select")].find((x) => [...x.options].some((o) => o.value === "rect")); if (s) { s.value = "rect"; s.dispatchEvent(new Event("change", { bubbles: true })); s.dispatchEvent(new Event("input", { bubbles: true })); } });
    await p.waitForFunction(() => window.imageEditorInstance.E.repeat.previewing(), null, { timeout: 8000 }).catch(() => {});
    const pv0 = await ev(() => window.imageEditorInstance.E.repeat.previewing());
    const ovPx = () => ev(() => { const E = window.imageEditorInstance.E; E.drawOverlay(); const c = E.ov; if (!c) return -1; const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 100) n++; return n; });
    const px0 = await ovPx();
    await ev(() => window.imageEditorInstance.E.ui.run("file.new")); await p.waitForTimeout(500);
    const pv1 = await ev(() => ({ prev: window.imageEditorInstance.E.repeat.previewing(), dlgs: [...document.querySelectorAll(".kxdlg.pcd h4")].map((h) => h.textContent) }));
    await ev(() => { const ok = document.querySelector(".kxdlg.pcd .ok"); if (ok) ok.click(); }); await p.waitForTimeout(800);
    const px1 = await ovPx(), nd = await ev(() => ({ name: window.imageEditorInstance.E.S.name, layers: window.imageEditorInstance.E.S.layers.length }));
    check("right-click ▸ 🔁 Pattern ▸ Rectangular: its preview over the picture; File ▸ New's box takes the dialog's place - the preview goes (cancelled), the new document is clean", pv0 && px0 > 2000 && !pv1.prev && pv1.dlgs.some((t) => /New/.test(t)) && px1 < 2000 && px1 < px0 / 20 && nd.layers === 1, { pv0, px0, pv1, px1, nd });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: exception " + (e && e.stack || e)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
