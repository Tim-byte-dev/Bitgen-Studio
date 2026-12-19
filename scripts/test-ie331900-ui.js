#!/usr/bin/env node
/* bitGen Studio 3.319.0 against the RUNNING app (+ a real browser): the image editor's Trace ▸ DETAILED - gradients, photos (an .svg file)
 * (Tim: "can we convert from an image to svg in bitgen"). A picture layer "Grad" (a shaded blue disc, an orange-to-yellow band, a 3 px grey
 * line on white): File ▸ Save as SVG (traced)… opens the trace dialog on Detailed; Trace + save .svg = a download "Grad traced.svg" (a real
 * vector file: groups per colour family, filled paths) + a layer "SVG: Grad" showing it over the hidden picture, the colours where they
 * were; one undo step. Screenshot /tmp/ie3319.png. */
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.trace, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S;
      E.openDoc(800, 500, "trace3319.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500); });
      E.structOp("pic", () => {
        const P = E.makeLayer("Grad", S.w, S.h, "pixel"), g = P.canvas.getContext("2d");
        g.fillStyle = "#ffffff"; g.fillRect(0, 0, 800, 500);
        const gr = g.createLinearGradient(0, 60, 0, 440); gr.addColorStop(0, "#8cc8ff"); gr.addColorStop(1, "#143caf"); g.fillStyle = gr; g.beginPath(); g.arc(220, 250, 190, 0, 7); g.fill();
        const gb = g.createLinearGradient(480, 0, 760, 0); gb.addColorStop(0, "#fa6e0a"); gb.addColorStop(1, "#fadc1e"); g.fillStyle = gb; g.fillRect(480, 60, 280, 340);
        g.strokeStyle = "#5a5a5a"; g.lineWidth = 3; g.beginPath(); g.moveTo(40, 470); g.lineTo(760, 470); g.stroke();
        S.layers.push(P); S.active = S.layers.indexOf(P);
      });
    });
    const fm = await ev(() => window.imageEditorInstance.E.ui.MENUS.find(([x]) => x === "File")[1]);
    check("File ▸ Save as SVG (traced)… with the exports (after Download PNG)", fm.includes("file.tracesvg") && fm.indexOf("file.tracesvg") > fm.indexOf("file.download") && fm.indexOf("file.download") >= 0, fm.slice(fm.indexOf("file.download"), fm.indexOf("file.download") + 8));
    await ev(() => window.imageEditorInstance.E.ui.run ? window.imageEditorInstance.E.ui.run("file.tracesvg") : window.imageEditorInstance.E.trace.dialog({ mode: "detailed" }));
    await p.waitForSelector("#pcTraceDlg", { timeout: 10000 });
    const dlg = await ev(() => { const $ = (i) => document.getElementById(i); return { mode: $("trMode").value, modes: [...$("trMode").options].map((o) => o.value).join(), lev: $("trLevRow").style.display, col: $("trColRow").style.display, white: $("trWhiteRow").style.display, go: $("trGo").textContent, title: document.querySelector("#pcTraceDlg div").textContent }; });
    check("…opens Trace on Detailed: Levels + leave out the white shown, Colours / Smoothing hidden, the button \"Trace + save .svg\", for the layer Grad",
      dlg.mode === "detailed" && dlg.modes === "colour,outline,detailed,centre" && dlg.lev === "" && dlg.col === "none" && dlg.white === "" && dlg.go === "Trace + save .svg" && /Grad/.test(dlg.title), dlg);
    const u0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    // 3.460.0: the .svg is kept in the project's dtp folder (Gallery ▸ Documents), no download
    let downloaded = false; p.on("download", () => { downloaded = true; });
    await ev(() => { const $ = (i) => document.getElementById(i); $("trLevels").value = "96"; $("trWhite").checked = true; $("trHide").checked = true; $("trGo").click(); });
    await p.waitForFunction(() => window.imageEditorInstance.E.S.layers.some((l) => l.name === "SVG: Grad"), null, { timeout: 180000 });
    const saved = await ev(() => window.imageEditorInstance.E.trace.lastSaved);
    let cur = "default"; try { cur = (await (await fetch(URL_ + "api/projects")).json()).current || "default"; } catch (e) { /* default */ }
    const svgF = saved ? require("path").join(require("../lib/core.js").projDir(cur), "dtp", saved.name) : "", svg = svgF && require("fs").existsSync(svgF) ? require("fs").readFileSync(svgF, "utf8") : "";
    globalThis.__svgF = svgF;
    const listed = (await (await fetch(URL_ + "api/documents")).json()).files.some((f) => saved && f.folder === "dtp" && f.name === saved.name);
    check("Trace + save .svg = kept in the PROJECT \"" + (saved && saved.name) + "\" (Gallery ▸ Documents lists it, nothing downloaded): a vector file (800 × 500, groups per colour family - blue, warm, grey - of filled paths)",
      saved && /^Grad traced( \(\d+\))?\.svg$/.test(saved.name) && listed && !downloaded && /<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="800" height="500" viewBox="0 0 800 500">/.test(svg) && ["blue", "warm", "grey"].every((g) => svg.includes('<g id="' + g + '">')) && (svg.match(/<path fill="#/g) || []).length > 60 && !/id="paper"/.test(svg), { saved, len: svg.length, downloaded });
    const st = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, g = E.flatten().getContext("2d"), at = (x, y) => [...g.getImageData(x, y, 1, 1).data].slice(0, 3);
      return { layer: S.layers[S.active].name, hidden: S.layers.find((l) => l.name === "Grad").visible === false, undo: S.undo.length, top: at(220, 90), bottom: at(220, 420), left: at(490, 230), right: at(750, 230), line: at(400, 470), paper: at(400, 20), msg: E.trace.lastFile }; });
    const near = (a, b, t) => a.every((v, i) => Math.abs(v - b[i]) <= (t || 30));
    check("…the layer \"SVG: Grad\" shows it over the hidden picture: light blue at the disc's top, dark at its bottom, orange - yellow across the band, the grey line, white paper; one undo step",
      st.layer === "SVG: Grad" && st.hidden && st.undo === u0 + 1 && near(st.top, [140, 200, 255], 40) && near(st.bottom, [20, 60, 175], 40) && near(st.left, [250, 110, 10], 40) && near(st.right, [250, 220, 30], 40) && st.line[0] < 160 && near(st.paper, [255, 255, 255], 6), st);
    await p.screenshot({ path: "/tmp/ie3319.png" });
    await ev(() => window.imageEditorInstance.E.undo());
    const und = await ev(() => { const S = window.imageEditorInstance.E.S; return { svg: S.layers.some((l) => l.name === "SVG: Grad"), vis: S.layers.find((l) => l.name === "Grad").visible !== false }; });
    check("undo: the SVG layer gone, the picture back", !und.svg && und.vis, und);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  try { const sv = globalThis.__svgF; if (sv) require("fs").unlinkSync(sv); } catch (e) { /* gone */ }
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
