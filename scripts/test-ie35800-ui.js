#!/usr/bin/env node
/* bitGen Studio 3.58.0 against the RUNNING app (+ a real browser): 16 BITS PER CHANNEL - a 16-bit PNG (a smooth ramp with
 * values between the 8-bit steps) opened through File ▸ Open as a 16-bit document, Levels on it (no banding - the 8-bit
 * document bands), undo / redo giving the exact 16-bit values back, an 8-bit filter taken in pixel by pixel, a selection,
 * an adjustment layer in the 16-bit export, File ▸ Export 16-bit PNG read back, Image ▸ Mode 8 / 16 + undo, an ordinary
 * PNG still 8 bits, and (with 📷 RAW files / RAW_PY in the app) a RAW file opened in 16 bits. No Playwright = SKIP. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os"), zlib = require("zlib");
const { execSync, execFileSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const B = require(path.join(__dirname, "..", "ext", "imageeditdock", "pc16.js"));
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  // a 512 x 16 16-bit PNG: grey from 100.0 to 120.0 (8-bit units) along x - 21 8-bit steps, 512 16-bit ones
  const W = 512, H = 16, px = new Uint16Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = Math.round((100 + 20 * x / (W - 1)) * 257), o = (y * W + x) * 4; px[o] = px[o + 1] = px[o + 2] = v; px[o + 3] = 65535; }
  const png16 = Buffer.from(await B.encodePng16(px, W, H, async (b) => new Uint8Array(zlib.deflateSync(Buffer.from(b)))));
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.b16, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => localStorage.setItem("h3.ie.color.settings", JSON.stringify({ working: "srgb", onOpen: "convert", embed: true })));
    // the in-page helpers: distinct 8-bit values along row 8 of the canvas / of the 16-bit copy
    const stat = () => ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), W = E.S.w, d = L.canvas.getContext("2d").getImageData(0, 8, W, 1).data, hi = E.b16.on() ? E.b16.hiOf(L) : null;
      const c8 = new Set(), c16 = new Set(); for (let x = 0; x < W; x++) { c8.add(d[x * 4]); if (hi) c16.add(hi[(8 * W + x) * 4]); }
      return { bits: E.S.bits, w: E.S.w, c8: c8.size, c16: c16.size, first: hi ? Array.from(hi.slice((8 * W) * 4, (8 * W) * 4 + 4)) : null, mid: hi ? hi[(8 * W + 256) * 4] : null, badge: (document.getElementById("pc16Badge") || {}).textContent || "" }; });

    /* ---- File ▸ Open a 16-bit PNG */
    await p.setInputFiles("#ieFile", { name: "ramp16.png", mimeType: "image/png", buffer: png16 });
    await p.waitForFunction(() => window.imageEditorInstance.E.S.name === "ramp16.png", null, { timeout: 15000 }); await p.waitForTimeout(300);
    const s0 = await stat();
    check("File ▸ Open a 16-bit PNG: a 16-bit document (the badge says so), its values kept (512 different ones in a row - the canvas shows 21)", s0.bits === 16 && s0.w === 512 && s0.c16 >= 500 && s0.c8 === 21 && /16-bit/.test(s0.badge), s0);
    const menu = await ev(() => { const E = window.imageEditorInstance.E, I = E.ui.MENUS.find((m) => m[0] === "Image")[1].find((x) => x && x.label === "Mode"); return I ? I.items.join() : ""; });
    check("Image ▸ Mode has 8 Bits/Channel then 16 Bits/Channel", /mode\.8bit,mode\.16bit/.test(menu), menu);
    /* ---- Levels 100 → 120 stretched to the full range */
    await ev(() => window.imageEditorInstance.E.applyFilter("levels", { inBlack: 100, inWhite: 120 }));
    const s1 = await stat();
    check("Levels 100 → 120 in 16 bits: the ramp is smooth - 250+ different 8-bit values on the canvas (8 bits would give 21 steps)", s1.c8 >= 250 && s1.c16 >= 500, s1);
    /* ---- the same in an 8-bit document */
    const banded = await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(512, 16, "ramp8.png", (g) => { for (let x = 0; x < 512; x++) { const v = Math.round(100 + 20 * x / 511); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 1, 16); } });
      const b0 = E.S.bits; E.applyFilter("levels", { inBlack: 100, inWhite: 120 }); const d = E.layer().canvas.getContext("2d").getImageData(0, 8, 512, 1).data, c = new Set(); for (let x = 0; x < 512; x++) c.add(d[x * 4]); return { bits: b0, c8: c.size }; });
    check("…the same Levels in an 8-bit document: 21 steps (banding) - a new document starts at 8 bits", banded.bits === 8 && banded.c8 === 21, banded);
    /* ---- back to the 16-bit one: undo / redo */
    await p.setInputFiles("#ieFile", { name: "ramp16.png", mimeType: "image/png", buffer: png16 });
    await p.waitForFunction(() => window.imageEditorInstance.E.S.name === "ramp16.png" && window.imageEditorInstance.E.S.bits === 16, null, { timeout: 15000 }); await p.waitForTimeout(300);
    const a0 = await stat();
    await ev(() => window.imageEditorInstance.E.applyFilter("levels", { inBlack: 100, inWhite: 120 }));
    const a1 = await stat();
    await ev(() => window.imageEditorInstance.E.undo()); const a2 = await stat();
    check("Ctrl+Z: the exact 16-bit values from before the Levels come back (not the 8-bit ones)", JSON.stringify(a2.first) === JSON.stringify(a0.first) && a2.mid === a0.mid && a2.c16 === a0.c16, { a0, a2 });
    await ev(() => window.imageEditorInstance.E.redo()); const a3 = await stat();
    check("Ctrl+Y: and the 16-bit Levels result again", a3.mid === a1.mid && a3.c16 === a1.c16 && a3.c8 === a1.c8, { a1, a3 });
    /* ---- an 8-bit filter (not in 16 bits yet) taken in pixel by pixel */
    const g8 = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(); E.selectAll ? E.selectAll() : null; E.deselect && E.deselect();
      E.applyFilter("median", { radius: 2 });
      const d = L.canvas.getContext("2d").getImageData(0, 0, E.S.w, E.S.h).data, hi = E.b16.hiOf(L); let agree = 0; for (let i = 0; i < d.length; i++) if (Math.round(hi[i] / 257) === d[i]) agree++;
      return { agree, n: d.length }; });
    check("an 8-bit filter (Median): the 16-bit copy takes its pixels - it agrees with the canvas everywhere", g8.agree === g8.n, g8);
    await ev(() => window.imageEditorInstance.E.undo());
    /* ---- a selection: Invert on the left half only */
    const sel = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), W = E.S.w, H = E.S.h, before = E.b16.hiOf(L).slice();
      const m = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W / 2; x++) m[y * W + x] = 255; E.changeSel(m);
      E.applyFilter("invert", {}); const hi = E.b16.hiOf(L); E.deselect();
      const L0 = (8 * W + 10) * 4, R0 = (8 * W + 400) * 4; return { left: [before[L0], hi[L0]], right: [before[R0], hi[R0]] }; });
    check("Invert inside a selection (the left half): 16-bit values inverted there (65535 - v), the right half untouched", sel.left[1] === 65535 - sel.left[0] && sel.right[1] === sel.right[0], sel);
    await ev(() => window.imageEditorInstance.E.undo());
    /* ---- a filter in 16 bits: Gaussian Blur */
    const gz = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(); E.applyFilter("gaussian", { radius: 3 });
      const d = L.canvas.getContext("2d").getImageData(0, 0, E.S.w, E.S.h).data, hi = E.b16.hiOf(L); let agree = 0, off = 0; for (let i = 0; i < d.length; i++) { if (Math.round(hi[i] / 257) === d[i]) agree++; if (hi[i] % 257) off++; }
      E.undo(); return { agree, off, n: d.length }; });
    check("Gaussian Blur in a 16-bit document works in 16 bits (in-between values), the canvas made from them", gz.agree === gz.n && gz.off > gz.n / 4, gz);
    /* ---- 3.61.0: a Brush stroke at 50 % in 16 bits */
    const pb = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, r = E.stage.getBoundingClientRect(); E.setTool("paint"); S.preset = S.preset || "round"; S.fg = "#ff0000"; S.opacity = 0.5; S.size = 6;
      const before = E.b16.hiOf(E.layer()).slice(); window.__b16before = before; return { x0: r.left + S.panX + 40 * S.zoom, x1: r.left + S.panX + 470 * S.zoom, y: r.top + S.panY + 8.5 * S.zoom }; });
    await p.mouse.move(pb.x0, pb.y); await p.mouse.down(); for (let k = 1; k <= 20; k++) await p.mouse.move(pb.x0 + (pb.x1 - pb.x0) * k / 20, pb.y); await p.mouse.up(); await p.waitForTimeout(300);
    const pt = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), W = E.S.w, hi = E.b16.hiOf(L), d = L.canvas.getContext("2d").getImageData(0, 0, W, E.S.h).data, before = window.__b16before;
      let agree = 0; for (let i = 0; i < d.length; i++) if (Math.round(hi[i] / 257) === d[i]) agree++;
      const g = new Set(); let half = 0, n = 0; for (let x = 100; x < 400; x++) { const o = (8 * W + x) * 4; g.add(hi[o + 1]); const a = 1 - hi[o + 1] / before[o + 1]; if (a < 0.05) continue; n++; if (a <= 0.51 && Math.abs(hi[o] - (65535 * a + before[o] * (1 - a))) <= 3) half++; }
      return { agree, all: d.length, greens: g.size, half, n }; });
    check("a Brush stroke (red, 50 %) in a 16-bit document: laid on in 16 bits - each pixel is exactly red over the ramp by its coverage (≤ 50 %), the ramp's 16-bit steps showing through; canvas and copy agree", pt.agree === pt.all && pt.greens >= 280 && pt.n >= 100 && pt.half === pt.n, pt);
    await ev(() => window.imageEditorInstance.E.undo());
    const pu = await ev(() => { const E = window.imageEditorInstance.E, hi = E.b16.hiOf(E.layer()), b = window.__b16before; let same = 0; for (let i = 0; i < hi.length; i++) if (hi[i] === b[i]) same++; return { same, n: hi.length }; });
    check("…Ctrl+Z: the exact 16-bit values from before the stroke", pu.same === pu.n, pu);
    /* ---- 3.62.0: Dodge keeps the in-between part; Duplicate Layer carries the 16 bits */
    const db = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, r = E.stage.getBoundingClientRect(); E.setTool("dodge"); S.size = 40;
      window.__b16before = E.b16.hiOf(E.layer()).slice(); return { x0: r.left + S.panX + 40 * S.zoom, x1: r.left + S.panX + 470 * S.zoom, y: r.top + S.panY + 8.5 * S.zoom }; });
    await p.mouse.move(db.x0, db.y); await p.mouse.down(); for (let k = 1; k <= 20; k++) await p.mouse.move(db.x0 + (db.x1 - db.x0) * k / 20, db.y); await p.mouse.up(); await p.waitForTimeout(300);
    const dg = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), W = E.S.w, hi = E.b16.hiOf(L), d = L.canvas.getContext("2d").getImageData(0, 0, W, E.S.h).data, b = window.__b16before;
      let agree = 0, moved = 0, kept = 0; for (let i = 0; i < d.length; i++) { if (Math.round(hi[i] / 257) === d[i]) agree++; if (hi[i] !== b[i] && (i & 3) !== 3) { moved++; if ((hi[i] - b[i]) % 257 === 0) kept++; } }
      E.setTool("rect"); return { agree, all: d.length, moved, kept }; });
    check("a Dodge stroke in a 16-bit document: the values it lightens keep their in-between part (moved by whole 8-bit steps), canvas = copy", dg.agree === dg.all && dg.moved > 500 && dg.kept === dg.moved, dg);
    await ev(() => window.imageEditorInstance.E.undo());
    /* ---- 3.64.0: the Clone Stamp (current layer) in 16 bits */
    const cl = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, r = E.stage.getBoundingClientRect(); E.changeSel(new Uint8Array(S.w * S.h)); E.setTool("clone"); S.size = 30; S.opacity = 1; S.cloneAligned = true; S.cloneAll = false;
      window.__b16before = E.b16.hiOf(E.layer()).slice(); const X = (x) => r.left + S.panX + x * S.zoom, Y = (y) => r.top + S.panY + y * S.zoom; return { sx: X(60), sy: Y(8), x0: X(300), x1: X(420), y: Y(8) }; });
    await p.keyboard.down("Alt"); await p.mouse.click(cl.sx, cl.sy); await p.keyboard.up("Alt"); await p.waitForTimeout(100);
    await p.mouse.move(cl.x0, cl.y); await p.mouse.down(); for (let k = 1; k <= 12; k++) await p.mouse.move(cl.x0 + (cl.x1 - cl.x0) * k / 12, cl.y); await p.mouse.up(); await p.waitForTimeout(300);
    const cs = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), W = E.S.w, hi = E.b16.hiOf(L), d = L.canvas.getContext("2d").getImageData(0, 0, W, E.S.h).data, b = window.__b16before;
      let agree = 0, moved = 0, off = 0; for (let i = 0; i < d.length; i++) { if (Math.round(hi[i] / 257) === d[i]) agree++; if ((i & 3) !== 3 && hi[i] !== b[i]) { moved++; if (hi[i] % 257) off++; } }
      const st = document.getElementById("ieStatus").textContent, tool = E.S.tool, offv = E.S.cloneOff; E.setTool("rect"); return { agree, all: d.length, moved, off, st, tool, offv }; });
    check("a Clone Stamp stroke in a 16-bit document: the cloned pixels carry the source's in-between values (not whole 8-bit steps), canvas = copy", cs.agree === cs.all && cs.moved > 300 && cs.off > cs.moved * 0.8, cs);
    await ev(() => window.imageEditorInstance.E.undo());
    const du = await ev(() => { const E = window.imageEditorInstance.E, src = E.b16.hiOf(E.layer()).slice(); E.duplicateLayer(); const hi = E.b16.hiOf(E.layer()); let same = 0; for (let i = 0; i < hi.length; i++) if (hi[i] === src[i]) same++; const n = E.S.layers.length; E.undo(); return { same, all: hi.length, n }; });
    check("Layer ▸ Duplicate Layer: the copy has the original's 16-bit values", du.n >= 2 && du.same === du.all, du);
    /* ---- 3.65.0: the blend modes' formulas against the browser's own compositing */
    const bm = await ev(() => { const P = window.PC16, out = {};
      for (const m of P.SEPARABLE) { const c = document.createElement("canvas"); c.width = c.height = 1; const g = c.getContext("2d"); g.fillStyle = "rgb(100,150,200)"; g.fillRect(0, 0, 1, 1); g.globalAlpha = 0.6; g.globalCompositeOperation = m; g.fillStyle = "rgb(200,80,30)"; g.fillRect(0, 0, 1, 1);
        const d = g.getImageData(0, 0, 1, 1).data, r = P.compositePx(m, [100 / 255, 150 / 255, 200 / 255], 1, [200 / 255, 80 / 255, 30 / 255], 0.6);
        out[m] = Math.max(...[0, 1, 2].map((k) => Math.abs(d[k] - r[k] * 255))); }
      return out; });
    check("every separable blend mode in 16 bits = the browser's own compositing (within 2 levels) - Multiply, Screen, Overlay … Exclusion", Object.values(bm).every((v) => v <= 2) && Object.keys(bm).length === 11, bm);
    /* ---- File ▸ Export 16-bit PNG, read back */
    const ex = await ev(async () => { const E = window.imageEditorInstance.E, L = E.layer(), r = await E.b16.exportPng16("rt", false), d = await E.b16.decodePng(r.png), hi = E.b16.hiOf(L);
      let same = 0; for (let i = 0; i < hi.length; i++) if (Math.abs(d.rgba16[i] - hi[i]) <= 1) same++; return { bits: d.bits, w: d.w, same, n: hi.length, exact: r.exact, name: r.name }; });
    check("File ▸ Export 16-bit PNG: a 16-bit PNG whose values are the document's 16-bit ones", ex.bits === 16 && ex.w === 512 && ex.same === ex.n && ex.exact && ex.name === "rt.png", ex);
    /* ---- an adjustment layer goes into the 16-bit export in 16 bits (on the ramp as opened) */
    await p.setInputFiles("#ieFile", { name: "ramp16b.png", mimeType: "image/png", buffer: png16 });
    await p.waitForFunction(() => window.imageEditorInstance.E.S.name === "ramp16b.png" && window.imageEditorInstance.E.S.bits === 16, null, { timeout: 15000 }); await p.waitForTimeout(300);
    const ad = await ev(async () => { const E = window.imageEditorInstance.E; E.newAdjust("levels"); const A = E.layer(); E.setLayer(A, "levels", (x) => { Object.assign(x.adj.params, { inBlack: 100, inWhite: 120 }); });
      const r = await E.b16.exportPng16("adj", false), d = await E.b16.decodePng(r.png), W = E.S.w, c8 = new Set(); for (let x = 0; x < W; x++) c8.add(Math.round(d.rgba16[(8 * W + x) * 4] / 257));
      return { c8: c8.size, exact: r.exact, why: r.why }; });
    check("a Levels ADJUSTMENT LAYER over the 16-bit ramp: the 16-bit export is smooth (250+ values), nothing taken from the 8-bit picture", ad.c8 >= 250 && ad.exact && !ad.why, ad);
    /* ---- 3.63.0: Merge Down / Flatten Image keep 16 bits */
    const md = await ev(() => { const E = window.imageEditorInstance.E, W = E.S.w; E.mergeDown(); const L = E.layer(), hi = E.b16.hiOf(L), d = L.canvas.getContext("2d").getImageData(0, 0, W, E.S.h).data;
      const c16 = new Set(); for (let x = 0; x < W; x++) c16.add(hi[(8 * W + x) * 4]); let agree = 0; for (let i = 0; i < d.length; i++) if (Math.round(hi[i] / 257) === d[i]) agree++;
      const n = E.S.layers.length, keep = hi.slice(); E.undo(); E.redo(); const h2 = E.b16.hiOf(E.layer()); let same = 0; for (let i = 0; i < h2.length; i++) if (h2[i] === keep[i]) same++; E.undo();
      return { c16: c16.size, agree, all: d.length, n, type: L.type, redoSame: same === h2.length }; });
    check("Layer ▸ Merge Down of the Levels adjustment layer: the merged pixels are 16-bit (500+ different values in a row), canvas = copy; undo + redo = the same 16-bit values", md.type === "pixel" && md.n === 1 && md.c16 >= 500 && md.agree === md.all && md.redoSame, md);
    const fl = await ev(() => { const E = window.imageEditorInstance.E, W = E.S.w; E.mergeVisible(true); const L = E.layer(), hi = E.b16.hiOf(L); const c16 = new Set(); for (let x = 0; x < W; x++) c16.add(hi[(8 * W + x) * 4]); E.undo(); return { c16: c16.size, name: L.name }; });
    check("Layer ▸ Flatten Image keeps the 16 bits too", fl.name === "Background" && fl.c16 >= 500, fl);
    const tx = await ev(async () => { const E = window.imageEditorInstance.E, L = E.layer(); E.setLayer(L, "blend", (x) => { x.blend = "multiply"; }); const r = await E.b16.exportPng16("bl", false), d = await E.b16.decodePng(r.png);
      let off = 0; for (let i = 0; i < d.rgba16.length; i++) if (d.rgba16[i] % 257) off++; return { exact: r.exact, why: r.why, off, status: document.getElementById("ieStatus").textContent }; });
    check("a layer it cannot composite in 16 bits yet (a blend mode): the PNG is the 8-bit picture, and the status says which layer", !tx.exact && tx.off === 0 && /not composited in 16 bits yet/.test(tx.status) && tx.why, tx);
    await ev(() => window.imageEditorInstance.E.undo()); await ev(() => window.imageEditorInstance.E.undo()); await ev(() => window.imageEditorInstance.E.undo());
    /* ---- 3.60.0: Export 16-bit TIFF and open it again; a .bgi keeps the 16 bits */
    const tif = await ev(async () => { const E = window.imageEditorInstance.E, r = await E.b16.exportTiff16("rt", false); let s = ""; for (const x of r.tif) s += String.fromCharCode(x); return { b64: btoa(s), exact: r.exact }; });
    await p.setInputFiles("#ieFile", { name: "back.tif", mimeType: "image/tiff", buffer: Buffer.from(tif.b64, "base64") });
    await p.waitForFunction(() => window.imageEditorInstance.E.S.name === "back.tif", null, { timeout: 15000 }); await p.waitForTimeout(300);
    const tb = await stat();
    check("File ▸ Export 16-bit TIFF then File ▸ Open it: a 16-bit document with the 16-bit values (512 in a row)", tif.exact && tb.bits === 16 && tb.c16 >= 500 && tb.w === 512, tb);
    const bg = await ev(async () => { const E = window.imageEditorInstance.E, before = E.b16.hiOf(E.layer()).slice(), r = await E.bgi.toBytes(); await E.bgi.openBytes(r.bytes, "kept16.bgi");
      const hi = E.b16.hiOf(E.layer()); let same = 0; for (let i = 0; i < hi.length; i++) if (hi[i] === before[i]) same++; return { bits: E.S.bits, same, n: hi.length, badge: (document.getElementById("pc16Badge") || {}).textContent }; });
    check("Save Project (.bgi) and open it again: still 16 bits, every 16-bit value the same", bg.bits === 16 && bg.same === bg.n && /16-bit/.test(bg.badge), bg);
    /* ---- 3.65.0: a 16-bit PSD opens as a 16-bit document */
    const psdPath = path.join(os.tmpdir(), "r16-" + process.pid + ".psd"); execFileSync(process.env.PYTHON || "python3", [path.join(__dirname, "make_psd16.py"), psdPath, "128", "8"]);
    await p.setInputFiles("#pcPsdFile", { name: "ramp16.psd", mimeType: "image/vnd.adobe.photoshop", buffer: fs.readFileSync(psdPath) }); fs.rmSync(psdPath, { force: true });
    await p.waitForFunction(() => /ramp16/.test(window.imageEditorInstance.E.S.name || "") && window.imageEditorInstance.E.S.w === 128, null, { timeout: 20000 }); await p.waitForTimeout(400);
    const ps = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((x) => x.type === "pixel"), hi = E.b16.hiOf(L), c = new Set(); for (let x = 0; x < 128; x++) c.add(hi[(4 * 128 + x) * 4]);
      return { bits: E.S.bits, c16: c.size, v0: hi[(4 * 128) * 4], name: L.name, status: document.getElementById("ieStatus").textContent }; });
    check("File ▸ Open PSD… of a 16-bit PSD: a 16-bit document, the layer's own 16-bit values (128 different in a row, the first 100 x 257)", ps.bits === 16 && ps.c16 === 128 && ps.v0 === 25700 && ps.name === "Ramp", ps);
    /* ---- Image ▸ Mode ▸ 8 Bits/Channel and undo */
    await ev(() => window.imageEditorInstance.E.ui.run("mode.8bit")); const m8 = await stat();
    await ev(() => window.imageEditorInstance.E.undo()); const m16 = await stat();
    check("Image ▸ Mode ▸ 8 Bits/Channel: an 8-bit document (no badge); Ctrl+Z: 16 bits again", m8.bits === 8 && m8.badge === "" && m16.bits === 16 && /16-bit/.test(m16.badge), { m8, m16 });
    /* ---- an ordinary PNG stays 8 bits */
    const plain = await ev(async () => { const c = document.createElement("canvas"); c.width = 8; c.height = 8; c.getContext("2d").fillRect(0, 0, 4, 4); const u = new Uint8Array(await (await new Promise((ok) => c.toBlob(ok, "image/png"))).arrayBuffer()); let s = ""; for (const x of u) s += String.fromCharCode(x); return btoa(s); });
    await p.setInputFiles("#ieFile", { name: "plain8.png", mimeType: "image/png", buffer: Buffer.from(plain, "base64") });
    await p.waitForFunction(() => window.imageEditorInstance.E.S.name === "plain8.png", null, { timeout: 15000 });
    check("an 8-bit PNG opens as before: an 8-bit document", (await ev(() => window.imageEditorInstance.E.S.bits)) === 8);
    /* ---- a RAW file in 16 bits (needs 📷 RAW files in the app) */
    const st = await (await p.request.get(URL_ + "api/imageedit/raw/status")).json();
    if (st.installed) {
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "r16-")), dng = path.join(tmp, "t.dng");
      execFileSync(process.env.PYTHON || "python3", [path.join(__dirname, "test-rawdevelop.py"), "--dng", dng]);
      await ev(() => { localStorage.removeItem("h3.ie.raw.last"); localStorage.setItem("h3.ie.color.settings", JSON.stringify({ working: "prophoto", onOpen: "convert", embed: true })); });
      await p.setInputFiles("#ieFile", { name: "R16.dng", mimeType: "application/octet-stream", buffer: fs.readFileSync(dng) });
      await p.waitForFunction(() => { const c = document.getElementById("rawCanvas"); return c && c.dataset.state === "developed"; }, null, { timeout: 30000 });
      const box = await ev(() => document.getElementById("raw16").checked);
      await p.click("#rawOk"); await p.waitForFunction(() => !document.getElementById("pcRawDlg"), null, { timeout: 30000 }); await p.waitForTimeout(300);
      const r16 = await ev(async () => { const E = window.imageEditorInstance.E, hi = E.b16.hiOf(E.layer()); let off = 0; for (let i = 0; i < hi.length; i++) if (hi[i] % 257) off++;
        const r = await E.b16.exportPng16("raw16", false); let s = ""; for (let i = 0; i < Math.min(r.png.length, 400); i++) s += String.fromCharCode(r.png[i]); return { bits: E.S.bits, off, prof: E.S.profile && E.S.profile.name, iccp: s.indexOf("iCCP") > 0 }; });
      check("📷 Camera Raw with ☑ 16 bits/channel (the default): a 16-bit document whose values are NOT 8-bit ones x 257 (real 16-bit data from LibRaw)", box && r16.bits === 16 && r16.off > 1000, r16);
      check("…in the working space (ProPhoto RGB), and its 16-bit PNG carries the profile (iCCP)", r16.prof === "ProPhoto RGB" && r16.iccp, r16);
      await ev(() => localStorage.setItem("h3.ie.color.settings", JSON.stringify({ working: "srgb", onOpen: "convert", embed: true })));
      fs.rmSync(tmp, { recursive: true, force: true });
    } else console.log("NOTE: 📷 RAW files is not installed in this app - the RAW-in-16-bits legs were not run (start the app with RAW_PY=python3)");
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: " + (e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
