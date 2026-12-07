#!/usr/bin/env node
/* bitGen Studio 3.91.0 against the RUNNING app (+ a real browser): the Interactive Fill's nodes on the canvas (a node per
 * stop, double-click adds, drag moves, a palette colour dragged onto the line adds one, a palette click colours the picked
 * node, Delete removes, the bar's type / transparency / repeat / reverse, a rectangular fill drawn); the rectangle's
 * property bar (corner type, relative corner scaling, rotation with live corners, mirror, outline width in pt); the ✒
 * Outline tool's flyout and the outline colour / arrowheads on the bar. Screenshots /tmp/fn391.png, /tmp/pb391.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.fillNodes && window.imageEditorInstance.E.outline, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, D = E.D;
      E.openDoc(600, 400, "fill391.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 400); });
      const R = E.makeLayer("Box", 600, 400, "shape"); R.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 100, y: 100, w: 400, h: 200, fill: "#3366cc", radii: [20, 20, 20, 20], radius: 20 });
      R.shape.fillGrad = { type: "linear", x0: 100, y0: 200, x1: 500, y1: 200, stops: [{ t: 0, c: "#ff0000", a: 1 }, { t: 1, c: "#0000ff", a: 1 }], c1: "#ff0000", c2: "#0000ff" };
      D.rasterize(R); E.addLayer(R, "t", false); E.setTool("gradient"); E.refresh(); E.renderOptions();
    });
    await p.waitForTimeout(400);
    const XY = (x, y) => ev(([x, y]) => { const E = window.imageEditorInstance.E, S = E.S, r = E.stage.getBoundingClientRect(); return [r.left + S.panX + x * S.zoom, r.top + S.panY + y * S.zoom]; }, [x, y]);
    const px = (x, y) => ev(([x, y]) => { const L = window.imageEditorInstance.E.layer(); return Array.from(L.canvas.getContext("2d").getImageData(x, y, 1, 1).data); }, [x, y]);
    const stops = () => ev(() => window.imageEditorInstance.E.layer().shape.fillGrad.stops.map((q) => [Math.round(q.t * 100), q.c, Math.round(q.a * 100)]));
    const bar0 = await ev(() => { const o = document.getElementById("pcFillNodes"); return o ? o.textContent : null; });
    check("the Gradient tool on a shape with a gradient: the bar has the fill's types and '2 nodes'", bar0 && /2 nodes/.test(bar0), bar0);
    // double-click the middle of the line = a new node (the colour that was there)
    let [cx, cy] = await XY(300, 200);
    await p.mouse.click(cx, cy); await p.waitForTimeout(60); await p.mouse.click(cx, cy); await p.waitForTimeout(300);
    let s1 = await stops();
    check("double-click on the line = a new node there, in the colour that was there (purple), picked", s1.length === 3 && Math.abs(s1[1][0] - 50) <= 2 && /^#(7f|80)00(7f|80)$/.test(s1[1][1]) && (await ev(() => window.imageEditorInstance.E.fillNodes.selected())) === 1, s1);
    // drag it to 25 % (3.241.0: a pause past the double-click time first - a press right after the double-click is a double-click on the node = delete)
    await p.waitForTimeout(700);
    await p.mouse.move(cx, cy); await p.mouse.down(); const [qx] = await XY(200, 200); for (let k = 1; k <= 8; k++) await p.mouse.move(cx + (qx - cx) * k / 8, cy); await p.mouse.up(); await p.waitForTimeout(300);
    s1 = await stops();
    check("drag the node along the line = its place (25 %), one undo step", Math.abs(s1[1][0] - 25) <= 2, s1);
    // the palette: a click colours the picked node
    await ev(() => { const b = document.querySelector('#pcPalChips .c[data-c="#00ff00"]') || [...document.querySelectorAll("#pcPalChips .c")].find((x) => /^#[0-9a-f]{6}$/i.test(x.dataset.c) && x.dataset.c.toLowerCase() !== "#ffffff"); window.__chip = b.dataset.c.toLowerCase(); b.click(); });
    await p.waitForTimeout(300);
    s1 = await stops(); const chip = await ev(() => window.__chip);
    check("a palette colour clicked with a node picked colours that node (the fill stays a gradient)", s1.length === 3 && s1[1][1] === chip, { s1, chip });
    // the bar: transparency 50 % on the node
    await ev(() => { const a = document.getElementById("fnA"); a.value = "50"; a.dispatchEvent(new Event("change")); }); await p.waitForTimeout(250);
    s1 = await stops();
    check("the bar's Transp. = the picked node's transparency (50 %)", s1[1][2] === 50, s1);
    // a palette colour dragged onto the line at 75 % = a new node in that colour
    const chipBox = await ev(() => { const b = [...document.querySelectorAll("#pcPalChips .c")].find((x) => /^#[0-9a-f]{6}$/i.test(x.dataset.c) && !["#ffffff", "#000000", window.__chip].includes(x.dataset.c.toLowerCase())); window.__chip2 = b.dataset.c.toLowerCase(); const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    const [dx, dy] = await XY(400, 200);
    await p.mouse.move(chipBox[0], chipBox[1]); await p.mouse.down(); for (let k = 1; k <= 12; k++) await p.mouse.move(chipBox[0] + (dx - chipBox[0]) * k / 12, chipBox[1] + (dy - chipBox[1]) * k / 12); await p.mouse.up(); await p.waitForTimeout(400);
    s1 = await stops(); const chip2 = await ev(() => window.__chip2);
    check("a palette colour DRAGGED onto the line = a new node there in that colour (the fill not replaced)", s1.length === 4 && Math.abs(s1[2][0] - 75) <= 2 && s1[2][1] === chip2, { s1, chip2 });
    await p.screenshot({ path: "/tmp/fn391.png" }); await p.screenshot({ path: "/tmp/fn391z.png", clip: { x: (await XY(80, 160))[0], y: (await XY(80, 160))[1], width: (await XY(520, 240))[0] - (await XY(80, 160))[0], height: (await XY(520, 240))[1] - (await XY(80, 160))[1] } });
    // Delete removes the picked node
    await p.locator("#ieStage").focus().catch(() => {}); await ev(() => { const E = window.imageEditorInstance.E; E.fillNodes.select(2); }); await p.keyboard.press("Delete"); await p.waitForTimeout(250);
    s1 = await stops();
    check("Delete = the picked node goes (the ends stay)", s1.length === 3 && s1[0][1] === "#ff0000" && s1[2][1] === "#0000ff", s1);
    // reverse, rectangular + mirror drawn
    await ev(() => document.getElementById("fnRev").click()); await p.waitForTimeout(250);
    s1 = await stops();
    check("⇄ Reverse = the stops the other way round", s1[0][1] === "#0000ff" && s1[2][1] === "#ff0000", s1);
    await ev(() => { document.querySelector('[data-fty="rectangular"]').click(); }); await p.waitForTimeout(250);
    await ev(() => { const r = document.getElementById("fnR"); r.value = "mirror"; r.dispatchEvent(new Event("change")); }); await p.waitForTimeout(300);
    const rect = await ev(() => { const s = window.imageEditorInstance.E.layer().shape.fillGrad; return { type: s.type, repeat: s.repeat }; });
    const a1 = await px(110, 200), a2 = await px(110, 120), a3 = await px(180, 200);
    const same = (u, v) => u.every((x, k) => Math.abs(x - v[k]) <= 6);
    check("Rectangular + Mirror: drawn pixel by pixel - (110, 120) is on the same rectangle round the start as (180, 200), not as (110, 200)", rect.type === "rectangular" && rect.repeat === "mirror" && same(a2, a3) && !same(a1, a2), { rect, a1, a2, a3 });
    const und = await ev(() => { const E = window.imageEditorInstance.E; E.undo(); E.undo(); return E.layer().shape.fillGrad.type; });
    check("Ctrl+Z steps back through them (the type linear again)", und === "linear", und);
    /* ---- the rectangle's property bar */
    await ev(() => { const E = window.imageEditorInstance.E; E.setTool("move"); E.propbar.render(); }); await p.waitForTimeout(300);
    const bar = await ev(() => ({ cs: [...document.querySelectorAll("[data-pbcs]")].map((x) => x.dataset.pbcs), rs: !!document.getElementById("pbRS"), a: !!document.getElementById("pbA"), mh: !!document.getElementById("pbMH"), ou: document.getElementById("pbOU") && [...document.getElementById("pbOU").options].map((o) => o.value), oc: !!document.getElementById("pbOC"), pen: !!document.getElementById("pbPen") }));
    check("a rectangle picked: the bar has ◜ ◠ ◣ corner types, ⇲ relative scaling, ∠ angle, ⇆ ⇅ mirror, the width unit (px / pt / mm), the outline colour and 🖋", bar.cs.join() === "round,scallop,chamfer" && bar.rs && bar.a && bar.mh && bar.ou && bar.ou.join() === "px,pt,mm" && bar.oc && bar.pen, bar);
    await ev(() => document.querySelector('[data-pbcs="chamfer"]').click()); await p.waitForTimeout(300);
    const ch = await ev(() => { const s = window.imageEditorInstance.E.layer().shape; return { kind: s.kind, gen: s.gen && s.gen.type, style: s.gen && s.gen.style, corners: s.gen && s.gen.corners }; });
    const corner = await px(102, 102);
    check("◣ Chamfer: the Shape-tool rectangle becomes a live one with chamfered corners (the corner pixel is empty)", ch.gen === "rect" && ch.style === "chamfer" && ch.corners.join() === "20,20,20,20" && corner[3] === 0, { ch, corner });
    await ev(() => { const w = document.getElementById("pbW"); w.value = "200"; w.dispatchEvent(new Event("change")); }); await p.waitForTimeout(300);
    const rs = await ev(() => { const s = window.imageEditorInstance.E.layer().shape; return { gen: s.gen && s.gen.type, corners: s.gen && s.gen.corners }; });
    check("W 400 → 200 with 🔒 and ⇲ relative scaling: still a live rectangle, its corners halved (10)", rs.gen === "rect" && rs.corners.every((v) => Math.abs(v - 10) < 0.01), rs);
    await ev(() => { const a = document.getElementById("pbA"); a.value = "30"; a.dispatchEvent(new Event("change")); }); await p.waitForTimeout(300);
    const ro = await ev(() => { const L = window.imageEditorInstance.E.layer(), s = L.shape; return { gen: s.gen && s.gen.type, rot: s.gen && Math.round(-s.gen.frame.rot * 180 / Math.PI), style: s.gen && s.gen.style, a: document.getElementById("pbA").value }; });
    check("∠ 30°: the rectangle turns and stays live (its chamfered corners kept), the bar shows 30", ro.gen === "rect" && ro.rot === 30 && ro.style === "chamfer" && +ro.a === 30, ro);
    await ev(() => document.getElementById("pbMH").click()); await p.waitForTimeout(300);
    const mh = await ev(() => { const s = window.imageEditorInstance.E.layer().shape; return Math.round(-s.gen.frame.rot * 180 / Math.PI); });
    check("⇆ Mirror: a turned rectangle mirrored (its angle −30), still live", mh === -30, mh);
    // the outline width in pt
    await ev(() => { const u = document.getElementById("pbOU"); u.value = "pt"; u.dispatchEvent(new Event("change")); }); await p.waitForTimeout(200);
    await ev(() => { const w = document.getElementById("pbOW"); w.value = "3"; w.dispatchEvent(new Event("change")); }); await p.waitForTimeout(250);
    const ow = await ev(() => { const s = window.imageEditorInstance.E.layer().shape; return { w: s.strokeW, on: s.strokeOn, shown: document.getElementById("pbOW").value }; });
    check("the outline width in pt: 3 pt = 4 px at 96 dpi (shown as 3)", ow.on && Math.abs(ow.w - 4) < 0.01 && +ow.shown === 3, ow);
    await ev(() => { const c = document.getElementById("pbOC"); c.value = "#ff8800"; c.dispatchEvent(new Event("change")); }); await p.waitForTimeout(250);
    const oc = await ev(() => window.imageEditorInstance.E.layer().shape.stroke);
    check("the bar's outline colour swatch", oc === "#ff8800", oc);
    await p.screenshot({ path: "/tmp/pb391.png" });
    /* ---- ✒ the Outline tool */
    // 3.134.0: no ✒ button on the tool column any more (Tim: "remove outline pen from left toolbox") - its flyout opened by code
    check("3.134.0: the Outline button is not on the left toolbox", await ev(() => !document.getElementById("pcOutlineTool")));
    await ev(() => window.imageEditorInstance.E.outline.open()); await p.waitForTimeout(200);
    const fly = await ev(() => [...document.querySelectorAll("#pcOutlineFly [data-o]")].map((d) => d.dataset.o));
    check("✒ the Outline tool's flyout: Outline Pen, Outline Colour, No outline, Hairline … 24 pt", fly.join() === "pen,colour,none,whair,w0.5,w1,w2,w4,w8,w16,w24", fly);
    await p.click('#pcOutlineFly [data-o="w8"]'); await p.waitForTimeout(250);
    const w8 = await ev(() => window.imageEditorInstance.E.layer().shape.strokeW);
    check("…8 pt = 10.67 px on the picked shape", Math.abs(w8 - 10.67) < 0.01, w8);
    // an open line: arrowheads on the bar
    await ev(() => { const E = window.imageEditorInstance.E, D = E.D, L = E.makeLayer("Line", 600, 400, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "line", x: 50, y: 350, w: 300, h: 0, strokeOn: true, strokeW: 3, stroke: "#000000" }); D.rasterize(L); E.addLayer(L, "t", false); E.refresh(); E.propbar.render(); });
    await p.waitForTimeout(300);
    const has = await ev(() => !!document.getElementById("pbAE"));
    await ev(() => { const s = document.getElementById("pbAE"); if (s) { s.value = "arrow"; s.dispatchEvent(new Event("change")); } }); await p.waitForTimeout(250);
    const ae = await ev(() => { const s = window.imageEditorInstance.E.layer().shape; return s.line && s.line.end; });
    check("an open line: start / end arrowheads on the bar (End = Arrow)", has && ae === "arrow", { has, ae });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
