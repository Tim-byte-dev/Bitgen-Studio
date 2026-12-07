#!/usr/bin/env node
/* bitGen Studio 3.238.0 against the RUNNING app (+ a real browser): the image editor's three envelope / blend keys -
 * Ctrl+Alt+C Make with Top Object (a text bent into the ellipse on top of it, the text stays text, the ellipse hidden + kept,
 * Release), Ctrl+Alt+M Make with Mesh (a columns x rows grid of draggable nodes), Ctrl+Alt+B blend the picked shapes.
 * Tim (a screenshot of the usual vector suite's three shortcuts): "can we do this in image editor?"
 * Screenshots /tmp/envtop3238.png, /tmp/envmesh3238.png */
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
  const key = async (k) => { await ev(() => document.getElementById("ieStage").focus()); await p.keyboard.press(k); await p.waitForTimeout(500); };
  const pick = (names, active) => ev(([names, active]) => { const E = window.imageEditorInstance.E, S = E.S, by = (n) => S.layers.find((x) => x.name === n); E.setTool("none"); S.objSel = true; E.multi.set(names.map((n) => by(n).id), by(active).id); E.renderLayersPanel(); }, [names, active]);
  const XY = (x, y) => ev(([x, y]) => { const E = window.imageEditorInstance.E, S = E.S, r = E.stage.getBoundingClientRect(); return [r.left + S.panX + x * S.zoom, r.top + S.panY + y * S.zoom]; }, [x, y]);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.envTop, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      E.openDoc(800, 450, "env3238.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 450); });
      E.structOp("setup", () => {
        const T = E.makeLayer("Word", S.w, S.h, "text"); T.text = Object.assign({}, D.TEXT_DEFAULT, { str: "CHERRY", font: "DejaVu Sans", size: 70, x: 40, y: 60, color: "#c01030" }); D.rasterize(T); S.layers.push(T);
        const C = E.makeLayer("Cherry", S.w, S.h, "shape"); C.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "ellipse", x: 420, y: 60, w: 300, h: 260, fill: "#ffe0e0", fillOn: true, stroke: "#000000", strokeOn: true, strokeW: 2 }); D.rasterize(C); S.layers.push(C);
        S.active = 2;
      });
      E.renderLayersPanel(); E.fitView && E.fitView();
    });
    await p.waitForTimeout(400);
    // the text's pixels: box + how many lie outside the ellipse (centre 570, 190, radii 150, 130)
    const textPx = () => ev(() => {
      const E = window.imageEditorInstance.E, T = E.S.layers.find((x) => x.name === "Word"), c = T.canvas, d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      let n = 0, out = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 128) { n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); if (((x - 570) / 151) ** 2 + ((y - 190) / 131) ** 2 > 1.0) out++; }
      return { n, out, box: [x0, y0, x1, y1], mesh: !!(T.text.mesh), G: T.text.mesh && T.text.mesh.G ? [T.text.mesh.G.c, T.text.mesh.G.r] : null, str: T.text.str, type: T.type, envTop: T.text.envTop };
    });
    const st = () => ev(() => { const E = window.imageEditorInstance.E, S = E.S, C = S.layers.find((x) => x.name === "Cherry"); return { undo: S.undo.length, cherryVis: C ? C.visible : null, cherryId: C ? C.id : null, names: S.layers.map((x) => x.name), active: E.layer() && E.layer().name, dlg: [...document.querySelectorAll(".kxdlg.pcd h4")].map((h) => h.textContent) }; });

    /* 1 Ctrl+Alt+C - Make with Top Object */
    const t0 = await textPx(), s0 = await st();
    check("setup: CHERRY lies left of the ellipse (none of its pixels inside it)", t0.n > 500 && t0.out === t0.n, t0);
    await pick(["Word", "Cherry"], "Cherry");
    await key("Control+Alt+c");
    const t1 = await textPx(), s1 = await st();
    check("Ctrl+Alt+C: the text gets the top object's envelope (an 8 x 8 live warp grid) and is still a TEXT layer saying CHERRY", t1.mesh && JSON.stringify(t1.G) === "[8,8]" && t1.type === "text" && t1.str === "CHERRY" && t1.envTop === s1.cherryId, t1);
    check("… its pixels now fill the ellipse: none outside it (± 1 px), the box spans most of its width / height", t1.out <= 0.01 * t1.n && t1.box[0] >= 418 && t1.box[2] <= 722 && t1.box[2] - t1.box[0] > 250 && t1.box[3] - t1.box[1] > 200, t1);
    check("… the ellipse is used up - hidden but kept (for Release); ONE undo step; no Canvas Size dialog", s1.cherryVis === false && s1.names.includes("Cherry") && s1.undo === s0.undo + 1 && !s1.dlg.length, { s0, s1 });
    await ev(() => window.imageEditorInstance.E.drawOverlay()); await p.screenshot({ path: "/tmp/envtop3238.png" });
    // the text is still live: a longer word keeps the envelope
    await ev(() => { const E = window.imageEditorInstance.E, T = E.S.layers.find((x) => x.name === "Word"); E.setLayer(T, "type", (x) => { x.text.str = "CHERRIES"; }); });
    await p.waitForTimeout(300);
    const t2 = await textPx();
    check("typing into it (CHERRIES) - the envelope follows: still inside the ellipse", t2.str === "CHERRIES" && t2.mesh && t2.out <= 0.01 * t2.n && t2.n > 0, t2);
    await ev(() => window.imageEditorInstance.E.ui.run("edit.undo")); await ev(() => window.imageEditorInstance.E.ui.run("edit.undo")); await p.waitForTimeout(300);
    const t3 = await textPx(), s3 = await st();
    check("↶ twice: the plain text back left of the ellipse, the ellipse shown", !t3.mesh && t3.out === t3.n && s3.cherryVis === true, { t3, s3 });
    await ev(() => window.imageEditorInstance.E.ui.run("edit.redo")); await p.waitForTimeout(300);
    const t4 = await textPx(), m4 = await ev(() => window.imageEditorInstance.E.ui.CMD.get("env.release").enabled());
    check("↷: the envelope again; Layer ▸ Envelope: Release Top Object is enabled for it", t4.mesh && t4.envTop != null && m4 === true, { t4, m4 });
    await ev(() => window.imageEditorInstance.E.ui.run("env.release")); await p.waitForTimeout(300);
    const t5 = await textPx(), s5 = await st();
    check("Release Top Object: the envelope off (the text where it was), the ellipse shown again, one step", !t5.mesh && t5.envTop === undefined && t5.out === t5.n && s5.cherryVis === true && s5.undo === s1.undo + 1, { t5, s5 });
    // nothing that fits picked: Ctrl+Alt+C is Canvas Size… as before
    await pick(["Word"], "Word");
    await key("Control+Alt+c");
    const s6 = await st();
    check("Ctrl+Alt+C with only a text picked = Image ▸ Canvas Size… (as before)", s6.dlg.some((t) => /Canvas Size/i.test(t)) && s6.undo === s5.undo, s6);
    await ev(() => document.querySelectorAll(".kxdlg.pcd .cn").forEach((x) => x.click()));

    /* 2 Ctrl+Alt+M - Make with Mesh */
    await pick(["Word"], "Word");
    await key("Control+Alt+m");
    const m0 = await st();
    check("Ctrl+Alt+M: the Make with Mesh form (Columns / Rows)", m0.dlg.some((t) => /Make with Mesh/.test(t)), m0);
    await ev(() => { const d = document.querySelector(".kxdlg.pcd"); d.querySelector("#emC").value = "3"; d.querySelector("#emR").value = "2"; d.querySelector(".ok").click(); });
    await p.waitForTimeout(600);
    const q0 = await ev(() => { const E = window.imageEditorInstance.E, Q = E.warp.state(); return Q ? { live: Q.live, c: Q.wgrid && Q.wgrid.c, r: Q.wgrid && Q.wgrid.r, n: Q.warp.length, tool: E.S.tool, node: Q.warp[3 * (3 * 3 + 1) + 3] } : null; });
    check("OK: a 3 x 2 grid of curved cells on the text (the live ⌗ warp session: (3·3+1) x (3·2+1) points)", q0 && q0.live && q0.c === 3 && q0.r === 2 && q0.n === 10 * 7, q0);
    // drag the inner node (column 1, row 1) down 40 px
    const a = await XY(q0.node[0], q0.node[1]), bb = await XY(q0.node[0], q0.node[1] + 40);
    await p.mouse.move(a[0], a[1]); await p.mouse.down(); for (let k = 1; k <= 8; k++) await p.mouse.move(a[0], a[1] + (bb[1] - a[1]) * k / 8); await p.mouse.up();
    await p.waitForTimeout(300);
    await ev(() => window.imageEditorInstance.E.drawOverlay()); await p.screenshot({ path: "/tmp/envmesh3238.png" });
    const u0 = (await st()).undo;
    await ev(() => document.getElementById("ieStage").focus()); await p.keyboard.press("Enter"); await p.waitForTimeout(500);
    const q1 = await ev(() => { const E = window.imageEditorInstance.E, T = E.S.layers.find((x) => x.name === "Word"), m = T.text.mesh; return { G: m && m.G ? [m.G.c, m.G.r] : null, n: m ? m.P.length : 0, sess: !!E.warp.state(), type: T.type, undo: E.S.undo.length }; });
    const t6 = await textPx();
    check("the node dragged + Enter: the text keeps a 3 x 2 mesh (still text), one undo step", q1.G && q1.G.join() === "3,2" && q1.n === 70 && !q1.sess && q1.type === "text" && q1.undo === u0 + 1, q1);
    check("… and the letters are bent down where the node went (the text reaches lower than before)", t6.box[3] > t5.box[3] + 8, { before: t5.box, after: t6.box });

    /* 3 Ctrl+Alt+B - blend the picked shapes */
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      E.structOp("rects", () => { for (const [name, x, fill] of [["R", 40, "#ff0000"], ["G", 330, "#00aa00"], ["B", 620, "#0000ff"]]) { const L = E.makeLayer(name, S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x, y: 340, w: 80, h: 80, fill, fillOn: true, strokeOn: false }); D.rasterize(L); S.layers.push(L); } }); });
    const b0 = await st();
    await pick(["R", "G", "B"], "B");
    await key("Control+Alt+b");
    const b1 = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, nm = (id) => (S.layers.find((x) => x.id === id) || {}).name; return { blends: S.layers.filter((x) => x.vblend).map((x) => nm(x.vblend.a) + ">" + nm(x.vblend.b) + ":" + x.vblend.steps), undo: S.undo.length, picks: S.picks.length }; });
    check("Ctrl+Alt+B on R, G, B: two blends R → G and G → B (Layers order), 10 steps each, ONE undo step, both picked", b1.blends.join() === "R>G:10,G>B:10" && b1.undo === b0.undo + 1 && b1.picks === 2, b1);
    await ev(() => window.imageEditorInstance.E.ui.run("edit.undo")); await p.waitForTimeout(300);
    const b2 = await ev(() => window.imageEditorInstance.E.S.layers.filter((x) => x.vblend).length);
    check("↶ once: both blends gone", b2 === 0, b2);
    const menu = await ev(() => { const m = window.imageEditorInstance.E.ui.MENUS.find(([n]) => n === "Layer")[1]; return ["env.top", "env.mesh", "env.release", "obj.blend"].map((id) => m.indexOf(id)); });
    check("Layer menu: Envelope: Make with Top Object / Make with Mesh… / Release Top Object, Blend the Picked Shapes (in that order, after Remove Warp Grid)", menu.every((i) => i > 0) && menu[0] < menu[1] && menu[1] < menu[2] && menu[2] < menu[3], menu);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: exception " + (e.stack || e)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
