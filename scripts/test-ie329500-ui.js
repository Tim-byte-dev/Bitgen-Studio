#!/usr/bin/env node
/* bitGen Studio 3.295.0 in a REAL browser: 💡 L6 part 2 - 🧱 DRAWN SUN BLOCKERS (pcblockers.js; pclights allBlockers, the bar's ＋ Box /
 * Wall / House). The dark park of test-ie329300-ui with the ☀ sun BEHIND the scene (35° up); ＋ Box + a click on the ground = a 2 x 2
 * m box there (a camera made for the layer first); its shadow falls toward the camera (the ground there darker than without it);
 * H m 6 = a longer shadow; ＋ House shows Ridge m; 🗑; one undo step each. Screenshot /tmp/ie3295.png (the wireframes). */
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
      E.openDoc(W, H, "ie3295.png", (g) => { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#33502a"); gr.addColorStop(0.5, "#2a4020"); gr.addColorStop(0.55, "#4a3f2c"); gr.addColorStop(1, "#564832"); g.fillStyle = gr; g.fillRect(0, 0, W, H); });
      if (E.fitView) E.fitView();
      E.setTool("light_down"); const T = E.tools.light_down; T.down({}, 700, 80); T.up(); E.lights.done();
      const L = E.S.layers.find((x) => x.adj && x.adj.kind === "lights"); L.adj.params.sun = { on: true, height: 35, horizon: 180, lumens: 700, kelvin: 5600, sky: 20 };
      L.adj.params.lights = []; E.lights.discard(); E.setActive(E.S.layers.indexOf(L)); E.setTool("light_down"); E.renderOptions();
      window.__LL = () => E.S.layers.find((x) => x.adj && x.adj.kind === "lights");
    });
    await p.waitForTimeout(400);
    const groundPx = (x, z) => ev(([x, z]) => { const P = window.__LL().adj.params, C = window.PCLightCam, cf = P.camfit, K = C.camOf(cf, 800, 600), c = C.toCam(K, [x, 0, z], cf.hc), q = C.project(K, c); return [q[0] * 800, q[1] * 600]; }, [x, z]);
    const lum = (x, y) => ev(([x, y]) => { const E = window.imageEditorInstance.E, d = E.flatten().getContext("2d").getImageData(Math.round(x) - 5, Math.round(y) - 5, 10, 10).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return s / (d.length / 4) / 3; }, [x, y]);
    const bar = await ev(() => { const E = window.imageEditorInstance.E; E.setTool("light_down"); E.renderOptions(); return ["box", "wall", "house"].filter((k) => document.querySelector(`#kxOpts [data-lt="blkArm_${k}"]`)).length; });
    check("the light tools' bar: ＋ 🧱 Box / 🧱 Wall / 🏠 House", bar === 3, bar);
    const a = await ev(() => { const E = window.imageEditorInstance.E; document.querySelector('#kxOpts [data-lt="blkArm_box"]').click(); const P = window.__LL().adj.params; return { cam: !!P.camfit, arm: !!document.querySelector('#kxOpts [data-lt="blkArm_box"]:not(.ghost)') }; });
    check("＋ Box arms it (its button lit) and the layer gets a camera if it had none", a.cam && a.arm, a);
    // the box 9 m away, in the middle: click there on the ground
    const at = await ev(() => { const P = window.__LL().adj.params, C = window.PCLightCam, cf = P.camfit, K = C.camOf(cf, 800, 600), q = C.project(K, C.toCam(K, [0, 0, 9], cf.hc)); return [q[0] * 800, q[1] * 600]; });
    const front = await groundPx(0, 7.4), side = await groundPx(3.5, 7.4), l0 = await lum(...front), s0 = await lum(...side);
    const b1 = await ev(([x, y]) => { const E = window.imageEditorInstance.E, T = E.tools.light_down; T.down({}, x, y); T.up(); const L2 = window.__LL().adj.params.blockers || []; return { n: L2.length, q: L2[0], fields: ["blk_h", "blkDel"].filter((k) => document.querySelector(`#kxOpts [data-lt="${k}"]`)).length, ridge: !!document.querySelector('#kxOpts [data-lt="blk_ridge"]') }; }, at);
    check("a click on the ground = a standard 2 x 2 m, 2.5 m box round that point (9 m away); H m + 🗑 on the bar, no Ridge for a box", b1.n === 1 && b1.q.kind === "box" && Math.abs((b1.q.a[1] + b1.q.b[1]) / 2 - 9) < 0.15 && Math.abs(b1.q.b[0] - b1.q.a[0] - 2) < 0.01 && b1.fields === 2 && !b1.ridge, b1);
    const l1 = await lum(...front), s1 = await lum(...side);
    check("the ☀ sun behind it: its shadow on the ground in front of it (toward the camera) - darker there than without it; beside it unchanged", l1 < l0 - 4 && Math.abs(s1 - s0) < 1.5, { l0, l1, s0, s1, front, side });
    const far = await groundPx(0, 3.9), f0 = await lum(...far);   // past the 2.5 m box's shadow (3.6 m long, to z 4.4), inside a 6 m one's
    await ev(() => { const E = window.imageEditorInstance.E; E.setTool("light_down"); E.renderOptions(); const el = document.querySelector('#kxOpts [data-lt="blk_h"]'); el.value = "6"; el.dispatchEvent(new Event("change")); });
    const f1 = await lum(...far), hh = await ev(() => window.__LL().adj.params.blockers[0].h);
    check("H m 6: a taller box throws a longer shadow - the ground further toward the camera darkens too", hh === 6 && f1 < f0 - 4, { f0, f1, hh });
    const u = await ev(() => { const E = window.imageEditorInstance.E; E.undo(); return window.__LL().adj.params.blockers[0].h; });
    check("one undo step (↶ = 2.5 m again)", u === 2.5, u);
    const hs = await ev(() => { const E = window.imageEditorInstance.E; E.setTool("light_down"); E.renderOptions(); document.querySelector('#kxOpts [data-lt="blkArm_house"]').click(); const P = window.__LL().adj.params, C = window.PCLightCam, cf = P.camfit, K = C.camOf(cf, 800, 600), a = C.project(K, C.toCam(K, [-9, 0, 14], cf.hc)), b = C.project(K, C.toCam(K, [-3, 0, 20], cf.hc)), T = E.tools.light_down; T.down({}, a[0] * 800, a[1] * 600); T.move({}, b[0] * 800, b[1] * 600); T.up(); E.renderOptions(); const q = P.blockers ? window.__LL().adj.params.blockers[1] : null; return { q, ridge: !!document.querySelector('#kxOpts [data-lt="blk_ridge"]'), pick: !!document.querySelector('#kxOpts [data-lt="blkPick"]') }; });
    check("＋ House dragged on the ground (corner to corner): a house there, Ridge m on the bar, 🧱 n to pick", hs.q && hs.q.kind === "house" && Math.abs(hs.q.a[0] + 9) < 0.3 && Math.abs(hs.q.b[1] - 20) < 0.3 && hs.ridge && hs.pick, hs);
    await p.waitForTimeout(300); await p.screenshot({ path: "/tmp/ie3295.png" });
    const d = await ev(() => { document.querySelector('#kxOpts [data-lt="blkDel"]').click(); return (window.__LL().adj.params.blockers || []).length; });
    check("🗑 removes the picked one (the house)", d === 1, d);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
