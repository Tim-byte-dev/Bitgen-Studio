#!/usr/bin/env node
/* bitGen Studio 3.273.0 in a REAL browser: 🧱 light surfaces S1 (pclights.js) - floor reflections cut to the glossy floor (a rug on it
 * stays dull), a dark window mirrors the lights, ＋ selection as, ✨ Find surfaces through a stand-in SAM (E.segRequest), Properties'
 * list (gloss, kind, ✕, 👁 show), and a light edit keeps what Properties set. Screenshot /tmp/ie3273.png */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.lights, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    // a room: a back wall with a dark window, a wooden floor with a rug on it
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(800, 500, "ie3273.png", (g) => { g.fillStyle = "#8f8a84"; g.fillRect(0, 0, 800, 250); g.fillStyle = "#101820"; g.fillRect(340, 150, 360, 90); g.fillStyle = "#6b4426"; g.fillRect(0, 250, 800, 250); g.fillStyle = "#9a9a90"; g.fillRect(330, 380, 140, 100); }); if (E.fitView) E.fitView(); });
    await p.waitForTimeout(400);
    const lum = `(c, x, y) => { const d = c.getContext("2d").getImageData(x - 1, y - 1, 3, 3).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return Math.round(s / 27); }`;
    // two bulbs (no plane: eye level = the middle); Reflect 100 - bulb 1 mirrors onto the rug (400, ~430), bulb 2 onto bare floor (620, ~430)
    await ev(() => { const E = window.imageEditorInstance.E; E.setTool("light_bulb"); const T = E.tools.light_bulb; T.down({}, 400, 200); T.up(); T.down({}, 620, 200); T.up();
      E.lights.state().lights.forEach((q) => { q.lumens = 120; q.reach = 40; }); for (const [k, v] of [["reflect", 100], ["diffuse", 0], ["bounce", 0], ["dim", 80]]) { const el = document.querySelector('#kxOpts [data-lt="' + k + '"]'); el.value = v; el.dispatchEvent(new Event("change")); } E.renderOptions(); });
    await p.waitForTimeout(500);
    const r0 = await ev((a) => { const E = window.imageEditorInstance.E, lu = eval(a[0]), f = E.flatten(), P = window.PCLights, m = P.mirrorY(null, 0.5, 0.4, 0.55); return { my: Math.round(m.y * 500), rug: lu(f, 400, Math.round(m.y * 500)), bare: lu(f, 620, Math.round(m.y * 500)), win: lu(f, 400, 226) }; }, [lum]);
    // the floor without the rug as a surface (＋ selection as Floor), the window as a Window
    const sel = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, L = S.layers.find((x) => x.adj && x.adj.kind === "lights"); E.setActive(S.layers.indexOf(L)); E.lights.done(); E.setTool("move");
      const m = new Uint8Array(800 * 500); for (let y = 250; y < 500; y++) for (let x = 0; x < 800; x++) if (!(x >= 330 && x < 470 && y >= 380)) m[y * 800 + x] = 255; E.setSel(m); const a = E.lights.surfaceFromSel(L, "floor");
      const w = new Uint8Array(800 * 500); for (let y = 150; y < 240; y++) for (let x = 340; x < 700; x++) w[y * 800 + x] = 255; E.setSel(w); const b = E.lights.surfaceFromSel(L, "window"); E.setSel(null);
      return { a, b, kinds: L.adj.params.surfaces.map((q) => q.kind) }; });
    await p.waitForTimeout(500);
    const r1 = await ev((a) => { const E = window.imageEditorInstance.E, lu = eval(a[0]), f = E.flatten(); return { rug: lu(f, 400, a[1]), bare: lu(f, 620, a[1]), win: lu(f, 400, 226) }; }, [lum, r0.my]);
    check("＋ selection as Floor / Window: two surfaces on the light layer", sel.a && sel.b && sel.kinds.join() === "floor,window", sel);
    check("reflections now land only on the glossy floor: the rug (left out of the floor) loses its reflection, the bare floor keeps one", r0.rug > r1.rug + 15 && r1.bare > r1.rug + 15 && r1.bare > 150, { r0, r1 });
    check("the dark window mirrors the lights (brighter in the glass than before)", r1.win > r0.win + 8, { r0: r0.win, r1: r1.win });
    // Properties: the list; gloss 0 on the floor = no floor reflection; show tints
    await ev(() => { const E = window.imageEditorInstance.E; E.ui.showTab && E.ui.showTab("pcProps"); E.refresh(); }); await p.waitForTimeout(400);
    const pr = await ev(() => { const b = document.getElementById("ppLights"); return b ? { rows: b.querySelectorAll("[data-ltp-sg]").length, find: !!b.querySelector('[data-ltp="findSurf"]'), show: !!b.querySelector('[data-ltp="showSurf"]') } : null; });
    check("⚙ Properties ▸ 🧱 Surfaces: a row each (kind, gloss, ✕), ✨ Find surfaces, 👁 show", !!pr && pr.rows === 2 && pr.find && pr.show, pr);
    await ev(() => { const el = document.querySelector('#ppLights [data-ltp-sg="0"]'); el.value = 0; el.dispatchEvent(new Event("input")); el.dispatchEvent(new Event("change")); }); await p.waitForTimeout(400);
    const r2 = await ev((a) => { const E = window.imageEditorInstance.E, lu = eval(a[0]); return { bare: lu(E.flatten(), 620, a[1]), g: E.S.layers.find((x) => x.adj && x.adj.kind === "lights").adj.params.surfaces[0].gloss }; }, [lum, r0.my]);
    check("the floor's gloss slider to 0: its reflection gone", r2.g === 0 && r2.bare < r1.bare - 15, { r1, r2 });
    // ✨ Find surfaces through a stand-in SAM: each kind's words, masks as PNGs
    const fs1 = await ev(async () => {
      const E = window.imageEditorInstance.E, asked = [], png = (f) => { const c = document.createElement("canvas"); c.width = 80; c.height = 50; const g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, 80, 50); g.fillStyle = "#fff"; f(g); return c.toDataURL(); };
      E.segRequest = async (op, f) => { asked.push(op + ":" + f.prompt); if (f.prompt === "floor") return { masks: [{ url: png((g) => g.fillRect(0, 25, 80, 25)) }] }; if (/window/.test(f.prompt)) return { masks: [{ url: png((g) => g.fillRect(8, 6, 22, 15)) }] }; return { masks: [] }; };
      const L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"); const ok = await E.lights.findSurfaces(L);
      return { ok, asked, kinds: L.adj.params.surfaces.map((q) => q.kind + ":" + q.gloss), w: L.adj.params.surfaces[0].mask.w }; });
    check("✨ Find surfaces: SAM asked for floor / wall / ceiling / window / furniture words; what it found becomes the surfaces (default gloss)", fs1.ok && fs1.asked.join("|") === "text:floor|text:rug, carpet|text:wall|text:ceiling|text:window, glass door|text:sofa, chair, table, cabinet|text:car, tree, person, bench, fence" && fs1.kinds.join() === "floor:70,window:85" && fs1.w === 512, fs1);
    // a light edit keeps the surfaces (the session merges onto the layer's params)
    const keep = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"); E.setActive(E.S.layers.indexOf(L)); E.setTool("light_bulb"); const T = E.tools.light_bulb; T.down({}, 200, 120); T.up(); E.lights.done(); return { n: L.adj.params.lights.length, s: (L.adj.params.surfaces || []).length }; });
    check("a light added afterwards keeps the surfaces (3.255's front distances / AI shapes were lost this way too)", keep.n === 3 && keep.s === 2, keep);
    await ev(() => { const E = window.imageEditorInstance.E; E.S.lightSurfShow = true; E.drawOverlay(); }); await p.waitForTimeout(300);
    await p.screenshot({ path: "/tmp/ie3273.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
