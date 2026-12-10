#!/usr/bin/env node
/* bitGen Studio 3.294.0 in a REAL browser: 🌳 the dappled light's spots from a TREE LAYER'S GAPS (🍃 Leaves) and the layers in FRONT
 * hiding them. The dark park of test-ie329300-ui; a "tree" layer above the light layer (leaves across the top - holes in its LEFT half,
 * solid on the right) and a "person" (an opaque block standing on the ground); a 🌳 region over the ground: without 🍃 the spots fall
 * all over it, with 🍃 tree only under the left half; the person's pixels are the same with the region as without it (nothing on them).
 * Screenshot /tmp/ie3294.png. */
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
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, W = S.w, H = S.h, L = window.__LL(); E.setActive(S.layers.indexOf(L));
      const t = E.makeLayer("tree", W, H), g = t.canvas.getContext("2d"); g.fillStyle = "#1c3a16"; g.fillRect(0, 0, W, 230);
      g.globalCompositeOperation = "destination-out"; for (let y = 10; y < 220; y += 28) for (let x = 10; x < 390; x += 28) { g.beginPath(); g.arc(x + 9, y + 9, 9, 0, Math.PI * 2); g.fill(); }
      E.addLayer(t, "tree"); E.setActive(S.layers.indexOf(L));
      const pr = E.makeLayer("person", W, H), pg = pr.canvas.getContext("2d"); pg.fillStyle = "#b06040"; pg.fillRect(560, 380, 60, 180); E.addLayer(pr, "person");
      E.setActive(S.layers.indexOf(L)); E.setTool("light_down"); E.renderOptions(); window.__ids = { tree: t.id, person: pr.id };
    });
    await p.waitForTimeout(300);
    const stats = () => ev(() => {
      const E = window.imageEditorInstance.E, c = E.flatten(), g = c.getContext("2d"), st = (x0, y0, w, h) => { const d = g.getImageData(x0, y0, w, h).data; let s = 0, s2 = 0, n = 0; for (let i = 0; i < d.length; i += 4) { const v = (d[i] + d[i + 1] + d[i + 2]) / 3; s += v; s2 += v * v; n++; } const m = s / n; return { m, sd: Math.sqrt(Math.max(0, s2 / n - m * m)) }; };
      return { left: st(40, 330, 300, 240), right: st(440, 330, 100, 240), person: st(565, 390, 50, 160) };
    });
    const s0 = await stats();
    const a = await ev(() => {
      const E = window.imageEditorInstance.E, W = E.S.w, H = E.S.h, m = new Uint8Array(W * H); for (let y = 320; y < H; y++) for (let x = 0; x < W; x++) m[y * W + x] = 255; E.setSel(m, true);
      E.setTool("light_down"); E.renderOptions(); document.querySelector('#kxOpts [data-lt="dapAdd"]').click(); E.setSel(null);
      for (const [k, v] of [["shade", 0], ["count", 500], ["size", 1.5]]) { E.renderOptions(); const el = document.querySelector(`#kxOpts [data-lt="dap_${k}"]`); el.value = String(v); el.dispatchEvent(new Event("change")); }
      E.renderOptions(); const sel = document.querySelector('#kxOpts [data-lt="dapTree"]'); return sel ? [...sel.options].map((o) => o.textContent) : null;
    });
    check("🍃 Leaves on the bar lists the picture's layers (— first, the tree and the person, not the light layer)", a && a[0] === "—" && a.includes("tree") && a.includes("person") && !a.some((t) => /Lighting/.test(t)), a);
    const s1 = await stats();
    check("without 🍃: spots on the ground on BOTH sides (the right side's spread of brightness rises too)", s1.left.sd > s0.left.sd + 4 && s1.right.sd > s0.right.sd + 4, { s0, s1 });
    check("the person standing in front gets NOTHING (the same pixels as without the region - no spots, no shade on it)", Math.abs(s1.person.m - s0.person.m) < 0.3 && Math.abs(s1.person.sd - s0.person.sd) < 0.3, { p0: s0.person, p1: s1.person });
    await ev(() => { const E = window.imageEditorInstance.E; E.setTool("light_down"); E.renderOptions(); const sel = document.querySelector('#kxOpts [data-lt="dapTree"]'); sel.value = String(window.__ids.tree); sel.dispatchEvent(new Event("change")); });
    const s2 = await stats(), tr = await ev(() => window.__LL().adj.params.dapples[0].tree);
    check("🍃 tree: the region keeps it; the spots fall only where its leaves let light through - the left side still spotted, the right side (solid leaves) back to plain ground",
      String(tr) === String(await ev(() => window.__ids.tree)) && s2.left.sd > s0.left.sd + 4 && Math.abs(s2.right.sd - s0.right.sd) < 1.5 && Math.abs(s2.right.m - s0.right.m) < 1.5, { s0, s2 });
    const u = await ev(() => { const E = window.imageEditorInstance.E; E.undo(); return window.__LL().adj.params.dapples[0].tree || null; });
    check("one undo step (↶ = no 🍃 again)", u === null, u);
    await ev(() => { const E = window.imageEditorInstance.E; E.redo && E.redo(); E.setTool("move"); E.drawOverlay(); }); await p.waitForTimeout(400);
    await p.screenshot({ path: "/tmp/ie3294.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
