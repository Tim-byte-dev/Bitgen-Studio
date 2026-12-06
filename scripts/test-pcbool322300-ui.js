#!/usr/bin/env node
/* bitGen Studio — 3.223.0 in a REAL browser: the image editor's RIGHT-CLICK ▸ BOOLEAN ▸ Add / Subtract / Union / Intersection, then
 * CLICK THE LAYER to do it on (pcboolpick.js) + CTRL+D DUPLICATES the picked layer(s) (Deselect while a selection is up).
 * A red rectangle R (50..250 × 100..200), a blue ellipse B over its right end, a green square G (560..640). Right-click B on the
 * canvas ▸ Boolean ▸ Subtract…, click R = R minus B; ▸ Union… then click R's ROW in Layers; ▸ Add… (B + G onto R) = one shape,
 * three outlines; ▸ Intersection…; Esc cancels; Ctrl+D. Against the running app (H3_URL, default :8311). No Playwright = SKIP. */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("SKIP: playwright is not installed here"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, cond, got) => { if (cond) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1700, height: 1050 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message + " @ " + String(e.stack || "").split("\n").slice(1, 3).join(" | ")));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    try { await fetch(URL_ + "api/docker-status", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ docks: { imageeditdock: { state: "open", hidden: false, maximized: false } } }) }); } catch { /* older */ }
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.evaluate(() => { try { localStorage.removeItem("kx.dk.s"); } catch (e) { /* fine */ } });
    await p.reload({ waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.dockers && window.imageEditorInstance.E.boolPick, null, { timeout: 60000 });
    await p.waitForTimeout(1000);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await p.evaluate(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(900);
    const setup = () => ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, P = window.PCDraw;
      E.openDoc(800, 500, "bool.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500); });
      const mk = (name, gen, fill) => { const L = E.vline.newLine({ closed: false, op: "add", pts: [] }, name, { fill, fillOn: true, strokeW: 0, strokeOn: false }); L.shape.path = P.genPath(gen); L.shape.gen = gen; window.PCPath.syncShape(L.shape); E.D.rasterize(L); return L; };
      mk("R", { type: "rect", frame: { cx: 150, cy: 150, w: 200, h: 100, rot: 0 }, corners: [0, 0, 0, 0] }, "#ff0000");
      mk("B", { type: "ellipse", frame: { cx: 260, cy: 170, w: 160, h: 120, rot: 0 } }, "#0000ff");
      mk("G", { type: "rect", frame: { cx: 600, cy: 120, w: 80, h: 80, rot: 0 }, corners: [0, 0, 0, 0] }, "#00aa00");
      S.undo = []; S.picks = []; E.refresh(); E.renderLayersPanel(); if (E.fitView) E.fitView();
    });
    await setup(); await p.waitForTimeout(400);
    const pick = (names, active) => ev(([names, active]) => { const E = window.imageEditorInstance.E, S = E.S; S.picks = S.layers.filter((x) => names.includes(x.name)).map((x) => x.id); E.setActive(S.layers.findIndex((x) => x.name === active)); S.objSel = true; E.renderLayersPanel(); }, [names, active]);
    const scr = (c) => ev((c) => { const E = window.imageEditorInstance.E, r = E.stage.getBoundingClientRect(); return [r.left + E.S.panX + c[0] * E.S.zoom, r.top + E.S.panY + c[1] * E.S.zoom]; }, c);
    const st = () => ev(() => { const E = window.imageEditorInstance.E, S = E.S, L = S.layers[S.active], c = E.flatten().getContext("2d"), px = (x, y) => Array.from(c.getImageData(x, y, 1, 1).data).slice(0, 3);
      return { names: S.layers.map((x) => x.name), active: L && L.name, subs: L && L.shape && L.shape.path ? L.shape.path.subs.filter((q) => q.closed).length : 0, fill: L && L.shape && L.shape.fill, undo: S.undo.length,
        rOnly: px(100, 150), overlap: px(230, 170), bOnly: px(330, 170), g: px(600, 120), wait: E.boolPick.waiting() }; });
    const red = (c) => c[0] > 200 && c[1] < 60 && c[2] < 60, blue = (c) => c[2] > 200 && c[0] < 60, white = (c) => c[0] > 240 && c[1] > 240 && c[2] > 240;
    const rclick = async (c) => { const a = await scr(c); await p.mouse.move(a[0], a[1]); await p.mouse.click(a[0], a[1], { button: "right" }); await p.waitForTimeout(300); };
    const lclick = async (c) => { const a = await scr(c); await p.mouse.move(a[0] - 10, a[1]); await p.mouse.move(a[0], a[1], { steps: 2 }); await p.mouse.click(a[0], a[1]); await p.waitForTimeout(500); };

    /* 1 right-click on B (picked) ▸ Boolean ▸ Subtract…, then click R on the canvas */
    await pick(["B"], "B");
    await rclick([330, 170]);
    const menu = await ev(() => { const m = [...document.querySelectorAll(".kxmenu")].pop(); return m ? [...m.children].map((x) => x.textContent).filter(Boolean) : null; });
    await ev(() => { const s = [...document.querySelectorAll(".kxmenu .sub")].find((x) => x.textContent === "Boolean"); if (s) s.click(); });
    await p.waitForTimeout(200);
    const subm = await ev(() => { const m = [...document.querySelectorAll(".kxmenu")].pop(); return m ? [...m.querySelectorAll("[data-cmd]")].map((x) => x.dataset.cmd + (x.classList.contains("dis") ? ":off" : "")) : null; });
    check("the canvas's right-click has Boolean ▸ - Add (Combine)… / Subtract… / Union… / Intersection… (on with a shape picked)", menu && menu.includes("Boolean") && JSON.stringify(subm) === JSON.stringify(["bool.add", "bool.subtract", "bool.union", "bool.intersect"]), { menu, subm });
    await ev(() => document.querySelector('.kxmenu [data-cmd="bool.subtract"]').click()); await p.waitForTimeout(200);
    const w1 = await st();
    check("… Subtract… = it waits for the click (the status says so, the menus closed)", w1.wait && w1.wait.op === "subtract" && !(await ev(() => document.querySelectorAll(".kxmenu").length)) && /click the layer to subtract/.test(await ev(() => document.body.innerText)), w1);
    await lclick([100, 150]);
    const s1 = await st();
    check("click R = R minus B in ONE step: '(trimmed)' red where only R was, white where they overlapped; B gone (Shaping's 'leave source' off), not waiting now",
      /trimmed/.test(s1.active) && red(s1.rOnly) && white(s1.overlap) && white(s1.bOnly) && !s1.names.includes("B") && s1.undo === 1 && !s1.wait, s1);

    /* 2 ▸ Union…, then click R's ROW in Layers */
    await ev(() => window.imageEditorInstance.E.undo()); await p.waitForTimeout(300);
    await pick(["B"], "B"); await ev(() => window.imageEditorInstance.E.ui.run("bool.union"));
    const rowR = await ev(() => { const S = window.imageEditorInstance.E.S, i = S.layers.findIndex((x) => x.name === "R"), row = document.querySelector('.kxlayer[data-i="' + i + '"]'); if (!row) return null; row.scrollIntoView({ block: "center" }); const r = row.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    if (rowR) { await p.mouse.move(rowR[0], rowR[1]); await p.mouse.click(rowR[0], rowR[1]); await p.waitForTimeout(500); }
    const s2 = await st();
    check("Union… then a click on R's row in Layers = one outline over both (weld, R's red: red at the overlap and where only B was)", !!rowR && /weld/.test(s2.active) && red(s2.rOnly) && red(s2.overlap) && red(s2.bOnly) && s2.subs === 1 && !s2.names.includes("B"), s2);

    /* 3 ▸ Add… (B + G) onto R = one shape, every outline kept */
    await ev(() => window.imageEditorInstance.E.undo()); await p.waitForTimeout(300);
    await pick(["B", "G"], "G"); await ev(() => window.imageEditorInstance.E.ui.run("bool.add")); await lclick([100, 150]);
    const s3 = await st();
    check("Add… (B and G picked) then click R = ONE shape '(combined)' with 3 outlines (not merged), all in R's red, B and G gone", /combined/.test(s3.active) && s3.subs === 3 && red(s3.rOnly) && red(s3.bOnly) && red(s3.g) && !s3.names.includes("B") && !s3.names.includes("G") && s3.fill === "#ff0000", s3);

    /* 4 ▸ Intersection… */
    await ev(() => window.imageEditorInstance.E.undo()); await p.waitForTimeout(300);
    await pick(["B"], "B"); await ev(() => window.imageEditorInstance.E.ui.run("bool.intersect")); await lclick([100, 150]);
    const s4 = await st();
    check("Intersection… then click R = only where they overlap (red there, white where only R / only B was)", /intersection/.test(s4.active) && red(s4.overlap) && white(s4.rOnly) && white(s4.bOnly), s4);

    /* 5 Esc cancels; a click on nothing waits on */
    await ev(() => window.imageEditorInstance.E.undo()); await p.waitForTimeout(300);
    await pick(["B"], "B"); await ev(() => window.imageEditorInstance.E.ui.run("bool.union"));
    await lclick([450, 400]);
    const w5 = await st();
    await p.keyboard.press("Escape"); await p.waitForTimeout(200);
    const s5 = await st();
    check("a click on empty canvas keeps it waiting ('nothing there'); Esc cancels - nothing changed", w5.wait && w5.names.length === 4 && !s5.wait && s5.names.join() === w5.names.join(), { w5, s5 });

    const lm = await ev(() => { const it = window.imageEditorInstance.E.ui.layerMenuItems().find((x) => x && x.label === "Boolean"); return it ? it.items : null; });
    check("the Layers rows' right-click menu has the same Boolean ▸", JSON.stringify(lm) === JSON.stringify(["bool.add", "bool.subtract", "bool.union", "bool.intersect"]), lm);
    /* 6 Ctrl+D */
    await pick(["G"], "G");
    await ev(() => document.getElementById("ieStage").focus()); await p.keyboard.press("Control+d"); await p.waitForTimeout(300);
    const d1 = await st();
    check("Ctrl+D (no selection) = Duplicate Layer: 'G copy' above G, one step", d1.names.includes("G copy") && d1.active === "G copy" && d1.names.length === 5, d1);
    await pick(["R", "G"], "G");
    await ev(() => document.getElementById("ieStage").focus()); await p.keyboard.press("Control+d"); await p.waitForTimeout(300);
    const d2 = await st(), picked2 = await ev(() => window.imageEditorInstance.E.multi.list().map((x) => x.name));
    check("Ctrl+D with R and G picked = both duplicated in ONE ↶ step, the copies picked", d2.names.length === 7 && d2.undo === d1.undo + 1 && picked2.sort().join() === "G copy,R copy", { names: d2.names, undo: [d1.undo, d2.undo], picked2 });
    await ev(() => window.imageEditorInstance.E.undo()); await p.waitForTimeout(300);
    check("… one ↶ takes both copies away", (await st()).names.length === 5);
    await ev(() => { const E = window.imageEditorInstance.E; E.ui.run("sel.all"); });
    await ev(() => document.getElementById("ieStage").focus()); await p.keyboard.press("Alt+d"); await p.waitForTimeout(300);
    const d3 = await st(), hs = await ev(() => window.imageEditorInstance.E.hasSel());
    check("Alt+D = Deselect (Tim: \"make alt+d deselect\") - the selection gone, no new layer", !hs && d3.names.length === 5, { hs, n: d3.names.length });
    await ev(() => { const E = window.imageEditorInstance.E; E.ui.run("sel.all"); });
    await ev(() => document.getElementById("ieStage").focus()); await p.keyboard.press("Control+d"); await p.waitForTimeout(300);
    const d4 = await st();
    check("Ctrl+D with a selection up still duplicates (always Duplicate now)", d4.names.length === 6, d4.names);
    check("no page errors", errs.length === 0, errs);
  } catch (e) {
    fail++; console.log("FAIL: the run stopped: " + (e && e.stack || e));
  } finally { try { await ev(() => window.imageEditorInstance.E.setFull(false)); } catch (e) { /* fine */ } await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
