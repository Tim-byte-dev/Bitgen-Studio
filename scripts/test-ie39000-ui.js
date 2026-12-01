#!/usr/bin/env node
/* bitGen Studio 3.90.0 against the RUNNING app (+ a real browser): Hue / Saturation / Color / Luminosity = the browser's
 * own compositing; the Brush's Mode chooser; a Color stroke in a 16-bit document laid on in 16 bits (canvas = copy, the
 * in-between values kept); Save as PSD of a 16-bit document = a 16-bit PSD (read back: 16 bits, the layer's own values, a
 * group, the blend mode). Screenshot /tmp/b16390.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.b16 && window.imageEditorInstance.E.psdToBuffer16, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    /* ---- the formulas against the browser's own compositing */
    const bm = await ev(() => { const P = window.PC16, out = {};
      for (const [bk, src] of [[[100, 150, 200], [200, 80, 30]], [[30, 200, 90], [240, 240, 20]], [[250, 240, 230], [10, 20, 220]]]) for (const m of P.NONSEP) {
        const c = document.createElement("canvas"); c.width = c.height = 1; const g = c.getContext("2d"); g.fillStyle = `rgb(${bk})`; g.fillRect(0, 0, 1, 1); g.globalAlpha = 0.6; g.globalCompositeOperation = m; g.fillStyle = `rgb(${src})`; g.fillRect(0, 0, 1, 1);
        const d = g.getImageData(0, 0, 1, 1).data, r = P.compositePx(m, bk.map((v) => v / 255), 1, src.map((v) => v / 255), 0.6);
        out[m] = Math.max(out[m] || 0, ...[0, 1, 2].map((k) => Math.abs(d[k] - r[k] * 255))); }
      return out; });
    check("Hue, Saturation, Color, Luminosity in 16 bits = the browser's own compositing (within 2 levels, three colour pairs)", Object.values(bm).every((v) => v <= 2) && Object.keys(bm).length === 4, bm);
    /* ---- a 16-bit document: a fine ramp in grey */
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(512, 64, "ramp390.png", (g) => { for (let x = 0; x < 512; x++) { const v = Math.round(x / 2); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 1, 64); } }); });
    await p.waitForTimeout(300);
    await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), W = E.S.w, H = E.S.h; E.b16.set(16); const hi = new Uint16Array(W * H * 4);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4, v = Math.round(x * 65535 / 511); hi[o] = hi[o + 1] = hi[o + 2] = v; hi[o + 3] = 65535; }
      E.b16.setHi(L, hi); });
    await p.waitForTimeout(200);
    const st = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), W = E.S.w, hi = E.b16.hiOf(L), c = new Set(); for (let x = 0; x < W; x++) c.add(hi[(8 * W + x) * 4]); return { bits: E.S.bits, c16: c.size }; });
    check("a 16-bit document with a 512-step grey ramp", st.bits === 16 && st.c16 >= 500, st);
    /* ---- the Brush's Mode chooser */
    await ev(() => { const E = window.imageEditorInstance.E; E.setTool("paint"); E.S.preset = "round"; E.renderOptions(); });
    await p.waitForTimeout(200);
    const opts = await ev(() => { const s = document.getElementById("kxBMode"); return s ? Array.from(s.options).map((o) => o.value) : null; });
    check("Brush options: a Mode chooser - the preset's own, Normal … Hue, Saturation, Color, Luminosity", opts && opts[0] === "" && ["normal", "multiply", "hue", "saturation", "color", "luminosity"].every((m) => opts.includes(m)), opts);
    await p.selectOption("#kxBMode", "color");
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S; S.fg = "#ff3000"; S.opacity = 1; S.flow = 1; S.size = 10; E.renderOptions(); window.__hb = E.b16.hiOf(E.layer()).slice(); });
    await p.screenshot({ path: "/tmp/b16390.png" });
    const xy = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, r = E.stage.getBoundingClientRect(); return { x0: r.left + S.panX + 40 * S.zoom, x1: r.left + S.panX + 470 * S.zoom, y: r.top + S.panY + 32 * S.zoom, mode: S.bmode }; });
    await p.mouse.move(xy.x0, xy.y); await p.mouse.down(); for (let k = 1; k <= 20; k++) await p.mouse.move(xy.x0 + (xy.x1 - xy.x0) * k / 20, xy.y); await p.mouse.up(); await p.waitForTimeout(300);
    const cs = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), W = E.S.w, hi = E.b16.hiOf(L), d = L.canvas.getContext("2d").getImageData(0, 0, W, E.S.h).data, b = window.__hb, P = window.PC16;
      let agree = 0; for (let i = 0; i < d.length; i++) if (Math.round(hi[i] / 257) === d[i]) agree++;
      let n = 0, red = 0, lumOk = 0, off = 0; for (let x = 100; x < 400; x++) { const o = (32 * W + x) * 4; if (hi[o] === b[o] && hi[o + 1] === b[o + 1]) continue; n++;
        if (hi[o] > hi[o + 1] && hi[o + 1] >= hi[o + 2]) red++;
        if (Math.abs(P.lumOf([hi[o], hi[o + 1], hi[o + 2]]) - b[o]) <= 300) lumOk++;
        if (hi[o] % 257 || hi[o + 1] % 257) off++; }
      return { agree, all: d.length, n, red, lumOk, off, mode: E.S.bmode }; });
    check("a Color stroke in a 16-bit document: laid on in 16 bits - the ramp turns red-orange, each pixel keeps its grey's brightness, the in-between values kept; canvas = copy", cs.agree === cs.all && cs.n >= 250 && cs.red === cs.n && cs.lumOk === cs.n && cs.off > cs.n * 0.8 && cs.mode === "color", cs);
    /* ---- Save as PSD in 16 bits */
    const ps = await ev(async () => { const E = window.imageEditorInstance.E, L = E.layer(); E.setLayer(L, "blend", (x) => { x.blend = "luminosity"; });
      const { buf, notes } = E.psdToBuffer16(), A = await E.agPsd(), psd = A.readPsd(buf, { useImageData: true, skipThumbnail: true }), c = psd.children[psd.children.length - 1], hi = E.b16.hiOf(L);
      let same = 0, n = 0; const id = c.imageData; for (let y = 0; y < id.height; y++) for (let x = 0; x < id.width; x++) { const s = (y * id.width + x) * 4, d = ((y + c.top) * E.S.w + x + c.left) * 4; for (let k = 0; k < 4; k++) { n++; if (id.data[s + k] === hi[d + k]) same++; } }
      E.setLayer(L, "blend", (x) => { x.blend = "normal"; });
      return { bits: psd.bitsPerChannel, kids: psd.children.length, blend: c.blendMode, same, n, notes: { bits16: notes.bits16 }, merged: psd.imageData && psd.imageData.data instanceof Uint16Array }; });
    check("Save as PSD of a 16-bit document: a 16-bit PSD - the layer's own 16-bit values exactly, its blend mode, a 16-bit merged picture", ps.bits === 16 && ps.same === ps.n && ps.n > 0 && ps.blend === "luminosity" && ps.notes.bits16 >= 1 && ps.merged, ps);
    await ev(() => window.imageEditorInstance.E.ui.run("file.savepsd")); await p.waitForTimeout(250);
    const dlg = await ev(() => { const c = document.getElementById("ps16"); return c ? c.checked : null; });
    check("the Save as PSD dialog offers 16 bits per channel (on)", dlg === true, dlg);
    await ev(() => { const d = document.querySelector(".kxdlg.pcd .cancel") || document.querySelector(".kxdlg .cancel"); if (d) d.click(); });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
