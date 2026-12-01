#!/usr/bin/env node
/* bitGen Studio 3.96.0 against the RUNNING app (+ a real browser): text by hand - the Shape tool on a text shows a node per
 * letter; one dragged moves only that letter (sideways + up), a box picks several, the bar turns them, ⟲ puts them back;
 * the ⇔ handle widens the letter spacing, ⇕ the line spacing; a paragraph text's drop cap (3 lines) and a numbered list
 * from the property bar; the path text's Distance. Screenshot /tmp/th396.png */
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
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.textHand, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, D = E.D;
      E.openDoc(700, 420, "text396.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 700, 420); });
      const L = E.makeLayer("Word", 700, 420, "text"); L.text = Object.assign({}, D.TEXT_DEFAULT, { str: "HAND", font: "DejaVu Sans", size: 60, x: 60, y: 40, color: "#000000" });
      D.rasterize(L); E.addLayer(L, "t", false); E.setTool("shapetool"); E.renderOptions(); E.refresh();
    });
    await p.waitForTimeout(400);
    const XY = (x, y) => ev(([x, y]) => { const E = window.imageEditorInstance.E, S = E.S, r = E.stage.getBoundingClientRect(); return [r.left + S.panX + x * S.zoom, r.top + S.panY + y * S.zoom]; }, [x, y]);
    const N = () => ev(() => { const E = window.imageEditorInstance.E, n = E.textHand.nodes(E.layer()); return { list: n.list.map((q) => ({ i: q.i, px: q.px, py: q.py, ch: q.ch })), hT: n.hT, hL: n.hL }; });
    const runs = () => ev(() => JSON.parse(JSON.stringify(window.imageEditorInstance.E.layer().text.runs || [])));
    async function drag(x0, y0, x1, y1, mods) { const [a, b2] = await XY(x0, y0), [c, d] = await XY(x1, y1); if (mods) await p.keyboard.down(mods); await p.mouse.move(a, b2); await p.mouse.down(); for (let k = 1; k <= 8; k++) await p.mouse.move(a + (c - a) * k / 8, b2 + (d - b2) * k / 8); await p.mouse.up(); if (mods) await p.keyboard.up(mods); await p.waitForTimeout(300); }
    let n = await N();
    check("the Shape tool on a text: a node at the foot of each letter (H A N D) + the ⇔ / ⇕ spacing handles", n.list.length === 4 && n.list.map((q) => q.ch).join("") === "HAND" && n.hT && n.hL && n.list[1].px > n.list[0].px, n.list.map((q) => q.ch));
    const before = await ev(() => { const L = window.imageEditorInstance.E.layer(); return L.canvas.getContext("2d").getImageData(0, 0, 700, 420).data.reduce((a, v, i) => (i % 4 === 3 && v ? a + 1 : a), 0); });
    // drag the A up and right
    const A = n.list[1];
    await drag(A.px, A.py, A.px + 12, A.py - 20);
    let r = await runs();
    const aR = r.find((x) => x.s === 1 && x.e === 2);
    check("drag the A's node: only the A moves (dx 12, baseline +20), the others stay", aR && Math.abs(aR.dx - 12) < 1 && Math.abs(aR.baseline - 20) < 1 && r.length === 1, r);
    n = await N();
    check("…its node follows it; H, N, D where they were", Math.abs(n.list[1].px - (A.px + 12)) < 1 && Math.abs(n.list[1].py - (A.py - 20)) < 1 && Math.abs(n.list[2].py - A.py) < 0.5, n.list);
    // a box round N and D, then turn them on the bar
    const nd = n.list.slice(2);
    await drag(nd[0].px - 8, nd[0].py - 70, nd[1].px + 30, nd[1].py + 10);
    const picked = await ev(() => window.imageEditorInstance.E.textHand.picked());
    check("a box dragged round N and D picks them", picked.join() === "2,3", picked);
    await ev(() => { const x = document.getElementById("thRot"); x.value = "20"; x.dispatchEvent(new Event("change")); }); await p.waitForTimeout(250);
    r = await runs();
    check("the bar's ∠ 20: N and D turned on their spot", r.some((x) => x.s <= 2 && x.e >= 4 && x.rot === 20) || (r.filter((x) => x.rot === 20).length >= 1 && r.filter((x) => x.rot === 20).reduce((a, x) => a + x.e - x.s, 0) === 2), r);
    await p.screenshot({ path: "/tmp/th396.png" });
    const after = await ev(() => { const L = window.imageEditorInstance.E.layer(); return L.canvas.getContext("2d").getImageData(0, 0, 700, 420).data.reduce((a, v, i) => (i % 4 === 3 && v ? a + 1 : a), 0); });
    check("…drawn (still about the same ink)", Math.abs(after - before) / before < 0.25 && after > 0, { before, after });
    await ev(() => document.getElementById("thAll").click()); await p.waitForTimeout(250);
    r = await runs();
    check("⟲ All letters: back to their places", r.length === 0, r);
    // the spacing handles
    n = await N();
    const tr0 = await ev(() => window.imageEditorInstance.E.layer().text.tracking || 0);
    await drag(n.hT.x, n.hT.y, n.hT.x + 60, n.hT.y);
    const tr1 = await ev(() => window.imageEditorInstance.E.layer().text.tracking || 0);
    check("⇔ dragged 60 px right: wider letter spacing (60 / 3 gaps / 60 px em = +333)", tr1 > tr0 + 300 && tr1 < tr0 + 360, { tr0, tr1 });
    await ev(() => { const E = window.imageEditorInstance.E; E.setLayer(E.layer(), "t", (x) => { x.text.str = "HAND\nMADE"; }); }); await p.waitForTimeout(200);
    n = await N();
    const ld0 = await ev(() => window.imageEditorInstance.E.layer().text.leading || 1.2);
    await drag(n.hL.x, n.hL.y, n.hL.x, n.hL.y + 30);
    const ld1 = await ev(() => window.imageEditorInstance.E.layer().text.leading);
    check("⇕ dragged 30 px down: the line spacing grows (× 1.2 → 1.7)", Math.abs(ld1 - (ld0 + 0.5)) < 0.02, { ld0, ld1 });
    // drop cap + list on a paragraph text
    await ev(() => {
      const E = window.imageEditorInstance.E, D = E.D, L = E.makeLayer("Para", 700, 420, "text");
      L.text = Object.assign({}, D.TEXT_DEFAULT, { str: "Once upon a time there was a small studio that drew letters by hand and made them dance on the page.", font: "DejaVu Sans", size: 20, x: 380, y: 40, box: { w: 280, h: 300 } });
      D.rasterize(L); E.addLayer(L, "t", false); E.setTool("move"); const ob = document.getElementById("pcObjBar"); ob.dataset.lid = ""; E.propbar.render();
    });
    await p.waitForTimeout(300);
    const has = await ev(() => !!document.getElementById("thDrop") && !document.getElementById("thDrop").disabled && !!document.getElementById("thList"));
    await ev(() => { const s = document.getElementById("thDrop"); s.value = "3"; s.dispatchEvent(new Event("change")); }); await p.waitForTimeout(300);
    const dc = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), Lo = window.PCRuns.layout(L.text, null); return { dc: Lo.dc && { n: Lo.dc.n, size: Math.round(Lo.dc.size) }, x0: Math.round(Lo.lines[0].x), x3: Math.round(Lo.lines[3] ? Lo.lines[3].x : -1) }; });
    const big = await ev(() => { const L = window.imageEditorInstance.E.layer(), d = L.canvas.getContext("2d").getImageData(380, 40, 40, 70).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 100) n++; return n; });
    check("¶ Drop cap 3 lines (the property bar): the O three lines tall, the first 3 lines moved in, the 4th back at the edge, drawn", has && dc.dc && dc.dc.n === 3 && dc.dc.size > 60 && dc.x0 > 400 && dc.x3 === 380 && big > 400, { has, dc, big });
    await ev(() => { const E = window.imageEditorInstance.E; E.setLayer(E.layer(), "t", (x) => { x.text.str = "Brushes\nPens\nPaper"; delete x.text.dropcap; }); const ob = document.getElementById("pcObjBar"); ob.dataset.lid = ""; E.propbar.render(); });
    await p.waitForTimeout(200);
    await ev(() => { const s = document.getElementById("thList"); s.value = "number"; s.dispatchEvent(new Event("change")); }); await p.waitForTimeout(300);
    const li = await ev(() => { const L = window.imageEditorInstance.E.layer(), Lo = window.PCRuns.layout(L.text, null); return Lo.lines.map((l) => [l.mark, Math.round(l.x)]); });
    check("List ▸ 1. Numbers: each paragraph with its number, the words moved in by the indent", li.length === 3 && li.map((x) => x[0]).join() === "1.,2.,3." && li.every((x) => x[1] === 380 + 26), li);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
