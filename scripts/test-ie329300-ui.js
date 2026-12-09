#!/usr/bin/env node
/* bitGen Studio 3.293.0 in a REAL browser: 💡 L8 - 🌳 DAPPLED LIGHT THROUGH TREES (pcdapple.js; pclights dappleIn, the bar's 🌳 ＋ selection).
 * A green / brown park picture, a 💡 Lighting layer, the ☀ sun on; a selection over the left half = 🌳 ＋ selection: a region on the
 * layer (one undo step); inside it the ground is shaded with bright spots (its spread of brightness rises), outside it unchanged;
 * Particles 0 = shade only; Shade 0 + Particles 600 = brighter there; Shafts adds streaks above the spots; 🗑 removes it.
 * Screenshot /tmp/ie3293.png. */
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
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.lights && window.PCDapple, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, W = 800, H = 600;
      E.openDoc(W, H, "ie3293.png", (g) => { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#33502a"); gr.addColorStop(0.5, "#2a4020"); gr.addColorStop(0.55, "#4a3f2c"); gr.addColorStop(1, "#564832"); g.fillStyle = gr; g.fillRect(0, 0, W, H); });
      if (E.fitView) E.fitView();
      E.setTool("light_down"); const T = E.tools.light_down; T.down({}, 700, 80); T.up(); E.lights.done();
      const L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"); L.adj.params.sun = { on: true, height: 35, horizon: 70, lumens: 700, kelvin: 5600, sky: 20 };
      L.adj.params.lights = []; E.lights.discard(); E.setActive(E.S.layers.indexOf(L)); E.setTool("light_down"); E.renderOptions();
      window.__LL = () => E.S.layers.find((x) => x.adj && x.adj.kind === "lights");
    });
    await p.waitForTimeout(400);
    const stats = () => ev(() => {
      const E = window.imageEditorInstance.E, c = E.flatten(), g = c.getContext("2d"), st = (x0, y0, w, h) => { const d = g.getImageData(x0, y0, w, h).data; let s = 0, s2 = 0, n = 0; for (let i = 0; i < d.length; i += 4) { const v = (d[i] + d[i + 1] + d[i + 2]) / 3; s += v; s2 += v * v; n++; } const m = s / n; return { m, sd: Math.sqrt(Math.max(0, s2 / n - m * m)) }; };
      return { inG: st(60, 360, 280, 200), out: st(460, 360, 280, 200), above: st(60, 120, 280, 160) };
    });
    const s0 = await stats();
    const a = await ev(() => {
      const E = window.imageEditorInstance.E, W = E.S.w, H = E.S.h, m = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < 400; x++) m[y * W + x] = 255; E.setSel(m, true);
      E.setTool("light_down"); E.renderOptions(); const b = document.querySelector('#kxOpts [data-lt="dapAdd"]'); if (!b) return null; b.click();
      const D = (window.__LL().adj.params.dapples || [])[0]; return D ? { n: window.__LL().adj.params.dapples.length, mask: D.mask.w + "x" + D.mask.h, count: D.count, fields: ["strength", "count", "size", "feather", "shade", "shafts"].filter((k) => document.querySelector(`#kxOpts [data-lt="dap_${k}"]`)).length } : { none: true };
    });
    check("the light tools' bar has 🌳 ＋ selection; with the left half selected it adds a 🌳 region (its mask kept small) and the region's six fields show", a && a.n === 1 && a.mask === "256x192" && a.fields === 6, a);
    await ev(() => window.imageEditorInstance.E.setSel(null));
    const s1 = await stats();
    check("inside the region: shaded under the leaves AND spotted with sunlight (its spread of brightness rises a lot); outside it: unchanged", s1.inG.sd > s0.inG.sd + 8 && Math.abs(s1.out.m - s0.out.m) < 0.5, { s0, s1 });
    const set = (k, v) => ev(([k, v]) => { const E = window.imageEditorInstance.E; E.setTool("light_down"); E.renderOptions(); const el = document.querySelector(`#kxOpts [data-lt="dap_${k}"]`); el.value = String(v); el.dispatchEvent(new Event("change")); return window.__LL().adj.params.dapples[0][k]; }, [k, v]);
    await set("count", 0); const s2 = await stats();
    check("Particles 0: shade only - the ground there darker than without the region, and even (no spots)", s2.inG.m < s0.inG.m - 3 && s2.inG.sd < s0.inG.sd + 2, { s0: s0.inG, s2: s2.inG });
    await set("shade", 0); await set("count", 600); const s3 = await stats();
    check("Shade 0 + Particles 600: brighter there than without it (only light added)", s3.inG.m > s0.inG.m + 3, { s0: s0.inG, s3: s3.inG });
    const u = await ev(() => { const E = window.imageEditorInstance.E; E.undo(); return window.__LL().adj.params.dapples[0].count; });
    check("each change is one undo step (↶ = Particles back to 0)", u === 0, u);
    await set("count", 400); await set("shade", 40); await set("shafts", 0); const s4 = await stats(); await set("shafts", 100); const s5 = await stats();
    check("Shafts 100: streaks toward the sun - the region's upper part gets brighter than with Shafts 0", s5.above.m > s4.above.m + 1, { s4: s4.above, s5: s5.above });
    await ev(() => { const E = window.imageEditorInstance.E; E.setTool("move"); E.drawOverlay(); }); await p.waitForTimeout(400);
    await p.screenshot({ path: "/tmp/ie3293.png" });
    const d = await ev(() => { const E = window.imageEditorInstance.E; E.setTool("light_down"); E.renderOptions(); document.querySelector('#kxOpts [data-lt="dapDel"]').click(); return (window.__LL().adj.params.dapples || []).length; });
    check("🗑 removes the region", d === 0, d);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
