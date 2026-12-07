#!/usr/bin/env node
/* bitGen Studio 3.232.0 against the RUNNING app (+ a real browser): smart duplicate and several picked layers transformed together.
 * Tim (7 Dec): "when using ctrl+d can u make it like coreldraw, move or rotate the next part by the same distance/amount as the
 * last ctrl D object. selecting a group of objects will allow the group to be rotated/moved or skewed all together."
 * Ctrl+D, drag the copy 60 px, Ctrl+D, Ctrl+D = a row 60 px apart (one undo step each); Ctrl+D, turn 30° + the arrow keys,
 * Ctrl+D = 30° more and the same shift; two picked: the handles round both, a quarter turn / a skew / a scale of both (one step),
 * the arrow keys move both, Ctrl+D of both repeats their step. Screenshots /tmp/smartdup3232-row.png, /tmp/multixf3232.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.multi && window.imageEditorInstance.E.multi.smart, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      E.openDoc(900, 500, "smartdup3232.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 900, 500); });
      E.structOp("shapes", () => {
        for (const [name, x, y, w, h, fill] of [["Sq", 40, 40, 60, 60, "#e03030"], ["Bar", 40, 250, 100, 30, "#3060e0"], ["A", 500, 300, 80, 80, "#30a040"], ["B", 650, 300, 80, 80, "#d08020"]]) {
          const L = E.makeLayer(name, S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x, y, w, h, fill, fillOn: true }); D.rasterize(L); S.layers.push(L);
        }
      });
      E.setTool("move"); E.setActive(S.layers.findIndex((l) => l.name === "Sq")); S.objSel = true; E.drawOverlay();
    });
    await p.waitForTimeout(300);
    const XY = (x, y) => ev(([x, y]) => { const E = window.imageEditorInstance.E, S = E.S, r = E.stage.getBoundingClientRect(); return [r.left + S.panX + x * S.zoom, r.top + S.panY + y * S.zoom]; }, [x, y]);
    async function drag(pts, steps) { const s = []; for (const [x, y] of pts) s.push(await XY(x, y)); await p.mouse.move(s[0][0], s[0][1]); await p.mouse.down(); for (let i = 1; i < s.length; i++) for (let k = 1; k <= (steps || 8); k++) await p.mouse.move(s[i - 1][0] + (s[i][0] - s[i - 1][0]) * k / (steps || 8), s[i - 1][1] + (s[i][1] - s[i - 1][1]) * k / (steps || 8)); await p.mouse.up(); await p.waitForTimeout(300); }
    const ctrlD = async () => { await ev(() => document.getElementById("ieStage").focus()); await p.keyboard.press("Control+d"); await p.waitForTimeout(300); };
    const arrow = async (k, n) => { await ev(() => document.getElementById("ieStage").focus()); for (let i = 0; i < n; i++) await p.keyboard.press(k); await p.waitForTimeout(200); };
    const info = (re) => ev((re) => { const E = window.imageEditorInstance.E, S = E.S, rx = new RegExp(re);
      return { undo: S.undo.length, act: E.layer() && E.layer().name, picks: (S.picks || []).length,
        L: S.layers.filter((l) => rx.test(l.name)).map((l) => { const b = E.dockers.boxOf(l), sh = l.shape, P = sh && sh.kind === "path" && sh.path.subs[0] ? sh.path.subs[0].pts : null;
          return { n: l.name, cx: Math.round(b.x + b.w / 2), cy: Math.round(b.y + b.h / 2), w: Math.round(b.w), h: Math.round(b.h), ang: P && P.length > 1 ? Math.round(Math.atan2(P[1].y - P[0].y, P[1].x - P[0].x) * 180 / Math.PI) : 0 }; }) }; }, re);

    // 1. Ctrl+D, drag the copy 60 px right, Ctrl+D, Ctrl+D = a row
    const u0 = (await info("^Sq")).undo;
    await ctrlD();
    let s1 = await info("^Sq");
    check("Ctrl+D = a copy in the same place, picked, one undo step", s1.L.length === 2 && s1.act === "Sq copy" && s1.L[1].cx === 70 && s1.undo === u0 + 1, s1);
    await drag([[70, 70], [130, 70]], 8);
    await ctrlD();
    let s2 = await info("^Sq");
    check("drag the copy 60 px, Ctrl+D: the new copy lands 60 px further (middle 190), ONE undo step for copy + step", s2.L.length === 3 && s2.L.map((x) => x.cx).sort((a, c) => a - c).join() === "70,130,190" && s2.undo === s1.undo + 2, s2);
    await ctrlD(); await ctrlD();
    const s3 = await info("^Sq");
    check("Ctrl+D again and again repeats it: 250, 310 - a row, the newest picked", s3.L.map((x) => x.cx).sort((a, c) => a - c).join() === "70,130,190,250,310" && s3.act === "Sq copy copy copy copy" && s3.L.every((x) => x.cy === 70), s3);
    await ev(() => window.imageEditorInstance.E.undo());
    const s3u = await info("^Sq");
    check("↶ takes the last copy away in one go (copy + its step)", s3u.L.length === 4 && s3u.undo === s3.undo - 1, s3u);
    await p.screenshot({ path: "/tmp/smartdup3232-row.png" });

    // 2. a turn + the arrow keys, then Ctrl+D = the same turn round its own middle and the same shift
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S; E.multi.clear(); E.setActive(S.layers.findIndex((l) => l.name === "Bar")); S.objSel = true; E.drawOverlay(); });
    await ctrlD();
    await ev(() => window.imageEditorInstance.E.handles.byOptions("rotate", 30));
    await arrow("ArrowDown", 4);                            // 4 px down (1 px a press)
    const t1 = await info("^Bar");
    await ctrlD();
    const t2 = await info("^Bar");
    const c1 = t2.L.find((x) => x.n === "Bar copy"), c2 = t2.L.find((x) => x.n === "Bar copy copy");
    check("Bar copy turned 30° and moved 4 px down; Ctrl+D: the next one is turned 30° more (60°) and 4 px further down, same x", c1 && c2 && c1.ang === 30 && c2.ang === 60 && c2.cx === c1.cx && Math.abs(c2.cy - c1.cy - 4) <= 1 && c1.cy === 269, { t1, t2 });
    await ctrlD();
    const t3 = await info("^Bar"), c3 = t3.L.find((x) => x.n === "Bar copy copy copy");
    check("and again: 90°, 4 px further", c3 && (c3.ang === 90 || c3.ang === -270) && Math.abs(c3.cy - c2.cy - 4) <= 1, t3);

    // 3. two picked: the handles round both; turn / skew / scale / arrows act on both (one step each)
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S; const id = (n) => S.layers.find((l) => l.name === n).id; E.multi.set([id("A"), id("B")]); E.setTool("move"); E.drawOverlay(); });
    const hb = await ev(() => window.imageEditorInstance.E.handles.box());
    check("A and B picked: the Move tool's handles go round BOTH (500,300 230 x 80)", hb && hb.x === 500 && hb.y === 300 && hb.w === 230 && hb.h === 80, hb);
    let m0 = await info("^[AB]$");
    await ev(() => window.imageEditorInstance.E.handles.setMode("rotate"));
    const cx = 615, cy = 340, ne = [730, 300], r = Math.hypot(ne[0] - cx, ne[1] - cy), a0 = Math.atan2(ne[1] - cy, ne[0] - cx);
    const arc = []; for (let k = 0; k <= 12; k++) { const a = a0 + (Math.PI / 2) * k / 12; arc.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
    await drag(arc, 2);
    let m1 = await info("^[AB]$");
    const A1 = m1.L.find((x) => x.n === "A"), B1 = m1.L.find((x) => x.n === "B");
    check("a quarter turn with a corner handle turns BOTH round the pair's middle (A above, B below it), ONE undo step",
      Math.abs(A1.cx - 615) <= 2 && Math.abs(A1.cy - 265) <= 2 && Math.abs(B1.cx - 615) <= 2 && Math.abs(B1.cy - 415) <= 2 && m1.undo === m0.undo + 1, { m0, m1 });
    await p.screenshot({ path: "/tmp/multixf3232.png" });
    await ev(() => window.imageEditorInstance.E.undo());
    const hb2 = await ev(() => window.imageEditorInstance.E.handles.box());
    const skw = [hb2.x + hb2.w / 2, hb2.y];
    await drag([skw, [skw[0] + 40, skw[1]]], 6);           // the top side's skew handle 40 px right (the bottom stays)
    const m2 = await info("^[AB]$");
    check("a skew with the top side handle slants BOTH (each one's middle 20 px right, their bottoms where they were)", m2.L.every((x) => Math.abs(x.cx - ({ A: 540, B: 690 })[x.n] - 20) <= 2 && x.w > 100) && m2.undo === m1.undo, m2);
    await ev(() => window.imageEditorInstance.E.undo());
    await ev(() => window.imageEditorInstance.E.handles.setMode("scale"));
    await drag([[730, 380], [845, 420]], 6);               // the se corner: 230 x 80 -> 345 x 120
    const m3 = await info("^[AB]$");
    check("a corner scale handle scales BOTH from the far corner (A 120 wide, B at x 725..845)", m3.L.every((x) => Math.abs(x.w - 120) <= 2) && Math.abs(m3.L.find((x) => x.n === "B").cx - 785) <= 2, m3);
    await ev(() => window.imageEditorInstance.E.undo());
    const n0 = (await info("^[AB]$")).undo;
    await arrow("ArrowRight", 5);
    const m4 = await info("^[AB]$");
    check("the arrow keys move BOTH picked (5 px right each), one undo step a press", m4.L.find((x) => x.n === "A").cx === 545 && m4.L.find((x) => x.n === "B").cx === 695 && m4.undo === n0 + 5, m4);

    // 4. Ctrl+D of both picked, nudged 20 px down, Ctrl+D = two more 20 px further
    await ctrlD();
    const d1 = await info("^[AB]( copy)*$");
    check("Ctrl+D with both picked = two copies, both picked", d1.L.length === 4 && d1.picks === 2, d1);
    await arrow("ArrowDown", 20);
    await ctrlD();
    const d2 = await info("^[AB]( copy)*$");
    const cc = d2.L.filter((x) => / copy copy$/.test(x.n));
    check("both copies moved 20 px, Ctrl+D: the next two copies are 20 px further down (y 380), still picked", cc.length === 2 && cc.every((x) => x.cy === 380) && d2.picks === 2, d2);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: exception " + (e.stack || e)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
