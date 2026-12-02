#!/usr/bin/env node
/* bitGen Studio 3.118.0 against the RUNNING app (+ a real browser): Recolor Artwork - the picture's colours in the window; the
 * Hue slider recolours live (no undo step), Cancel = as it was; Reduce to 2; a mouse drag on the wheel turns all the linked
 * colours; ✨ Ask with no LLM here = the ⬇ Download / Cancel box (Cancel = nothing asked); with palettes back from the LLM a
 * click maps them darkest to darkest; ✔ Apply = one undo step; only the picked layers when some are picked.
 * Screenshot /tmp/rc3118.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.recolor, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      E.openDoc(700, 400, "rc3118.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 700, 400); });
      E.structOp("layers", () => {
        const mk = (n, kind, x, c) => { const R = E.makeLayer(n, S.w, S.h, "shape"); R.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind, x, y: 80, w: 160, h: 160, fill: c, fillOn: true, stroke: "#000000", strokeW: 3, strokeOn: true, radius: 0, radii: null }); D.rasterize(R); S.layers.push(R); return R; };
        mk("Red", "rect", 40, "#e02020"); mk("Dark red", "ellipse", 260, "#a01818"); mk("Blue", "rect", 480, "#2040e0");
        S.picks = []; S.active = 0;   // the background: nothing with colours picked = the whole picture
      });
    });
    const px = (pts) => ev((pts) => { const g = window.imageEditorInstance.E.flatten().getContext("2d"); return pts.map(([x, y]) => [...g.getImageData(x, y, 1, 1).data].slice(0, 3)); }, pts);
    const PTS = [[120, 160], [340, 160], [560, 160]];
    const p0 = await px(PTS);
    const op = await ev(() => { const E = window.imageEditorInstance.E; E.ui.run("edit.recolor"); const d = document.getElementById("pcRcDlg"); return { open: !!d, rows: d ? d.querySelectorAll("[data-ri]").length : 0, n: d && d.querySelector("#rcN").textContent, menu: E.ui.MENUS.find(([x]) => x === "Edit")[1].includes("edit.recolor"), undo: E.S.undo.length }; });
    check("Edit ▸ 🎨 Recolor Artwork…: the whole picture's 4 colours (3 fills + the outlines' black) as rows", op.open && op.rows === 4 && /4 colours in 3 layers/.test(op.n) && op.menu, op);
    // the Hue slider: live, no undo step
    await p.$eval("#rcH", (el) => { el.value = "120"; el.dispatchEvent(new Event("input", { bubbles: true })); }); await p.waitForTimeout(200);
    const p1 = await px(PTS), u1 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    check("Hue +120: the reds turn green and the blue red - live on the picture, no undo step yet", p1[0][1] > 150 && p1[0][0] < 80 && p1[2][0] > 150 && p1[2][2] < 80 && u1 === op.undo, { p1, u1 });
    await p.click("#rcCancel"); await p.waitForTimeout(200);
    const p2 = await px(PTS);
    check("Cancel: the picture exactly as it was", JSON.stringify(p2) === JSON.stringify(p0), { p0, p2 });
    // Reduce to 2: the two reds become one
    await ev(() => window.imageEditorInstance.E.ui.run("edit.recolor"));
    await p.fill("#rcRN", "2"); await p.click("#rcRed"); await p.waitForTimeout(200);
    const p3 = await px(PTS);
    check("Reduce to 2: the red and the dark red become one colour, the blue another (the black outlines join one of them)", JSON.stringify(p3[0]) === JSON.stringify(p3[1]) && JSON.stringify(p3[0]) !== JSON.stringify(p3[2]), p3);
    await p.click("#rcReset"); await p.waitForTimeout(150);
    // the wheel: drag the blue dot round (linked) - every colour turns with it
    const dot = await ev(() => { const st = window.imageEditorInstance.E.recolor.state(), d = st.dots.find((x) => x.hex === "#2040e0"), b = document.getElementById("rcWheel").getBoundingClientRect(); return { x: b.left + d.x * b.width / 210, y: b.top + d.y * b.height / 210, cx: b.left + b.width / 2, cy: b.top + b.height / 2 }; });
    const ang = Math.atan2(dot.y - dot.cy, dot.x - dot.cx), rr = Math.hypot(dot.x - dot.cx, dot.y - dot.cy);
    await p.mouse.move(dot.x, dot.y); await p.mouse.down();
    for (let k = 1; k <= 8; k++) { const a = ang - (Math.PI * 2 / 3) * k / 8; await p.mouse.move(dot.cx + Math.cos(a) * rr, dot.cy + Math.sin(a) * rr); }
    await p.mouse.up(); await p.waitForTimeout(200);
    const p4 = await px(PTS), h4 = await ev((pts) => pts.map((c) => Math.round(window.PCRecolor.rgbHsl(c[0], c[1], c[2])[0])), p4), h0 = await ev((pts) => pts.map((c) => Math.round(window.PCRecolor.rgbHsl(c[0], c[1], c[2])[0])), p0);
    const turned = h4.map((h, i) => (((h - h0[i]) % 360) + 360) % 360);
    check("a mouse drag on the wheel (🔗 Link on): the blue dot turned 120° - every colour turned the same way", turned.every((t) => Math.abs(t - turned[0]) < 8 && t > 100 && t < 140), { h0, h4, turned });
    await p.click("#rcReset"); await p.waitForTimeout(150);
    // ✨ Ask with no LLM here: the Download / Cancel box, Cancel = nothing asked
    let asked = 0; await p.route("**/api/palette/words", (r) => { asked++; r.continue(); });
    await p.fill("#rcWords", "sunset over the sea"); await p.click("#rcAsk");
    await p.waitForSelector("#niDlg[open]", { timeout: 15000 });
    const box = await ev(() => document.getElementById("niTitle").textContent);
    await p.click("#niCancel"); await p.waitForTimeout(400);
    check("✨ Ask without an LLM: the ⬇ Download / Cancel box for the LLM; Cancel = the LLM is not asked", /LLM \(the local language model\) is not installed yet/.test(box) && asked === 0, { box, asked });
    // the LLM answers (a stand-in for it): the palettes, a click maps them by lightness
    await p.unroute("**/api/palette/words");
    await p.route("**/api/palette/llm", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ installed: true }) }));
    await p.route("**/api/palette/words", (r) => { const b = JSON.parse(r.request().postData() || "{}"); asked++; r.fulfill({ contentType: "application/json", body: JSON.stringify({ palettes: [{ name: "Sea sunset (" + b.words + ")", colors: ["#1b1f3b", "#5c2a4d", "#d1495b", "#fbd1a2"] }, { name: "Calm", colors: ["#0b3c5d", "#328cc1", "#d9b310", "#f4e8c1"] }] }) }); });
    await p.click("#rcAsk"); await p.waitForSelector("#rcPals [data-pi]", { timeout: 15000 });
    const pals = await ev(() => [...document.querySelectorAll("#rcPals [data-pi]")].map((r) => r.textContent.trim()));
    await p.click("#rcPals [data-pi='0']"); await p.waitForTimeout(200);
    const p5 = await px([...PTS, [40, 80]]);
    check("✨ Ask: the LLM's palettes listed; a click puts one on the picture - black -> its darkest, the lightest fill -> its lightest", asked === 1 && pals.length === 2 && /Sea sunset \(sunset over the sea\)/.test(pals[0]) && JSON.stringify(p5[3]) === JSON.stringify([0x1b, 0x1f, 0x3b]) && p5.slice(0, 3).every((c) => [[0x5c, 0x2a, 0x4d], [0xd1, 0x49, 0x5b], [0xfb, 0xd1, 0xa2]].some((q) => JSON.stringify(q) === JSON.stringify(c))), { pals, p5 });
    // ✔ Apply = one undo step
    const u0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await p.click("#rcApply"); await p.waitForTimeout(200);
    const ap = await ev(() => { const E = window.imageEditorInstance.E; return { open: !!document.getElementById("pcRcDlg"), undo: E.S.undo.length, fill: E.S.layers.find((l) => l.name === "Blue").shape.fill }; });
    const p6 = await px(PTS);
    check("✔ Apply: the window closes, the new colours stay - one undo step", !ap.open && ap.undo === u0 + 1 && JSON.stringify(p6) === JSON.stringify(p5.slice(0, 3)), { ap, p6 });
    await p.screenshot({ path: "/tmp/rc3118.png" });
    await ev(() => window.imageEditorInstance.E.undo()); const p7 = await px(PTS);
    check("undo: the old colours back", JSON.stringify(p7) === JSON.stringify(p0), { p0, p7 });
    // only the picked layers
    const sc = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, B = S.layers.find((l) => l.name === "Blue"); S.picks = [B.id]; E.setActive(S.layers.indexOf(B)); E.ui.run("edit.recolor"); const d = document.getElementById("pcRcDlg"), r = { rows: d.querySelectorAll("[data-ri]").length, n: d.querySelector("#rcN").textContent }; E.recolor.close(false); return r; });
    check("with a layer picked: only its colours (its fill + its outline)", sc.rows === 2 && /in 1 layer$/.test(sc.n), sc);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + (e.stack || e.message)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
