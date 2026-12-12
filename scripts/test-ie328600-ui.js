#!/usr/bin/env node
/* bitGen Studio 3.286.0 in a REAL browser: the 🪧 sign backlight picks the sign from a click in a letter's HOLE (it found the
 * background before - Tim: "the backlight tool doesn't work"), lights the wall round it and mirrors it under itself (Reflect %); the
 * new 🪞 Reflection tool (G group): ✨ Gloss on a shape (its top lighter), 🪞 Mirror under it (its colour fading down), 🌊 Water
 * (rippled rows), a drag down = its length, ✕ Remove. Pictures /tmp/ie3286sign.png, /tmp/ie3286refl.png, /tmp/ie3286.png */
"use strict";
const path = require("path");
const { execSync } = require("child_process"), fs = require("fs");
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
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.lights && window.imageEditorInstance.E.tools.reflect, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => { window.__lum = (c, x0, y0, w, h) => { const d = c.getContext("2d").getImageData(x0, y0, w, h).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return s / (d.length / 4) / 3; };
      window.__rgb = (c, x0, y0, w, h) => { const d = c.getContext("2d").getImageData(x0, y0, w, h).data, s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) { s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; } return s.map((v) => Math.round(v / (d.length / 4))); }; });
    // 🪧 a click INSIDE the C (no ink there)
    const s1 = await ev(async () => {
      const E = window.imageEditorInstance.E, D = window.PCDoc, S = E.S;
      E.openDoc(800, 400, "sign.png", (g) => { g.fillStyle = "#cfccc4"; g.fillRect(0, 0, 800, 400); });
      const T = E.makeLayer("CALE", 800, 400, "text"); T.text = Object.assign({}, D.TEXT_DEFAULT, { str: "CALE", x: 150, y: 90, size: 160, weight: 700, font: "DejaVu Serif", color: "#1a1612", align: "left" }); D.rasterize(T); E.addLayer(T, "CALE");
      const ink = (() => { const c = T.canvas, d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let y1 = -1, x0 = 1e9; for (let i = 3; i < d.length; i += 4) if (d[i] > 8) { const k = (i - 3) / 4, x = k % c.width, y = (k - x) / c.width; if (y > y1) y1 = y; if (x < x0) x0 = x; } return { y1, x0 }; })();
      const before = E.flatten(), hole = T.canvas.getContext("2d").getImageData(230, 170, 1, 1).data[3];
      E.setActive(0); E.setTool("light_sign"); const Tl = E.tools.light_sign; Tl.down({}, 230, 170); Tl.up && Tl.up();
      await new Promise((r) => setTimeout(r, 300));
      const LL = S.layers.find((x) => x.adj && x.adj.kind === "lights"), q = LL && LL.adj.params.lights[0], after = E.flatten();
      const above = window.__lum(after, 300, ink.y1 + 4, 200, 6), wallFar = window.__lum(after, 20, 20, 40, 40), below = window.__lum(after, 300, ink.y1 + 10, 200, 12) /* 3.354.0: the reflection sits 8-20 px under the letters since 3.296.0 (it had faded by +30) */, below0 = window.__lum(before, 300, ink.y1 + 10, 200, 12);
      // Reflect 0: the reflection gone
      E.setTool("light_sign"); E.renderOptions(); const el = document.querySelector('#kxOpts [data-lt="signRefl"]'); el.value = "0"; el.dispatchEvent(new Event("change")); await new Promise((r) => setTimeout(r, 200));
      const noRef = window.__lum(E.flatten(), 300, ink.y1 + 10, 200, 12); window.__dbgR = { st: E.lights.state().lights.map((q) => q.reflect), par: S.layers.find((x) => x.adj && x.adj.kind === 'lights').adj.params.lights.map((q) => q.reflect), sel: E.lights.state().sel, y1: ink.y1 }; el.value = "40"; el.dispatchEvent(new Event("change"));
      window.__signPng = E.flatten().toDataURL();
      return { dbg: window.__dbgR, hole, light: q ? { type: q.type, layer: q.layer === T.id, reflect: q.reflect, kelvin: q.kelvin } : null, above, wallFar, below, below0, noRef, field: !!el };
    });
    fs.writeFileSync("/tmp/ie3286sign.png", Buffer.from((await ev(() => window.__signPng)).split(",")[1], "base64"));
    check("🪧 a click INSIDE the C (no ink there - it used to find the background and do nothing) backlights the text layer: a sign light on CALE, 3000 K, Reflect 30", s1.hole === 0 && s1.light && s1.light.type === "sign" && s1.light.layer && s1.light.kelvin === 3000 && s1.light.reflect === 30, s1);
    check("…the wall right round the letters glows (brighter than the wall far away)", s1.above > s1.wallFar + 10, s1);
    check("…its reflection under it: the strip below the letters differs from Reflect 0 (Reflect % on its bar)", s1.field && Math.abs(s1.below - s1.noRef) > 4, s1);
    // 🪞 the Reflection tool
    const r1 = await ev(async () => {
      const E = window.imageEditorInstance.E, D = window.PCDoc, S = E.S, out = {};
      E.openDoc(900, 400, "refl.png", (g) => { g.fillStyle = "#26303c"; g.fillRect(0, 0, 900, 400); });
      const shp = (name, x, col) => { const L = E.makeLayer(name, 900, 400, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "ellipse", x, y: 60, w: 200, h: 160, fill: col, fillOn: true, strokeOn: false }); D.rasterize(L); E.addLayer(L, name); return L; };
      const A = shp("Gloss", 40, "#c0392b"), B = shp("Mirror", 340, "#2e86de"), C = shp("Water", 640, "#27ae60"), base = E.flatten();
      E.setTool("reflect"); const T = E.tools.reflect;
      out.group = [...document.querySelectorAll(".kxtools [data-tool], #pcTools [data-tool]")].length >= 0;
      for (const [L, k] of [[A, "gloss"], [B, "mirror"], [C, "water"]]) { E.setActive(0); E.renderOptions(); document.querySelector(`#kxOpts [data-rfk="${k}"]`).click(); T.down({}, L.shape.x + 100, L.shape.y + 80); T.up(); out[k] = (L.styles.reflection || {}).kind; }
      const c = E.flatten();
      out.glossTop = [window.__lum(base, 110, 80, 60, 20), window.__lum(c, 110, 80, 60, 20)]; out.glossLow = [window.__lum(base, 110, 190, 60, 15), window.__lum(c, 110, 190, 60, 15)];
      out.mrgb = [window.__rgb(base, 410, 230, 60, 15), window.__rgb(c, 410, 230, 60, 15), window.__rgb(c, 410, 290, 60, 15)];
      out.layerSame = window.__lum(base, 410, 120, 60, 40) === window.__lum(c, 410, 120, 60, 40);
      // the water's rows: rippled (two rows of the water reflection differ in where the colour starts)
      const edge = (y) => { const d = c.getContext("2d").getImageData(600, y, 140, 1).data; for (let x = 0; x < 140; x++) if (d[x * 4 + 1] > 60) return x; return -1; };
      out.waterEdges = [236, 242, 248, 254, 260, 266].map(edge);
      // a drag down on the Mirror = a longer reflection; ✕ Remove
      E.setActive(S.layers.indexOf(B)); E.renderOptions(); const h = E.reflect.handleOf(B); T.down({}, h.x, h.y); T.move({}, h.x, h.y + 60); T.up(); out.len = [Math.round(h.y), B.styles.reflection.length];
      E.setActive(S.layers.indexOf(C)); E.renderOptions(); document.querySelector('#kxOpts [data-rf="off"]').click(); out.waterOff = C.styles.reflection.on;
      out.bar = ["opacity", "length", "gap", "blur"].filter((k) => !document.querySelector(`#kxOpts [data-rf="${k}"]`));
      window.__reflPng = E.flatten().toDataURL(); E.setActive(S.layers.indexOf(A)); E.drawOverlay();
      return out;
    });
    fs.writeFileSync("/tmp/ie3286refl.png", Buffer.from((await ev(() => window.__reflPng)).split(",")[1], "base64"));
    check("🪞 Reflection tool: click a layer with ✨ Gloss / 🪞 Mirror / 🌊 Water picked = that reflection on it (a live layer style)", r1.gloss === "gloss" && r1.mirror === "mirror" && r1.water === "water", r1);
    check("✨ Gloss: the shape's top part lighter (the sheen), its bottom as it was", r1.glossTop[1] > r1.glossTop[0] + 15 && Math.abs(r1.glossLow[1] - r1.glossLow[0]) < 3, r1);
    check("🪞 Mirror: the blue shape's colour right under it, fading further down; the shape itself unchanged", r1.mrgb[1][2] > r1.mrgb[0][2] + 25 && r1.mrgb[2][2] < r1.mrgb[1][2] && r1.layerSame, r1);
    check("🌊 Water: its rows rippled sideways (the reflection's edge moves from row to row)", new Set(r1.waterEdges.filter((x) => x >= 0)).size >= 3, r1.waterEdges);
    check("a drag down from the handle = a longer reflection; ✕ Remove takes it off; the bar has Opacity / Length / Gap / Blur", r1.len[1] > 70 && r1.waterOff === false && r1.bar.length === 0, r1);
    await p.waitForTimeout(400); await p.screenshot({ path: "/tmp/ie3286.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
