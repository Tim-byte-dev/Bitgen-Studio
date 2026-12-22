#!/usr/bin/env node
/* bitGen Studio 3.513.0 - what the image editor's audit found, in a REAL browser with the mouse and keys: Esc / Ctrl+Z in the middle of a
 * stroke or a drag take back THAT stroke (Esc used to leave full screen under it, Ctrl+Z took back the step before it); undo's memory limit;
 * text wrap, a ground shadow's owner and a symbol's link come back on undo; the ☰ menu docker is not over the picture on a new install. */
"use strict";
const path = require("path"), { execSync } = require("child_process");
let chromium = null; for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
if (!chromium) { console.log("SKIP: playwright is not installed here"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/"; let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + "\n      got " + JSON.stringify(got)); } };
(async () => {
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1700, height: 950 } }), errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const ev = (f, a) => p.evaluate(f, a);
  await p.goto(URL_, { waitUntil: "domcontentloaded" }); await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E.symbols && window.SecFloat && SecFloat.windows.menudock && SecFloat.windows.menudock.placed, null, { timeout: 60000 }); await p.waitForTimeout(3500);
  await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); window.E = imageEditorInstance.E; E.setFull(true); window.D = PCDoc;
    window.doc_ = () => { E.openDoc(400, 300, "a513.png", (g) => { g.fillStyle = "#fff"; g.fillRect(0, 0, 400, 300); }); E.S.userView = false; E.fitView(); };
    window.ink = () => { const d = E.flatten().getContext("2d").getImageData(0, 0, 400, 300).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 200) n++; return n; };
    window.st = () => ({ n: E.S.undo.length, r: E.S.redo.length, ink: ink(), full: document.body.classList.contains("ie-full"), drag: !!E.S.drag, tool: E.S.tool, sel: E.S.sel.reduce((a, v) => a + (v ? 1 : 0), 0) }); });
  await p.waitForTimeout(600);
  const m = await ev(() => { const r = SecFloat.windows.menudock.el.getBoundingClientRect(), k = document.getElementById("ieStage").getBoundingClientRect(), t = document.elementFromPoint(k.left + k.width / 2, k.top + k.height / 2); return { stage: !!(t && document.getElementById("ieStage").contains(t)), mid: r.left < 1000 && r.right > 500 && SecFloat.windows.menudock.panel.state().mode === "float" }; });
  check("the ☰ menu docker is not over the picture's middle", m.stage && !m.mid, m);
  const at = async (x, y) => ev(([x, y]) => { const r = document.getElementById("kxPaper").getBoundingClientRect(), z = E.S.zoom; return [r.left + x * z, r.top + y * z]; }, [x, y]);
  const down = async (x, y) => { await p.mouse.move(...await at(x, y)); await p.mouse.down(); }, to = async (x, y) => p.mouse.move(...await at(x, y), { steps: 4 });
  await ev(() => { doc_(); E.setFg("#000000"); E.setTool("pencil"); E.S.size = 9; });
  await down(50, 50); await to(120, 50); await p.mouse.up(); const s1 = await ev(() => st());
  await down(50, 150); await to(200, 150); await p.keyboard.press("Escape"); const s2 = await ev(() => st()); await to(260, 200); await p.mouse.up(); const s3 = await ev(() => st());
  check("Esc in the middle of a stroke: the stroke is gone, the first one stays, full screen stays, nothing is drawn after it", s1.n === 1 && s1.ink > 300 && s2.n === 1 && s2.ink === s1.ink && !s2.drag && s3.ink === s1.ink && s3.n === 1 && s3.full && s3.tool === "pencil", [s1, s2, s3]);
  await down(50, 150); await to(200, 150); await p.keyboard.press("Control+z"); await p.mouse.up(); const s4 = await ev(() => st());
  check("Ctrl+Z in the middle of a stroke takes back THAT stroke, not the one before", s4.n === 1 && s4.ink === s1.ink, s4);
  await p.keyboard.press("Control+z"); const s5 = await ev(() => st()); await p.keyboard.press("Control+Shift+z"); const s6 = await ev(() => st());
  check("…and undo / redo go on as before", s5.n === 0 && s5.ink === 0 && s6.n === 1 && s6.ink === s1.ink, [s5, s6]);
  await ev(() => E.setTool("rect")); await down(40, 40); await to(160, 140); await p.keyboard.press("Escape"); await p.mouse.up(); const s7 = await ev(() => st());
  await ev(() => { E.setTool("move"); }); await down(80, 50); await to(180, 150); await p.keyboard.press("Escape"); await p.mouse.up(); const s8 = await ev(() => st());
  check("Esc in the middle of a selection and of a move: neither happens", s7.sel === 0 && s7.n === 1 && s8.n === 1 && s8.ink === s1.ink && s8.full, [s7, s8]);
  await ev(() => { E.setTool("hand"); E.deselectAll && E.deselectAll(); }); for (let i = 0; i < 4 && (await ev(() => st())).full; i++) { await p.keyboard.press("Escape"); await p.waitForTimeout(250); } const s9 = await ev(() => st()); check("with nothing to let go of, Esc still leaves full screen", !s9.full, s9);
  const mem = await ev(() => { const S = E.S, sz = 512; E.undoMB = 40; E.openDoc(sz, sz, "big513.png", (g) => { g.fillStyle = "#369"; g.fillRect(0, 0, sz, sz); }); const L = S.layers[0], g = L.canvas.getContext("2d"), bytes = () => S.undo.reduce((a, e) => a + e.before.data.length + e.after.data.length, 0) / 1048576;
    let c = E.beginPx(L); g.fillStyle = "#fff"; g.fillRect(100, 200, 30, 20); E.push(E.endPx(L, c, null, "small")); const small = [S.undo[0].rect, bytes()];
    let top = 0; for (let i = 0; i < 60; i++) { c = E.beginPx(L); g.fillStyle = `rgb(${i * 3},${i},9)`; g.fillRect(0, 0, sz, sz); E.push(E.endPx(L, c, null, "full" + i)); top = Math.max(top, bytes()); }
    const n = S.undo.length; for (let i = 0; i < 3; i++) E.undo(); E.undoMB = 0; const px = [...g.getImageData(400, 400, 1, 1).data].slice(0, 3); return { small, top: Math.round(top), n, px }; });
  check("undo's memory: a small change on a big picture keeps only its own part; 60 whole-picture steps stay under the limit (at 4096² 80 steps were 10 GB), the newest undo right", mem.small[0].w === 30 && mem.small[0].h === 20 && mem.small[1] < 0.01 && mem.top <= 42 && mem.n === 20 && mem.n >= 5 && mem.px.join() === "168,56,9", mem);
  const u = await ev(async () => { const w = (ms) => new Promise((r) => setTimeout(r, ms)), S = E.S, o = {}; doc_(); const B = E.makeLayer("B", 400, 300, "shape"); B.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 100, y: 80, w: 90, h: 60, fill: "#3060ff", fillOn: true, strokeOn: false }); D.rasterize(B); E.addLayer(B, "B");
    let n = S.undo.length; E.flow.setWrap(B, true, 14); o.wrapSteps = S.undo.length - n; E.undo(); o.wrapUndo = B.wrap && B.wrap.on; E.redo(); o.wrapRedo = B.wrap && B.wrap.on; E.undo();
    const X = E.makeLayer("X", 400, 300); X.canvas.getContext("2d").fillRect(200, 60, 60, 90); E.addLayer(X, "X"); S.active = S.layers.indexOf(X); E.ui.run("layer.groundshadow"); await w(200); o.gs = !!X.groundShadow; E.undo(); o.gsUndo = !!X.groundShadow;
    S.active = S.layers.indexOf(B); E.ui.run("layer.symbolmake"); await w(300); const ok = document.querySelector(".kxdlg .ok"); if (ok) { ok.click(); await w(200); } const G = S.layers.find((L) => L.symbol); o.sym = !!G; if (G) { S.active = S.layers.indexOf(G); E.ui.run("layer.symbolbreak"); await w(100); o.broken = !G.symbol; E.undo(); o.symBack = !!(G.symbol && G.symbol.def.length); } return o; });
  check("undo brings back: text wrap (one step now), a ground shadow's owner, a broken symbol link", u.wrapSteps === 1 && !u.wrapUndo && u.wrapRedo && u.gs && !u.gsUndo && u.sym && u.broken && u.symBack, u);
  const v = await ev(async () => { const w = (ms) => new Promise((r) => setTimeout(r, ms)), S = E.S, o = {}, hash = (c) => { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let h = 7; for (let i = 0; i < d.length; i += 4) h = Math.imul(h ^ (d[i] << 16 | d[i + 1] << 8 | d[i + 2]) ^ d[i + 3], 16777619); return h; };
    doc_(); const mk = (n, x, f) => { const B = E.makeLayer(n, 400, 300, "shape"); B.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x, y: 40, w: 40, h: 40, fill: f, fillOn: true, strokeOn: false }); D.rasterize(B); E.addLayer(B, n); return B; };
    const a = mk("A", 20, "#ff0000"), c = mk("C", 300, "#0000ff"); E.multi.set([a.id, c.id]); E.ui.run("obj.blend"); await w(300); const X = E.makeLayer("X", 400, 300); X.canvas.getContext("2d").fillRect(200, 160, 60, 90); E.addLayer(X, "X"); S.active = S.layers.indexOf(X); E.ui.run("layer.groundshadow"); await w(200);
    const by = await E.bgi.toBytes(); await E.bgi.openBytes(by.bytes, "links.bgi"); await w(300); const N = (n) => S.layers.find((l) => l.name === n), V = S.layers.find((l) => l.vblend);
    o.ends = V.vblend.a === N("A").id && V.vblend.b === N("C").id; o.shadow = S.layers.some((l) => l.id === N("X").groundShadow && l.groundOf === N("X").id); const h0 = hash(V.canvas); E.setLayer(N("A"), "move", (x) => { x.shape.y = 200; }); await w(600); o.follows = hash(V.canvas) !== h0; return o; });
  check("a .bgi saved and opened again: a blend still follows its ends, a ground shadow still belongs to its layer", v.ends && v.shadow && v.follows, v);
  const j = await ev(async () => { const w = (ms) => new Promise((r) => setTimeout(r, ms)), out = {}; E.setFull(true); await w(500); doc_(); await w(200); const y = () => document.getElementById("kxPaper").getBoundingClientRect().top, y0 = y(); let bars = new Set();
    for (const t of ["pencil", "type", "puzzle", "shape", "light_sun", "move", "wand"]) { E.setTool(t); await w(90); bars.add(Math.round(document.getElementById("ieStage").getBoundingClientRect().top)); out[t] = Math.round((y() - y0) * 10) / 10; } return { out, bars: bars.size }; });
  check("changing the tool does not move the picture (the options bar's height does change)", j.bars > 1 && Object.values(j.out).every((d) => Math.abs(d) <= 1), j);
  check("no page errors", errs.length === 0, errs); await b.close(); console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
