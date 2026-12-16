#!/usr/bin/env node
/* bitGen Studio 3.358.0 against the RUNNING app (+ OpenCascade): 📐 the box generator, rounded folds, the box preview that follows the
 * canvas, and a narrow editor's splitter / ⧉ float. Tim: "go with next, use your suggestions for the 3 questions" and "Folds show as sharp
 * hinges. The preview catches up shortly after each change rather than instantly. In a narrow editor docker the canvas and preview are
 * tight side by side ... please fix these if u can". */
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
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  const idle = async () => { await p.waitForTimeout(300); await p.waitForFunction(() => !window.PPSolid.busy(), null, { timeout: 180000 }); await p.waitForTimeout(400); };
  const answer = async (text) => { await p.waitForSelector(".ppask input", { timeout: 10000 }); await p.fill(".ppask input", text); await p.click(".ppask .r button:last-child"); await p.waitForTimeout(400); };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPSheet && window.PPSurf && window.PPBrep && window.PPPrim && window.PPFlat, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => {
      const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock");
      const pd = document.getElementById("promptdock"); if (pd && !pd.classList.contains("dockgone")) toggleDockGone("promptdock", "tP");
      localStorage.setItem("h3.dockmax.off", "1"); document.getElementById("pushpulldock").scrollIntoView({ block: "start" });
    });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T, null, { timeout: 40000 });
    await ev(() => { if (window.Body3D.setEngine) window.Body3D.setEngine("occ"); window.PPSection.state.open = true; document.getElementById("ppMaxBtn").click(); });
    await p.waitForTimeout(3000);
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    const solids = () => ev(() => H3PushPull.state.M.solids.map((s) => ({ id: s.id, name: s.name, bg: s.boxgen || null, sheet: s.body.sheet || null })));
    // 📐 the dialog
    await ev(() => document.getElementById("ppT_boxgen").click()); await p.waitForSelector("#bgDlg[open]", { timeout: 10000 });
    await ev(() => { const d = document.getElementById("bgDlg"), set = (k, v) => { const e = d.querySelector(`[data-bg="${k}"]`); e.value = String(v); e.dispatchEvent(new Event("change", { bubbles: true })); };
      set("style", "rte"); set("stock", "card50"); set("L", 80); set("W", 50); set("H", 120); });
    const prevPx = await ev(() => { const c = document.getElementById("bgPrev"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let paper = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 235 && d[i + 1] > 228) paper++; return paper; });
    check("📐 Box generator (the Shapes strip): a dialog - style, stock, L × W × H - with a drawing of the blank", prevPx > 5000, prevPx);
    await ev(() => document.getElementById("bgMake").click()); await idle(); await p.waitForTimeout(800);
    let S1 = await solids();
    const box = S1.find((s) => s.bg);
    check("📐 Make the box: a Sketcher solid - the flat blank, born sheet metal in its stock (card 0.5), its size kept on it", box && box.bg.style === "rte" && box.bg.L === 80 && box.sheet && box.sheet.t === 0.5 && /Reverse tuck end 80×50×120/.test(box.name), S1);
    await ev((id) => { const s = H3PushPull.state, so = s.M.solids.find((x) => x.id === id); H3PushPull.setSel({ f: s.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); }, box.id); await p.waitForTimeout(600);
    const pan = await ev(() => { const w = document.querySelector("#ppSolid .ppboxgen"); return w ? { head: w.querySelector(".sh").textContent, L: w.querySelector('[data-bg="L"]').value, net: !!w.querySelector(".bgnet") } : null; });
    check("…its solid panel: 📐 the style and the size fields, 📦 Net & mockup", pan && /Reverse tuck end/.test(pan.head) && pan.L === "80" && pan.net, pan);
    const flat = await ev(async (id) => { const r = await window.PPFlat.run(H3PushPull.state.M.solids.find((x) => x.id === id)); return { bends: r.net.bends.length, svg: /<svg/.test(r.svg || ""), w: r.net.polys[0].outer.length }; }, box.id);
    check("▭ its flat pattern is the blank's own net (12 folds, an SVG) - no flattening needed", flat.bends === 12 && flat.svg, flat);
    await ev(() => document.querySelector("#ppSolid .ppboxgen .bgnet").click());
    await p.waitForFunction(() => document.getElementById("pnWin") && window.PPNet.state.net && window.PPNet.state.three, null, { timeout: 30000 }); await p.waitForTimeout(1000);
    const mk = await ev(() => { const S = window.PPNet.state, g = S.three.grp.children[0].geometry; g.computeBoundingBox(); const b = g.boundingBox; return { panels: S.net.nReg, netTris: S.net.T.length, tris: g.attributes.position.count / 3, size: [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z].map((v) => Math.round(v * 10) / 10).sort((a, b) => a - b) }; });
    check("📦 its mockup: 13 panels, folded to the inside size + the card (80 × 50 × 120 -> ~50.5 × 80.5 × 120.5)", mk.panels === 13 && Math.abs(mk.size[0] - 50.5) < 1 && Math.abs(mk.size[1] - 80.5) < 1 && Math.abs(mk.size[2] - 120.5) < 1, mk);
    check("…ROUNDED folds: each bend's strip sliced so it rolls round the card's radius (many more triangles than the net's)", mk.tris > mk.netTris * 3, mk);
    await ev(() => window.PPNet.close());
    // ✎ change the size in the panel
    await ev(() => { const i = document.querySelector('#ppSolid .ppboxgen [data-bg="L"]'); i.value = "100"; i.dispatchEvent(new Event("change", { bubbles: true })); }); await idle(); await p.waitForTimeout(600);
    const re = await ev(async (id) => { const so = H3PushPull.state.M.solids.find((x) => x.id === id), r = await window.PPFlat.run(so); let x0 = 1e9, x1 = -1e9; r.net.polys[0].outer.forEach((q) => { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); }); return { L: so.boxgen.L, w: x1 - x0 }; }, box.id);
    check("✎ L 80 -> 100 in the panel: the blank made again (two long panels 20 mm wider: 280 -> 320 mm), one step", re.L === 100 && Math.abs(re.w - 320) < 0.01, re);
    // a tray + its lid
    const n0 = (await solids()).length;
    await ev(() => window.PPBoxGen.make({ style: "tray", L: 120, W: 80, H: 40, stock: "eflute", lid: true })); await idle(); await p.waitForTimeout(800);
    const S2 = await solids(), trays = S2.slice(n0);
    check("a tray in E-flute + a lid: two solids - the lid 2 stock thicknesses + 1 mm bigger, a third of the height", trays.length === 2 && trays[0].bg.style === "tray" && trays[1].bg.L === 124 && trays[1].bg.W === 84 && Math.abs(trays[1].bg.H - 13.333) < 0.01 && trays[0].sheet.t === 1.5, trays);
    // 3.410.0: 📐 ▸ Templates ▸ 🗄 Drawer box fills the fields (tray + sleeve); 📐 Make = the tray AND its sleeve; 📮 Mailer = a mailer blank
    const n1 = (await solids()).length;
    await ev(() => document.getElementById("ppT_boxgen").click()); await p.waitForSelector("#bgDlg[open]", { timeout: 10000 });
    await p.click('#bgDlg [data-tpl="drawer"]');
    const tpf = await ev(() => { const d = document.getElementById("bgDlg"), v = (k) => { const e = d.querySelector(`[data-bg="${k}"]`); return e.type === "checkbox" ? e.checked : e.value; };
      return { style: v("style"), L: v("L"), sleeve: v("sleeve"), shown: !d.querySelector(".bgsleeve").hidden, n: d.querySelectorAll("[data-tpl]").length }; });
    check("3.410.0 📐 Templates: 16 of them (3.413.0: + 7, 3.415.0: + 3); 🗄 Drawer box fills tray 100 × 70 × 30 with ☑ + a sleeve", tpf.n === 16 && tpf.style === "tray" && tpf.L === "100" && tpf.sleeve === true && tpf.shown, tpf);
    await p.click("#bgMake"); await idle(); await p.waitForTimeout(800);
    const S3 = (await solids()).slice(n1);
    check("…📐 Make: the tray and its drawer sleeve (1 mm bigger than the tray's outside, as long as it)", S3.length === 2 && S3[0].bg.style === "tray" && S3[1].bg.style === "sleeve" && S3[1].bg.L === 72 && S3[1].bg.H === 101, S3.map((x) => x.bg));
    await ev(() => document.getElementById("ppT_boxgen").click()); await p.waitForSelector("#bgDlg[open]", { timeout: 10000 });
    await p.click('#bgDlg [data-tpl="mailer"]'); await p.click("#bgMake"); await idle(); await p.waitForTimeout(800);
    const S4 = (await solids()).slice(n1 + 2);
    check("…📮 Mailer: one blank, style mailer in E-flute", S4.length === 1 && S4[0].bg.style === "mailer" && S4[0].sheet.t === 1.5, S4.map((x) => x.bg));
    // 3.415.0: 🪛 Screwdriver set - a tray, its lid WITH A WINDOW, an insert with 5 slots; the holes go through the 3D blanks
    const n2 = (await solids()).length;
    await ev(() => document.getElementById("ppT_boxgen").click()); await p.waitForSelector("#bgDlg[open]", { timeout: 10000 });
    await p.click('#bgDlg [data-tpl="screwdriver"]');
    const sv = await ev(() => { const d = document.getElementById("bgDlg"); return { cuts: !d.querySelector(".bgcuts").hidden, win: !d.querySelector(".bgwin").hidden, ins: d.querySelector('[data-bg="insert"]').checked }; });
    if (process.env.SHOT) await p.locator("#bgDlg").screenshot({ path: process.env.SHOT });
    await p.click("#bgMake"); await idle(); await p.waitForTimeout(1200);
    const S5 = await ev((k) => H3PushPull.state.M.solids.slice(k).map((so) => ({ name: so.name, bg: so.boxgen, holes: (((so.sk || {}).prim || {}).shapeProfiles || [{}])[0].holes.length })), n2);
    check("3.415.0 🪛 Screwdriver set: the window + cut-out fields shown; 📐 Make = the tray, its lid with a window (1 hole) and the insert (5 cut-outs through its deck)",
      sv.cuts && sv.win && sv.ins && S5.length === 3 && S5[0].bg.style === "tray" && S5[0].holes === 0 && S5[1].bg.win === "top" && S5[1].holes === 1 && S5[2].bg.style === "insert" && S5[2].holes === 5, { sv, S5 });
    // the editor: live preview, rounded folds, splitter, float
    await ev((id) => { const so = H3PushPull.state.M.solids.find((x) => x.id === id); return window.PPNet.open(so); }, box.id);
    await p.waitForFunction(() => document.getElementById("pnWin") && window.PPNet.state.net, null, { timeout: 30000 }); await p.waitForTimeout(600);
    await ev(() => { localStorage.removeItem("h3.dockmax.off"); try { localStorage.removeItem("pcbox.float"); localStorage.removeItem("pcbox.w"); } catch (e) { /* fine */ } document.getElementById("pnDesign").click(); });
    await p.waitForFunction(() => { const E = window.imageEditorInstance && window.imageEditorInstance.E; return E && E.S.boxNet && E.boxView.state.pane && E.boxView.state.three; }, null, { timeout: 60000 }); await p.waitForTimeout(1500);
    const pv = await ev(() => { const E = imageEditorInstance.E, t = E.boxView.state.three; return { tris: t.grp.children[0].geometry.attributes.position.count / 3, netTris: E.S.boxNet.net.T.length, sheet: E.S.boxNet.sheet, float: E.boxView.state.float, hw: E.stage.parentElement.getBoundingClientRect().width + (E.boxView.state.float ? 0 : E.boxView.state.pane.getBoundingClientRect().width) }; });
    check("🎨 the editor's preview folds with rounded folds too (the link carries the card's thickness / radius)", pv.tris > pv.netTris * 3 && pv.sheet && pv.sheet.t === 0.5, pv);
    check("…a narrow editor (" + Math.round(pv.hw) + " px with the pane) floats the preview over the canvas by itself (the canvas keeps the width)", pv.hw < 640 ? pv.float === true : pv.float === false, pv);
    const fl = await ev(() => { const st = imageEditorInstance.E.boxView.state, p = st.pane, r = p.getBoundingClientRect(); return { cls: p.classList.contains("float"), pos: getComputedStyle(p).position, split: st.split.style.display, w: r.width, h: r.height }; });
    check("…⧉ float: a small window (fixed, resizable) with the splitter hidden", fl.cls === pv.float && (!fl.cls || (fl.pos === "fixed" && fl.split === "none" && fl.w >= 200 && fl.h >= 180)), fl);
    await ev(() => imageEditorInstance.E.boxView.state.pane.querySelector(".pcbxfloat").click()); await p.waitForTimeout(300);
    const dk = await ev(() => { const st = imageEditorInstance.E.boxView.state, p = st.pane; return { cls: p.classList.contains("float"), split: st.split.style.display, saved: localStorage.getItem("pcbox.float") }; });
    check("⧉ again toggles it (docked / floating), remembered", dk.cls === !pv.float && dk.saved === (dk.cls ? "1" : "0"), dk);
    if (dk.cls) { await ev(() => imageEditorInstance.E.boxView.state.pane.querySelector(".pcbxfloat").click()); await p.waitForTimeout(300); }
    const w0 = await ev(() => imageEditorInstance.E.boxView.state.pane.getBoundingClientRect().width);
    const sr = await ev(() => { const r = imageEditorInstance.E.boxView.state.split.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    await p.mouse.move(sr[0], sr[1]); await p.mouse.down(); await p.mouse.move(sr[0] - 50, sr[1], { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(300);
    const w1 = await ev(() => ({ w: imageEditorInstance.E.boxView.state.pane.getBoundingClientRect().width, saved: localStorage.getItem("pcbox.w") }));
    const hw2 = await ev(() => imageEditorInstance.E.stage.parentElement.getBoundingClientRect().width);
    check("the splitter: a drag left gives the docked preview more room (remembered) - but in a narrow editor the canvas keeps at least half", +w1.saved > 0 && (hw2 >= 560 ? w1.w - w0 > 30 : hw2 - w1.w - 5 >= hw2 * 0.5), { w0, w1, hw2 });
    // live: paint -> the preview within a moment (no poll wait)
    const l0 = await ev(() => imageEditorInstance.E.boxView.state.lives || 0);
    await ev(() => { const E = imageEditorInstance.E, S = E.S; E.structOp("paint it", () => { const g = S.layers[0].canvas.getContext("2d"); g.fillStyle = "#d01818"; g.fillRect(0, 0, S.w, S.h / 2); }); });
    await p.waitForTimeout(250);
    const lv = await ev(() => { const E = imageEditorInstance.E, st = E.boxView.state, f = E.boxView.faceOfPage(), c = st.cache[f], d = c.getContext("2d").getImageData(0, 0, c.width, Math.round(c.height / 3)).data; let red = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 180 && d[i + 1] < 50) red++; return { lives: st.lives || 0, red, img: st.three.tex[f].image === c }; });
    check("a change on the page reaches the preview within a quarter of a second (the editor's own draw tells it - its texture swapped, nothing rebuilt)", lv.lives > l0 && lv.red > 1000 && lv.img, { l0, lv });
    await p.screenshot({ path: "/tmp/boxgen358.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
