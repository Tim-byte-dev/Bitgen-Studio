#!/usr/bin/env node
/* bitGen Studio 3.47.0 against the RUNNING app (+ a real browser): a text layer picked + a real right-click anywhere on the
 * canvas = that layer's menu; ☐ Hide paths in the top bar; Properties' kerning / tracking / leading / alignment; path
 * text's Other side + Mirror checkboxes. No Playwright = SKIP. */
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
  const ev = (f, a) => p.evaluate(f, a);
  const screenOf = async (x, y) => {
    const r = await ev(() => { const E = window.imageEditorInstance.E, b = document.getElementById("ieCanvas").getBoundingClientRect(); return { l: b.left, t: b.top, w: b.width, h: b.height, W: E.S.w, H: E.S.h }; });
    return [r.l + (x + 0.5) * r.w / r.W, r.t + (y + 0.5) * r.h / r.H];
  };
  const menu = () => ev(() => { const m = document.querySelector(".kxmenu"); return m ? [...m.children].map((c) => c.textContent.trim()).filter(Boolean) : null; });
  const closeMenus = () => ev(() => document.querySelectorAll(".kxmenu").forEach((m) => m.remove()));
  const active = () => ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers[E.S.active]; return L ? { name: L.name, type: L.type, text: L.text ? JSON.parse(JSON.stringify(L.text)) : null } : null; });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.pathsHidden, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await p.evaluate(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => window.imageEditorInstance.E.docs.setTabs(true));
    await ev(() => {
      const E = window.imageEditorInstance.E, D = E.D, S = E.S;
      E.openDoc(600, 400, "tp.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 400); });
      const R = E.makeLayer("Red", S.w, S.h); const g = R.canvas.getContext("2d"); g.fillStyle = "#ff0000"; g.fillRect(400, 250, 150, 120); E.addLayer(R, "red", false);
      const L = E.makeLayer("Title", S.w, S.h, "text"); L.text = Object.assign({}, D.TEXT_DEFAULT, { str: "Hello\nWorld", x: 60, y: 60, size: 40, color: "#0000ff" }); D.rasterize(L); E.addLayer(L, "text", false);
      E.setTool("move");
    });

    // ---- right-click with the text layer picked: on the RED layer's pixels, far from the text
    const [rx, ry] = await screenOf(470, 300);
    await p.mouse.click(rx, ry, { button: "right" }); await p.waitForTimeout(200);
    const m1 = await menu(), a1 = await active();
    check("text layer picked + right-click on another layer's pixels: the TEXT layer's menu (✎ Edit Text first, the layer items too)", m1 && /Edit Text/.test(m1[0]) && m1.some((x) => /Rasterize Text/.test(x)) && m1.some((x) => /Duplicate|Delete/.test(x)), m1);
    check("…and the text layer stays picked (not the red one under the pointer)", a1 && a1.name === "Title", a1);
    await closeMenus();
    const [gx, gy] = await ev(() => { const r = document.getElementById("ieStage").getBoundingClientRect(), c = document.getElementById("ieCanvas").getBoundingClientRect(); return [Math.max(r.left + 8, c.left - 20), r.top + 40]; });
    await p.mouse.click(gx, gy, { button: "right" }); await p.waitForTimeout(200);
    const m2 = await menu();
    check("a right-click on the grey round the picture: the same text layer menu", m2 && /Edit Text/.test(m2[0]), m2);
    await closeMenus();
    // ✎ Edit Text from it opens the typing box
    await p.mouse.click(rx, ry, { button: "right" }); await p.waitForTimeout(200);
    await p.click(".kxmenu > div:first-child"); await p.waitForTimeout(250);
    const ed = await ev(() => { const e = window.imageEditorInstance.E.textEditing(); return e ? e.ta.value : null; });
    check("✎ Edit Text from the menu opens the typing box on that text", ed === "Hello\nWorld", ed);
    // in the typing box the browser's own menu stays (no editor menu)
    const [tx, ty] = await ev(() => { const r = window.imageEditorInstance.E.textEditing().ta.getBoundingClientRect(); return [r.left + 10, r.top + 10]; });
    await p.mouse.click(tx, ty, { button: "right" }); await p.waitForTimeout(150);
    check("inside the typing box: no editor menu (the browser's, with spelling)", (await menu()) === null);
    await ev(() => window.imageEditorInstance.E.endText());
    // a pixel layer picked: the old canvas menu (what is under the pointer)
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((l) => l.name === "Red")); });
    await p.mouse.click(rx, ry, { button: "right" }); await p.waitForTimeout(200);
    const m3 = await menu();
    check("a pixel layer picked: the canvas menu as before (no Edit Text)", m3 && !m3.some((x) => /Edit Text/.test(x)) && m3.some((x) => /Copy/.test(x)), m3);
    await closeMenus();

    // ---- ☐ Hide paths
    const ink = () => ev(() => { const d = document.getElementById("ieOverlay").getContext("2d").getImageData(250, 199, 100, 3).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 30) n++; return n; });
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S, pt = (x, y) => ({ x, y, ix: x, iy: y, ox: x, oy: y }); S.work = { subs: [{ closed: false, op: "add", pts: [pt(50, 200), pt(550, 200)] }] }; S.ptarget = null; E.setTool("move"); E.drawOverlay(); });
    await p.waitForTimeout(100);
    const shown = await ink();
    check("the top bar has ☐ Hide paths; off: the path is drawn (Move tool)", (await p.locator("#pcMenu #pcHidePaths").count()) === 1 && shown > 5, shown);
    await p.check("#pcHidePaths"); await p.waitForTimeout(150);
    const hid = await ink();
    check("ticked: no path drawn; View ▸ Hide Paths ticked too", hid === 0 && (await ev(() => { const c = window.imageEditorInstance.E.ui.CMD.get("view.hidepaths"); return c.checked(); })), hid);
    await ev(() => { const E = window.imageEditorInstance.E; E.S.ptarget = { k: "work" }; E.setTool("pen"); E.drawOverlay(); }); await p.waitForTimeout(100);
    check("with a path tool (Pen) it still shows - you edit it", (await ink()) > 5);
    await ev(() => { const E = window.imageEditorInstance.E; E.S.ptarget = null; E.setTool("move"); });
    await p.uncheck("#pcHidePaths"); await p.waitForTimeout(100);
    check("unticked: drawn again; remembered off", (await ink()) > 5 && (await ev(() => window.imageEditorInstance.E.pathsHidden())) === false);

    // ---- Properties
    await ev(() => { const E = window.imageEditorInstance.E; E.S.work = null; E.setActive(E.S.layers.findIndex((l) => l.name === "Title")); if (E.ui.showTab) E.ui.showTab("pcProps"); if (E.ui.props) E.ui.props(); });
    await p.waitForSelector("#ppTKern");
    const box0 = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers[E.S.active]; return E.D.textBox0(L.text, L.canvas.getContext("2d")); });
    await p.selectOption("#ppTVal", "bottom"); await p.waitForTimeout(200);
    const vb = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers[E.S.active]; return { t: { valign: L.text.valign, y: L.text.y }, b: E.D.textBox0(L.text, L.canvas.getContext("2d")) }; });
    check("Vertical ▸ Bottom on point text: valign set, the anchor moved to the bottom edge, the text stays where it was", vb.t.valign === "bottom" && Math.abs(vb.b.y - box0.y) <= 1 && Math.abs(vb.t.y - (box0.y + box0.h)) <= 1, { box0, vb });
    await p.selectOption("#ppTKern", "optical"); await p.waitForTimeout(150);
    await p.fill("#ppTLead", "70"); await p.press("#ppTLead", "Enter"); await p.waitForTimeout(150);
    await p.fill("#ppTTrk", "100"); await p.press("#ppTTrk", "Enter"); await p.waitForTimeout(150);
    const tk = (await active()).text;
    check("Kerning ▸ Optical, Leading 70 px (= 1.75 × 40), Tracking 100", tk.kern === "optical" && Math.abs(tk.leading - 1.75) < 1e-6 && tk.tracking === 100, { kern: tk.kern, leading: tk.leading, tracking: tk.tracking });
    const bx1 = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers[E.S.active]; return E.D.textBox0(L.text, L.canvas.getContext("2d")); });
    await p.click('#ppTHal [data-hal="right"]'); await p.waitForTimeout(150);
    const al = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers[E.S.active]; return { a: L.text.align, x: L.text.x, b: E.D.textBox0(L.text, L.canvas.getContext("2d")) }; });
    check("Align ▸ Right on point text: aligned right, the anchor on the right edge, the text stays put", al.a === "right" && Math.abs(al.x - (bx1.x + bx1.w)) <= 1 && Math.abs(al.b.x - bx1.x) <= 2, { bx1, al });
    check("Justify is for paragraph text (disabled on point text)", await ev(() => document.querySelector('#ppTHal [data-hal="justify"]').disabled));

    // ---- path text: Other side + Mirror
    await ev(() => { const E = window.imageEditorInstance.E, D = E.D, S = E.S;
      const L = E.makeLayer("OnPath", S.w, S.h, "text"); L.text = Object.assign({}, D.TEXT_DEFAULT, { str: "ABCDEF", x: 50, y: 300, size: 40, color: "#008000", path: { kind: "curve", pts: [[0, 0], [250, -60], [500, 0]], offset: 0 } }); D.rasterize(L); E.addLayer(L, "path text", false);
      if (E.ui.showTab) E.ui.showTab("pcProps"); if (E.ui.props) E.ui.props(); });
    await p.waitForSelector("#ppOpMir");
    const ink2 = () => ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.name === "OnPath"), d = L.canvas.getContext("2d").getImageData(0, 0, 600, 400).data; let n = 0, sx = 0, sy = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 100) { const k = (i - 3) / 4; n++; sx += k % 600; sy += Math.floor(k / 600); } return { n, cx: n ? sx / n : 0, cy: n ? sy / n : 0, sig: Array.from(d.filter((_, i) => i % 4 === 3)).reduce((s, v, i) => (s + v * ((i % 97) + 1)) % 1e9, 0) }; });
    const i0 = await ink2();
    check("on a path: Properties shows ☐ Other side of the path and ☐ Mirror (no ⇅ Flip button)", (await p.locator("#ppOpFlip").getAttribute("type")) === "checkbox" && (await p.locator("#ppOpMir").count()) === 1);
    await p.check("#ppOpMir"); await p.waitForTimeout(250);
    const iM = await ink2(), sM = await active();
    check("Mirror: the text stays on the same stretch of the path (same ink, same place), drawn mirrored (different pixels)", sM.text.path.mirror === true && Math.abs(iM.n - i0.n) < i0.n * 0.1 && Math.abs(iM.cx - i0.cx) < 25 && Math.abs(iM.cy - i0.cy) < 8 && iM.sig !== i0.sig, { i0, iM });
    await p.uncheck("#ppOpMir"); await p.waitForTimeout(150);
    await p.check("#ppOpFlip"); await p.waitForTimeout(250);
    const iF = await ink2(), sF = await active();
    check("Other side of the path: the text moves below the path line", sF.text.path.flip === true && !sF.text.path.mirror && iF.cy > i0.cy + 15, { i0, iF });
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: " + (e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
