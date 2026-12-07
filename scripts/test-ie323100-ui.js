#!/usr/bin/env node
/* bitGen Studio 3.231.0 against the RUNNING app (+ a real browser): the image editor's Blend tool the usual vector-suite way.
 * Tim (7 Dec): "can u fix the blend tool in image-editor so it works like the coreldraw one please".
 * The steps appear while dragging; the □ / ■ end handles move an end (live, one step, Esc cancels); ▲ drags the acceleration,
 * 🔗 off + ▼ the colours' own; ↻ colours round the wheel; ∠ Direction + ➰ Loop; ⟷ Spacing; ✂ Split by a double-click on a
 * step and ⨝ Fuse; ⤧ Map nodes; Ctrl+D copies the ends with the blend; Alt + drag = the steps along a drawn path; ✕ Clear.
 * Screenshots /tmp/blend3231-drag.png, /tmp/blend3231-controls.png, /tmp/blend3231-loop.png, /tmp/blend3231-path.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.blend && window.imageEditorInstance.E.blend.state, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      E.openDoc(700, 400, "blend3231.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 700, 400); });
      E.structOp("shapes", () => {
        for (const [name, kind, x, fill] of [["Red", "rect", 60, "#ff0000"], ["Blue", "ellipse", 520, "#0000ff"]]) {
          const L = E.makeLayer(name, S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind, x, y: 140, w: 120, h: 120, fill, fillOn: true }); D.rasterize(L); S.layers.push(L);
        }
      });
      E.setTool("blend"); E.drawOverlay();
    });
    await p.waitForTimeout(300);
    const XY = (x, y) => ev(([x, y]) => { const E = window.imageEditorInstance.E, S = E.S, r = E.stage.getBoundingClientRect(); return [r.left + S.panX + x * S.zoom, r.top + S.panY + y * S.zoom]; }, [x, y]);
    async function drag(pts, steps, during, mods) {
      const s = []; for (const [x, y] of pts) s.push(await XY(x, y));
      for (const m of mods || []) await p.keyboard.down(m);
      await p.mouse.move(s[0][0], s[0][1]); await p.mouse.down();
      for (let i = 1; i < s.length; i++) for (let k = 1; k <= (steps || 8); k++) await p.mouse.move(s[i - 1][0] + (s[i][0] - s[i - 1][0]) * k / (steps || 8), s[i - 1][1] + (s[i][1] - s[i - 1][1]) * k / (steps || 8));
      const got = during ? await during() : null; await p.mouse.up();
      for (const m of mods || []) await p.keyboard.up(m);
      await p.waitForTimeout(300); return got;
    }
    const click = async (x, y, n) => { const [a, c] = await XY(x, y); await p.mouse.click(a, c, { clickCount: n || 1 }); await p.waitForTimeout(250); };
    const st = () => ev(() => { const E = window.imageEditorInstance.E, S = E.S, L = E.layer(), by = (n) => S.layers.find((l) => l.name === n), c = (l) => { const b = l && E.dockers.boxOf(l); return b ? [Math.round(b.x + b.w / 2), Math.round(b.y + b.h / 2)] : null; };
      const bl = S.layers.filter((l) => l.vblend); return { act: L && L.name, v: L && L.vblend ? Object.assign({}, L.vblend, { A: null, B: null, P: null }) : null, blends: bl.length, names: S.layers.map((l) => l.name), red: c(by("Red")), blue: c(by("Blue")), undo: S.undo.length, ctl: L && L.vblend ? E.blend.ctlsOf(L) : null, s: E.blend.state(), bar: document.getElementById("kxOpts") ? document.getElementById("kxOpts").textContent.slice(0, 400) : "" }; });
    const px = (x, y) => ev(([x, y]) => { const L = window.imageEditorInstance.E.S.layers.find((l) => l.vblend); return [...L.canvas.getContext("2d").getImageData(x, y, 1, 1).data]; }, [x, y]);
    const bar = (sel) => ev((sel) => { const o = document.querySelector(sel); if (!o) return false; o.click(); return true; }, sel);
    const setv = (sel, v) => ev(([sel, v]) => { const o = document.querySelector(sel); if (!o) return false; o.value = v; o.dispatchEvent(new Event("input")); o.dispatchEvent(new Event("change")); return true; }, [sel, v]);

    // 1. the steps appear WHILE dragging (over the second shape), then the blend
    const during = await drag([[120, 200], [580, 200]], 10, () => ev(() => window.imageEditorInstance.E.blend.state()));
    check("while dragging over the second shape the steps are already drawn (10 previewed)", during && during.drag && during.drag.prev === 10 && during.drag.over != null, during);
    const s1 = await st();
    check("let go = the blend: 10 steps, picked, its bar (⇶ Steps, ∠, ➝ ↻ ↺, Objects / Colours, ⤧, ✂, ✕ Clear)", s1.act === "Blend Red → Blue" && s1.v && s1.v.steps === 10 && /Steps/.test(s1.bar) && /Map nodes/.test(s1.bar) && /Split/.test(s1.bar) && /Clear/.test(s1.bar), s1);
    await ev(() => window.imageEditorInstance.E.drawOverlay()); await p.screenshot({ path: "/tmp/blend3231-controls.png" });

    // 2. ■ end handle dragged = the blue end moves (live), the steps follow, one step; Esc cancels a second drag
    const e0 = s1.ctl.b;
    const live = await drag([e0, [e0[0], e0[1] + 60]], 8, () => ev(() => { const E = window.imageEditorInstance.E; return { s: E.blend.state(), blueY: E.dockers.boxOf(E.S.layers.find((l) => l.name === "Blue")).y }; }));
    const s2 = await st();
    check("■ dragged 60 px down: the blue end moves live (while dragging) and stays; the red one does not; ONE undo step", live && live.s.ctl && live.s.ctl.end === "b" && live.blueY > 190 && s2.blue[1] === 260 && s2.red[1] === 200 && s2.undo === s1.undo + 1, { live, s2 });
    check("the steps follow the moved end (a step at 350, 230; the control line ends at the new middle)", (await px(350, 230))[3] > 200 && Math.round(s2.ctl.b[1]) === 260, s2.ctl);
    const [x1, y1] = await XY(s2.ctl.a[0], s2.ctl.a[1]); await p.mouse.move(x1, y1); await p.mouse.down();
    for (let k = 1; k <= 6; k++) await p.mouse.move(x1, y1 + k * 8);
    await p.keyboard.press("Escape"); await p.mouse.up(); await p.waitForTimeout(300);
    const s2b = await st();
    check("Esc while dragging □ = the start end back where it was, no step", s2b.red[1] === 200 && s2b.undo === s2.undo, s2b);
    await ev(() => window.imageEditorInstance.E.undo());

    // 3. ▲ the acceleration marker dragged toward the start; 🔗 off and ▼ = the colours on their own
    let s3 = await st();
    const ln = s3.ctl;
    const zoom = await ev(() => window.imageEditorInstance.E.S.zoom), off = (m, side) => [m.x - Math.sin(m.a) * side * 9 / zoom, m.y + Math.cos(m.a) * side * 9 / zoom];
    const pa = off(ln.obj, -1);
    await drag([pa, [ln.a[0] + (ln.b[0] - ln.a[0]) * 0.25, pa[1]]], 8);
    s3 = await st();
    check("▲ dragged to a quarter of the way: the acceleration is positive (the steps bunch toward the start), locked colours follow", s3.v.accel > 30 && s3.v.caccel == null && /Objects/.test(s3.bar), s3.v);
    await bar("#blLock");
    let s4 = await st();
    const pc = off(s4.ctl.col, 1);
    await drag([pc, [s4.ctl.a[0] + (s4.ctl.b[0] - s4.ctl.a[0]) * 0.8, pc[1]]], 8);
    s4 = await st();
    check("🔗 off, ▼ dragged toward the end: the colours get their own (negative) acceleration, the objects' stays", s4.v.caccel < -20 && s4.v.accel === s3.v.accel, s4.v);
    await bar("#blLock"); await setv("#blAc", "0");

    // 4. colours round the wheel; ∠ Direction + ➰ Loop; ⟷ Spacing
    await setv("#blN", "1");
    await bar('[data-blc="cw"]');
    const g1 = await px(350, 200);
    check("↻ Clockwise: red -> blue goes through green (the middle step is green), ➝ Direct = purple", g1[1] > 150 && g1[0] < 120 && g1[2] < 120, g1);
    await bar('[data-blc="direct"]'); const g2 = await px(350, 200);
    check("➝ Direct again: the middle step is purple", g2[0] > 80 && g2[2] > 80 && g2[1] < 60, g2);
    await setv("#blN", "5");
    await setv("#blDir", "180"); await bar("#blLoop");
    const s5 = await st(); const offLine = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((l) => l.vblend), g = L.canvas.getContext("2d"); let n = 0; for (let y = 0; y < 400; y += 4) for (let x = 200; x < 500; x += 4) { const a = g.getImageData(x, y, 1, 1).data[3]; if (a > 200 && (y < 120 || y > 280)) n++; } return n; });
    check("∠ 180° + ➰ Loop: the steps travel round an arc (well off the straight line)", s5.v.dir === 180 && s5.v.loop === true && offLine > 40, { offLine, v: s5.v });
    await p.screenshot({ path: "/tmp/blend3231-loop.png" });
    await setv("#blDir", "0");
    await bar('[data-blm="space"]'); await setv("#blSp", "46");
    const s6 = await st(); const nsteps = await ev(() => window.imageEditorInstance.E.S.layers.find((l) => l.vblend).vblend.mode);
    check("⟷ Spacing 46 px over 460 px = 9 steps", s6.v.mode === "space" && s6.v.space === 46 && nsteps === "space" && (await ev(() => window.PCBlend.countOf(window.imageEditorInstance.E.S.layers.find((l) => l.vblend).vblend))) === 9, s6.v);
    await bar('[data-blm="steps"]'); await setv("#blN", "5");

    // 5. ✂ Split by a double-click on a step, ⨝ Fuse
    const before = (await st()).names.length;
    await click(350, 240, 2);                              // 3.233.0: on a step AWAY from the control line (on the line = a path node)
    const s7 = await st();
    check("a double-click on the middle step = ✂ Split: a shape of its own + two blends through it", s7.blends === 2 && s7.names.length === before + 2 && /split 3/.test(s7.act || ""), s7.names);
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S; E.setActive(S.layers.findIndex((l) => l.vblend)); E.renderOptions(); });
    check("⨝ Fuse on the bar joins them again (one blend, the split shape gone)", await bar("#blFuse") && (await st()).blends === 1 && (await st()).names.length === before, (await st()).names);
    const fsteps = (await st()).v.steps;
    check("the fused blend has the steps of both halves + the split one (5)", fsteps === 5, fsteps);

    // 6. ⤧ Map nodes
    await bar("#blMap");
    const ms = await st();
    await click(60, 140); await click(580, 260);
    const s8 = await st();
    check("⤧ Map nodes: a click on the start's outline, then the end's - the blend remembers the pair", ms.s.mode === "map" && s8.v.map && s8.v.map.fa != null && s8.v.map.fb != null && s8.s.mode === "", { ms: ms.s, v: s8.v });

    // 7. Ctrl+D copies the ends with the blend (one step); moving the copy leaves the originals
    const u9 = (await st()).undo;
    await ev(() => { const E = window.imageEditorInstance.E; E.duplicateLayer(); });
    const s9 = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, C = E.layer(), O = S.layers.filter((l) => l.vblend)[0]; return { copy: C.name, ends: C.vblend && [C.vblend.a, C.vblend.b].map((id) => (S.layers.find((l) => l.id === id) || {}).name), orig: [O.vblend.a, O.vblend.b].map((id) => (S.layers.find((l) => l.id === id) || {}).name), n: S.layers.length, undo: S.undo.length, steps: C.vblend && C.vblend.steps }; });
    check("Duplicate (Ctrl+D) of a blend: a working blend on COPIES of its ends, ONE undo step", s9.ends && s9.ends[0] === "Red copy" && s9.ends[1] === "Blue copy" && s9.orig[0] === "Red" && s9.undo === u9 + 1 && s9.steps === 5, s9);
    await ev(() => { const E = window.imageEditorInstance.E; E.setTool("move"); E.nudge(0, 50); });
    const s10 = await st();
    check("moving the copy leaves the original ends where they were", s10.red[1] === 200 && s10.blue[1] === 200, s10);
    await ev(() => { const E = window.imageEditorInstance.E; E.undo(); E.undo(); E.setTool("blend"); });
    check("↶ takes the copy and its ends away in one go", (await st()).names.filter((n) => /copy/.test(n)).length === 0, (await st()).names);

    // 8. Alt + drag = the steps follow the drawn path
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S; const L = S.layers.find((l) => l.vblend); E.setActive(S.indexOf ? 0 : S.layers.indexOf(L)); E.renderOptions(); });
    await bar("#blOff");
    check("✕ Clear removes the blend, the two ends stay", (await st()).blends === 0 && (await st()).red && (await st()).blue);
    const pth = await drag([[120, 200], [250, 60], [450, 60], [580, 200]], 6, () => ev(() => window.imageEditorInstance.E.blend.state()), ["Alt"]);
    const s11 = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, L = E.layer(), P = L && L.vblend && S.layers.find((l) => l.id === L.vblend.path); return { v: L && L.vblend && { path: !!L.vblend.path, own: L.vblend.ownPath }, hidden: P && P.visible === false, top: (() => { const g = L.canvas.getContext("2d"); let n = 0; for (let x = 250; x < 450; x += 5) if (g.getImageData(x, 70, 1, 1).data[3] > 200) n++; return n; })() }; });
    check("Alt + drag draws the path while dragging; the blend runs along it (a hidden path of its own, steps up at y 70)", pth && pth.drag && pth.drag.free > 3 && s11.v && s11.v.path && s11.v.own && s11.hidden && s11.top > 5, { pth, s11 });
    await p.screenshot({ path: "/tmp/blend3231-path.png" });
    await bar("#blOff");
    check("✕ Clear of a drawn-path blend takes its hidden path too", !(await st()).names.some((n) => / path$/.test(n)), (await st()).names);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: exception " + (e.stack || e)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
