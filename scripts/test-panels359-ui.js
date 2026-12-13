#!/usr/bin/env node
/* bitGen Studio 3.359.0 against the RUNNING app: 🎨 panel-aware artwork. A 📐 reverse tuck end box -> 📦 -> 🎨 Design in the image
 * editor: each page has a ▦ Panels guide layer (control: seen, never printed) with the panels' names written the way they read folded and a
 * 3 mm safe band; the preview's ▦ Panel… picker lists Front / Back / Left / Right / Top / Bottom (+ the hidden flaps) and selects one on
 * its page; a face click names the panel. Tim: "go for next" (the packaging road's step 3). */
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
    const sid = await ev(() => window.PPBoxGen.make({ style: "rte", L: 80, W: 50, H: 120, stock: "card50" })); await idle(); await p.waitForTimeout(800);
    await ev((id) => window.PPNet.open(H3PushPull.state.M.solids.find((x) => x.id === id)), sid);
    await p.waitForFunction(() => document.getElementById("pnWin") && window.PPNet.state.net, null, { timeout: 30000 }); await p.waitForTimeout(600);
    await ev(() => { localStorage.removeItem("h3.dockmax.off"); document.getElementById("pnDesign").click(); });
    await p.waitForFunction(() => { const E = window.imageEditorInstance && window.imageEditorInstance.E; return E && E.S.boxNet && E.boxView.state.pane && E.boxView.state.three; }, null, { timeout: 60000 }); await p.waitForTimeout(1500);
    const g0 = await ev(() => { const E = imageEditorInstance.E, S = E.S; return { layers: S.layers.map((L) => ({ n: L.name, c: !!L.control, g: !!L.boxGuide })), panels: E.boxView.panels().map((q) => q.name + (q.hidden ? "*" : "")),
      opts: [...E.boxView.state.pane.querySelectorAll(".pcbxpanel option")].map((o) => o.textContent) }; });
    check("each box page: ▦ Panels guide layer (CONTROL, locked) under the ✂ dieline, over the artwork", g0.layers.length === 3 && g0.layers[1].g && g0.layers[1].c && /Panels/.test(g0.layers[1].n) && /Dieline/.test(g0.layers[2].n), g0.layers);
    check("…the panels named as the folded box shows them: Front / Back / Left / Right / Top / Bottom + 7 hidden flaps", ["Front", "Back", "Left", "Right", "Top", "Bottom"].every((n) => g0.panels.includes(n)) && g0.panels.filter((n) => /\*$/.test(n)).length === 7, g0.panels);
    check("…the preview's ▦ Panel… picker lists them (the hidden ones marked (inside))", g0.opts[0] === "▦ Panel…" && g0.opts.includes("Front") && g0.opts.includes("(inside) Top tuck"), g0.opts);
    // the guide: blue name pixels at the Front panel's middle; none in the flattened picture
    const px = await ev(() => { const E = imageEditorInstance.E, S = E.S, bx = S.boxNet, F = bx.panels.find((q) => q.name === "Front"), c = PCBoxView.toPx(F.c, bx.outside, bx.pg, bx.kx, bx.ky), R = Math.round(14 * bx.kx);
      const blue = (cv) => { const d = cv.getContext("2d").getImageData(Math.round(c[0] - R), Math.round(c[1] - R / 2), 2 * R, R).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 40 && d[i + 2] > d[i] + 40) n++; return n; };
      return { guide: blue(S.layers[1].canvas), flat: blue(E.flatten()) }; });
    check("…the Front's name is written in its middle on the Outside page; the flattened (printed) picture has none of it", px.guide > 30 && px.flat === 0, px);
    // the picker selects a panel
    await ev(() => { const s = imageEditorInstance.E.boxView.state.pane.querySelector(".pcbxpanel"), r = [...s.options].find((o) => o.textContent === "Top").value; s.value = r; s.dispatchEvent(new Event("change")); }); await p.waitForTimeout(500);
    const pk = await ev(() => { const E = imageEditorInstance.E, S = E.S, st = E.boxView.state; return { pick: st.lastPick, sel: S.selCount, cur: S.pages.cur, reset: st.pane.querySelector(".pcbxpanel").value, area: Math.round(S.boxNet.kx * S.boxNet.ky * 80.5 * 50.5) }; });
    check("▦ Panel… ▸ Top: the Top panel selected on the page in front (its area: 80.5 × 50.5 mm), the picker back to its title", pk.pick.name === "Top" && Math.abs(pk.sel - pk.area) < pk.area * 0.06 && pk.reset === "", pk);
    // a face click names the panel
    const hit = await ev(() => { const E = imageEditorInstance.E, c = E.boxView.state.cv, r = c.getBoundingClientRect(); for (let y = 0.2; y < 0.85; y += 0.05) for (let x = 0.2; x < 0.85; x += 0.05) { const h = E.boxView.hitAt(r.left + r.width * x, r.top + r.height * y); if (h) return { cx: r.left + r.width * x, cy: r.top + r.height * y, h }; } return null; });
    if (hit) { await p.mouse.click(hit.cx, hit.cy); await p.waitForTimeout(500); }
    const nm = await ev(() => { const E = imageEditorInstance.E, pk = E.boxView.state.lastPick, q = E.boxView.panels().find((x) => x.r === pk.region); return { pick: pk, name: q && q.name }; });
    check("a click on a face of the box selects it and names it (" + (nm.name || "?") + ")", !!hit && nm.pick.name === nm.name && nm.pick.region === hit.h.region, { hit, nm });
    await p.screenshot({ path: "/tmp/panels359.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
