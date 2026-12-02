#!/usr/bin/env node
/* bitGen Studio 3.125.0 against the RUNNING app (+ a real browser): Isolation mode + Global Edit (Illustrator gap Round F
 * item 2). Double-click a group's part with the Move tool: into the group (the rest dimmed, out of reach, new layers go
 * in), again into a group inside it, Esc / the crumbs / picking outside come back. Global Edit: an edit to one rectangle
 * goes to the similar ones (each keeps its place), undo takes them back, Same look too narrows it. Screenshots /tmp/iso3125*.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.isolate && window.imageEditorInstance.E.globalEdit, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      E.openDoc(600, 360, "iso3125.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 360); });
      if (E.smartGuides) E.smartGuides.opt.on = false;
      if (E.isolate.opt) E.isolate.opt.dbl = true;
      E.structOp("layers", () => {
        const mk = (n, kind, x, y, c, parent) => { const R = E.makeLayer(n, S.w, S.h, "shape"); R.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind, x, y, w: 80, h: 60, fill: c, fillOn: true, strokeOn: false, radius: 0 }); R.parent = parent; D.rasterize(R); S.layers.push(R); return R; };
        const grp = (n, parent) => { const G = E.makeLayer(n, S.w, S.h); G.type = "group"; G.open = true; G.parent = parent; S.layers.push(G); return G; };
        mk("Lone", "rect", 420, 40, "#2040e0", null);
        const O = grp("Outer", null); mk("A", "rect", 40, 40, "#e02020", O.id);
        const I = grp("Inner", O.id); mk("B", "ellipse", 160, 40, "#20a040", I.id);
        S.layers = D.normalize ? D.normalize(S.layers) : S.layers;
      });
      E.setActive(E.S.layers.findIndex((l) => l.name === "Lone")); E.setTool("move");
    });
    const XY = (x, y) => ev(([x, y]) => { const E = window.imageEditorInstance.E, S = E.S, r = E.stage.getBoundingClientRect(); return [r.left + S.panX + x * S.zoom, r.top + S.panY + y * S.zoom]; }, [x, y]);
    const dbl = async (x, y) => { const [a, c] = await XY(x, y); await p.mouse.dblclick(a, c); await p.waitForTimeout(250); };
    const click = async (x, y) => { const [a, c] = await XY(x, y); await p.mouse.click(a, c); await p.waitForTimeout(200); };
    const st = () => ev(() => { const E = window.imageEditorInstance.E, S = E.S, nm = (id) => (S.layers.find((l) => l.id === id) || {}).name; const bar = document.getElementById("pcIsoBar");
      return { stack: E.isolate.stack().map(nm), active: (E.layer() || {}).name, bar: bar && bar.style.display !== "none" ? bar.textContent.replace(/\s+/g, " ").trim() : "" }; });
    const px = (x, y) => ev(([x, y]) => { const E = window.imageEditorInstance.E; E.renderLayers(); const g = E.cv.getContext("2d"); return Array.from(g.getImageData(x, y, 1, 1).data); }, [x, y]);
    const lone0 = await px(460, 70), a0 = await px(80, 70);

    /* 1 double-click a part of Outer: Outer isolated */
    await dbl(80, 70);
    const s1 = await st(), lone1 = await px(460, 70), a1 = await px(80, 70);
    await p.screenshot({ path: "/tmp/iso3125a.png" });
    check("double-click on A (in Outer) with the Move tool: Outer isolated, A picked, the bar reads Picture ▸ Outer", JSON.stringify(s1.stack) === '["Outer"]' && /Picture ▸ Outer/.test(s1.bar) && s1.active === "A", s1);
    check("...the rest dimmed on the canvas (Lone's blue goes pale), Outer's parts as they were", lone0[2] > 200 && lone0[0] < 60 && lone1[0] > 140 && lone1[1] > 140 && JSON.stringify(a1) === JSON.stringify(a0), { lone0, lone1, a0, a1 });
    check("...the Layers panel greys what is outside, and its rows can't be clicked", await ev(() => { const rows = [...document.querySelectorAll("#pcLayers .kxlayer")]; const o = (n) => { const r = rows.find((x) => x.textContent.includes(n)); return r ? r.style.opacity + "/" + r.style.pointerEvents : "?"; }; return o("Lone") === "0.38/none" && o("Outer") === "/"; }));

    /* 2 a click on Lone: out of reach */
    await click(460, 70);
    const s2 = await st();
    check("a click on Lone (outside): not picked, still isolated", s2.active !== "Lone" && JSON.stringify(s2.stack) === '["Outer"]', s2);

    /* 3 a new layer goes into the group */
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((l) => l.name === "A")); E.newLayer(); });
    const s3 = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), O = E.S.layers.find((l) => l.name === "Outer"); return { parent: L.parent === O.id, name: L.name }; });
    check("Layer ▸ New while isolated: the new layer lands inside Outer and stays picked", s3.parent && /^Layer/.test(s3.name) && (await st()).active === s3.name, s3);
    await ev(() => { const E = window.imageEditorInstance.E; E.deleteLayer(); });
    await p.waitForTimeout(150);
    const s3b = await st();
    check("...deleting it: isolation stays (a part of Outer picked again)", JSON.stringify(s3b.stack) === '["Outer"]' && ["A", "Inner", "B", "Outer"].includes(s3b.active), s3b);
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((l) => l.name === "A")); E.setTool("move"); });

    /* 4 into Inner, Esc back out, the crumb to the whole picture */
    await dbl(200, 70);
    const s4 = await st();
    check("double-click on B (in Inner, inside Outer): one level deeper - Picture ▸ Outer ▸ Inner, B picked", JSON.stringify(s4.stack) === '["Outer","Inner"]' && /Picture ▸ Outer ▸ Inner/.test(s4.bar) && s4.active === "B", s4);
    await p.keyboard.press("Escape"); await p.waitForTimeout(200);
    const s5 = await st();
    check("Esc: one level up (Outer)", JSON.stringify(s5.stack) === '["Outer"]', s5);
    await dbl(330, 300);
    const s6 = await st(), lone6 = await px(460, 70);
    check("a double-click on empty canvas: out of isolation, the bar gone, Lone its own blue again", s6.stack.length === 0 && !s6.bar && JSON.stringify(lone6) === JSON.stringify(lone0), { s6, lone6 });

    /* 5 the menu, then a pick in the Layers panel outside leaves */
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((l) => l.name === "B")); E.ui.run("layer.isolate"); });
    const s7 = await st();
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((l) => l.name === "Lone")); E.renderLayers(); });
    await p.waitForTimeout(150);
    const s8 = await st();
    check("Layer ▸ ⧉ Isolate Group with B picked: B's group (Inner), the whole path in the bar; a command picking Lone: B picked again, still isolated", JSON.stringify(s7.stack) === '["Outer","Inner"]' && JSON.stringify(s8.stack) === '["Outer","Inner"]' && s8.active === "B", { s7, s8 });
    await ev(() => window.imageEditorInstance.E.ui.run("layer.isolateexit"));
    check("Layer ▸ Exit Isolation Mode: all the way out", (await st()).stack.length === 0);
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((l) => l.name === "A")); E.ui.run("layer.isolate"); });
    await p.waitForTimeout(100);
    const s9 = await ev(() => { const bar = document.getElementById("pcIsoBar"); bar.querySelector('[data-lvl="-1"]').click(); return window.imageEditorInstance.E.isolate.stack().length; });
    check("the bar's 'Picture' crumb: back to the whole picture", s9 === 0, s9);

    /* 6 Global Edit */
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      E.openDoc(600, 360, "ge3125.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 360); });
      E.structOp("layers", () => {
        const mk = (n, x, y, w, c) => { const R = E.makeLayer(n, S.w, S.h, "shape"); R.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x, y, w, h: 40, fill: c, fillOn: true, strokeOn: false, radius: 0 }); D.rasterize(R); S.layers.push(R); };
        mk("R1", 40, 40, 60, "#2040e0"); mk("R2", 240, 40, 60, "#2040e0"); mk("R3", 40, 200, 60, "#e08020"); mk("Wide", 300, 200, 90, "#2040e0");
      });
      E.setActive(E.S.layers.findIndex((l) => l.name === "R1")); E.setTool("move");
      E.ui.run("edit.globaledit");
    });
    const sh = () => ev(() => { const S = window.imageEditorInstance.E.S; const o = {}; for (const L of S.layers) if (L.shape) o[L.name] = { cx: L.shape.x + L.shape.w / 2, cy: L.shape.y + L.shape.h / 2, w: L.shape.w, fill: L.shape.fill }; return o; });
    const g1 = await ev(() => { const E = window.imageEditorInstance.E, S = E.S; return { n: E.globalEdit.members().map((id) => S.layers.find((l) => l.id === id).name).sort(), bar: (document.getElementById("pcGeBar") || {}).textContent || "" }; });
    check("Edit ▸ 🌐 Global Edit with R1 picked: R1, R2 and R3 (the same 60 x 40, R3 in another colour) - not Wide; the bar counts 3", JSON.stringify(g1.n) === '["R1","R2","R3"]' && /3 shapes/.test(g1.bar), g1);
    await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(); E.setLayer(L, "Global edit test", () => { L.shape.fill = "#ff00ff"; L.shape.w = 100; L.shape.x -= 20; E.D.rasterize(L); }); E.renderLayers(); });
    const after = await sh();
    await p.screenshot({ path: "/tmp/iso3125b.png" });
    check("R1 made 100 wide and magenta: R2 and R3 too, each still centred where it was (R2 270,60; R3 70,220); Wide untouched",
      after.R2.w === 100 && after.R2.fill === "#ff00ff" && after.R2.cx === 270 && after.R2.cy === 60 && after.R3.w === 100 && after.R3.fill === "#ff00ff" && after.R3.cx === 70 && after.R3.cy === 220 && after.Wide.w === 90 && after.Wide.fill === "#2040e0", after);
    check("...the canvas shows it (R2's new left part is magenta)", await (async () => { const c = await px(225, 60); return c[0] > 200 && c[1] < 60 && c[2] > 200; })());
    await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(); E.setLayer(L, "Move", () => E.shiftLayer(L, 30, 0)); E.renderLayers(); });
    const mv = await sh();
    check("moving R1: only R1 moves (the others keep their places)", mv.R1.cx === after.R1.cx + 30 && mv.R2.cx === 270 && mv.R3.cx === 70, mv);
    await ev(() => { const E = window.imageEditorInstance.E; E.undo(); E.renderLayers(); });
    await ev(() => { const E = window.imageEditorInstance.E; E.undo(); E.renderLayers(); });
    const un = await sh();
    check("undo (the move, then the edit): R1 back to 60 wide - and R2 / R3 with it, each its own colour again (R3 orange), where they are", un.R1.w === 60 && un.R2.w === 60 && un.R3.w === 60 && un.R2.cx === 270 && un.R1.fill === "#2040e0" && un.R2.fill === "#2040e0" && un.R3.fill === "#e08020", un);
    await ev(() => { const E = window.imageEditorInstance.E; E.redo(); E.renderLayers(); });
    const re = await sh();
    check("redo: the edit back on all three (magenta, 100 wide)", re.R2.w === 100 && re.R3.fill === "#ff00ff" && re.R1.w === 100, re);
    await ev(() => { const E = window.imageEditorInstance.E; E.undo(); E.renderLayers(); });
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((l) => l.name === "R2")); E.renderLayers(); const L = E.layer(); E.setLayer(L, "t", () => { L.shape.radius = 12; E.D.rasterize(L); }); E.renderLayers(); });
    const rr = await ev(() => { const S = window.imageEditorInstance.E.S; return S.layers.filter((l) => l.shape).map((l) => [l.name, l.shape.radius, l.shape.fill]); });
    check("picking R2 carries on from R2: its rounder corners go to R1 and R3 - R3 stays orange", JSON.stringify(rr) === JSON.stringify([["R1", 12, "#2040e0"], ["R2", 12, "#2040e0"], ["R3", 12, "#e08020"], ["Wide", 0, "#2040e0"]]), rr);
    await ev(() => { const box = document.getElementById("pcGeLook"); box.checked = true; box.dispatchEvent(new Event("change")); });
    const g2 = await ev(() => { const E = window.imageEditorInstance.E, S = E.S; return E.globalEdit.members().map((id) => S.layers.find((l) => l.id === id).name).sort(); });
    check("☑ Same look too: only R1 and R2 (R3 is orange)", JSON.stringify(g2) === '["R1","R2"]', g2);
    await ev(() => window.imageEditorInstance.E.stage.focus());   // the keys reach the editor while it has the focus (a click on it does that)
    await p.keyboard.press("Escape"); await p.waitForTimeout(150);
    check("Esc ends Global Edit (the bar gone)", await ev(() => !window.imageEditorInstance.E.globalEdit.on() && document.getElementById("pcGeBar").style.display === "none"));
    await ev(() => { const box = document.getElementById("pcGeLook"); if (box) { window.imageEditorInstance.E.globalEdit.opt.look = false; window.imageEditorInstance.E.store.set("globaledit", { look: false }); } });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the test ran", false, String(e.stack || e).slice(0, 600)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
