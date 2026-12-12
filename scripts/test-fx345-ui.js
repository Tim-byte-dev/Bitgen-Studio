#!/usr/bin/env node
/* bitGen Studio 3.345.0 against the RUNNING app (+ a real browser): no seams where neighbouring pieces are taken out (stone, glass, pieces),
 * and 🕸 Cobweb in the FX dropdown. Tim: "they leave thin red lines were the pieces are removed (grey when is is saved) the shattered glass
 * looks like cobwebs (keep them as cobwebs)". Screenshot /tmp/fx345.png */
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
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.puzzle && window.PCPuzzle && window.PCPuzzle.layerCanvas, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => { try { Object.keys(localStorage).filter((k) => /^pc\.pz\./.test(k)).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* fine */ } window.imageEditorInstance.E.setFull(true); }); await p.waitForTimeout(800);
    // a picture layer (a gradient), the puzzle / stone / glass on it, two NEIGHBOURING pieces out: along their shared edge the hole must be the picture, no seam
    const seam = (look) => ev((look) => {
      const E = window.imageEditorInstance.E;
      E.openDoc(600, 400, "seam345.png", (g) => { const gr = g.createLinearGradient(0, 0, 600, 400); gr.addColorStop(0, "#20a040"); gr.addColorStop(1, "#d0a020"); g.fillStyle = gr; g.fillRect(0, 0, 600, 400); });
      const L = E.layer(), src = document.createElement("canvas"); src.width = 600; src.height = 400; src.getContext("2d").drawImage(L.canvas, 0, 0);
      E.setTool("puzzle"); E.puzzle.apply(L, { look, rows: 4, cols: 6, hole: look === "pieces" ? "" : "picture" });
      const gn = E.puzzle.genOf(L), e = gn.edges.find((x) => !x.border && x.p.length === 2 && x.segs.length);
      E.puzzle.put(L, { removed: e.p.slice() });
      const F = E.flatten().getContext("2d"), S = src.getContext("2d"); let worst = 0, alpha = 255;
      for (let t = 0.25; t <= 0.75; t += 0.05) { const s = e.segs[Math.floor(e.segs.length / 2)], x = Math.round(s[0] + (s[6] - s[0]) * t), y = Math.round(s[1] + (s[7] - s[1]) * t); const a = F.getImageData(x, y, 1, 1).data, b2 = S.getImageData(x, y, 1, 1).data;
        alpha = Math.min(alpha, a[3]); worst = Math.max(worst, Math.abs(a[0] - b2[0]) + Math.abs(a[1] - b2[1]) + Math.abs(a[2] - b2[2])); }
      return { worst, alpha };
    }, look);
    for (const look of ["stone", "glass"]) { const r = await seam(look); check(`${look === "stone" ? "🧱 stone wall" : "🪟 stained glass"}: two neighbouring pieces out - along their shared edge the hole is the picture, no seam line (Tim: "thin red lines ... grey when saved")`, r.worst < 12 && r.alpha === 255, r); }
    const rp = await seam("pieces");
    check("🧩 pieces: two neighbouring pieces out - their shared edge is cut clean too (fully clear, no hairline left)", rp.alpha === 0, rp);
    // 🕸 cobweb in the FX dropdown
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(600, 400, "web345.png", (g) => { g.fillStyle = "#304060"; g.fillRect(0, 0, 600, 400); }); E.setTool("puzzle"); E.renderOptions(); });
    const opts = await ev(() => [...document.querySelectorAll("#kxOpts [data-pzfx] option")].map((o) => o.value).join());
    check("FX ▾ lists 💥 Shattered glass, 🕸 Cobweb, 🔫 Bullet holes", opts === ",shatter,cobweb,bullets", opts);
    await ev(() => { const s = document.querySelector("#kxOpts [data-pzfx]"); s.value = "cobweb"; s.dispatchEvent(new Event("change")); }); await p.waitForTimeout(300);
    await ev(() => window.imageEditorInstance.E.tools.puzzle.down({}, 300, 200)); await p.waitForTimeout(600);
    const w = await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), o = E.puzzle.of(L), F = E.flatten().getContext("2d"); let white = 0; for (let x = 0; x < 600; x++) { const a = F.getImageData(x, 120, 1, 1).data; if (a[0] > 110 && a[1] > 110 && a[2] > 110) white++; }
      return { look: o && o.look, n: E.puzzle.genOf(L).pieces.length, rings: !!document.querySelector('#kxOpts input[data-pz="rows"]'), imp: !!document.querySelector('#kxOpts [data-pzb="impact"]'), white }; });
    check("🕸 Cobweb, then a click: a web of white threads over the layer (Rings / Cracks / ◎ on the bar)", w.look === "cobweb" && w.n > 20 && w.rings && w.imp && w.white >= 4 && w.white < 200, w);
    await p.screenshot({ path: "/tmp/fx345.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
